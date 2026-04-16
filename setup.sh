#!/bin/bash
# SUBS Control Plane - Development Setup Script

set -e

echo "🚀 SUBS Control Plane - Setup & Start"
echo "======================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check Python
echo "✓ Checking Python..."
python_version=$(python --version 2>&1 | awk '{print $2}')
echo "  Found Python $python_version"

# Check Node
echo "✓ Checking Node.js..."
node_version=$(node --version)
echo "  Found $node_version"

# Setup Python venv
if [ ! -d ".venv" ]; then
    echo "✓ Creating Python virtual environment..."
    python -m venv .venv
fi

echo "✓ Activating virtual environment..."
source .venv/bin/activate

# Install Python dependencies
echo "✓ Installing Python dependencies..."
pip install -q -r requirements.txt

# Install frontend dependencies
echo "✓ Installing Node.js dependencies..."
cd frontend
npm install -q
cd ..

echo ""
echo "✅ Setup complete!"
echo ""
echo "🎯 Starting services..."
echo ""
echo -e "${YELLOW}Run this command to start both services:${NC}"
echo ""
echo -e "${GREEN}npm run dev${NC}"
echo ""
echo -e "Or run them separately:"
echo ""
echo -e "${GREEN}# Terminal 1: Backend${NC}"
echo "python -m src.app"
echo ""
echo -e "${GREEN}# Terminal 2: Frontend${NC}"
echo "cd frontend && npm run dev"
echo ""
echo -e "${YELLOW}Access the app at: ${GREEN}http://localhost:3000${NC}"
echo ""
