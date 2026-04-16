"""Experiment runner for SUBS."""

from __future__ import annotations

import argparse
from concurrent.futures import FIRST_COMPLETED, Future, ThreadPoolExecutor, wait
import json
import time
from pathlib import Path
from typing import Any, Iterator

from dotenv import load_dotenv
import pandas as pd

from .llm_client import GeminiClient
from .simulation import run_simulation, run_unpersonalized_baseline

DEFAULT_MAX_PARALLEL = 4
MIN_PARALLEL = 1
MAX_PARALLEL = 4
DEFAULT_BASELINE_RUNS = 4
MAX_BASELINE_RUNS = 4


def flatten_result(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "persona_id": record["persona_id"],
        "run_index": record.get("run_index", 1),
        "neuroticism": record["neuroticism"],
        "conscientiousness": record["conscientiousness"],
        "steps": record["steps"],
        "converted": int(record["converted"]),
        "abandoned": int(record["abandoned"]),
        "action_sequence": "|".join(record["action_sequence"]),
    }


def flatten_baseline(record: dict[str, Any], run_index: int) -> dict[str, Any]:
    return {
        "baseline_run_index": run_index,
        "steps": record["steps"],
        "converted": int(record["converted"]),
        "abandoned": int(record["abandoned"]),
        "action_sequence": "|".join(record["action_sequence"]),
    }


def normalize_parallel(value: int) -> int:
    if value < MIN_PARALLEL:
        print(
            f"Requested --max-parallel={value} is below {MIN_PARALLEL}; using {MIN_PARALLEL}."
        )
        return MIN_PARALLEL
    if value > MAX_PARALLEL:
        print(
            f"Requested --max-parallel={value} exceeds {MAX_PARALLEL}; using {MAX_PARALLEL}."
        )
        return MAX_PARALLEL
    return value


def normalize_baseline_runs(value: int) -> int:
    if value < 0:
        print("Requested --baseline-runs below 0; using 0.")
        return 0
    if value > MAX_BASELINE_RUNS:
        print(
            f"Requested --baseline-runs={value} exceeds {MAX_BASELINE_RUNS}; "
            f"using {MAX_BASELINE_RUNS}."
        )
        return MAX_BASELINE_RUNS
    return value


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Run persona simulations for SUBS")
    parser.add_argument("--personas", default="data/personas.json", help="Path to personas JSON")
    parser.add_argument("--results-json", default="outputs/simulation_results.json", help="Raw results JSON output path")
    parser.add_argument("--results-csv", default="outputs/results.csv", help="Flattened results CSV output path")
    parser.add_argument("--baseline-json", default="outputs/baseline_results.json", help="Baseline raw JSON output path")
    parser.add_argument("--baseline-csv", default="outputs/baseline_results.csv", help="Baseline CSV output path")
    parser.add_argument("--repeats", type=int, default=1, help="Runs per persona")
    parser.add_argument(
        "--baseline-runs",
        type=int,
        default=DEFAULT_BASELINE_RUNS,
        help=(
            "Number of unpersonalized baseline sessions. "
            f"Default {DEFAULT_BASELINE_RUNS}; capped at {MAX_BASELINE_RUNS}."
        ),
    )
    parser.add_argument("--max-steps", type=int, default=10, help="Maximum steps per session")
    parser.add_argument("--model", default="gemini-3.1-flash-lite-preview", help="Gemini model")
    parser.add_argument("--temperature", type=float, default=0.6, help="Sampling temperature")
    parser.add_argument(
        "--sleep",
        type=float,
        default=0.8,
        help="Sleep time between task submissions in seconds",
    )
    parser.add_argument(
        "--max-parallel",
        type=int,
        default=DEFAULT_MAX_PARALLEL,
        help=(
            "Maximum concurrent sessions. "
            f"Default {DEFAULT_MAX_PARALLEL}; bounded to {MIN_PARALLEL}-{MAX_PARALLEL}."
        ),
    )
    parser.add_argument("--skip-baseline", action="store_true", help="Skip baseline run")
    return parser.parse_args()


def run_persona_sessions(
    *,
    personas: list[dict[str, Any]],
    repeats: int,
    client: GeminiClient,
    max_steps: int,
    model: str,
    temperature: float,
    max_parallel: int,
    submission_sleep: float,
) -> tuple[list[dict[str, Any]], int]:
    total_sessions = len(personas) * repeats
    results: list[dict[str, Any]] = []
    errors = 0

    def iter_tasks() -> Iterator[tuple[int, int, int, dict[str, Any]]]:
        task_index = 0
        for persona_index, persona in enumerate(personas, start=1):
            for run_index in range(1, repeats + 1):
                task_index += 1
                yield task_index, persona_index, run_index, persona

    def submit_task(
        executor: ThreadPoolExecutor,
        future_map: dict[Future[dict[str, Any]], tuple[int, int, int]],
        task: tuple[int, int, int, dict[str, Any]],
    ) -> None:
        task_id, persona_index, run_index, persona = task
        future = executor.submit(
            run_simulation,
            persona=persona,
            client=client,
            max_steps=max_steps,
            model=model,
            temperature=temperature,
        )
        future_map[future] = (task_id, persona_index, run_index)
        if submission_sleep > 0:
            time.sleep(submission_sleep)

    with ThreadPoolExecutor(max_workers=max_parallel) as executor:
        future_map: dict[Future[dict[str, Any]], tuple[int, int, int]] = {}
        task_iter = iter_tasks()

        for _ in range(min(max_parallel, total_sessions)):
            task = next(task_iter, None)
            if task is None:
                break
            submit_task(executor, future_map, task)

        completed = 0
        while future_map:
            done, _ = wait(future_map, return_when=FIRST_COMPLETED)
            for future in done:
                completed += 1
                task_id, persona_index, run_index = future_map.pop(future)
                print(
                    f"Session {completed}/{total_sessions} | "
                    f"persona {persona_index}/{len(personas)} run {run_index}/{repeats}"
                )
                try:
                    result = future.result()
                    result["run_index"] = run_index
                    result["_task_id"] = task_id
                    results.append(result)
                except Exception as exc:
                    errors += 1
                    print(f"  Error: {exc}")

                next_task = next(task_iter, None)
                if next_task is not None:
                    submit_task(executor, future_map, next_task)

    results.sort(key=lambda row: row["_task_id"])
    for row in results:
        row.pop("_task_id", None)

    return results, errors


def run_baseline_sessions(
    *,
    baseline_runs: int,
    client: GeminiClient,
    max_steps: int,
    model: str,
    temperature: float,
    max_parallel: int,
    submission_sleep: float,
) -> tuple[list[dict[str, Any]], int]:
    baseline_rows: list[dict[str, Any]] = []
    errors = 0

    def submit_task(
        executor: ThreadPoolExecutor,
        future_map: dict[Future[dict[str, Any]], int],
        run_index: int,
    ) -> None:
        future = executor.submit(
            run_unpersonalized_baseline,
            client=client,
            max_steps=max_steps,
            model=model,
            temperature=temperature,
        )
        future_map[future] = run_index
        if submission_sleep > 0:
            time.sleep(submission_sleep)

    with ThreadPoolExecutor(max_workers=max_parallel) as executor:
        future_map: dict[Future[dict[str, Any]], int] = {}
        next_run_index = 1

        for _ in range(min(max_parallel, baseline_runs)):
            submit_task(executor, future_map, next_run_index)
            next_run_index += 1

        completed = 0
        while future_map:
            done, _ = wait(future_map, return_when=FIRST_COMPLETED)
            for future in done:
                completed += 1
                run_index = future_map.pop(future)
                print(f"Baseline {completed}/{baseline_runs} (submitted run {run_index})")
                try:
                    row = future.result()
                    row["_run_index"] = run_index
                    baseline_rows.append(row)
                except Exception as exc:
                    errors += 1
                    print(f"  Baseline error: {exc}")

                if next_run_index <= baseline_runs:
                    submit_task(executor, future_map, next_run_index)
                    next_run_index += 1

    baseline_rows.sort(key=lambda row: row["_run_index"])
    for row in baseline_rows:
        row.pop("_run_index", None)

    return baseline_rows, errors


def main() -> None:
    args = parse_args()
    load_dotenv()

    with open(args.personas, "r", encoding="utf-8") as handle:
        personas = json.load(handle)

    client = GeminiClient.from_env(default_model=args.model)

    max_parallel = normalize_parallel(args.max_parallel)
    baseline_runs = normalize_baseline_runs(args.baseline_runs)
    print(f"Parallelism: {max_parallel} concurrent sessions")

    results, errors = run_persona_sessions(
        personas=personas,
        repeats=args.repeats,
        client=client,
        max_steps=args.max_steps,
        model=args.model,
        temperature=args.temperature,
        max_parallel=max_parallel,
        submission_sleep=args.sleep,
    )

    results_json_path = Path(args.results_json)
    results_json_path.parent.mkdir(parents=True, exist_ok=True)
    with open(results_json_path, "w", encoding="utf-8") as handle:
        json.dump(results, handle, indent=2)

    results_csv_path = Path(args.results_csv)
    results_csv_path.parent.mkdir(parents=True, exist_ok=True)
    df = pd.DataFrame([flatten_result(row) for row in results])
    df.to_csv(results_csv_path, index=False)

    baseline_rows: list[dict[str, Any]] = []
    baseline_df = pd.DataFrame()

    if not args.skip_baseline and baseline_runs > 0:
        print("\nRunning unpersonalized baseline sessions...")
        baseline_rows, baseline_errors = run_baseline_sessions(
            baseline_runs=baseline_runs,
            client=client,
            max_steps=args.max_steps,
            model=args.model,
            temperature=args.temperature,
            max_parallel=max_parallel,
            submission_sleep=args.sleep,
        )
        errors += baseline_errors

        baseline_json_path = Path(args.baseline_json)
        baseline_json_path.parent.mkdir(parents=True, exist_ok=True)
        with open(baseline_json_path, "w", encoding="utf-8") as handle:
            json.dump(baseline_rows, handle, indent=2)

        baseline_csv_path = Path(args.baseline_csv)
        baseline_csv_path.parent.mkdir(parents=True, exist_ok=True)
        baseline_df = pd.DataFrame(
            [flatten_baseline(row, idx) for idx, row in enumerate(baseline_rows, start=1)]
        )
        baseline_df.to_csv(baseline_csv_path, index=False)

    converted = int(df["converted"].sum()) if not df.empty else 0
    abandoned = int(df["abandoned"].sum()) if not df.empty else 0

    print("\nExperiment complete")
    print(f"Successful sessions: {len(results)}")
    print(f"Failed sessions: {errors}")
    print(f"Converted: {converted}")
    print(f"Abandoned: {abandoned}")
    print(f"Results JSON: {results_json_path}")
    print(f"Results CSV: {results_csv_path}")

    if not baseline_df.empty:
        print(f"Baseline sessions: {len(baseline_df)}")
        print(f"Baseline CSV: {args.baseline_csv}")


if __name__ == "__main__":
    main()
