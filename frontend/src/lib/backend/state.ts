import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import {
  REPO_ROOT,
  RUNS_ROOT,
  resolveRunArtifactsDir,
  resolveRunDir,
  resolveRunLogPath,
  resolveRunMetadataPath,
  resolveRunsIndexPath,
  resolveFromRepo,
  toRepoRelative,
} from "@/lib/backend/paths";
import { RunArtifacts, RunConfig, RunRecord } from "@/lib/backend/types";

const DEFAULT_CONFIG: RunConfig = {
  personasPath: "data/personas.json",
  repeats: 1,
  baselineRuns: 4,
  maxSteps: 10,
  model: "gemini-3.1-flash-lite-preview",
  temperature: 0.6,
  maxParallel: 4,
  sleep: 0.8,
  skipBaseline: false,
};

const MIN_PARALLEL = 1;
const MAX_PARALLEL = 4;
const MAX_BASELINE_RUNS = 4;
const MAX_SLEEP_SECONDS = 10;

async function writeFileAtomic(targetPath: string, content: string): Promise<void> {
  const directory = path.dirname(targetPath);
  await fs.mkdir(directory, { recursive: true });

  const tempPath = `${targetPath}.${randomUUID()}.tmp`;
  await fs.writeFile(tempPath, content, "utf-8");
  await fs.rename(tempPath, targetPath);
}

export function normalizeRunConfig(raw: Partial<RunConfig> | undefined): RunConfig {
  const input = raw ?? {};
  const repeats = Number.isFinite(input.repeats) ? Number(input.repeats) : DEFAULT_CONFIG.repeats;
  const baselineRuns = Number.isFinite(input.baselineRuns)
    ? Number(input.baselineRuns)
    : DEFAULT_CONFIG.baselineRuns;
  const maxSteps = Number.isFinite(input.maxSteps) ? Number(input.maxSteps) : DEFAULT_CONFIG.maxSteps;
  const temperature = Number.isFinite(input.temperature)
    ? Number(input.temperature)
    : DEFAULT_CONFIG.temperature;
  const maxParallelInput = Number.isFinite(input.maxParallel)
    ? Number(input.maxParallel)
    : DEFAULT_CONFIG.maxParallel;

  return {
    personasPath: input.personasPath?.trim() || DEFAULT_CONFIG.personasPath,
    repeats: Math.max(1, Math.min(10, Math.floor(repeats))),
    baselineRuns: Math.max(0, Math.min(MAX_BASELINE_RUNS, Math.floor(baselineRuns))),
    maxSteps: Math.max(1, Math.min(50, Math.floor(maxSteps))),
    model: input.model?.trim() || DEFAULT_CONFIG.model,
    temperature: Math.max(0, Math.min(2, temperature)),
    maxParallel: Math.max(MIN_PARALLEL, Math.min(MAX_PARALLEL, Math.floor(maxParallelInput))),
    sleep: Number.isFinite(input.sleep)
      ? Math.max(0, Math.min(MAX_SLEEP_SECONDS, Number(input.sleep)))
      : DEFAULT_CONFIG.sleep,
    skipBaseline: Boolean(input.skipBaseline),
  };
}

export async function ensureRunStorage(): Promise<void> {
  await fs.mkdir(RUNS_ROOT, { recursive: true });
  const indexPath = resolveRunsIndexPath();
  try {
    await fs.access(indexPath);
  } catch {
    await fs.writeFile(indexPath, "[]\n", "utf-8");
  }
}

function buildArtifacts(runId: string): RunArtifacts {
  const artifactsDir = resolveRunArtifactsDir(runId);
  return {
    simulationResultsJson: toRepoRelative(`${artifactsDir}/simulation_results.json`),
    resultsCsv: toRepoRelative(`${artifactsDir}/results.csv`),
    baselineResultsJson: toRepoRelative(`${artifactsDir}/baseline_results.json`),
    baselineResultsCsv: toRepoRelative(`${artifactsDir}/baseline_results.csv`),
    metricsSummaryJson: toRepoRelative(`${artifactsDir}/metrics_summary.json`),
    resultsFigurePng: toRepoRelative(`${artifactsDir}/results_figure.png`),
    updatedPaperDocx: toRepoRelative(`${artifactsDir}/conference_paper_SUBS_updated.docx`),
    paperBackupDocx: toRepoRelative(`${artifactsDir}/conference_paper_SUBS.backup.docx`),
  };
}

export async function readPersonaCount(personasPath: string): Promise<number> {
  const absolute = resolveFromRepo(personasPath);
  const raw = await fs.readFile(absolute, "utf-8");
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error(`Personas file must contain a JSON array: ${personasPath}`);
  }
  return parsed.length;
}

export async function createRunRecord(config: RunConfig, personaCount: number): Promise<RunRecord> {
  await ensureRunStorage();
  const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const runDir = resolveRunDir(runId);
  const artifactsDir = resolveRunArtifactsDir(runId);
  const logPath = resolveRunLogPath(runId);

  await fs.mkdir(runDir, { recursive: true });
  await fs.mkdir(artifactsDir, { recursive: true });
  await fs.writeFile(logPath, "", "utf-8");

  const now = new Date().toISOString();
  const record: RunRecord = {
    runId,
    createdAt: now,
    updatedAt: now,
    lifecycleStatus: "queued",
    currentStage: "idle",
    config,
    personaCount,
    artifactsDir: toRepoRelative(artifactsDir),
    logPath: toRepoRelative(logPath),
    stages: {
      simulation: { status: "pending" },
      analysis: { status: "pending" },
      paper_update: { status: "pending" },
    },
    pids: {},
    artifacts: buildArtifacts(runId),
    paperUpdate: {
      paperPath: "docs/paper/conference_paper_SUBS.docx",
      inplace: false,
      outputPath: buildArtifacts(runId).updatedPaperDocx,
      backupPath: buildArtifacts(runId).paperBackupDocx,
    },
  };

  await writeRunRecord(record);
  await appendRunIndex(runId);
  return record;
}

async function appendRunIndex(runId: string): Promise<void> {
  const indexPath = resolveRunsIndexPath();
  const raw = await fs.readFile(indexPath, "utf-8");
  const parsed = JSON.parse(raw) as unknown;
  const ids = Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string") : [];
  ids.unshift(runId);
  const unique = Array.from(new Set(ids));
  await writeFileAtomic(indexPath, `${JSON.stringify(unique, null, 2)}\n`);
}

export async function listRunIds(): Promise<string[]> {
  await ensureRunStorage();
  const raw = await fs.readFile(resolveRunsIndexPath(), "utf-8");
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    return [];
  }
  return parsed.filter((value): value is string => typeof value === "string");
}

export async function writeRunRecord(record: RunRecord): Promise<void> {
  const withTimestamp: RunRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  await writeFileAtomic(
    resolveRunMetadataPath(withTimestamp.runId),
    `${JSON.stringify(withTimestamp, null, 2)}\n`,
  );
}

export async function readRunRecord(runId: string): Promise<RunRecord> {
  const raw = await fs.readFile(resolveRunMetadataPath(runId), "utf-8");
  return JSON.parse(raw) as RunRecord;
}

export async function listRunRecords(): Promise<RunRecord[]> {
  const runIds = await listRunIds();
  const records = await Promise.all(
    runIds.map(async (runId) => {
      try {
        return await readRunRecord(runId);
      } catch {
        return null;
      }
    }),
  );
  return records.filter((record): record is RunRecord => record !== null);
}

export async function updateRunRecord(
  runId: string,
  updater: (record: RunRecord) => RunRecord,
): Promise<RunRecord> {
  const current = await readRunRecord(runId);
  const next = updater(current);
  await writeRunRecord(next);
  return next;
}

export function repoRoot(): string {
  return REPO_ROOT;
}
