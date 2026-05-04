#!/usr/bin/env python
"""SUBS Control Plane Backend Server

Exposes REST APIs for the Next.js frontend to manage experiments,
monitor runs, and analyze results.
"""

from __future__ import annotations

import json
import os
import subprocess
import threading
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, Response, jsonify, request
from flask_cors import CORS

load_dotenv()

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

BACKEND_PORT = int(os.getenv("BACKEND_PORT", 8000))
BACKEND_HOST = os.getenv("BACKEND_HOST", "0.0.0.0")
OUTPUTS_DIR = Path("outputs")
OUTPUTS_DIR.mkdir(exist_ok=True)

_runs: dict[str, dict[str, object]] = {}
_run_counter = 0


@app.route("/api/health", methods=["GET"])
def health() -> tuple[Response | str, int]:
    """Health check endpoint."""
    return jsonify({"status": "ok", "service": "SUBS Control Plane Backend"}), 200


@app.route("/api/runs/start", methods=["POST"])
def start_run() -> tuple[Response | str, int]:
    """Start a new experiment run."""
    global _run_counter

    data = request.get_json() or {}
    _run_counter += 1
    run_id = f"run-{_run_counter:04d}"

    params = {
        "num_samples": data.get("num_samples", 100),
        "max_iterations": data.get("max_iterations", 10),
        "model": data.get("model", "gemini-3.1-flash-lite-preview"),
        "batch_size": data.get("batch_size", 10),
        "seed": data.get("seed", 42),
    }

    _runs[run_id] = {
        "id": run_id,
        "status": "running",
        "params": params,
        "created_at": datetime.now().isoformat(),
        "started_at": datetime.now().isoformat(),
        "logs": [],
        "artifacts": [],
    }

    def run_simulation() -> None:
        try:
            cmd = [
                "python",
                "-m",
                "src.subs.simulation",
                "--num-samples",
                str(params["num_samples"]),
                "--max-iterations",
                str(params["max_iterations"]),
                "--model",
                str(params["model"]),
                "--batch-size",
                str(params["batch_size"]),
                "--seed",
                str(params["seed"]),
            ]

            process = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )

            assert process.stdout is not None
            for line in process.stdout:
                _runs[run_id]["logs"].append({"timestamp": datetime.now().isoformat(), "message": line.strip()})

            process.wait()

            if process.returncode == 0:
                _runs[run_id]["status"] = "completed"
                _runs[run_id]["completed_at"] = datetime.now().isoformat()
            else:
                _runs[run_id]["status"] = "failed"
                _runs[run_id]["error"] = process.stderr.read() if process.stderr else ""
        except Exception as exc:
            _runs[run_id]["status"] = "failed"
            _runs[run_id]["error"] = str(exc)

    threading.Thread(target=run_simulation, daemon=True).start()
    return jsonify(_runs[run_id]), 201


@app.route("/api/runs/<run_id>/status", methods=["GET"])
def get_run_status(run_id: str) -> tuple[Response | str, int]:
    """Get run status."""
    if run_id not in _runs:
        return jsonify({"error": "Run not found"}), 404
    return jsonify(_runs[run_id]), 200


@app.route("/api/runs/<run_id>/logs", methods=["GET"])
def get_run_logs(run_id: str) -> Response | tuple[Response | str, int]:
    """Stream run logs."""
    if run_id not in _runs:
        return jsonify({"error": "Run not found"}), 404

    def generate() -> object:
        for log_entry in _runs[run_id]["logs"]:
            yield f"data: {json.dumps(log_entry)}\n\n"

    return Response(generate(), mimetype="text/event-stream")


@app.route("/api/runs/<run_id>/artifacts", methods=["GET"])
def get_run_artifacts(run_id: str) -> tuple[Response | str, int]:
    """List output artifacts."""
    if run_id not in _runs:
        return jsonify({"error": "Run not found"}), 404

    artifacts = []
    output_path = OUTPUTS_DIR / run_id

    if output_path.exists():
        for file_path in output_path.glob("*"):
            artifacts.append(
                {
                    "name": file_path.name,
                    "path": str(file_path.relative_to(OUTPUTS_DIR)),
                    "size": file_path.stat().st_size if file_path.is_file() else 0,
                    "type": "directory" if file_path.is_dir() else file_path.suffix,
                }
            )

    return jsonify({"artifacts": artifacts}), 200


@app.route("/api/runs/<run_id>/analyze", methods=["POST"])
def analyze_results(run_id: str) -> tuple[Response | str, int]:
    """Run statistical analysis on results."""
    if run_id not in _runs:
        return jsonify({"error": "Run not found"}), 404

    data = request.get_json() or {}

    try:
        cmd = [
            "python",
            "-m",
            "src.subs.analysis",
            "--run-id",
            run_id,
            "--metrics",
            ",".join(data.get("metrics", ["accuracy", "latency"])),
        ]

        result = subprocess.run(cmd, capture_output=True, text=True, check=True)
        return jsonify({"run_id": run_id, "analysis": json.loads(result.stdout) if result.stdout else {}}), 200
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/runs", methods=["GET"])
def list_runs() -> tuple[Response | str, int]:
    """List all runs."""
    return jsonify({"runs": list(_runs.values()), "total": len(_runs)}), 200


@app.errorhandler(404)
def not_found(error: object) -> tuple[Response | str, int]:
    """Handle 404 errors."""
    return jsonify({"error": "Endpoint not found"}), 404


@app.errorhandler(500)
def internal_error(error: object) -> tuple[Response | str, int]:
    """Handle 500 errors."""
    return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    debug_enabled = os.getenv("BACKEND_DEBUG", "false").strip().lower() in {"1", "true", "yes", "on"}

    print(f"🚀 SUBS Control Plane Backend starting on {BACKEND_HOST}:{BACKEND_PORT}")
    print(f"📊 API available at http://{BACKEND_HOST}:{BACKEND_PORT}/api")
    print(f"🔍 Health check: http://{BACKEND_HOST}:{BACKEND_PORT}/api/health")

    try:
        app.run(host=BACKEND_HOST, port=BACKEND_PORT, debug=debug_enabled, use_reloader=debug_enabled)
    except KeyboardInterrupt:
        print("\nBackend stopped.")
