"""Simulation engine with Gemini-backed action selection."""

from __future__ import annotations

import json
from typing import Any

from .llm_client import GeminiClient
from .product_env import ACTION_TO_STATE, ALLOWED_TRANSITIONS, PRODUCT, TERMINAL_ACTIONS, VALID_ACTIONS


def coerce_action(raw_action: Any, current_state: str) -> str:
    action = str(raw_action or "").strip().lower()
    if action in VALID_ACTIONS and action in ALLOWED_TRANSITIONS[current_state]:
        return action

    keyword_map = {
        "feature": "explore_features",
        "review": "read_reviews",
        "price": "check_price",
        "cart": "add_to_cart",
        "checkout": "proceed_to_checkout",
        "purchase": "complete_purchase",
        "buy": "complete_purchase",
        "leave": "abandon",
        "quit": "abandon",
        "drop": "abandon",
    }
    for key, mapped in keyword_map.items():
        if key in action and mapped in ALLOWED_TRANSITIONS[current_state]:
            return mapped

    allowed = list(ALLOWED_TRANSITIONS[current_state])
    if "abandon" in allowed:
        return "abandon"
    return allowed[0] if allowed else "abandon"


def build_persona_step_prompt(
    *,
    persona: dict[str, Any],
    current_state: str,
    step_index: int,
    max_steps: int,
    action_log: list[dict[str, Any]],
) -> tuple[str, str]:
    traits = persona.get("traits", {})

    system_prompt = f"""You are simulating a user with this profile:
{json.dumps(persona, indent=2)}

You are browsing this product:
{json.dumps(PRODUCT, indent=2)}

Return ONLY JSON containing:
- reasoning: 1-2 short sentences from this persona's perspective
- action: one of {VALID_ACTIONS}
- state: brief state description

Behavior constraints:
- Stay coherent with the persona's background and shopping style.
- High neuroticism ({traits.get("neuroticism", "n/a")}) increases abandonment tendency.
- High conscientiousness ({traits.get("conscientiousness", "n/a")}) increases comparison behavior.
- Respect realistic shopping flow and avoid impossible jumps.
"""

    prompt = (
        f"Step {step_index}/{max_steps}.\n"
        f"Current state: {current_state}.\n"
        f"Recent action log: {json.dumps(action_log[-4:], indent=2)}\n"
        f"Choose exactly one next action from: {VALID_ACTIONS}."
    )
    return system_prompt, prompt


def build_baseline_step_prompt(
    *,
    current_state: str,
    step_index: int,
    max_steps: int,
    action_log: list[dict[str, Any]],
) -> tuple[str, str]:
    system_prompt = f"""You are a generic online shopper with no explicit persona.
You are browsing this product:
{json.dumps(PRODUCT, indent=2)}

Return ONLY JSON with keys reasoning, action, state.
Choose action from {VALID_ACTIONS}.
Keep decisions plausible for a typical user.
"""

    prompt = (
        f"Step {step_index}/{max_steps}.\n"
        f"Current state: {current_state}.\n"
        f"Recent action log: {json.dumps(action_log[-4:], indent=2)}\n"
        f"Pick one next action from: {VALID_ACTIONS}."
    )
    return system_prompt, prompt


def run_simulation(
    persona: dict[str, Any],
    *,
    client: GeminiClient,
    max_steps: int = 10,
    model: str = "gemini-3.1-flash-lite-preview",
    temperature: float = 0.6,
) -> dict[str, Any]:
    action_log: list[dict[str, Any]] = []
    current_state = "landing_page"

    for step in range(1, max_steps + 1):
        system_prompt, prompt = build_persona_step_prompt(
            persona=persona,
            current_state=current_state,
            step_index=step,
            max_steps=max_steps,
            action_log=action_log,
        )

        parsed = client.generate_json(
            user_prompt=prompt,
            system_prompt=system_prompt,
            model=model,
            temperature=temperature,
        )

        action = coerce_action(parsed.get("action"), current_state)
        next_state = ACTION_TO_STATE.get(action, current_state)

        entry = {
            "step": step,
            "action": action,
            "reasoning": str(parsed.get("reasoning", "")),
            "state": str(parsed.get("state", next_state)),
            "engine_state": next_state,
        }
        action_log.append(entry)

        current_state = next_state
        if action in TERMINAL_ACTIONS:
            break

    terminal_action = action_log[-1]["action"] if action_log else "abandon"

    return {
        "persona_id": persona["id"],
        "persona_traits": persona["traits"],
        "neuroticism": persona["traits"].get("neuroticism", 0.0),
        "conscientiousness": persona["traits"].get("conscientiousness", 0.0),
        "action_sequence": [row["action"] for row in action_log],
        "steps": len(action_log),
        "converted": terminal_action == "complete_purchase",
        "abandoned": terminal_action == "abandon",
        "log": action_log,
    }


def run_unpersonalized_baseline(
    *,
    client: GeminiClient,
    max_steps: int = 10,
    model: str = "gemini-3.1-flash-lite-preview",
    temperature: float = 0.6,
) -> dict[str, Any]:
    action_log: list[dict[str, Any]] = []
    current_state = "landing_page"

    for step in range(1, max_steps + 1):
        system_prompt, prompt = build_baseline_step_prompt(
            current_state=current_state,
            step_index=step,
            max_steps=max_steps,
            action_log=action_log,
        )

        parsed = client.generate_json(
            user_prompt=prompt,
            system_prompt=system_prompt,
            model=model,
            temperature=temperature,
        )

        action = coerce_action(parsed.get("action"), current_state)
        next_state = ACTION_TO_STATE.get(action, current_state)

        entry = {
            "step": step,
            "action": action,
            "reasoning": str(parsed.get("reasoning", "")),
            "state": str(parsed.get("state", next_state)),
            "engine_state": next_state,
        }
        action_log.append(entry)

        current_state = next_state
        if action in TERMINAL_ACTIONS:
            break

    terminal_action = action_log[-1]["action"] if action_log else "abandon"

    return {
        "action_sequence": [row["action"] for row in action_log],
        "steps": len(action_log),
        "converted": terminal_action == "complete_purchase",
        "abandoned": terminal_action == "abandon",
        "log": action_log,
    }
