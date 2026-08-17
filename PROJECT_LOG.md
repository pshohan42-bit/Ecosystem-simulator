# Ecosystem Simulator — Project Log

Cellular, biophysical ecosystem simulator modeling plants and cellular organisms with 8-trait metabolic matrices, Verlet spring physics, fluid transport (xylem/phloem), and genetic developmental rule engines.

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
