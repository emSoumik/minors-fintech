"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { createRun, listRuns } from "@/lib/api";
import { RunRecord } from "@/lib/backend/types";
import { Play, Loader2, FlaskConical, Beaker, Rocket, ArrowRight, Sparkles } from "lucide-react";

const presets = {
  quick: {
    label: "Quick Validation",
    icon: FlaskConical,
    values: { repeats: 1, baselineRuns: 2, maxSteps: 3, maxParallel: 5 },
  },
  standard: {
    label: "Standard Run",
    icon: Beaker,
    values: { repeats: 2, baselineRuns: 4, maxSteps: 5, maxParallel: 5 },
  },
  deep: {
    label: "Deep Evaluation",
    icon: Rocket,
    values: { repeats: 2, baselineRuns: 4, maxSteps: 8, maxParallel: 5 },
  },
} as const;

export default function NewRunPage() {
  const router = useRouter();
  const [personasPath, setPersonasPath] = useState("data/personas_smoke.json");
  const [repeats, setRepeats] = useState(1);
  const [baselineRuns, setBaselineRuns] = useState(4);
  const [maxSteps, setMaxSteps] = useState(5);
  const [model, setModel] = useState("gemini-3.1-flash-lite-preview");
  const [temperature, setTemperature] = useState(0.6);
  const [maxParallel, setMaxParallel] = useState(5);
  const [sleep, setSleep] = useState(0.8);
  const [skipBaseline, setSkipBaseline] = useState(false);

  const [recentRuns, setRecentRuns] = useState<RunRecord[]>([]);
  const [isLoadingRuns, setIsLoadingRuns] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);
  const [isGeneratingPersonas, setIsGeneratingPersonas] = useState(false);
  const [personaCount, setPersonaCount] = useState(3);
  const [error, setError] = useState<string | null>(null);

  const formIsValid = useMemo(() => {
    return (
      personasPath.trim().length > 0 &&
      repeats >= 1 &&
      baselineRuns >= 0 &&
      maxSteps >= 1 &&
      model.trim().length > 0 &&
      temperature >= 0 &&
      temperature <= 2 &&
      maxParallel >= 1 &&
      maxParallel <= 5
    );
  }, [baselineRuns, maxParallel, maxSteps, model, personasPath, repeats, temperature]);

  const loadRuns = useCallback(async () => {
    setIsLoadingRuns(true);
    setError(null);
    try {
      const runs = await listRuns();
      setRecentRuns(runs.slice(0, 8));
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : String(loadError);
      setError(message);
    } finally {
      setIsLoadingRuns(false);
    }
  }, []);

  const applyPreset = (presetKey: keyof typeof presets) => {
    const values = presets[presetKey].values;
    setRepeats(values.repeats);
    setBaselineRuns(values.baselineRuns);
    setMaxSteps(values.maxSteps);
    setMaxParallel(values.maxParallel);
  };

  const generatePersonas = async () => {
    if (isGeneratingPersonas) {
      return;
    }

    setIsGeneratingPersonas(true);
    setError(null);

    try {
      const response = await fetch("/api/personas/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count: personaCount, model }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to generate personas");
      }

      const data = await response.json();
      const personas = data.personas;

      await fetch("/api/personas/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personas, path: personasPath }),
      });

      setError(`Successfully generated ${personas.length} personas and saved to ${personasPath}`);
    } catch (generateError) {
      const message = generateError instanceof Error ? generateError.message : String(generateError);
      setError(message);
    } finally {
      setIsGeneratingPersonas(false);
    }
  };

  const launchRun = async () => {
    if (!formIsValid || isLaunching) {
      return;
    }

    setIsLaunching(true);
    setError(null);

    try {
      const run = await createRun({
        personasPath,
        repeats,
        baselineRuns,
        maxSteps,
        model,
        temperature,
        maxParallel,
        sleep,
        skipBaseline,
      });

      router.push(`/monitor?runId=${run.runId}`);
    } catch (launchError) {
      const message = launchError instanceof Error ? launchError.message : String(launchError);
      setError(message);
    } finally {
      setIsLaunching(false);
    }
  };

  useEffect(() => {
    void loadRuns();
  }, [loadRuns]);

  useEffect(() => {
    const checkAndGeneratePersonas = async () => {
      try {
        const response = await fetch(`/api/personas/check?path=${encodeURIComponent(personasPath)}`);
        const data = await response.json();
        if (!data.exists || data.isEmpty) {
          await generatePersonas();
        }
      } catch {
      }
    };
    void checkAndGeneratePersonas();
  }, [personasPath]);

  return (
    <div className="flex h-full flex-col bg-stone-50/50">
      <Header title="New Run" environment="PRODUCTION" status="idle" />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 overflow-y-auto p-8 pb-20">
        <section className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <div className="mb-6 flex items-end justify-between gap-6">
            <div>
              <p className="mb-2 text-[10px] font-extrabold uppercase tracking-widest text-stone-400">
                Experiment Setup
              </p>
              <h2 className="text-3xl font-black tracking-tight text-stone-900">Configure and Launch</h2>
            </div>
            <button
              type="button"
              onClick={loadRuns}
              disabled={isLoadingRuns}
              className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-xs font-extrabold uppercase tracking-widest text-stone-600 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingRuns ? "Refreshing..." : "Refresh Runs"}
            </button>
          </div>

          <div className="mb-8 grid grid-cols-3 gap-4">
            {(Object.keys(presets) as Array<keyof typeof presets>).map((key) => {
              const preset = presets[key];
              const Icon = preset.icon;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className="group rounded-2xl border border-stone-200 bg-stone-50 p-4 text-left transition hover:border-stone-300 hover:bg-white"
                >
                  <Icon className="mb-3 h-4 w-4 text-stone-700" />
                  <p className="text-sm font-extrabold tracking-tight text-stone-900">{preset.label}</p>
                  <p className="mt-1 text-xs font-medium text-stone-500">
                    repeats {preset.values.repeats} • baseline {preset.values.baselineRuns}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-6">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400">
                Personas
              </p>
              <div className="flex items-center gap-2">
                <NumberInput
                  label="Count"
                  value={personaCount}
                  min={1}
                  max={10}
                  onChange={setPersonaCount}
                />
                <button
                  type="button"
                  onClick={generatePersonas}
                  disabled={isGeneratingPersonas}
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-extrabold uppercase tracking-widest text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isGeneratingPersonas ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  Generate
                </button>
              </div>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
                <p className="text-sm font-extrabold text-stone-900">Sarah Miller</p>
                <p className="text-xs font-medium text-stone-500">Freelance Graphic Designer • Impulse Buyer</p>
                <p className="mt-2 text-xs text-stone-600">Easily swayed by attractive visuals and limited-time offers. Makes purchases on a whim, rarely returning items.</p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
                <p className="text-sm font-extrabold text-stone-900">Eleanor Vance</p>
                <p className="text-xs font-medium text-stone-500">Librarian • Value-Conscious</p>
                <p className="mt-2 text-xs text-stone-600">Meticulously researches products across multiple sites. Prefers durable, high-quality items over impulse buys.</p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white px-4 py-3">
                <p className="text-sm font-extrabold text-stone-900">Sarah Chen</p>
                <p className="text-xs font-medium text-stone-500">Accountant • Price-First</p>
                <p className="mt-2 text-xs text-stone-600">Meticulously compares prices and reads reviews. Prefers trusted brands to minimize potential disappointment.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-5">
            <Input label="Personas File" value={personasPath} onChange={setPersonasPath} />
            <Input label="Model" value={model} onChange={setModel} />
            <NumberInput label="Repeats" value={repeats} min={1} max={10} onChange={setRepeats} />
            <NumberInput
              label="Baseline Runs"
              value={baselineRuns}
              min={0}
              max={4}
              onChange={setBaselineRuns}
            />
            <NumberInput label="Max Steps" value={maxSteps} min={1} max={50} onChange={setMaxSteps} />
            <NumberInput
              label="Temperature"
              value={temperature}
              min={0}
              max={2}
              step={0.1}
              onChange={setTemperature}
            />
            <NumberInput
              label="Max Parallel (1-5)"
              value={maxParallel}
              min={1}
              max={5}
              onChange={setMaxParallel}
            />
            <NumberInput label="Submission Sleep (s)" value={sleep} min={0} step={0.1} onChange={setSleep} />
          </div>

          <label className="mt-6 flex items-center gap-3 text-sm font-semibold text-stone-700">
            <input
              type="checkbox"
              checked={skipBaseline}
              onChange={(event) => setSkipBaseline(event.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-stone-900 focus:ring-stone-800"
            />
            Skip baseline simulation stage
          </label>

          {error ? (
            <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {error}
            </p>
          ) : null}

          <div className="mt-8 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-widest text-stone-400">
              Backend-enforced parallel bounds: 1 to 5
            </p>
            <button
              type="button"
              onClick={launchRun}
              disabled={!formIsValid || isLaunching}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-400"
            >
              {isLaunching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              {isLaunching ? "Launching..." : "Launch Run"}
            </button>
          </div>
        </section>

        <section className="rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-xl font-black tracking-tight text-stone-900">Recent Runs</h3>
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-stone-400">
              Connected to backend run state
            </p>
          </div>

          {recentRuns.length === 0 ? (
            <p className="text-sm font-medium text-stone-500">
              No runs indexed yet. Start a run to initialize the backend run registry.
            </p>
          ) : (
            <div className="space-y-3">
              {recentRuns.map((run) => (
                <div
                  key={run.runId}
                  className="flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-extrabold text-stone-900">Run {run.runId}</p>
                    <p className="text-xs font-medium text-stone-500">
                      {run.lifecycleStatus.toUpperCase()} • model {run.config.model} • max_parallel {run.config.maxParallel}
                    </p>
                  </div>
                  <Link
                    href={`/monitor?runId=${run.runId}`}
                    className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-widest text-stone-700 hover:text-stone-900"
                  >
                    Monitor
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="space-y-2">
      <span className="text-[11px] font-extrabold uppercase tracking-widest text-stone-500">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800 outline-none transition focus:border-stone-900"
      />
    </label>
  );
}

function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
  step,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="space-y-2">
      <span className="text-[11px] font-extrabold uppercase tracking-widest text-stone-500">{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step ?? 1}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-800 outline-none transition focus:border-stone-900"
      />
    </label>
  );
}
