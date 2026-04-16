"""Gemini API client helpers."""

from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass
from typing import Any

import requests

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


@dataclass
class GeminiClient:
    api_key: str
    default_model: str = "gemini-3.1-flash-lite-preview"
    timeout_seconds: int = 90

    @classmethod
    def from_env(cls, default_model: str = "gemini-3.1-flash-lite-preview") -> "GeminiClient":
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key:
            raise EnvironmentError("GEMINI_API_KEY not set. Add it to your environment or .env file.")
        return cls(api_key=api_key, default_model=default_model)

    def _generate_content(
        self,
        *,
        user_prompt: str,
        system_prompt: str,
        model: str,
        temperature: float,
        retries: int,
    ) -> str:
        url = f"{GEMINI_API_BASE}/{model}:generateContent?key={self.api_key}"

        payload = {
            "systemInstruction": {
                "parts": [{"text": system_prompt}],
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": user_prompt}],
                }
            ],
            "generationConfig": {
                "temperature": temperature,
                "responseMimeType": "application/json",
            },
        }

        headers = {"Content-Type": "application/json"}
        last_error: Exception | None = None

        for attempt in range(1, retries + 1):
            try:
                response = requests.post(
                    url,
                    headers=headers,
                    json=payload,
                    timeout=self.timeout_seconds,
                )
                response.raise_for_status()
                data = response.json()
                return self._extract_text(data)
            except Exception as exc:
                last_error = exc
                backoff = min(6.0, 1.2 * attempt)
                time.sleep(backoff)

        raise RuntimeError(f"Gemini call failed after {retries} attempts: {last_error}")

    def generate_json(
        self,
        *,
        user_prompt: str,
        system_prompt: str,
        model: str | None = None,
        temperature: float = 0.7,
        retries: int = 3,
    ) -> dict[str, Any]:
        active_model = model or self.default_model
        content = self._generate_content(
            user_prompt=user_prompt,
            system_prompt=system_prompt,
            model=active_model,
            temperature=temperature,
            retries=retries,
        )

        try:
            payload = json.loads(content)
            if isinstance(payload, dict):
                return payload
        except json.JSONDecodeError:
            pass

        cleaned = content.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`")
            cleaned = cleaned.replace("json", "", 1).strip()
            payload = json.loads(cleaned)
            if isinstance(payload, dict):
                return payload

        raise ValueError("Gemini returned non-JSON payload")

    @staticmethod
    def _extract_text(data: dict[str, Any]) -> str:
        candidates = data.get("candidates") or []
        if not candidates:
            raise ValueError(f"No candidates in Gemini response: {data}")

        parts = candidates[0].get("content", {}).get("parts", [])
        texts = [part.get("text", "") for part in parts if isinstance(part, dict)]
        joined = "\n".join([text for text in texts if text])
        if not joined:
            raise ValueError(f"Gemini response did not contain text: {data}")
        return joined
