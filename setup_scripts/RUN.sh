#!/bin/bash
# SUBS Control Plane - Quick Start Script

echo ""
echo "🚀 SUBS Control Plane - Starting"
echo "=================================="
echo ""
echo "📋 Checking prerequisites..."
echo ""

# Check Python
if ! command -v python &> /dev/null; then
    echo "❌ Python not found. Please install Python 3.11+"
    exit 1
fi
echo "✓ Python $(python --version 2>&1 | awk '{print $2}')"

# Check Node
if ! command -v npm &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js 18+"
    exit 1
fi
echo "✓ Node.js $(node --version)"

# Check .env
if [ ! -f ".env" ]; then
    echo ""
    echo "⚠️  .env file not found!"
    echo "   Creating from template..."
    cp .env.example .env
    echo "   📝 Edit .env and add: GEMINI_API_KEY=your_key_here"
    echo ""
fi

echo ""
echo "🎯 Starting services..."
echo ""

# Run npm dev which starts both backend and frontend
npm run dev

