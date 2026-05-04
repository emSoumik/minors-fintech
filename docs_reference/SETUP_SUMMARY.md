# 🎯 SUBS Control Plane - Complete Setup Summary

## ✅ What's Been Done

### Updated .gitignore
- Added comprehensive ignore rules for Python, Node.js, IDE, and build artifacts
- Properly handles secrets, virtual envs, and generated outputs

### Created Backend Infrastructure
- **`src/app.py`** - Flask REST API server bridging frontend to Python backend
- **`src/__init__.py`** & **`src/__main__.py`** - Module entry points
- **API Endpoints Ready:**
  - `POST /api/runs/start` - Start experiment
  - `GET /api/runs/:id/status` - Get run status
  - `GET /api/runs/:id/logs` - Stream logs
  - `GET /api/runs/:id/artifacts` - List outputs
  - `POST /api/runs/:id/analyze` - Run analysis
  - `POST /api/runs/:id/paper-update` - Update paper

### Updated Frontend Configuration
- **`frontend/next.config.ts`** - Configured API proxy to backend (port 8000)
- **Fixed Build Issues:**
  - Removed useSearchParams blocking issues with Suspense boundaries
  - Fixed TypeScript type mismatches
  - All pages now build successfully ✓

### Project Root Improvements
- **`package.json`** - Added npm scripts to run both services
- **`requirements.txt`** - Added Flask & CORS for backend server
- **`setup.sh`** - Automated setup script (executable)
- **`.env.example`** - Environment template for configuration
- **`START.md`** - Comprehensive 300+ line setup guide
- **`QUICKSTART.md`** - Visual quick reference

---

## 🚀 How to Run Everything

### **Option 1: One Command (Recommended)**

```bash
npm run dev
```

This starts BOTH services automatically:
- ⚛️ **Frontend**: http://localhost:3000
- 🐍 **Backend**: http://localhost:8000

### **Option 2: Separate Terminals**

**Terminal 1 - Backend:**
```bash
# First time only
pip install -r requirements.txt

# Then run
python -m src.app
```

**Terminal 2 - Frontend:**
```bash
# First time only
cd frontend && npm install

# Then run
npm run dev
```

### **Option 3: Direct Commands**

```bash
# Backend (Python)
python -m src.app

# Frontend (separate terminal)
cd frontend && npm run dev
```

---

## 📋 Quick Setup Checklist

```bash
# 1. Install dependencies
pip install -r requirements.txt
cd frontend && npm install && cd ..

# 2. Setup environment (add your Gemini API key)
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY

# 3. Start everything
npm run dev

# 4. Open browser
# Frontend: http://localhost:3000
# API Health: http://localhost:8000/api/health
```

---

## 📁 Key Files Structure

```
root/
├── src/
│   ├── app.py                      ← Flask backend server
│   ├── __init__.py & __main__.py   ← Module entry points
│   └── subs/                       ← Backend logic (simulation, analysis, etc.)
├── frontend/
│   ├── src/app/
│   │   ├── page.tsx                ← New Run
│   │   ├── monitor/page.tsx        ← Monitor
│   │   ├── results/page.tsx        ← Results
│   │   ├── paper-update/page.tsx   ← Paper Update
│   │   └── api/runs/*              ← API bridge to backend
│   └── next.config.ts              ← Rewrites /api/* → localhost:8000
├── .env                            ← Your secrets (created from .env.example)
├── .env.example                    ← Template
├── package.json                    ← Root npm scripts
├── requirements.txt                ← Python dependencies (+ Flask, CORS)
├── START.md                        ← Full setup guide
├── QUICKSTART.md                   ← Visual reference
└── setup.sh                        ← Automated setup script

```

---

## 🔌 How Frontend Connects to Backend

1. **Next.js** listens on `http://localhost:3000`
2. **Next.config.ts** proxies all `/api/*` requests to `http://localhost:8000`
3. **Flask backend** handles requests and executes Python simulation modules
4. **Results** returned to frontend and displayed in React components

Example request flow:
```
Frontend (localhost:3000)
    ↓
POST /api/runs/start
    ↓
Next.js rewrites to → http://localhost:8000/api/runs/start
    ↓
Flask backend processes
    ↓
Spawns Python simulation in background
    ↓
Returns {runId, status, ...}
    ↓
React updates UI
```

---

## 🧪 Verify Everything Works

```bash
# 1. Check backend is responding
curl http://localhost:8000/api/health
# Should return: {"status": "ok", "service": "SUBS Control Plane Backend"}

# 2. Open frontend
open http://localhost:3000

# 3. Try creating a run
# Use the UI to start a new experiment

# 4. Monitor progress
# Go to Monitor page and watch logs in real-time
```

---

## 🔧 Troubleshooting

| Issue | Solution |
|-------|----------|
| "Port 8000 already in use" | `BACKEND_PORT=8001 python -m src.app` |
| "Port 3000 already in use" | `cd frontend && PORT=3001 npm run dev` |
| "ModuleNotFoundError: No module named 'flask'" | `pip install -r requirements.txt` |
| "Node modules not found" | `cd frontend && npm install` |
| "Frontend can't connect to API" | Verify backend running & check next.config.ts rewrites |
| "Python/pip not found" | Make sure Python 3.11+ installed: `python --version` |

---

## 📚 Next Steps

1. **Add your Gemini API key** to `.env`
2. **Run everything** with `npm run dev`
3. **Try the UI:**
   - New Run → Configure & start experiment
   - Monitor → Watch real-time logs
   - Results → See analysis & metrics
   - Paper Update → Generate paper sections

---

## 📞 Architecture Overview

**Stack:**
- Frontend: Next.js 16 + React 19 + TypeScript + Tailwind
- Backend: Flask REST API
- Business Logic: Python simulation modules (Gemini-powered)
- Database: File-based outputs (outputs/ directory)
- Environment: Node.js 18+ & Python 3.11+

**Key Behaviors:**
- Experiments run asynchronously in background threads
- Results streamed to UI via API polling
- Paper sections generated using Gemini LLM
- All outputs stored in `outputs/` directory

---

## ✨ Success Indicators

When everything is working:
1. ✅ Terminal shows: `Backend listening on http://localhost:8000`
2. ✅ Terminal shows: `Next.js ready on http://localhost:3000`
3. ✅ Browser opens http://localhost:3000 successfully
4. ✅ API health check returns 200: `curl http://localhost:8000/api/health`
5. ✅ Can create a new run in the UI
6. ✅ Monitor page shows logs streaming live

---

## 🎓 Reference Files

- **Setup**: Read [START.md](START.md) for full guide
- **Quick Ref**: Check [QUICKSTART.md](QUICKSTART.md) for commands
- **Backend**: See [src/app.py](src/app.py) for API implementation
- **Frontend Config**: Review [frontend/next.config.ts](frontend/next.config.ts) for proxy
- **Env Template**: Copy [.env.example](.env.example) to `.env`

---

**Ready to start?** Run: `npm run dev` 🚀
