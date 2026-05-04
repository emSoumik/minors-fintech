"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/Header";
import { Activity, Loader2, XCircle } from "lucide-react";
import { cancelRun, getRunDetails, getRunLogs, listRuns } from "@/lib/api";
import { RunRecord } from "@/lib/backend/types";

export function MonitorContent() {
  const searchParams = useSearchParams();
  const initialRunId = searchParams.get("runId") ?? "";

  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [selectedRunId, setSelectedRunId] = useState(initialRunId);
  const [details, setDetails] = useState<Awaited<ReturnType<typeof getRunDetails>> | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isRefreshingDetailsRef = useRef(false);
  const logsContainerRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);

  const refreshRuns = useCallback(async () => {
    try {
      const loadedRuns = await listRuns();
      setRuns(loadedRuns);
      if (!selectedRunId && loadedRuns.length > 0) {
        setSelectedRunId(loadedRuns[0].runId);
      }
    } catch (refreshError) {
      const message = refreshError instanceof Error ? refreshError.message : String(refreshError);
      setError(message);
    }
  }, [selectedRunId]);

  const refreshDetails = useCallback(async () => {
    if (!selectedRunId) {
      setDetails(null);
      return;
    }

    if (isRefreshingDetailsRef.current) {
      return;
    }

    isRefreshingDetailsRef.current = true;
    setIsLoading(true);
    try {
      const payload = await getRunDetails(selectedRunId);
      setDetails(payload);
      setError(null);
    } catch (detailsError) {
      const message = detailsError instanceof Error ? detailsError.message : String(detailsError);
      setError(message);
    } finally {
      setIsLoading(false);
      isRefreshingDetailsRef.current = false;
    }
  }, [selectedRunId]);

  const loadInitialLogs = useCallback(async () => {
    if (!selectedRunId) {
      setLogs([]);
      return;
    }

    try {
      const initialLogs = await getRunLogs(selectedRunId, 500);
      setLogs(initialLogs);
    } catch (logsError) {
      const message = logsError instanceof Error ? logsError.message : String(logsError);
      setError(message);
    }
  }, [selectedRunId]);

  useEffect(() => {
    void refreshRuns();
  }, [refreshRuns]);

  useEffect(() => {
    void refreshDetails();
    void loadInitialLogs();

    if (!selectedRunId) {
      return;
    }

    const interval = window.setInterval(() => {
      void refreshDetails();
    }, 2000);

    return () => window.clearInterval(interval);
  }, [refreshDetails, loadInitialLogs, selectedRunId]);

  useEffect(() => {
    if (shouldAutoScrollRef.current && logsContainerRef.current) {
      logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight;
    }
  }, [logs]);

  useEffect(() => {
    if (!selectedRunId) {
      return;
    }

    const eventSource = new EventSource(`/api/runs/${selectedRunId}/logs?stream=true`);
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.line) {
          setLogs((prev) => [...prev, data.line].slice(-500));
        }
      } catch {
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [selectedRunId]);

  const selectedRun = useMemo(
    () => runs.find((run) => run.runId === selectedRunId) ?? null,
    [runs, selectedRunId],
  );

  const cancelSelectedRun = async () => {
    if (!selectedRunId || isCancelling) {
      return;
    }

    setIsCancelling(true);
    try {
      await cancelRun(selectedRunId);
      await refreshRuns();
      await refreshDetails();
    } catch (cancelError) {
      const message = cancelError instanceof Error ? cancelError.message : String(cancelError);
      setError(message);
    } finally {
      setIsCancelling(false);
    }
  };

  const canCancel = details?.run.stages.simulation.status === "running";

  return (
    <div className="flex h-full flex-col bg-stone-50/50">
      <Header
        title="Run Monitor"
        environment="PRODUCTION"
        status={details?.run.lifecycleStatus === "running" ? "active" : "idle"}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 overflow-y-auto p-8 pb-20">
        <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedRunId}
              onChange={(event) => setSelectedRunId(event.target.value)}
              className="min-w-[340px] rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700"
            >
              {runs.length === 0 ? <option value="">No runs available</option> : null}
              {runs.map((run) => (
                <option key={run.runId} value={run.runId}>
                  {run.runId} | {run.lifecycleStatus}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={refreshDetails}
              className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-extrabold uppercase tracking-widest text-stone-600 transition hover:bg-stone-100"
            >
              Refresh
            </button>

            <button
              type="button"
              onClick={cancelSelectedRun}
              disabled={!canCancel || isCancelling}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-extrabold uppercase tracking-widest text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCancelling ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
              Cancel Run
            </button>
          </div>

          {error ? (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </p>
          ) : null}
        </section>

        <section className="grid grid-cols-4 gap-4">
          <MetricCard label="Lifecycle" value={details?.run.lifecycleStatus ?? "n/a"} />
          <MetricCard
            label="Stage"
            value={details?.run.currentStage ?? "idle"}
            helper={details?.progress.stage ?? "idle"}
          />
          <MetricCard
            label="Progress"
            value={`${details?.progress.percent ?? 0}%`}
            helper={`${details?.progress.completedSessions ?? 0}/${details?.progress.totalSessions ?? 0} sessions`}
          />
          <MetricCard
            label="Baseline"
            value={`${details?.progress.completedBaselineRuns ?? 0}/${details?.progress.totalBaselineRuns ?? 0}`}
            helper="completed/total"
          />
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-black tracking-tight text-stone-900">Stage Status</h3>
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-stone-500" /> : null}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <StageCard title="Simulation" status={details?.run.stages.simulation.status ?? "pending"} />
            <StageCard title="Analysis" status={details?.run.stages.analysis.status ?? "pending"} />
          </div>
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-stone-900 transition-all"
              style={{ width: `${details?.progress.percent ?? 0}%` }}
            />
          </div>
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-black tracking-tight text-stone-900">Artifact Registry</h3>
            {selectedRun ? (
              <Link
                href={`/results?runId=${selectedRun.runId}`}
                className="text-xs font-extrabold uppercase tracking-widest text-stone-600 hover:text-stone-900"
              >
                Open Results
              </Link>
            ) : null}
          </div>
          <div className="space-y-2">
            {details?.artifacts.map((artifact) => (
              <div
                key={artifact.key}
                className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-4 py-2"
              >
                <div>
                  <p className="text-sm font-bold text-stone-800">{artifact.label}</p>
                  <p className="text-xs text-stone-500">{artifact.path}</p>
                </div>
                {artifact.exists ? (
                  <a
                    href={artifact.downloadUrl}
                    className="text-xs font-extrabold uppercase tracking-widest text-stone-700 hover:text-stone-900"
                  >
                    Download
                  </a>
                ) : (
                  <span className="text-xs font-bold uppercase tracking-widest text-stone-400">Pending</span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm h-[500px]">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-stone-700" />
              <h3 className="text-lg font-black tracking-tight text-stone-900">Live Logs</h3>
              <span className="text-xs font-medium text-stone-500">({logs.length} lines)</span>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-stone-600">
              <input
                type="checkbox"
                checked={shouldAutoScrollRef.current}
                onChange={(e) => {
                  shouldAutoScrollRef.current = e.target.checked;
                }}
                className="rounded border-stone-300"
              />
              Auto-scroll
            </label>
          </div>
          <div
            ref={logsContainerRef}
            onScroll={(e) => {
              const target = e.currentTarget;
              const isAtBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 50;
              shouldAutoScrollRef.current = isAtBottom;
            }}
            className="h-[420px] overflow-auto rounded-xl border border-stone-200 bg-stone-950 p-4 font-mono text-xs text-stone-100"
          >
            {logs.length ? (
              logs.map((line, index) => (
                <p key={`${line}-${index}`} className="leading-relaxed whitespace-pre-wrap">
                  {line}
                </p>
              ))
            ) : (
              <p className="text-stone-400">No logs yet for this run.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function MetricCard({ label, value, helper }: { label: string; value: string; helper?: string }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <p className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400">{label}</p>
      <p className="mt-2 text-2xl font-black tracking-tight text-stone-900">{value}</p>
      {helper ? <p className="mt-1 text-xs font-medium text-stone-500">{helper}</p> : null}
    </div>
  );
}

function StageCard({ title, status }: { title: string; status: string }) {
  const tone =
    status === "completed"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "running"
        ? "border-indigo-200 bg-indigo-50 text-indigo-700"
        : status === "failed"
          ? "border-rose-200 bg-rose-50 text-rose-700"
          : status === "canceled"
            ? "border-amber-200 bg-amber-50 text-amber-700"
            : "border-stone-200 bg-stone-50 text-stone-500";

  return (
    <div className={`rounded-xl border p-4 ${tone}`}>
      <p className="text-xs font-extrabold uppercase tracking-widest">{title}</p>
      <p className="mt-2 text-sm font-black uppercase tracking-widest">{status}</p>
    </div>
  );
}
