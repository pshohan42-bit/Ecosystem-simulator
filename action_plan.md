# Cell Ecosystem Simulator — Development & Testing Action Plan (v3)

*Based on the V2 system report with 8-signal architecture, canalization, expanded genome rule vocabulary, Verlet physics integration, and per-node tick algorithm.*

---

## Current State of the Codebase (Comprehensive Audit)

| Component | Status | Implementation Details & File Reference |
|---|---|---|
| **Canvas & Viewport Engine** | ✅ Done | p5.js canvas with pan/zoom camera, world bounding box, multi-tick acceleration for fast-forwarding ([app.js](file:///d:/Workspace/Ecosystem%20simulator/app.js)) |
| **Environment & Weather Grid** | ✅ Done | 160×100 grid (24px tile size) tracking water and nutrient fields, 4-neighbor diffusion pass, daylight cycle, 10 drifting cloud shadows, field sampling & consumption APIs ([environment.js](file:///d:/Workspace/Ecosystem%20simulator/environment.js)) |
| **The Node Entity** | ✅ Done | Single-entity architecture. Verlet integration tracker (`x`, `y`, `px`, `py`), 8-channel trait matrix (sum = 1.0), dynamic capacities scaled by size and trait weights, metabolic respiration costs, water turgor, and starvation/dehydration stress ([node.js](file:///d:/Workspace/Ecosystem%20simulator/node.js)) |
| **Resource Transport & Flow** | ✅ Done | Hydraulic diffusion driven by water potential gradient ($\Psi_w$), sugar diffusion driven by sucrose concentration gradient ($\Psi_s$), transpiration pull creating upward suction, vascular canalization (flow thickens connectors, disuse decays them) ([simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js)) |
| **Verlet Physics & Structural Constraints** | ✅ Done | 3-pass iterative constraint solver: hard body collision repulsion, connector rest-length distance springs with 150% tension snapping, and angular restoration springs relative to parent rotation ([simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js)) |
| **Meristem Budding & Clock Geometry** | ✅ Done | Radial clock geometry (6 slots, 60° interval, parent slot 3/6 o'clock), gradual budding energy/resource expenditure, size-dependent build costs, and base angle cascading ([simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js)) |
| **Decomposition & Nutrient Cycling** | ✅ Done | Dead nodes fade and decompose over time: water returns to the soil grid, sugar converts to soil nutrient salts, decomposition particles emit, and child branches orphan ([simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js)) |
| **Visual Rendering System** | ✅ Done | Dominant trait coloring from 8 palette hues, turgor ring, sugar core dot, age factor, stress desaturation, wilting effect, transpiration/decomposition particles, dual-channel animated flow dots (cyan water / amber sugar), ghost creation preview, delete crosshairs ([renderer.js](file:///d:/Workspace/Ecosystem%20simulator/renderer.js)) |
| **Data-Driven Rule Compiler** | 🟡 Partial | JSON condition/action trees compiled into native JS arrow functions at birth. Supports `VAR`, `ENV`, and partial `SIGNAL` conditions; actions: `DIE`, `GROW_MERISTEM`, `ADJUST_PROPERTY` ([genome.js](file:///d:/Workspace/Ecosystem%20simulator/genome.js)) |
| **UI, Floating Inspector & Live Graphing** | ✅ Done | Header HUD (FPS, Tick, Nodes, Time), speed controller (0.5× to 10×, pause, step), draggable/pinnable inspector window, 7-series Canvas 2D live rolling graph recorder ([ui.js](file:///d:/Workspace/Ecosystem%20simulator/ui.js)) |
| **Seed Book & Species Library** | ✅ Done | 8 AI-written preset species, persistent `localStorage` custom species library, search/category filtering, card grid with mini-trait bars, Save Custom Seed modal dialog, JSON import/export, and spawner integration ([seed_creator.js](file:///d:/Workspace/Ecosystem%20simulator/seed_creator.js)) |
| **Universal Physics & Strategy Matrix** | ✅ Done | Anti-cheating universal physical scaling matrix (`traitWeights`) and physical constraints isolated in `WorldGenome` ([world_genome.js](file:///d:/Workspace/Ecosystem%20simulator/world_genome.js), [node.js](file:///d:/Workspace/Ecosystem%20simulator/node.js)) |
| **Final Gene JSON & Two-Way Sync** | ✅ Done | Bidirectional real-time JSON editor syncing workspace sliders/rules with raw genome JSON ([seed_creator.js](file:///d:/Workspace/Ecosystem%20simulator/seed_creator.js), [index.html](file:///d:/Workspace/Ecosystem%20simulator/index.html)) |
| **8-Signal Network Engine** | ✅ Done | 8-channel emission, connector propagation, exponential distance decay, rule compiler lookup, and glowing visualizer overlay ([signals.js](file:///d:/Workspace/Ecosystem%20simulator/signals.js)) |
| **Mutation & Evolutionary Lineages** | ❌ Pending | [mutation.js](file:///d:/Workspace/Ecosystem%20simulator/mutation.js) is currently a stub. Genetic variation at birth, detachment/seed dispersal, and lineage tracking need to be wired. |

---

## Phase 0 — Housekeeping & Architecture Setup
**Goal:** Clean foundation, modular structure, unified UI controls.

### Tasks
- [x] **0.1 — Unify styling:** Refactor `index.html` and `style.css` with dark theme, glassmorphism panels, and trait bars.
- [x] **0.2 — Module split:** Codebase structured into clean ES modules:
  - `app.js`, `environment.js`, `node.js`, `genome.js`, `signals.js`, `simulation.js`, `renderer.js`, `mutation.js`, `ui.js`, `seed_creator.js`, `world_genome.js`.
- [x] **0.3 — Simulation controls:** Pause/play/step buttons, multi-speed multipliers (0.5x to 10x), tick counter.
- [x] **0.4 — Performance HUD:** Real-time display for FPS, total nodes, tick count, daylight level, and time of day.
- [x] **0.5 — Interactive Tools:** Select & drag physics tool, Create node tool with preview ghost, Delete node tool.

### ✅ Test Checkpoint Passed
> Environment renders at 60 FPS. Controls (pause/play/step/speed) respond smoothly. Interactive drag/create/delete tools work directly on the canvas without errors.

---

## Phase 1 — The Node Entity (The Only Entity)
**Goal:** A single node exists in the world — physical, physiological, metabolic.

### Tasks
- [x] **1.1 — Define the `Node` class:**
  ```javascript
  // Identity: id, x, y, px, py, age, alive
  // Physical State: size, turgor, stress, baseAngle
  // Resources: water, sugar (capacities scaled dynamically: genome.traitWeights * size)
  // Traits Matrix: traits[8] (fixed at birth, sum = 1.0)
  // Connector: directionAngle, length, thickness, waterChannel, sugarChannel
  // Signals: emittedSignals[8], receivedSignals[8]
  // Structure: parentNode, childNodes[], occupiedSlots, isAttached, isAnchored, isDetached
  // Genome: species constants, trait weights, compiled rules
  ```
- [x] **1.2 — Connector as part of Node:** Root connector carries direction vector, thickness, rest length, and flow metrics.
- [x] **1.3 — Visual Node Rendering:**
  - Circle sized by `node.size`.
  - Color by dominant allocation axis using 8 distinct palette hues.
  - Turgor ring (water fullness), Sugar core dot, Age factor, Stress desaturation, and Wilting effect.
- [x] **1.4 — Per-tick Metabolism:**
  - Respiration costs based on metabolic mass (size) and specific trait energy weights.
  - Photosynthesis (trait 0 under light).
  - Root water absorption (trait 5 from soil grid).
  - Size growth spending sugar and water toward `sizeCap`.
  - Starvation/dehydration/stress death checks.

### ✅ Test Checkpoint Passed
> Single node spawns, photosynthesizes under light, absorbs water from soil, grows, burns respiration costs, and dies if starved of light/water.

---

## Phase 2 — Resource Transport, Physics & Decomposition
**Goal:** Resources flow through connectors, branches flex with physics, dead nodes decompose.

### Tasks
- [x] **2.1 — Hydraulic water flow through connectors:** Driven by water potential gradient ($\Psi_w$), proportional to connector thickness × hydraulic conductivity.
- [x] **2.2 — Sugar flow through connectors:** Source-to-sink concentration gradient ($\Psi_s$), bidirectional.
- [x] **2.3 — Transpiration pull:** Light- and photo-driven evaporation creates negative water potential, pulling water upward through the root network.
- [x] **2.4 — Vascular canalization:** Connectors thicken with resource traffic and thin out with disuse; snap if thickness reaches 0.
- [x] **2.5 — Verlet physics & spring constraints solver:**
  - Hard body repulsion (collision avoidance).
  - Distance springs maintaining connector rest length; tension snapping if stretched > 150%.
  - Angular restoration springs pulling branches toward genome-defined slot angles.
- [x] **2.6 — Death and decomposition:** Stored water returned to soil grid, sugar converted to soil nutrient salts, fading particles, structural decay, orphaning children.
- [x] **2.7 — Dual-channel animated flow particles:** Cyan dots for water, amber dots for sugar flowing side-by-side with speed and density proportional to transfer rates.

### ✅ Test Checkpoint Passed
> 3-layer test chain (roots in soil, vascular stems, leaves in light) successfully transfers water upward and sugar downward. Connectors canalize based on flow volume. Physics resolves bending and branch snapping under tension.

---

## Phase 3 — Genome Structure & Compiled Rule Engine
**Goal:** Nodes carry full genomes and execute fast, compiled IF/THEN rules.

### Tasks
- [x] **3.1 — Define Genome data structure:** Strategy trait weight matrices (`sizeCap`, `waterCapacity`, `sugarCapacity`, `connectorLength`, `connectorThickness`, `structuralRigidity`, `meristemSlots`, `metabolicCost`), conductivities, canalization rates, slot firing orders.
- [x] **3.2 — Data-driven Rule Compiler:** Compiles raw JSON condition/action trees into native JavaScript arrow functions at birth for high-speed evaluation.
- [x] **3.3 — Implement core conditions:**
  - `VAR` conditions: `sugar`, `sugarRatio`, `water`, `waterRatio`, `turgor`, `stress`, `size`, `sizeRatio`, `age`, `traitPhoto`...`traitSensing`.
  - `ENV` conditions: `light`.
  - Logical operators: `GT`, `LT`, `EQ`, nested `AND`, `OR`.
- [x] **3.4 — Implement core actions:** `DIE`, `GROW_MERISTEM` (with trait bias and target slot), `ADJUST_PROPERTY`.
- [x] **3.5 — Seed Creator Workspace:** Visual rule builder and direct JSON editor with real-time validation and preset configurations.
- [ ] **3.6 — Complete action & condition vocabulary (spec §9):**
  - **Additional conditions:** `sugar_delta`, `water_delta`, `env.water`, `env.nutrients`, `signal[axis_A] > signal[axis_B]`, `slots_remaining > 0`.
  - **Additional actions:**
    - Resource: `STORE(resource, amount)`, `RELEASE(resource, amount)`, `SEND_TO_PARENT(resource, amount)`, `SEND_TO_CHILDREN(resource, amount)`.
    - Structural: `ANCHOR`, `UNANCHOR`, `DETACH`.
    - State: `SUPPRESS_GROWTH`, `ACTIVATE_SLOT(index)`.
    - Reproductive: `MUTATE`.

### ✅ Test Checkpoint
> Rules fire sequentially; nodes execute `GROW_MERISTEM` or `DIE` when thresholds are reached. Custom genomes created in the Seed Creator Workspace execute properly in the live simulation.

---

## Phase 4 — The 8-Signal System
**Goal:** Nodes emit, receive, and transport 8 distinct biochemical/electrical signals.

### Tasks
- [x] **4.1 — Signal Emission (`signals.js` / tick step):**
  ```javascript
  emittedSignals[axis] = traits[axis] * genome.signalEmissionRate[axis];
  ```
- [x] **4.2 — Signal Reception & Network Propagation:**
  - Propagate signals across the connector network to immediate parent and child neighbors.
  - Apply exponential distance and decay attenuation parameterized by `signalDecayRate[axis]` and `signalRange[axis]`.
  ```javascript
  receivedSignals[axis] = Σ (neighbor.emittedSignals[axis] * decay(dist, signalDecayRate[axis]))
  ```
- [x] **4.3 — Rule Engine Integration:**
  - Wire `node.receivedSignals[axis]` into rule condition evaluators (`SIGNAL` type, indexed and named channel lookup).
- [x] **4.4 — Signal Visualization Overlays:**
  - Toggle-able visual halos/glows showing signal gradient intensities across the organism.
  - Dropdown selector to choose active signal channel to view (e.g. `fluid_absorption` gradient vs `light_response` gradient).

### ✅ Test Checkpoint Passed
> Create a test chain. High `fluid_absorption` at the base broadcasts a strong blue signal upward; high `light_response` at the top broadcasts a green signal downward. Middle nodes register both signals simultaneously in the inspector and visual overlay.

---

## Phase 5 — Growth & Meristems (Multi-Node Organisms)
**Goal:** Branching morphology emerges from meristem slot rules and developmental physics.

### Tasks
- [x] **5.1 — Radial meristem slot clock geometry:** Evolvable slot count, interval angles, parent slot mapping, occupied slot tracking, base angle cascading.
- [x] **5.2 — Gradual meristem budding physics:** Energy/resource accumulation over multiple ticks, size-dependent build costs, trait-based likelihoods.
- [x] **5.3 — Multi-node branching emergence:** Stems spawn photosynthetic leaves above and water-absorbing roots below.
- [ ] **5.4 — Implement remaining meristem actions:**
  - `ACTIVATE_SLOT(index)`: Force-fire a specific radial slot regardless of standard priority order.
  - `SUPPRESS_GROWTH`: Suppress all slot activations for this tick (apical dominance).
  - `DETACH`: Sever connector to parent → node becomes root of a new independent organism.
- [ ] **5.5 — Sibling slot lateral suppression:** Prevent congested simultaneous budding on adjacent slots of the same node.

### ✅ Test Checkpoint
> Seedling grows mature branches according to slot priority. Sibling branches respect spacing and angular rigidity. Detached subtrees continue living independently if self-sufficient.

---

## Phase 6 — Signal-Driven Specialization & Positional Patterning
**Goal:** Positional information from signal gradients autonomously patterns plant anatomy.

### Tasks
- [ ] **6.1 — Wire full 12-step tick sequence:**
  1. Sample environment ➔ 2. Receive signals ➔ 3. Respiration & photosynthesis ➔ 4. Resource transport (water/sugar) ➔ 5. Emit signals ➔ 6. Connector canalization/decay ➔ 7. Physics solver ➔ 8. Growth ➔ 9. Evaluate genome rules ➔ 10. Meristem budding ➔ 11. Death check ➔ 12. Aging & decomposition.
- [ ] **6.2 — Signal-driven Seedling Genomes:**
  - Nodes with high received `fluid_absorption` signal differentiate into root tissue or vascular channels.
  - Nodes with high received `light_response` signal differentiate into broad photosynthetic leaves.
  - Shaded nodes under high canopy light signals trigger stem elongation.
- [ ] **6.3 — Canalization vascular reinforcement validation:**
  - Verify that active source-to-sink pathways form thick transport columns naturally without blueprint specification.

### ✅ Test Checkpoint
> A single unspecialized seed grows into a fully differentiated plant with deep roots, thick vascular trunks, and expansive leaf canopies purely mediated by 8-signal gradients.

---

## Phase 7 — Mutation, Reproduction & Evolution
**Goal:** Lineages evolve over generations under natural selection.

### Tasks
- [ ] **7.1 — Implement Genome Mutation Engine (`mutation.js`):**
  - **Gene Duplication & Divergence:** Shift from random rule synthesis to duplicating existing, working rules (gene cassettes) and slightly shifting their target slot or trait bias.
  - **Trait Vector Drift:** Mutate continuous 8-trait allocation budget for smooth morphological transitions.
  - **Canalization:** Clamp threshold mutations to safe ranges to prevent AST logic deadlocks.
- [ ] **7.2 — Detachment & Germination (Seed Dispersal):**
  - Specialized seed/storage nodes detach via connector decay or `DETACH` rules.
  - Detached seeds drift via physics/wind and germinate (`ANCHOR`) upon landing in moist soil.
- [ ] **7.3 — Organism Registry & Lineage Tracker:**
  - Track connected component clusters as distinct organisms with generation count, lineage IDs, and lifetime fitness.
  - Display lineage phylogenetic history and dominant traits in sidebar.
- [ ] **7.4 — Ecosystem Auto-Reseeding:**
  - Automatic emergence of new random seed lineages if total population drops below survival threshold.

### ✅ Test Checkpoint
> Accelerated simulation running for 50+ generations shows morphological divergence: drought-tolerant deep-root lineages vs fast-growing broadleaf canopy lineages competing for ground space and light.

---

## Phase 8 — Performance, Polish & Ecosystem Validation
**Goal:** High-performance rendering, save/load state, verified emergent ecological behaviors.

### Tasks
- [ ] **8.1 — Performance Optimization:**
  - Spatial partitioning (Quadtree / Grid) for fast neighbor queries and collisions.
  - Viewport frustum culling (skip off-screen rendering).
  - Target: 60 FPS with 500+ active nodes.
- [ ] **8.2 — Visual Polish & Aesthetics:**
  - Smooth blended allocation coloring across all 8 traits.
  - Minimap showing global world overview.
  - Photosynthesis light motes and ambient wind visual cues.
- [ ] **8.3 — Simulation State Persistence:**
  - JSON state export and import (save/load complete ecosystem worlds and custom species).
- [ ] **8.4 — Emergence Validation Checklist:**
  - [ ] Root networks (fluid absorption zones).
  - [ ] Canopy stratification (light competition).
  - [ ] Self-organizing vascular trunks (canalization).
  - [ ] Seed dispersal and detachment.
  - [ ] Competitive displacement and r/K evolutionary strategies.

---

## Priority Worksteps Roadmap

```mermaid
graph TD
    S1["Step 1: 8-Signal Engine\n(signals.js + tick integration)"] --> S2["Step 2: Signal Visual Overlay\n(renderer.js signal halos)"]
    S2 --> S3["Step 3: Complete Rule Vocabulary\n(STORE, DETACH, ANCHOR, MUTATE, etc.)"]
    S3 --> S4["Step 4: Positional Specialization\n(Signal-driven seed rules)"]
    S4 --> S5["Step 5: Mutation & Evolution\n(mutation.js + lineage tracking)"]
    S5 --> S6["Step 6: Optimization & Polish\n(Quadtree + Save/Load)"]
```
