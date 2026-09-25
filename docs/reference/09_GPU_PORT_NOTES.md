# 09 - GPU Port Notes (for a fully GPU-resident, very-large-N rewrite)

Facts come from the current CPU code (file:line). Statements about GPU APIs are general knowledge, not from the repo. "WGSL" below means WebGPU compute; WebGL2 (what the repo uses) has no compute shaders, no storage buffers and no atomics, so a WebGL2 GPGPU port would be limited to fragment-shader passes/transform feedback and additive point-scatter blending - realistically WebGPU is the target for this design.

## 0. Summary table
| Subsystem | Current shape | GPU friendliness | Main obstacle |
|---|---|---|---|
| Node state | Array of JS objects with references | Needs redesign | Pointers, dictionaries, strings, dynamic fields |
| Signals | Gather over parent+children, double-buffered | Clean | Neighbor table; per-species rate tables |
| Connectors (canalization/decay) | Per-node elementwise | Clean | Sever = topology write |
| Water/sugar flow | Sequential in-place edge relaxation | Hard | Scatter into parents; order dependence; conservation |
| Transpiration/metabolism/growth | Per-node elementwise | Clean | Root uptake contends on soil cells |
| Verlet physics | Sequential Gauss-Seidel with pairwise writes | Medium | Symmetric writes -> Jacobi gather; hash build |
| Spatial hash | JS arrays of arrays | Hard as written | Variable-length buckets; needs counting sort |
| Genome pipeline eval | Per-node loop, 16 rows, early exits | Clean | Per-species table lookup, switch on 18 sensors |
| Budding/spawning | Sequential, `nodes.push`, per-parent slot search | Hard | Dynamic allocation, mutation creates species rows |
| Death/decomposition | Elementwise + `splice` + orphan children | Medium | Free-list, stale parent indices, soil scatter |
| Environment grids | 160x100 row arrays, 4-neighbor stencil | Clean | Node<->grid scatter contention; noise init |
| Render | CPU packs instance buffers each frame | Simplifies | Read directly from sim buffers; flow dots to shader |

## 1. Scale reality check (units)
World is 3840 x 2400 px (`environment.js:4-9`); node `size` is a radius in px (born 2.0, seeds 12 default, caps 10-35 by `sizeCap` weights, `world_genome.js:8`). Collision push-out (`simulation.js:1226-1261`) prevents overlap, and body-repulsion stiffness is fixed. Area available is ~9.2 M px^2; a radius-2 node covers ~12.6 px^2, a radius-28 node ~2,460 px^2. So the current geometry cannot hold millions of grown nodes (upper bound ~7e5 tiny nodes, ~4e3 full-size). A million-node design needs to rescale world size, node size units, the hash cell (80 px, `simulation.js:169`), and the environment grid (24 px tiles) together. Also cell occupancy is unbounded in the current hash, so a GPU version must cap or overflow-handle bucket size.

## 2. Node state
### Current layout
`class Node` (`node.js:12-108`): ~45 fields as JS object properties. GPU-hostile items:
- Object references: `parentNode`, `childNodes[]`, `occupiedSlots{slot->Node}`, `genome` (shared object), `lastDecision`, `decisionLog[]`, `mutationLog[]` (strings).
- Dictionaries: `occupiedSlots`, `firedSlots` (numeric keys, iterated with `for..in`, `simulation.js:1468`).
- Dynamic fields added later: `compressionStrain`, `crowdingDensity`, `tensionStrain`, `physicalStress`, `growBias` (Array), `growTargetSlot`.
- `Float32Array(8)` per node for `emittedSignals`/`receivedSignals` (two small allocations per node).
- Getters that recompute dot products on every call (`getWaterCapacity`, `getSizeCap`...), `typeof WorldGenome` checks per call.
- f64 numbers everywhere (JS); GPU is f32 (fine for these magnitudes: positions <= 3840, pools <= a few thousand, but the per-tick deltas ~1e-4..1e-2 against pools of 10^2-10^3 leave only ~3-5 significant digits of slack - acceptable, but accumulate error in `decompositionProgress += 0.005` and age; use u32 for age/tick counters).

### Proposed SoA (storage buffers or textures)
Persistent per node (approx. 120-130 B):
| Field | Type | Notes |
|---|---|---|
| pos (x,y), prevPos (px,py) | 4 x f32 | double-buffer if Jacobi physics (+16 B) |
| baseAngle | f32 | recomputed from parent each iteration (`simulation.js:1455-1461`), could be transient |
| size, water, sugar | 3 x f32 | |
| stress, physicalStress | 2 x f32 | `physicalStress` must persist across ticks: step 1 uses the previous tick's value (`simulation.js:664`) |
| age, deathTick/decompProgress | u32, f32 | |
| traits[8] | 8 x u8 or f16 (8-16 B) | immutable after birth; renormalize on spawn |
| speciesIdx | u32 | index into species table |
| flags | u32 | alive, anchored, isSeed-cached, wantsGrow |
| parent | i32 (-1 = none) | replaces `parentNode` |
| child[5] | 5 x i32 | slot k in 1..5 -> child index or -1; slot 0 = parent. Replaces `occupiedSlots` and `childNodes` |
| firedMask | u32 (6 bits) | replaces `firedSlots` |
| build: progress f32, activeSlot u8 | | replaces `meristemBuildProgress`, `activeBuildSlot` (`undefined` -> 0xFF) |
| growRequest | u32 (pipeline idx + slot) | replaces `growBias` copy; read bias from species table at spawn |
| connector thickness, waterFlow, sugarFlow | 3 x f32 | flows can be transient within a tick |
| generation | u32 | stats only |
Transient (recomputable): `emittedSignals` (= traits x species rates; no need to store), `receivedSignals` (8 x f32, produced then consumed in-tick), `turgor` (= water/cap), capacities (function of size).
Rough memory: 128 B x 1 M = 128 MB; x 10 M = 1.3 GB, before double buffers, spatial-hash keys, and the free list.

Design note: the radial-slot design already caps degree at 6 (parent + 5 child slots, `node.js:81-83`, `getMeristemSlots()=6`), which is exactly a fixed-degree adjacency table - the one structural feature that makes GPU gathering easy. The create tool breaks this bound (`connectNodeToParent`, `app.js:137`, unlimited children); a GPU version must forbid it.

## 3. Signals (`signals.js`)
- Emission (`signals.js:37-48`): `traits[i] * rate[i]`, elementwise, pure. Could be folded into the receive pass.
- Propagation (`signals.js:65-122`): for each node, loop over neighbors (parent + non-detached children via `getConnectedNeighbors`, `node.js:311`), 8 channels each: `if dist <= range: received += neighbor.emitted * exp(-dist*decay)`, then clamp to 1. Already double-buffered (`nextReceived`), so it is a textbook **gather**: 6 neighbor reads x 8 channels, no atomics, deterministic. Per-species `signalDecayRate/Range/EmissionRate` become lookups into the species table (24 f32).
- GPU-unfriendly bits: `getConnectedNeighbors` allocates arrays/objects per call; the engine recomputes signals for **all** nodes after every single birth (`simulation.js:1001-1009`) - redundant (step 2 reruns next tick) and would be O(N) per spawn if ported literally; drop it.
- Ordering: emit -> propagate happens before rule evaluation in the same tick (step 2 before step 7) and uses positions from the previous physics step; keep a barrier between them.

## 4. Connectors: canalization and decay (`simulation.js:391-420`)
Elementwise per child: `thickness += canalRate*flow - decay*(1-min(flow,1))`, clamp to `[0, dot(connectorThickness)]` (cap depends on traits: cache it). Clean.
Hard part: `thickness <= 0 -> detachNode` (`336-381`) writes to three places: the child (parent=-1, thickness 0, optional velocity fling via `px = x - v` using `Math.random`), the parent's `occupiedSlots`/`childNodes` (removal + `firedSlots[k]=true`), and the RNG. Formulate as: child sets its own `parent=-1` and a "severed" flag; the parent, in a later gather pass, recomputes its `child[]` entries by checking `child[k].parent == self` (gather instead of scatter), and keeps `firedMask` bit already set. Random fling needs a counter-based PRNG (hash of node id, tick).

## 5. Water and sugar flow (`simulation.js:196-301`)
Current algorithm: one loop over `nodes`; for each node with a live parent compute `flow = (Psi_child - Psi_parent) * thickness * conductivity`, clamp by source pool and destination free capacity, and **immediately** update both pools in place. Consequences:
- **Order dependence** (Gauss-Seidel): the result depends on array order and later edges see earlier edges' updates. Because newborns are appended, parents usually precede children, so effects can propagate several hops in one tick along a chain.
- **Scatter to parent**: each parent's pool is written by up to 5 children plus its own parent edge.
- Clamps are state-dependent (pool at the time), which prevents a naive parallel version from conserving mass or staying bounded: with `thickness` up to 14 and conductivity 1.3 the raw coefficient can exceed 1 per tick, and only the clamps keep it stable.
- Seed one-way rule (`traits[6] > 0.4` never exports, lines 219/278): per-edge predicate, easy.

GPU options:
1. **Jacobi/gather with per-edge antisymmetric flows**: compute each edge's flow from the previous-tick state on both ends identically (both node and neighbor recompute the same value), then `new = old - sum(out) + sum(in)` over the 6 adjacency entries. Requires a limiter so that total outflow of a node <= its pool and inflow <= free capacity (e.g. per-node scale factors computed in a first pass: `s_out = min(1, pool/sum_out)`, `s_in = min(1, free/sum_in)`; edge flow multiplied by the smaller of source `s_out` and destination `s_in`). Conserves mass but changes semantics (transport speed 1 hop/tick; deep chains need sub-steps or a tree-aware scheme).
2. **Level-synchronous / tree scans**: maintain `depth` per node; process edges by depth level (up-sweep then down-sweep) to get multi-hop transport per tick. Needs a depth array and per-level dispatch (or segmented scan), and topology changes invalidate depth.
3. **Fixed-point atomic accumulation** (`atomicAdd` on i32 with scale) to scatter into parent; deterministic only with integer arithmetic (float atomics are not in core WGSL).
Also note transpiration (`311-328`) and respiration are elementwise and come before flow in the current order; photosynthesis, respiration and root uptake (step 1) are elementwise except the soil grid access (section 12).

## 6. Verlet physics (`simulation.js:1337-1516`)
- Integration (damping 0.85, no forces, boundary reflect): elementwise, clean; anchored flag skips.
- 3 constraint iterations, each in JS in place (Gauss-Seidel):
  - **Collisions** (`_collideNodes`, 1226-1261): each pair writes to *both* nodes, mass-weighted (`n2.size/total`), and accumulates `crowdingDensity += 0.15`, `compressionStrain`. Gather form: each node loops over neighbors in 3x3 cells and applies its own half of the symmetric correction (equal to the sequential formula for isolated pairs; differs in multi-body contacts). Accumulators become per-node reductions - clean. Will converge differently; may need over-relaxation or more iterations. All nodes participate including dead ones (`decompositionProgress < 1`).
  - **Distance springs** (1408-1446): per child edge, moves both ends by half. Gather: child applies its own half using its parent's previous position; parent applies the sum of halves from its up-to-5 children (read via `child[]`). `tensionStrain` = max over edges (reduction over 6 edges). **Snap** (`|dist-rest| > rest*1.5`) detaches (topology write, see section 4) inside the loop - defer to a post-physics topology pass.
  - **Angular springs** (1450-1505): loops over the parent's `occupiedSlots` (dictionary, `for..in`) and applies equal/opposite tangential forces. Uses `p.baseAngle` recomputed *in place* from the parent's *current* (possibly already-moved) position (line 1455-1461), so the outcome is order-dependent. Gather: child computes its own force from its parent; parent sums reactions from 5 child slots. `baseAngle` also read by budding for spawn direction (`simulation.js:850,915`).
- `physicalStress` blend (`1509-1515`) is elementwise over the accumulators.
- Ping-pong buffers for positions are needed (Jacobi), roughly doubling position memory; `prevPos` for Verlet velocity remains.
- Determinism: JS is deterministic given array order; on GPU results are deterministic if reductions use fixed traversal order (cell order + sorted index), not atomics on floats.

## 7. Spatial hash and collision queries (`simulation.js:1115-1331`)
- `build` (1140): pushes node references into per-cell JS arrays (variable length), rebuilt **3x per tick** (once per constraint iteration, line 1402). `resolveCollisions` uses forward-neighbor enumeration (self + 4 forward cells) to visit each pair once - a serial-friendly trick that does *not* map to gather (each pair once means asymmetric ownership); on GPU use 3x3 cell gather per node and accept visiting each pair twice.
- GPU version: counting sort: (1) compute cell key per node, (2) histogram with `atomicAdd` (integer atomics OK), (3) exclusive prefix sum, (4) scatter node indices into sorted array (atomicAdd for slot within cell, or a stable radix sort for determinism), (5) per-cell `[start,count]`. Fixed cell size = query radius bound: current 80 px vs radii up to ~35 px (sum up to ~70): borderline; the CPU `findNodeAt` only scans a 3x3 window and misses nodes whose radius exceeds the cell (`simulation.js:1271-1302`).
- Variable-length loops per cell cause divergence; cap the per-cell scan (e.g. 32) and accept dropped contacts, or size cells to the typical density.
- `findNodeAt` is also used by budding (free-space check, `simulation.js:854`) and by picking (`app.js:199`). Picking on GPU = readback of one id or an id-buffer render pass.

## 8. Genome pipeline evaluation (`simulation.js:486-578`, `genome.js`)
Per node: loop i in 0..15; skip if bit clear; epigenetic gate (`traits[epiTrait[i]] < epiThreshold[i]`); evaluate two conditions via a 18-case sensor switch; first successful GROW/DETACH/DIE/STORE `break`s. Output: `wantsToGrow`, `growTargetSlot`, `growBias[8]` or death.
GPU mapping is straightforward: identical work shape for all nodes (16 iterations, tiny bodies), divergence only from early exit and per-species differences.
Hazards/unfriendly aspects:
- `readSensor` is a JS closure allocated per pipeline per node (`simulation.js:500`); on GPU compute an 18-entry sensor vector once per node into registers/local array (18 f32) and index it, or evaluate lazily by `switch`.
- Sensors that need the world: light (`getLightAt` loops 10 clouds + sin), soil water/nutrient (grid texel); available via texture sample and a cloud uniform array (already exists for rendering in `FIELD_FS`, `renderer.js:138`). Known-broken env sensors (02) must be fixed rather than ported.
- `SENSOR_IS_ATTACHED` = `parent >= 0`; `SENSOR_AGE` uses species `globalParams[0]`.
- Signal sensors read `receivedSignals` by index; **fix the numbering mismatch (CLAUDE.md gotcha) before encoding** or the table will bake it in.
- The rule pass is skipped for nodes mid-build (`activeBuildSlot !== undefined`) and for stress-blocked nodes (`simulation.js:781-792`), which also duplicates the blocked test in steps 6 and 8: compute one `blocked` flag per tick.
- Outputs can be compressed to a single u32 (pipeline index, target slot) and the child trait bias fetched from the species table at spawn time, avoiding a 32 B per-node copy.

### Uploading the genomes: per-species table
Per species (`Genome` fields): 16 pipelines x {epiTrait u8, epiThreshold f32, sensor1 u8, op1 u8, thr1 f32, sensor2 u8, op2 u8, thr2 f32, action u8, targetSlot u8, traitBias 8 x f32} (51 B raw) + activeFlags u32 + globalParams 8 x f32 + signalEmission/Decay/Range 24 x f32 + slotFiringOrder 6 x u8, about 1 KB raw. Suggested packing: one storage buffer of `struct Species` (or an RGBA32F/RGBA16F texture, e.g. 16 texels wide per pipeline row x species rows) with pipelines as `vec4<u32>` packed words (thresholds as f16/u8 quantized 0..1 are adequate since mutation clamps thresholds to 0..1, `mutation.js:145`), and `traitBias` as 8 x f16 (16 B). A node holds `speciesIdx`.
Issues:
- **Species table growth**: mutation creates a new species per mutation event (`simulation.js:934`), 25% of seed births. Needs a free-list with reference counting (per-species live-node counts via atomic histogram) or generational GC/compaction; index reuse must not alias live nodes.
- **Genome sharing**: today the genome is a shared object per plant; in the table model, all nodes of a plant share a `speciesIdx`, which matches.
- **Physiology stored outside the typed arrays** (`hydraulicConductivity`, `maxAge`, `sizeMaturityThreshold`, ... loose props, see 02) must be put into the table explicitly (and copied on mutation, unlike today's `clone()`).
- Mutation itself runs on GPU as "copy row + noise": needs a per-thread PRNG and Gaussian generation (`Box-Muller` used in `mutation.js:67-79`), and the gene-duplication step copies rows in the same record. It is per-species parallel but *allocation* is a serialized event; phylogeny metadata (parent id, birth tick) goes to a small append-only buffer read back to CPU periodically for the tree UI.

## 9. Budding and spawning (`simulation.js:800-1024`)
Current flow: only for nodes with `wantsToGrow && isMature` or mid-build: choose slot (candidates `[growTargetSlot] + slotFiringOrder + 0..5` via `slotsToCheck` array/`includes`), test spatial obstruction with `findNodeAt`, lock `firedSlots`, pay `tickCost` from both pools each tick, progress by `buildSpeed`, and on completion `new Node(...)`, `nodes.push(child)`, update parent's `occupiedSlots`/`childNodes`, debit parent pools (20%/45%), maybe mutate genome, register species.
GPU mapping:
- Slot selection: small bitmask scan (`fired | occupied | parentSlot`), no arrays needed. Obstruction test = hash query.
- Progress accumulation: elementwise; note it pauses without resources but never cancels (`simulation.js:903-909`).
- **Child creation is the hardest primitive**: needs a global allocator. Recommended: (1) pass marks completing buds (`progress >= 1`); (2) prefix-sum over marks to number them; (3) pop indices from a free-list stack using that offset (or an atomic counter with a bounds check); (4) each parent writes `child[slot]`, its debits, and initializes the new node record at the allocated index (unique writes, no races). If the pool is full, the bud waits (define behavior explicitly; CPU has no cap).
- Race hazards in the current order: two buds may target overlapping positions in the same tick because the hash used by `findNodeAt` is stale (built during the last physics iteration and never updated with newborns; `simulation.js:854`). Same on GPU unless spawns are staggered or a second query pass resolves conflicts.
- Newborn isolation (`numCurrentNodes` snapshot, line 803) corresponds to "new nodes become active next tick"; keep via a separate spawn pass with a barrier.
- Birth-time side effects that should be batched, not per-birth: signal re-propagation (line 1001-1009), species registration, mutation log strings (`generateMutationDiffLog` returns a constant).
- `Math.random` decides mutation and fling (`simulation.js:931`, `336-381`): use counter-based RNG keyed by (tick, node index).

## 10. Death and decomposition (`simulation.js:1026-1040`, `431-480`)
- Death test (stress >= threshold, or age > `getMaxAge()`) is elementwise. `getMaxAge` is a first-match chain of trait thresholds (`node.js:203`): branchy but trivial.
- Decomposition: per dead node, release `water*rate` to the soil cell (scatter-add, section 12) and `sugar*rate*soilEff` as nutrient; progress += `decompositionRate`. Elementwise + grid scatter.
- Purge at progress >= 1: unlink from parent and orphan children (`detachNode(child,false)`), then `nodes.splice`. GPU: mark index free (push to free-list), and let children discover a dead/free parent on their next gather and reset `parent=-1` (they already stop flowing when parent is dead, `simulation.js:201-202`). **Index reuse hazard**: if a freed index is reused by a spawn in the same tick, children still pointing at it would attach to a stranger; use generation counters or reuse only after a one-tick delay.
- The parent's `child[k]` slot of the *parent of a dead node* must also be cleared; the slot stays permanently spent via `firedMask`.
- Dead nodes keep participating in collisions and the crowding accumulators; decide whether to keep that (affects living neighbors' stress).

## 11. Growth and metabolism (steps 1 and 6)
Elementwise: respiration (`getMetabolicRate` dot product), photosynthesis (`potentialPhoto` with water coupling), stress blend, growth (`growRate*min(sugar,water)` with area-cost multiplier), anchoring test. Precompute per-species/per-node dot products once (traits immutable): `sizeCap`, `waterCap/size`, `sugarCap/size`, `metabolic multiplier`, `rigidity`, `connectorLength`, `connectorThickness cap`, `meristemLikelihood`. Ordering hazard: step 1 stress uses the previous tick's `physicalStress`, whereas steps 6-8 use the value just recomputed by step 5.5 - keep both a current and a previous value or accept a defined lag.

## 12. Environment grids (`environment.js`)
- Storage already grid-shaped: `waterField`, `nutrientField`, `hydroZoneGrid` are `Float32Array` rows, `infiniteSpringGrid` `Uint8`. The renderer already uploads them as an `RGBA32F` texture every frame (`renderer.js:578-603`); a GPU sim would keep them GPU-resident and skip the upload.
- Regen and clamp: elementwise. Diffusion (`diffuseField`, 195-232): 4-neighbor Jacobi with a copy buffer and per-cell cap - a perfect **stencil**; ping-pong textures/buffers. Springs re-pinned after diffusion (lines 178-187).
- Terrain init uses p5 `noise()` (Perlin) with `noiseSeed(137)` (`environment.js:51-118`); to reproduce terrain on GPU either upload from CPU once or reimplement the same noise. Not needed for correctness of the simulation.
- Clouds: 10 ellipses moved on the CPU by real `dt` (`environment.js:135-145`); pass as a uniform array (as `FIELD_FS` already does). Light at a node = closed form of `dayTime` and cloud shadow max (`environment.js:277-281`).
- **Node <-> grid scatter**: root uptake `consumeWater(x,y,amount)` (`environment.js:253`, called in step 1) takes `min(available, amount)` from the node's tile, first-come first-served in array order; decomposition adds water/nutrients to the tile (`simulation.js:454,461`). With many nodes per 24 px tile this is heavy contention. Options: fixed-point atomic subtract with clamp via compare-exchange loop; two-phase (accumulate requests per cell, compute a per-cell scale factor, then each node takes `request*scale`), which conserves mass but changes semantics from order-dependent to proportional sharing; or higher-resolution grid.
- Nutrients are never consumed (07) - simplest GPU port is to omit them or define a real consumer.

## 13. Order and race hazards in the current tick (summary)
| # | Hazard | Where | GPU implication |
|---|---|---|---|
| 1 | In-place sequential flow relaxation | `simulation.js:196-301` | Result depends on `nodes` order; choose Jacobi + limiter or level-synchronous scheme; expect behavior change |
| 2 | Sequential collision/spring/angle updates with pairwise writes | `1226-1261`, `1408-1505` | Convert to gather + double buffers; convergence differs |
| 3 | `baseAngle` recomputed in place from possibly already-updated positions | `1455-1461` | Compute from a consistent snapshot |
| 4 | Topology mutation (`detachNode`, `splice`, `occupiedSlots` edits) during loops over `nodes` | `391-420`, `1444`, `431-480` | Defer all topology changes to one apply pass with barriers |
| 5 | Stale spatial hash reused for spawn obstruction test | `854` | Overlapping spawns possible; add conflict resolution |
| 6 | Shared soil cell read-modify-write by many nodes | `environment.js:253`, `simulation.js:454` | Atomics or two-phase |
| 7 | `Math.random` in flings, mutation, placement | `336-381`, `931`, `mutation.js` | Counter-based PRNG |
| 8 | One-tick lag between `physicalStress` producer (5.5) and consumers (step 1 next tick, steps 6-8) | `664`, `720`, `1512` | Keep explicit double buffer |
| 9 | Per-birth re-propagation of signals and array `push` | `1001-1009`, `998` | Batch after allocation pass |
| 10 | Death by rule (`n.alive=false` in step 7) is visible immediately to later nodes in the same step in JS | `565-568` | Defined visibility: apply at end of step |
| 11 | Array order changes through `splice`, altering next tick's relaxation order | `477` | Irrelevant once order-independent |
| 12 | UI/tools mutate `nodes` between frames (drag sets `x,y`; delete; create) | `app.js:150-290` | Command buffer uploaded per frame; reset `prevPos` when teleporting |

## 14. Other GPU-unfriendly assumptions found
- Recursion: only in CPU-side UI (tree layout, `species_tree.js:270-308`) and `getRootOrganism` (iterative parent walk, `node.js:328`); the sim tick itself has no recursion, but tree-order dependence (parents before children) is implicit.
- Unbounded variable-length structures: `childNodes`, `slotsToCheck` (`simulation.js:831`), `decisionLog`, spatial buckets.
- Hidden global reads: dozens of `WorldGenome.constants.x` lookups with `typeof` guards per node per tick (`simulation.js:634-660` etc.); on GPU these become one uniform buffer read once per dispatch. Constants edited at runtime require re-upload.
- Boolean-ish sentinels in objects (`undefined` for `activeBuildSlot`, `null` for `parentSlotIndex`).
- Two different seed thresholds (`traits[6] > 0.40` per node vs `growBias[6] > 0.30` per bud) used for the same concept: unify into a per-species or per-pipeline flag before porting.
- Sorting/reduction needs for stats: species living counts (atomic histogram per species, then readback), dominant clade, Shannon index: computable from that histogram on CPU each ~10 ticks.

## 15. Rendering under a GPU sim
`drawNodes` (`renderer.js:645-798`) currently packs interleaved instance data on the CPU (10 floats per node, 9 per connector) every frame. With GPU-resident state: vertex-pull node attributes directly from the sim buffers, instance connectors by node index (child position from `pos[i]`, parent from `pos[parent[i]]`), derive color from `traits` argmax in the shader, and move animated flow dots into the connector shader (currently CPU p5 `circle()` calls, `renderer.js:865-909`). The inspector needs a targeted readback (by node id) and stats need small reductions; frustum/LOD culling matters at millions of instances (draw calls are already instanced, so the limit becomes vertex/fragment throughput and overdraw).
