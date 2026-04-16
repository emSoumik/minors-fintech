export type RunLifecycleStatus = "queued" | "running" | "completed" | "failed" | "canceled";

export type RunStage = "simulation" | "analysis" | "paper_update";

export type StageStatus = "pending" | "running" | "completed" | "failed" | "canceled";

export interface RunConfig {
  personasPath: string;
  repeats: number;
  baselineRuns: number;
  maxSteps: number;
  model: string;
  temperature: number;
  maxParallel: number;
  sleep: number;
  skipBaseline: boolean;
}

export interface StageRecord {
  status: StageStatus;
  startedAt?: string;
  endedAt?: string;
  exitCode?: number;
  error?: string;
}

export interface RunArtifacts {
  simulationResultsJson: string;
  resultsCsv: string;
  baselineResultsJson: string;
  baselineResultsCsv: string;
  metricsSummaryJson: string;
  resultsFigurePng: string;
  updatedPaperDocx: string;
  paperBackupDocx: string;
}

export interface PaperUpdateState {
  paperPath: string;
  inplace: boolean;
  outputPath: string;
  backupPath: string;
}

export interface RunRecord {
  runId: string;
  createdAt: string;
  updatedAt: string;
  lifecycleStatus: RunLifecycleStatus;
  currentStage: RunStage | "idle";
  config: RunConfig;
  personaCount: number;
  artifactsDir: string;
  logPath: string;
  stages: {
    simulation: StageRecord;
    analysis: StageRecord;
    paper_update: StageRecord;
  };
  pids: {
    simulation?: number;
    analysis?: number;
    paper_update?: number;
  };
  artifacts: RunArtifacts;
  paperUpdate: PaperUpdateState;
}

export interface LogEntry {
  lineNumber: number;
  text: string;
}

export interface RunProgress {
  stage: "simulation" | "baseline" | "analysis" | "paper_update" | "idle";
  completedSessions: number;
  totalSessions: number;
  completedBaselineRuns: number;
  totalBaselineRuns: number;
  errorLines: number;
  percent: number;
}

export interface ArtifactInfo {
  key: keyof RunArtifacts;
  label: string;
  path: string;
  exists: boolean;
  downloadUrl: string;
}

export interface ResultsPayload {
  metrics: Record<string, unknown> | null;
  chartUrl: string | null;
  rows: Array<Record<string, string>>;
  baselineRows: Array<Record<string, string>>;
  artifacts: ArtifactInfo[];
}
