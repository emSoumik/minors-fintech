# Push to GitHub

Your local repository is ready. Two commits are staged:

1. **Cap concurrency at 4 and update setup docs** — Enforces hard limits on parallel workers and baseline runs, updates README with full-stack setup instructions
2. **Integrate frontend as monorepo subdirectory** — Converts frontend from git submodule to integrated directory

## Steps to push to GitHub

### 1. Create a new repository on GitHub

- Go to https://github.com/new
- Enter repository name: `minors-fintech`
- Description: "SUBS: Synthetic User Behavior Simulation for research papers"
- Choose **Public** or **Private** (your preference)
- **Do NOT initialize with README** (you already have one)
- Click **Create repository**

### 2. Push using the automated script (easiest)

```bash
cd /Users/soumik/Desktop/Code/minors-fintech
./push.sh YOUR_USERNAME
```

Replace `YOUR_USERNAME` with your GitHub username (e.g., `./push.sh soumik`).

### 3. Or push manually

If you prefer manual control:

```bash
cd /Users/soumik/Desktop/Code/minors-fintech

# Add GitHub as remote (replace with your actual URL)
git remote add origin https://github.com/YOUR_USERNAME/minors-fintech.git

# Push to GitHub
git branch -M main
git push -u origin main
```

**Replace `YOUR_USERNAME`** with your actual GitHub username.

### 3. Verify

Visit your GitHub repository URL. You should see:
- Both commits in the history
- All project files including frontend/ and src/
- README.md with updated setup instructions
- .gitignore protecting .env and node_modules

## What's committed

- **Backend**: Python Flask server with bounded concurrency (max 4 parallel)
- **Frontend**: Next.js dashboard with Turbopack optimization
- **Docs**: Complete setup and run instructions
- **Data**: Sample personas and baseline outputs
- **Scripts**: Full pipeline (generate → simulate → analyze → update paper)

## After pushing

Anyone can now clone and run:

```bash
git clone https://github.com/YOUR_USERNAME/minors-fintech.git
cd minors-fintech
npm install
npm run dev
```

Both services start automatically on localhost:3000 and localhost:8000.
