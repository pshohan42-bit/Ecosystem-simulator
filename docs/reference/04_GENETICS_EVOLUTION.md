# 04 - Genetics, Evolution, Species

## 1. The pipeline rule engine (16 fixed slots)
Per genome: 16 pipelines as parallel typed arrays plus a 32-bit `activeFlags` mask (see 02 sec 3.2). One pipeline means:

```
IF   traits[epiTrait] >= epiThreshold            // "epigenetic" tissue filter, continuous
AND  sensor1 OP1 threshold1
AND  sensor2 OP2 threshold2
THEN action(targetSlot, traitBias[8])
```
Evaluated top-to-bottom per node per tick (`simulation.js:486`). Semantics that matter for design:
- **Priority = index.** The first matching GROW/DETACH/DIE/STORE stops evaluation (`break`); a GROW whose target slot is already in `firedSlots` is skipped and evaluation continues.
- **Only one growth request per node per tick**, and one bud under construction at a time per node (rule pass is skipped while `activeBuildSlot` is set).
- "OR" is expressed by duplicating pipelines; there is no NOT, no arithmetic, no memory, no inter-pipeline state.
- Tissue specialization is not stored: the epigenetic gate reads the node's own trait vector, which was fixed at birth from the parent's `traitBias`. So "developmental program" = which trait mixes a parent emits into which slots under which conditions.
- All sensors are normalized 0..1 and compared strictly (`<`, `>`). Thresholds are 0..1 (mutation clamps them).
- Sensors: own state (sugar, water, age, size, stress, attached), local environment (light, water, nutrient), `SENSOR_ALWAYS`, and 8 received-signal channels (from directly connected neighbors only). See the mislabeling and broken sensors in 02 sec 3.1 and 07.

### Actions
| Action | Behavior in code |
|---|---|
| GROW (0) | Request a bud in `targetSlot` with child trait vector `traitBias[row]`; actual spawn in step 8 after maturity + cost + free space |
| DETACH (1) | Intended to sever from parent; calls `detachNodeFromParent`, which does not exist -> no-op. Real detachment occurs through connector decay/snap or parent decomposition |
| STORE (2) | Sets `wantsToGrow=false` (cancels lower-priority growth) |
| DIE (3) | `alive=false` |
| ADJUST_PROPERTY (4) | Placeholder, does nothing (`Node.sizeCapMod` exists but is never written) |

## 2. The default program (all 5 species share it)
Active pipelines from `DEFAULT_SEED_BOOK` (`seed_creator.js:28-45`), sensor numbers per 02:

| # | Gate | Conditions | Action | Bias (dominant) | Meaning |
|---|---|---|---|---|---|
| 0 | seed>=0.4 | attached>0 AND size>0.8 | DETACH | - | (no-op, see above) |
| 1 | seed>=0.4 | attached<1 AND `SIG_ROOT`(=Storage channel)<0.5 | GROW slot1 | Root 1.0 | germinate a root |
| 2 | seed>=0.4 | attached<1 AND `SIG_PHOTO`<0.05 | GROW slot2 | Photo 0.8 | cotyledon leaf |
| 3 | seed>=0.4 | attached<1 AND sugar>0.6 | GROW slot3 | Branch 0.7 | stem once resources allow |
| 4 | branch>=0.4 | `SIG_PHOTO`<0.8 AND sugar>0.25 | GROW slot4 | Photo 0.8 | lateral leaf |
| 5 | branch>=0.4 | age>0.4 AND sugar>0.6 | GROW slot2 | Seed 0.5 | seed pod (reproduction) |
| 6 | branch>=0.4 | `SIG_BRANCH`<0.9 AND sugar>0.7 | GROW slot3 | Branch 0.7 | climb |
| 7 | branch>=0.2 | water<0.5 AND `SIG_ROOT`(Storage)<0.4 | GROW slot1 | Root 1.0 | emergency root |
| 8 | branch>=0.2 | water<0.5 AND `SIG_ROOT`(Storage)<0.4 | GROW slot5 | Root 1.0 | emergency root |
Pipelines 9-15 are inactive duplicates of 0-6. Species differ by seed `traits` and `genomeParams` (conductivities, transpiration, maxAge, maturity threshold), not by logic. `Rapid Weed`: `maxAge` 8000 but `SENSOR_AGE` normalizes by `globalParams[0]` (28000) not the species `maxAge`, and Branch `getMaxAge = 8000*1.6 = 12800` while rule 5 needs age > 0.4*28000 = 11200: reproduction window is tiny (inferred from code; not run).

Legacy generator `createCreepingVineGenome()` (`genome.js:138`) hardcodes the same 7-pipeline idea in code but is never called.

## 3. Mutation (`mutation.js`)
Trigger: only when a **seed-type bud completes** (`bias[6] > 0.30`) and `Math.random() < mutationRate (0.25)` and `MutationEngine.config.enabled`. Vegetative buds always share the parent genome by reference.

`mutateGenome(parent)` -> `parent.clone()` then:
1. `mutateGlobalParams`: multiplicative uniform drift `delta = (rand-0.5)*2*paramDriftRate(0.08)*value`, clamped: maxAge 10k-60k (rounded), sizeMaturity 0.2-0.95, hydraulic 0.2-2.5, sugarCond 0.2-2.5, transp 0.0008-0.02, canalization 0.008-0.10, connDecay 0.0002-0.005, metabolicRate 0.5-2.0. **Effect in engine**: only `globalParams[7]` (metabolic multiplier), `[2]` and `[5]` (flat penalty) and `[0]` (age sensor scale) are read; the rest are inert.
2. `signalEmissionRate` clamp 0.4-2.5; `signalDecayRate` 0.005-0.04 (both do affect signals).
3. `globalTraitWeights`: Gaussian drift (sigma `traitDriftRate 0.04`), renormalized to sum 1 - **never read by the engine**.
4. `mutatePipelines`:
   - gene duplication: prob 0.02 per event, copy pipeline `src` over `dst` (incl. active bit and bias row)
   - per pipeline every event: `probBitFlip 0.05` toggle active bit (pseudogenization/reactivation); Gaussian drift (sigma `thresholdDriftRate 0.05`, clamp 0..1) of `epiThreshold, threshold1, threshold2` **every event, unconditionally**; sensor swap prob 0.05 each (uniform over 0..17, so mutants can pick the broken env sensors 15/16); operator flip prob 0.10; action swap prob 0.02 over {GROW, DETACH, STORE, DIE} (so DIE is reachable); `targetSlot` random 0..5 with prob 0.05; `traitBias` row re-perturbed and renormalized **every event for all 16 rows** (rows of zeros become random positive vectors, though inactive/unused rows have no effect unless activated by bit-flip).
   - Not mutated: `epiTrait`, `slotFiringOrder`, `sizeMaturityThreshold` as a loose prop, seed-book physiological props (lost at clone anyway).
5. Offspring traits: `MutationEngine.mutateTraits(bias, traitDriftRate)`. The mutated seed's trait vector then determines whether its gates (`epiTrait 6 >= 0.4`) still pass.
6. Mutation log: `generateMutationDiffLog` returns a constant string ("Continuous Mathematical Drift Applied"); there is no real diff.

UI knobs (`ui.js:756-819`): enable toggle, mutation rate, trait drift sigma work. "Rule Mutation Chance" and stored `ruleMutationChance` refer to a config key that does not exist (dead; label shows NaN%). "Base Lifespan" sets `Genome.prototype.maxAge` and `config.baseLifespan` (which nothing reads).

## 4. Reproduction and dispersal
1. Parent Branch-gated pipeline 5 requests a seed pod in slot 2 (`bias[6] = 0.5`).
2. Step 8 builds it slowly (`seedBuildRate 0.005`, cost x3, 200+ ticks); the pod starts at size 2 with 45% of parent's (capped) pools and grows on the parent (its max size `dot(sizeCap)` ~ 17 for the default seed traits).
3. The pod is a one-way sink for water and sugar. The rule-based `DETACH` (pipeline 0) doesn't execute. In practice the pod separates when its connector thickness decays to 0 after it saturates (no flow), or when tension snaps it, or when the parent decomposes (`detachNode(child,false)`, no fling) - **inferred; verify at runtime**.
4. On detach it is flung 70-110 px/tick initial speed (see 03), becomes a free node; with `IS_ATTACHED == 0` pipelines 1-3 germinate root, leaf and stem in the seed's own slots.
5. Free seeds live x3 `maxAge` while unparented.

## 5. Species / phylogeny (`species_tree.js`)
- Species id: `Genome.speciesId`. Seed-Book seeds use the config `id`; mutants get `parent_<5 random chars>` and `parentSpeciesId` (`simulation.js:934`).
- Registration: at mutation (`registerSpecies`), and lazily in `updateLivingCounts` (every 10 ticks) for unknown ids. Founder init at load is skipped due to script order (see 01).
- `updateLivingCounts` counts living **nodes** (not organisms) per clade, marks clade extinct after `birthTick+60` with zero living nodes. `totalEverBorn` is never updated.
- `getStatistics`: totals, dominant clade, Shannon H' and Simpson index over node counts.
- Speciation is by event, not similarity: any mutated seed is a new clade even if the drift is tiny; there is no clustering, no distance metric, and no fitness accounting.
- Tree layout: recursive subtree-width layout (32 px per leaf, 85 px per level), drawn on a private 2D canvas with pan/zoom, hover/click, double-click focuses a living member in the world, filter all/living/extinct, search.
- Display names/icons only for `creeping_liana` and a few legacy ids; other species show their id/name from config.

## 6. Seed library / presets
- 5 defaults (`seed_creator.js:15-171`): Creeping Tendril Vine (`creeping_liana`), Deep Root Anchor, Strangling Canopy, Desert Creeper, Rapid Weed. All start with size 6 and full pools; differ by traits and `genomeParams` (e.g. Desert Creeper maturity 0.98, transpiration 0.0005, maxAge 40000; Rapid Weed maxAge 8000, canalization 0.08, decay 0.005; Strangling Canopy sugarConductivity 1.2, transpiration 0.005).
- Persistence: `ecosystem_seed_book_v33` in localStorage; first load writes defaults. Actions: select/spawn/edit/duplicate/delete (custom only), save-as vs override modal, reset defaults, export/import JSON (array or single object with `name` and `traits`).
- Editor tabs: Seed Book, Universal Constants (constants cards / 8x8 matrix / JSON), Genome Parameters (trait sliders, size/water/sugar, 6 conductivity/rate sliders, signal arrays, slot firing order, visual pipeline cards), Final Genome JSON (two-way).
- Pipeline editor limits: sensor dropdown offers only 9 sensors (ALWAYS, IS_ATTACHED, SIZE, AGE, WATER, SUGAR, SIG_PHOTO, SIG_BRANCH, SIG_ROOT); no env/stress/other signal sensors; DIE/STORE selectable. `formatRuleInPlainEnglish`, "+ Add Rule" and "New Species" still use the deleted AST format (`instructionRules`), so a brand-new species has **no pipelines** and does nothing.
