# 01 - Architecture

## 1. Shape of the system
A single-threaded, single-page app. p5.js drives a `draw()` loop at the display rate; each frame it advances the environment, runs N simulation ticks, updates DOM HUD/inspector, and renders. All code shares the global scope (classic `<script>` tags), so **script order is the dependency graph** (`index.html:1002-1013`).

```
index.html
  p5.min.js (CDN)
  world_genome.js?v=7   WorldGenome (constants, traitWeights)      no deps
  environment.js?v=5    grids, day/night, clouds, sampling          uses p5 noise/constrain
  node.js?v=5           class Node                                  reads WorldGenome, WORLD_W/H
  genome.js?v=5         SENSOR_/OP_/ACT_ consts, class Genome
  signals.js?v=5        emit/propagate 8 channels
  simulation.js?v=7     engine + SpatialHashGrid + physics          uses all above
  renderer.js?v=12      camera globals, WebGL2, overlays            uses nodes, envParams, SpatialHashGrid
  mutation.js?v=5       MutationEngine
  species_tree.js?v=5   SpeciesRegistry + tree UI (self-inits on DOMContentLoaded)
  ui.js?v=6             sidebar/inspector/graphs/HUD, simSpeedMultiplier
  seed_creator.js?v=10  DEFAULT_SEED_BOOK, createGenomeFromConfig, Seed Book UI
  app.js?v=9            setup(), draw(), input
```
Forward references are resolved lazily at call time with `typeof X !== 'undefined'` guards (very common, see `simulation.js` passim). Example: `species_tree.js:1062` calls `SpeciesRegistry.init()` only `if (typeof DEFAULT_SEED_BOOK !== 'undefined')`, but `seed_creator.js` loads later, so that init is effectively skipped and founder clades are registered lazily by `updateLivingCounts` instead.

## 2. Two-tier design: universal physics vs evolvable genome
```
            +---------------------------------------------+
            |  WorldGenome (world_genome.js)  - NOT evolvable |
            |   traitWeights[8 props][8 traits]               |
            |   constants{36 rates/thresholds}                |
            |   meristemLikelihood[8]                         |
            +----------------------+----------------------+
                                   | dot(traits, weights) -> capacities, costs, rigidity
                                   v
   Genome (per species, shared BY REFERENCE by all nodes of a plant)   Node (per segment)
   - 16 pipelines (SoA typed arrays)  --evaluated per node-->  traits[8] fixed at birth
   - globalParams[8], signal arrays                            water,sugar,size,stress,age...
   - slotFiringOrder                                           connector to parent
```
- The genome decides only **development** (what to grow, where, what trait mix the child gets, when to detach/die).
- Physics/metabolism (photosynthesis, respiration, transport, stress) are universal and read only the node's trait vector + `WorldGenome`.
- **Actual coupling is looser than the design suggests**: many per-genome parameters are read as ad-hoc properties (`n.genome.hydraulicConductivity`, `.maxAge`, `.sizeMaturityThreshold`, ...) copied by `Object.assign(g, config.genomeParams)` in `createGenomeFromConfig` (`seed_creator.js:187`), falling back to `WorldGenome.constants`. The typed `globalParams` array is mostly decorative (see 02, 07).

## 3. Main loop (`app.js:36-86`)
```
draw()  (p5, ~60 Hz)
 |- clear() overlay canvas (if WebGL ok)
 |- updateEnvironment(dt, tickMult)     tickMult = paused ? 0 : simSpeedMultiplier
 |- if !paused:
 |     speed < 1  -> one tick every round(1/speed) frames
 |     speed >= 1 -> loop `speed` times: updateSimulation()
 |- updateHUD()   (FPS, tick, node count, inspector re-render, tree refresh every 15 ticks, graph)
 |- push(); translate(cam); scale(zoom)
 |     drawFields()     WebGL: upload 160x100 float texture + 1 quad
 |     border rect      (p5 2D)
 |     drawNodes()      WebGL instanced connectors + nodes, then p5 2D overlays
 |- pop()
```
Time model: **1 tick per frame at 1x** (frame-rate coupled, no fixed timestep). Environment (day cycle, regen, diffusion) advances once per frame scaled by the speed multiplier, so it stays roughly in lockstep with ticks; clouds move by real `dt` and are not tied to ticks. Day length = `1/daySpeed` frames = 1/0.00015 = ~6,667 frames at 1x.

## 4. Global state (all `let`/`const` globals)
| Global | Defined | Meaning |
|---|---|---|
| `nodes` (Array<Node>) | `simulation.js:13` | Master list of living and decomposing nodes (AoS of objects) |
| `simTickCount`, `simIsPaused`, `totalNodes`, `seedNode` | `simulation.js:10-14` | Clock, pause, HUD count, first seed |
| `nextNodeId` | `node.js:10` | Monotonic id counter (reset manually in reset paths) |
| `waterField`, `nutrientField`, `hydroZoneGrid`, `infiniteSpringGrid` | `environment.js:12-15` | Arrays of `Float32Array`/`Uint8Array` rows |
| `envParams`, `dayTime`, `clouds` | `environment.js:18,44,47` | Tunables, time of day, cloud list |
| `WorldGenome` | `world_genome.js:474` | Universal physics (mutable via UI, persisted) |
| `MutationEngine.config` | `mutation.js:8` | Mutation rates |
| `SpeciesRegistry` | `species_tree.js:8` | Phylogeny |
| `SpatialHashGrid` | `simulation.js:1115` | Rebuilt during physics; reused for picking |
| `camX/camY/camZoom`, `gl`, GL programs/buffers | `renderer.js:14-56` | View + GPU handles |
| `selectedNode`, `draggedNode`, `currentToolMode`, `creationState` | `app.js:92-96` | Interaction state |
| `simSpeedMultiplier`, `isInspectorPinned`, `lastSelectedNode`, `nodeRecorder` | `ui.js:5-44` | UI state |
| `seedBookLibrary`, `activeSeedId`, `customSeedConfig` | `seed_creator.js:174-177` | Species library and working copy |

## 5. Data flow
```
Seed Book JSON (seedBookLibrary[i])
   |  createGenomeFromConfig()  -> Genome (16 SoA pipelines, genomeParams copied as props)
   |  createSeedNodeFromDef()   -> Node (traits, size, full water/sugar)
   v
nodes[] --- updateSimulation() each tick ---> mutate node state, spawn/kill nodes
   |                                      \-> waterField/nutrientField (root uptake, decomposition)
   |                                       \-> MutationEngine (at seed birth, 25%) -> new Genome + SpeciesRegistry entry
   v
renderer (reads nodes + fields each frame)      ui.js (reads nodes/selectedNode each frame)
```
Environment -> node: `getLightAt/getWaterAt` sampled per node; `consumeWater` on root uptake. Node -> environment: decomposition returns water and "nutrient salts". Nutrients are never consumed (see 07).

## 6. Genome/instance relationships
- All nodes of one plant share **one `Genome` object reference** (`new Node(cx, cy, childGenome, ...)`, `simulation.js:958`). Mutation happens only when a seed-type child is born: `MutationEngine.mutateGenome` clones and perturbs, then the seed's plant (its descendants) carry the new genome.
- Species identity = `genome.speciesId` string. Each mutation event creates a *new* species id `parentId_xxxxx` (`simulation.js:934`), so every mutated offspring lineage becomes a new clade with no similarity threshold.

## 7. Persistence
`localStorage` keys: `ecosystem_universal_trait_weights_v5`, `ecosystem_universal_constants_v4` (`world_genome.js:514,522`), `ecosystem_seed_book_v33` (`seed_creator.js:225`), `ecosystem_sidebar_settings_v1` (`ui.js:331`). No world/organism save, no export of a running simulation. Bump the key when changing default shapes or old data shadows new defaults (`Object.assign` on load means stale saved values override new defaults key by key).

## 8. Rendering layering
```
#canvas-container
   canvas#webgl-canvas  (WebGL2, alpha:false)  <- fields, connectors, nodes
   canvas#main-canvas   (p5 2D, transparent)    <- bud arcs, selection ring, flow dots, signal halos, cursors
   HTML overlays: top bar, floating windows (inspector, Seed Book, species tree), sidebar
```
Camera transform is applied twice: manually in shader uniforms (`u_camera = camX, camY, camZoom`) and via p5 `translate/scale` for overlays. No devicePixelRatio handling on the GL canvas.

## 9. Diagram: one tick (see 03 for formulas)
```mermaid
flowchart TD
  A[Step 1 metabolism: age, respiration, photosynthesis, root uptake, stress] --> B[Step 2 signals: emit then propagate one hop]
  B --> C[Steps 3-4 transpiration, water flow, sugar flow, connector canalization/decay/sever]
  C --> D[Step 5.5 Verlet physics: integrate, 3x collide/spring/angle, physical stress]
  D --> E[Step 6 growth: size += rate*min sugar,water]
  E --> F[Step 7 genome pipelines: set wantsToGrow/growBias/growTargetSlot]
  F --> G[Step 8 meristem budding: pick slot, pay cost, progress, spawn child]
  G --> H[Step 9 death: stress>=threshold or age>max]
  H --> I[Step 10 decomposition: return resources, purge]
```
