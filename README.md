# SUBS: Synthetic User Behavior Simulation

Generate synthetic users, simulate their shopping behavior, and analyze results in real-time.

---

## 🚀 Quick Start (5-Minute Setup)

### 1. Prerequisites
- **Node.js 18+** and **npm 8+**
- **Python 3.11+**
- **Gemini API key** ([get one here](https://aistudio.google.com/apikey))

### 2. Automatic Setup & Start (Recommended)
The easiest way to get started is using the provided startup script:

```bash
# Clone the project and enter the directory
# Then run:
./start.sh
```
This script will automatically create a Python virtual environment, install all dependencies (Python & Node), and start both the **Backend** and **Frontend** services.

### 3. Manual Setup (Optional)
If you prefer manual control:

```bash
# 1. Install dependencies
npm install

# 2. Set up Python environment
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 3. Add API key
cp .env.example .env
# Edit .env and add: GEMINI_API_KEY=your-key-here
```

### 4. Running the Project
| Method | Command | Description |
|-----------|-----------|-------------|
| **Primary** | `./start.sh` | Builds and starts everything together (Recommended) |
| **Production** | `npm start` | Build and start both services |
| **Development** | `npm run dev` | Start with hot-reload (requires venv active) |

- **Dashboard:** [http://localhost:3000](http://localhost:3000)
- **Backend API:** [http://localhost:8000/api](http://localhost:8000/api)

---

## 📊 Running Simulations

The full pipeline consists of three main steps. Run them from your terminal (make sure your `.venv` is activated):

### Step 1: Generate Personas
Create synthetic user profiles with personality traits:
```bash
python scripts/generate_personas.py --count 50 --output data/personas.json
```

### Step 2: Run Simulations
Run personas through the shopping flow:
```bash
python scripts/run_experiment.py --personas data/personas.json --results-csv outputs/results.csv
```

### Step 3: Analyze Results
Generate metrics and visualizations:
```bash
python scripts/analyze_results.py --results-csv outputs/results.csv --metrics-out outputs/metrics_summary.json
```

---

## 🏗️ Project Architecture

### Root Directory
- `start.sh` - One-click startup script.
- `package.json` - Root Node.js configuration.
- `.env` - Environment secrets (API Keys).
- `src/` - Python backend source code.
- `frontend/` - Next.js (React) dashboard.

### Key Folders
- **`src/subs/`**: Core logic (LLM client, simulation engine, analysis).
- **`scripts/`**: Official CLI entry points for the pipeline.
- **`data/`**: Persona definitions and datasets.
- **`outputs/`**: Experiment results, metrics, and charts.
- **`legacy_scripts/`**: Archived compatibility scripts (for reference only).

---

## 🔧 Troubleshooting

| Issue | Solution |
|-------|----------|
| `ModuleNotFoundError` | Run `source .venv/bin/activate` before running scripts. |
| API Key errors | Verify `GEMINI_API_KEY` is set correctly in `.env`. |
| Port in use | Use `BACKEND_PORT=8001` or `PORT=3001` environment variables. |
| Build Failures | Run `rm -rf frontend/.next && npm install`. |

---

## 📝 Technical Details

- **LLM:** Powered by Google Gemini (`gemini-3.1-flash-lite-preview`).
- **Backend:** Flask (Python 3.11+) orchestration.
- **Frontend:** Next.js 16 (React 19, Tailwind CSS 4, Turbopack).
- **Persistence:** Local JSON/CSV storage for simulation artifacts.

---

**All project references to research paper automation have been removed. The focus is now entirely on synthetic behavior simulation and analysis.**

  --max-parallel 4 \
  --repeats 2 \
  --max-steps 10 \
  --model gemini-3.1-flash-lite-preview
```

### Analyze Results

Generate metrics and visualizations:

```bash
python scripts/analyze_results.py \
  --results-csv outputs/results.csv \
  --metrics-out outputs/metrics_summary.json \
  --figure-out outputs/results_figure.png
```

## Project Structure

```
src/
  ├── app.py                     ← Backend API server
  └── subs/
      ├── llm_client.py          ← Gemini API integration
      ├── persona_generation.py  ← Generate personas
      ├── simulation.py          ← Run simulations
      └── analysis.py            ← Analyze results

frontend/                         ← Next.js dashboard
```

## Outputs

After running simulations, check `outputs/`:

| File | Content |
|------|---------|
| `results.csv` | All simulation results |
| `results.json` | Same data in JSON |
| `metrics_summary.json` | Final metrics |
| `results_figure.png` | Visualization chart |

## Troubleshooting

### "ModuleNotFoundError" when running Python scripts

Make sure your virtual environment is activated:

```bash
source .venv/bin/activate
```

### "GEMINI_API_KEY not found"

1. Verify `.env` exists in the project root
2. Check that it contains your actual API key
3. Restart the server after updating `.env`

### Port already in use

Use different ports:

```bash
BACKEND_PORT=8001 python -m src.app
cd frontend && PORT=3001 npm run dev
```

### Dependencies not installing

Clear and reinstall:

```bash
rm -rf node_modules frontend/node_modules package-lock.json frontend/package-lock.json
npm install
```

## Next Steps

1. Generate some personas (`generate_personas.py`)
2. Run a quick simulation with 5 personas to test everything
3. Analyze the results
4. Monitor runs from the dashboard at http://localhost:3000
