# SUBS: Synthetic User Behavior Simulation

## What is SUBS?

SUBS is a tool that generates synthetic users and simulates their behavior in a shopping environment. It then analyzes that behavior and automatically updates your research paper with the results.

**In simple terms:** You describe user personalities (personas), the tool simulates them shopping, measures what happens, and fills your paper with the numbers.

### What it does, step by step

1. **Generate personas** — Creates synthetic users with personality profiles
2. **Run simulations** — Tests those users in a mock shopping flow with AI responses
3. **Analyze results** — Computes metrics like conversion rate, abandonment, and correlations
4. **Update your paper** — Automatically inserts the measurements into Section VI of your `.docx` file

No manual copy-pasting. No hand-calculated metrics. Just run the pipeline once and your paper has fresh results.

---

## Project layout

All code is organized for easy navigation:

```
src/subs/                    ← The actual pipeline code
  ├── llm_client.py          (Talks to Gemini API)
  ├── persona_generation.py  (Creates user profiles)
  ├── simulation.py          (Runs the simulations)
  ├── experiment.py          (Orchestrates everything)
  ├── analysis.py            (Calculates metrics and generates charts)
  └── paper_update.py        (Updates your .docx file)

scripts/                      ← The commands you run
  ├── generate_personas.py
  ├── run_experiment.py
  ├── analyze_results.py
  └── update_paper.py

frontend/                     ← Next.js dashboard app

docs/                         ← Planning docs and the manuscript
  ├── plans/frontend.md       ← Frontend product plan
  └── paper/conference_paper_SUBS.docx ← Your original research paper

data/                         ← Generated personas go here
outputs/                      ← Results, charts, and dry runs
  └── dryrun/                 ← Smoke and dry-run artifacts
```

---

## Quick setup (5 minutes)

### What you need

- **Node.js 18+** and **npm 8+**
- **Python 3.11 or newer**
- **A Gemini API key** (go to [Google AI Studio](https://aistudio.google.com/apikey) and follow the prompts)

### Step 1: Install all dependencies

From the project root, run:

```bash
npm install
```

This installs both backend and frontend dependencies automatically.

### Step 2: Prepare your Python environment

```bash
# Create an isolated Python environment
python3 -m venv .venv

# Activate it
source .venv/bin/activate

# Install Python dependencies
python -m pip install -r requirements.txt
```

### Step 3: Add your API key

Create a file named `.env` in the project root:

```bash
cp .env.example .env
```

Then open `.env` with your text editor and fill in your key:

```
GEMINI_API_KEY=your-actual-key-here
```

**Don't commit this file to Git.** It contains secrets.

### ✓ You're ready!

Test that everything works:

```bash
python -c "import dotenv; print('Setup successful!')"
```

### Start developing

Run both backend and frontend together:

```bash
npm run dev
```

This starts:
- **Backend API** on http://localhost:8000 (Python Flask)
- **Frontend Dashboard** on http://localhost:3000 (Next.js with Turbopack)

Open http://localhost:3000 in your browser to access the dashboard.

---

## How to run the full pipeline

The full pipeline has four steps. Run them in order.

### Step 1️⃣ Generate personas

This creates a set of synthetic user profiles with personality traits:

```bash
python scripts/generate_personas.py \
  --count 50 \
  --output data/personas.json \
  --model gemini-2.5-flash
```

**What it does:** Calls Gemini 50 times to generate 50 unique personas. Each persona has personality scores and preferences. Takes ~1-2 minutes.

**Output:** `data/personas.json` (required for step 2)

---

### Step 2️⃣ Run simulations

This runs each persona through a mock shopping experience and records what happens:

```bash
python scripts/run_experiment.py \
  --personas data/personas.json \
  --results-json outputs/simulation_results.json \
  --results-csv outputs/results.csv \
  --baseline-json outputs/baseline_results.json \
  --baseline-csv outputs/baseline_results.csv \
  --max-parallel 4 \
  --repeats 2 \
  --baseline-runs 4 \
  --max-steps 10 \
  --model gemini-2.5-flash
```

**What it does:** Runs your 50 personas through the shopping flow. Each persona is tested 2 times (`--repeats 2`). Also runs 4 baseline tests (unpersonalized behavior). Up to 4 simulations run at the same time (`--max-parallel 4`). Takes ~5-15 minutes depending on parallelism.

**Key settings:**
- `--repeats` — How many times to test each persona (use 1-2 for quick testing, 3+ for the final paper)
- `--baseline-runs` — How many unpersonalized baseline tests to run (capped at 4 maximum)
- `--max-parallel` — How many tests to run at once (capped at 4 maximum, minimum 1)
- `--max-steps` — Max actions per persona session (10-20 is typical)

**Output:** 
- `outputs/simulation_results.json` and `outputs/results.csv` (persona results)
- `outputs/baseline_results.json` and `outputs/baseline_results.csv` (baseline results)

---

### Step 3️⃣ Analyze results

This calculates all the metrics and creates a visualization:

```bash
python scripts/analyze_results.py \
  --results-csv outputs/results.csv \
  --baseline-csv outputs/baseline_results.csv \
  --metrics-out outputs/metrics_summary.json \
  --figure-out outputs/results_figure.png
```

**What it does:** Computes conversion rates, abandonment, correlations, significance tests, and generates a chart for your paper. Takes ~30 seconds.

**Output:**
- `outputs/metrics_summary.json` (the numbers you'll cite)
- `outputs/results_figure.png` (a chart for Section VI)

---

### Step 4️⃣ Update your paper

This inserts the metrics into Section VI of your Word document:

```bash
python scripts/update_paper.py \
  --paper docs/paper/conference_paper_SUBS.docx \
  --metrics outputs/metrics_summary.json \
  --inplace
```

**What it does:** Reads the metrics and inserts them into the paper. Creates a backup as `docs/paper/conference_paper_SUBS.backup.docx` before modifying. Takes ~5 seconds.

**Output:** Your original paper with Section VI updated

---

## Different scenarios

### 🏃 Quick test (2 minutes)

Want to verify everything works before a long run? Use smaller numbers:

```bash
python scripts/generate_personas.py \
  --count 5 \
  --output data/personas.json \
  --model gemini-2.5-flash

python scripts/run_experiment.py \
  --personas data/personas.json \
  --results-json outputs/simulation_results.json \
  --results-csv outputs/results.csv \
  --baseline-json outputs/baseline_results.json \
  --baseline-csv outputs/baseline_results.csv \
  --max-parallel 2 \
  --repeats 1 \
  --baseline-runs 2 \
  --max-steps 5 \
  --model gemini-2.5-flash
```

Then run steps 3 and 4 as normal. Good for debugging.

### 📊 Production run (for your final paper)

Run with recommended settings for publication:

```bash
# Step 1: More personas for statistical strength
python scripts/generate_personas.py \
  --count 100 \
  --output data/personas.json \
  --model gemini-2.5-flash

# Step 2: More repeats for reliability
python scripts/run_experiment.py \
  --personas data/personas.json \
  --results-json outputs/simulation_results.json \
  --results-csv outputs/results.csv \
  --baseline-json outputs/baseline_results.json \
  --baseline-csv outputs/baseline_results.csv \
  --max-parallel 4 \
  --repeats 3 \
  --baseline-runs 4 \
  --max-steps 15 \
  --model gemini-2.5-flash
```

Then steps 3 and 4 as normal.

---

## Understanding parallelism

The `--max-parallel` flag controls how many simulations run at the same time.

- **Default: 4** — Good for most computers and API rate limits
- **Range: 1-4** — Hard bounds (lower values clamped to 1, higher to 4)
- **What it means:** If you set `--max-parallel 4`, up to 4 personas can be tested simultaneously

**Why bounded?** API rate limits, memory usage, and safety. Running too many at once can cause errors or costs to spike.

---

## Understanding the outputs

After a successful run, check the `outputs/` folder:

| File | What it is |
|------|-----------|
| `outputs/results.csv` | Table of all persona session results (one row per test) |
| `outputs/simulation_results.json` | Same data in JSON format |
| `outputs/baseline_results.csv` | Control group results (no persona applied) |
| `outputs/baseline_results.json` | Same in JSON format |
| `outputs/metrics_summary.json` | **The key file** — Final metrics to quote in the paper |
| `outputs/results_figure.png` | Chart for Section VI |
| `docs/paper/conference_paper_SUBS.docx` | Updated paper |
| `docs/paper/conference_paper_SUBS.backup.docx` | Backup of your original paper |

Dry-run and smoke artifacts live in `outputs/dryrun/` so the repository root stays clean.

---

## Cost and runtime expectations

**Typical times** (varies by your computer and network):
- Persona generation (50): 1–2 minutes
- Simulations (50 personas × 2 repeats + 50 baselines): 5–15 minutes (depends on `--max-parallel`)
- Analysis: ~30 seconds
- Paper update: ~5 seconds

**Total for a full run:** ~10–20 minutes

**Cost:** Depends on your Gemini API plan. A typical run with 50 personas and repeats might cost $1–5.

**Pro tip:** Start with `--count 5` and `--repeats 1` to test the pipeline before running your full experiment.

---

## Troubleshooting

### "ModuleNotFoundError: No module named 'dotenv'"

Your environment isn't activated or dependencies aren't installed.

```bash
source .venv/bin/activate
python -m pip install -r requirements.txt
```

### "GEMINI_API_KEY not found"

The `.env` file is missing or empty.

1. Run: `cp .env.example .env`
2. Open `.env` with a text editor
3. Replace `your-gemini-api-key-here` with your **actual** API key from [Google AI Studio](https://aistudio.google.com/apikey)
4. Save and try again

### "Error: Could not authenticate with Gemini"

Your API key is wrong or revoked.

1. Check that `.env` has the **exact** key with no extra spaces or quotes
2. Go to [Google AI Studio](https://aistudio.google.com/apikey) and regenerate a new key
3. Paste the new key into `.env`
4. Try again

### "Script timed out" or "Max retries exceeded"

Too many parallel runs are hitting API rate limits.

Lower `--max-parallel`:

```bash
python scripts/run_experiment.py \
  ... \
  --max-parallel 2
```

(Min is 1, max is 4.) Or add a small delay between requests (this will slow things down but is more stable).

### Paper update didn't work

Make sure `docs/paper/conference_paper_SUBS.docx` exists and is a valid Word file. The updater creates a backup, so you can safely retry.

```bash
python scripts/update_paper.py \
  --paper docs/paper/conference_paper_SUBS.docx \
  --metrics outputs/metrics_summary.json \
  --inplace
```

Check the backup file (`*.backup.docx`) to verify the original is safe.

---

## Advanced: Building a frontend dashboard

If you want to expose SUBS as an API (for a web dashboard):

1. The core logic is in `src/subs/` modules
2. Implement an API layer that calls these modules
3. Expose `maxParallel` as a slider control (range 1-4)
4. Send the config as JSON to your backend:

```json
{
  "count": 50,
  "repeats": 2,
  "baselineRuns": 4,
  "maxSteps": 10,
  "maxParallel": 4,
  "model": "gemini-2.5-flash"
}
```

The `frontend/` folder contains a full Next.js dashboard that implements this. Start it with `npm run dev` from the root (it launches alongside the backend). See `docs/plans/frontend.md` for the complete dashboard design spec.

---

## Legacy scripts

Some older entry points exist in the root folder (`persona_generator.py`, `run_experiment.py`, etc.) but they're kept only for backward compatibility.

**Always use the scripts in the `scripts/` folder.** They're the official entry points and are well-tested.

---

## Next steps

Once your paper is updated:

1. **Verify results** — Open the paper and check that Section VI looks right
2. **Cross-check numbers** — Make sure the metrics match your expectations
3. **Update figure captions** — If the visualization changed, update the caption
4. **Done!** — Your paper now has fresh, automated measurements

---

## Questions or bugs?

If something breaks, try the troubleshooting steps above. If that doesn't help, check:
- Your `.env` file has your API key
- Your `.venv` is activated
- Your Python version is 3.11 or newer (run `python --version`)
- Your internet connection is stable (API calls are made live)
