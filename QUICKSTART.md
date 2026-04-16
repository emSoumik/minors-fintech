# 🚀 Quick Commands Reference

## One-Time Setup

```bash
# Copy environment template and add your Gemini API key
cp .env.example .env
# Edit .env and add: GEMINI_API_KEY=your_key_here

# Install all dependencies (Python + Node)
pip install -r requirements.txt
cd frontend && npm install && cd ..
```

## Start Development

### ⭐ Option 1: Both Together (Recommended)
```bash
npm run dev
```
Opens: Frontend `http://localhost:3000` + Backend `http://localhost:8000`

### Option 2: Separate Terminals

**Terminal 1 - Backend:**
```bash
python -m src.app
```
Output: `🚀 Backend listening on http://localhost:8000/api`

**Terminal 2 - Frontend:**
```bash
cd frontend && npm run dev
```
Output: `▲ Next.js ready on http://localhost:3000`

## Verify Everything Works

```bash
# Check backend is responding
curl http://localhost:8000/api/health

# In browser, open
http://localhost:3000

# Create a test run
# Use the "New Run" page in the UI
```

## Troubleshooting Quick Fixes

```bash
# Port in use? Use different ports:
BACKEND_PORT=8001 python -m src.app
cd frontend && PORT=3001 npm run dev

# Python/pip not found? 
# Activate virtual environment:
source .venv/bin/activate

# Node modules broken?
cd frontend && rm -rf node_modules package-lock.json && npm install && cd ..

# Still having issues?
# Kill all Node/Python processes:
killall node python
# Then try starting again
```

## Common Workflows

### Build for Production
```bash
npm run build
npm run start:frontend
```

### Run Just Backend (for testing API)
```bash
python -m src.app
# Use curl or Postman to test endpoints
curl -X POST http://localhost:8000/api/runs/start \
  -H "Content-Type: application/json" \
  -d '{"num_samples": 100}'
```

### Run Just Frontend (backend elsewhere)
```bash
BACKEND_URL=http://your-backend.com:8000 npm run frontend
```

## File Structure
```
subs-control-plane/
├── src/app.py                 ← Backend entry point
├── frontend/                  ← Next.js frontend
├── .env                       ← Your secrets (gitignored)
├── .env.example              ← Template
├── package.json              ← Root npm scripts
├── requirements.txt          ← Python dependencies
├── START.md                  ← Detailed guide
└── QUICKSTART.md            ← This file
```
