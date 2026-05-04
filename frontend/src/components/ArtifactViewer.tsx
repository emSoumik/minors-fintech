"use client";

import { useState, useEffect } from "react";
import { X, Eye, Code2, Download } from "lucide-react";
import { JsonVisualizer } from "./JsonVisualizer";

interface ArtifactViewerProps {
  artifact: {
    key: string;
    label: string;
    downloadUrl: string;
    exists: boolean;
  };
  onClose: () => void;
}

export function ArtifactViewer({ artifact, onClose }: ArtifactViewerProps) {
  const [data, setData] = useState<unknown>(null);
  const [viewMode, setViewMode] = useState<"formatted" | "raw">("formatted");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchArtifact = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const response = await fetch(artifact.downloadUrl);
        if (!response.ok) {
          throw new Error(`Failed to fetch artifact: ${response.statusText}`);
        }

        const contentType = response.headers.get("content-type") || "";

        if (contentType.includes("application/json")) {
          const json = await response.json();
          setData(json);
        } else if (contentType.includes("text/csv")) {
          const text = await response.text();
          const rows = text.split("\n").filter(line => line.trim());
          const headers = rows[0]?.split(",") || [];
          const csvData = rows.slice(1).map(row => {
            const values = row.split(",");
            return headers.reduce((acc, header, idx) => {
              acc[header.trim()] = values[idx]?.trim() || "";
              return acc;
            }, {} as Record<string, string>);
          });
          setData({ type: "csv", headers, rows: csvData });
        } else {
          const text = await response.text();
          setData({ type: "text", content: text });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchArtifact();
  }, [artifact.downloadUrl]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-3xl shadow-2xl w-11/12 h-5/6 flex flex-col border border-stone-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-stone-200">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">{artifact.label}</h2>
            <p className="text-sm text-stone-500 mt-1">Key: {artifact.key}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-stone-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5 text-stone-600" />
          </button>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-200 bg-stone-50/50">
          <button
            onClick={() => setViewMode("formatted")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
              viewMode === "formatted"
                ? "bg-indigo-600 text-white"
                : "bg-stone-200 text-stone-700 hover:bg-stone-300"
            }`}
          >
            <Eye className="w-4 h-4" />
            Formatted View
          </button>
          <button
            onClick={() => setViewMode("raw")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
              viewMode === "raw"
                ? "bg-indigo-600 text-white"
                : "bg-stone-200 text-stone-700 hover:bg-stone-300"
            }`}
          >
            <Code2 className="w-4 h-4" />
            Raw JSON
          </button>
          <div className="flex-1" />
          <a
            href={artifact.downloadUrl}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-100 text-emerald-700 font-semibold hover:bg-emerald-200 transition-all"
          >
            <Download className="w-4 h-4" />
            Download
          </a>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {isLoading && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="mb-4 text-3xl">⏳</div>
                <p className="text-stone-600 font-medium">Loading artifact...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
              <p className="text-sm font-bold text-rose-700 mb-2">Error Loading Artifact</p>
              <p className="text-sm text-rose-600">{error}</p>
            </div>
          )}

          {!isLoading && !error && data
            ? viewMode === "formatted"
              ? <JsonVisualizer data={data as unknown} />
              : <RawJsonView data={data as unknown} />
            : null}
        </div>
      </div>
    </div>
  );
}

function RawJsonView({ data }: { data: unknown }) {
  const [copied, setCopied] = useState(false);

  const jsonString = JSON.stringify(data, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-semibold text-stone-600">
          Total size: {(jsonString.length / 1024).toFixed(2)} KB
        </p>
        <button
          onClick={handleCopy}
          className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-700 font-semibold rounded-lg transition-all"
        >
          {copied ? "✓ Copied" : "Copy to Clipboard"}
        </button>
      </div>
      <pre className="bg-stone-900 text-stone-100 p-4 rounded-xl overflow-auto max-h-96 font-mono text-xs leading-relaxed border border-stone-700">
        {jsonString}
      </pre>
    </div>
  );
}
