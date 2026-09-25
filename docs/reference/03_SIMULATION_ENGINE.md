# 03 - Simulation Engine

All references are to `simulation.js` unless noted. One call to `updateSimulation()` (line 584) = one tick. Symbols: `n` = node, `W(n)` = `n.getWaterCapacity()`, `S(n)` = `n.getSugarCapacity()`, `dot(row)` = `sum_i n.traits[i]*row[i]`.

## 0. Which constant actually applies? (important)
Engine code uses the pattern `n.genome.<prop>` if it is a number, else `WorldGenome.constants.<prop>`. Because of how `Genome` is built:

| Parameter | Effective source for Seed-Book plants | Effective source for mutated offspring |
|---|---|---|
| baseRespirationRate, growthRate, growthSugarCost, growthWaterCost, deathStressThreshold, decompositionRate | `Genome` constructor own props (0.002, 0.0005, 0.5, 0.5, 0.85, 0.005) - **the universal sliders for these do nothing** | same (cloned) |
| hydraulicConductivity, sugarConductivity, transpirationRate, canalizationRate, connectorDecayRate, sizeMaturityThreshold, maxAge | `genomeParams` copied onto the genome | **lost in `clone()`** -> fall back to `WorldGenome.constants` (universal sliders DO apply); maxAge falls back to `Genome.prototype.maxAge` (set by the Base Lifespan slider) else `baseLifespan` |
| everything else (photosynthesis, root uptake, stress weights, growth inhibition, crowding, growthAreaScale, meristem costs/rates, seed build, soil return, all physics) | `WorldGenome.constants` | same |

## 1. Bootstrapping
- `initSimulation()` (160): pause off, tick 0, clear nodes, `SpatialHashGrid.init(3840,2400,80)`, `spawnSelectedSeeds(1,true)`.
- `createSeedNodeFromDef` (19): genome from config; traits from `seedDef.traits` (fallback `[0.10,0,0,0,0.35,0.05,0.50,0]`); `size = seedDef.size || 6`; water/sugar = fraction x capacity (in practice full: `sn.water = getWaterCapacity()` overwrites `waterFrac`); random `baseAngle`; unanchored.
- Placement: 1 seed at world center; 2-5 within +-90 px of center; >5 uniformly random with 120/140 px margins.

## 2. Tick pipeline

### Step 1 - Metabolism & collection (605-690), per living node
```
age++
resp   = baseResp(0.002) * size * dot(metabolicCost)                       // node.js:239
resp   = resp * globalParams[7] + (globalParams[2]*0.005 + globalParams[5]*0.1)   // flat per-node penalty ~= 1.3*0.005+0.03*0.1 = 0.0095
water -= resp ; sugar -= resp        // SAME amount from both, NOT clamped at 0 (can go negative)
light  = getLightAt(x,y)
potentialPhoto = traits[0] * size * light * photosynthesisEfficiency(0.015)
photo  = min(potentialPhoto, max(0,water)/photosynthesisWaterRatio(0.8))
water -= photo*0.8 ; sugar = min(S, sugar + photo)
thirst = W - water
maxGather = rootAbsorptionBase(0.05) * size * (0.0001 + traits[5]*rootAbsorptionMultiplier(2.0))
water += consumeWater(x,y, min(thirst,maxGather))   // from the tile under the node
turgor = clamp(water/max(1,W),0,1) ; sugarRatio = clamp(sugar/max(1,S),0,1)
stress = clamp( (1-turgor)*0.4 + (1-sugarRatio)*0.4 + physicalStress*0.5 , 0, 1)
```
Notes: the flat penalty is independent of size, so tiny nodes are relatively expensive. Every node (not just roots) absorbs a trickle (`0.0001` base). The `max(1, cap)` clamps mean nodes with cap < 1 read as low ratios. `physicalStress` is from the previous tick's physics.

### Step 2 - Signals (692-699; `signals.js`)
`updateAllSignalEmissions(nodes)` then `propagateAllSignals(nodes)` (see 02 sec 6). Also re-run for **all nodes** every time a child is born (step 8) so newborns' signals are visible immediately.

### Steps 3-4 - Transpiration and transport (701-705)
- `computeTranspiration` (311): `loss = min(water, traits[0] * light * transpirationRate(0.0035 seed-book / 0.003 universal) * size)`.
- `computeWaterFlow` (196) / `computeSugarFlow` (257): one pass over `nodes`; for each node with a live parent: `gradient = potential(child) - potential(parent)` where potential = pool/capacity; `flow = gradient * connector.thickness * conductivity` (hydraulic 1.3 / phloem 0.7 for the default seed). Positive = child -> parent. Seed-trait children (`traits[6] > 0.4`) never export (flow > 0 forced to 0): "parasitic sink" (lines 219, 278). Clamped by source pool and destination free capacity. Records `connector_*Flow`, `flowRate`, `flowVal` (used by canalization and renderer). This is a sequential in-place relaxation, so results depend on array order and flow is not scaled by size or length.
- `updateConnectors` (391):
```
thickness += canalizationRate(0.03) * (waterFlow + sugarFlow)
thickness -= connectorDecayRate(0.0008) * (1 - min(totalFlow,1))
thickness  = clamp(thickness, 0, dot(connectorThickness))
if thickness <= 0: detachNode(n, fling=true)
```
Initial thickness is 1.0 for every child. A saturated seed pod receiving no flow decays ~0.0008/tick -> ~1250 ticks to sever (inferred), which flings it (see detach below).

`detachNode` (336): removes from parent's `occupiedSlots/childNodes` (slot stays in `firedSlots`), optional random fling at speed `U(seedFlingSpeedMin=70, Max=110)` px/tick, angle = away from parent +- 144 deg, via Verlet `px = x - v`; then `parentNode=null`, connector zeroed. With damping 0.85 the total travel is ~`v*0.85/0.15` = 400-620 px (my arithmetic). Detached node becomes a free autonomous origin (its `SENSOR_IS_ATTACHED` becomes 0).

### Step 5.5 - Physics (`computePhysics`, 1337-1516)
1. Integrate (unanchored): `v = (x-px, y-py) * damping(0.85)`, no gravity/wind (`ax=ay=0`), `x += v`. Boundary pad `size+15`: clamp and reflect with `boundaryElasticity 0.40`. Anchored nodes: `px=x`.
2. Zero accumulators `compressionStrain, crowdingDensity, tensionStrain`.
3. Repeat **3** iterations (`constraintIterations = 3`):
   - A. Body collision: rebuild `SpatialHashGrid` (cell 80), for each pair within `1.5*(r1+r2)`: `crowdingDensity += 0.15` to both; if overlapping (`dist < r1+r2`) push apart weighted by the other's radius share `* 0.5` (unless anchored) and add `compressionStrain += overlap/max(1,size)`. Note it applies to **all** pairs including parent-child and dead nodes.
   - B. Distance springs, per node with parent: `rest = (size + parent.size + 2) * dot(connectorLength)`; `stiffness = 0.25 * dot(structuralRigidity)`; move each end by `0.5 * (dist-rest)/dist * delta * stiffness`; `tensionStrain = max(|dist-rest|/rest)`; **snap** (`detachNode(n,true)`) if `|dist-rest| > rest * maxTensionThreshold(1.5)` i.e. stretched to 2.5x.
   - C. Angular springs: for each node with a parent, `baseAngle = atan2(dy,dx) + PI - parentSlotIndex(0)*60deg` (so slot 0 points at the parent); for each occupied child slot k the target angle is `baseAngle + k*60deg`; apply tangential force `dAng * dist * 0.06 * childRigidity` to child (+) and parent (-, reaction).
4. `physicalStress = min(1, min(1,comp/3)*0.55 + min(1,crowd/3)*0.40 + min(1,tension)*0.30)`.

Slot geometry: 6 slots at 60 deg steps; `Slot 0` = 6 o'clock = toward parent; 1 = 8, 2 = 10, 3 = 12 (straight ahead, continuing away from parent), 4 = 2, 5 = 4 o'clock. Angles are in screen coordinates (y down).

### Step 6 - Physical growth (710-773)
```
blocked = physicalStress > 0.35 || crowdingDensity(raw, up to 0.15*3 per neighbor) > 0.5 || stress > stressGrowthInhibition(0.70)
if sugar>0 && water>0 && size < cap-0.01 && !blocked:
    grow  = growthRate(0.0005) * min(sugar, water)
    mult  = max(1, size * growthAreaScale(0.2))
    sugarCost = grow*0.5*mult ; waterCost = grow*0.5*mult
    if both pools cover cost: size = min(cap, size+grow); pay costs
if !anchored && traits[5] > 0.4 && size >= cap * sizeMaturityThreshold(0.95): isAnchored = true
```
Anchoring is the only way a node becomes immovable. Size never shrinks.

Inferred interaction (not verified at runtime): `crowdingDensity` raw is compared to 0.5 but each close neighbor contributes 0.45 (0.15 x 3 iterations), so two neighbors within `1.5*(r1+r2)` block growth and budding. Parent-child pairs of low-`connectorLength` tissues (rest length `(r1+r2+2)*1` < `1.5*(r1+r2)` once r1+r2 > 4) count, whereas Branch tissue (multiplier 3) does not.

### Step 7 - Genome evaluation (775-798) and interpreter (`evaluateNodeGenetics`, 486-578)
Skipped for nodes with `activeBuildSlot !== undefined` (mid-construction) and for blocked nodes (sets `wantsToGrow=false`). Otherwise `wantsToGrow=false` then, for pipeline i in 0..15 in order:
1. skip if bit i of `activeFlags` is 0
2. epigenetic gate: skip if `traits[epiTrait[i]] < epiThreshold[i]`
3. `pass1 = op1==LT ? v1 < t1 : v1 > t1`; same for condition 2 (strict inequality, sensors in 0..1; see 04)
4. Action: GROW -> if `firedSlots[targetSlot]` then `continue` (pipeline is skipped, later pipelines still tried) else set `wantsToGrow, growTargetSlot, growBias(8 floats copied from traitBias row)` and **break** (first matching GROW wins, list order = priority). DETACH (calls undefined `detachNodeFromParent` -> nothing happens but still `break`s when parent exists). DIE sets `alive=false; break`. STORE sets `wantsToGrow=false; break`. ADJUST_PROPERTY: stub.
`readSensor` is a closure re-created for every pipeline of every node every tick.

### Step 8 - Meristem budding (800-1024)
Runs over the `numCurrentNodes` snapshot so newborns don't act this tick.
```
isMature = size >= cap*sizeMaturityThreshold(0.95) || size >= cap - 0.1
skip (and clear wantsToGrow) if blocked and no build in progress
if (wantsToGrow && isMature) || building:
   if just starting: choose slot
       candidates = [growTargetSlot] + genome.slotFiringOrder + 0..5
       take first s where s != parentSlotIndex, !occupied[s], !fired[s],
            and SpatialHashGrid.findNodeAt(node + dir(baseAngle + s*60deg)*(size+2), margin 1.0) is empty
       firedSlots[s] = true immediately (permanent lock); activeBuildSlot = s
       if none found: abort (wantsToGrow=false)
   buildCost  = baseMeristemCost(5) + size*meristemSizeScaling(0.5)
   isSeed     = growBias[6] > 0.30
   buildSpeed = (isSeed ? seedBuildRate 0.005 : meristemBuildRate 0.05) * max(0.15, dot(meristemLikelihood))
   if isSeed: buildCost *= seedBuildCostMultiplier(3.0)
   tickCost = buildCost * buildSpeed
   if sugar>=tickCost && water>=tickCost: pay tickCost of EACH; progress += buildSpeed   // else just pauses, never cancels
   if progress >= 1: spawn child
```
Total cost of a bud = `buildCost` of each resource over `1/buildSpeed` ticks (branch node likelihood 1.0 -> 20 ticks vegetative, 200 ticks for a seed; leaf-dominated parents are slower because of the 0.15 floor).

Spawn: child position = parent + `dir(baseAngle + s*60deg) * (size+2)`; `childTraits = growBias` (used as-is, **not normalized**; falls back to `genome.startingChildAllocation`, else uniform 0.125). Child `size = 2.0` (seed pods also 2.0), unanchored. Provisioning: seed-trait child (`traits[6] > 0.40`) gets `min(parent.pool*0.45, child.cap*0.45)` of sugar and water; vegetative child `min(parent.pool*0.20, child.cap*0.50)`; child pool = `max(buildCost*0.1, endowment)`. Seed-birth (bias[6] > 0.30) -> mutation roll `mutationRate 0.25`; on success new genome, species id `parent_xxxxx`, mutated `bias` traits, `SpeciesRegistry.registerSpecies`. Then `parentSlot=0`, `occupiedSlots[s]=child`, children list, push into `nodes`, emit + propagate signals for all nodes. Resets build state.

### Step 9 - Death (1026-1040)
`alive=false` if `stress >= deathStressThreshold(0.85)` or (`size <= 0.8 && parentNode`, effectively never) or `age > getMaxAge()`. Starvation/dehydration/physical stress all funnel through `stress`. Dead nodes stay in `nodes`, keep physics/collisions, and stop everything else.

### Step 10 - Audit and decomposition (1042-1109)
- Inspector audit (`nodeAudit`, only for the selected/pinned node) collects metabolism/growth/meristem info and calls `recordDecision`. It never fills `nodeAudit.rules` (see 07).
- `processDecomposition` (431), backwards over `nodes`, per dead node: `waterRelease = water*decompositionRate(0.005)`, same for sugar; if > 0.001: tile water `+= release * soilReturnEfficiency(0.01)` (capped at `waterMaxCapacity`), `depositNutrients(release*0.01)`, node pool reduced by the full release (99% is destroyed - mass is not conserved). `decompositionProgress += 0.005` per tick (200 ticks). At 1.0: unlink from parent, `detachNode(child,false)` for its children (they become free roots without fling), `nodes.splice(i,1)`.
- `SpeciesRegistry.updateLivingCounts(nodes)` every 10 ticks; `nodeRecorder.update()` every tick.

## 3. Other engine facts
- Node update order = array order; children appended, so parents update before children on the next tick, but spawn order/purge (`splice`) reorders arrays over time.
- `stepSimulation()` (1521) runs one tick while paused. `spawnTestChain()` (1532) builds a hand-made 8-node plant with `new Genome()` (no pipelines, so it never grows).
- `app.js` tools bypass the engine: create tool builds `new Node` (with optional custom genome) and links via `connectNodeToParent` (sets `connector.thickness` but not rest length); delete tool detaches children with fling.

## 4. Key constants index
| Constant | Value | Location |
|---|---|---|
| Physics iterations | 3 | `simulation.js:1397` |
| Spatial cell | 80 px | `simulation.js:169`, `1116` |
| Crowd increment / proximity | +0.15 per pair / 1.5 x (r1+r2) | `simulation.js:1231-1235` |
| Physical-stress blend | 0.55 / 0.40 / 0.30 | `simulation.js:1514` |
| Growth-blocked physical stress | > 0.35 | `simulation.js:720, 787, 817` |
| Snap ratio | 1.5 (excess over rest) | `world_genome.js:433-441` |
| Spawn offset | size + 2 | `simulation.js:851, 916` |
| Seed/vegetative endowment | 45% / 20% of parent pool | `simulation.js:974, 983` |
| Seed detection (bias) | `bias[6] > 0.30` | `simulation.js:880, 925` |
| Seed detection (node) | `traits[6] > 0.40` | flows 219/278, provisioning 972, `getMaxAge` |
| Lifespan multipliers | seed x3, branch x1.6, storage x2, root x1.4, leaf x2.5 | `node.js:203-219` |
| Flat metabolic penalty | `1.3*0.005 + 0.03*0.1` | `simulation.js:625` |
| Day length | `1/0.00015` frames | `environment.js:33` |
