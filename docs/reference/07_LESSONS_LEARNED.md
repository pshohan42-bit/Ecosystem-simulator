# 07 - Lessons Learned

Sources: `PROJECT_LOG.md` (history), code audit, `CLAUDE.md`. "Verified" = read in code; "inferred" = reasoned from code but not run.

## 1. Bugs and pitfalls that already bit the project (from `PROJECT_LOG.md`)
| Pitfall | Symptom | Resolution / lesson |
|---|---|---|
| Browser cache served stale scripts | Old `seed_creator.js` ran against new JSON shapes -> fatal errors, empty UI, black screen | Manual `?v=N` on every script tag. A rewrite should use a bundler with content hashes or ES modules with a dev server |
| localStorage shape drift | Legacy saved JSON lacked `pipelines` -> empty UI; stale saved constants shadow new defaults (`Object.assign` on load) | Repeated key bumps (`seed_book` v15 -> v33, constants v2 -> v4, weights v5). Use schema version fields + migrations, not key names |
| UI/engine enum drift | UI saved `actionType=1` for GROW while engine's `1` was DETACH -> seeds never grew | Single-source enums shared by UI and engine (the UI still hardcodes numeric sensors 0/1/4/8..13/17 in `seed_creator.js:970-992`) |
| Closure-scoped helper called globally | `syncSeedCreatorUI` ReferenceError | Exposed via `window.` hack. Use modules/classes |
| Vertex-shader `abs()` bug | Connector alpha 0 (invisible) | Moved edge math to fragment shader |
| Float texture linear filtering unsupported | Field texture sampled as zeros -> flat beige | Request `OES_texture_float_linear`, fall back to NEAREST |
| Newborn death spiral | Buds spawned with 0.05 resources, stress = 0.6*0.4+0.6*0.4 = 0.48 above old 0.45 growth block -> instantly stress-locked, or died | Iterated through 40%/60% fullness, magic 60% floor (removed), finally `stressGrowthInhibition 0.70` and endowment of 20% (vegetative) / 45% (seed) of parent pools. Lesson: coupled thresholds (stress weights x fullness x block limit) need explicit design, not tuning |
| Runaway root proliferation | Recursive root branching, plants pushed across map by springs | Added inhibitory signal rules and water gating in genome |
| Slot semantics churn | Slots reused/re-fired, 4-slot nodes missing slot 3, seeds firing repeatedly, orientation conventions changed 3 times | Settled on permanent single-use `firedSlots`, 6 slots at 60 deg, slot 0 toward parent |
| Signal 1-tick lag | Seeds queued second root before first root's inhibition arrived | Emission before propagation and immediate re-broadcast on birth (costly, see 06; actually redundant because step 2 reruns) |
| NaN angles | `NaN` baseAngle -> NaN hash indices | Guards added in physics and hash grid |
| Seeds detached before ripening / infinite seed loop | | Maturity gate + provisioning from parent reserves |
| Turgor not recomputed, species ids reused | No turgor ring; tree showed no new clades | Recompute each tick; unique ids per mutation |
| `implementation_plan.md` referenced in log | File is not in the repo | Log and repo drifted; keep plans in-repo |
| Log ordering | Entries are not strictly chronological | Follow "most recent first" convention consistently |

## 2. Latent bugs and inconsistencies found in code (verified unless stated)
1. **Sensor channel mismatch (documented in CLAUDE.md, confirmed).** `SENSOR_SIG_DEFENSE..MOTILE` (2..7) map to `receivedSignals[2..7]` whose real channels are Motile, Defense, Storage, Root, Seed, Sensing (`genome.js:9-16` vs `simulation.js:502-509`). Five of eight signal sensors are mislabeled. Default seeds use `SIG_ROOT`(4) as "root signal" but read the **Storage** channel.
2. **`ACT_DETACH` is a no-op.** `simulation.js:561` calls `detachNodeFromParent`, defined nowhere. The default seed's pipeline 0 therefore does nothing yet still `break`s evaluation. Dispersal works only through connector decay, tension snap or parent decomposition (inferred).
3. **`SENSOR_ENV_NUTRIENT` always 0** (`typeof getNutrientAt` - real function is `getNutrientsAt`, `simulation.js:518`); **`SENSOR_ENV_WATER` double-normalized** (`getWaterAt/120`, line 517). Mutation can select both (sensor swap range 0..17).
4. **Decision debugger is dead**: `nodeAudit.rules` never populated; UI expects the legacy per-rule structure (`ui.js:1178`).
5. **Genome mutation is largely cosmetic**: `globalTraitWeights` never read; `globalParams[1,3,4,6]` never read; `clone()` drops `Object.assign`-ed props (`hydraulicConductivity`, `maxAge`, `sizeMaturityThreshold`, ...) and `startingChildAllocation`, so mutants silently change physiology (revert to world defaults) in a way unrelated to the recorded mutation; mutation log is a constant string. What actually evolves: 16-pipeline thresholds/sensors/operators/actions/target slots/trait biases, signal rates/decays, and the three `globalParams` used by the metabolic penalty and age sensor.
6. **Universal sliders inert for some constants**: `baseRespirationRate, growthRate, growthSugarCost, growthWaterCost, deathStressThreshold, decompositionRate` are shadowed by `Genome` constructor own-properties (`genome.js:64-69` vs `node.js:244`, `simulation.js:726-734`). Conversely conductivity/transpiration/canalization/decay sliders affect only mutants/tools, not Seed-Book seeds.
7. **Nutrient cycle is cosmetic**: nutrients regen, diffuse and are deposited by decay but `consumeNutrients` is never called; nothing needs them.
8. **No canopy shading**: light depends only on time and cloud shadow, so density never limits photosynthesis; competition is only physical crowding and shared soil water.
9. **Mass not conserved**: decomposition returns 1% of released pools (`soilReturnEfficiency 0.01`); respiration subtracts equal water and sugar without a floor (negative pools possible, unclamped at `simulation.js:629-630`).
10. **Crowding units mismatch** (inferred): growth block compares raw `crowdingDensity` (accumulates 3x per tick) to 0.5 while the stress blend normalizes by iteration count; parent-child pairs may count as crowding for short-connector tissues.
11. **Rapid Weed and other maxAge species** are internally inconsistent because `SENSOR_AGE` normalizes by `globalParams[0]` (28000) not the species `maxAge` (inferred impact in 04).
12. **UI leftovers**: "New Species" button, "+ Add Rule", `formatRuleInPlainEnglish`, and seed-card "Rules: N" use `instructionRules` (deleted AST), so new species have no pipelines; "Rule Mutation Chance" slider is bound to a non-existent config key (NaN%); "Base Lifespan" writes `Genome.prototype.maxAge`, an accidental global hook.
13. **Script-order trap**: `SpeciesRegistry.init()` runs before `DEFAULT_SEED_BOOK` exists (skipped); `SIGNAL_COLORS`, `TRAIT_COLORS`, `SpeciesRegistry.traitColors` are three different palettes.
14. **Duplicate/dead code**: two `get sizeRatio()` in `Node`; `Node.getTraitWeights()` fallback matrix differs from `WorldGenome`; `isDetached` never true; `createCreepingVineGenome()`, `getRootOrganism()`, `queryRadius()`, `consumeNutrients()`, `SIDEBAR_W`, `Genome.color`, `totalEverBorn`, `Node.sizeCapMod`, `ACT_ADJUST_PROPERTY` are unused; `apply_5_seeds.js` / `insert_seeds.js` are one-shot generators; `seedDef.waterFrac/sugarFrac` ignored (pools forced full, `simulation.js:36-37`); Seed Book stores 7 inactive duplicate pipelines per species.
15. **Global event handler clobbering**: drag helper and species-tree assign `document.onmousemove` / `window.onmousemove` (last writer wins).
16. **Environment sliders reset the world**: changing water/nutrient scale/contrast re-runs `initFields()` and overwrites current soil state.
17. **Documentation staleness**: `Readme.md`, `codebase_guide.md`, `rules_architecture.md` describe the deleted AST rule vocabulary; `action_plan.md` says mutation is a stub and lists 8 seeds (there are 5); `performance_optimizations.md` still lists the 16,000-`rect` field draw as open.
18. **Nondeterminism**: `Math.random` in mutation (16 uses), spawning/fling (13), p5 `random` for clouds; cloud motion uses wall-clock `deltaTime`; ticks per frame vary with speed multiplier. Only terrain uses a fixed seed (`noiseSeed(137)`). No reproducible runs or replays.

## 3. Design decisions that worked (keep the idea)
- **One entity type + trait vector**: uniform code path; specialization is emergent; simple to render, inspect and mutate.
- **Universal physics matrix vs evolvable genome**: prevents metabolic cheating and makes balancing a data problem (`traitWeights` + metadata-driven constants UI with min/max/step).
- **Passive gradient transport + canalization/decay**: water/sugar flow follows potential gradients, and connectors thicken/sever with use, giving emergent vascular structure and natural dispersal without scripts.
- **Radial slot clock + single-use slots + maturity gate + multi-tick bud cost**: gives ordered, inspectable development and avoids growth explosions.
- **Fixed-size pipeline table with bitflags**: mutation-safe (no structure changes), cheap to evaluate, easy to serialize; "OR" via duplicate pipelines; gene duplication/pseudogenization map to trivial array operations.
- **Spawn in a separate pass**; snapshot count so newborns do not act the same tick.
- **Spatial hash for collisions, picking and free-space checks.**
- **Instanced WebGL2 rendering with SDF nodes; GPU-shaded fields.**
- **Inspector with per-tick audit for the selected node** (concept is right; implementation regressed).
- **Data-driven editors** (constants from definitions, JSON round-trip, import/export).

## 4. Design decisions that did not work
- **Runtime-editable everything via global `WorldGenome` + localStorage**: makes results depend on stale browser state and hides bugs (e.g. inert sliders).
- **Two sources of truth for parameters** (`genome.prop` vs `globalParams[]` vs `WorldGenome.constants`) with fallback chains repeated ~30 times inline.
- **Sensors referencing channel indices by a second numbering** instead of trait indices.
- **Signals as one-hop trait mixing** rather than a real morphogen field: "range" and "decay" are nearly meaningless beyond neighbors; no gradients over distance in the plant.
- **Stress-coupled growth gating with hand-tuned thresholds**: caused most of the newborn-death iterations.
- **Species = mutation event**, no phylogenetic similarity, produces a cladogram explosion at 25% mutation rate.
- **Sequential in-place transport/physics** (order-dependent results, hard to reason about or parallelize).
- **String-templated UI with global state** and per-frame `innerHTML`.
- **AST-to-bitflag migration left half done** (UI, debugger, docs).
- **Fixed `slotFiringOrder` fallback**: a blocked target slot silently redirects growth to other slots.

## 5. Technical debt summary
No modules, no tests, no schema/versioning, magic numbers duplicated (`0.4` seed threshold in 8+ places, `0.30` bias threshold, `0.95` maturity, `0.35` physical-stress block repeated 3x), `typeof X !== 'undefined'` guards everywhere due to load-order coupling, undeclared ad-hoc node fields, unbounded `nodes` array with O(N) splices, duplicated stress/blocked logic in steps 6, 7, 8 and the audit.

## 6. What a rewrite should keep vs change
Keep (concepts): single-entity trait model, universal-physics-vs-genome split, trait-weight dot-product capacities, gradient transport + canalization, radial slots and single-use budding, fixed pipeline table with epigenetic gate, mutation operators (drift, duplication, bit-flip), seed pod as one-way sink, spawn-after-update, spatial hash, instanced rendering, decision audit, data-driven constant definitions.

Change: one parameter source of truth with typed schema and versioned persistence; shared enums generated for engine + UI; seeded PRNG and fixed timestep; explicit adjacency (`parent`, fixed-degree child slots) instead of object graph; SoA data layout; Jacobi/double-buffered updates with explicit conservation; real morphogen/signal model (or drop the pretence); light with shading if competition matters; either use nutrients or remove them; species by genotype distance; tests around invariants (resource conservation, slot lock, determinism); build system with modules; UI as thin view over state.
