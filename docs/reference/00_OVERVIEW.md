# 00 - Overview

## What it is
A browser-based, 2D, top-down artificial-life simulator of **plant-like organisms built from a single entity type, the `Node`**. There are no Leaf/Root/Stem classes: each node carries an 8-value trait vector (sums to 1.0) and its "role" (leaf, root, stem, seed pod...) is only the emergent reading of whichever trait dominates. Nodes are connected parent->child by connectors that carry water (xylem) and sugar (phloem), obey Verlet spring physics, grow by budding into 6 radial "clock" slots, and reproduce by producing seed nodes that detach, get flung away, and may carry mutated genomes.

Inspiration noted in the log: Peter Whidden's "Mote" talk (principles: no facades, decentralized dynamics, all entities are players, expressive minimal primitives). Screenshots in `inspirations/mote/`.

## Goals (as evidenced by code + log)
- Emergent morphology: form comes from local rules + resource flow, not scripted plant templates.
- Evo-devo genetics: a fixed-size table of 16 IF/AND/THEN "pipelines" per species that mutate numerically.
- Anti-cheating physics: a universal, non-evolvable `traitWeights` matrix converts traits into capacities/costs, so genomes cannot mutate free energy.
- Observability: node inspector, decision debugger (currently broken, see 07), live graphs, phylogenetic tree, editable seed library and universal constants.

## Feature list
- Environment: 160x100 tile world (24 px tiles = 3840x2400 world), noise-generated water/nutrient fields, wet/dry/river biomes, 3 infinite springs, 4-neighbor diffusion, day/night cycle, 10 drifting cloud shadows.
- Organisms: nodes with water/sugar pools, turgor, stress, age, size, anchoring, single parent connector that thickens with flow and withers with disuse.
- Physiology: photosynthesis (water-coupled), respiration, root absorption, transpiration, passive gradient-based water/sugar transport, canalization/decay, stress death, decomposition returning water/nutrients to soil.
- Physics: Verlet integration, 3-iteration constraint solver (collision repulsion via spatial hash, distance springs with snap, angular restoration springs), no gravity.
- Development: 6 radial meristem slots per node, multi-tick bud construction, permanent one-shot slot firing, maturity gating, seed pods that ripen on the parent.
- Signals: 8-channel emission/propagation between directly connected nodes with exponential distance decay.
- Genetics: 16 bitflag-gated pipelines (epigenetic trait filter + 2 sensor conditions + action), mutation (drift, duplication, pseudogenization, sensor/op/action swaps), per-species IDs.
- Species tracking: clade registry, cladogram canvas, Shannon/Simpson indices, "locate in world".
- Tools/UI: select/drag, create, delete tools; speed 0.5x-10x, pause, step; Seed Book (5 default species, search/filter, duplicate, import/export JSON); universal constants editor (36 sliders + 8x8 matrix + JSON); final-genome JSON editor; node inspector with graph; environment/mutation sliders persisted in localStorage.

## File map (line counts from `wc -l`)
| File | Lines | Responsibility |
|---|---:|---|
| `index.html` | 1015 | Layout, inline CSS bits, error overlay, sidebar panels, floating windows, script tags with `?v=N` cache-busters (p5 1.9.0 from cdnjs) |
| `style.css` | 1324 | Dark glassmorphism theme, panels, inspector, seed book, tree UI |
| `world_genome.js` | 588 | Universal trait-weight matrix, 36 universal constants (metadata-driven), localStorage persistence, cost helpers |
| `environment.js` | 301 | Grid constants, fields, day/night, clouds, diffusion, sampling API |
| `node.js` | 355 | `Node` class (state + trait-weighted getters) |
| `genome.js` | 235 | Sensor/operator/action enums, `Genome` SoA class, `createCreepingVineGenome()` (unused) |
| `signals.js` | 144 | Signal emission, one-hop propagation, dominant-signal helper |
| `simulation.js` | 1589 | Global state, spawning, transport, transpiration, connectors, decomposition, genome interpreter, `updateSimulation()`, `SpatialHashGrid`, `computePhysics()`, test chain |
| `renderer.js` | 1149 | Camera globals, GLSL shaders, instanced WebGL2 draw, p5 2D overlays, 2D fallback |
| `mutation.js` | 155 | `MutationEngine` config + genome mutation |
| `species_tree.js` | 1070 | `SpeciesRegistry`, cladogram canvas, stats, detail panel |
| `ui.js` | 1411 | Draggable windows, node recorder + graph, sidebar wiring, inspector (metrics + debugger), HUD |
| `seed_creator.js` | 1649 | `DEFAULT_SEED_BOOK`, `createGenomeFromConfig`, Seed Book workspace, universal editor, pipeline editor, JSON editor |
| `app.js` | 336 | p5 `setup()/draw()`, tool interaction, camera pan/zoom |
| `apply_5_seeds.js`, `insert_seeds.js` | 131 / 127 | One-off Node scripts that generated/inserted the default seeds into `seed_creator.js` (not loaded by the page) |
| Docs | - | `CLAUDE.md` (accurate), `PROJECT_LOG.md` (history), `performance_optimizations.md` (partly obsolete), `Readme.md`, `codebase_guide.md`, `rules_architecture.md`, `action_plan.md` (stale) |

About 8,980 lines of JS in the 12 loaded modules (~418 KB including the two helper scripts).

## Tech stack
- p5.js 1.9.0 (CDN) for the main loop, mouse/wheel events, 2D overlay canvas and helpers (`noise`, `constrain`, `nf`, ...).
- Raw WebGL2 (instanced quads + SDF fragment shaders) on a second canvas beneath the p5 canvas.
- Plain ES5/ES6 classic scripts, globals everywhere, no modules/bundler/tests/lint.
- Google Fonts (Outfit, JetBrains Mono). `localStorage` for persistence.

## Current state / maturity
- Working prototype at "Version 2 minimum" (HEAD). Large uncommitted diffs in `renderer.js`, `simulation.js`, `seed_creator.js`, `ui.js`, `world_genome.js`, `app.js`, `index.html`, `style.css`.
- The engine rewrite to the 16-pipeline bitflag genome is done, but the surrounding code is only partly migrated: the decision debugger shows no rules, the "New Species" button and "Add Rule" button still emit the legacy AST format, `ACT_DETACH` is a no-op (calls an undefined function), two sensors are broken, mutation of most physiological parameters is inert (see 07).
- No automated tests, no CI, no seeded RNG, no save/load of world state (only settings and seed library).
- Verification approach was manual: load the page and watch the error overlay.
