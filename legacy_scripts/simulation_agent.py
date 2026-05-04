"""Compatibility exports for simulation APIs."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from subs.simulation import run_simulation, run_unpersonalized_baseline

__all__ = ["run_simulation", "run_unpersonalized_baseline"]
