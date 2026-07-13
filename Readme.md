# CELL ECOSYSTEM SIMULATOR — COMPLETE SYSTEM REPORT
*Version 2 — Updated with 8-signal architecture, genome rule vocabulary, and patterning mechanisms*

---

## EXECUTIVE SUMMARY

This is a life simulation engine where **complexity emerges from simple local rules, not from hard-coded types or designs**. Instead of pre-defining what a "leaf," "root," or "animal" is, the system allows nodes to sense their local environment and make trade-off decisions about resource allocation. Over time and generations, nodes naturally specialize into diverse forms without any explicit instruction to do so.

The key innovation: **specialization is not a type you assign; it's an allocation budget you negotiate under constraint.** Every node can potentially do everything — photosynthesis, water absorption, structure, sensing, movement — but doing multiple things well is expensive, so evolution produces nodes that excel at one or two things and are mediocre at others.

---

## 1. THE ONLY ENTITY — THE NODE

Modeled at the **plant node scale**: the repeating unit where a leaf meets a stem, complete with dormant growth points, pre-formed in miniature and expanding together. One node in the simulation equals one structural module in a real organism.

The node is simultaneously:
- A physical mass (Verlet position tracker `x`, `y`, `px`, `py` for velocity; size)
- A resource pool (water, sugar)
- An 8-channel signal emitter and receiver
- A genome executor
- A growth center with a **radial meristem slot system** (defined by evolvable slot interval angles, slot counts, parent slots, and occupied slot tracking)

**No organism object. No type registry.** What looks like a tree or an animal is a pattern an outside observer names — the simulation never labels it.

---

## 2. THE CONNECTOR — PART OF THE NODE, NOT SEPARATE

Every node owns exactly **one root connector**, born with it, pointing to its parent. It is not a separate entity.

### Properties
- **Direction vector** — fixed at birth; this is the node's only orientation
- **Thickness** — starts thin, grows with resource flow (water/sugar) through it, decays in the absence of resource flow, capped by genome parameter. More flow → thicker connector → faster flow (canalization). If thickness drops to zero, the connector severs and the node detaches. This general physical law naturally enables both seed release and leaf/branch pruning without special flags.
- **Length** — elongates as the node grows, capped

### Two Separate Flow Channels
- **Water channel** — flows preferentially downward (gravity + transpiration gradient creates the upward pull; no separate pump needed)
- **Sugar channel** — flows source-to-sink (high concentration → low concentration, bidirectional)

### Behavior
- **Can detach** — detachment is a state change, not death. Node continues under its own resource budget. Same genome rules apply, attached or free. Detachment occurs if the connector decays to zero thickness or if a rule triggers the DETACH action.
- **Can repurpose** — after detachment, connector can serve structural or other roles
- Child nodes grow their own root connector, direction set **relative to the parent connector's axis**
- Root node also has a connector: may be zero-length or detached, but always carries a direction vector — the seed of all geometry

---

## 3. PHYSICAL LAWS — FIXED, UNIVERSAL, NOT EVOLVABLE

These are the equations of the world. The genome tunes the parameters that feed into them but cannot change the laws:

- **Photosynthesis:** `light × water × size × alloc[light_response] × k → sugar gain`
- **Respiration:** `size × total_allocation_used × k → sugar cost per tick`
- **Transpiration:** `alloc[fluid_absorption] × local_light × k → water loss` (this IS the upward pull — no separate pump needed)
- **Water flow:** driven by water potential gradient through connectors, proportional to connector thickness
- **Sugar flow:** source-to-sink concentration gradient, bidirectional through connectors
- **Verlet Physics & Forces**: Nodes dynamically update positions using Verlet integration (damping, friction). Connectors act as both **distance springs** (Hooke's Law: restoring distance to the sum of parent/child size) and **angular springs** (restoring branches to their genome-defined slot angles relative to parent rotation). A directional external force option (e.g. gravity or wind) can be active.
- **Hard Collision Boundary (Repulsion)**: Nodes have hard physical boundaries. If two nodes overlap, they push each other apart proportional to their sizes (mass proxy).
- **Structural Snapping**: If a connector is stretched or bent beyond its physical limit (e.g. 150% of rest length), it breaks, causing the branch to sever and clearing the corresponding parent meristem slot.
- **Diffusion:** signals decay with distance through the connector network
- **Connector Decay:** in the absence of resource flow, a connector's thickness degrades. If thickness reaches 0, the connector severs and the node detaches.

**Key clarification:** photosynthesis rate, transpiration rate, hydraulic conductivity are **derived functions** of genome parameters and current state — recomputed every tick, not fixed constants.

---

## 4. THE EIGHT TRAIT AXES — UNIVERSAL ALLOCATION BUDGET

Every node has the same eight axes. Specialization is just where the allocation sits. No axis is absent from any node — only investment level differs.

| Axis | Plant expression | Animal expression |
|---|---|---|
| `light_response` | photosynthesis, leaf-like | eyespot, phototaxis |
| `fluid_absorption` | root-like water uptake | digestion, ingestion |
| `structural_investment` | wood, rigidity | skeleton, shell |
| `transport_capacity` | vascular flow rate | circulatory flow |
| `mobility` | ~0, anchored | muscle, locomotion |
| `signal_sensitivity` | hormone responsiveness | nerve-like reactivity |
| `defense` | toxins, thorns | aggression, venom |
| `storage` | starch reserve | fat reserve |

**Hard constraint:** `sum(all eight axes) = 1.0` (fixed proportion matrix for each node)

**Cost model (Trait-Based Metabolic Respiration):** 
Investing in one axis forces others down. Furthermore, each trait has a **specific metabolic energy cost** required to sustain it:
- Dormant/Passive traits (`storage`, `structural`) cost extremely little energy.
- Active/Synthetic traits (`light_response`, `fluid_absorption`, `defense`, `transport`) cost a high amount of energy.
- Neural/Motor equivalents (`signal_sensitivity`, `mobility`) cost an extreme amount of energy.
A node's respiration rate burns BOTH water and sugar every tick, calculated exactly by its trait matrix and its physical size. Being excellent at multiple things simultaneously is energetically ruinous.

**Real biological basis:** finite ATP, finite ribosome/synthesis capacity, finite proteome — all real organisms face all three simultaneously. Resource allocation trade-off theory, confirmed across all life.

---

## 5. THE 8-SIGNAL SYSTEM

### Core Architecture

Each of the 8 allocation axes **also emits a signal** proportional to the node's current allocation level in that axis:

```
signal_emitted[axis] = alloc[axis] × emission_const × genome.signal_emission_rate[axis]
```

Every node **receives signals from connected neighbors**, decayed by distance and time:

```
signal_received[axis] = sum over neighbors of (
    neighbor.signal_emitted[axis] × decay(distance, genome.signal_decay_rate[axis])
)
```

The node reads **both its own state and the received 8-signal vector** when evaluating genome rules.

### What the 8 Signals Mean

The 8 signals a node receives are a **map of what its neighbors are specialized toward**. This is fundamentally richer than a single ratio:

| Signal received | What it tells the node |
|---|---|
| High `light_response` signal | "My neighbors are photosynthesizing heavily — there's light here, or I'm near a leaf layer" |
| High `fluid_absorption` signal | "My neighbors are absorbing water — I'm near the root zone or a moisture source" |
| High `structural_investment` signal | "My neighbors are load-bearing — I'm inside a structural column" |
| High `transport_capacity` signal | "My neighbors are transport-focused — I'm part of a vascular strand" |
| High `mobility` signal | "My neighbors are motile — animal-like behavior has evolved nearby" |
| High `signal_sensitivity` signal | "My neighbors are highly reactive — I'm near a nervous-system-like cluster" |
| High `defense` signal | "My neighbors are defense-oriented — threat pressure is high here" |
| High `storage` signal | "My neighbors are storing resources — I'm near a sink node or reserve tissue" |

### Evolvable Signal Properties (per node, per axis)

- `signal_emission_rate[axis]` — how strongly the node broadcasts its allocation on each axis
- `signal_decay_rate[axis]` — how quickly each signal fades with distance/time. Slow = plant-hormone-like (long range, gradual). Fast = nerve-like (local, rapid).
- `signal_range[axis]` — maximum propagation distance

This means evolution can produce **fast, local signaling** (animal-like synaptic behavior) or **slow, broad signaling** (plant-like hormonal behavior) from the same mechanism — just different decay and range parameters.

---

## 6. HOW SIGNALS PRODUCE BODY PATTERNS


### Mechanism 1 — Positional Information (PI)
Signal concentration gradients tell each node where it is relative to the organism's body axis. A node deep in a high-`fluid_absorption`-signal zone "knows" it's in the root region; one in a high-`light_response`-signal zone "knows" it's near the canopy. The genome reads these gradients through thresholds to shift allocation accordingly.

**This is already running in the system** — it's what signal reception + IF/THEN rules already does.

---

## 7. CELLULAR DIFFERENTIATION (FIXED TRAITS)

### The Mechanism

In real biology, once a meristem generates a cell, that cell undergoes **differentiation** — it becomes a specialized cell (e.g., a leaf cell, root cell, or vascular pipe) and retains that function for its lifespan.

In this simulator, the 8-axis trait matrix (allocation) is **fixed at birth**.

1. **At the moment of spawning:** The parent's active meristem rules read the local 8-signal vector and environmental conditions.
2. **Differentiation:** The genome dictates the specific trait matrix for the new child node.
3. **Locking In:** This trait matrix is assigned to the child and **never changes**. The sum of all 8 traits is always exactly `1.0`.

To change its overall behavior, the organism does not modify existing nodes. Instead, it **grows new nodes with different trait allocations** (e.g., switching from growing leaves to growing roots when water is low).

### Physical Geometry & Traits
The physical geometry of a node and its connector is heavily dictated by its trait matrix.
For instance, a node with high `transport_capacity` (vascular tissue) will naturally develop a **small physical node size but a very thick connector** to facilitate resource flow. 

---

## 8. GENOME STRUCTURE

### Parameters (evolvable numbers)

```
RESOURCE PARAMETERS:
  water_storage_capacity
  sugar_storage_capacity
  size_cap
  size_maturity_threshold

ALLOCATION PARAMETERS:
  total_allocation_budget
  starting_child_allocation[8]     ← default genome-specified bias given to children at spawn time if not overridden by rule

SIGNAL PARAMETERS (per axis × 8):
  signal_emission_rate[8]
  signal_decay_rate[8]
  signal_range[8]

CONNECTOR PARAMETERS:
  connector_thickness_cap
  connector_length_cap
  connector_stiffness

GROWTH PARAMETERS:
  division_threshold (sugar + size)
  parent_child_resource_split_ratio
  meristem_slot_definitions[]       ← geometry: direction offsets, priority order, count

GENOME PARAMETERS:
  mutation_rate
  instruction_rules[]               ← the IF/THEN list
```

### What Cannot Be Evolved

- The 8 trait axes (closed set — cannot invent a 9th)
- The action vocabulary (fixed set of possible actions)
- The condition vocabulary (fixed set of readable variables)
- The physical laws (photosynthesis equation, diffusion, gravity)
- The environment field types (light, water, nutrients — fixed)

---

## 9. GENOME INSTRUCTION RULES — IF/THEN VOCABULARY

### Rule Structure

```
RULE = {
  conditions: [ CONDITION, ... ],   ← ALL must be true (AND logic)
  action: ACTION,
  priority: position in rule list   ← execution order, order is evolvable
}
```

### Rule Execution Order (Sequential execution of all matches)

Unlike a first-match-wins engine, **every rule whose conditions are satisfied is executed** during a single tick. The rules are processed sequentially in order of their position in the rule list (priority). If rules execute conflicting actions, the action executed later in the tick overrides earlier ones. This allows complex logical sequencing within a single tick (for example, executing both MUTATE and GROW_MERISTEM in the same tick).

### Condition Vocabulary

**Own state conditions:**
```
own.sugar > threshold
own.sugar < threshold
own.sugar_delta > 0          ← sugar increasing this tick
own.sugar_delta < 0          ← sugar decreasing this tick
own.water > threshold
own.water < threshold
own.size > threshold
own.size < threshold
own.stress > threshold
own.age > threshold
own.allocation[axis] > threshold
own.slots_remaining > 0      ← has unfired meristem slots
own.connector_thickness > threshold
own.detached == true/false
```

**Received signal conditions (the 8-signal vector):**
```
signal[light_response] > threshold
signal[light_response] < threshold
signal[fluid_absorption] > threshold
signal[fluid_absorption] < threshold
signal[structural_investment] > threshold
signal[transport_capacity] > threshold
signal[mobility] > threshold
signal[signal_sensitivity] > threshold
signal[defense] > threshold
signal[storage] > threshold
signal[axis_A] > signal[axis_B]      ← relative comparison between axes
```

**Local environment conditions:**
```
env.light > threshold
env.water > threshold
env.nutrients > threshold
env.light_delta > 0          ← light increasing (moving toward light)
env.water_delta > 0
```

**Compound conditions (combinations that matter):**
```
signal[light_response] > t1 AND env.light < t2    ← light signal high but local light low = shaded by canopy
signal[fluid_absorption] > t1 AND own.water < t2  ← water zone but drought stressed
own.sugar_delta < 0 AND signal[light_response] < t ← losing energy and low light signal
own.stress > t1 AND signal[structural] < t2       ← stressed but no structural neighbors = vulnerable
signal[transport] > t1 AND own.allocation[transport] < t2 ← in a vascular zone but not yet transport-specialized
```

### Action Vocabulary

**Growth actions:**
```
GROW_MERISTEM(
  allocation_bias[8],          ← starting allocation for the new child node
  connector_direction_offset,  ← angle relative to own connector axis
  resource_split_ratio         ← override genome default for this specific spawn
)
← fires on next available meristem slot in genome-defined order

GROW_CONNECTOR_TO(neighbor)    ← grow an additional lateral connection (deferred feature)
THICKEN_CONNECTOR              ← accelerate connector thickness growth
```

**Resource actions:**
```
STORE(resource, amount)          ← hold resources in reserve, do not spend on growth
RELEASE(resource, amount)        ← release stored resources back into active pool
SEND_TO_PARENT(resource, amount) ← push resources upward through connector
SEND_TO_CHILDREN(resource, amount) ← push resources downward
```

**Structural actions:**
```
ANCHOR                           ← fix position, resist physics movement
UNANCHOR                         ← release from fixed position
DETACH                           ← sever root connector, become free node
```

**State actions:**
```
SUPPRESS_GROWTH                  ← block meristem slots from firing this tick
ACTIVATE_SLOT(slot_index)        ← force-fire a specific slot regardless of conditions
MUTATE                           ← trigger mutation for any children spawned in the current tick
```

**Terminal actions:**
```
DIE                              ← trigger death, release resources to environment
```

### Rule Ordering (Critical)

Rules are a flat ordered list. **First matching rule wins.** Rule order is itself mutable — reordering is a high-impact mutation because position encodes priority.

Two genomes with identical rules in different orders are functionally different organisms. Evolution can discover optimal priority arrangements without changing rule content.

### Example Rule Sets

**Seedling genome (generalist, resource-building phase):**
```
Rule 1: IF own.sugar < 0.2 THEN DIE
Rule 2: IF own.sugar_delta < 0 AND signal[light_response] < 0.3
        THEN GROW_MERISTEM(bias=[light:0.7, fluid:0.1, ...], direction=UP)
Rule 3: IF own.sugar_delta < 0 AND signal[fluid_absorption] < 0.3
        THEN GROW_MERISTEM(bias=[light:0.1, fluid:0.7, ...], direction=DOWN)
Rule 4: IF own.sugar > 0.8 AND own.size > 0.6
        THEN GROW_MERISTEM(bias=[structural:0.5, transport:0.3, ...], direction=LATERAL)
```

**Leaf-zone genome (light-specialized, sugar-producing):**
```
Rule 1: IF own.sugar < 0.1 THEN DIE
Rule 2: IF env.light > 0.6 AND own.size > 0.7 AND signal[light_response] < 0.5
        THEN GROW_MERISTEM(bias=[light:0.8, fluid:0.05, struct:0.05, transport:0.1], direction=LATERAL_UP)
Rule 3: IF signal[light_response] > 0.7 AND own.slots_remaining == 0
        THEN STORE(sugar, 0.2)           ← no more growth possible, accumulate
```

**Root-zone genome (water-specialized, anchor-building):**
```
Rule 1: IF own.water < 0.1 AND own.sugar < 0.1 THEN DIE
Rule 2: IF signal[fluid_absorption] > 0.5 AND own.water > 0.6
        THEN GROW_MERISTEM(bias=[fluid:0.7, struct:0.2, transport:0.1], direction=DOWN)
Rule 3: IF own.sugar < 0.3 AND own.sugar_delta < 0
        THEN SEND_TO_PARENT(water, 0.1)   ← push water up to sugar-producing nodes
Rule 4: ANCHOR                            ← root nodes stay anchored
```

**Stress-response (structural reinforcement under load):**
```
Rule 1: IF own.stress > 0.8 THEN THICKEN_CONNECTOR
Rule 2: IF own.stress > 0.6 AND signal[structural_investment] < 0.4
        THEN GROW_MERISTEM(bias=[struct:0.7, transport:0.2, fluid:0.1], direction=LATERAL)
```

---

## 10. MERISTEM SLOTS — HOW GROWTH HAPPENS

### What Slots Are

Each node's genome defines a set of **meristem slots** — positional growth points. Slots carry **no type information** — they only define geometry.

### Slot Geometry
* **Clock Analogy**: The node is represented in 2D like a clock face. The connector leading to the parent node is anchored at a slot index (defaulting to 6 o'clock/index 3, but evolvable). Remaining slots are arranged radially at an evolvable interval angle (e.g. 60° gaps between all adjacent slots, including the parent slot, yielding 6 total slots).
* **Local Base Angle Cascade**: When a child node attaches to a parent's slot, the child's own base coordinate frame (0° local point) adjusts itself relative to the angle of that incoming parent connector, ensuring that cascading branches maintain correct local relative angles.
* **Single-Use Allocation**: Slots are binary and single-use. Once a slot fires and grows a child node, it is locked as occupied.

### Slot Activation

A slot fires (spawns a new child node) when:
1. Parent node has reached `size_maturity_threshold`
2. The **genome rule that governs this slot's trigger** fires (reads signal conditions)
3. Parent has enough sugar and water to pay the spawn cost
4. The slot hasn't already fired (each slot fires at most once)

When a rule fires a `GROW_MERISTEM` action, it fills the **next available slot** in genome-defined order, passing:
- Starting allocation bias (genome-specified, not a copy of parent's current state)
- Connector direction offset
- Resource split ratio

### Same Mechanism at Different Scales

- **Large scale, loose spacing, few slots** → branching tree structure (stem → branches → sub-branches)
- **Small scale, tight spacing, many slots, aggressive signal suppression** → fractal leaf margin, venation

No special rules — same algorithm, different parameters.

---

## 11. PER-NODE TICK ALGORITHM

```
TICK(node):

  1. SAMPLE ENVIRONMENT
     local_light, local_water, local_nutrients = sample_fields(node.position)

  2. RECEIVE SIGNALS
     received_signals[8] = sum over connector neighbors of (
         neighbor.emitted_signals[8] × decay(distance, genome.signal_decay_rate[8])
     )

  3. COMPUTE DERIVED RATES
     photosynthesis = node.size × alloc[light_response] × local_light × local_water × k1
     transpiration  = alloc[fluid_absorption] × local_light × k2
     water_in       = connector_thickness × hydraulic_conductivity × local_water × k3
     respiration    = node.size × sum(alloc) × k4

  4. UPDATE RESOURCE POOLS
     sugar += photosynthesis - respiration
     water += water_in - transpiration
     clamp to [0, capacity]

  5. EMIT SIGNALS
     emitted_signals[8] = alloc[8] × genome.signal_emission_rate[8]
     (neighbors will read these next tick via step 2)

  5.5 PHYSICS STEP (Verlet Integration & Solver)
      - Move unanchored nodes based on velocity (x - px, y - py), damping, and environmental forces (wind/gravity).
      - Solve constraints (overlap repulsion, distance springs to rest length, angular springs to parent slot targets).
      - Server connectors (isDetached = true) if stretched beyond 150% of rest length.

  6. GROW/DECAY CONNECTOR
     total_flow = resource_flow_this_tick
     connector_thickness += k5 × total_flow
     connector_thickness -= k6 × (1.0 - total_flow)   ← natural decay in absence of resource flow
     connector_thickness = clamp(connector_thickness, 0, genome.connector_thickness_cap)
     if connector_thickness <= 0 and node is not root:
        node.detached = true
     connector_length elongates proportional to node.size growth

  7. GROW SIZE
     if sugar > 0 and water > 0 and size < genome.size_cap:
        size += growth_rate × min(sugar, water)
        deduct growth cost from sugar + water

  8. EXECUTE INSTRUCTION RULES (sequential execution, all matches)
     mutate_child_this_tick = false
     for rule in genome.instruction_rules:
        if ALL rule.conditions satisfied (own state + received_signals + env):
           execute rule.action  ← e.g. sets mutate_child_this_tick = true, triggers grow request

  9. CHECK MERISTEM SLOTS (only if node.size >= maturity_threshold)
      if a GROW_MERISTEM action was triggered in step 9:
         for slot in genome.meristem_slots (in priority order):
            if slot.activated: continue
            spawn child at slot direction with slot.allocation_bias
            if mutate_child_this_tick:
               child.genome = mutate(parent.genome)
            else:
               child.genome = copy(parent.genome)  ← clone (normal growth)
            slot.activated = true
            break

  10. CHECK DEATH
      if sugar ≤ 0 or water ≤ 0 or stress > genome.death_threshold or age > genome.max_age:
         node.alive = false
         resources release to environment / available for absorption by neighbors

  11. AGE
      node.age += 1
```

---

## 12. ENVIRONMENT

Three continuous spatial fields, locally sampled only. No node has global awareness:
- **light** — decreases with depth / shade
- **water** — higher near soil
- **nutrients** — concentrated in soil

Dead tissue remains in place, influences local resource distribution, can be absorbed by neighbors.

---

## 13. WHAT SPECIALIZATION ACTUALLY MEANS

**Never a label.** Specialization is purely the current allocation vector.

A "leaf-like" node: `light_response: 0.6, fluid_absorption: 0.1, structural: 0.05, ...`
A "root-like" node: `light_response: 0.1, fluid_absorption: 0.5, structural: 0.15, ...`
An "animal-like" node: `mobility: 0.6, signal_sensitivity: 0.3, defense: 0.1, ...`

These are **observer labels** — the simulation never uses them. What drives the allocation to those positions is the 8-signal environment the node finds itself in, processed through its genome rule list.

---

## 14. MUTATION & REPRODUCTION

### 14.1 Mutation

Mutation is deliberate, not automatic. Somatic cell division within an organism is clonal, ensuring genetic uniformity and perfect physiological coordination. Variation is generated only during seed creation:

- **Normal Growth:** A rule fires `GROW_MERISTEM` without firing `MUTATE` in the same tick. The child node inherits an exact copy of the parent genome (zero mutation). It acts as a genetic clone and remains a permanent, integrated part of the parent body.
- **Seed Growth:** Rules fire BOTH `MUTATE` and `GROW_MERISTEM` in the same tick. The child node inherits a mutated genome and a seed-like allocation bias (e.g., high storage/structure).

**Evolvable Mutation Properties:**
When `MUTATE` runs, the parent genome is mutated based on `genome.mutation_rate`.
- **Can mutate:** Threshold values, condition variables, action types, rule order, rule additions/deletions/duplications, and genome parameters.
- **Cannot mutate:** Condition/action vocabulary, environment field types, physical laws, or trait axes.

### 14.2 Reproduction — Clones vs. Seeds & Detachment

Reproduction is an emergent behavior constructed from existing primitive actions (`GROW_MERISTEM`, `MUTATE`, `DETACH`, `ANCHOR`) and the physical laws of flow-based connector decay.

#### Phase 1 — Spawn (Clone vs. Seed)
The genome determines when and how to spawn children. If it triggers `GROW_MERISTEM` alongside `MUTATE`, a mutated child is born. The child is initialized with a genome-specified allocation bias. If this bias is seed-like (e.g., high storage, high structural defense, low mobility), the child is structurally and metabolically prepared to survive independently.

#### Phase 2 — Growth & Contribution
While attached, resources flow through the connector. The child runs its own genome rules.
- If it is a **normal clonal child**, it is integrated: it photosynthesizes or absorbs water and contributes resources/signals back to the parent. High bidirectional flow reinforces the connector.
- If it is a **mutated seed child**, its rules may bias it to hoard resources in storage rather than contribute. Since it gives little or nothing back, the flow through its connector is very low.

#### Phase 3 — Detachment
Detachment happens through general rules, not special code:
1. **Physical decay:** The connector thickness decays due to low flow (resource flow through it is near zero). Over time, the thickness degrades to 0, severing the connection naturally.
2. **Rule-based detachment:** The child’s mutated genome rules may explicitly trigger the `DETACH` action based on conditions like maturity, age, or localized signals (e.g., `IF own.age > threshold AND own.detached == false THEN DETACH`).
3. Once detached, the node becomes an independent, unanchored body.

#### Phase 4 — Dispersal & Germination
The detached seed drifts via gravity and environment physics. It burns through its stored resource endowment. If resources hit zero before it germinates, it dies.

Germination is simply the node executing `ANCHOR` when it senses suitable conditions:
`IF own.detached == true AND env.water > threshold AND env.light > threshold THEN ANCHOR`
Once anchored, the node starts growing, photosynthesizing, and spawning its own children, starting a new genetic lineage.

---

## 15. EMERGENT EXPECTATIONS

With the right parameters, the system should produce:

**Structural patterns:** root networks (high fluid_absorption signal zone → meristems fire downward), canopy layers (high light_response signal zone → meristems fire upward), transport columns (high transport_capacity signal channels self-reinforce via canalization)

**Fractal patterns:** same meristem-slot mechanism at small scale → leaf margin lobing, venation, serration

**Evolutionary outcomes:** lineages diverging into leaf-specialists and root-specialists, generalist lineages going extinct under resource pressure, r-strategy vs K-strategy genomes (many small children vs few large children)

**Reproduction and abscission patterns:** Emergent seed reproduction via combined MUTATE and GROW_MERISTEM. Organisms can also evolve leaf abscission (shedding old/shaded leaves whose connectors decay from low flow) and pruning strategies without dedicated commands.

**Animal-leaning evolution:** if environmental pressure rewards mobility (e.g., food sources that move, threats that require evasion), genomes evolve high `mobility` and `signal_sensitivity` allocation — same mechanism, different region of the parameter space

**Ecosystem dynamics:** competition for light and water, dead tissue recycling, spatial territory

---

## 16. KEY DESIGN PRINCIPLES

1. **No organ labels** — the system never names what a node "is"
2. **No behavior labels** — reproduction, growth, dispersal, and leaf-drop are observer descriptions of emergent patterns, not flagged states
3. **Complexity negotiated locally** — no global controller, no plan
4. **Constraint drives adaptation** — zero-sum allocation budget forces meaningful trade-offs
5. **Universal physics, evolvable parameters** — laws don't change, inputs to laws evolve
6. **Closed trait set** — 8 axes fixed; evolution tunes weights within this space
7. **Tree structure** — one parent connector per node; tractable, biologically grounded
8. **Signals as neighborhood maps** — nodes read what their neighbors are doing, not just abstract chemical concentrations

---

## 17. WHAT'S STILL OPEN

1. **Sibling slot suppression** — do meristem slots on the same node suppress each other's firing? (Real primordia space themselves out via mutual signal inhibition)
2. **Lateral connections** — can detached or nearby nodes form non-parent connections?
3. **Raw environment fields feeding allocation directly** — do nodes read env.light directly into allocation decisions, or only through the signal system?
4. **Inhibition-release default** — should the default node state be suppressed (needs signal permission to act) rather than active? Real auxin works this way.
5. **Signal transport direction** — should signal flow direction be evolvable per-node (like PIN proteins in real plants), rather than fixed decay from source?

---

## APPENDIX: ONE NODE'S TICK (QUICK REFERENCE)

```
1.  Sample environment (light, water, nutrients at position)
2.  Receive 8 signals from neighbors (decayed by distance + decay_rate)
3.  Compute derived rates (photosynthesis, respiration, transpiration — from size, alloc, env)
4.  Update resources (sugar, water)
5.  Emit 8 signals (proportional to own allocation × emission_rate)
6.  Grow connector (thicken from flow + canalization; elongate from size growth)
7.  Grow size (if resources available)
8.  Execute genome rules (IF/THEN ordered list, sequential execution of all matches, may fire MUTATE and/or GROW_MERISTEM)
9.  Check meristem slots (spawn children if GROW_MERISTEM was called in step 8, applying mutation if MUTATE was also called)
10. Check death conditions
11. Age
```

This procedure runs identically on every living node, every tick. That's the engine.
