# 06 - Performance

No profiling was performed for this document. Figures below marked "claim" come from `PROJECT_LOG.md` / `performance_optimizations.md`; everything else is analysis of the code.

## 1. Patterns already in place
| Pattern | Where | Notes |
|---|---|---|
| Uniform spatial hash (80 px cells, 48x30 buckets) with forward-neighbor pair enumeration | `simulation.js:1115-1262` | Replaces O(N^2) collisions; buckets recycled via `length = 0`. Claim: >150x fewer checks at 500 nodes |
| O(1)-ish picking/occupancy (`findNodeAt`, `queryRadius`) | `simulation.js:1271,1307` | Reused by mouse picking and by budding free-space test |
| Pooled signal accumulation buffer | `signals.js:70-75` | One `Float32Array`, grown 2x, `fill(0)` per tick |
| Typed arrays for genome pipelines and node signals | `genome.js`, `node.js` | Genome-level "SoA"; node-level data is still an array of objects |
| Instanced WebGL2 draw (1 draw call for all connectors, 1 for all nodes, 1 for the field) | `renderer.js` | Buffers preallocated (65,536) and doubled when full. Log claims "60 FPS at 15,000+ ticks with multi-plant ecosystems" (ambiguous unit) |
| Field shading on GPU | `FIELD_FS` | Replaced a 16,000-`rect()` per-frame loop; clouds shadowed in shader |
| Reused diffusion buffer | `environment.js:197` | Single scratch grid |
| Spawn pass separate from update pass | `simulation.js:803` | Newborns don't tick, avoiding cascades |
| Registry refresh throttled to every 10 ticks; tree UI every 15 ticks | `simulation.js:1102`, `ui.js:1397` | |

`performance_optimizations.md` item 1 (16,000 draw calls per frame) is **obsolete**: the WebGL rewrite fixed it, and the "Fallback" path still has it.

## 2. Actual per-tick cost centers (analysis)
Let N = node count.
1. **Physics**: 3 iterations x (hash rebuild O(N) + pair checks ~O(N) + spring loop O(N) + angular loop O(N with `for..in` over `occupiedSlots`)). `for (let slotIdx in p.occupiedSlots)` on plain objects with numeric-string keys and `Number()` conversion is slow-ish and allocates.
2. **Signals**: `getConnectedNeighbors()` allocates a new array plus `{node, connector}` objects per node per call; called per node every tick and again for **all nodes on every child birth**. This contradicts the "zero GC" claim; `updateAllSignalEmissions` + `propagateAllSignals` are also re-run per birth (O(N) per birth).
3. **Capacity getters**: `getWaterCapacity/getSugarCapacity/getSizeCap/...` each recompute an 8-term dot product and re-resolve `getTraitWeights()` (typeof checks) every call; they are called many times per node per tick (flows, stress, sensors, growth, physics via rigidity and length multipliers). Traits are immutable, so most of these could be cached per node (only `size` varies).
4. **Genome interpreter**: `readSensor` closure allocated per pipeline per node per tick; array literal `growBias` allocated when growth fires; sensors like `getLightAt` iterate all 10 clouds and `Math.exp/sin`.
5. **Environment**: per frame (not per tick): 16,000-cell regen loop + two 4-neighbor diffusion passes over 16,000 cells each (`diffuseField`), plus the copy to a scratch buffer per pass. Cost is per frame irrespective of node count; at 10x speed diffusion strength is scaled (`min(0.85, diffusion * mult)`) rather than repeated.
6. **Decomposition purge**: `nodes.splice(i, 1)` in a backward loop is O(N) per removal; `indexOf` on `childNodes` similar.
7. **Species counts**: O(N) every 10 ticks (cheap).

## 3. Per-frame rendering/UI cost centers
1. **Overlay flow particles**: for each living connected node, `drawConnectorFlowParticles` issues up to 24 p5 `circle()` calls (2 channels x up to 12 dots) through the p5 API every frame - almost certainly the dominant render cost as N grows; the WebGL path does not do this on GPU.
2. **Field upload**: full 160x100 RGBA32F (256 KB) `texSubImage2D` every frame plus a CPU pack loop over 16,000 cells, even when paused.
3. **Uniform lookups**: `gl.getUniformLocation` by string every frame for ~30 uniforms and 20 cloud entries (`renderer.js:606-634`); locations are not cached.
4. **Inspector re-render**: `innerHTML` rewrite of the whole panel every frame when a node is selected (documented in `performance_optimizations.md` as still open); `renderNodeGraph` also redraws every frame.
5. **Bud/selection overlays** iterate `nodes` several times per frame in JS.
6. **Node-buffer packing** allocates nothing but touches all nodes twice per frame; dominant-trait search per node per frame.
7. **DPI**: GL canvas is CSS-pixel sized (cheap, but blurry on HiDPI).

## 4. Scaling limits (inferred)
- Sim complexity is ~O(N) per tick with a heavy constant (object graph pointer chasing, allocations). With 10x speed, 10 full ticks/frame run synchronously on the main thread, so frame time = 10 x tick + render; there is no time-budgeting or catch-up cap, so a slow tick at high speed makes the UI unresponsive rather than reducing speed.
- World size is fixed at 3840x2400 with an 80 px hash; node radius up to ~28 means a node can span several cells but the collision scan only covers self + 4 forward neighbors, so large overlapping nodes farther than one cell apart are missed (radius sum > 80 px would be needed, rare).
- WebGL buffers cap growth only by memory (doubling).
- No workers, no WASM, no GPU compute. The log's Phase 2 idea ("environment GPU compute / fluid diffusion shaders") was never started.
- Growth is throttled physically (crowding block, cost model) so populations tend to stay small; the design was never stress-tested to large N in the recorded log.

## 5. Cheap wins if the design were kept
Cache per-node derived values (capacities as functions of `size`), use flat typed-array node storage or at least id-indexed arrays, replace `getConnectedNeighbors` with cached adjacency, batch flow-dot rendering in the shader, cache uniform locations, update inspector at 5-10 Hz, and cap ticks-per-frame by a time budget.
