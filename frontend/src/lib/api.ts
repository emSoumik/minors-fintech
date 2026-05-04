import { ArtifactInfo, ResultsPayload, RunRecord, RunConfig } from "@/lib/backend/types";

export interface RunDetailsResponse {
  run: RunRecord;
  progress: {
    stage: "simulation" | "baseline" | "analysis" | "idle";
    completedSessions: number;
    totalSessions: number;
    completedBaselineRuns: number;
    totalBaselineRuns: number;
    errorLines: number;
    percent: number;
  };
  logs: string[];
  artifacts: ArtifactInfo[];
}

async function parseJson<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type") ?? "";
  const rawBody = await response.text();

  if (!contentType.includes("application/json")) {
    const preview = rawBody.trim().slice(0, 180);
    throw new Error(preview ? `Unexpected non-JSON response (${response.status}): ${preview}` : `Unexpected non-JSON response (${response.status})`);
  }

  const payload = (rawBody ? (JSON.parse(rawBody) as T & { error?: string }) : ({} as T & { error?: string }));
  if (!response.ok) {
    const message = (payload as { error?: string }).error || `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload;
}

export async function listRuns(): Promise<RunRecord[]> {
  const response = await fetch("/api/runs", { cache: "no-store" });
  const payload = await parseJson<{ runs: RunRecord[] }>(response);
  return payload.runs;
}

export async function createRun(config: Partial<RunConfig>): Promise<RunRecord> {
  const response = await fetch("/api/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ config }),
  });

  const payload = await parseJson<{ run: RunRecord }>(response);
  return payload.run;
}

export async function getRunDetails(runId: string): Promise<RunDetailsResponse> {
  const response = await fetch(`/api/runs/${runId}`, { cache: "no-store" });
  return parseJson<RunDetailsResponse>(response);
}

export async function cancelRun(runId: string): Promise<RunRecord> {
  const response = await fetch(`/api/runs/${runId}/cancel`, { method: "POST" });
  const payload = await parseJson<{ run: RunRecord }>(response);
  return payload.run;
}

export async function triggerAnalysis(runId: string): Promise<RunRecord> {
  const response = await fetch(`/api/runs/${runId}/analyze`, { method: "POST" });
  const payload = await parseJson<{ run: RunRecord }>(response);
  return payload.run;
}

export async function getResults(runId: string): Promise<ResultsPayload> {
  const response = await fetch(`/api/runs/${runId}/results`, { cache: "no-store" });
  return parseJson<ResultsPayload>(response);
}

export async function getRunLogs(runId: string, tail = 500): Promise<string[]> {
  const response = await fetch(`/api/runs/${runId}/logs?tail=${tail}`, { cache: "no-store" });
  const payload = await parseJson<{ logs: string[] }>(response);
  return payload.logs;
}
