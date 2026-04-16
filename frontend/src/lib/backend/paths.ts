import path from "node:path";

export const FRONTEND_ROOT = process.cwd();
export const REPO_ROOT = path.resolve(FRONTEND_ROOT, "..");
export const OUTPUTS_ROOT = path.join(REPO_ROOT, "outputs");
export const RUNS_ROOT = path.join(OUTPUTS_ROOT, ".runs");

export function resolveFromRepo(relativePath: string): string {
  return path.resolve(REPO_ROOT, relativePath);
}

export function toRepoRelative(absolutePath: string): string {
  return path.relative(REPO_ROOT, absolutePath).replaceAll("\\", "/");
}

export function resolveRunDir(runId: string): string {
  return path.join(RUNS_ROOT, runId);
}

export function resolveRunArtifactsDir(runId: string): string {
  return path.join(resolveRunDir(runId), "artifacts");
}

export function resolveRunMetadataPath(runId: string): string {
  return path.join(resolveRunDir(runId), "metadata.json");
}

export function resolveRunLogPath(runId: string): string {
  return path.join(resolveRunDir(runId), "run.log");
}

export function resolveRunsIndexPath(): string {
  return path.join(RUNS_ROOT, "runs.json");
}

export function ensurePathWithinRepo(absolutePath: string): boolean {
  const normalized = path.normalize(absolutePath);
  return normalized.startsWith(path.normalize(REPO_ROOT + path.sep));
}
