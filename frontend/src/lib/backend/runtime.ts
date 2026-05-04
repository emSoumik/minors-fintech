import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { createWriteStream, existsSync } from "node:fs";
import path from "node:path";
import {
  ensurePathWithinRepo,
  resolveFromRepo,
  resolveRunDir,
  resolveRunLogPath,
  resolveRunsIndexPath,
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

const PYTHON_BIN = process.env.PYTHON_BIN || path.resolve(process.cwd(), "..", "venv", "bin", "python");

let runCreationLock = false;

async function hasGeminiApiKey(): Promise<boolean> {
  const processValue = process.env.GEMINI_API_KEY?.trim();
  if (processValue) {
    return true;
  }

  const envPath = path.resolve(process.cwd(), "..", ".env");
  try {
    const raw = await fs.readFile(envPath, "utf-8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.startsWith("GEMINI_API_KEY=")) {
        continue;
      }

      const value = trimmed.slice("GEMINI_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
      return Boolean(value && !value.toLowerCase().includes("your_api_key"));
    }
  } catch {
    return false;
  }

  return false;
}

const ARTIFACT_LABELS: Record<keyof RunArtifacts, string> = {
  simulationResultsJson: "Simulation Results",
  resultsCsv: "Results CSV",
  baselineResultsJson: "Baseline Results",
  baselineResultsCsv: "Baseline CSV",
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
  const args = [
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
  
  if (record.config.maxSteps <= 5) {
    args.push("--quick");
  }
  
  return args;
}

async function appendLog(runId: string, message: string): Promise<void> {
  await fs.appendFile(resolveRunLogPath(runId), `[${nowIso()}] ${message}\n`, "utf-8");
}

function deriveLifecycleStatus(record: RunRecord): RunLifecycleStatus {
  const { simulation, analysis } = record.stages;
  if (simulation.status === "running" || analysis.status === "running") {
    return "running";
  }
  if (simulation.status === "failed" || analysis.status === "failed") {
    return "failed";
  }
  if (simulation.status === "canceled" || analysis.status === "canceled") {
    return "canceled";
  }
  if (simulation.status === "completed" && analysis.status === "completed") {
    return "completed";
  }
  return record.lifecycleStatus;
}

async function startStageProcess(runId: string, stage: RunStage, args: string[]): Promise<number> {
  await appendLog(runId, `[stage:${stage}] started`);

  const logWriter = createWriteStream(resolveRunLogPath(runId), { flags: "a" });
  const proc = spawn(PYTHON_BIN, args, {
    cwd: path.resolve(process.cwd(), ".."),
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  proc.stdout.pipe(logWriter);
  proc.stderr.pipe(logWriter);

  proc.on("close", async (code, signal) => {
    await updateRunRecord(runId, (record) => {
      const next = { ...record };
      const stageRecord = { ...next.stages[stage] };

      if (signal === "SIGTERM") {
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

    void appendLog(runId, `[stage:${stage}] finished code=${code ?? "null"} signal=${signal ?? "none"}`);
    logWriter.end();

    if (stage === "simulation" && code === 0) {
      await appendLog(runId, "Simulation completed successfully. Auto-triggering analysis...");
      try {
        await triggerAnalysis(runId);
      } catch (analysisError) {
        await appendLog(runId, `Failed to auto-trigger analysis: ${String(analysisError)}`);
      }
    }
  });

  proc.on("error", (error) => {
    void appendLog(runId, `[stage:${stage}] process error: ${String(error)}`);
    void updateRunRecord(runId, (record) => {
      const next = { ...record };
      const stageRecord = { ...next.stages[stage]};
      stageRecord.status = "failed";
      stageRecord.error = `Process spawn error: ${String(error)}`;
      stageRecord.endedAt = nowIso();
      next.stages = { ...next.stages, [stage]: stageRecord };
      next.lifecycleStatus = "failed";
      return next;
    }).catch(async (err) => {
      await appendLog(runId, `[stage:${stage}] failed to persist error state: ${String(err)}`);
    });
  });

  return proc.pid ?? -1;
}

function parseProgressFromLogs(lines: string[], record: RunRecord): RunProgress {
  const sessionRegex = /Session\s+(\d+)\/(\d+)/i;
  const baselineRegex = /Baseline\s+(\d+)\/(\d+)/i;
  const warningRegex = /Warning|warning/i;

  let completedSessions = 0;
  let totalSessions = record.personaCount * record.config.repeats;
  let completedBaselineRuns = 0;
  let totalBaselineRuns = record.config.skipBaseline ? 0 : record.config.baselineRuns;
  let errorLines = 0;
  let warningLines = 0;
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
    if (warningRegex.test(line)) {
      warningLines += 1;
    }
  }

  const simTotal = Math.max(totalSessions + totalBaselineRuns, 1);
  const simDone = Math.min(completedSessions + completedBaselineRuns, simTotal);
  const simProgress = simDone / simTotal;
  const analysisProgress = record.stages.analysis.status === "completed" ? 1 : record.stages.analysis.status === "running" ? 0.5 : 0;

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
  const artifacts = await Promise.all(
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
      };
    }),
  );

  return artifacts;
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
    const totalSessions = personaCount * config.repeats + (config.skipBaseline ? 0 : config.baselineRuns);
    
    if (totalSessions > 10) {
      throw new Error(`Total sessions (${totalSessions}) exceeds maximum limit of 10. Reduce repeats or baseline runs.`);
    }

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
  const simPid = run.pids.simulation;
  const analysisPid = run.pids.analysis;

  if (simPid) {
    try {
      process.kill(simPid, "SIGTERM");
    } catch {
      // no-op
    }
  }

  if (analysisPid) {
    try {
      process.kill(analysisPid, "SIGTERM");
    } catch {
      // no-op
    }
  }

  const updated = await updateRunRecord(runId, (current) => ({
    ...current,
    lifecycleStatus: "canceled",
    currentStage: "idle",
    stages: {
      ...current.stages,
      simulation:
        current.stages.simulation.status === "running"
          ? { ...current.stages.simulation, status: "canceled", endedAt: nowIso() }
          : current.stages.simulation,
      analysis:
        current.stages.analysis.status === "running"
          ? { ...current.stages.analysis, status: "canceled", endedAt: nowIso() }
          : current.stages.analysis,
    },
    pids: {
      simulation: undefined,
      analysis: undefined,
    },
  }));

  await appendLog(runId, "Run canceled by user request.");
  return updated;
}

export async function deleteRun(runId: string): Promise<void> {
  const run = await readRunRecord(runId);
  if (run.lifecycleStatus === "running") {
    await cancelRun(runId);
  }

  await fs.rm(resolveRunDir(runId), { recursive: true, force: true });

  const indexPath = resolveRunsIndexPath();
  const raw = await fs.readFile(indexPath, "utf-8");
  const ids = JSON.parse(raw) as string[];
  const nextIds = ids.filter((id) => id !== runId);
  await fs.writeFile(indexPath, `${JSON.stringify(nextIds, null, 2)}\n`, "utf-8");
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

  return updateRunRecord(runId, (current) => ({
    ...current,
    pids: {
      ...current.pids,
      analysis: pid > 0 ? pid : undefined,
    },
  }));
}

function normalizePaperPath(input: string, fallback: string): string {
  const value = input.trim() || fallback;
  const absolutePath = path.isAbsolute(value) ? value : resolveFromRepo(value);
  if (!ensurePathWithinRepo(absolutePath)) {
    throw new Error("Paper path must be inside the repository workspace.");
  }
  return toRepoRelative(absolutePath);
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
  return lines.slice(1, maxRows + 1).map((line) => {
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
    metrics = JSON.parse(await fs.readFile(metricsPath, "utf-8")) as Record<string, unknown>;
  } catch {
    metrics = null;
  }

  try {
    rows = parseCsvRows(await fs.readFile(resultsCsvPath, "utf-8"), 50);
  } catch {
    rows = [];
  }

  try {
    baselineRows = parseCsvRows(await fs.readFile(baselineCsvPath, "utf-8"), 50);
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
          : ext === ".docx"
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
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