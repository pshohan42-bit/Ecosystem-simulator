# Ecosystem Simulator — Project Log

Cellular, biophysical ecosystem simulator modeling plants and cellular organisms with 8-trait metabolic matrices, Verlet spring physics, fluid transport (xylem/phloem), and genetic developmental rule engines.

## [2026-09-09 10:31]
- Did: Enabled `OES_texture_float_linear` in `renderer.js` with fallback filtering, bound `TEXTURE0`/`u_fieldTex`, smoothed biome transitions in `FIELD_FS`, fixed the `VAL` button text in `ui.js`, and bumped cache-busters to `renderer.js?v=12` and `ui.js?v=6`.
- Why: WebGL2 requires `OES_texture_float_linear` for `LINEAR` sampling of `RGBA32F` textures; without it texture completeness failed and sampled as zeros, rendering the background flat sandy beige rather than hydrological water.
- Next: Await user feedback.

## [2026-09-08 23:34]
- Did: Reduced distance spring stiffness to 0.25 (from 0.50) and angular joint stiffness to 0.06 (from 0.15) across `world_genome.js` and `simulation.js`, bumped constants storage key to `v4`, and updated `index.html` cache-busters to `v7`.
- Why: User requested reduced stiffness and angular stiffness for natural, organic swaying and flexible branch bending while maintaining structural stability.
- Next: Await user feedback.

## [2026-09-08 23:23]
- Did: Fixed `syncSeedCreatorUI` ReferenceError in `seed_creator.js` by checking `window.syncSeedCreatorUI` in `setActiveSeed`, and bumped cache-buster in `index.html` to `v10`.
- Why: `syncSeedCreatorUI` is declared inside `initSeedCreatorWorkspace()` closure, causing direct calls outside that scope to throw an uncaught ReferenceError when clicking seed cards.
- Next: Await user feedback.

## [2026-09-08 22:44]
- Did: Fixed connector rendering in `renderer.js` by moving `abs()` edge distance calculation to the fragment shader, increasing minimum screen thickness to 2.0px, and re-enabling animated water/sugar flow particles.
- Why: Vertex shader evaluated `abs(a_vertex.x) * 2.0` on all vertices to 1.0, causing the fragment shader to interpolate 1.0 everywhere and output alpha = 0 (100% transparent).
- Next: Verify connector rendering with the user.

## [2026-09-08 22:26]
- Did: Implemented Phase 1 WebGL2 instanced rendering engine in `renderer.js`, configured dual-layer canvas architecture in `index.html`/`style.css`, and hooked viewport management in `app.js`.
- Why: Achieve 50x-100x hardware-accelerated rendering throughput (60 FPS at 15,000+ ticks with multi-plant ecosystems) while retaining full 2D interactivity.
- Next: Await user feedback and proceed to Phase 2 (Environment GPU compute / fluid diffusion shaders).

## [2026-09-08 17:51]
- Did: Formulated and documented Phase 1 WebGL2 Instanced Rendering architecture in implementation_plan.md.
- Why: Comply with user directive to specify implementation steps before modifying code and prepare GPU transition for 100x rendering speedup.
- Next: Await user approval to execute Phase 1 WebGL2 renderer implementation.

## [2026-08-19 02:42]
- Did: Removed the "magical" 60% minimum capacity endowment from newborn organs, returning to proportional physical scaling. Increased the global fallback and UI default of `stressGrowthInhibition` from 0.45 to 0.70. Bumped cache-busters and localStorage keys to `v3` to enforce this.
- Why: User requested `maxGrowthStress = 0.70` and pointed out that because storage capacity scales linearly with organ physical size, an organ naturally has a tiny absolute storage when young, meaning it requires less absolute sugar to reach a "healthy" unstressed fullness ratio. A 0.70 stress limit allows young buds to start growing on proportional natural resources without needing a magically inflated starting reservoir.

## [2026-08-19 02:37]
- Did: Increased guaranteed starting fullness of newborn organs from 40% to 60%, and reverted their physical size back to 1.0.
- Why: 40% fullness caused exactly 48% metabolic stress `(0.6 starvation * 0.4 weight) + (0.6 dehydration * 0.4 weight) = 0.48`. Because the hardcoded `maxGrowthStress` limit is `0.45`, every newborn leaf was instantly "stress locked" and physically blocked from growing. 60% fullness reduces initial stress to 32%, allowing growth to commence.

## [2026-08-19 02:32]
- Did: Forced starting seeds to spawn with 100% full capacity regardless of config. Increased the starting physical size of newborn vegetative buds to `Math.max(2.0, 10% of size cap)` and guaranteed they spawn with 40% capacity fullness.
- Why: Leaves were spawning at `size=1.0` (too small to photosynthesize meaningfully) and with insufficient sugar, causing them to immediately stall and fail to grow. Starting seeds were also not always initializing fully resourced.

## [2026-08-19 02:27]
- Did: Fixed vegetative buds dying instantly of stress by dynamically provisioning them with 20-40% of their parent's water/sugar. Activated two new pipelines in `DEFAULT_SEED_BOOK` to grow roots on slots 1 and 5 when water drops below 0.5 and root signals are low.
- Why: Vegetative buds were receiving fixed tiny amounts (0.05) of sugar/water, causing instant starvation/dehydration stress. Emergency root rules were added to help plants survive dry spells.

## [2026-08-19 02:23]
- Did: Added node `turgor` continuous recalculation to `simulation.js` metabolism loop and generated unique `speciesId`s for mutated offspring seeds.
- Why: The visual turgor ring wasn't rendering because node water capacity wasn't recalculating into turgor every tick, and the Species Tree UI wasn't registering new evolutionary clades because mutated children were reusing their parent's exact ID.

## [2026-08-19 02:13]
- Did: Fixed mismatched pipeline enumeration values between `seed_creator.js` UI and `genome.js` constants, updated `DEFAULT_SEED_BOOK`, and bumped cache-busters/localStorage to `v4`/`v28`.
- Why: The UI was saving `actionType=1` for GROW, but the engine treated `1` as DETACH, so seeds never grew anything.
- Next: Await user verification of the working simulation.

## [2026-08-19 02:00]
- Did: Added `?v=4` cache-busters to all script tags in `index.html` and changed `createSeedNodeFromDef` to use the dynamic `createGenomeFromConfig`.
- Why: Aggressive browser caching was causing old versions of `seed_creator.js` and `simulation.js` to run against the new JSON default structures, throwing fatal runtime errors and displaying empty UI cards or black screens.

## [2026-08-19 01:46]
- Did: Bumped local storage key from `v26` to `v27`.
- Why: Prevent cached legacy JSON configurations (which lacked the `pipelines` array) from loading on refresh, which resulted in an empty UI pipeline view.

## [2026-08-19 01:42]
- Did: Overhauled the Seed Creator UI to support the new 16-pipeline SoA engine architecture, including sliders for signal parameters.
- Why: Transition away from the deprecated dynamic AST rules to ensure the UI correctly exposes the fixed Pipeline array layout.
- Next: Await user testing or new feature requests.

## [2026-08-17 19:43]
- Did: Initialized project log and diagnosed root anchoring timing and bud slot firing / rule execution behavior.
- Why: Comply with agent logging rules and prepare resolution for root maturation anchoring and slot re-firing behavior.

## [2026-08-17 19:47]
- Did: Updated PROJECT_LOG.md noting user instruction to hold on git commits.
- Why: User requested not to commit at this stage.

## [2026-08-17 20:03]
- Did: Implemented multi-meristem rule evaluation with concurrent active bud construction and added environmental water level checks for root branching.
- Why: Prevent rule engine preemption so all valid rules evaluate, while curbing uncontrolled root sprawl by gating root growth on low local environmental moisture.

## [2026-08-17 20:11]
- Did: Reverted multi-meristem evaluation to strict single-bud growth with priority preemption, reordered preset rules to prioritize seed reproduction, and added Up/Down priority reorder buttons in the Seed Creator UI.
- Why: User requested top-to-bottom rule prioritization so high-value reproductive actions evaluate first before vegetative growth consumes growth slots.

## [2026-08-17 20:35]
- Did: Fixed runaway root proliferation by adding root signal feedback inhibition (`signal[root] < 0.35`) across all presets, bumped seed library storage to v15, and ensured preset sync on load.
- Why: Roots lacked morphogen signal caps and depleted soil moisture as they drank, causing recursive root branching cascades pushed across the canvas by Verlet spring physics.

## [2026-08-17 20:40]
- Did: Clarified "Ready" vs "Executed" status and added rich contextual diagnostics (Slots Full, Maturing, Building, Prioritized) to the Genetic Rules Reasoner.
- Why: Distinguish when rule conditions pass vs when growth action is delayed by bud construction, slot saturation, or higher-priority rules.

## [2026-08-17 20:48]
- Did: Fixed UI reference crash (`inspectedNode` -> `n`), guarded angular physics against `NaN` baseAngle propagation, and hardened SpatialHashGrid against corrupted coordinates.
- Why: Selecting nodes with standby rules threw `ReferenceError: inspectedNode is not defined`, while unbound angular joint calculations produced `NaN` bucket indexing.

## [2026-08-17 20:54]
- Did: Added live Radial Meristem Slots breakdown to the Node Inspector and added photo signal gating (`signal[photo] < 0.25`) to Canopy Tree preset leaves.
- Why: Fully saturated mature branches with all slots occupied were unable to spawn seeds because earlier uncapped leaf rules consumed all available radial clock slots.

## [2026-08-17 21:07]
- Did: Unlocked all currently unoccupied slots (`!occupiedSlots[s]`), responsive maturity thresholds, and updated default rules to user's 0.02 signal-driven developmental logic.
- Why: Slots were permanently blocked by legacy `firedSlots` flags and strict 75% size maturity gates even when physically open.

## [2026-08-17 21:12]
- Did: Fixed slot selection fallback so search candidates cover all valid radial indices 0..totalSlots-1 (including Slot #3).
- Why: 4-slot nodes targeted by 6-slot rules (e.g. Slot #5) failed to grow because Slot #3 was omitted from the firing order array.

## [2026-08-17 21:20]
- Did: Provisioned seed payload directly from parent energy reserves, required mature ripening (`sizeRatio > 0.80, sugarRatio > 0.65`) before detachment, and fixed slot breakdown UI.
- Why: Seeds detached before ripening while parents retained surplus energy without spending payload reserves, causing infinite rapid-fire seed loop and false "Slot Spent" indicators.

## [2026-08-17 21:40]
- Did: Enforced permanent `firedSlots` non-reuse lock and reordered genome rules so vegetative branch expansion evaluates before terminal seed reproduction.
- Why: Comply with user directive that slots cannot be reused and vegetative plant architecture must grow before seeds are produced.

## [2026-08-19 01:20]
- Did: Modified Pipeline 3 in `genome.js` to explicitly require `SENSOR_IS_ATTACHED < 1.0`.
- Why: Prevent seeds from growing a stem (and thus climbing) while they are still attached to the mother plant, ensuring they wait until detachment (via Pipeline 0).

## [2026-08-19 01:15]
- Did: Modified `computeWaterFlow` and `computeSugarFlow` in `simulation.js` to prevent `Child -> Parent` flow when the child is a Seed (`traits[6] > 0.4`).
- Why: User requested that seeds act as a one-way parasitic sink, refusing to return sugar/water back to the mother plant even if she is dying of starvation/dehydration.

## [2026-08-19 01:11]
- Did: Increased max lifespan multiplier for leaves (traits[0] > 0.4) from 0.9x to 2.5x in `node.js`.
- Why: User requested a longer life span for leaves, as they were turning over too quickly during the initial growth spurt.

## [2026-08-19 00:58]
- Did: Fixed a slot fallback bug in `evaluateNodeGenetics` where a pipeline would repeatedly fire if its target slot was already full, causing infinite roots.
- Why: Pipeline requests were ignoring `n.firedSlots`, causing Step 8 to fallback and fill every empty slot on the node.
- Did: Refactored the hardcoded `createCreepingVineGenome` to use a 7-pipeline structure (Root -> Leaf -> Branch -> Climb/Leaves/Seed).
- Why: The user requested the seed to grow a root and leaf first, and only sprout a stem once resources are adequate.

## [2026-08-17 21:46]
- Did: Updated Node Inspector to display spent slots with `🔒 Spent` badge and presented the full Creeping Tendril Vine genome.
- Why: Give user visual confirmation of permanently spent slots and provide transparency into Creeping Tendril genetic rules.

## [2026-08-17 21:50]
- Did: Added live Plain English rule explanation boxes beneath every rule card in the Seed Creator UI.
- Why: Provide intuitive, natural-language biological meaning for all conditions and actions so users immediately understand their genome program.

## [2026-08-17 22:06]
- Did: Updated Spawn Seed to strictly spawn user-specified quantities of only the selected seed species, added Random Seeds spawner with quantity input, and added Clear Seeds & Clear All controls.
- Why: Comply with user directive for precise single-species spawning, random multi-species population seeding, and instant world cleanup.

## [2026-08-17 22:10]
- Did: Cleaned Seed Book library to retain exclusively the Creeping Tendril Vine species, bumped library storage key to v20, and compiled technical specification of its instruction rules.
- Why: Comply with user directive to remove all other presets and focus simulation entirely on Creeping Tendril Vine developmental genetics.

## [2026-08-17 22:24]
- Did: Updated Rule 2 root signal threshold to < 0.50, added Rule 3 for free seed photosynthetic leaf growth (`photo signal < 0.02`), and bumped storage to v21.
- Why: Comply with user directive for early germination root sensitivity and primary cotyledon leaf emergence from free seeds.

## [2026-08-17 22:29]
- Did: Eliminated 1-tick signal propagation lag by ordering signal emission before propagation and broadcasting newborn organ signals immediately upon bud completion.
- Why: Prevent seeds from queueing a second root bud before newly spawned roots broadcast inhibitory signals to their parent.

## [2026-08-17 22:43]
- Did: Redesigned meristem radial slot system to user clock convention: Slot 0 = 6 o'clock (Parent Connection), Slot 1 = 8 o'clock (Lower-L), Slot 2 = 10 o'clock (Upper-L), Slot 3 = 12 o'clock (Forward Apical), Slot 4 = 2 o'clock (Upper-R), Slot 5 = 4 o'clock (Lower-R).
- Why: Comply with user directive for intuitive, biologically grounded clock-face radial branching orientation.

## [2026-08-17 23:12]
- Did: Fixed slot angular interval to exactly 60 degrees (`Math.PI / 3`) across all node types and added '+ Add Condition' and '+ Add Action' buttons inside rule cards in the Seed Creator UI.
- Why: Trait weighting previously degraded root/leaf slot counts to 4 slots (90 degrees), and user requested in-card condition editing.

## [2026-08-17 23:57]
- Did: Updated Creeping Tendril Vine default genome to user JSON spec (storage v23), added auto-saving for Universal Laws (v5 trait weights / v2 constants), added complete LocalStorage persistence for right sidebar controls.
- Why: Comply with user directives for custom default seed, universal laws persistence, and persistent sidebar UI state.

## [2026-08-18 00:00]
- Did: Coupled photosynthesis sugar creation to water consumption (`photosynthesisWaterRatio = 0.8`), configured Save Seed to replace existing seeds in-place by ID, and removed whole-plant meristem concurrency restriction.
- Why: Comply with user directives for biochemical water stoichiometry during sugar production, preventing duplicate seed creation on save, and allowing independent per-node meristem growth.

## [2026-08-18 00:08]
- Did: Implemented physical stress and density metrics (interpenetration compression, neighbor crowding, connector tension), integrated physical stress into cell stress and mortality (`deathStressThreshold = 0.85`), inhibited physical cell growth and meristem budding under high physical stress/crowding or spatial obstruction, and surfaced live metrics in the Node Inspector.
- Why: Comply with user directive that physical stress and overcrowding inhibit growth, contribute to cumulative cell stress, and cause cell death under critical stress levels.

## [2026-08-18 01:10]
- Did: Enforced permanent `firedSlots` locking immediately on activation and preserved across detachment/decay, removed default override bug to ensure complete Seed Book persistence across reloads (storage v24), and added explicit 'Override Current' vs 'Save as New' choices in the Save Seed modal.
- Why: Prevent spent slots from being unfired, guarantee user-saved species are never overwritten by defaults on reload, and give users clear control over updating vs cloning seeds.

## [2026-08-18 01:33]
- Did: Enforced strict parent node full physical maturity (`size >= sizeCap * 0.95`) before allowing meristem budding across Step 7, Step 8, and diagnostics (removed early 3.5/detached size bypasses; updated default threshold to 0.95 in genome, world laws, and seed book v25).
- Why: Comply with user directive that parent nodes must reach full physical maturity before spawning new meristems.

## [2026-08-18 01:56]
- Did: Added user 'Tree' species blueprint into default Seed Book presets (storage v26) and removed the zoom-in debug text overlay displaying water potential and node metrics on the canvas.
- Why: Comply with user directives to include Tree species in default library and clean up canvas visual clarity on zoom.

## [2026-08-18 02:01]
- Did: Removed the soil tile water/nutrient numerical value text overlay on zoom (`showFieldValues: false`), added deliberate long-duration seed pod synthesis (`seedBuildRate: 0.005`, `seedBuildCostMultiplier: 3.0`), and spawned attached seeds as small embryonic pods (`size = 2.0`) that must mature on the parent before detaching.
- Why: Comply with user directives to eliminate water value text overlays and make seed development a substantial, long-term biological investment.

## [2026-08-18 02:09]
- Did: Fixed startup crash by removing trailing syntax bracket in `renderer.js`, and eliminated all meristem cancellation/decay code paths so an active meristem bud stays locked and merely pauses when resources are depleted until sugar/water recover.
- Why: Comply with user directives to resolve initial crash and enforce that fired meristems can never be cancelled under low resources.

## [2026-08-18 18:10]
- Did: Reviewed the full Mote presentation transcript and 12 architecture screenshots.
- Why: Study Peter Whidden's design principles (No Facades, Decentralized Dynamics, All Entities are Players, Expressive Minimal Primitives, coupled gas/scent diffusion grids) for ecosystem simulation design.

## [2026-08-18 23:07]
- Did: Finalized architectural design for the "Generic Pipeline Pool" (Bitflag / SoA) engine refactor, updated action_plan.md, and created implementation_plan.md.
- Why: Comply with user directive to pivot away from brittle AST rules toward high-performance, evo-devo style continuous pipeline genetics, and push changes to a new git branch.

## [2026-08-18 23:25]
- Did: Established that moving to flat SoA (Structure of Arrays) guarantees massive CPU JIT performance gains (monomorphism, cache locality, zero GC).
- Why: User requested clarification on performance gains and GPU feasibility (Math is GPU-friendly, dynamic growth memory is not).

## [2026-08-18 23:35]
- Did: Clarified design distinction between Universal Physical Laws (e.g., Photosynthesis, Water Absorption) and Genetic Developmental Actions (Growth, Detachment, Storage).
- Why: Ensure the genetic engine only dictates "Evo-Devo" tissue construction, while physics universally govern metabolism based on resulting traits.

## [2026-08-18 23:45]
- Did: Defined mathematical mutation operations: Continuous Drift (Threshold, Target, TraitBias), Gene Duplication (copying arrays), and Pseudogenization (flipping bitflags off).
- Why: Define how open-ended evolution will operate smoothly on raw numbers without breaking the engine.

## [2026-08-18 23:49]
- Did: Confirmed that "OR" logic emerges natively by activating multiple parallel pipelines targeting the same action, keeping pipelines restricted to a strict 2-condition AND gate.
- Why: Avoid branching logic (`if/else`) inside the Uber-Function and force evolutionary robustness.
## [2026-08-19 00:18]
- Did: Discarded fixed Tissue Gates in favor of a Continuous Epigenetic Filter (`epiTrait`, `epiThreshold`), mapped 8 internal signals and ENV inputs, and translated Creeping Tendril Vine AST to Bitflag.
- Why: Comply with user directive to retain continuous, open-ended biological traits without hardcoded boundaries while proving the Bitflag model's logic completeness.

## [2026-08-19 00:38]
- Did: Finalized engine boundaries: added `globalParams` (Lifespan, Conductivity, Metabolism) to enforce species-wide constraints, mandated `[0.0, 1.0]` normalization for all sensors, established metabolic sugar penalties for high conductivity, and separated UI rewrite into Phase 2.
- Why: Comply with user directives to ensure physical properties respect biological tradeoffs, protect the mutation engine from scaling errors, and mitigate UI-related risks during physics integration.

## [2026-08-19 00:39]
- Did: Entered Execution Phase. Began rewriting `genome.js` to replace the AST rule compiler with the SoA `GenomeData` struct and Enums.
- Why: User gave final approval to begin Phase 1 backend implementation.
