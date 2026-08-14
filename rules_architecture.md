# Ecosystem Simulator — Rules & Systems Architecture

This document details the architectural classification of all rules, governing equations, and constraints in the Cell Ecosystem Simulator.

---

## 1. Summary Hierarchy Matrix

| Tier | Definition | Examples | Primary Location |
|---|---|---|---|
| **Universal Rules (Immutable Physics)** | Invariant laws of physics, chemistry, biophysical scaling, and the **Strategy Matrix (`traitWeights`)** that apply globally to **all** organisms and cells to prevent metabolic cheating. | Gravity, Verlet springs, fluid gradients, diffusion, daylight cycle, soil grid, trait scaling matrix (`traitWeights`). | [world_genome.js](file:///d:/Workspace/Ecosystem%20simulator/world_genome.js), [environment.js](file:///d:/Workspace/Ecosystem%20simulator/environment.js), [node.js](file:///d:/Workspace/Ecosystem%20simulator/node.js), [simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js) |
| **Seed-Specific & Mutable (The Genome)** | Biological traits, starting size, physiological conductivity, signal emission rates, and developmental instruction rule trees that define a species and **can mutate / evolve** during reproduction. | Trait allocations (8-value vector summing to 1.0), conductivity rates, transpiration rates, signal emissions, JSON rule trees (`instructionRules`), slot firing order. | [genome.js](file:///d:/Workspace/Ecosystem%20simulator/genome.js), [seed_creator.js](file:///d:/Workspace/Ecosystem%20simulator/seed_creator.js) |
| **Seed-Specific & Immutable** | Structural invariants, clock topology constraints, and dimensional formulas that remain fixed per genome archetype. | 8-trait channel count (8 axes), radial clock geometry (6 slots at 60 degrees), reserved parent slot 3 (6 o'clock), 12-step tick sequence. | [node.js](file:///d:/Workspace/Ecosystem%20simulator/node.js), [simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js) |

---

## 2. Universal Rules (Global Laws of Physics & Nature)

These rules apply unconditionally across the entire world. No genome or individual seed can bypass them.

### A. Universal Physical Strategy Matrix (`traitWeights`)
- **Location**: [world_genome.js](file:///d:/Workspace/Ecosystem%20simulator/world_genome.js) (`WorldGenome.traitWeights`), evaluated in [node.js](file:///d:/Workspace/Ecosystem%20simulator/node.js)
- **Why it is Universal (Anti-Cheating Philosophy)**:
  - If an individual organism could mutate its own `metabolicCost` or `structuralRigidity` weights, it could arbitrarily set its metabolic maintenance cost to near-zero ($0.0001$) or give flimsy tissue infinite wood strength. This breaks the laws of physical chemistry.
  - Therefore, `traitWeights` represents universal physical and chemical laws:
    ```javascript
    const WorldGenome = {
        // [0: Photo, 1: Branch (Structural Stem), 2: Motile, 3: Defense, 4: Storage, 5: Root, 6: Seed (Reproductive), 7: Sensing]
        traitWeights: {
            sizeCap:            [40.0, 18.0, 15.0, 15.0, 45.0, 15.0, 25.0, 10.0],
            waterCapacity:      [ 5.0,  6.0,  5.0,  5.0, 50.0, 20.0, 15.0,  5.0],
            sugarCapacity:      [ 5.0,  6.0,  5.0,  5.0, 50.0, 15.0, 35.0,  5.0],
            connectorLength:    [ 1.0,  3.0,  1.0,  1.0,  1.0,  2.0,  1.0,  1.0],
            connectorThickness: [ 2.0, 14.0,  2.0,  4.0,  8.0,  8.0,  4.0,  2.0],
            structuralRigidity: [ 0.2,  1.0,  0.4,  0.8,  0.5,  0.8,  0.6,  0.3],
            // ONLY Branch (Index 1) can fire multiple meristem slots. Leaves and terminal organs cannot sprout new children.
            meristemSlots:      [ 0.0,  6.0,  0.0,  0.0,  0.0,  0.0,  0.0,  0.0],
            metabolicCost:      [ 1.5,  0.4,  2.0,  1.0,  0.2,  0.8,  0.3,  1.0]
        }
    };
    ```

### B. Environmental Grid & Atmospheric Laws
- **Soil Resource Diffusion & Replenishment**:
  - **Location**: [environment.js](file:///d:/Workspace/Ecosystem%20simulator/environment.js) (`updateFields()`, `initFields()`)
  - **How it works**: A 2D grid tracking water and nutrients. Every tick, soil naturally regenerates resources and diffuses them smoothly to its 4 neighboring cells.
- **Solar Day/Night Cycle & Cloud Attenuation**:
  - **Location**: [environment.js](file:///d:/Workspace/Ecosystem%20simulator/environment.js) (`getLightAt(x, y)`)
  - **How it works**: The sun oscillates following a smooth trigonometric day/night cycle. Drifting cloud shadows cast ambient attenuation across the canopy.

### C. Cellular Physics & Structural Constraints (Verlet Integration)
- **Location**: [simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js) (`solveVerletPhysics()`)
- **How it works**:
  - **Verlet Inertia**: Node positions update based on current position plus previous velocity and gravity.
  - **Hard Body Collision**: Nodes push each other apart when overlapping to prevent cell collapse.
  - **Elastic Distance Springs**: Connectors maintain their rest length like physical branches.
  - **150% Tension Break Rule**: If a connector stretches beyond 1.5 times its resting length, it snaps and detaches.
  - **Angular Restoration Spring**: Connectors resist bending to preserve branching shape against gravity and wind.

### D. Biophysical Fluid Transport & Transpiration
- **Location**: [simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js) (`updateFluidTransport()`, `updateTranspiration()`)
- **How it works**:
  - **Hydraulic Transport**: Water flows between connected cells driven by the difference in water ratios, multiplied by connector thickness and conductivity.
  - **Sugar Transport**: Sugar diffuses from high-concentration cells (leaves) to low-concentration cells (roots/stems).
  - **Transpiration Suction**: Photosynthetic cells exposed to sunlight lose water to the atmosphere, creating upward suction that pulls groundwater up from the roots.

### E. Vascular Canalization & Disuse Decay
- **Location**: [simulation.js](file:///d:/Workspace/Ecosystem%20simulator/simulation.js)
- **How it works**:
  - **Flow Thickening**: Connectors with heavy daily fluid flow automatically grow thicker (canalization).
  - **Idle Decay**: Connectors with little or no fluid flow slowly wither and shrink over time.

### F. Metabolic Respiration & Stress Death
- **Location**: [node.js](file:///d:/Workspace/Ecosystem%20simulator/node.js) (`updateMetabolism()`, `updateStress()`)
- **How it works**:
  - **Maintenance Cost**: Every node consumes sugar each tick proportional to its size and trait profile.
  - **Stress & Death**: A node accumulates stress when dehydrated (low turgor) or starving (low sugar). When stress reaches 1.0, the node dies.

---

## 3. Seed-Specific & Mutable Rules (The Species Genome)

These parameters define the species blueprint and can mutate during reproduction or be modified in the Seed Book:

### A. Trait Vector Allocation (8-Axis Matrix)
- **Location**: [node.js](file:///d:/Workspace/Ecosystem%20simulator/node.js), [seed_creator.js](file:///d:/Workspace/Ecosystem%20simulator/seed_creator.js)
- **How it works**: An array of 8 percentages summing to 1.0:
  - `[0: Photo, 1: Branch (Structural Stem), 2: Motile, 3: Defense, 4: Storage, 5: Root, 6: Seed (Reproductive), 7: Sensing]`

### B. Physiological Constants & Signal Rates
- **Location**: [genome.js](file:///d:/Workspace/Ecosystem%20simulator/genome.js)
- **Code Representation**:
  ```javascript
  this.sizeMaturityThreshold = 0.8;
  this.hydraulicConductivity = 0.8;
  this.sugarConductivity = 0.5;
  this.transpirationRate = 0.006;
  this.canalizationRate = 0.02;
  this.connectorDecayRate = 0.001;
  this.signalEmissionRate = [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
  this.signalDecayRate    = [0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015];
  this.signalRange        = [250, 250, 250, 250, 250, 250, 250, 250];
  this.slotFiringOrder    = [0, 1, 5, 2, 4];
  ```

### C. Developmental Instruction Rule Engine
- **Location**: [genome.js](file:///d:/Workspace/Ecosystem%20simulator/genome.js) (`compileRules()`), [seed_creator.js](file:///d:/Workspace/Ecosystem%20simulator/seed_creator.js)
- **How it works**: Declarative condition-action rules evaluated by meristems every tick.
  ```json
  {
    "conditions": [
      { "op": "GT", "type": "VAR", "left": "sugarRatio", "right": 0.75 },
      { "op": "GT", "type": "VAR", "left": "waterRatio", "right": 0.70 }
    ],
    "actions": [
      { "type": "GROW_MERISTEM", "slot": 0, "bias": [0.05, 0.80, 0.0, 0.0, 0.05, 0.0, 0.10, 0.0] }
    ]
  }
  ```

---

## 4. Workspace & Seed Book Structure

The **Seed Book & Workspace** is organized into 4 distinct tabs:

1. **`📖 Seed Book`**:
   - Visual card browser for AI presets and user-created custom seeds.
   - Search bar, category filters, `Spawn`, `Select`, `Edit`, `Duplicate`, `Delete`, `Import`, `Export`.

2. **`⚖️ Universal Laws`**:
   - Displays the immutable physics invariants and the `traitWeights` Strategy Matrix.
   - Clarifies the ground rules of chemistry and physics that all organisms share.

3. **`🌱 Genome & Rules`**:
   - Section 1: Initial physical size and 8-trait allocation vector with auto-normalization.
   - Section 2: Physiological and signal conductance constants.
   - Section 3: Developmental instruction rules builder (add/remove conditions and actions).

4. **`🧬 Final Gene JSON`**:
   - Complete, pure species genome JSON containing only the mutable blueprint.
   - Live two-way synchronization with all UI sliders and rule cards.
   - Format and Copy toolbar buttons.
