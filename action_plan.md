# Cell Ecosystem Simulator — Development & Testing Action Plan (v2)

*Based on the V2 system report with 8-signal architecture, canalization, expanded genome rule vocabulary, and per-node tick algorithm.*

---

## Current State of the Codebase

| Component | Status | File |
|---|---|---|
| p5.js canvas with pan/zoom camera | ✅ Done | [app.js](file:///d:/Workspace/Ecosystem%20simulator/app.js) |
| Water & nutrient 2D fields (160×100 grid) | ✅ Done | [app.js](file:///d:/Workspace/Ecosystem%20simulator/app.js) |
| Day/night cycle with daylight level | ✅ Done | [app.js](file:///d:/Workspace/Ecosystem%20simulator/app.js) |
| Cloud shadows (10 clouds, elliptical) | ✅ Done | [app.js](file:///d:/Workspace/Ecosystem%20simulator/app.js) |
| Sidebar with environment parameter sliders | ✅ Done | [index.html](file:///d:/Workspace/Ecosystem%20simulator/index.html) |
| Field API (`consumeWater`, `getLightAt`, etc.) | ✅ Done | [app.js](file:///d:/Workspace/Ecosystem%20simulator/app.js) |
| Design system / CSS variables (inspector, trait bars) | ✅ Styled, not wired | [style.css](file:///d:/Workspace/Ecosystem%20simulator/style.css) |

> [!NOTE]
> `style.css` defines a rich design system (inspector panel, trait bars, buttons) that is **not yet connected** to `index.html`. The HTML uses inline styles for a simpler sidebar. Unifying these is Phase 0 work.

---

## Phase 0 — Housekeeping & Architecture Setup
**Goal:** Clean foundation before simulation logic.

### Tasks
- [ ] **0.1 — Unify styling:** Refactor `index.html` to use `style.css` classes. Wire inspector panel, buttons, and trait bar components already defined in the CSS.
- [ ] **0.2 — Module split:** Break `app.js` into focused modules:

  | File | Responsibility |
  |---|---|
  | `app.js` | p5.js `setup()`/`draw()` entrypoint, glue |
  | `environment.js` | Fields, clouds, light, field API |
  | `node.js` | Node class, connector (part of node) |
  | `genome.js` | Genome data structure, rule parser, evaluator |
  | `signals.js` | 8-signal emission, reception, decay, canalization |
  | `simulation.js` | Tick loop, entity management, organism registry |
  | `renderer.js` | Drawing nodes, connectors, signal overlays |
  | `mutation.js` | Genome mutation operators |
  | `ui.js` | Sidebar wiring, inspector, controls |

- [ ] **0.3 — Simulation controls:** Add pause/play/step buttons and a tick counter.
- [ ] **0.4 — Performance HUD:** Display FPS, node count, tick number.

### ✅ Test Checkpoint
> Open in browser. Environment renders identically. Pause/play works. FPS counter visible. No console errors. Each `.js` file loads without import failures.

---

## Phase 1 — The Node Entity (The Only Entity)
**Goal:** A single node exists in the world — visible, physical, alive.

### Tasks
- [x] **1.1 — Define the `Node` class** per spec §1 and §11 tick algorithm:

  ```
  // Identity
  id, x, y, age, alive

  // Physical State
  size, turgor, stress

  // Resources
  sugar, water
  // Note: capacities are computed dynamically: genome.baseCapacity * size

  // Fixed Allocation (The 8-axis trait matrix, sum = 1.0)
  traits[8]               // Determined at birth, fixed for life

  // Connector (PART OF NODE — not separate entity, per spec §2)
  connector: {
    directionAngle,       // fixed at birth, relative to parent's axis
    length,
    waterChannel: { flowRate },
    sugarChannel: { flowRate }
  }

  // Signals
  emittedSignals[8]       // proportional to trait × emission_rate
  receivedSignals[8]      // accumulated from neighbors each tick

  // Structure
  parentNode, childNodes[]
  isAttached, isAnchored

  // Genome (holds fixed constants: sizeCap, sizeMaturityThreshold, thicknessCap, lengthCap, etc)
  genome
  ```

- [x] **1.2 — Connector as part of Node:** The connector is a property block inside Node, not a separate class. Root node has a zero-length or detached connector but still carries a direction vector (seed of all geometry, per spec §2).

- [x] **1.3 — Node rendering:** Draw filled circle, sized by `node.size`. Color by **dominant allocation axis** using 8 distinct hues:

  | Axis | Visual Representation |
  |---|---|
  | `light_response` | 🟩 Green |
  | `transport_capacity` | 🟫 Light Brown |
  | `mobility` | 🟨 Yellow |
  | `defense` | 🟥 Red |
  | `storage` | 🦴 Creme / Off-White |
  | `fluid_absorption` | 🟦 Deep Blue |
  | `structural_investment` | ⬛ Dark Grey |
  | `signal_sensitivity` | 🟪 Purple |
  
  **Modifiers:**
  - **Size**: Node radius equals `node.size`.
  - **Age/Maturity**: Lightness of the base color (Young = Lighter, Old = Darker).
  - **Water (Turgor)**: Semi-transparent blue inner ring.
  - **Sugar (Reserves)**: Bright white inner dot (size based on sugar/sugarCapacity).

- [x] **1.4 — Connector rendering:** Line from parent position to child position. Thickness proportional to `connector.thickness`. Color by mode.

- [x] **1.5 — Spawn a single seed node** at center of world. Root node has a zero-length connector. Initialize with a hand-crafted seed genome (Phase 3 will formalize this).

- [x] **1.6 — Basic per-tick physics (steps 1, 3, 4, 7, 11, 12 from spec §11):**
  - Step 1: Sample environment fields at node position
  - Step 3: Compute photosynthesis, **Trait-Based Metabolic Respiration** (costs both water and sugar based on the node's specific trait matrix).
  - Step 4: Update sugar and water pools
  - Step 7: Grow size toward `sizeCap` (costs sugar + water)
  - Step 11: Check death conditions (`sugar ≤ 0` OR `water ≤ 0` OR `stress > threshold` OR `age > max_age`)
  - Step 12: Increment age

### ✅ Test Checkpoint
> A single colored dot near the bottom-center. It grows each tick. Water field around it depletes visibly. Sugar/water values change in the inspector. Node eventually dies if starved of light (night time only). Connector direction vector renders as a small arrow stub.

---

## Phase 2 — Resource Transport & Death
**Goal:** Resources flow through connectors. Nodes can die and decompose.

### Tasks
- [ ] **2.1 — Water flow through connectors** (spec §3): driven by water potential gradient, proportional to connector thickness × hydraulic conductivity. Water flows preferentially downward (gravity + transpiration creates upward pull — no separate pump needed).

- [ ] **2.2 — Sugar flow through connectors** (spec §3): source-to-sink concentration gradient, bidirectional. High-sugar nodes push sugar toward low-sugar neighbors.

- [ ] **2.3 — Resource actions from spec §9:**
  - `STORE(resource, amount)` — hold in reserve, don't spend on growth
  - `RELEASE(resource, amount)` — release stored resources back to active pool
  - `SEND_TO_PARENT(resource, amount)` — push resources upward
  - `SEND_TO_CHILDREN(resource, amount)` — push resources downward

- [ ] **2.4 — Death and dead tissue** (spec §12):
  - Node dies → `alive = false`
  - Dead node stays in place, rendered grey/faded
  - Resources release to environment over time (decomposition)
  - Neighboring living nodes can absorb dead node's stored resources
  - Dead node retains partial structural rigidity

- [ ] **2.5 — Visual resource feedback:** Nodes with low sugar/water desaturate and shrink. Dead nodes turn grey and slowly fade.

### ✅ Test Checkpoint
> Manually create a 3-node chain (parent → child → grandchild). Bottom node absorbs water, top node photosynthesizes. Sugar flows down, water flows up. Cut the connector (detach middle node) → top node starves of water → dies → decomposes → nutrients appear in field.

---

## Phase 3 — Genome Structure & Rule Engine
**Goal:** Nodes carry full genomes and execute the IF/THEN rule system.

### Tasks
- [ ] **3.1 — Define the `Genome` data structure** (spec §8):

  ```
  RESOURCE PARAMETERS:
    waterStorageCap, sugarStorageCap
    sizeCap, sizeMaturityThreshold

  ALLOCATION PARAMETERS:
    totalAllocationBudget
    allocationDecayRate
    startingChildAllocation[8]    ← genome-specified bias for children at spawn

  SIGNAL PARAMETERS (per axis × 8):
    signalEmissionRate[8]
    signalDecayRate[8]
    signalRange[8]

  CONNECTOR PARAMETERS:
    connectorThicknessCap
    connectorLengthCap
    connectorStiffness

  GROWTH PARAMETERS:
    divisionThreshold: { sugar, size }
    parentChildSplitRatio
    meristemSlotDefs: [{ offsetAngle, priority }]

  GENOME META:
    mutationRate
    instructionRules[]    ← the IF/THEN list
  ```

- [ ] **3.2 — Implement the condition vocabulary** (spec §9 conditions):

  **Own state conditions:**
  - `own.sugar > t`, `own.sugar < t`
  - `own.sugar_delta > 0`, `own.sugar_delta < 0` (sugar increasing/decreasing)
  - `own.water > t`, `own.water < t`
  - `own.size > t`, `own.size < t`
  - `own.stress > t`
  - `own.age > t`
  - `own.allocation[axis] > t`
  - `own.slots_remaining > 0`
  - `own.connector_thickness > t`
  - `own.detached == true/false`

  **Signal conditions (8-signal vector):**
  - `signal[axis] > t`, `signal[axis] < t`
  - `signal[axis_A] > signal[axis_B]` (relative comparison)

  **Environment conditions:**
  - `env.light > t`, `env.water > t`, `env.nutrients > t`
  - `env.light_delta > 0`, `env.water_delta > 0` (changing environment)

  **Compound conditions:** All conditions are AND-combined within a single rule.

- [ ] **3.3 — Implement the action vocabulary** (spec §9 actions):

  | Category | Actions |
  |---|---|
  | **Growth** | `GROW_MERISTEM(bias[8], direction, split_ratio)`, `THICKEN_CONNECTOR` |
  | **Allocation** | `SHIFT_ALLOCATION(axis, ±delta)`, `SET_ALLOCATION_TARGET(axis, value)` |
  | **Resource** | `STORE(resource, amount)`, `RELEASE(resource, amount)`, `SEND_TO_PARENT(resource, amount)`, `SEND_TO_CHILDREN(resource, amount)` |
  | **Structural** | `ANCHOR`, `UNANCHOR`, `DETACH` |
  | **State** | `SUPPRESS_GROWTH`, `ACTIVATE_SLOT(index)`, `SET_DECAY_RATE(rate)` |
  | **Terminal** | `DIE` |

- [ ] **3.4 — Implement the rule evaluator** (spec §9 rule ordering):
  - Rules are a flat ordered list.
  - **All matching rules execute** — evaluate conditions sequentially and execute all rules where conditions are met.
  - Rule order determines execution priority: actions executed later in the rule list can override or modify previous ones if conflicting. This allows complex multi-action behaviors in a single tick (e.g. MUTATE + GROW_MERISTEM).

- [ ] **3.5 — Implement allocation decay** (spec §7, tick step 8):
  ```
  target = evaluate genome rules → extract allocation target
  allocation += (target - allocation) × decayRate
  renormalize: sum(allocation) = totalAllocationBudget
  ```

- [ ] **3.6 — Create the default seed genome** using the example rule sets from spec §9:
  - Start with the "Seedling genome" example (6 rules)
  - Hand-tune thresholds so a single seed can survive and grow

- [ ] **3.7 — Genome inspector UI:** Show the active rule list in the sidebar. Highlight which rule fired this tick. Show allocation vector as 8 trait bars (CSS already supports this in `style.css`).

### ✅ Test Checkpoint
> Seed node spawns with baseline allocation. Each tick, the genome inspector shows which rule is evaluating. `SHIFT_ALLOCATION` causes visible color drift. `sugar_delta` conditions respond correctly (node knows if it's gaining or losing sugar). Allocation decay is smooth. `ANCHOR` makes node resist physics movement.

---

## Phase 4 — The 8-Signal System
**Goal:** Nodes emit, receive, and transport signals.

### Tasks
- [ ] **4.1 — Signal emission** (tick step 5):
  ```
  emittedSignals[axis] = allocation[axis] × genome.signalEmissionRate[axis]
  ```

- [ ] **4.2 — Signal reception** (tick step 2):
  ```
  receivedSignals[axis] = Σ over neighbors (
    neighbor.emittedSignals[axis] × decay(distance, genome.signalDecayRate[axis])
  )
  ```
  Signals propagate through the **connector network** (not spatially through the environment).

- [ ] **4.3 — Signal decay function:** Exponential decay with distance, parameterized by `signalDecayRate[axis]` and capped by `signalRange[axis]`. Slow decay = plant-hormone-like (long range). Fast decay = nerve-like (local, rapid).

- [ ] **4.4 — Wire signals into the rule evaluator:** All `signal[axis]` conditions now read from `receivedSignals[axis]`. Signal ratios (`signal[A] > signal[B]`) work.

- [ ] **4.5 — Signal visualization overlay:** Toggle-able overlay rendering signal gradients as colored halos around nodes. Dropdown to select which signal axis to visualize. Intensity = signal strength.

### ✅ Test Checkpoint
> Create a 5-node chain manually. Set bottom node to high `fluid_absorption` allocation, top to high `light_response`. Toggle signal visualization: `fluid_absorption` signal is strong near bottom, fades toward top. `light_response` signal strong near top, fades toward bottom. Middle nodes receive both signals.

---

## Phase 5 — Growth & Meristems (Multi-Node Organisms)
**Goal:** Nodes divide. Branching organisms emerge from `GROW_MERISTEM` actions.

### Tasks
- [ ] **5.1 — Meristem slot system** (spec §10):
  - Each node's genome defines slots: `{ offsetAngle, priority, fired: bool }`
  - Slots are binary: fired or dormant. No graded activation.
  - Slots fire in genome-defined priority order.
  - Each slot fires **at most once**.

- [ ] **5.2 — Implement `GROW_MERISTEM` action fully** (spec §9):
  Preconditions:
  1. Parent `size >= sizeMaturityThreshold`
  2. Next-priority slot is unfired
  3. Parent has enough sugar + water to pay spawn cost
  4. `SUPPRESS_GROWTH` was not called this tick

  On success:
  - Spawn child node at slot's offset position (relative to parent connector axis)
  - Child gets `startingChildAllocation[8]` from genome (NOT parent's current state)
  - Create connector: direction = slot's `offsetAngle` relative to parent's connector axis
  - Split resources: `parentChildSplitRatio` from genome (overridable per-GROW_MERISTEM action)
  - Child inherits parent genome with mutation chance
  - All child meristem slots start dormant

- [ ] **5.3 — Implement `ACTIVATE_SLOT(index)`:** Force-fire a specific slot regardless of normal priority order.

- [ ] **5.4 — Implement `SUPPRESS_GROWTH`:** Block all meristem slot firing for this tick.

- [ ] **5.5 — Organism traversal:** Walk the parent-child tree to compute organism-level stats (total nodes, total sugar, total mass, generation count).

- [ ] **5.6 — Structural stress:** Nodes supporting descendants accumulate stress proportional to total descendant mass × gravity. High stress → connector breakage risk. `THICKEN_CONNECTOR` action mitigates this.

- [ ] **5.7 — Cascade behavior on death:** When a node dies, children lose parent resource flow. Children survive only if they can self-sustain (sufficient `fluid_absorption` and `light_response`). Otherwise cascade death propagates.

- [ ] **5.8 — `DETACH` action:** Sever connector to parent → node becomes root of a new independent organism. Same genome rules continue to apply.

### ✅ Test Checkpoint
> Seed node grows → reaches maturity → `GROW_MERISTEM` fires → child spawns at offset angle. Child grows → divides again → branching tree of 5-10+ nodes forms. Shape varies by meristem slot angles in genome. Root-biased children grow downward. Light-biased children grow upward. Cutting water field → cascade death from tips inward. Detached sub-tree becomes independent.

---

## Phase 6 — Signal-Driven Specialization & Patterning
**Goal:** Signals drive positional specialization. Body patterns emerge.

### Tasks
- [ ] **6.1 — Wire the full tick algorithm** (spec §11) in correct order:
  ```
  1.  Sample environment
  2.  Receive 8 signals
  3.  Compute derived rates
  4.  Update resources
  5.  Emit 8 signals
  6.  Grow/decay connector (canalization + natural decay from low resource flow)
  7.  Grow size
  8.  Update allocation (decay toward target)
  9.  Execute genome rules (sequential execution, all matches)
  10. Check meristem slots (apply mutation if MUTATE was called, otherwise clone)
  11. Check death
  12. Age
  ```

- [ ] **6.2 — Tune the seed genome** using all four example rule sets from spec §9:
  - Seedling genome (generalist, resource-building)
  - Leaf-zone rules (light-specialized)
  - Root-zone rules (water-specialized)
  - Stress-response rules (structural reinforcement)

  These should coexist as different rule priorities within a single genome so that **position determines which rule fires** — nodes near light fire leaf rules, nodes near water fire root rules.

- [ ] **6.3 — Implement compound conditions** from spec §9:
  - `signal[light_response] > t1 AND env.light < t2` → shaded by canopy
  - `own.sugar_delta < 0 AND signal[light_response] < t` → losing energy, low light
  - `signal[transport] > t1 AND own.allocation[transport] < t2` → in vascular zone, not yet specialized

- [ ] **6.4 — Verify positional information** (spec §6): Signal gradients establish a body coordinate system. Root-end nodes read high `fluid_absorption` signal → shift to root allocation. Shoot-end nodes read high `light_response` signal → shift to leaf allocation. Middle nodes read high `transport_capacity` signal → shift to vascular allocation.

- [ ] **6.5 — Verify canalization feedback loop:** Connectors in heavily-trafficked resource paths (water/sugar) thicken → carry more resources → self-organized vascular strands emerge without a blueprint.

### ✅ Test Checkpoint
> Grow a ~20-node organism from seed. Toggle signal visualization: gradient flows visible from root to canopy. Root nodes are blue (high `fluid_absorption`). Canopy nodes are yellow (high `light_response`). Trunk nodes are brown/green (high `structural_investment` / `transport_capacity`). Vascular connectors are visibly thicker than peripheral ones. This structure was NOT hard-coded — it emerged from signal-driven rule evaluation.

---

## Phase 7 — Mutation & Evolution
**Goal:** Organisms reproduce with variation. Natural selection acts on lineages.

### Tasks
- [ ] **7.1 — Implement deliberate mutation on child-birth** (spec §14):
  - If a rule executes `MUTATE` in the same tick as `GROW_MERISTEM`, the child node inherits a mutated genome.
  - Otherwise, the child inherits an exact copy of the parent genome (zero somatic mutation).
  - Mutate genome parameters, rules, and conditions according to `genome.mutation_rate`.

- [ ] **7.2 — Emergent detachment and germination** (spec §14.2):
  - Detachment happens naturally via **connector decay** (thickness thins to 0 due to low resource flow from a seed-biased node) or through explicit `DETACH` action rules.
  - Detached nodes drift and burn resource endowments.
  - Detached nodes germinate by executing `ANCHOR` when environmental triggers are met, starting a new genetic lineage.

- [ ] **7.3 — Organism registry:** Track distinct organisms (connected components). Store: organism ID, root node, total mass, node count, age, generation number, lineage ID.

- [ ] **7.4 — Organism death:** When all nodes in an organism are dead → remove from registry.

- [ ] **7.5 — Auto-seeding:** If population drops below threshold, spawn new random-genome seeds at random surface positions. Prevents ecosystem collapse.

- [ ] **7.6 — Lineage tracker:** Assign lineage IDs. Track generation count, best fitness (total sugar produced over lifetime). Display simple lineage history in sidebar.

- [ ] **7.7 — Mutation rate tuning:** Calibrate so evolution is visible over ~50-100 generations without being chaotic. Too high → no stable organisms. Too low → no variation.

### ✅ Test Checkpoint
> Run 10+ minutes (accelerated). Multiple organisms grow, compete for light/water, die, reproduce. New generations show visible morphological variation (branching angles, root depth, canopy spread). Population counter fluctuates. Lineage tracker shows generation history. Some lineages go extinct, others dominate.

---

## Phase 8 — Polish, Performance & Emergent Validation
**Goal:** Smooth experience, beautiful visuals, verified emergent phenomena.

### Tasks

- [ ] **8.1 — Performance optimization:**
  - Spatial partitioning (quad-tree) for neighbor signal lookup
  - Frustum culling: only tick/render nodes visible on screen
  - Batch rendering for connectors and nodes
  - **Target:** 60 FPS with 500+ nodes

- [ ] **8.2 — Visual polish:**
  - Bézier curve connectors (not straight lines)
  - Subtle glow on high-allocation nodes
  - Death animation (fade to grey, crumble particles)
  - Micro-particles for photosynthesis (light motes) and transpiration (water droplets)
  - Smooth allocation color blending (mix hues based on allocation vector, not just dominant)

- [ ] **8.3 — UI completion:**
  - Full node inspector: 8 trait bars, genome rules, signal levels, resource graphs
  - Click-to-select node → highlight its organism tree
  - Minimap showing full world
  - Speed controls: 1×, 2×, 5×, 10×

- [ ] **8.4 — Emergent behavior validation** (spec §15):

  | Expected Emergence | How to Verify | Status |
  |---|---|---|
  | Root networks | Downward branches, high `fluid_absorption` zones | ☐ |
  | Canopy layers | Upward branches, high `light_response` zones | ☐ |
  | Transport columns | Thick connectors via canalization, high `transport_capacity` | ☐ |
  | Branching regulation | Signal gradients suppress slots near existing branches | ☐ |
  | r vs K selection | Some lineages: few large children. Others: many small | ☐ |
  | Evolvable plasticity | Rigid trunks (slow decay) vs responsive leaves (fast decay) | ☐ |
  | Dead tissue recycling | Dead nodes decompose, nutrients absorbed by neighbors | ☐ |
  | Spatial competition | Organisms compete for overlapping light/water zones | ☐ |

- [ ] **8.5 — Save/load:** JSON export/import of full simulation state.
- [ ] **8.6 — Time-lapse mode:** Capture snapshots at intervals, export as image sequence.

### ✅ Test Checkpoint
> Full ecosystem runs 30+ minutes. All emergent phenomena from spec §15 observed at least once. FPS ≥ 30 with 500+ nodes. Save/load roundtrips. Visual experience is stunning.

---

## Open Design Questions (from Spec §17)

These should be **decided before or during Phase 6** as they affect specialization behavior:

| # | Question | Impact | Suggested Default |
|---|---|---|---|
| 1 | **Sibling slot suppression** — do slots on the same node suppress each other? | Controls branching density | Yes — mutual signal inhibition (simple radius check) |
| 2 | **Lateral connections** — can nearby non-parent nodes form connections? | Enables mesh networks, grafting | No — defer to post-v1 (keeps tree structure tractable) |
| 3 | **Raw env fields in allocation** — do nodes read `env.light` directly, or only through signals? | Determines how "smart" isolated nodes are | Both — env conditions exist in the rule vocabulary alongside signal conditions |
| 4 | **Inhibition-release default** — should nodes be suppressed by default (need signal permission)? | Changes growth dynamics fundamentally | No — start active, add suppression rules via genome |
| 5 | **Evolvable PIN direction** — should signal flow direction be evolvable per-node? | Enables complex transport patterns | Yes — add `pin_direction[axis]` as genome parameter (already in tick algorithm) |

---

## Suggested Final File Structure

```
Ecosystem simulator/
├── index.html              # Shell + sidebar markup
├── style.css               # Unified design system
├── app.js                  # p5.js entrypoint (setup/draw)
├── environment.js          # Fields, clouds, light, field API
├── node.js                 # Node class (includes connector as property)
├── genome.js               # Genome structure, condition/action vocabulary, rule evaluator
├── signals.js              # 8-signal emission, reception, decay, canalization
├── simulation.js           # Tick loop (12-step per-node), organism registry
├── renderer.js             # Node/connector/signal visualization
├── mutation.js             # Genome mutation operators
├── ui.js                   # Sidebar wiring, inspector, controls
└── cell_ecosystem_simulator_system_report.md
```

---

## Phase Dependency Graph

```mermaid
graph LR
    P0["Phase 0\nCleanup &\nArchitecture"] --> P1["Phase 1\nNode Entity\n(single dot)"]
    P1 --> P2["Phase 2\nResource\nTransport & Death"]
    P2 --> P3["Phase 3\nGenome &\nRule Engine"]
    P3 --> P4["Phase 4\n8-Signal\nSystem"]
    P4 --> P5["Phase 5\nGrowth &\nMeristems"]
    P5 --> P6["Phase 6\nSignal-Driven\nSpecialization"]
    P6 --> P7["Phase 7\nMutation &\nEvolution"]
    P7 --> P8["Phase 8\nPolish &\nValidation"]
```

> [!IMPORTANT]
> **Each phase is independently testable.** Do not advance until the current checkpoint passes. This prevents debugging compound failures across untested systems.

> [!TIP]
> **Morale milestones:** Phase 1 → a dot that lives and dies. Phase 5 → branching tree structures. Phase 6 → the "wow" moment when root/shoot specialization emerges from pure signals. Prioritize reaching Phase 5-6 quickly by keeping earlier phases minimal-but-correct.

> [!WARNING]
> The spec §17 lists **5 open design questions** (sibling suppression, lateral connections, env access, inhibition-release, PIN direction). Decide these before Phase 6 to avoid rework. Suggested defaults are in the table above.
