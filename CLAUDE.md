# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A browser-based artificial-life simulator (p5.js). There is no build step, no package manager, and no test suite — it is plain ES5/ES6 JavaScript loaded directly by `index.html` via `<script>` tags, plus a single CDN dependency (`p5.js` 1.9.0).

## Running / developing

- Open `index.html` directly in a browser, or serve the folder statically (e.g. `python -m http.server` / VS Code Live Server) — either works since there's no bundler.
- There is no `npm install`, build, lint, or test command in this repo. Verify changes by loading the page and watching the on-page error overlay (`#error-overlay` in `index.html`, wired to `window.onerror`) plus the browser console.
- **Cache-busting:** every `<script>` tag in `index.html` has a `?v=N` query string. When you edit a `.js` file referenced there, bump its `?v=` number (and the matching `style.css?v=` if you touch CSS), or the browser will keep serving the stale cached copy. Several `localStorage` keys (seed library, universal-constants overrides) are also versioned this way — check `seed_creator.js`/`world_genome.js` for the current key before assuming a shape change will take effect for users with old saved data.
- There is a `PROJECT_LOG.md` with a running Did/Why/Next changelog convention (one entry per change, most recent first). Follow that pattern when asked to log work; don't invent a different format.

## Documentation staleness warning

`Readme.md`, `codebase_guide.md`, `rules_architecture.md`, and parts of `action_plan.md` describe an **earlier or aspirational** design (a dynamic AST rule engine with named condition/action vocabularies like `signal[light_response]`, `GROW_MERISTEM(bias, direction, ratio)`, arbitrary rule lists, etc.). The engine was subsequently rewritten to the **Bitflag/SoA Generic Pipeline Pool** described below (see `genome.js` header comment: "Genome holds the flat Structure of Arrays (SoA) for the Bitflag rule engine. All strings and dynamic AST rules have been replaced by ultra-fast typed arrays."). When the docs and the code disagree, trust the code (`genome.js`, `simulation.js`). Treat the markdown files as historical/conceptual context, not a spec.

The repo is also mid-refactor on the current branch (`feature/evo-devo-bitflag-refactor` per git status) — `renderer.js` in particular has large uncommitted changes.

## Architecture

### The single entity: `Node`

There are no `Leaf`/`Root`/`Stem`/`Animal` classes. `node.js` defines one `Node` class; every plant segment is a `Node` carrying:
- Verlet physics state (`x, y, px, py`, `baseAngle`)
- Resource pools (`water`, `sugar`, capacities derived from size × trait-weighted matrix)
- A fixed-at-birth 8-value **trait matrix** (`this.traits`, sums to 1.0): index order is
  `[0 Photo, 1 Branch(structural stem), 2 Motile, 3 Defense, 4 Storage, 5 Root, 6 Seed(reproductive), 7 Sensing]`
- One parent `connector` (direction, length, thickness — thickens with flow/canalizes, decays and severs with disuse)
- Emitted/received 8-channel signal arrays (`emittedSignals`, `receivedSignals`)
- Radial "clock face" meristem slots (6 slots at 60° intervals; slot index 0/`parentSlotIndex` points back at the parent) tracked via `occupiedSlots`/`firedSlots` (single-use, never re-fires)

A node's specialization ("leaf", "root", "vascular column") is never labeled anywhere in code — it's purely an emergent read of which trait dominates `this.traits`.

### File dependency order (matches `<script>` order in `index.html`)

```
world_genome.js  → universal physics constants & the traitWeights Strategy Matrix (NOT evolvable)
environment.js   → soil/light/nutrient grids, day-night cycle, clouds
node.js          → the Node class
genome.js        → the Genome class (SoA Bitflag pipelines) + sensor/op/action constants
signals.js       → 8-channel signal emission & connector-network propagation
simulation.js    → updateSimulation(): the per-tick engine + Verlet physics solver
renderer.js      → p5.js/WebGL2 drawing (mid-refactor; see git status)
mutation.js      → genome mutation on reproduction
species_tree.js  → phylogeny/lineage registry & UI panel
ui.js            → sidebar, HUD, node inspector, live graphs
seed_creator.js  → Seed Book workspace UI (species library, rule builder, JSON editor)
app.js           → p5.js setup()/draw() entry point, camera, mouse interaction
```
`simulation.js` depends on `node.js`/`genome.js`/`environment.js`; nothing runs as ES modules, so load order in `index.html` **is** the dependency graph — new globals must be defined before their first use.

### Universal physics vs. evolvable genome

Two tiers, kept deliberately separate to prevent "metabolic cheating":
- **`WorldGenome.traitWeights`** (`world_genome.js`) — fixed, not mutable. An 8-column matrix (`sizeCap`, `waterCapacity`, `sugarCapacity`, `connectorLength`, `connectorThickness`, `structuralRigidity`, `meristemSlots`, `metabolicCost`) that every node dot-products against its own trait vector (`Node.getTraitWeightedValue()`) to derive its actual capacities/costs. A node cannot mutate its way to free energy or infinite rigidity.
- **`Genome`** (`genome.js`) — per-species, mutable/evolvable. Holds `globalTraitWeights`, `globalParams` (maxAge, conductivities, transpiration/canalization/decay rates), signal emission/decay/range arrays, `slotFiringOrder`, and the 16 pipelines.

### The rule engine: 16 fixed "pipelines" (Bitflag/SoA), not a dynamic rule list

`Genome` pre-allocates exactly 16 pipeline slots as parallel typed arrays (`epiTrait`, `epiThreshold`, `sensor1/operator1/threshold1`, `sensor2/operator2/threshold2`, `actionType`, `targetSlot`, `traitBias`). `activeFlags` is a 32-bit int used as a bitmask to turn individual pipelines on/off. There is no rule-list mutation/reordering/insertion — mutation (in `mutation.js`) tweaks values *within* this fixed layout.

Each pipeline is: `IF (epiTrait[i] >= epiThreshold[i]) AND sensor1 OP1 threshold1 AND sensor2 OP2 threshold2 THEN actionType(targetSlot, traitBias)`. `simulation.js:evaluateNodeGenetics()` (~line 486) is the interpreter: it builds a `readSensor(sensorType)` closure switching over the `SENSOR_*` constants and evaluates each active pipeline in order.

Constants (`genome.js`): `SENSOR_SIG_*` (received-signal channels), `SENSOR_SUGAR/WATER/AGE/SIZE/STRESS/IS_ATTACHED`, `SENSOR_ENV_LIGHT/WATER/NUTRIENT`, `SENSOR_ALWAYS`; `OP_LESS_THAN`/`OP_GREATER_THAN`; `ACT_GROW/DETACH/STORE/DIE/ADJUST_PROPERTY`.

**Known indexing gotcha:** `SENSOR_SIG_*` constants in `genome.js` (`PHOTO=0, BRANCH=1, DEFENSE=2, STORAGE=3, ROOT=4, SEED=5, SENSING=6, MOTILE=7`) do **not** use the same channel order as the trait matrix / `receivedSignals` array (`Photo=0, Branch=1, Motile=2, Defense=3, Storage=4, Root=5, Seed=6, Sensing=7`) — and `evaluateNodeGenetics()`'s `readSensor()` maps each `SENSOR_SIG_*` constant directly to `receivedSignals[N]` by the *sensor constant's* index, not the trait's real channel. E.g. `SENSOR_SIG_DEFENSE` (value 2) reads `receivedSignals[2]`, which is actually the **Motile** channel, not Defense. Be aware of this mismatch before trusting or "fixing" pipeline behavior that references defense/motile/sensing signals — confirm against `simulation.js`'s `readSensor()` switch, not against variable names alone.

### Per-tick sequence (`simulation.js: updateSimulation()`, ~line 584)

Steps are marked with `// === STEP N: ... ===` comments in source; current order:
1. Metabolism & resource collection (photosynthesis, respiration, root absorption)
2. Signal emission & propagation (`signals.js`)
3–4. Transpiration & water/sugar transport (`computeWaterFlow`/`computeSugarFlow`/`computeTranspiration`, connector canalization/decay)
5.5. Verlet physics resolution (`computePhysics()`, ~line 1337 — collision repulsion, distance springs with 150%-of-rest-length snap, angular springs toward genome-defined slot angles)
6. Physical growth (spend sugar/water to grow `size` toward cap)
7. Genome rule evaluation (the Bitflag SoA pipeline pass, gated by stress/crowding checks)
8. Meristem budding — actual child spawning happens in a **separate pass after** rule evaluation (so newborns don't tick/grow in the same frame they're spawned); slot selection respects `genome.slotFiringOrder`, `firedSlots` (permanent lock), and a spatial-occupancy check via `SpatialHashGrid`
9. Starvation/dehydration/stress death check
10. Decomposition & purging of dead nodes (resources return to soil grid)

### Performance-sensitive patterns already in place

- `SpatialHashGrid` (`simulation.js`) — O(1) neighbor/collision queries instead of O(N²); reused for mouse-picking in `app.js`/`renderer.js`.
- `signals.js: propagateAllSignals()` uses a pooled, pre-allocated `Float32Array` buffer (`_buffer`) to avoid per-tick GC churn — follow this pattern (pre-allocate + `.fill(0)` reset) rather than allocating new arrays/objects inside the tick loop.
- See `performance_optimizations.md` for the fuller rationale/roadmap if working on physics or rendering throughput.

### UI/engine coupling

`seed_creator.js` (Seed Book workspace) and `ui.js` (sidebar/inspector) read and write `Genome` instances directly and must stay in sync with the pipeline array layout and `SENSOR_*`/`ACT_*`/`OP_*` enums in `genome.js` — PROJECT_LOG.md documents several past bugs where the UI's enum values drifted out of sync with the engine's (e.g. "UI was saving `actionType=1` for GROW, but the engine treated `1` as DETACH"). When adding/renaming a sensor, operator, or action constant, grep `seed_creator.js` for its numeric usages, not just `genome.js`.
