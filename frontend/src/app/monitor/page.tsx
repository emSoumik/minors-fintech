"use client";

import { Suspense } from "react";
import { MonitorContent } from "./content";

export default function MonitorPage() {
  return (
    <Suspense fallback={<MonitorLoading />}>
      <MonitorContent />
    </Suspense>
  );
}

function MonitorLoading() {
  return (
    <div className="flex h-full items-center justify-center bg-stone-50/50">
      <div className="text-center">
        <div className="mb-4 text-2xl animate-spin">⏳</div>
        <p className="text-stone-600 font-medium">Loading monitor...</p>
      </div>
    </div>
  );
}
