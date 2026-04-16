"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { FileText, Download, Loader2, RefreshCcw } from "lucide-react";
import { getRunDetails, listRuns, triggerPaperUpdate } from "@/lib/api";
import { RunRecord } from "@/lib/backend/types";

export default function PaperUpdatePage() {
  return (
    <Suspense fallback={<PaperUpdateLoading />}>
      <PaperUpdateContent />
    </Suspense>
  );
}

function PaperUpdateLoading() {
  return (
    <div className="flex h-full items-center justify-center bg-stone-50/50">
      <div className="text-center">
        <div className="mb-4 text-2xl">...</div>
        <p className="text-stone-600 font-medium">Loading paper update...</p>
      </div>
    </div>
  );
}

function PaperUpdateContent() {
  const searchParams = useSearchParams();
  const runIdFromQuery = searchParams.get("runId") ?? "";

  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [selectedRunId, setSelectedRunId] = useState(runIdFromQuery);
  const [paperPath, setPaperPath] = useState("docs/paper/conference_paper_SUBS.docx");
  const [outputPath, setOutputPath] = useState("outputs/conference_paper_SUBS_updated.docx");
  const [inplace, setInplace] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [details, setDetails] = useState<Awaited<ReturnType<typeof getRunDetails>> | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const loadDetails = useCallback(async () => {
    if (!selectedRunId) {
      setDetails(null);
      return;
    }

    setIsRefreshing(true);
    try {
      const loadedDetails = await getRunDetails(selectedRunId);
      setDetails(loadedDetails);
      setPaperPath(loadedDetails.run.paperUpdate.paperPath);
      setOutputPath(loadedDetails.run.paperUpdate.outputPath);
      setInplace(loadedDetails.run.paperUpdate.inplace);
      setError(null);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : String(loadError);
      setError(message);
    } finally {
      setIsRefreshing(false);
    }
  }, [selectedRunId]);

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const generatePaperUpdate = async () => {
    if (!selectedRunId || isGenerating) {
      return;
    }

    setIsGenerating(true);
    try {
      await triggerPaperUpdate(selectedRunId, {
        paperPath,
        inplace,
        outputPath: inplace ? undefined : outputPath,
      });
      await loadDetails();
      setError(null);
    } catch (generateError) {
      const message = generateError instanceof Error ? generateError.message : String(generateError);
      setError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadableArtifacts = useMemo(
    () =>
      details?.artifacts.filter(
        (artifact) => artifact.key === "updatedPaperDocx" || artifact.key === "paperBackupDocx",
      ) ?? [],
    [details],
  );

  return (
    <div className="flex h-full flex-col bg-stone-50/50">
      <Header
        title="Paper Update"
        environment="PRODUCTION"
        status={details?.run.stages.paper_update.status === "running" ? "active" : "idle"}
      />

      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 overflow-y-auto p-8 pb-20">
        <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedRunId}
              onChange={(event) => setSelectedRunId(event.target.value)}
              className="min-w-[320px] rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700"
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
              onClick={loadDetails}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-extrabold uppercase tracking-widest text-stone-600 transition hover:bg-stone-100"
            >
              {isRefreshing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCcw className="h-3 w-3" />}
              Refresh
            </button>

            {selectedRunId ? (
              <>
                <Link
                  href={`/monitor?runId=${selectedRunId}`}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-widest text-stone-700 transition hover:bg-stone-100"
                >
                  Monitor
                </Link>
                <Link
                  href={`/results?runId=${selectedRunId}`}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-widest text-stone-700 transition hover:bg-stone-100"
                >
                  Results
                </Link>
              </>
            ) : null}
          </div>

          {error ? (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </p>
          ) : null}
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <h2 className="mb-6 text-2xl font-extrabold tracking-tight text-stone-900">Generate Paper Update</h2>

          <div className="space-y-6">
            <div>
              <label className="mb-2 block text-sm font-bold text-stone-700">Paper Path</label>
              <input
                type="text"
                value={paperPath}
                onChange={(event) => setPaperPath(event.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 font-medium text-stone-900"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold text-stone-700">Output Path</label>
              <input
                type="text"
                value={outputPath}
                onChange={(event) => setOutputPath(event.target.value)}
                disabled={inplace}
                className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 font-medium text-stone-900"
              />
            </div>

            <label className="flex items-center gap-3 text-sm font-semibold text-stone-700">
              <input
                type="checkbox"
                checked={inplace}
                onChange={(event) => setInplace(event.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-stone-900 focus:ring-stone-800"
              />
              Update paper in place (with automatic backup)
            </label>

            <div className="flex gap-4 pt-4">
              <button
                type="button"
                onClick={generatePaperUpdate}
                disabled={!selectedRunId || isGenerating}
                className="flex-1 rounded-xl bg-stone-900 px-6 py-3 font-extrabold uppercase tracking-widest text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-400"
              >
                {isGenerating ? "Generating..." : "Generate Update"}
              </button>
              {downloadableArtifacts.find((artifact) => artifact.key === "updatedPaperDocx" && artifact.exists) ? (
                <a
                  href={downloadableArtifacts.find((artifact) => artifact.key === "updatedPaperDocx")?.downloadUrl}
                  className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-6 py-3 font-extrabold uppercase tracking-widest text-stone-700 transition hover:bg-stone-50"
                >
                  <Download className="w-4 h-4" />
                  Download DOCX
                </a>
              ) : null}
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-extrabold tracking-tight text-stone-900">
            <FileText className="w-5 h-5" />
            Stage and Artifacts
          </h3>

          <div className="mb-4 grid grid-cols-3 gap-3">
            <StatusBadge label="Simulation" status={details?.run.stages.simulation.status ?? "pending"} />
            <StatusBadge label="Analysis" status={details?.run.stages.analysis.status ?? "pending"} />
            <StatusBadge label="Paper Update" status={details?.run.stages.paper_update.status ?? "pending"} />
          </div>

          <div className="space-y-2">
            {downloadableArtifacts.length === 0 ? (
              <p className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-500">
                No paper artifacts available yet.
              </p>
            ) : (
              downloadableArtifacts.map((artifact) => (
                <div
                  key={artifact.key}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-bold text-stone-900">{artifact.label}</p>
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
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function StatusBadge({ label, status }: { label: string; status: string }) {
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
    <div className={`rounded-xl border px-3 py-2 ${tone}`}>
      <p className="text-[10px] font-extrabold uppercase tracking-widest">{label}</p>
      <p className="mt-1 text-xs font-black uppercase tracking-widest">{status}</p>
    </div>
  );
}
