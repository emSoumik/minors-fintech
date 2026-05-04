"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Header } from "@/components/Header";
import { ArtifactViewer } from "@/components/ArtifactViewer";
import { Download, TrendingUp, BarChart3, Loader2, Eye, FileJson } from "lucide-react";
import { getResults, getRunDetails, listRuns } from "@/lib/api";
import { ResultsPayload, RunRecord, ArtifactInfo } from "@/lib/backend/types";

export default function ResultsPage() {
  return (
    <Suspense fallback={<ResultsLoading />}>
      <ResultsContent />
    </Suspense>
  );
}

function ResultsLoading() {
  return (
    <div className="flex h-full items-center justify-center bg-stone-50/50">
      <div className="text-center">
        <div className="mb-4 text-2xl">...</div>
        <p className="text-stone-600 font-medium">Loading results...</p>
      </div>
    </div>
  );
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const runIdFromQuery = searchParams.get("runId") ?? "";

  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [selectedRunId, setSelectedRunId] = useState(runIdFromQuery);
  const [payload, setPayload] = useState<ResultsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedArtifact, setSelectedArtifact] = useState<ArtifactInfo | null>(null);

  const loadRuns = useCallback(async () => {
    try {
      const loadedRuns = await listRuns();
      setRuns(loadedRuns);
      if (runIdFromQuery) {
        setSelectedRunId(runIdFromQuery);
      } else if (!selectedRunId && loadedRuns.length > 0) {
        setSelectedRunId(loadedRuns[0].runId);
      }
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : String(loadError);
      setError(message);
    }
  }, [runIdFromQuery, selectedRunId]);

  const loadResults = useCallback(async () => {
    if (!selectedRunId) {
      setPayload(null);
      return;
    }

    setIsLoading(true);
    try {
      const [results] = await Promise.all([
        getResults(selectedRunId),
        getRunDetails(selectedRunId),
      ]);
      setPayload(results);
      setError(null);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : String(loadError);
      setError(message);
      setPayload(null);
    } finally {
      setIsLoading(false);
    }
  }, [selectedRunId]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  const metrics = payload?.metrics ?? {};

  const conversionRate = metricNumber(metrics, ["conversion_rate_pct"]);
  const abandonmentRate = metricNumber(metrics, ["abandonment_rate_pct"]);
  const avgSteps = metricNumber(metrics, ["avg_steps"]);
  const sessionCount = metricNumber(metrics, ["n_sessions"]);

  const tableRows = useMemo(() => payload?.rows ?? [], [payload]);
  const baselineRows = useMemo(() => payload?.baselineRows ?? [], [payload]);
  const headers = useMemo(() => {
    if (tableRows.length > 0) {
      return Object.keys(tableRows[0]);
    }
    if (baselineRows.length > 0) {
      return Object.keys(baselineRows[0]);
    }
    return [] as string[];
  }, [baselineRows, tableRows]);

  const csvArtifact = payload?.artifacts.find((artifact) => artifact.key === "resultsCsv");

  return (
    <div className="flex h-full flex-col bg-stone-50/50">
      <Header title="Results & Analysis" environment="PRODUCTION" status="idle" />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 overflow-y-auto p-8 pb-32">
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
              onClick={loadResults}
              className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-extrabold uppercase tracking-widest text-stone-600 transition hover:bg-stone-100"
            >
              Refresh
            </button>

            {isLoading ? <Loader2 className="h-4 w-4 animate-spin text-stone-500" /> : null}
          </div>

          {error ? (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </p>
          ) : null}
        </section>

        <div className="grid grid-cols-4 gap-6">
          <KPICard label="Conversion Rate" value={formatPercent(conversionRate)} />
          <KPICard label="Abandonment Rate" value={formatPercent(abandonmentRate)} />
          <KPICard label="Average Steps" value={formatNumber(avgSteps, 2)} />
          <KPICard label="Sessions" value={formatInteger(sessionCount)} />
        </div>

        <div className="grid grid-cols-[1fr_360px] gap-8">
          <div className="bg-white rounded-3xl p-8 border border-stone-200 shadow-sm h-96 flex flex-col">
            <h3 className="text-lg font-extrabold text-stone-900 tracking-tight mb-6 flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Results Figure
            </h3>
            <div className="flex-1 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-center">
              {payload?.chartUrl ? (
                <img src={payload.chartUrl} alt="Results chart" className="max-h-full max-w-full object-contain" />
              ) : (
                <p className="text-stone-400">No chart artifact available yet.</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-8 border border-stone-200 shadow-sm h-96 flex flex-col">
            <h3 className="text-lg font-extrabold text-stone-900 tracking-tight mb-6 flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Baseline Snapshot
            </h3>
            <div className="flex-1 overflow-auto rounded-xl border border-stone-200 bg-stone-50 p-3">
              {baselineRows.length === 0 ? (
                <p className="text-stone-400">No baseline rows available yet.</p>
              ) : (
                <div className="space-y-2">
                  {baselineRows.slice(0, 8).map((row, index) => (
                    <div key={`baseline-${index}`} className="rounded-lg border border-stone-200 bg-white p-2">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-stone-500">Row {index + 1}</p>
                      <p className="mt-1 text-xs text-stone-700">{JSON.stringify(row)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-8 border border-stone-200 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">Simulation Rows</h3>
            {csvArtifact?.exists ? (
              <a
                href={csvArtifact.downloadUrl}
                className="flex items-center gap-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-sm font-bold px-4 py-2 rounded-xl transition-all"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </a>
            ) : null}
          </div>

          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200">
                {headers.length === 0 ? (
                  <th className="py-4 px-6 font-bold text-stone-900 text-[10px] uppercase tracking-widest">Data</th>
                ) : (
                  headers.map((header) => (
                    <th key={header} className="py-4 px-6 font-bold text-stone-900 text-[10px] uppercase tracking-widest">
                      {header}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {tableRows.length === 0 ? (
                <tr>
                  <td className="py-4 px-6 text-stone-500" colSpan={Math.max(headers.length, 1)}>
                    No simulation rows available for this run yet.
                  </td>
                </tr>
              ) : (
                tableRows.slice(0, 20).map((row, index) => (
                  <tr key={`row-${index}`} className="hover:bg-stone-50/50 transition-colors">
                    {headers.map((header) => (
                      <td key={`${index}-${header}`} className="py-4 px-6 text-stone-700">
                        {row[header] || "-"}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-3xl p-8 border border-stone-200 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <FileJson className="w-6 h-6 text-indigo-600" />
            <h3 className="text-xl font-extrabold text-stone-900 tracking-tight">Artifact Registry</h3>
          </div>

          {!payload || payload.artifacts.length === 0 ? (
            <p className="text-stone-500">No artifacts available for this run yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {payload.artifacts.map((artifact) => (
                <div
                  key={artifact.key}
                  className={`rounded-xl border p-4 transition-all ${
                    artifact.exists
                      ? "bg-stone-50 border-stone-200 hover:shadow-md"
                      : "bg-stone-100 border-stone-300 opacity-60"
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h4 className="font-bold text-stone-900">{artifact.label}</h4>
                      <p className="text-xs text-stone-500 mt-1 font-mono">{artifact.key}</p>
                    </div>
                    {artifact.exists && (
                      <span className="inline-block w-2 h-2 bg-emerald-500 rounded-full"></span>
                    )}
                  </div>

                  <div className="flex gap-2 mt-4">
                    {artifact.exists ? (
                      <>
                        <button
                          onClick={() => setSelectedArtifact(artifact)}
                          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-semibold rounded-lg transition-all text-sm"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                        <a
                          href={artifact.downloadUrl}
                          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-lg transition-all text-sm"
                        >
                          <Download className="w-4 h-4" />
                          Download
                        </a>
                      </>
                    ) : (
                      <div className="w-full px-3 py-2 bg-stone-200 text-stone-600 font-semibold rounded-lg text-center text-sm">
                        Not Available
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedArtifact && (
        <ArtifactViewer
          artifact={selectedArtifact}
          onClose={() => setSelectedArtifact(null)}
        />
      )}
    </div>
  );
}

function KPICard({ label, value, delta }: { label: string; value: string; delta?: string }) {
  return (
    <div className="bg-white p-8 rounded-3xl border border-stone-200 shadow-sm">
      <h3 className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400 mb-2">{label}</h3>
      <div className="flex items-baseline gap-3">
        <span className="text-4xl font-black text-stone-900 tracking-tighter">{value}</span>
        {delta && <span className={`text-sm font-bold px-2 py-0.5 rounded ${delta.startsWith("+") ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>{delta}</span>}
      </div>
    </div>
  );
}

function metricNumber(metrics: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const value = metrics[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
  }
  return null;
}

function formatPercent(value: number | null): string {
  if (value === null) {
    return "n/a";
  }
  return `${value.toFixed(1)}%`;
}

function formatNumber(value: number | null, digits = 2): string {
  if (value === null) {
    return "n/a";
  }
  return value.toFixed(digits);
}

function formatInteger(value: number | null): string {
  if (value === null) {
    return "n/a";
  }
  return String(Math.round(value));
}
