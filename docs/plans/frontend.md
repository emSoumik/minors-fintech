# Frontend product plan for SUBS

## Document scope

This document is the planning blueprint for building a frontend application on
top of the existing SUBS backend project. It includes product requirements,
architecture, UX strategy, delivery phases, and operational constraints.

This is planning only. No frontend implementation code is included.

## 1. Product brief (PRD)

### 1.1 Problem statement

The current SUBS workflow is script-driven and powerful, but it is hard for
non-technical users to operate consistently. Running experiments, monitoring
progress, comparing runs, and updating the paper requires command-line usage and
manual coordination.

### 1.2 Product vision

Build a frontend control plane for SUBS where a user can:

1. Configure and launch experiments safely.
2. Observe progress in real time.
3. Analyze results with clear visual summaries.
4. Update Section VI in the paper from verified metrics.
5. Repeat and compare runs without command-line friction.

### 1.3 Target users

1. Student researcher: runs experiments, updates paper figures and metrics.
2. Faculty guide or reviewer: inspects methodology, outputs, and confidence.
3. Developer maintainer: validates system health, reruns, and troubleshooting.

### 1.4 Jobs to be done

1. When I prepare my paper, I want to run experiments from one interface so I
can reduce setup mistakes.
2. When experiments run, I want live progress and error visibility so I can
trust outcomes.
3. When results are ready, I want one-click paper updates so I can avoid manual
copy-paste errors.

### 1.5 Goals

1. Reduce time from configuration to paper update by at least 50%.
2. Cut run failures caused by invalid config or missing fields by at least 70%.
3. Provide fully traceable run history with downloadable artifacts.
4. Keep execution parallelism bounded and safe by default.

### 1.6 Non-goals (v1)

1. Multi-tenant collaboration with role-based team workspaces.
2. Mobile-first authoring experience.
3. Fully managed cloud infra from day one.
4. In-browser direct editing of DOCX content.

### 1.7 Success metrics

1. Run success rate.
2. Median time from run start to metrics-ready state.
3. Percentage of runs completed without manual intervention.
4. Percentage of papers updated successfully with generated metrics.
5. User task completion rate for the full pipeline.

## 2. UX and design strategy

### 2.1 Design principles

1. Simplicity first: progressive disclosure, one primary action per view.
2. Fluidity: smooth state transitions and clear run-state feedback.
3. Delight in moderation: subtle moments for important completions only.
4. Clarity over decoration: all visuals should improve comprehension.

### 2.2 Visual direction

Use a high-end but restrained design system suitable for research tooling:

1. Strong typographic hierarchy and readable data density.
2. Neutral base palette with one accent color for state and action emphasis.
3. Soft depth and layering, no heavy neon or generic AI aesthetics.
4. Motion focused on feedback and orientation, not ornament.

### 2.3 Interaction model

1. Wizard-like setup flow for experiment configuration.
2. Dedicated run monitor with live events and status timeline.
3. Analytics workspace with cards, charts, and parameter context.
4. Controlled publish/update step for paper write-back with backup confirmation.

### 2.4 Accessibility requirements

1. WCAG AA contrast targets.
2. Full keyboard navigation and visible focus states.
3. Reduced-motion mode for all non-essential animations.
4. Screen reader labels for controls, charts, and run states.

## 3. Information architecture

### 3.1 Primary areas

1. Dashboard
- Recent runs, health summary, quick actions.

2. New run
- Persona generation settings.
- Experiment settings.
- Parallelism and safety settings.
- Validation and launch.

3. Run monitor
- Live progress, logs, failures, retries.
- Artifact generation status.

4. Results
- Metrics summary.
- Distribution plots and correlation cards.
- Baseline comparison.

5. Paper update
- Choose paper file.
- Preview generated Section VI summary.
- Confirm in-place update and backup.

6. Outputs explorer
- Visualize all backend artifacts and generated charts.
- Open, compare, and download outputs by run.

7. Run history
- Filters, compare runs, artifact downloads.

### 3.2 Navigation structure

1. Left rail navigation for primary areas.
2. Contextual top bar for run selector, model, and environment status.
3. Right-side detail panel for current run metadata and warnings.

## 4. Frontend feature requirements

## 4.1 Experiment setup

1. Required inputs
- Persona count.
- Repeats.
- Baseline runs.
- Max steps.
- Model.
- Temperature.
- Max parallel.

2. Validation rules
- Max parallel default = 4.
- Max parallel hard bounds = 3 to 5.
- Numeric fields have safe min and max values.
- Prevent run launch when required fields are invalid.

3. Presets
- Quick smoke preset.
- Standard paper preset.
- Deep evaluation preset.

## 4.2 Run orchestration and live monitoring

1. Show queued, running, completed, failed states.
2. Show stage-level progress:
- Persona generation.
- Persona simulations.
- Baseline simulations.
- Analysis.
- Paper update.
3. Stream logs and key milestones live.
4. Surface errors with actionable retry options.

## 4.3 Results analysis workspace

1. Headline metrics panel.
2. Correlation and significance panel.
3. Distribution visualizations.
4. Baseline comparison panel.
5. Artifact download links.

## 4.4 Paper update workflow

1. File selector for target paper path.
2. Pre-update summary and confirmation modal.
3. Automatic backup acknowledgement.
4. Post-update verification with timestamp and file outputs.

## 4.5 Run history and comparison

1. Filter by date, model, and preset.
2. Compare two runs side by side.
3. Export run metadata for reproducibility notes.

## 4.6 Full backend output visualization

The frontend must visualize every output artifact produced by backend runs, not
only summary metrics.

1. Required visual coverage
- Metrics summary as KPI cards and statistical interpretation.
- Generated figure images in an interactive image viewer.
- Raw JSON artifacts in formatted, searchable viewers.
- CSV artifacts in sortable, filterable data grids.
- Updated paper status and downloadable document artifacts.

2. Required output handling
- Build an artifact registry per run.
- Classify each artifact by type: metrics, chart, table, log, document,
  baseline, simulation trace.
- Render type-specific previews.
- Provide one-click download for every artifact.

3. Required artifact families for this backend
- `simulation_results.json`
- `results.csv`
- `baseline_results.json`
- `baseline_results.csv`
- `metrics_summary.json`
- `results_figure.png`
- Updated paper `.docx` artifact
- Backup paper `.backup.docx` artifact
- Optional smoke or dry-run artifacts, flagged as non-publication outputs

## 4.7 Parallel process visualization requirements

The frontend must show concurrent execution as a first-class visual layer.

1. Global parallel state panel
- Configured max parallel value.
- Active workers count.
- Queued tasks count.
- Completed and failed task counts.

2. Worker lane visualization
- Swimlane timeline with one lane per worker slot.
- Task chips showing persona id, run index, and current stage.
- Color-coded status transitions: queued, running, done, failed.

3. Stage-level concurrency visualization
- Per-stage occupancy chart over time.
- Throughput chart showing completed tasks per minute.
- Error burst markers aligned to timeline.

4. Live event console
- Structured event stream with filtering by severity, stage, and worker.
- Auto-scroll with pause mode.
- Direct links from errors to related run artifacts.

## 5. Backend integration architecture

## 5.1 Why a service layer is needed

The current backend is script-first. A frontend requires stable APIs,
long-running job orchestration, and progress streaming. Add an API service layer
without rewriting core SUBS logic.

## 5.2 Proposed components

1. Frontend app
- React or Next.js frontend for user interaction and visualization.

2. API gateway/service
- FastAPI service exposing run lifecycle and artifacts.
- Validates all incoming config, including 3-5 parallel bounds.

3. Worker layer
- Background workers execute long-running jobs.
- Calls existing SUBS modules directly, not shell scripts.

4. Queue
- Redis-backed queue for job scheduling and retries.

5. Persistence
- Postgres or SQLite for run metadata and state transitions.

6. Artifact storage
- Local filesystem in development.
- Object storage in production.

7. Event channel
- Server-Sent Events or WebSockets for progress streaming.

## 5.3 High-level request flow

1. User submits run config from frontend.
2. API validates config and creates run record.
3. Worker executes run pipeline in stages.
4. Worker emits progress events to channel.
5. Frontend subscribes and updates monitor UI.
6. Artifacts are persisted and indexed.
7. User reviews results and triggers paper update.

## 5.4 API contract (v1)

1. POST /api/runs
- Create run and return run id.

2. GET /api/runs
- List runs with filters.

3. GET /api/runs/{runId}
- Get run details, config, and stage status.

4. GET /api/runs/{runId}/events
- Stream run progress and logs.

5. POST /api/runs/{runId}/cancel
- Cancel active run.

6. POST /api/runs/{runId}/analyze
- Trigger analysis stage if not auto-run.

7. POST /api/runs/{runId}/paper-update
- Trigger paper update stage with target file.

8. GET /api/runs/{runId}/artifacts
- List output files and download links.

9. GET /api/runs/{runId}/artifacts/{artifactId}/preview
- Return typed preview payload for JSON, CSV, image, or document metadata.

10. GET /api/runs/{runId}/tasks
- Return task-level status for persona sessions and baseline sessions.

11. GET /api/runs/{runId}/parallel-state
- Return current queue depth, active workers, and worker occupancy.

12. GET /api/runs/{runId}/timeline
- Return stage and task events in timeline-ready format.

13. GET /api/runs/{runId}/charts
- Return chart descriptors and references to generated chart artifacts.

## 5.5 Run state machine

1. CREATED
2. VALIDATED
3. PERSONA_GENERATION
4. SIMULATION
5. BASELINE
6. ANALYSIS
7. PAPER_UPDATE
8. COMPLETED
9. FAILED
10. CANCELED

Each stage records start time, end time, status, and error context.

## 6. Data model planning

## 6.1 Core entities

1. run
- id, created_at, created_by, preset, model, status.

2. run_config
- count, repeats, baseline_runs, max_steps, temperature, max_parallel.

3. run_stage
- run_id, stage_name, stage_status, started_at, ended_at, message.

4. run_event
- run_id, timestamp, severity, event_type, payload.

5. run_artifact
- run_id, artifact_type, path, checksum, created_at.

6. paper_update_record
- run_id, paper_path, backup_path, updated_at, outcome.

7. run_task
- run_id, task_id, task_type, persona_id, run_index, status, worker_slot,
  started_at, ended_at, error_message.

8. worker_snapshot
- run_id, timestamp, active_workers, queued_tasks, completed_tasks,
  failed_tasks, stage_name.

9. artifact_preview_cache
- run_id, artifact_id, preview_type, preview_payload, generated_at.

## 7. Performance and reliability requirements

1. Parallelism must remain bounded to 3-5.
2. Default max parallel must remain 4 unless explicitly changed.
3. Frontend should stay responsive during long-running jobs.
4. API should support idempotent retries for stage triggers.
5. Worker should support resume or retry at failed stage where possible.

## 8. Security and compliance

1. Never expose API keys to the frontend.
2. Keep Gemini key server-side only.
3. Sanitize and validate file path inputs for paper update operations.
4. Protect run and artifact endpoints with authentication in production.
5. Audit log all paper update actions.

## 9. Testing strategy

## 9.1 Product-level acceptance tests

1. Full run from setup to paper update succeeds with valid config.
2. Invalid max parallel input is clamped safely and logged.
3. Failed stage surfaces clear user-facing error and retry path.
4. Paper update always generates backup before in-place write.
5. Every artifact listed by backend is visible in frontend explorer with
	preview and download action.
6. Parallel lane view shows accurate task-to-worker assignment over time.

## 9.2 Frontend QA test matrix

1. Form validation and boundary values.
2. Live monitor under normal and failure conditions.
3. Chart rendering and metric correctness display.
4. Accessibility checks for keyboard and screen reader flow.
5. Responsive layout checks for laptop and tablet breakpoints.
6. Artifact explorer checks for JSON, CSV, image, and document output previews.
7. Live parallel monitor checks under high queue and mixed-failure conditions.

## 9.3 Observability

1. Structured logs with run and stage identifiers.
2. Metrics on run duration, failures, retry counts.
3. Alerting on repeated stage failures.

## 10. Delivery roadmap

## Phase 0: API shell and contracts

1. Define schemas and validation contracts.
2. Expose run CRUD endpoints with mock worker responses.
3. Build event stream skeleton.

## Phase 1: End-to-end baseline frontend

1. Setup wizard.
2. Run monitor with live events.
3. Results page with core metrics and chart rendering.
4. Outputs explorer covering all generated artifacts.
5. Basic paper update trigger.

## Phase 2: Reliability and polish

1. Retry and cancellation flows.
2. Run history and comparison.
3. Parallel lane and throughput visualizations.
4. Artifact explorer refinements and comparison mode.
5. Accessibility and motion refinement.

## Phase 3: Production readiness

1. Auth and authorization.
2. Durable queue and storage hardening.
3. Full observability and alerting.
4. Deployment automation.

## 11. Risks and mitigations

1. Long-running jobs may time out in request thread.
- Mitigation: queue and worker model with async progress events.

2. Users may over-configure and increase cost.
- Mitigation: defaults, presets, and guardrails with warnings.

3. Paper update mistakes can damage source doc.
- Mitigation: forced backup, preview summary, explicit confirmation.

4. UI can become noisy with too many metrics.
- Mitigation: progressive disclosure and role-based views.

## 12. Frontend design quality checklist

1. Every screen has one primary action.
2. Setup uses progressive disclosure, not giant forms.
3. Motion communicates state changes, not decoration only.
4. Empty, loading, and error states are all designed.
5. Important completion states are visibly confirmed.
6. All forms provide inline validation and clear recovery.
7. The run monitor supports confidence, not guesswork.
8. Outputs explorer reaches 100% artifact coverage per run.
9. Parallel views make worker activity understandable within 3 seconds.

## 13. Open decisions to finalize before implementation

1. Choose stack: Next.js app router or Vite React SPA.
2. Choose event transport: SSE or WebSockets.
3. Choose persistence: SQLite first or Postgres from day one.
4. Decide artifact retention policy.
5. Decide auth timeline for local-only vs shared usage.

## 14. Recommended v1 launch configuration

1. Persona count: 50.
2. Repeats: 1 for fast validation, 2+ for stronger reliability.
3. Baseline runs: 20 for quick cycles, 50 for stronger comparison.
4. Max parallel: default 4.
5. Hard bounds: 3-5, enforced server-side.

This gives stable throughput and safe model concurrency while preserving the
current backend constraints.

## 15. Backend output to frontend mapping matrix

This matrix defines the required visual treatment for every core backend
artifact.

| Backend artifact | Artifact type | Frontend surface | Visualization mode |
| --- | --- | --- | --- |
| `outputs/metrics_summary.json` | Metrics JSON | Results overview | KPI cards, significance badges, stat detail drawer |
| `outputs/results_figure.png` | Chart image | Results charts | Zoomable image canvas with annotation layer |
| `outputs/results.csv` | CSV table | Session table | Sortable grid, filters, column stats |
| `outputs/simulation_results.json` | Trace JSON | Trace explorer | Collapsible tree, step replay, action timeline |
| `outputs/baseline_results.csv` | CSV table | Baseline panel | Comparative grid + delta columns |
| `outputs/baseline_results.json` | Trace JSON | Baseline inspector | Distribution summary + raw payload viewer |
| Updated paper `.docx` | Document artifact | Paper update page | Status card + download link + update timestamp |
| Backup paper `.backup.docx` | Backup artifact | Paper update page | Backup status card + download link |

If new artifact types appear in backend outputs, the frontend must classify and
render them through the artifact registry instead of dropping unknown files.

## 16. Parallel monitoring UI blueprint

The frontend must expose parallel execution in three synchronized visual layers.

1. Summary strip
- Active workers, queue depth, throughput, failure rate, and max parallel.

2. Worker swimlanes
- One horizontal lane per worker slot.
- Running tasks as time bars.
- Completed tasks as compact markers.
- Failed tasks with inline error indicators.

3. Stage heatmap
- Matrix of stage vs time bucket.
- Cell intensity based on concurrent task count.

4. Interaction model
- Hover a task to open metadata popover.
- Click a task to open trace details and related artifacts.
- Pin a worker lane for focused debugging.

5. Performance target
- Timeline updates at a smooth but safe cadence, for example every 500-1000 ms.
- UI must remain interactive under at least 5 concurrent workers and 200+ tasks.
