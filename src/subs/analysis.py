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
    parser.add_argument("--quick", action="store_true", help="Skip expensive computations for faster analysis")
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    df = pd.read_csv(args.results_csv)
    if df.empty:
        raise ValueError("Results CSV is empty; cannot analyze.")

    # Load personas data to enrich with additional traits
    personas_path = Path(__file__).parent.parent.parent / "data" / "personas.json"
    if personas_path.exists():
        with open(personas_path, "r", encoding="utf-8") as f:
            personas_data = json.load(f)
            personas_dict = {p["id"]: p for p in personas_data}
            
            # Add persona-level traits to results
            df["openness"] = df["persona_id"].map(lambda pid: personas_dict.get(pid, {}).get("traits", {}).get("openness"))
            df["extraversion"] = df["persona_id"].map(lambda pid: personas_dict.get(pid, {}).get("traits", {}).get("extraversion"))
            df["agreeableness"] = df["persona_id"].map(lambda pid: personas_dict.get(pid, {}).get("traits", {}).get("agreeableness"))
            df["risk_tolerance"] = df["persona_id"].map(lambda pid: personas_dict.get(pid, {}).get("risk_tolerance"))
            df["shopping_style"] = df["persona_id"].map(lambda pid: personas_dict.get(pid, {}).get("shopping_style"))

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

    # Section A: Descriptive stats
    total_sessions = len(df)
    converted_count = int(df["converted"].sum())
    abandoned_count = int(df["abandoned"].sum())
    incomplete_count = total_sessions - converted_count - abandoned_count
    conv_rate = float(df["converted"].mean() * 100)
    aband_rate = float(df["abandoned"].mean() * 100)
    incomplete_rate = float((incomplete_count / total_sessions) * 100)
    avg_steps = float(df["steps"].mean())
    
    # Segment stats
    converted_df = df[df["converted"] == 1]
    abandoned_df = df[df["abandoned"] == 1]
    avg_steps_converted = float(converted_df["steps"].mean()) if len(converted_df) > 0 else None
    avg_steps_abandoned = float(abandoned_df["steps"].mean()) if len(abandoned_df) > 0 else None

    # Section B: Personality correlations
    r_neuro, p_neuro = safe_pearson(df["neuroticism"], df["abandoned"])
    r_cons, p_cons = safe_pearson(df["conscientiousness"], df["steps"])
    r_open, p_open = safe_pearson(df["openness"], df["steps"]) if "openness" in df.columns else (None, None)
    r_risk, p_risk = safe_pearson(df["risk_tolerance"], df["converted"]) if "risk_tolerance" in df.columns else (None, None)
    
    # Section C: KS test
    ks_stat, ks_p = stats.ks_2samp(df["steps"], baseline_steps)

    # Section D: Intra-style sequence similarity (within shopping_style groups)
    shopping_style_similarities: dict[str, float] = {}
    overall_intra_style_similarity: float | None = None
    if not args.quick:
        if "shopping_style" in df.columns and df["shopping_style"].notna().any():
            total_similarity = 0.0
            total_pairs = 0

            for style, group in df.dropna(subset=["shopping_style"]).groupby("shopping_style"):
                sequences = [parse_action_sequence(seq) for seq in group["action_sequence"].tolist()]
                if len(sequences) < 2:
                    continue

                similarities: list[float] = []
                for seq_a, seq_b in combinations(sequences, 2):
                    max_len = max(len(seq_a), len(seq_b), 1)
                    dist = levenshtein_distance(seq_a, seq_b)
                    similarities.append(1.0 - (dist / max_len))

                if similarities:
                    shopping_style_similarities[str(style)] = float(np.mean(similarities))
                    total_similarity += float(np.sum(similarities))
                    total_pairs += len(similarities)

            if total_pairs:
                overall_intra_style_similarity = total_similarity / total_pairs

    consistency = None if args.quick else compute_consistency(df)

    metrics = {
        "n_sessions": int(len(df)),
        "n_personas": int(df["persona_id"].nunique()) if "persona_id" in df.columns else None,
        "repeats_per_persona": int(df.groupby("persona_id").size().max()) if "persona_id" in df.columns else None,
        "conversion_rate_pct": conv_rate,
        "abandonment_rate_pct": aband_rate,
        "incomplete_rate_pct": incomplete_rate,
        "avg_steps": avg_steps,
        "avg_steps_converted": avg_steps_converted,
        "avg_steps_abandoned": avg_steps_abandoned,
        "behavioral_consistency_similarity": consistency,
        "neuroticism_vs_abandonment": {"r": r_neuro, "p": p_neuro},
        "conscientiousness_vs_steps": {"r": r_cons, "p": p_cons},
        "openness_vs_steps": {"r": r_open, "p": p_open},
        "risk_tolerance_vs_converted": {"r": r_risk, "p": p_risk},
        "ks_vs_baseline": {
            "D": float(ks_stat),
            "p": float(ks_p),
            "baseline_source": baseline_source,
        },
        "shopping_style_similarities": shopping_style_similarities,
        "overall_intra_style_similarity": overall_intra_style_similarity,
    }

    print("=" * 60)
    print("SECTION A — DESCRIPTIVE STATS")
    print("=" * 60)
    print(f"Total simulations: {total_sessions}")
    print(f"Conversion rate %: {conv_rate:.1f}%")
    print(f"Abandonment rate %: {aband_rate:.1f}%")
    print(f"Incomplete rate %: {incomplete_rate:.1f}%")
    print(f"Average steps per session: {avg_steps:.2f}")
    if avg_steps_converted is not None:
        print(f"Average steps for converted personas: {avg_steps_converted:.2f}")
    if avg_steps_abandoned is not None:
        print(f"Average steps for abandoned personas: {avg_steps_abandoned:.2f}")

    print("\n" + "=" * 60)
    print("SECTION B — PERSONALITY CORRELATIONS")
    print("=" * 60)
    if r_neuro is None:
        print("Neuroticism vs Abandonment: N/A")
    else:
        print(f"Neuroticism vs Abandonment: Pearson r = {r_neuro:.4f}, p-value = {p_to_string(p_neuro)}")
    
    if r_cons is None:
        print("Conscientiousness vs Steps: N/A")
    else:
        print(f"Conscientiousness vs Steps: Pearson r = {r_cons:.4f}, p-value = {p_to_string(p_cons)}")
    
    if r_open is None:
        print("Openness vs Steps: N/A")
    else:
        print(f"Openness vs Steps: Pearson r = {r_open:.4f}, p-value = {p_to_string(p_open)}")
    
    if r_risk is None:
        print("Risk tolerance vs Converted: N/A")
    else:
        print(f"Risk tolerance vs Converted: Pearson r = {r_risk:.4f}, p-value = {p_to_string(p_risk)}")

    print("\n" + "=" * 60)
    print("SECTION C — KS TEST")
    print("=" * 60)
    print(f"KS statistic D value: {ks_stat:.4f}")
    print(f"p-value: {p_to_string(float(ks_p))}")
    
    # Interpretation
    if ks_p < 0.05:
        interpretation = f"The distributions are significantly different (p = {ks_p:.4f} < 0.05)."
    else:
        interpretation = f"The distributions are not significantly different (p = {ks_p:.4f} >= 0.05)."
    print(f"Interpretation: {interpretation}")

    if not args.quick:
        print("\n" + "=" * 60)
        print("SECTION D — INTRA-PERSONA SEQUENCE SIMILARITY")
        print("=" * 60)

        if shopping_style_similarities:
            for style, sim in sorted(shopping_style_similarities.items(), key=lambda item: item[0]):
                print(f"Mean similarity for {style}: {sim:.4f}")
        else:
            print("Mean similarity per shopping_style group: N/A")

        if overall_intra_style_similarity is None:
            print("Overall mean intra-style similarity score: N/A")
        else:
            print(f"Overall mean intra-style similarity score: {overall_intra_style_similarity:.4f}")

    # Optimized 2-panel chart layout
    sns.set_theme(style="whitegrid")
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.5))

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

    axes[1].hist(df["steps"], bins=10, alpha=0.75, label="SUBS", color="#1b9e77", edgecolor="black")
    axes[1].hist(
        baseline_steps,
        bins=10,
        alpha=0.45,
        label="Baseline",
        color="#7570b3",
        edgecolor="black",
    )
    axes[1].set_xlabel("Number of Steps")
    axes[1].set_ylabel("Frequency")
    axes[1].set_title("Journey Length Distribution")
    axes[1].legend()

    plt.tight_layout()
    figure_path = Path(args.figure_out)
    figure_path.parent.mkdir(parents=True, exist_ok=True)
    dpi = 100 if args.quick else 300
    plt.savefig(figure_path, dpi=dpi)

    metrics_path = Path(args.metrics_out)
    metrics_path.parent.mkdir(parents=True, exist_ok=True)
    with open(metrics_path, "w", encoding="utf-8") as handle:
        json.dump(metrics, handle, indent=2)

    print(f"\\nFigure saved to {figure_path}")
    print(f"Metrics saved to {metrics_path}")


if __name__ == "__main__":
    main()
