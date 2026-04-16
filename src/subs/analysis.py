"""Analysis utilities and CLI for paper-ready SUBS metrics."""

from __future__ import annotations

import argparse
import json
from itertools import combinations
from pathlib import Path
from typing import Any

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats
import seaborn as sns


def levenshtein_distance(a: list[str], b: list[str]) -> int:
    if not a:
        return len(b)
    if not b:
        return len(a)

    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) + 1):
        dp[i][0] = i
    for j in range(len(b) + 1):
        dp[0][j] = j

    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            dp[i][j] = min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + cost,
            )
    return dp[-1][-1]


def parse_action_sequence(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    text = str(value or "").strip()
    if not text:
        return []
    for separator in ("|", ",", " > "):
        if separator in text:
            return [part.strip() for part in text.split(separator) if part.strip()]
    return [text]


def safe_pearson(x: pd.Series, y: pd.Series) -> tuple[float | None, float | None]:
    if len(x) < 2 or x.nunique() < 2 or y.nunique() < 2:
        return None, None
    r_value, p_value = stats.pearsonr(x, y)
    return float(r_value), float(p_value)


def compute_consistency(df: pd.DataFrame) -> float | None:
    if "run_index" not in df.columns:
        return None

    similarities: list[float] = []
    for _, group in df.groupby("persona_id"):
        sequences = [parse_action_sequence(seq) for seq in group["action_sequence"].tolist()]
        if len(sequences) < 2:
            continue

        for seq_a, seq_b in combinations(sequences, 2):
            max_len = max(len(seq_a), len(seq_b), 1)
            dist = levenshtein_distance(seq_a, seq_b)
            similarities.append(1.0 - (dist / max_len))

    if not similarities:
        return None
    return float(np.mean(similarities))


def p_to_string(p_value: float | None) -> str:
    if p_value is None:
        return "N/A"
    if p_value < 1e-4:
        return "< 0.0001"
    return f"{p_value:.4f}"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Analyze SUBS simulation metrics")
    parser.add_argument("--results-csv", default="outputs/results.csv", help="Path to persona results CSV")
    parser.add_argument("--baseline-csv", default="outputs/baseline_results.csv", help="Path to baseline CSV")
    parser.add_argument("--figure-out", default="outputs/results_figure.png", help="Output figure path")
    parser.add_argument("--metrics-out", default="outputs/metrics_summary.json", help="Output JSON metrics path")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for synthetic baseline fallback")
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    df = pd.read_csv(args.results_csv)
    if df.empty:
        raise ValueError("Results CSV is empty; cannot analyze.")

    baseline_source = "synthetic_uniform_baseline"
    baseline_steps = None

    baseline_path = Path(args.baseline_csv)
    if baseline_path.exists():
        baseline_df = pd.read_csv(baseline_path)
        if not baseline_df.empty and "steps" in baseline_df.columns:
            baseline_steps = baseline_df["steps"]
            baseline_source = "unpersonalized_gemini_baseline"

    if baseline_steps is None:
        rng = np.random.default_rng(args.seed)
        max_step = int(max(df["steps"].max(), 2))
        baseline_steps = pd.Series(rng.integers(1, max_step + 1, size=len(df)))

    conv_rate = float(df["converted"].mean() * 100)
    aband_rate = float(df["abandoned"].mean() * 100)
    avg_steps = float(df["steps"].mean())

    r_neuro, p_neuro = safe_pearson(df["neuroticism"], df["abandoned"])
    r_cons, p_cons = safe_pearson(df["conscientiousness"], df["steps"])
    ks_stat, ks_p = stats.ks_2samp(df["steps"], baseline_steps)
    consistency = compute_consistency(df)

    metrics = {
        "n_sessions": int(len(df)),
        "n_personas": int(df["persona_id"].nunique()) if "persona_id" in df.columns else None,
        "repeats_per_persona": int(df.groupby("persona_id").size().max()) if "persona_id" in df.columns else None,
        "conversion_rate_pct": conv_rate,
        "abandonment_rate_pct": aband_rate,
        "avg_steps": avg_steps,
        "behavioral_consistency_similarity": consistency,
        "neuroticism_vs_abandonment": {"r": r_neuro, "p": p_neuro},
        "conscientiousness_vs_steps": {"r": r_cons, "p": p_cons},
        "ks_vs_baseline": {
            "D": float(ks_stat),
            "p": float(ks_p),
            "baseline_source": baseline_source,
        },
    }

    print("=" * 60)
    print("RESULTS FOR PAPER (SECTION VI)")
    print("=" * 60)
    print(f"Sessions analyzed: {metrics['n_sessions']}")
    print(f"Unique personas: {metrics['n_personas']}")
    print(f"Conversion Rate: {conv_rate:.1f}%")
    print(f"Abandonment Rate: {aband_rate:.1f}%")
    print(f"Average steps per session: {avg_steps:.2f}")
    if consistency is None:
        print("Behavioral consistency: N/A (requires >= 2 runs per persona)")
    else:
        print(f"Behavioral consistency similarity: {consistency:.2f}")

    if r_neuro is None:
        print("Neuroticism vs Abandonment: N/A")
    else:
        print(f"Neuroticism vs Abandonment: r = {r_neuro:.2f}, p = {p_to_string(p_neuro)}")

    if r_cons is None:
        print("Conscientiousness vs Steps: N/A")
    else:
        print(f"Conscientiousness vs Steps: r = {r_cons:.2f}, p = {p_to_string(p_cons)}")

    print(f"KS test (SUBS vs baseline): D = {ks_stat:.2f}, p = {p_to_string(float(ks_p))}")

    sns.set_theme(style="whitegrid")
    fig, axes = plt.subplots(1, 3, figsize=(16, 4.5))

    converted = int(df["converted"].sum())
    abandoned = int(df["abandoned"].sum())
    incomplete = int(len(df) - converted - abandoned)

    axes[0].bar(
        ["Converted", "Abandoned", "Incomplete"],
        [converted, abandoned, incomplete],
        color=["#2f8f46", "#cf3f3f", "#d5962d"],
    )
    axes[0].set_title("Session Outcomes")
    axes[0].set_ylabel("Count")

    axes[1].scatter(df["neuroticism"], df["abandoned"], alpha=0.55, color="#2876b8")
    axes[1].set_xlabel("Neuroticism")
    axes[1].set_ylabel("Abandoned (1=yes)")
    if r_neuro is None:
        axes[1].set_title("Neuroticism vs Abandonment")
    else:
        axes[1].set_title(f"Neuroticism vs Abandonment\\nr={r_neuro:.2f}, p={p_to_string(p_neuro)}")

    axes[2].hist(df["steps"], bins=10, alpha=0.75, label="SUBS", color="#1b9e77", edgecolor="black")
    axes[2].hist(
        baseline_steps,
        bins=10,
        alpha=0.45,
        label="Baseline",
        color="#7570b3",
        edgecolor="black",
    )
    axes[2].set_xlabel("Number of Steps")
    axes[2].set_ylabel("Frequency")
    axes[2].set_title("Journey Length Distribution")
    axes[2].legend()

    plt.tight_layout()
    figure_path = Path(args.figure_out)
    figure_path.parent.mkdir(parents=True, exist_ok=True)
    plt.savefig(figure_path, dpi=300)

    metrics_path = Path(args.metrics_out)
    metrics_path.parent.mkdir(parents=True, exist_ok=True)
    with open(metrics_path, "w", encoding="utf-8") as handle:
        json.dump(metrics, handle, indent=2)

    print(f"\\nFigure saved to {figure_path}")
    print(f"Metrics saved to {metrics_path}")


if __name__ == "__main__":
    main()
