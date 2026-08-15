// simulation.js
// ─────────────────────────────────────────────────────────────────────────────
// The Simulation Module is the engine core. It manages the global state loop,
// ticks the system clock, executes physiological resource sharing, performs
// Verlet physics integration, solves network constraints, and implements 
// growth, reproduction, and decomposition.
// ─────────────────────────────────────────────────────────────────────────────

// === GLOBAL STATE ===
let simIsPaused = false;      // Master toggle to halt/resume the simulation clock
let simTickCount = 0;         // Incremental tick counter measuring simulation time
let totalNodes = 0;           // Helper count tracking total active nodes on screen
let nodes = [];               // Master array storing all living and decomposing Node instances
let seedNode = null;          // Reference to the root/origin node of the plant structure

/**
 * Initializes/Resets the simulation, placing a single Seed Node in the center of the world.
 */
function initSimulation() {
    simIsPaused = false;
    simTickCount = 0;
    nodes = [];

    // Place the origin coordinate at the exact horizontal and vertical center of the window
    let cx = WORLD_W / 2;
    let cy = WORLD_H / 2;

    if (typeof Genome !== 'undefined' && typeof Node !== 'undefined') {
        let availableSeeds = (typeof seedBookLibrary !== 'undefined' && Array.isArray(seedBookLibrary) && seedBookLibrary.length > 0)
            ? seedBookLibrary
            : (typeof DEFAULT_SEED_BOOK !== 'undefined' ? DEFAULT_SEED_BOOK : []);

        let totalSeedsToSpawn = 20;
        let marginX = 120;
        let marginY = 140;

        for (let i = 0; i < totalSeedsToSpawn; i++) {
            let seedDef;
            let sx, sy;

            if (i === 0 && typeof customSeedConfig !== 'undefined' && customSeedConfig) {
                // First seed is the active selected seed placed near the center
                seedDef = customSeedConfig;
                sx = cx + (Math.random() - 0.5) * 60;
                sy = cy + (Math.random() - 0.5) * 60;
            } else {
                // Pick a random species from the diverse seed library
                let randIdx = (availableSeeds.length > 0) ? Math.floor(Math.random() * availableSeeds.length) : 0;
                seedDef = availableSeeds[randIdx] || {
                    id: "seed1",
                    name: "Pioneer Seed",
                    size: 6.0,
                    waterFrac: 1.0,
                    sugarFrac: 1.0,
                    traits: [0.10, 0.0, 0.0, 0.0, 0.35, 0.05, 0.50, 0.0],
                    genomeParams: {},
                    instructionRules: []
                };
                sx = marginX + Math.random() * (WORLD_W - marginX * 2);
                sy = marginY + Math.random() * (WORLD_H - marginY * 2);
            }

            let genome = new Genome(seedDef.id || "seed1", seedDef.genomeParams || {}, seedDef.instructionRules || null);
            let traits = (seedDef.traits && seedDef.traits.length === 8) ? [...seedDef.traits] : [0.10, 0.0, 0.0, 0.0, 0.35, 0.05, 0.50, 0.0];
            let seedSize = seedDef.size || 6.0;
            let waterFrac = seedDef.waterFrac !== undefined ? seedDef.waterFrac : 1.0;
            let sugarFrac = seedDef.sugarFrac !== undefined ? seedDef.sugarFrac : 1.0;

            let sn = new Node(sx, sy, genome, traits, null, Math.random() * Math.PI * 2);
            sn.isAnchored = false;
            sn.size = seedSize;
            sn.generation = 1;
            sn.mutationLog = [`🌱 Gen 1 Founder (${seedDef.name || 'Pioneer Seed'})`];

            sn.water = sn.getWaterCapacity() * waterFrac;
            sn.sugar = sn.getSugarCapacity() * sugarFrac;

            if (i === 0) seedNode = sn;
            nodes.push(sn);
        }

        if (typeof updateAllSignalEmissions === 'function') {
            updateAllSignalEmissions(nodes);
            propagateAllSignals(nodes);
        }
    }

    totalNodes = nodes.length;
}

// ─────────────────────────────────────────────────────────────────────────────
// RESOURCE TRANSPORT PHYSICS (xylem & phloem simulation)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Computes water movement using a passive hydraulic diffusion model.
 * 
 * WATER POTENTIAL GRADIENT:
 * Each node has a water potential Ψ (Psi) = water / capacity (0..1).
 * Water naturally flows down the gradient: from HIGH potential to LOW potential.
 * 
 * TRANSFER EQUATION:
 * flowAmount = (Ψ_child - Ψ_parent) * connector.thickness * hydraulicConductivity
 * 
 * FLOW DIRECTION:
 *   - Positive flow: moves from Child → Parent
 *   - Negative flow: moves from Parent → Child
 * 
 * In real plants, this represents transpiration pull moving water from roots to leaves.
 */
function computeWaterFlow() {
    // Half-edge loop: we only calculate flow through the node's OWN connector to its parent.
    // This guarantees each connection segment is evaluated exactly once, preventing double flow.
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive || !n.parentNode || n.isDetached) continue;
        if (!n.parentNode.alive) continue;

        let parent = n.parentNode;
        let connector = n.connector;

        // Calculate potential gradient
        let childPsi = n.getWaterPotential();
        let parentPsi = parent.getWaterPotential();
        let gradient = childPsi - parentPsi;

        // Flow is proportional to gradient, connection thickness, and conductivity
        let flowAmount = gradient * connector.thickness * n.genome.hydraulicConductivity;

        // Safety Clamping: prevent transferring more resources than the source has, 
        // or exceeding the target's storage capacity.
        if (flowAmount > 0) {
            // Child → Parent flow
            flowAmount = min(flowAmount, n.water);
            flowAmount = min(flowAmount, parent.getWaterCapacity() - parent.water);
        } else {
            // Parent → Child flow
            flowAmount = max(flowAmount, -parent.water);
            flowAmount = max(flowAmount, -(n.getWaterCapacity() - n.water));
        }

        // Apply physical resource transfer
        n.water -= flowAmount;
        parent.water += flowAmount;

        // Track absolute transfer rate (used to drive vascular canalization)
        let absFlow = abs(flowAmount);
        n.connector_waterFlow = absFlow;
        connector.waterChannel.flowRate = absFlow;
        connector.waterChannel.flowVal = flowAmount;
    }
}

/**
 * Computes sugar transport using a concentration gradient.
 * 
 * SUGAR POTENTIAL:
 * Represents the density concentration of sucrose: sugar / capacity.
 * Sugar diffuses from HIGH concentration (sources like photo leaves) to LOW concentration (sinks like roots).
 * 
 * In real plants, this mimics phloem transport, which distributes carbohydrates
 * built in leaves down to storage centers and roots.
 */
function computeSugarFlow() {
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive || !n.parentNode || n.isDetached) continue;
        if (!n.parentNode.alive) continue;

        let parent = n.parentNode;
        let connector = n.connector;

        // Calculate concentration gradient
        let childConc = n.getSugarPotential();
        let parentConc = parent.getSugarPotential();
        let gradient = childConc - parentConc;

        // Flow rate calculation
        let flowAmount = gradient * connector.thickness * n.genome.sugarConductivity;

        // Resource Clamping
        if (flowAmount > 0) {
            flowAmount = min(flowAmount, n.sugar);
            flowAmount = min(flowAmount, parent.getSugarCapacity() - parent.sugar);
        } else {
            flowAmount = max(flowAmount, -parent.sugar);
            flowAmount = max(flowAmount, -(n.getSugarCapacity() - n.sugar));
        }

        // Apply transfer
        n.sugar -= flowAmount;
        parent.sugar += flowAmount;

        // Track flow rates
        let absFlow = abs(flowAmount);
        n.connector_sugarFlow = absFlow;
        connector.sugarChannel.flowRate = absFlow;
        connector.sugarChannel.flowVal = flowAmount;
    }
}

/**
 * Computes water lost to atmosphere via transpiration.
 * 
 * TRANSPIRATION:
 * Evaporation creates a local deficit, lowering water potential.
 * Driven by: local light level, size, and leaf (photo) trait matrix value.
 * This deficit acts as the physical pump pulling water up through the roots.
 */
function computeTranspiration() {
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        let localLight = getLightAt(n.x, n.y);

        // transpiration = light_trait * local_light * base_transpiration_rate * node_size
        let loss = n.traits[0] * localLight * n.genome.transpirationRate * n.size;
        loss = min(loss, n.water); // clamp to actual water reserve

        n.water -= loss;
        n.transpirationLoss = loss;
    }
}

/**
 * Fully severs a node from its parent, ejecting it outward without gravity
 * and turning it into an independent autonomous root/seed node for its own plant lineage.
 * @param {Node} n 
 * @param {boolean} flingForce 
 */
function detachNode(n, flingForce = true) {
    if (!n || !n.alive) return;
    let p = n.parentNode;
    if (p) {
        // Free up slot on parent
        for (let k in p.occupiedSlots) {
            if (p.occupiedSlots[k] === n) {
                delete p.occupiedSlots[k];
            }
        }
        let idx = p.childNodes.indexOf(n);
        if (idx >= 0) p.childNodes.splice(idx, 1);

        if (flingForce) {
            let dx = n.x - p.x;
            let dy = n.y - p.y;
            // Generate a widely scattered random ejection angle biased away from parent
            let baseAngle = (dx !== 0 || dy !== 0) ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
            let randomScatter = (Math.random() - 0.5) * Math.PI * 1.6; // wide +/- 144 degree scatter
            let flingAngle = baseAngle + randomScatter;

            // Ultra-high launch speed (70 - 110 px/tick) to fling it 500-800+ pixels across the entire world canvas
            let speed = 70.0 + Math.random() * 40.0;
            let vx = Math.cos(flingAngle) * speed;
            let vy = Math.sin(flingAngle) * speed;

            n.px = n.x - vx;
            n.py = n.y - vy;
        }
    }

    n.parentNode = null;
    n.parentSlotIndex = null;
    n.isDetached = false; // It is now an autonomous origin seed of its own lineage
    if (n.connector) {
        n.connector.thickness = 0;
        n.connector.length = 0;
    }
}

/**
 * Simulates vascular canalization (adaptive structural growth).
 * 
 * CANALIZATION:
 * - High traffic (water + sugar flow) thickens the connector, improving flow capacity.
 * - Under-utilized connectors decay and thin out over time.
 * - If thickness drops to 0, the connector breaks, detaching the sub-branch.
 */
function updateConnectors() {
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive || !n.parentNode || n.isDetached) continue;

        let connector = n.connector;
        let totalFlow = n.connector_waterFlow + n.connector_sugarFlow;

        // Thicken proportional to total combined flow
        connector.thickness += n.genome.canalizationRate * totalFlow;

        // Decays when flow drops below threshold
        connector.thickness -= n.genome.connectorDecayRate * (1.0 - min(totalFlow, 1.0));

        // Clamp to genetic limits
        connector.thickness = constrain(connector.thickness, 0, n.getConnectorThicknessCap());

        // If connector reaches 0 thickness, physically sever and fling the branch
        if (connector.thickness <= 0) {
            detachNode(n, true);
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// ECOSYSTEM DECOMPOSITION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns stored sugar and water of dead nodes back to the soil grid.
 * Decomposing nodes fade away gradually. Upon full decomposition, they are 
 * purged from memory, and any children they had are orphaned (falling to the ground).
 */
function processDecomposition() {
    for (let i = nodes.length - 1; i >= 0; i--) {
        let n = nodes[i];
        if (n.alive) continue;

        // Record the frame when death occurred
        if (n.deathTick < 0) {
            n.deathTick = simTickCount;
        }

        // Calculate rate of resource return to the spatial grid
        let waterRelease = n.water * n.genome.decompositionRate;
        let sugarRelease = n.sugar * n.genome.decompositionRate;

        if (waterRelease > 0.001) {
            let { col, row } = worldToCell(n.x, n.y);
            if (inBounds(col, row)) {
                // Returns moisture directly back to soil cell
                waterField[row][col] = min(envParams.waterMaxCapacity, waterField[row][col] + waterRelease * 0.01);
            }
            n.water -= waterRelease;
        }

        if (sugarRelease > 0.001) {
            // Sugar decomposes, depositing raw nutrient salts into the soil cell
            depositNutrients(n.x, n.y, sugarRelease * 0.01);
            n.sugar -= sugarRelease;
        }

        // Increment decay progress
        n.decompositionProgress = constrain(n.decompositionProgress + n.genome.decompositionRate, 0, 1);

        // If fully decomposed, release children and remove node from memory array
        if (n.decompositionProgress >= 1.0) {
            if (n.parentNode) {
                let idx = n.parentNode.childNodes.indexOf(n);
                if (idx >= 0) n.parentNode.childNodes.splice(idx, 1);
            }
            for (let child of n.childNodes) {
                detachNode(child, false);
            }
            nodes.splice(i, 1);
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN LIFE TICK LOOP
// ─────────────────────────────────────────────────────────────────────────────

function updateSimulation() {
    if (simIsPaused) return;

    simTickCount++;

    // === STEP 1: METABOLISM & RESOURCE COLLECTION ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        let prevWater = n.water;
        let prevSugar = n.sugar;

        n.age++;

        // Respiration costs sugar and water based on metabolic mass (size) and traits
        let respRate = n.getMetabolicRate();
        n.water -= respRate;
        n.sugar -= respRate;

        // Photosynthesis: Photo-heavy nodes (trait index 0) generate sugar under light
        let lightLvl = getLightAt(n.x, n.y);
        let photoProduced = n.traits[0] * n.size * lightLvl * 0.015;
        n.sugar = min(n.getSugarCapacity(), n.sugar + photoProduced);

        // Water absorption: Root-heavy nodes (trait index 5) absorb moisture from soil grid
        let thirst = n.getWaterCapacity() - n.water;
        if (thirst > 0) {
            let maxGather = 0.05 * n.size * (0.0001 + n.traits[5] * 2.0);
            let amount = min(thirst, maxGather);
            let gathered = consumeWater(n.x, n.y, amount);
            n.water += gathered;
        }

        // Calculate physiological Turgor (fullness fraction)
        n.turgor = constrain(n.water / max(1, n.getWaterCapacity()), 0, 1);

        // Calculate Stress based on dehydration (low turgor) and starvation (low sugar)
        let sugarRatio = constrain(n.sugar / max(1, n.getSugarCapacity()), 0, 1);
        n.stress = (1.0 - n.turgor) * 0.5 + (1.0 - sugarRatio) * 0.5;

        // Save deltas for rule evaluation
        n.waterDelta = n.water - prevWater;
        n.sugarDelta = n.sugar - prevSugar;
    }

    // === STEP 2: SIGNAL RECEPTION & PROPAGATION ===
    if (typeof propagateAllSignals === 'function') {
        propagateAllSignals(nodes);
    }

    // === STEP 3-4: TRANSPIRATION & TRANSPORT ===
    computeTranspiration();
    computeWaterFlow();
    computeSugarFlow();
    updateConnectors();

    // === STEP 5: SIGNAL EMISSION ===
    if (typeof updateAllSignalEmissions === 'function') {
        updateAllSignalEmissions(nodes);
    }

    // === STEP 5.5: PHYSICS RESOLUTION ===
    computePhysics();

    // === STEP 6: PHYSICAL GROWTH ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        // Spend resources to grow physical size up to maximum size limit
        if (n.sugar > 0 && n.water > 0 && n.size < n.getSizeCap()) {
            let growAmount = n.genome.growthRate * min(n.sugar, n.water);
            let costMultiplier = WorldGenome.getGrowthCostMultiplier(n.size);
            let sugarCost = growAmount * n.genome.growthSugarCost * costMultiplier;
            let waterCost = growAmount * n.genome.growthWaterCost * costMultiplier;

            if (n.sugar >= sugarCost && n.water >= waterCost) {
                n.size = min(n.getSizeCap(), n.size + growAmount);
                n.sugar -= sugarCost;
                n.water -= waterCost;
            }
        }
    }

    // === STEP 7: GENOME RULES EVALUATION ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        // If the node is currently actively building a meristem bud, let it finish construction before accepting new triggers
        if (n.meristemBuildProgress > 0 && n.activeBuildSlot !== undefined) {
            continue;
        }

        n.wantsToGrow = false;

        if (n.genome.compiledRules) {
            for (let rule of n.genome.compiledRules) {
                if (rule.check(n)) {
                    rule.execute(n); // Executes action
                    if (n.wantsToGrow) {
                        // Once a growth action is queued for this tick, stop evaluating subsequent rules so they don't overwrite slot/bias
                        break;
                    }
                }
            }
        }
    }

    // === STEP 8: MERISTEM BUDDING (REPRODUCTION) ===
    // Spawn occurs in a separate pass so newly born children are not updated 
    // in the same tick loop, preventing infinite growth cascades.
    let numCurrentNodes = nodes.length;
    for (let i = 0; i < numCurrentNodes; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        // Spawn requirements: rule activated growth flag, and size reaches maturity threshold
        let isMature = n.size >= n.getSizeCap() * n.genome.sizeMaturityThreshold;
        let isBuilding = n.meristemBuildProgress > 0 || n.activeBuildSlot !== undefined;

        if ((n.wantsToGrow && isMature) || isBuilding) {

            // If just starting, find a slot first
            if (n.meristemBuildProgress === 0.0 && n.activeBuildSlot === undefined) {
                let totalSlots = n.getMeristemSlots();
                let slotsToCheck = [];
                if (n.growTargetSlot !== null && n.growTargetSlot !== undefined) {
                    slotsToCheck = [n.growTargetSlot];
                } else if (n.genome.slotFiringOrder) {
                    slotsToCheck = n.genome.slotFiringOrder;
                } else {
                    slotsToCheck = [0, 1, 5, 2, 4];
                }

                for (let s of slotsToCheck) {
                    if (s >= 0 && s < totalSlots && s !== n.parentSlotIndex && !n.occupiedSlots[s]) {
                        n.activeBuildSlot = s;
                        break;
                    }
                }

                if (n.activeBuildSlot === undefined) {
                    // No slot found, abort
                    n.wantsToGrow = false;
                    n.growTargetSlot = null;
                    continue; // skip to next node
                }
            }

            // Calculate base cost and likelihood
            let buildCost = WorldGenome.getMeristemBuildCost(n.size);
            let buildSpeed = WorldGenome.meristemBuildRate * n.getMeristemLikelihood();
            let tickCost = buildCost * buildSpeed;

            // Only progress if resources are available
            if (n.sugar >= tickCost && n.water >= tickCost) {
                n.sugar -= tickCost;
                n.water -= tickCost;
                n.meristemBuildProgress += buildSpeed;
            } else {
                // Not enough resources to build this tick, progress stalls and decays
                n.meristemBuildProgress = Math.max(0, n.meristemBuildProgress - 0.01);
                if (n.meristemBuildProgress === 0) {
                    n.activeBuildSlot = undefined;
                    n.growTargetSlot = null;
                }
            }

            if (n.meristemBuildProgress >= 1.0) {
                let s = n.activeBuildSlot;
                if (s !== undefined && !n.occupiedSlots[s]) { // Final safety check
                    let slotAngle = s * n.getSlotIntervalAngle();
                    let absoluteAngle = n.baseAngle + slotAngle;
                    let spawnDist = n.size + 2.0;
                    let cx = n.x + Math.cos(absoluteAngle) * spawnDist;
                    let cy = n.y + Math.sin(absoluteAngle) * spawnDist;

                    let fallbackBias = [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
                    let bias = n.growBias || n.genome.startingChildAllocation || fallbackBias;

                    // Check if spawning an offspring reproductive seed (reproduction event)
                    let isReproductiveSeed = (bias[6] > 0.30);
                    let childGenome = n.genome;
                    let childTraits = bias;
                    let childGeneration = n.generation || 1;
                    let childMutationLog = (n.mutationLog && n.mutationLog.length > 0) ? [...n.mutationLog] : ['🌱 Lineage Origin Baseline'];

                    if (isReproductiveSeed && typeof MutationEngine !== 'undefined' && MutationEngine.config.enabled) {
                        if (Math.random() < MutationEngine.config.mutationRate) {
                            let parentSpeciesId = n.genome ? n.genome.speciesId : 'seed1';
                            childGenome = MutationEngine.mutateGenome(n.genome);
                            childGenome.parentSpeciesId = parentSpeciesId;
                            childTraits = MutationEngine.mutateTraits(bias, MutationEngine.config.traitDriftRate);
                            childGeneration = (n.generation || 1) + 1;
                            childMutationLog = MutationEngine.generateMutationDiffLog(n.genome, bias, childGenome, childTraits);

                            if (typeof SpeciesRegistry !== 'undefined') {
                                SpeciesRegistry.registerSpecies(
                                    childGenome.speciesId,
                                    parentSpeciesId,
                                    null,
                                    null,
                                    childGeneration,
                                    childTraits,
                                    childGenome.speciesConstants,
                                    childGenome.instructionRules,
                                    childMutationLog
                                );
                            }
                        } else {
                            childMutationLog = [`🧬 Gen ${childGeneration} Offspring (Direct Clone)`];
                        }
                    }

                    let child = new Node(cx, cy, childGenome, childTraits, n, absoluteAngle);
                    child.generation = childGeneration;
                    child.mutationLog = childMutationLog;
                    if (childGenome) childGenome.mutationLog = childMutationLog;

                    // Only subterranean Root organs anchor into the ground; seeds, leaves, branches float freely
                    child.isAnchored = (child.traits[5] > 0.4);

                    // The parent spent resources gradually, child gets small endowment
                    child.sugar = buildCost * 0.1;
                    child.water = buildCost * 0.1;

                    // Align the child's parent connector pointing directly back to parent
                    child.parentSlotIndex = Math.floor(child.getMeristemSlots() / 2);

                    n.occupiedSlots[s] = child;
                    n.childNodes.push(child);
                    nodes.push(child);
                }

                // Clear triggers regardless of success or failure to find slot
                n.wantsToGrow = false;
                n.growTargetSlot = null;
                n.growBias = null;
                n.meristemBuildProgress = 0.0;
                n.activeBuildSlot = undefined;
            }
        } else {
            // Did not want to grow or not mature enough, lose progress slowly
            n.meristemBuildProgress = Math.max(0, n.meristemBuildProgress - 0.01);
            if (n.meristemBuildProgress === 0) {
                n.activeBuildSlot = undefined;
                n.growTargetSlot = null;
                n.growBias = null;
            }
        }
    }

    // === STEP 9: STARVATION & DEHYDRATION DEATH ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        if (n.water <= 0 || n.sugar <= 0 ||
            n.stress > n.genome.deathStressThreshold ||
            n.age > n.getMaxAge()) {
            n.alive = false;
        }
    }

    // === STEP 10: DECOMPOSITION AND PURGING ===
    processDecomposition();

    totalNodes = nodes.length;

    if (typeof SpeciesRegistry !== 'undefined' && simTickCount % 10 === 0) {
        SpeciesRegistry.updateLivingCounts(nodes);
    }

    if (typeof nodeRecorder !== 'undefined') {
        nodeRecorder.update();
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// VERLET INTEGRATION PHYSICS SYSTEM
// ─────────────────────────────────────────────────────────────────────────────

function computePhysics() {
    let dt = 1.0;

    // === 1. POSITION INTEGRATION ===
    // velocity = currentPos - previousPos
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (n.isAnchored) {
            n.px = n.x;
            n.py = n.y;
            continue;
        }

        let vx = n.x - n.px;
        let vy = n.y - n.py;

        // Damping/friction reduces oscillation and brings branch structures to rest
        vx *= 0.85;
        vy *= 0.85;

        let ax = 0; // Acceleration X (wind/fields can be added here)
        let ay = 0; // Acceleration Y (removed gravity to keep system floating/stable)

        n.px = n.x;
        n.py = n.y;

        n.x += vx + ax * dt * dt;
        n.y += vy + ay * dt * dt;

        // Soft boundary reflection keeping floating nodes within the active world canvas
        let pad = n.size + 15;
        if (n.x < pad) {
            n.x = pad;
            n.px = n.x + Math.abs(vx) * 0.4;
        } else if (n.x > WORLD_W - pad) {
            n.x = WORLD_W - pad;
            n.px = n.x - Math.abs(vx) * 0.4;
        }
        if (n.y < pad) {
            n.y = pad;
            n.py = n.y + Math.abs(vy) * 0.4;
        } else if (n.y > WORLD_H - pad) {
            n.y = WORLD_H - pad;
            n.py = n.y - Math.abs(vy) * 0.4;
        }
    }

    // === 2. ITERATIVE CONSTRAINTS SOLVER ===
    // Loops multiple times to distribute forces evenly across complex chains
    const constraintIterations = 3;
    for (let iter = 0; iter < constraintIterations; iter++) {

        // --- CONSTRAINT A: BODY REPULSION ---
        // Prevents nodes from overlapping physically based on their radii
        for (let i = 0; i < nodes.length; i++) {
            let n1 = nodes[i];
            for (let j = i + 1; j < nodes.length; j++) {
                let n2 = nodes[j];

                let dx = n2.x - n1.x;
                let dy = n2.y - n1.y;
                let distSq = dx * dx + dy * dy;
                let minDist = n1.size + n2.size;

                if (distSq < minDist * minDist && distSq > 0.0001) {
                    let dist = Math.sqrt(distSq);
                    let overlap = minDist - dist;
                    let nx = dx / dist;
                    let ny = dy / dist;

                    let totalMass = n1.size + n2.size;
                    let m1Ratio = n2.size / totalMass;
                    let m2Ratio = n1.size / totalMass;

                    if (!n1.isAnchored) {
                        n1.x -= nx * overlap * m1Ratio * 0.5;
                        n1.y -= ny * overlap * m1Ratio * 0.5;
                    }
                    if (!n2.isAnchored) {
                        n2.x += nx * overlap * m2Ratio * 0.5;
                        n2.y += ny * overlap * m2Ratio * 0.5;
                    }
                }
            }
        }

        // --- CONSTRAINT B: CONNECTOR DISTANCE SPRINGS ---
        // Keeps parent and child nodes at their natural connector rest length.
        // If tension exceeds 150%, the connection snaps.
        for (let i = 0; i < nodes.length; i++) {
            let n = nodes[i];
            if (!n.parentNode || n.isDetached) continue;

            let p = n.parentNode;
            let dx = n.x - p.x;
            let dy = n.y - p.y;
            let dist = Math.sqrt(dx * dx + dy * dy) || 1;

            // Rest length = (parent radius + child radius + spacing offset) * trait multiplier
            let restLength = (n.size + p.size + 2.0) * n.getConnectorLengthMultiplier();

            let diff = (dist - restLength) / dist;
            let stiffness = 0.5 * n.getStructuralRigidity();

            let offsetX = dx * diff * stiffness;
            let offsetY = dy * diff * stiffness;

            if (!n.isAnchored) {
                n.x -= offsetX * 0.5;
                n.y -= offsetY * 0.5;
            }
            if (!p.isAnchored) {
                p.x += offsetX * 0.5;
                p.y += offsetY * 0.5;
            }

            // Tension failure check: snaps connector if stretched too far
            if (Math.abs(dist - restLength) > restLength * 1.5) {
                detachNode(n, true);
            }
        }

        // --- CONSTRAINT C: ANGULAR RESTORATION SPRINGS ---
        // Stiff joints pull children back towards their genetic slot orientation.
        for (let i = 0; i < nodes.length; i++) {
            let p = nodes[i];

            // Compute baseline global rotation based on connector direction angle
            if (p.parentNode && !p.isDetached) {
                let dx = p.x - p.parentNode.x;
                let dy = p.y - p.parentNode.y;
                let angFromParent = Math.atan2(dy, dx);
                p.baseAngle = angFromParent - p.parentSlotIndex * p.getSlotIntervalAngle() - Math.PI;
            }

            // Apply angular restoration torque to children
            for (let slotIdx in p.occupiedSlots) {
                let c = p.occupiedSlots[slotIdx];
                if (!c || c.isDetached) continue;

                // Target orientation based on slots and base angle
                let targetAngle = p.baseAngle + slotIdx * p.getSlotIntervalAngle();

                let dx = c.x - p.x;
                let dy = c.y - p.y;
                let currentAngle = Math.atan2(dy, dx);

                let dAng = targetAngle - currentAngle;
                // Normalize angle delta to -PI..PI range
                while (dAng > Math.PI) dAng -= Math.PI * 2;
                while (dAng < -Math.PI) dAng += Math.PI * 2;

                let dist = Math.sqrt(dx * dx + dy * dy);
                let restoreStiffness = 0.15 * c.getStructuralRigidity(); // Trait-based rigidity

                // Calculate restoration force vectors
                let fx = -Math.sin(currentAngle) * dAng * dist * restoreStiffness;
                let fy = Math.cos(currentAngle) * dAng * dist * restoreStiffness;

                if (!c.isAnchored) {
                    c.x += fx;
                    c.y += fy;
                }
                if (!p.isAnchored) {
                    p.x -= fx;
                    p.y -= fy;
                }
            }
        }
    }
}

/**
 * Manually executes a single simulation update step when simulation is paused.
 */
function stepSimulation() {
    let wasPaused = simIsPaused;
    simIsPaused = false;
    updateSimulation();
    simIsPaused = true;
}

/**
 * Spawns a physical preset chain containing roots, transport stems, and leaves.
 * Used for testing structural flow, physical forces, and rendering configurations.
 */
function spawnTestChain() {
    nodes = [];
    nextNodeId = 1;

    let cx = WORLD_W / 2;
    let cy = WORLD_H / 2;
    let genome = new Genome();

    // Helper to register node structures
    function makeNode(x, y, traits, parent, angle, size, thickness, waterFrac, sugarFrac, slotIdx = null, isAnchored = false) {
        let n = new Node(x, y, genome, traits, parent, angle);
        n.isAnchored = isAnchored;
        n.size = size;
        n.water = n.getWaterCapacity() * waterFrac;
        n.sugar = n.getSugarCapacity() * sugarFrac;
        if (parent) {
            n.connector.thickness = thickness;
            parent.childNodes.push(n);
            if (slotIdx !== null) {
                parent.occupiedSlots[slotIdx] = n;
            }
        }
        nodes.push(n);
        return n;
    }

    // presets defining specific cell identities
    let rootTraits = [0.05, 0.05, 0.0, 0.0, 0.1, 0.70, 0.1, 0.0];
    let vascTraits = [0.05, 0.55, 0.0, 0.0, 0.1, 0.00, 0.25, 0.0];
    let leafTraits = [0.70, 0.10, 0.0, 0.0, 0.05, 0.00, 0.05, 0.05];

    let vSpacing = 80;
    let hSpread = 70;

    let vascLower = makeNode(cx, cy + 20, vascTraits, null, -Math.PI / 2, 14, 0, 0.5, 0.5, null, false);

    let rootY = cy + 20 + vSpacing;
    makeNode(cx - hSpread, rootY, rootTraits, vascLower, Math.PI / 2 - 0.4, 16, 3.0, 1.0, 0.2, 4, true);
    makeNode(cx, rootY + 15, rootTraits, vascLower, Math.PI / 2, 18, 3.5, 1.0, 0.2, 3, true);
    makeNode(cx + hSpread, rootY, rootTraits, vascLower, Math.PI / 2 + 0.4, 16, 3.0, 1.0, 0.2, 2, true);

    let vascUpper = makeNode(cx, cy + 20 - vSpacing, vascTraits, vascLower, -Math.PI / 2, 14, 4.0, 0.5, 0.5, 0, false);

    let leafY = cy + 20 - vSpacing * 2;
    makeNode(cx - hSpread, leafY, leafTraits, vascUpper, -Math.PI / 2 + 0.4, 20, 2.0, 0.5, 0.3, 5, false);
    makeNode(cx, leafY - 15, leafTraits, vascUpper, -Math.PI / 2, 22, 2.5, 0.5, 0.3, 0, false);
    makeNode(cx + hSpread, leafY, leafTraits, vascUpper, -Math.PI / 2 - 0.4, 20, 2.0, 0.5, 0.3, 1, false);

    seedNode = vascLower;
    totalNodes = nodes.length;

    if (typeof updateAllSignalEmissions === 'function') {
        updateAllSignalEmissions(nodes);
        propagateAllSignals(nodes);
    }
}
