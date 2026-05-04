"""Persona generation with Gemini."""

from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path
from typing import Any

from dotenv import load_dotenv

from .llm_client import GeminiClient

OCEAN_TRAITS = [
    "openness",
    "conscientiousness",
    "extraversion",
    "agreeableness",
    "neuroticism",
]
INCOME_LEVELS = {"low", "medium", "high"}
TECH_LEVELS = {"low", "medium", "high"}


def clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(upper, value))


def generate_trait_profile(rng: random.Random) -> dict[str, float]:
    return {trait: round(rng.uniform(0.2, 0.9), 2) for trait in OCEAN_TRAITS}


def build_prompt(traits: dict[str, float]) -> str:
    return f"""Generate one synthetic e-commerce user persona as JSON.
OCEAN personality scores (0-1): {json.dumps(traits)}

Return ONLY valid JSON with these fields:
- name (string)
- age (int, 18-65)
- occupation (string)
- income_bracket (string: low/medium/high)
- tech_savviness (string: low/medium/high)
- shopping_style (string: e.g. \"price-first\", \"feature-first\", \"impulse-buyer\")
- risk_tolerance (float, 0-1)
- traits (exactly the OCEAN dict provided above)
- backstory (2 sentences about shopping habits)
"""


def sanitize_persona(raw: dict[str, Any], persona_id: int, traits: dict[str, float]) -> dict[str, Any]:
    age = raw.get("age", 30)
    if not isinstance(age, int):
        try:
            age = int(age)
        except Exception:
            age = 30

    income = str(raw.get("income_bracket", "medium")).strip().lower()
    tech = str(raw.get("tech_savviness", "medium")).strip().lower()

    return {
        "id": persona_id,
        "name": str(raw.get("name", f"Persona {persona_id}")),
        "age": max(18, min(65, age)),
        "occupation": str(raw.get("occupation", "professional")),
        "income_bracket": income if income in INCOME_LEVELS else "medium",
        "tech_savviness": tech if tech in TECH_LEVELS else "medium",
        "shopping_style": str(raw.get("shopping_style", "feature-first")),
        "risk_tolerance": round(clamp(float(raw.get("risk_tolerance", 0.5)), 0.0, 1.0), 2),
        "traits": traits,
        "backstory": str(raw.get("backstory", "Prefers practical purchases and compares options.")),
    }


def generate_persona(
    client: GeminiClient,
    persona_id: int,
    traits: dict[str, float],
    model: str,
    temperature: float,
    retries: int,
) -> dict[str, Any]:
    prompt = build_prompt(traits)
    system_prompt = "You are a strict JSON generator. Return JSON only."

    last_error: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            payload = client.generate_json(
                user_prompt=prompt,
                system_prompt=system_prompt,
                model=model,
                temperature=temperature,
                retries=1,
            )
            return sanitize_persona(payload, persona_id, traits)
        except Exception as exc:
            last_error = exc
            backoff = 1.2 * attempt
            print(f"Persona {persona_id}: attempt {attempt}/{retries} failed ({exc}); retrying in {backoff:.1f}s")
            time.sleep(backoff)

    raise RuntimeError(f"Failed to generate persona {persona_id}: {last_error}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate synthetic personas for SUBS")
    parser.add_argument("--count", type=int, default=50, help="Number of personas to generate")
    parser.add_argument("--output", default="data/personas.json", help="Output JSON path")
    parser.add_argument("--model", default="gemini-3.1-flash-lite-preview", help="Gemini model")
    parser.add_argument("--temperature", type=float, default=0.7, help="Sampling temperature")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for trait generation")
    parser.add_argument("--sleep", type=float, default=0.3, help="Delay between API calls")
    parser.add_argument("--retries", type=int, default=3, help="Retries per persona")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    load_dotenv()

    client = GeminiClient.from_env(default_model=args.model)
    rng = random.Random(args.seed)

    personas = []
    for persona_id in range(args.count):
        traits = generate_trait_profile(rng)
        print(f"Generating persona {persona_id + 1}/{args.count}")
        persona = generate_persona(
            client=client,
            persona_id=persona_id,
            traits=traits,
            model=args.model,
            temperature=args.temperature,
            retries=args.retries,
        )
        personas.append(persona)
        time.sleep(args.sleep)

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as handle:
        json.dump(personas, handle, indent=2)

    print(f"Generated {len(personas)} personas -> {output_path}")


if __name__ == "__main__":
    main()
