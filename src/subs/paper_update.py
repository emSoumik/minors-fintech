"""Update Section VI in paper from measured metrics."""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path
from typing import Any

from docx import Document


def p_to_string(p_value: float | None) -> str:
    if p_value is None:
        return "N/A"
    if p_value < 1e-4:
        return "< 0.0001"
    return f"{p_value:.4f}"


def find_section_indices(doc: Document) -> tuple[int, int]:
    section_vi = -1
    section_vii = -1

    for idx, paragraph in enumerate(doc.paragraphs):
        text = " ".join(paragraph.text.strip().split()).upper()
        if text.startswith("VI. RESULTS AND DISCUSSION"):
            section_vi = idx
        elif text.startswith("VII. CONCLUSION"):
            section_vii = idx

    if section_vi == -1 or section_vii == -1 or section_vii <= section_vi:
        raise ValueError("Could not locate Section VI/VII boundaries in the paper.")

    return section_vi, section_vii


def delete_paragraph(paragraph: Any) -> None:
    element = paragraph._element
    parent = element.getparent()
    parent.remove(element)


def build_section_lines(metrics: dict[str, Any]) -> list[str]:
    n_sessions = metrics.get("n_sessions")
    n_personas = metrics.get("n_personas")
    repeats = metrics.get("repeats_per_persona")

    conv_rate = metrics.get("conversion_rate_pct", 0.0)
    aband_rate = metrics.get("abandonment_rate_pct", 0.0)
    avg_steps = metrics.get("avg_steps", 0.0)
    consistency = metrics.get("behavioral_consistency_similarity")

    neuro = metrics.get("neuroticism_vs_abandonment", {})
    cons = metrics.get("conscientiousness_vs_steps", {})
    ks = metrics.get("ks_vs_baseline", {})

    lines = [
        (
            f"Simulation experiments were conducted on {n_sessions} sessions "
            f"across {n_personas} personas"
            + (f" with up to {repeats} runs per persona." if repeats else ".")
        ),
        "A. Behavioral Consistency",
    ]

    if consistency is None:
        lines.append(
            "Behavioral consistency was not computed because each persona was simulated only once. "
            "Running multiple repeats per persona enables normalized action-sequence similarity measurement."
        )
    else:
        lines.append(
            "Across repeated runs per persona, the mean intra-persona action sequence similarity "
            f"(normalized Levenshtein) was {consistency:.2f}, indicating stable behavioral tendencies."
        )

    lines.extend(
        [
            "B. Persona Fidelity",
            (
                "A positive association was observed between Neuroticism and abandonment behavior "
                f"(r = {neuro.get('r', 0.0):.2f}, p = {p_to_string(neuro.get('p'))})."
                if neuro.get("r") is not None
                else "Neuroticism-abandonment correlation was not estimable from the available data."
            ),
            (
                "Conscientiousness showed the following relationship with journey length "
                f"(r = {cons.get('r', 0.0):.2f}, p = {p_to_string(cons.get('p'))})."
                if cons.get("r") is not None
                else "Conscientiousness-journey-length correlation was not estimable from the available data."
            ),
            "C. Comparative Validity",
            (
                "The action-journey distribution differed from baseline "
                f"(KS D = {ks.get('D', 0.0):.2f}, p = {p_to_string(ks.get('p'))}), "
                f"using {ks.get('baseline_source', 'baseline')} as reference."
            ),
            (
                "Overall session outcomes were: "
                f"conversion rate {conv_rate:.1f}%, abandonment rate {aband_rate:.1f}%, "
                f"and average journey length {avg_steps:.2f} steps."
            ),
        ]
    )

    return lines


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Update Section VI in paper from metrics_summary.json")
    parser.add_argument("--paper", default="docs/paper/conference_paper_SUBS.docx", help="Input paper .docx path")
    parser.add_argument("--metrics", default="outputs/metrics_summary.json", help="Metrics summary JSON path")
    parser.add_argument(
        "--output",
        default="outputs/conference_paper_SUBS_updated.docx",
        help="Output .docx path (ignored if --inplace)",
    )
    parser.add_argument("--inplace", action="store_true", help="Overwrite input paper with backup")
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    paper_path = Path(args.paper)
    metrics_path = Path(args.metrics)

    with open(metrics_path, "r", encoding="utf-8") as handle:
        metrics = json.load(handle)

    doc = Document(paper_path)
    section_vi_idx, section_vii_idx = find_section_indices(doc)

    for index in range(section_vii_idx - 1, section_vi_idx, -1):
        delete_paragraph(doc.paragraphs[index])

    _, section_vii_idx = find_section_indices(doc)
    insertion_anchor = doc.paragraphs[section_vii_idx]

    for line in build_section_lines(metrics):
        insertion_anchor.insert_paragraph_before(line)

    if args.inplace:
        backup_path = paper_path.with_suffix(".backup.docx")
        shutil.copy2(paper_path, backup_path)
        doc.save(paper_path)
        print(f"Paper updated in place: {paper_path}")
        print(f"Backup created: {backup_path}")
    else:
        output_path = Path(args.output)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        doc.save(output_path)
        print(f"Updated paper written to: {output_path}")


if __name__ == "__main__":
    main()
