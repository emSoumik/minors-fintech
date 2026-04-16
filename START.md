# SUBS Control Plane - Setup & Run Guide

## Quick Start (3 Steps)

### Step 1: Install Dependencies

```bash
# Backend dependencies
pip install -r requirements.txt

# Frontend dependencies
cd frontend && npm install && cd ..
```

### Step 2: Setup Environment

Create `.env` in project root:
```env
GEMINI_API_KEY=your_api_key_here
BACKEND_PORT=8000
BACKEND_HOST=localhost
```

### Step 3: Run Both Services Together

```bash
# From project root
npm run dev
```

This starts:
- 🐍 **Backend** (Python Flask): `http://localhost:8000/api`
- ⚛️ **Frontend** (Next.js): `http://localhost:3000`

---

## Detailed Setup

### Prerequisites

- Python 3.11+ (check: `python --version`)
- Node.js 18+ (check: `node --version`)
- Gemini API Key ([get one here](https://ai.google.dev))

### Backend Setup

```bash
# Create virtual environment
python -m venv .venv

# Activate it
source .venv/bin/activate  # macOS/Linux
.venv\Scripts\activate     # Windows

# Install Python dependencies
pip install -r requirements.txt
```

### Frontend Setup

```bash
cd frontend
npm install
cd ..
```

### Environment Configuration

Create `.env` file in project root:

```env
# Gemini API Configuration
GEMINI_API_KEY=your_gemini_api_key_here

# Backend Server
BACKEND_PORT=8000
BACKEND_HOST=localhost
```

---

## Running the System

### Option 1: Both Services Together (Recommended)

```bash
npm run dev
```

**Output:**
```
> concurrently "npm run backend" "npm run frontend"

[0] 🚀 Backend: listening on localhost:8000
[1] ▲ Next.js 16.2.3
[1] - Local: http://localhost:3000
```

**Then open:** `http://localhost:3000`

---

### Option 2: Separate Terminals

**Terminal 1 - Backend:**
```bash
python -m src.app
# Output: 🚀 Backend listening on http://localhost:8000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
# Output: ▲ Next.js ready on http://localhost:3000
```

---

### Option 3: Frontend Only (if backend is running elsewhere)

```bash
cd frontend
npm run dev
```

Then update `frontend/src/lib/api.ts` with your backend URL:
```typescript
const API_BASE = "http://your-backend-url:8000/api";
```

---

## What to Do Next

### 1. Start a New Experiment

1. Open `http://localhost:3000`
2. Click **New Run** in sidebar
3. Configure experiment parameters:
   - Number of samples
   - Max iterations
   - LLM model
   - Batch size
4. Click **Start Simulation**

### 2. Monitor Progress

- Go to **Monitor** page to watch logs in real-time
- See worker status and completion percentage

### 3. View Results

- Go to **Results** page for statistical analysis
- Compare against baseline metrics

### 4. Generate Paper Section

- Go to **Paper Update** page
- Select section to update (Results, Methods, etc.)
- Generate and export DOCX

---

## API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/health` | GET | Check backend is running |
| `/api/runs/start` | POST | Start new experiment |
| `/api/runs/<id>/status` | GET | Get run status |
| `/api/runs/<id>/logs` | GET | Stream run logs (SSE) |
| `/api/runs/<id>/artifacts` | GET | List output files |
| `/api/runs/<id>/analyze` | POST | Analyze results |
| `/api/runs/<id>/paper-update` | POST | Generate paper section |
| `/api/runs` | GET | List all runs |

---

## Troubleshooting

### Backend won't start

```bash
# Check Python is 3.11+
python --version

# Check required packages
pip list | grep flask

# Reinstall dependencies
pip install --upgrade -r requirements.txt
```

### Frontend can't connect to backend

```bash
# 1. Verify backend is running
curl http://localhost:8000/api/health
# Should return: {"status": "ok", ...}

# 2. Check frontend API config
cat frontend/src/lib/api.ts
# Should have: const API_BASE = "http://localhost:8000/api"

# 3. Check CORS (should work from frontend/package.json)
```

### Port already in use

**For backend (default 8000):**
```bash
BACKEND_PORT=8001 python -m src.app
```

**For frontend (default 3000):**
```bash
cd frontend && PORT=3001 npm run dev
```

### npm/pip not found

```bash
# Check npm is installed
which npm  # or 'where npm' on Windows
npm --version

# Check pip is installed  
which pip  # or 'where pip' on Windows
pip --version
```

---

## Project Structure

```
.
├── src/
│   ├── app.py                 ← Backend Flask server
│   ├── __main__.py            ← Module entry point
│   └── subs/
│       ├── simulation.py       ← Experiment runner
│       ├── llm_client.py       ← Gemini integration
│       ├── analysis.py         ← Results analysis
│       └── paper_update.py     ← Paper generation
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx              ← New Run page
│   │   │   ├── monitor/page.tsx      ← Monitor page
│   │   │   ├── results/page.tsx      ← Results page
│   │   │   ├── api/runs/[...].ts     ← Backend bridge
│   │   │   └── layout.tsx            ← App shell
│   │   ├── components/               ← UI components
│   │   └── lib/
│   │       ├── api.ts                ← API client
│   │       └── utils.ts              ← Utilities
│   └── package.json
├── outputs/                    ← Generated artifacts
├── data/                       ← Personas & datasets
├── .env                        ← Environment config
├── requirements.txt            ← Python dependencies
├── package.json                ← Root npm scripts
└── START.md                    ← This file
```

---

## Development Workflow

### Making Backend Changes

```bash
# Edit src/subs/*.py
# Backend auto-reloads when running with npm run dev
```

### Making Frontend Changes

```bash
# Edit frontend/src/**/*.tsx
# Next.js hot reload applies changes automatically
```

### Testing API Changes

```bash
# Use curl to test endpoints
curl http://localhost:8000/api/health

# Or use VS Code REST Client extension
# Create a .http file and send requests
```

---

## Production Deployment

### Frontend (Vercel)

```bash
cd frontend
vercel deploy
```

### Backend (Google Cloud Run)

```bash
# Build and deploy
gcloud run deploy subs-backend --source .
```

See README.md for details.

---

## Support & Issues

- **Backend errors?** Check terminal output where `npm run dev` or `python -m src.app` runs
- **Frontend errors?** Open browser console (F12) and check Network tab
- **API not connecting?** Verify both services running and .env is correct
- **Need to restart?** Press Ctrl+C and run `npm run dev` again
