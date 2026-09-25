# 08 - Assessment

## 1. What the project is good at
- **A coherent core idea, implemented end to end**: one entity type, trait-budget specialization, universal physics matrix, resource transport with canalization, radial development, seed dispersal, mutation, phylogeny - all present in ~9k lines and running.
- **Emergent behavior with low code**: vascular thickening/severing, seed pods as sinks, crowding suppressing growth, spring-driven layout come from a handful of local rules.
- **Genome representation is mutation-friendly**: a fixed 16-row table of small integers/floats with a bitmask needs no structural mutation logic. This is the most reusable idea in the repo.
- **Good observability for a prototype**: inspector, live graph, tree of species, editable constants and species, JSON round-trips.
- **Visual pipeline is sound**: WebGL2 instanced nodes/connectors, GPU-shaded environment, readable encodings (trait color, turgor ring, sugar core, flow dots).
- **Rapid iteration**: no build, instant reload; the project log shows fast design turnover.

## 2. Weaknesses
- **Correctness debt in the genetic layer** (see 07 sec 2): mislabeled sensors, no-op DETACH, broken env sensors, inert mutation targets, clone dropping physiology, dead debugger. The behavior users see is partly determined by bugs (e.g. dispersal by connector decay).
- **Parameter sprawl**: three parameter sources with silent fallbacks; some sliders are inert; persisted browser state can change results.
- **Unclear model semantics**: signals are neighbor-only; light has no shading; nutrients unused; mass not conserved; transport is order-dependent; crowding definition mixes parent/child adjacency with competition. Ecology (competition, succession) therefore has few real drivers besides water and physical space.
- **Engineering hygiene**: globals, load-order coupling, no modules/tests/types, per-frame DOM rebuilds, object-graph data (references, dictionaries), allocation in hot loops, nondeterministic RNG, no world persistence.
- **Half-finished migration** from AST rules to pipelines (UI/docs/debugger) and heavily stale documentation.
- **Performance untested at scale**: physical growth gating and node radii (2-35 px in a 3840x2400 world) mean the model can hold on the order of thousands of full-size nodes; behavior at 10^4-10^5 was never measured.

## 3. Extensibility limits (hard-coded assumptions)
| Assumption | Where | Consequence |
|---|---|---|
| Exactly 8 traits | `traits[8]`, weights rows, signals, `traitBias` stride 8, UI palettes, `Float32Array(8)` | Adding a trait touches engine, UI, seeds, palettes, genome layout; Motile/Defense/Sensing are defined but have no behavior except weights and signal emission |
| Exactly 16 pipelines, 2 conditions, AND only | `genome.js`, mutation loops `16`, `1 << i` (int32 mask limits to 32) | No richer logic (no OR/NOT, arithmetic, memory, more than 2 sensors); evolution can only re-tune, not invent new mechanisms |
| 18 sensors, 5 actions (2 unimplemented) | `genome.js` | Sensors cannot see neighbors' state, soil beyond own tile, or gradients (only 8 received channels) |
| 6 radial slots, 60 degrees | `Node.getMeristemSlots()`, `getSlotIntervalAngle()` hardcoded | 2D planar architecture only; matrix column `meristemSlots` is ignored |
| Child trait vector comes only from `traitBias` | step 8 | No differentiation from position/signals during growth; no cell division/growth-dependent specialization, all determined at bud time |
| 2D only, no gravity, no ground | `computePhysics` | "Up" has no meaning; no light directionality, no wind, no herbivores/animals (traits Motile/Defense unused) |
| Single-parent tree topology | `parentNode`/`childNodes` | No fusion/grafting or networks; tools can create cycles or >5 children unsafely |
| One global world, one grid resolution, fixed 3840x2400 | `environment.js` | Scale-up needs coordinated change in world size, hash size, node scale |
| Physics constants global | `WorldGenome` | No per-region conditions except water zones |
| Speciation by event | mutation | Phylogeny is not meaningful for analysis |
| Real time tied to frames | `app.js` | No reproducible runs, headless mode or replay |
| No seeded RNG | `Math.random` | No deterministic tests |
| Persistence only for settings | localStorage | Cannot save/load worlds |

## 4. Recommendation: rewrite vs continue
**Recommendation: rewrite (a clean-slate new implementation), carrying over the concepts and the data (constants, default seeds), not the code.**

Reasoning:
1. **The valuable part is the model, and the model is small.** The transferable content is: trait-weight matrix, resource pools + gradient transport + canalization, slot-based budding, pipeline table, mutation operators, and default parameter values - roughly the contents of `world_genome.js`, `node.js`, `genome.js`, `mutation.js` and the core of `simulation.js` (~2,000 lines of essential logic). These are documented here and can be re-expressed faster than they can be refactored out of the current structure.
2. **Continuing means fixing structure before features.** To make the current code a trustworthy base you must first remove the global-state/load-order coupling, unify parameter sources, finish the AST-to-pipeline migration in UI, repair sensors/detach/debugger, add determinism and tests. That is most of a rewrite of every file anyway, while preserving the object-graph data layout that limits scale.
3. **The stated direction (very large populations, GPU-side simulation) conflicts with the current data model.** Object references, per-node dictionaries, in-place sequential updates and dynamic arrays all need replacing (see `09_GPU_PORT_NOTES.md`). The rendering layer is the only part already shaped for GPU use.
4. **Risk is manageable**: the current build is a working oracle. Its constants and default species can be used to check the new implementation qualitatively (e.g. a seed grows root, leaf, stem; pods disperse), even if bit-for-bit equivalence is impossible.

What to do instead of "continue": keep the repo as a behavioral reference; port constants and species JSON; freeze it. If a *short-term* playable demo of the current design is needed, the minimum-effort fixes are: define `detachNodeFromParent` (or implement DETACH as `detachNode(n, true)`), fix sensor numbering, fix `getNutrientsAt`/env-water normalization, populate the debugger or hide the tab, and copy all loose genome props in `clone()`.

## 5. Suggested priorities for the new design
1. Decide the invariants first (resource conservation, discrete topology limits: parent + <=5 children, deterministic update order/semantics) and write tests for them.
2. Define genome as a versioned schema shared by engine and UI; keep the pipeline-table idea but consider a richer condition set only if evolution needs it.
3. Make competition real (shading/light occlusion or soil sharing, nutrient dependence) or drop those features.
4. Use a seeded PRNG and fixed timestep from day one; separate simulation from presentation.
5. Choose data layout for scale immediately (flat SoA with index-based adjacency); see `09`.
6. Define a real morphogen/signal model or cut signals; the current one-hop mixing is too weak to justify the 8-channel machinery.
