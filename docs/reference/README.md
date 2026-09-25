# Ecosystem Simulator - Reference Documentation

Reverse-engineered reference for the existing browser artificial-life / plant-ecosystem simulator (p5.js + WebGL2, plain JS, no build). Written to be used as input for designing a new, from-scratch version.

**Source of truth = the code.** `Readme.md`, `codebase_guide.md`, `rules_architecture.md` and parts of `action_plan.md` in the repo root describe an earlier/aspirational design (dynamic AST rule engine) and are stale. Everything here was verified against `*.js` at branch `feature/evo-devo-bitflag-refactor` (HEAD `44bd5b1` plus uncommitted changes). Line numbers refer to that working tree and will drift.

| File | Contents |
|---|---|
| [00_OVERVIEW.md](00_OVERVIEW.md) | What it is, features, file map with line counts, tech stack, maturity |
| [01_ARCHITECTURE.md](01_ARCHITECTURE.md) | Load order, global state, main loop, two-tier physics/genome design, diagrams |
| [02_DATA_MODELS.md](02_DATA_MODELS.md) | Exact fields: Node, Genome (SoA arrays, constants), WorldGenome matrix + constants, environment grids, connectors, signals |
| [03_SIMULATION_ENGINE.md](03_SIMULATION_ENGINE.md) | Per-tick pipeline with real formulas and constants (file:line) |
| [04_GENETICS_EVOLUTION.md](04_GENETICS_EVOLUTION.md) | Pipeline rule engine, sensors/actions, mutation, reproduction, species tree, Seed Book |
| [05_RENDERING_UI.md](05_RENDERING_UI.md) | WebGL2 renderer, camera, interaction, panels, inspector, graphs, Seed Book UI |
| [06_PERFORMANCE.md](06_PERFORMANCE.md) | Optimizations present, real bottlenecks, scaling limits |
| [07_LESSONS_LEARNED.md](07_LESSONS_LEARNED.md) | Bugs, pitfalls, dead code, what worked / did not, keep-vs-change for a rewrite |
| [08_ASSESSMENT.md](08_ASSESSMENT.md) | Honest assessment and rewrite-vs-continue recommendation |
| [09_GPU_PORT_NOTES.md](09_GPU_PORT_NOTES.md) | Per-subsystem notes for a fully GPU-resident rewrite: what maps cleanly, what is hard, data layout, genome table, race hazards |

## Reading order for a rewrite
1. `00` and `01` for the concept, then `02` + `03` for the model you would re-implement.
2. `07` and `08` before deciding what to carry over.

## Method and confidence
- All claims were checked by reading the source; nothing was run in a browser. Runtime behavior statements (e.g. how seeds actually disperse) are inferred from code and flagged "inferred" where relevant.
- No performance measurements were taken. Performance numbers from `PROJECT_LOG.md` / `performance_optimizations.md` are quoted as claims, not verified.
