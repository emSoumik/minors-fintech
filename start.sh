#!/bin/bash
# SUBS Project startup script

set -e

echo "🚀 SUBS Control Plane Startup"
echo ""

# Check if .venv exists
if [ ! -d ".venv" ]; then
    echo "⚠️  Virtual environment not found. Creating..."
    python3 -m venv .venv
fi

# Activate virtual environment
echo "📦 Activating Python environment..."
source .venv/bin/activate

# Check if packages are installed
if ! python -c "import dotenv" 2>/dev/null; then
    echo "📥 Installing Python dependencies..."
    pip install -r requirements.txt --quiet
fi

# Verify Node dependencies
if [ ! -d "node_modules" ] || [ ! -d "frontend/node_modules" ]; then
    echo "📥 Installing Node dependencies..."
    npm install --quiet
fi

echo ""
echo "✓ All dependencies ready"
echo ""
echo "Starting services..."
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:8000"
echo ""

# Start services
npm start
