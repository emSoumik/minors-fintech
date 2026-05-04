"""Entry point for running the SUBS backend server."""

from src.app import BACKEND_HOST, BACKEND_PORT, app

if __name__ == "__main__":
    print(f"🚀 SUBS Control Plane Backend starting on {BACKEND_HOST}:{BACKEND_PORT}")
    print(f"📊 API available at http://{BACKEND_HOST}:{BACKEND_PORT}/api")
    print(f"🔍 Health check: http://{BACKEND_HOST}:{BACKEND_PORT}/api/health")
    app.run(host=BACKEND_HOST, port=BACKEND_PORT, debug=True)
