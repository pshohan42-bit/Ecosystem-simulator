# 02 - Data Models

Trait index order used everywhere for traits, `receivedSignals`, `traitWeights` columns and `traitBias`:
`0 Photo, 1 Branch, 2 Motile, 3 Defense, 4 Storage, 5 Root, 6 Seed, 7 Sensing`.

## 1. WorldGenome (`world_genome.js`)

### 1.1 traitWeights matrix (lines 7-16, persisted key `..._v5`)
Each node property = dot(node.traits, row). Columns follow the trait order above.

| Property | Photo | Branch | Motile | Defense | Storage | Root | Seed | Sensing |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| sizeCap | 35 | 16 | 14 | 14 | 22 | 14 | 12 | 10 |
| waterCapacity (per unit size) | 5 | 6 | 5 | 5 | 50 | 20 | 15 | 5 |
| sugarCapacity (per unit size) | 5 | 6 | 5 | 5 | 50 | 15 | 35 | 5 |
| connectorLength (rest-length multiplier) | 1 | 3 | 1 | 1 | 1 | 2 | 1 | 1 |
| connectorThickness (max thickness) | 2 | 14 | 2 | 4 | 8 | 8 | 4 | 2 |
| structuralRigidity | 0.2 | 1.0 | 0.4 | 0.8 | 0.5 | 0.8 | 0.6 | 0.3 |
| meristemSlots | 6 x 8 | | | | | | | (declared; `getMeristemSlots()` hard-returns 6) |
| metabolicCost | 1.5 | 0.4 | 2.0 | 1.0 | 0.2 | 0.8 | 0.3 | 1.0 |

Worked example: leaf traits `[0.70,0.10,0,0,0.05,0,0.05,0.05]` -> sizeCap 28.3 (my arithmetic).
`node.js:121-129` contains a *different* hardcoded fallback matrix (e.g. sizeCap Photo 40, meristemSlots all zero except Branch) used only if `WorldGenome` is absent - dead in practice, a drift hazard.

### 1.2 Universal constants (`UNIVERSAL_CONSTANT_DEFS`, lines 22-466; persisted key `..._v4`)
Metadata-driven (key, default, min, max, step, unit, desc) and used to auto-generate the UI. Defaults:

| Group | Key = default |
|---|---|
| Harvesting | photosynthesisEfficiency 0.015; photosynthesisWaterRatio 0.8; rootAbsorptionBase 0.05; rootAbsorptionMultiplier 2.0; transpirationRate 0.003 |
| Vascular | hydraulicConductivity 1.0; sugarConductivity 0.6; canalizationRate 0.03; connectorDecayRate 0.0008 |
| Metabolism | baseRespirationRate 0.002; deathStressThreshold 0.85; stressTurgorWeight 0.4; stressSugarWeight 0.4; stressPhysicalWeight 0.5; stressGrowthInhibition 0.70; densityCrowdingThreshold 0.50; baseLifespan 25000 |
| Growth | growthRate 0.0005; growthSugarCost 0.5; growthWaterCost 0.5; growthAreaScale 0.2; sizeMaturityThreshold 0.95; baseMeristemCost 5.0; meristemSizeScaling 0.5; meristemBuildRate 0.05; seedBuildRate 0.005; seedBuildCostMultiplier 3.0 |
| Decomposition | decompositionRate 0.005; soilReturnEfficiency 0.01 |
| Physics | damping 0.85; boundaryElasticity 0.40; distanceSpringStiffness 0.25; angularSpringStiffness 0.06; maxTensionThreshold 1.50; seedFlingSpeedMin 70; seedFlingSpeedMax 110 |

Other members: `meristemLikelihood = [0,1,0,0,1,0.8,1,0]` (line 483; per-node likelihood = max(0.15, dot), scales bud build speed); `getMeristemBuildCost(size) = baseMeristemCost + size*meristemSizeScaling` (489); `getGrowthCostMultiplier(size) = max(1, size*growthAreaScale)` (499). Load uses `Object.assign(this.constants, saved)`, so users keep stale saved values for keys whose defaults later changed (why keys were repeatedly versioned).

## 2. Node (`node.js`)
| Field | Init | Notes |
|---|---|---|
| `id` | `nextNodeId++` | |
| `x,y`, `px,py` | pos, pos | Verlet current / previous |
| `baseAngle` | directionAngle or -PI/2 | recomputed each physics iteration for nodes with a parent |
| `age` | 0 | ticks |
| `alive` | true | |
| `genome` | ref | shared with siblings |
| `traits` | Array(8) | fixed at birth, sum ~1 |
| `generation`, `mutationLog[]` | | |
| `size` | 2.0 if has parent else 12.0 | **radius in world px**; overridden for seeds/children |
| `turgor`, `stress` | 1.0, 0 | turgor = water/waterCap |
| `water`, `sugar` | 0 if parent else full capacity | |
| `waterDelta`, `sugarDelta`, `connector_waterFlow`, `connector_sugarFlow`, `transpirationLoss` | 0 | per-tick diagnostics |
| `deathTick`, `decompositionProgress` | -1, 0 | |
| `emittedSignals`, `receivedSignals` | Float32Array(8) | |
| `parentNode`, `childNodes[]`, `isAnchored`, `isDetached` | | `isDetached` is effectively always false (detachNode nulls parent instead) |
| `slotIntervalAngle` | PI/3 | |
| `parentSlotIndex` | 0 or null | |
| `occupiedSlots` {slot->child}, `firedSlots` {slot->true} | {} | fired = permanent one-shot |
| `meristemBuildProgress` (0..1), `activeBuildSlot` | 0, undefined | |
| `decisionLog[]` (ring, 50), `lastDecision` | | inspector only |
| `wantsToGrow`, `growBias[8]`, `growTargetSlot`, `sizeCapMod` | | `sizeCapMod` unused (ADJUST_PROPERTY unimplemented) |
| `connector` | see below | |
| Ad-hoc fields set by physics | `compressionStrain`, `crowdingDensity`, `tensionStrain`, `physicalStress` | not declared in constructor |

Derived methods: `getSizeCap`, `getWaterCapacity = dot(waterCapacity)*size`, `getSugarCapacity`, `getMetabolicRate = baseResp*size*dot(metabolicCost)`, `getConnectorThicknessCap`, `getConnectorLengthMultiplier`, `getStructuralRigidity`, `getMeristemSlots()=6`, `getMeristemLikelihood`, `getWaterPotential = water/cap`, `getSugarPotential`, `getMaxAge`, `getConnectedNeighbors` (allocates array each call), `getRootOrganism`. There is a duplicate `get sizeRatio()` definition (lines 156 and 179; the later wins). Getter aliases `traitVascular`, `traitStructure`, `isFree`, `isAttached` are legacy/mostly unused.

`getMaxAge()` (line 203): base = `genome.maxAge` (own prop, prototype override, else `baseLifespan`); free seed with no parent x3.0; Branch>0.4 x1.6; Storage>0.4 x2.0; Root>0.4 x1.4; Photo>0.4 x2.5; else x1.0 (first match wins, in that order).

### Connector (embedded in node, `node.js:101`)
`{ directionAngle, length (unused), thickness=1.0, waterChannel:{flowRate, flowVal}, sugarChannel:{flowRate, flowVal} }`. Thickness is clamped to `[0, dot(connectorThickness)]` after the first update, grows with flow, decays with disuse, reaching 0 severs the child.

## 3. Genome (`genome.js`)

### 3.1 Enums (lines 7-42)
| Constant | Value | Reads (`simulation.js:500-521`) |
|---|---:|---|
| SENSOR_SIG_PHOTO | 0 | `receivedSignals[0]` = Photo (correct) |
| SENSOR_SIG_BRANCH | 1 | `[1]` = Branch (correct) |
| SENSOR_SIG_DEFENSE | 2 | `[2]` = actually **Motile** channel |
| SENSOR_SIG_STORAGE | 3 | `[3]` = actually **Defense** |
| SENSOR_SIG_ROOT | 4 | `[4]` = actually **Storage** |
| SENSOR_SIG_SEED | 5 | `[5]` = actually **Root** |
| SENSOR_SIG_SENSING | 6 | `[6]` = actually **Seed** |
| SENSOR_SIG_MOTILE | 7 | `[7]` = actually **Sensing** |
| SENSOR_SUGAR | 8 | sugar/max(1,cap), clamped 0..1 |
| SENSOR_WATER | 9 | water/max(1,cap) |
| SENSOR_AGE | 10 | `min(1, age / genome.globalParams[0])` (default 28000) |
| SENSOR_SIZE | 11 | `min(1, size/sizeCap)` |
| SENSOR_STRESS | 12 | `n.stress` |
| SENSOR_IS_ATTACHED | 13 | `parentNode ? 1 : 0` |
| SENSOR_ENV_LIGHT | 14 | `getLightAt` |
| SENSOR_ENV_WATER | 15 | **buggy**: `getWaterAt()` (already 0..1) divided again by `waterMaxCapacity` (120) |
| SENSOR_ENV_NUTRIENT | 16 | **broken**: calls undefined `getNutrientAt` (real name `getNutrientsAt`) -> always 0 |
| SENSOR_ALWAYS | 17 | 1.0 |
| OP_LESS_THAN / OP_GREATER_THAN | 0 / 1 | strict `<` / `>` |
| ACT_GROW / DETACH / STORE / DIE / ADJUST_PROPERTY | 0..4 | ADJUST is a stub; DETACH is a no-op (see 07) |

### 3.2 `class Genome` (line 44)
| Field | Type / size | Default |
|---|---|---|
| `speciesId` | string | "seed1" |
| `globalTraitWeights` | Float32Array(8) | all 0.125 - **never read by the engine**, only mutated |
| `color` | [r,g,b] | [100,200,100] - unused by renderer |
| `globalParams` | Float32Array(8) | [0] maxAge 28000, [1] sizeMaturityThreshold 0.95, [2] hydraulicConductivity 1.3, [3] sugarConductivity 0.7, [4] transpirationRate 0.0035, [5] canalizationRate 0.03, [6] connectorDecayRate 0.0008, [7] metabolicRate 1.0. **Read only for**: `[0]` age sensor, `[2],[5],[7]` in the flat metabolic penalty (`simulation.js:620-627`). `[1],[3],[4],[6]` are never read. |
| loose props | numbers | growthRate 0.0005, growthSugarCost 0.5, growthWaterCost 0.5, baseRespirationRate 0.002, deathStressThreshold 0.85, decompositionRate 0.005 (these *are* read by the engine as `n.genome.<name>`) |
| `signalEmissionRate` | Array(8) | [1,1.2,1,1,1,1.2,1.2,1] |
| `signalDecayRate` | Array(8) | [0.015,0.01,0.015,0.015,0.015,0.012,0.012,0.015] |
| `signalRange` | Array(8) px | [250,300,250,250,250,280,280,250] |
| `slotFiringOrder` | Array(6) | [2,4,3,1,5,0] |
| `activeFlags` | int32 bitmask | 0; bit i enables pipeline i |
| `epiTrait` | Uint8Array(16) | trait index 0..7 gating pipeline |
| `epiThreshold` | Float32Array(16) | min trait value |
| `sensor1, operator1, threshold1` | Uint8/Uint8/Float32 (16) | condition 1 |
| `sensor2, operator2, threshold2` | Uint8/Uint8/Float32 (16) | condition 2 |
| `actionType`, `targetSlot` | Uint8Array(16) | |
| `traitBias` | Float32Array(16*8) | child trait vector, row-major per pipeline |

Properties added dynamically (not in constructor): `startingChildAllocation` (seed traits; fallback child bias), and via `Object.assign(genomeParams)`: `hydraulicConductivity, sugarConductivity, transpirationRate, canalizationRate, connectorDecayRate, sizeMaturityThreshold, maxAge, signalEmissionRate, signalDecayRate, signalRange, slotFiringOrder`; also `parentSpeciesId`, `mutationLog`, `speciesConstants`/`instructionRules` (legacy, always undefined).

`clone()` (line 98) copies typed arrays, signals, firing order and a subset of loose props but **not** the `Object.assign`-ed props (`hydraulicConductivity`, `maxAge`, `sizeMaturityThreshold`, ...) **nor** `startingChildAllocation`. Mutated offspring therefore silently revert those to `WorldGenome` defaults.

## 4. Seed Book entry (JSON, `DEFAULT_SEED_BOOK`, `seed_creator.js:15`)
```
{ id, name, icon, category, author, description,
  size, waterFrac, sugarFrac,
  traits: [8],
  genomeParams: { sizeMaturityThreshold, hydraulicConductivity, sugarConductivity, transpirationRate,
                  canalizationRate, connectorDecayRate, maxAge, signalEmissionRate[8], signalDecayRate[8],
                  signalRange[8], slotFiringOrder[6] },
  pipelines: [ 16 x { active, epiTrait, epiThreshold, sensor1, operator1, threshold1,
                      sensor2, operator2, threshold2, actionType, targetSlot, traitBias[8] } ] }
```
All 5 defaults share the same 9 active pipelines (identical logic) and differ only in `traits` and `genomeParams`. Entries 9-15 are inactive duplicates of pipelines 0-6 (wasted slots).

## 5. Environment (`environment.js`)
- Constants: `TILE_SIZE 24`, `GRID_COLS 160`, `GRID_ROWS 100`, `WORLD_W 3840`, `WORLD_H 2400`, `SIDEBAR_W 320` (unused).
- Grids (arrays of row typed arrays): `waterField` (Float32, absolute units, per-cell cap = `waterMaxCapacity * hydroZoneGrid`), `nutrientField` (Float32 0..1), `hydroZoneGrid` (Float32 zone multiplier), `infiniteSpringGrid` (Uint8).
- Init (`initFields`, line 50): `noiseSeed(137)`; base = two octaves of p5 noise, `pow(base/1.35, waterContrast)` clamped 0.15..1; 5 hydro zones blended with smoothstep (NW wet x2.2 r0.26; NE dry x0.25 r0.29; SW dry x0.30 r0.28; SE wet x2.2 r0.27; center river x1.8 r0.24); 3 infinite springs (NW r0.09, center r0.08, SE r0.09 in normalized coordinates), spring zone factor >= 2.5.
- `envParams` (line 18): waterMaxCapacity 120, waterRegen 0.004, waterDiffusion 0.50, nutrientRegen 0.0001, nutrientDiffusion 0.02, daySpeed 0.00015, ambientFloor 0.08, shadowStrength 0.85, cloudSpeed 1.0, waterScale 2.5, waterContrast 1.8, nutrientScale 3.5, nutrientContrast 2.0, show* toggles.
- Clouds: 10 ellipses `{x,y,baseSpeedX 20-60,baseSpeedY -5..5,rx 250-700,ry 100-280,density 0.35-0.75}`; shadow `(1-d2)^2 * density` (max over clouds).
- Light: `getLightAt = floor + (1-floor)*daylight*(1 - shadow*shadowStrength)`; `daylight = clamp(sin(dayTime*2PI - PI/2)*0.5+0.5)`. **Light is spatially uniform except cloud shadow - no canopy shading.**
- API: `consumeWater`, `consumeNutrients` (never called), `depositNutrients`, `getWaterAt` (0..1 ratio), `getNutrientsAt`, `worldToCell`, `inBounds`.

## 6. Signals (`signals.js`)
- `SIGNAL_NAMES/SIGNAL_COLORS` in trait order. Emission `emitted[i] = traits[i] * genome.signalEmissionRate[i]`.
- Received = sum over **directly connected** neighbors (parent + non-detached children) of `neighbor.emitted[axis] * exp(-dist * decay[axis])` if `dist <= range[axis]`, clamped to 1 (`signals.js:65-122`). No multi-hop relay, no diffusion through the tissue, no memory between ticks.
- `SIGNAL_COLORS` duplicates `TRAIT_COLORS` (renderer) and `SpeciesRegistry.traitColors` (three inconsistent palettes: Motile/Storage/Sensing colors differ in `species_tree.js:32-41`).

## 7. Other structures
- `SpatialHashGrid` (`simulation.js:1115`): `cellSize 80`, `cols=ceil(W/80)=48`, `rows=30`, `buckets[]` arrays cleared with `length=0`.
- `nodeRecorder` (`ui.js:44`): 300-sample ring of water/sugar/turgor/stress/deltas/transpiration for the selected node.
- Clade object (`species_tree.js:112`): `{id, parentId, childrenIds, name, icon, generation, traits, genomeParams, instructionRules(legacy), mutationLog, birthTick, extinctionTick, isExtinct, livingCount, totalEverBorn (never updated)}`.
