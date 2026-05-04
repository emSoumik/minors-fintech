"""Compatibility re-export for product environment constants."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from subs.product_env import ACTION_TO_STATE, ALLOWED_TRANSITIONS, PRODUCT, STATES, TERMINAL_ACTIONS, VALID_ACTIONS

__all__ = [
    "PRODUCT",
    "STATES",
    "VALID_ACTIONS",
    "ACTION_TO_STATE",
    "ALLOWED_TRANSITIONS",
    "TERMINAL_ACTIONS",
]
