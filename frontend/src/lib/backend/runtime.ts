import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { createWriteStream, existsSync } from "node:fs";
import path from "node:path";
import {
  ensurePathWithinRepo,
  resolveFromRepo,
  resolveRunLogPath,
  toRepoRelative,
} from "@/lib/backend/paths";
import {
  createRunRecord,
  listRunRecords,
  normalizeRunConfig,
  readPersonaCount,
  readRunRecord,
  updateRunRecord,
} from "@/lib/backend/state";
import {
  ArtifactInfo,
  ResultsPayload,
  RunArtifacts,
  RunConfig,
  RunLifecycleStatus,
  RunProgress,
  RunRecord,
  RunStage,
} from "@/lib/backend/types";

const LOCAL_PYTHON_BIN = path.resolve(process.cwd(), "..", ".venv", "bin", "python");
const PYTHON_BIN = process.env.PYTHON_BIN || (existsSync(LOCAL_PYTHON_BIN) ? LOCAL_PYTHON_BIN : "python3");

let runCreationLock = false;

async function hasGeminiApiKey(): Promise<boolean> {
  const processValue = process.env.GEMINI_API_KEY?.trim();
  if (processValue) {
    return true;
  }

  const envPath = path.resolve(process.cwd(), "..", ".env");
  try {
    const raw = await fs.readFile(envPath, "utf-8");
    const lines = raw.split(/\r?\n/);

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.startsWith("GEMINI_API_KEY=")) {
        continue;
      }

      const value = trimmed.slice("GEMINI_API_KEY=".length).trim().replace(/^['\"]|['\"]$/g, "");
      if (value && !value.toLowerCase().includes("your_api_key")) {
        return true;
      }
      return false;
    }
  } catch {
    return false;
  }

  return false;
}

const ARTIFACT_LABELS: Record<keyof RunArtifacts, string> = {
  simulationResultsJson: "Simulation Results JSON",
  resultsCsv: "Simulation Results CSV",
  baselineResultsJson: "Baseline Results JSON",
  baselineResultsCsv: "Baseline Results CSV",
  metricsSummaryJson: "Metrics Summary",
  resultsFigurePng: "Results Figure",
};

function nowIso(): string {
  return new Date().toISOString();
}

function buildSimulationArgs(record: RunRecord): string[] {
  const cfg = record.config;
  const args = [
    path.join(process.cwd(), "..", "scripts", "run_experiment.py"),
    "--personas",
    cfg.personasPath,
    "--results-json",
    record.artifacts.simulationResultsJson,
    "--results-csv",
    record.artifacts.resultsCsv,
    "--baseline-json",
    record.artifacts.baselineResultsJson,
    "--baseline-csv",
    record.artifacts.baselineResultsCsv,
    "--repeats",
    String(cfg.repeats),
    "--baseline-runs",
    String(cfg.baselineRuns),
    "--max-steps",
    String(cfg.maxSteps),
    "--model",
    cfg.model,
    "--temperature",
    String(cfg.temperature),
    "--sleep",
    String(cfg.sleep),
    "--max-parallel",
    String(cfg.maxParallel),
  ];

  if (cfg.skipBaseline) {
    args.push("--skip-baseline");
  }

  return args;
}

function buildAnalyzeArgs(record: RunRecord): string[] {
  return [
    path.join(process.cwd(), "..", "scripts", "analyze_results.py"),
    "--results-csv",
    record.artifacts.resultsCsv,
    "--baseline-csv",
    record.artifacts.baselineResultsCsv,
    "--figure-out",
    record.artifacts.resultsFigurePng,
    "--metrics-out",
    record.artifacts.metricsSummaryJson,
  ];
}

function buildPaperUpdateArgs(record: RunRecord): string[] {
  const args = [
    path.join(process.cwd(), "..", "scripts", "update_paper.py"),
    "--paper",
    record.paperUpdate.paperPath,
    "--metrics",
    record.artifacts.metricsSummaryJson,
  ];

  if (record.paperUpdate.inplace) {
    args.push("--inplace");
  } else {
    args.push("--output", record.paperUpdate.outputPath);
  }

  return args;
}

async function appendLog(runId: string, message: string): Promise<void> {
  const line = `[${nowIso()}] ${message}\n`;
  await fs.appendFile(resolveRunLogPath(runId), line, "utf-8");
}

function deriveLifecycleStatus(record: RunRecord): RunLifecycleStatus {
  const simulation = record.stages.simulation.status;
  const analysis = record.stages.analysis.status;

  if (simulation === "canceled") {
    return "canceled";
  }
  if (simulation === "failed" || analysis === "failed") {
    return "failed";
  }
  if (simulation === "running" || analysis === "running") {
    return "running";
  }
  if (simulation === "completed") {
    return "completed";
  }
  return record.lifecycleStatus;
}

async function startStageProcess(runId: string, stage: RunStage, args: string[]): Promise<number> {
  const logPath = resolveRunLogPath(runId);
  await appendLog(runId, `[stage:${stage}] started`);

  const logWriter = createWriteStream(logPath, { flags: "a" });
  const proc = spawn(PYTHON_BIN, args, {
    cwd: path.resolve(process.cwd(), ".."),
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  proc.stdout.pipe(logWriter);
  proc.stderr.pipe(logWriter);

  proc.on("close", (code, signal) => {
    void updateRunRecord(runId, (record) => {
      const next = { ...record };
      const stageRecord = { ...next.stages[stage] };
      const wasCanceled = stageRecord.status === "canceled";

      if (wasCanceled || signal === "SIGTERM") {
        stageRecord.status = "canceled";
      } else if (code === 0) {
        stageRecord.status = "completed";
      } else {
        stageRecord.status = "failed";
        stageRecord.error = `Process exited with code ${code ?? "null"}`;
      }

      stageRecord.endedAt = nowIso();
      stageRecord.exitCode = typeof code === "number" ? code : undefined;
      next.stages = {
        ...next.stages,
        [stage]: stageRecord,
      };
      next.currentStage = "idle";
      next.pids = {
        ...next.pids,
        [stage]: undefined,
      };
      next.lifecycleStatus = deriveLifecycleStatus(next);
      return next;
    }).catch(async (error) => {
      await appendLog(runId, `[stage:${stage}] failed to persist close state: ${String(error)}`);
    });

    void appendLog(
      runId,
      `[stage:${stage}] finished code=${code ?? "null"} signal=${signal ?? "none"}`,
    );
    logWriter.end();
  });

  proc.on("error", (error) => {
    void appendLog(runId, `[stage:${stage}] process error: ${String(error)}`);
  });

  return proc.pid ?? -1;
}

function parseProgressFromLogs(lines: string[], record: RunRecord): RunProgress {
  const sessionRegex = /Session\s+(\d+)\/(\d+)/i;
  const baselineRegex = /Baseline\s+(\d+)\/(\d+)/i;

  let completedSessions = 0;
  let totalSessions = record.personaCount * record.config.repeats;
  let completedBaselineRuns = 0;
  let totalBaselineRuns = record.config.skipBaseline ? 0 : record.config.baselineRuns;
  let errorLines = 0;
  let stage: RunProgress["stage"] = "idle";

  for (const line of lines) {
    const sessionMatch = line.match(sessionRegex);
    if (sessionMatch) {
      completedSessions = Math.max(completedSessions, Number(sessionMatch[1]));
      totalSessions = Math.max(totalSessions, Number(sessionMatch[2]));
      stage = "simulation";
    }

    const baselineMatch = line.match(baselineRegex);
    if (baselineMatch) {
      completedBaselineRuns = Math.max(completedBaselineRuns, Number(baselineMatch[1]));
      totalBaselineRuns = Math.max(totalBaselineRuns, Number(baselineMatch[2]));
      stage = "baseline";
    }

    if (line.includes("[stage:analysis] started")) {
      stage = "analysis";
    }

    if (line.includes("Error:") || line.includes("error:")) {
      errorLines += 1;
    }
  }

  const simTotal = Math.max(totalSessions + totalBaselineRuns, 1);
  const simDone = Math.min(completedSessions + completedBaselineRuns, simTotal);
  const simProgress = simDone / simTotal;
  const analysisProgress = record.stages.analysis.status === "completed"
    ? 1
    : record.stages.analysis.status === "running"
      ? 0.5
      : 0;

  const weighted = 0.8 * simProgress + 0.2 * analysisProgress;

  return {
    stage,
    completedSessions,
    totalSessions,
    completedBaselineRuns,
    totalBaselineRuns,
    errorLines,
    percent: Math.round(weighted * 100),
  };
}

export async function readRunLogs(runId: string, tail = 200): Promise<string[]> {
  const logPath = resolveRunLogPath(runId);
  const handle = await fs.open(logPath, "r");

  try {
    const stats = await handle.stat();
    if (stats.size <= 0) {
      return [];
    }

    // Read only the tail of the log file to keep polling memory usage bounded.
    const maxBytes = 256 * 1024;
    const bytesToRead = Math.min(stats.size, maxBytes);
    const start = stats.size - bytesToRead;
    const buffer = Buffer.alloc(bytesToRead);
    await handle.read(buffer, 0, bytesToRead, start);

    let content = buffer.toString("utf-8");
    if (start > 0) {
      const firstNewline = content.indexOf("\n");
      content = firstNewline >= 0 ? content.slice(firstNewline + 1) : "";
    }

    const lines = content
      .split(/\r?\n/)
      .map((line) => line.trimEnd())
      .filter((line) => line.length > 0);
    return lines.slice(-tail);
  } finally {
    await handle.close();
  }
}

export async function listArtifacts(record: RunRecord): Promise<ArtifactInfo[]> {
  const entries = await Promise.all(
    (Object.keys(record.artifacts) as Array<keyof RunArtifacts>).map(async (key) => {
      const relativePath = record.artifacts[key];
      const absolutePath = resolveFromRepo(relativePath);
      let exists = false;

      try {
        await fs.access(absolutePath);
        exists = true;
      } catch {
        exists = false;
      }

      return {
        key,
        label: ARTIFACT_LABELS[key],
        path: relativePath,
        exists,
        downloadUrl: `/api/runs/${record.runId}/artifact?key=${key}`,
      } satisfies ArtifactInfo;
    }),
  );

  return entries;
}

export async function listRuns(): Promise<RunRecord[]> {
  const records = await listRunRecords();
  return records.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
}

export async function createAndStartRun(inputConfig: Partial<RunConfig> | undefined): Promise<RunRecord> {
  if (runCreationLock) {
    throw new Error("Another run creation request is in progress. Please retry in a moment.");
  }

  runCreationLock = true;

  try {
    if (!(await hasGeminiApiKey())) {
      throw new Error("GEMINI_API_KEY is not set. Add it to .env before launching a run.");
    }

    const config = normalizeRunConfig(inputConfig);
    const runs = await listRuns();
    const hasActive = runs.some((run) => run.stages.simulation.status === "running");
    if (hasActive) {
      throw new Error("Another simulation run is already active. Cancel it before starting a new one.");
    }

    const personaCount = await readPersonaCount(config.personasPath);
    const record = await createRunRecord(config, personaCount);

    await updateRunRecord(record.runId, (current) => ({
      ...current,
      lifecycleStatus: "running",
      currentStage: "simulation",
      stages: {
        ...current.stages,
        simulation: {
          ...current.stages.simulation,
          status: "running",
          startedAt: nowIso(),
          error: undefined,
        },
      },
    }));

    const pid = await startStageProcess(record.runId, "simulation", buildSimulationArgs(record));

    await updateRunRecord(record.runId, (current) => ({
      ...current,
      pids: {
        ...current.pids,
        simulation: pid > 0 ? pid : undefined,
      },
    }));

    return readRunRecord(record.runId);
  } finally {
    runCreationLock = false;
  }
}

export async function getRunDetails(runId: string): Promise<{
  run: RunRecord;
  progress: RunProgress;
  logs: string[];
  artifacts: ArtifactInfo[];
}> {
  const run = await readRunRecord(runId);
  const logs = await readRunLogs(runId, 150);
  const progress = parseProgressFromLogs(logs, run);
  const artifacts = await listArtifacts(run);
  return {
    run,
    progress,
    logs,
    artifacts,
  };
}

export async function cancelRun(runId: string): Promise<RunRecord> {
  const run = await readRunRecord(runId);
  const pid = run.pids.simulation;

  if (!pid || run.stages.simulation.status !== "running") {
    return run;
  }

  try {
    process.kill(pid, "SIGTERM");
  } catcsimPid = run.pids.simulation;
  const analysisPid = run.pids.analysis;

  if (simPid && run.stages.simulation.status === "running") {
    try {
      process.kill(simPid, "SIGTERM");
    } catch {
      // no-op
    }
  }

  if (analysisPid && run.stages.analysis.status === "running") {
    try {
      process.kill(analysisPid, "SIGTERM");
    } catch {
      // no-op
    }
  }

  const updated = await updateRunRecord(runId, (current) => {
    const next = { ...current };
    if (next.stages.simulation.status === "running") {
      next.stages.simulation.status = "canceled";
      next.stages.simulation.endedAt = new Date().toISOString();
    }
    if (next.stages.analysis.status === "running") {
      next.stages.analysis.status = "canceled";
      next.stages.analysis.endedAt = new Date().toISOString();
    }
    next.lifecycleStatus = "canceled";
    return next;
  });

  return updated;
}

export async function deleteRun(runId: string): Promise<void> {
  const run = await readRunRecord(runId);
  
  // 1. Kill if running
  if (run.lifecycleStatus === "running") {
    await cancelRun(runId);
  }

  // 2. Delete run directory
  const runDir = resolveRunDir(runId);
  try {
    await fs.rm(runDir, { recursive: true, force: true });
  } catch (err) {
    console.error(`Failed to delete run directory ${runDir}:`, err);
  }

  // 3. Update index
  const indexPath = resolveRunsIndexPath();
  const raw = await fs.readFile(indexPath, "utf-8");
  const ids = JSON.parse(raw) as string[];
  const nextIds = ids.filter(id => id !== runId);
  await fs.writeFile(indexPath, JSON.stringify(nextIds, null, 2), "utf-8");
}: nowIso(),
      },
    },
    pids: {
      ...current.pids,
      simulation: undefined,
    },
  }));

  await appendLog(runId, "Simulation canceled by user request.");
  return updated;
}

export async function triggerAnalysis(runId: string): Promise<RunRecord> {
  const run = await readRunRecord(runId);

  if (run.stages.simulation.status !== "completed") {
    throw new Error("Simulation must complete before analysis can start.");
  }
  if (run.stages.analysis.status === "running") {
    throw new Error("Analysis is already running.");
  }

  await updateRunRecord(runId, (current) => ({
    ...current,
    lifecycleStatus: "running",
    currentStage: "analysis",
    stages: {
      ...current.stages,
      analysis: {
        ...current.stages.analysis,
        status: "running",
        startedAt: nowIso(),
        endedAt: undefined,
        error: undefined,
      },
    },
  }));

  const pid = await startStageProcess(runId, "analysis", buildAnalyzeArgs(run));

  const updated = await updateRunRecord(runId, (current) => ({
    ...current,
    pids: {
      ...current.pids,
      analysis: pid > 0 ? pid : undefined,
    },
  }));

  return updated;
}

function normalizePaperPath(input: string, fallback: string): string {
  const value = input.trim() || fallback;
  const absolutePath = path.isAbsolute(value) ? value : resolveFromRepo(value);
  if (!ensurePathWithinRepo(absolutePath)) {
    throw new Error("Paper path must be inside the repository workspace.");
  }
  return toRepoRelative(absolutePath);
}

export async function triggerPaperUpdate(
  runId: string,
  input: { paperPath?: string; inplace?: boolean; outputPath?: string },
): Promise<RunRecord> {
  const run = await readRunRecord(runId);

  if (run.stages.analysis.status !== "completed") {
    throw new Error("Analysis must complete before paper update can start.");
  }
  if (run.stages.paper_update.status === "running") {
    throw new Error("Paper update is already running.");
  }

  const inplace = Boolean(input.inplace);
  const paperPath = normalizePaperPath(input.paperPath ?? run.paperUpdate.paperPath, run.paperUpdate.paperPath);
  const outputPath = inplace
    ? paperPath
    : normalizePaperPath(input.outputPath ?? run.artifacts.updatedPaperDocx, run.artifacts.updatedPaperDocx);
  const paperAbsolute = resolveFromRepo(paperPath);
  const backupPath = toRepoRelative(path.join(path.dirname(paperAbsolute), `${path.parse(paperAbsolute).name}.backup.docx`));

  await updateRunRecord(runId, (current) => ({
    ...current,
    lifecycleStatus: "running",
    currentStage: "paper_update",
    stages: {
      ...current.stages,
      paper_update: {
        ...current.stages.paper_update,
        status: "running",
        startedAt: nowIso(),
        endedAt: undefined,
        error: undefined,
      },
    },
    artifacts: {
      ...current.artifacts,
      updatedPaperDocx: outputPath,
      paperBackupDocx: backupPath,
    },
    paperUpdate: {
      paperPath,
      inplace,
      outputPath,
      backupPath,
    },
  }));

  const current = await readRunRecord(runId);
  const pid = await startStageProcess(runId, "paper_update", buildPaperUpdateArgs(current));

  return updateRunRecord(runId, (next) => ({
    ...next,
    pids: {
      ...next.pids,
      paper_update: pid > 0 ? pid : undefined,
    },
  }));
}

function parseCsvRows(text: string, maxRows: number): Array<Record<string, string>> {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return [];
  }

  const headers = lines[0].split(",").map((value) => value.trim());
  const rows = lines.slice(1, maxRows + 1);

  return rows.map((line) => {
    const values = line.split(",");
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = values[index]?.trim() ?? "";
    });
    return row;
  });
}

export async function readResultsPayload(runId: string): Promise<ResultsPayload> {
  const run = await readRunRecord(runId);
  const metricsPath = resolveFromRepo(run.artifacts.metricsSummaryJson);
  const figurePath = resolveFromRepo(run.artifacts.resultsFigurePng);
  const resultsCsvPath = resolveFromRepo(run.artifacts.resultsCsv);
  const baselineCsvPath = resolveFromRepo(run.artifacts.baselineResultsCsv);

  let metrics: Record<string, unknown> | null = null;
  let rows: Array<Record<string, string>> = [];
  let baselineRows: Array<Record<string, string>> = [];
  let chartUrl: string | null = null;

  try {
    const raw = await fs.readFile(metricsPath, "utf-8");
    metrics = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    metrics = null;
  }

  try {
    const csv = await fs.readFile(resultsCsvPath, "utf-8");
    rows = parseCsvRows(csv, 50);
  } catch {
    rows = [];
  }

  try {
    const csv = await fs.readFile(baselineCsvPath, "utf-8");
    baselineRows = parseCsvRows(csv, 50);
  } catch {
    baselineRows = [];
  }

  try {
    await fs.access(figurePath);
    chartUrl = `/api/runs/${runId}/artifact?key=resultsFigurePng`;
  } catch {
    chartUrl = null;
  }

  return {
    metrics,
    chartUrl,
    rows,
    baselineRows,
    artifacts: await listArtifacts(run),
  };
}

export async function resolveArtifact(
  runId: string,
  key: keyof RunArtifacts,
): Promise<{
  content: Buffer;
  fileName: string;
  contentType: string;
}> {
  const run = await readRunRecord(runId);
  const relative = run.artifacts[key];
  const absolute = resolveFromRepo(relative);

  if (!ensurePathWithinRepo(absolute)) {
    throw new Error("Resolved artifact path is outside the workspace.");
  }

  const content = await fs.readFile(absolute);
  const ext = path.extname(absolute).toLowerCase();

  const contentType =
    ext === ".json"
      ? "application/json"
      : ext === ".csv"
        ? "text/csv"
        : ext === ".png"
          ? "image/png"
          : "application/octet-stream";

  return {
    content,
    fileName: path.basename(absolute),
    contentType,
  };
}

export async function readRunById(runId: string): Promise<RunRecord> {
  return readRunRecord(runId);
}
