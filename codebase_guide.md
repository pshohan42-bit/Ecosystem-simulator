# Ecosystem Simulator: Codebase Architectural Guide

Welcome to the Ecosystem Simulator! This document provides a comprehensive, top-down guide to how the entire system functions, how the files interact, and how to read and understand the implementation of its core engines.

---

## 1. Core Design Philosophy

Unlike typical simulators that model objects (e.g., "Tree" class, "Leaf" class, "Root" class), this engine runs on **emergent modularity**.
*   **The Single Entity:** The only structural entity in the entire simulator is the `Node` (defined in `node.js`).
*   **Genome-Driven Traits:** A node's role (leaf, stem, root, vascular transport column) is defined by a permanent 8-channel trait allocation matrix assigned at birth.
*   **Self-Organizing Physics & Transport:** There are no pre-drawn shapes. Plant structures grow, bend, snap, absorb water from the soil, photosynthesize sugar from the air, and transport resources based on local physical equations.

---

## 2. Top-Down File Architecture

Here is the relationship and execution flow of the codebase:

```mermaid
graph TD
    index.html --> app.js
    app.js --> environment.js
    app.js --> simulation.js
    app.js --> renderer.js
    app.js --> ui.js
    simulation.js --> node.js
    simulation.js --> genome.js
    node.js --> genome.js
```

### File Responsibilities
1.  **`index.html`**
    *   The browser entry point. It sets up the UI container, the canvas viewport, the sidebar panel, and loads all script files in the correct dependency order.
2.  **`app.js`**
    *   The `p5.js` entry point. It manages `setup()` (initialization) and the main `draw()` loop.
    *   Controls the global loop execution speed, camera movement/zoom, and handles canvas click events (node selection and drag-and-drop physics interaction).
3.  **`simulation.js`**
    *   The heart of the simulation. It runs the global `updateSimulation()` function, which ticks the clock and executes the 11-step per-node life cycle.
    *   Contains the **Verlet Physics Engine** and constraint solvers that calculate branch flexion, repulsion, and snapping.
4.  **`node.js`**
    *   Defines the `Node` class. Each node represents a single plant segment (bud/module).
    *   Tracks its own position, previous position (for Verlet velocity), physical size, resource levels (sugar/water), active slots, and links to parents and children.
5.  **`genome.js`**
    *   Defines the `Genome` class. Contains species-wide parameters (max capacities, division sizes).
    *   Hosts the **Data-Driven Rule Compiler**, which converts user-readable JSON rules (nested conditions and actions) into optimized native JavaScript functions at runtime.
6.  **`environment.js`**
    *   Manages the spatial grid-based fields (light intensity, water/nutrients in the soil).
    *   Simulates weather elements like wind forces and floating cloud shadows that block photosynthesis.
7.  **`renderer.js`**
    *   Handles all p5.js drawing. Renders environmental fields, node bodies, and details like flow directions and connector stresses.
8.  **`ui.js`**
    *   Controls the inspector panel in the sidebar, plotting real-time graphs of node health, traits, and rule executions.

---

## 3. How the Global Simulation Tick Works (`simulation.js`)

Each frame, if the simulation is unpaused, `app.js` triggers `updateSimulation()`. The update follows this strict sequence:

```
[1. Sample Env] ➔ [2. Transpire] ➔ [3. Flow Water] ➔ [4. Flow Sugar] ➔ [5. Age/Decay Connectors]
       ➔ [6. Run Physics] ➔ [7. Grow Size] ➔ [8. Run Rules] ➔ [9. Spawn Meristems] ➔ [10. Check Death]
```

### Detailed Lifecycle Steps:
1.  **Sample Environment:** Nodes run metabolism costs. Leaf-heavy nodes photosynthesize sugar from local light; root-heavy nodes absorb water from the soil grid.
2.  **Transpiration:** Water evaporation is calculated based on leaf traits and local light. This creates negative water potential, generating the "suction" that pulls water upward.
3.  **Water Flow:** Passive diffusion moves water through connectors from nodes with high water concentration to low water concentration.
4.  **Sugar Flow:** Passive diffusion moves sugar from high concentration (photosynthesis sources) to low concentration (roots/growing sinks).
5.  **Connector Thicken/Decay:** Resource traffic thickens connectors (canalization). Unused connectors decay.
6.  **Physics Solver:** Runs Verlet integration to resolve movements, branch spring flexion, body overlaps, and snaps stressed connectors.
7.  **Grow Size:** Nodes spend sugar and water to physically grow in size until they reach their genetic limits.
8.  **Execute Rules:** Nodes run their compiled genome rules. If conditions are met, they execute actions (like `DIE` or queue `GROW_MERISTEM`).
9.  **Spawn Meristems:** If a node maturely requested growth and has empty slots, it spawns a tiny child node and transfers starting resources.
10. **Check Death:** Starved, dehydrated, or overaged nodes die, triggering decomposition.

---

## 4. Understanding Core Algorithms

### A. Verlet Physics & Spring Constraints
Rather than using standard velocity variables (`x += vx`), the system uses **Verlet Integration**:
$$\text{velocity} = x - px$$
Where $px$ is the position in the *previous* frame.
*   **Integration step:** Each frame, we compute new positions using `x += (x - px) * friction + acceleration`.
*   **Constraints step:** We loop several times to solve:
    1.  *Node Repulsion (Collisions):* If two nodes overlap, they push each other apart so they don't occupy the same space.
    2.  *Connector Springs:* Nodes are pulled together to maintain their rest length (parent size + child size). If stretched beyond $1.5\times$ rest length, the connection snaps.
    3.  *Angular Springs:* Stiff branches are pulled back to their genome-defined angle relative to the parent node's orientation.

### B. The Rule Compiler (`genome.js`)
Rules are encoded as JSON objects so that they are easily mutable and serializable:
```json
{
  "conditions": [ { "op": "GT", "type": "VAR", "left": "sugarRatio", "right": 0.6 } ],
  "actions": [ { "type": "GROW_MERISTEM", "bias": [...] } ]
}
```
At birth, the `compileRules()` method reads this data and creates native JavaScript functions:
*   `compileCondition()` builds recursive functions supporting `"AND"` and `"OR"`.
*   `compileAction()` returns functions that directly deduct resources and trigger state changes on the target node.
*   This makes checking rules during a tick extremely fast, as it runs native compiled JS operations instead of string interpretation.

### C. Meristem Slot Geometry
Nodes use a radial coordinate system resembling a clock face:
*   The parent connector always anchors at a specific slot (typically 6 o'clock).
*   All other meristem slots are arranged at a fixed interval angle (e.g., $60^\circ$ steps).
*   When a child is born, it inherits an absolute angle: `parent.baseAngle + slotAngle`. The child's coordinate frame is cascaded, meaning if the parent bends, all descendants automatically rotate with it.

---

## 5. Guide to Reading and Modifying the Code

When you explore the files, look for these markers to guide your reading:
*   **`// Phase 1 / Phase 2 / Phase 3`**: Comments highlighting where systems were added or modified chronologically.
*   **`// ── STEP X ────────────────`**: Step-by-step markers inside `simulation.js` matching the lifecycle tick sequence.
*   **Getters and Setters (`node.js`)**: Look at `get sizeRatio()`, `get sugarRatio()`, and `getWaterPotential()` to see how biological properties are normalized to `0..1` values for simple rule evaluations.

If you want to customize behavior:
1.  **To change physics rules:** Edit `computePhysics()` in `simulation.js`.
2.  **To add new rule variables:** Add them to the getters in `node.js` and update `compileCondition()` in `genome.js`.
3.  **To add new actions:** Update `compileAction()` in `genome.js`.
