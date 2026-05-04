"use client";

import { useMemo } from "react";

interface JsonVisualizerProps {
  data: unknown;
}

export function JsonVisualizer({ data }: JsonVisualizerProps) {
  const visualization = useMemo(() => {
    if (!data || typeof data !== "object") {
      return <CellValue value={data} />;
    }

    if (Array.isArray(data)) {
      if (data.length === 0) {
        return <EmptyState message="Empty array" />;
      }

      const first = data[0];
      if (typeof first === "object" && first !== null) {
        return <DataTable rows={data as Record<string, unknown>[]} />;
      }

      return <SimpleList items={data} />;
    }

    const obj = data as Record<string, unknown>;

    // Check if it looks like CSV data structure
    if (obj.type === "csv" && obj.headers && obj.rows) {
      return <DataTable rows={obj.rows as Record<string, unknown>[]} />;
    }

    // Check if it's metrics (most values are numbers)
    const values = Object.values(obj);
    const numericCount = values.filter(v => typeof v === "number").length;
    if (numericCount / values.length > 0.7) {
      return <MetricsGrid metrics={obj} />;
    }

    // Check if it's configuration/settings
    const stringCount = values.filter(v => typeof v === "string").length;
    if (stringCount / values.length > 0.7) {
      return <PropertiesPanel properties={obj} />;
    }

    // Default: structured data viewer
    return <StructuredDataViewer data={obj} />;
  }, [data]);

  return <div className="space-y-6">{visualization}</div>;
}

function DataTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) {
    return <EmptyState message="No data rows" />;
  }

  const headers = Object.keys(rows[0] || {});

  return (
    <div className="rounded-xl border border-stone-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-stone-100 border-b border-stone-200">
              {headers.map((header) => (
                <th
                  key={header}
                  className="px-4 py-3 text-left font-bold text-stone-900 text-xs uppercase tracking-widest"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((row, idx) => (
              <tr key={idx} className="hover:bg-stone-50 transition-colors">
                {headers.map((header) => (
                  <td
                    key={`${idx}-${header}`}
                    className="px-4 py-3 text-stone-700 font-medium"
                  >
                    <CellValue value={row[header]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bg-stone-50 px-4 py-3 border-t border-stone-200">
        <p className="text-xs font-semibold text-stone-600">
          {rows.length} row{rows.length !== 1 ? "s" : ""} • {headers.length} column{headers.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}

function MetricsGrid({ metrics }: { metrics: Record<string, unknown> }) {
  const entries = Object.entries(metrics);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {entries.map(([key, value]) => (
        <div
          key={key}
          className="bg-stone-50 border border-stone-200 rounded-xl p-4 hover:shadow-md transition-shadow"
        >
          <p className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
            {formatKey(key)}
          </p>
          <p className="text-2xl font-black text-stone-900">
            <CellValue value={value} />
          </p>
        </div>
      ))}
    </div>
  );
}

function PropertiesPanel({ properties }: { properties: Record<string, unknown> }) {
  return (
    <div className="space-y-3">
      {Object.entries(properties).map(([key, value]) => (
        <div
          key={key}
          className="bg-stone-50 border border-stone-200 rounded-xl p-4"
        >
          <p className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-2">
            {formatKey(key)}
          </p>
          <p className="text-sm text-stone-700 font-medium break-words">
            <CellValue value={value} />
          </p>
        </div>
      ))}
    </div>
  );
}

function StructuredDataViewer({ data }: { data: Record<string, unknown> }) {
  return (
    <div className="space-y-4">
      {Object.entries(data).map(([key, value]) => (
        <div
          key={key}
          className="bg-stone-50 border border-stone-200 rounded-xl p-4"
        >
          <h4 className="text-sm font-bold text-stone-900 mb-2">{formatKey(key)}</h4>
          <div className="text-sm text-stone-700 ml-2 border-l-2 border-stone-300 pl-4">
            {typeof value === "object" && value !== null ? (
              <pre className="text-xs bg-white p-3 rounded border border-stone-200 overflow-auto max-h-48 font-mono">
                {JSON.stringify(value, null, 2)}
              </pre>
            ) : (
              <CellValue value={value} />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function SimpleList({ items }: { items: unknown[] }) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div
          key={idx}
          className="bg-stone-50 border border-stone-200 rounded-lg p-3 flex items-center gap-3"
        >
          <span className="text-xs font-bold text-stone-500 w-8 text-right">[{idx}]</span>
          <span className="text-sm text-stone-700 font-medium flex-1">
            <CellValue value={item} />
          </span>
        </div>
      ))}
    </div>
  );
}

function CellValue({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="text-stone-400 italic">—</span>;
  }

  if (typeof value === "boolean") {
    return (
      <span
        className={`inline-block px-2 py-1 rounded text-xs font-bold ${
          value
            ? "bg-emerald-100 text-emerald-700"
            : "bg-stone-300 text-stone-700"
        }`}
      >
        {String(value)}
      </span>
    );
  }

  if (typeof value === "number") {
    return <span className="font-mono font-semibold">{value.toLocaleString()}</span>;
  }

  if (typeof value === "string") {
    // Check if it's a URL
    if (value.startsWith("http://") || value.startsWith("https://")) {
      return (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 hover:text-indigo-700 underline font-medium"
        >
          {value}
        </a>
      );
    }
    return <span>{value}</span>;
  }

  if (Array.isArray(value)) {
    return (
      <span className="text-stone-500">
        [Array of {value.length} item{value.length !== 1 ? "s" : ""}]
      </span>
    );
  }

  if (typeof value === "object") {
    return <span className="text-stone-500">[Object]</span>;
  }

  return <span>{String(value)}</span>;
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center py-12 rounded-xl border-2 border-dashed border-stone-200">
      <p className="text-stone-400 font-medium">{message}</p>
    </div>
  );
}

function formatKey(key: string): string {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .trim()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
