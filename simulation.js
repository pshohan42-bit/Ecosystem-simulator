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
 * Creates and returns an independent seed node from a configuration object.
 */
function createSeedNodeFromDef(seedDef, sx, sy) {
    if (!seedDef) return null;
    
    // Use the compiled genome configuration
    let genome = (typeof createGenomeFromConfig === 'function') ? createGenomeFromConfig(seedDef) : new Genome("fallback");
    
    let traits = (seedDef.traits && seedDef.traits.length === 8) ? [...seedDef.traits] : [0.10, 0.0, 0.0, 0.0, 0.35, 0.05, 0.50, 0.0];
    let seedSize = seedDef.size || 6.0;
    let waterFrac = seedDef.waterFrac !== undefined ? seedDef.waterFrac : 1.0;
    let sugarFrac = seedDef.sugarFrac !== undefined ? seedDef.sugarFrac : 1.0;

    let sn = new Node(sx, sy, genome, traits, null, Math.random() * Math.PI * 2);
    sn.isAnchored = false;
    sn.size = seedSize;
    sn.generation = 1;
    sn.mutationLog = [`🌱 Gen 1 Founder (${seedDef.name || 'Custom Seed'})`];

    sn.water = sn.getWaterCapacity();
    sn.sugar = sn.getSugarCapacity();
    return sn;
}

/**
 * Spawns a given number of ONLY the currently selected seed species.
 * @param {number} count Number of seeds to spawn
 * @param {boolean} clearFirst If true, clears existing nodes first
 */
function spawnSelectedSeeds(count = 1, clearFirst = false) {
    if (clearFirst) {
        nodes = [];
        selectedNode = null;
        if (typeof nodeRecorder !== 'undefined') nodeRecorder.clear();
    }

    let seedDef = (typeof customSeedConfig !== 'undefined' && customSeedConfig)
        ? customSeedConfig
        : ((typeof seedBookLibrary !== 'undefined' && seedBookLibrary.length > 0) ? seedBookLibrary[0] : (typeof DEFAULT_SEED_BOOK !== 'undefined' ? DEFAULT_SEED_BOOK[0] : null));

    if (!seedDef) return [];

    let cx = (typeof WORLD_W !== 'undefined') ? WORLD_W / 2 : 1920;
    let cy = (typeof WORLD_H !== 'undefined') ? WORLD_H / 2 : 1200;
    let marginX = 120;
    let marginY = 140;

    let createdNodes = [];
    for (let i = 0; i < count; i++) {
        let sx, sy;
        if (count === 1) {
            sx = cx;
            sy = cy;
        } else if (count <= 5) {
            sx = cx + (Math.random() - 0.5) * 180;
            sy = cy + (Math.random() - 0.5) * 180;
        } else {
            sx = marginX + Math.random() * ((typeof WORLD_W !== 'undefined' ? WORLD_W : 3840) - marginX * 2);
            sy = marginY + Math.random() * ((typeof WORLD_H !== 'undefined' ? WORLD_H : 2400) - marginY * 2);
        }

        let sn = createSeedNodeFromDef(seedDef, sx, sy);
        if (sn) {
            if (nodes.length === 0 && i === 0) seedNode = sn;
            nodes.push(sn);
            createdNodes.push(sn);
        }
    }

    if (typeof updateAllSignalEmissions === 'function') {
        updateAllSignalEmissions(nodes);
        propagateAllSignals(nodes);
    }
    totalNodes = nodes.length;
    return createdNodes;
}

/**
 * Spawns a given number of RANDOM seed species from the seed library.
 * @param {number} count Number of random seeds to spawn
 */
function spawnRandomSeeds(count = 5) {
    let availableSeeds = (typeof seedBookLibrary !== 'undefined' && Array.isArray(seedBookLibrary) && seedBookLibrary.length > 0)
        ? seedBookLibrary
        : (typeof DEFAULT_SEED_BOOK !== 'undefined' ? DEFAULT_SEED_BOOK : []);

    if (availableSeeds.length === 0) return [];

    let marginX = 120;
    let marginY = 140;
    let createdNodes = [];

    for (let i = 0; i < count; i++) {
        let randIdx = Math.floor(Math.random() * availableSeeds.length);
        let seedDef = availableSeeds[randIdx];
        let sx = marginX + Math.random() * ((typeof WORLD_W !== 'undefined' ? WORLD_W : 3840) - marginX * 2);
        let sy = marginY + Math.random() * ((typeof WORLD_H !== 'undefined' ? WORLD_H : 2400) - marginY * 2);

        let sn = createSeedNodeFromDef(seedDef, sx, sy);
        if (sn) {
            if (nodes.length === 0) seedNode = sn;
            nodes.push(sn);
            createdNodes.push(sn);
        }
    }

    if (typeof updateAllSignalEmissions === 'function') {
        updateAllSignalEmissions(nodes);
        propagateAllSignals(nodes);
    }
    totalNodes = nodes.length;
    return createdNodes;
}

/**
 * Clears free/unattached seeds from the world.
 */
function clearAllSeeds(freeOnly = true) {
    if (freeOnly) {
        nodes = nodes.filter(n => {
            let isConnectedPlant = (n.parentNode !== null) || (n.childNodes && n.childNodes.length > 0);
            return isConnectedPlant;
        });
    } else {
        nodes = nodes.filter(n => n.traits[6] <= 0.40);
    }
    selectedNode = null;
    totalNodes = nodes.length;
}

/**
 * Clears all nodes and organisms from the simulation.
 */
function clearAllNodes() {
    nodes = [];
    selectedNode = null;
    if (typeof nodeRecorder !== 'undefined') nodeRecorder.clear();
    totalNodes = 0;
}

/**
 * Initializes/Resets the simulation, placing a single Seed Node of the selected seed in the center.
 */
function initSimulation() {
    simIsPaused = false;
    simTickCount = 0;
    nodes = [];

    if (typeof SpatialHashGrid !== 'undefined') {
        SpatialHashGrid.init(
            typeof WORLD_W !== 'undefined' ? WORLD_W : 3840,
            typeof WORLD_H !== 'undefined' ? WORLD_H : 2400,
            80
        );
    }

    spawnSelectedSeeds(1, true);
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
        let conductivity = (n.genome && typeof n.genome.hydraulicConductivity === 'number')
            ? n.genome.hydraulicConductivity
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.hydraulicConductivity) ? WorldGenome.constants.hydraulicConductivity : 1.0);
        let flowAmount = gradient * connector.thickness * conductivity;

        // Seeds act as a one-way parasitic sink from their mother. They will not export resources back to save a dying parent.
        if (flowAmount > 0 && n.traits[6] > 0.4) {
            flowAmount = 0;
        }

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
        let conductivity = (n.genome && typeof n.genome.sugarConductivity === 'number')
            ? n.genome.sugarConductivity
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.sugarConductivity) ? WorldGenome.constants.sugarConductivity : 0.6);
        let flowAmount = gradient * connector.thickness * conductivity;

        // Seeds act as a one-way parasitic sink from their mother. They will not export resources back to save a dying parent.
        if (flowAmount > 0 && n.traits[6] > 0.4) {
            flowAmount = 0;
        }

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
        let transpRate = (n.genome && typeof n.genome.transpirationRate === 'number')
            ? n.genome.transpirationRate
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.transpirationRate) ? WorldGenome.constants.transpirationRate : 0.003);
        let loss = n.traits[0] * localLight * transpRate * n.size;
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
        // Detach child reference but permanently retain firedSlots lock
        for (let k in p.occupiedSlots) {
            if (p.occupiedSlots[k] === n) {
                delete p.occupiedSlots[k];
                if (!p.firedSlots) p.firedSlots = {};
                p.firedSlots[k] = true; // Invariant: once fired, slot is permanently spent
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

            let minSpeed = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.seedFlingSpeedMin) ? WorldGenome.constants.seedFlingSpeedMin : 70.0;
            let maxSpeed = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.seedFlingSpeedMax) ? WorldGenome.constants.seedFlingSpeedMax : 110.0;
            let speed = minSpeed + Math.random() * Math.max(0, maxSpeed - minSpeed);
            let vx = Math.cos(flingAngle) * speed;
            let vy = Math.sin(flingAngle) * speed;

            n.px = n.x - vx;
            n.py = n.y - vy;

            if (n.lastDecision && n.lastDecision.events) {
                n.lastDecision.events.push(`⚡ Dispersed from parent at ${speed.toFixed(1)} px/tick`);
            }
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

        let canalRate = (n.genome && typeof n.genome.canalizationRate === 'number')
            ? n.genome.canalizationRate
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.canalizationRate) ? WorldGenome.constants.canalizationRate : 0.03);
        let decayRate = (n.genome && typeof n.genome.connectorDecayRate === 'number')
            ? n.genome.connectorDecayRate
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.connectorDecayRate) ? WorldGenome.constants.connectorDecayRate : 0.0008);

        // Thicken proportional to total combined flow
        connector.thickness += canalRate * totalFlow;

        // Decays when flow drops below threshold
        connector.thickness -= decayRate * (1.0 - min(totalFlow, 1.0));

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

        let decompRate = (n.genome && typeof n.genome.decompositionRate === 'number')
            ? n.genome.decompositionRate
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.decompositionRate) ? WorldGenome.constants.decompositionRate : 0.005);
        let soilEff = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.soilReturnEfficiency) ? WorldGenome.constants.soilReturnEfficiency : 0.01;

        // Calculate rate of resource return to the spatial grid
        let waterRelease = n.water * decompRate;
        let sugarRelease = n.sugar * decompRate;

        if (waterRelease > 0.001) {
            let { col, row } = worldToCell(n.x, n.y);
            if (inBounds(col, row)) {
                // Returns moisture directly back to soil cell
                waterField[row][col] = min(envParams.waterMaxCapacity, waterField[row][col] + waterRelease * soilEff);
            }
            n.water -= waterRelease;
        }

        if (sugarRelease > 0.001) {
            // Sugar decomposes, depositing raw nutrient salts into the soil cell
            depositNutrients(n.x, n.y, sugarRelease * soilEff);
            n.sugar -= sugarRelease;
        }

        // Increment decay progress
        n.decompositionProgress = constrain(n.decompositionProgress + decompRate, 0, 1);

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
// GENETICS ENGINE (Bitflag / SoA)
// ─────────────────────────────────────────────────────────────────────────────

function evaluateNodeGenetics(n, genome, nodeAudit) {
    if (!genome || typeof genome.activeFlags === 'undefined') return;
    
    // Check all 16 pipelines
    for (let pIdx = 0; pIdx < 16; pIdx++) {
        // Check if pipeline is ACTIVE
        if ((genome.activeFlags & (1 << pIdx)) === 0) continue;
        
        // --- EPIGENETIC FILTER ---
        let requiredTrait = genome.epiTrait[pIdx]; 
        let requiredThresh = genome.epiThreshold[pIdx];
        if (n.traits[requiredTrait] < requiredThresh) continue; 

        // Helper to read sensors (normalized 0.0 to 1.0)
        let readSensor = (sensorType) => {
            switch(sensorType) {
                case SENSOR_SIG_PHOTO:   return Math.min(1.0, n.receivedSignals[0] || 0);
                case SENSOR_SIG_BRANCH:  return Math.min(1.0, n.receivedSignals[1] || 0);
                case SENSOR_SIG_DEFENSE: return Math.min(1.0, n.receivedSignals[2] || 0);
                case SENSOR_SIG_STORAGE: return Math.min(1.0, n.receivedSignals[3] || 0);
                case SENSOR_SIG_ROOT:    return Math.min(1.0, n.receivedSignals[4] || 0);
                case SENSOR_SIG_SEED:    return Math.min(1.0, n.receivedSignals[5] || 0);
                case SENSOR_SIG_SENSING: return Math.min(1.0, n.receivedSignals[6] || 0);
                case SENSOR_SIG_MOTILE:  return Math.min(1.0, n.receivedSignals[7] || 0);
                case SENSOR_SUGAR:       return Math.max(0, Math.min(1.0, n.sugar / Math.max(1, n.getSugarCapacity())));
                case SENSOR_WATER:       return Math.max(0, Math.min(1.0, n.water / Math.max(1, n.getWaterCapacity())));
                case SENSOR_AGE:         return Math.min(1.0, n.age / genome.globalParams[0]);
                case SENSOR_SIZE:        return Math.min(1.0, n.size / n.getSizeCap());
                case SENSOR_STRESS:      return Math.min(1.0, n.stress || 0);
                case SENSOR_IS_ATTACHED: return n.parentNode ? 1.0 : 0.0;
                case SENSOR_ENV_LIGHT:   return Math.min(1.0, getLightAt(n.x, n.y));
                case SENSOR_ENV_WATER:   return Math.min(1.0, envParams.waterMaxCapacity > 0 ? getWaterAt(n.x, n.y) / envParams.waterMaxCapacity : 0);
                case SENSOR_ENV_NUTRIENT:return Math.min(1.0, typeof getNutrientAt === 'function' ? getNutrientAt(n.x, n.y) : 0);
                case SENSOR_ALWAYS:      return 1.0;
                default: return 0.0;
            }
        };

        // --- CONDITION 1 ---
        let val1 = readSensor(genome.sensor1[pIdx]);
        let op1 = genome.operator1[pIdx];
        let thresh1 = genome.threshold1[pIdx];
        let pass1 = op1 === OP_LESS_THAN ? (val1 < thresh1) : (val1 > thresh1);
        if (!pass1) continue;

        // --- CONDITION 2 ---
        let val2 = readSensor(genome.sensor2[pIdx]);
        let op2 = genome.operator2[pIdx];
        let thresh2 = genome.threshold2[pIdx];
        let pass2 = op2 === OP_LESS_THAN ? (val2 < thresh2) : (val2 > thresh2);
        if (!pass2) continue;

        // --- ACTION EXECUTION ---
        let act = genome.actionType[pIdx];
        if (act === ACT_GROW) {
            let tSlot = genome.targetSlot[pIdx];
            if (n.firedSlots && n.firedSlots[tSlot]) {
                // The specifically requested slot has already fired/built something.
                // Do NOT trigger this pipeline's growth action again. Skip to next rule.
                continue;
            }

            n.wantsToGrow = true;
            n.growTargetSlot = tSlot;
            n.growBias = [
                genome.traitBias[pIdx * 8 + 0], genome.traitBias[pIdx * 8 + 1],
                genome.traitBias[pIdx * 8 + 2], genome.traitBias[pIdx * 8 + 3],
                genome.traitBias[pIdx * 8 + 4], genome.traitBias[pIdx * 8 + 5],
                genome.traitBias[pIdx * 8 + 6], genome.traitBias[pIdx * 8 + 7]
            ];
            if (nodeAudit) nodeAudit.firedRuleIndex = pIdx;
            break; // Stop evaluating lower priority pipelines once we decide to grow
            
        } else if (act === ACT_DETACH) {
            if (n.parentNode) {
                if (typeof detachNodeFromParent === 'function') detachNodeFromParent(n);
                if (nodeAudit) nodeAudit.firedRuleIndex = pIdx;
                break;
            }
        } else if (act === ACT_DIE) {
            n.alive = false;
            if (nodeAudit) nodeAudit.firedRuleIndex = pIdx;
            break;
        } else if (act === ACT_STORE) {
            n.wantsToGrow = false; // Banking resources
            if (nodeAudit) nodeAudit.firedRuleIndex = pIdx;
            break; 
        } else if (act === ACT_ADJUST_PROPERTY) {
            // Future implementation
            if (nodeAudit) nodeAudit.firedRuleIndex = pIdx;
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN LIFE TICK LOOP
// ─────────────────────────────────────────────────────────────────────────────

function updateSimulation() {
    if (simIsPaused) return;

    simTickCount++;

    let inspectedNode = (typeof selectedNode !== 'undefined' && selectedNode)
        ? selectedNode
        : ((typeof isInspectorPinned !== 'undefined' && isInspectorPinned && typeof lastSelectedNode !== 'undefined') ? lastSelectedNode : null);
    let nodeAudit = null;
    if (inspectedNode && inspectedNode.alive) {
        nodeAudit = {
            tick: simTickCount,
            metabolism: {},
            growth: {},
            rules: [],
            meristem: {},
            events: [],
            intention: "Active"
        };
    }

    // === STEP 1: METABOLISM & RESOURCE COLLECTION ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        let prevWater = n.water;
        let prevSugar = n.sugar;

        n.age++;

        // Respiration costs sugar and water based on metabolic mass (size) and traits
        let respRate = n.getMetabolicRate();
        
        // --- METABOLIC PENALTY FOR EXTREME PHYSICS ---
        // Evolving massive xylem pipes or rapid canalization significantly increases base metabolic cost
        if (n.genome && n.genome.globalParams) {
            let hydraulic = n.genome.globalParams[2] || 1.3;
            let canalization = n.genome.globalParams[5] || 0.03;
            let metabolicMultiplier = n.genome.globalParams[7] || 1.0;
            
            let penalty = (hydraulic * 0.005) + (canalization * 0.1); 
            respRate = (respRate * metabolicMultiplier) + penalty;
        }
        
        n.water -= respRate;
        n.sugar -= respRate;

        // Photosynthesis: Photo-heavy nodes (trait index 0) generate sugar under light, consuming water
        let lightLvl = getLightAt(n.x, n.y);
        let photoEff = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.photosynthesisEfficiency) ? WorldGenome.constants.photosynthesisEfficiency : 0.015;
        let potentialPhoto = n.traits[0] * n.size * lightLvl * photoEff;
        let waterPerSugar = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.photosynthesisWaterRatio !== undefined) ? WorldGenome.constants.photosynthesisWaterRatio : 0.8;
        let maxSugarFromWater = (waterPerSugar > 0) ? (Math.max(0, n.water) / waterPerSugar) : potentialPhoto;
        let photoProduced = Math.min(potentialPhoto, maxSugarFromWater);
        let waterConsumedByPhoto = photoProduced * waterPerSugar;
        n.water -= waterConsumedByPhoto;
        n.sugar = min(n.getSugarCapacity(), n.sugar + photoProduced);

        // Water absorption: Root-heavy nodes (trait index 5) absorb moisture from soil grid
        let thirst = n.getWaterCapacity() - n.water;
        let gathered = 0;
        if (thirst > 0) {
            let rootBase = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.rootAbsorptionBase) ? WorldGenome.constants.rootAbsorptionBase : 0.05;
            let rootMult = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.rootAbsorptionMultiplier) ? WorldGenome.constants.rootAbsorptionMultiplier : 2.0;
            let maxGather = rootBase * n.size * (0.0001 + n.traits[5] * rootMult);
            let amount = min(thirst, maxGather);
            gathered = consumeWater(n.x, n.y, amount);
            n.water += gathered;
        }

        // Calculate Stress based on dehydration (low turgor), starvation (low sugar), and physical stress/density
        n.turgor = constrain(n.water / max(1, n.getWaterCapacity()), 0, 1);
        let sugarRatio = constrain(n.sugar / max(1, n.getSugarCapacity()), 0, 1);
        let turgorWeight = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.stressTurgorWeight !== undefined) ? WorldGenome.constants.stressTurgorWeight : 0.4;
        let sugarWeight = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.stressSugarWeight !== undefined) ? WorldGenome.constants.stressSugarWeight : 0.4;
        let physWeight = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.stressPhysicalWeight !== undefined) ? WorldGenome.constants.stressPhysicalWeight : 0.5;

        let dehydStress = (1.0 - n.turgor) * turgorWeight;
        let starvStress = (1.0 - sugarRatio) * sugarWeight;
        let physStress = (n.physicalStress || 0) * physWeight;

        n.stress = constrain(dehydStress + starvStress + physStress, 0, 1.0);

        // Save deltas for rule evaluation
        n.waterDelta = n.water - prevWater;
        n.sugarDelta = n.sugar - prevSugar;

        if (nodeAudit && n === inspectedNode) {
            nodeAudit.metabolism = {
                respCost: respRate,
                photoProduced: photoProduced,
                waterGathered: gathered,
                transpirationLoss: 0,
                turgor: n.turgor,
                stress: n.stress,
                physicalStress: n.physicalStress || 0,
                crowdingDensity: n.crowdingDensity || 0,
                waterDelta: n.waterDelta,
                sugarDelta: n.sugarDelta,
                waterCap: n.getWaterCapacity(),
                sugarCap: n.getSugarCapacity(),
                water: n.water,
                sugar: n.sugar
            };
        }
    }

    // === STEP 2: SIGNAL EMISSION & PROPAGATION ===
    // Broadcast latest trait signals from all living nodes, then diffuse across connectors to neighbors
    if (typeof updateAllSignalEmissions === 'function') {
        updateAllSignalEmissions(nodes);
    }
    if (typeof propagateAllSignals === 'function') {
        propagateAllSignals(nodes);
    }

    // === STEP 3-4: TRANSPIRATION & TRANSPORT ===
    computeTranspiration();
    computeWaterFlow();
    computeSugarFlow();
    updateConnectors();

    // === STEP 5.5: PHYSICS RESOLUTION ===
    computePhysics();

    // === STEP 6: PHYSICAL GROWTH ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        // Spend resources to grow physical size up to maximum size limit
        let sizeCap = n.getSizeCap();
        let isCapped = n.size >= sizeCap - 0.01;
        let maxGrowthStress = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.stressGrowthInhibition !== undefined) ? WorldGenome.constants.stressGrowthInhibition : 0.70;
        let maxCrowding = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.densityCrowdingThreshold !== undefined) ? WorldGenome.constants.densityCrowdingThreshold : 0.50;
        let isPhysicallyBlocked = (n.physicalStress > 0.35) || (n.crowdingDensity > maxCrowding) || (n.stress > maxGrowthStress);

        let grew = false;
        let growAmount = 0, sugarCost = 0, waterCost = 0;

        if (n.sugar > 0 && n.water > 0 && !isCapped && !isPhysicallyBlocked) {
            let gRate = (n.genome && typeof n.genome.growthRate === 'number')
                ? n.genome.growthRate
                : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.growthRate) ? WorldGenome.constants.growthRate : 0.0005);
            let gSugarCost = (n.genome && typeof n.genome.growthSugarCost === 'number')
                ? n.genome.growthSugarCost
                : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.growthSugarCost) ? WorldGenome.constants.growthSugarCost : 0.5);
            let gWaterCost = (n.genome && typeof n.genome.growthWaterCost === 'number')
                ? n.genome.growthWaterCost
                : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.growthWaterCost) ? WorldGenome.constants.growthWaterCost : 0.5);

            growAmount = gRate * min(n.sugar, n.water);
            let costMultiplier = WorldGenome.getGrowthCostMultiplier(n.size);
            sugarCost = growAmount * gSugarCost * costMultiplier;
            waterCost = growAmount * gWaterCost * costMultiplier;

            if (n.sugar >= sugarCost && n.water >= waterCost) {
                n.size = min(sizeCap, n.size + growAmount);
                n.sugar -= sugarCost;
                n.water -= waterCost;
                grew = true;
            }
        }

        // Subterranean root organs anchor firmly into the ground ONLY once they have matured
        if (!n.isAnchored && n.traits[5] > 0.4) {
            let matThreshold = (n.genome && typeof n.genome.sizeMaturityThreshold === 'number')
                ? n.genome.sizeMaturityThreshold
                : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.sizeMaturityThreshold) ? WorldGenome.constants.sizeMaturityThreshold : 0.75);
            if (n.size >= sizeCap * matThreshold) {
                n.isAnchored = true;
                if (n.lastDecision && n.lastDecision.events) {
                    n.lastDecision.events.push(`⚓ Root organ reached maturity (${n.size.toFixed(1)} / ${(sizeCap * matThreshold).toFixed(1)}) and anchored into substrate`);
                }
            }
        }

        if (nodeAudit && n === inspectedNode) {
            nodeAudit.growth = {
                grew: grew,
                growAmount: growAmount,
                sugarCost: sugarCost,
                waterCost: waterCost,
                size: n.size,
                sizeCap: sizeCap,
                statusText: isCapped ? "Size Capped (Mature)" : (isPhysicallyBlocked ? `Growth Blocked (Stress: ${Math.round(n.stress * 100)}% / Phys: ${Math.round((n.physicalStress || 0) * 100)}%)` : (grew ? `Growing (+${growAmount.toFixed(4)} size)` : "Starved (Low Resources)"))
            };
        }
    }

    // === STEP 7: GENOME RULES EVALUATION (Bitflag SoA Engine) ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        // If this node is currently actively building a meristem bud, let it finish construction before accepting new triggers
        if (n.activeBuildSlot !== undefined) {
            continue;
        }

        let maxGrowthStress = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.stressGrowthInhibition !== undefined) ? WorldGenome.constants.stressGrowthInhibition : 0.70;
        let maxCrowding = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.densityCrowdingThreshold !== undefined) ? WorldGenome.constants.densityCrowdingThreshold : 0.50;
        let isPhysicallyBlocked = (n.physicalStress > 0.35) || (n.crowdingDensity > maxCrowding) || (n.stress > maxGrowthStress);

        if (isPhysicallyBlocked) {
            n.wantsToGrow = false;
            continue;
        }

        n.wantsToGrow = false;
        
        // Pass nodeAudit object to track which pipeline fired for the inspector UI
        evaluateNodeGenetics(n, n.genome, (nodeAudit && n === inspectedNode) ? nodeAudit : null);
    }

    // === STEP 8: MERISTEM BUDDING (REPRODUCTION) ===
    // Spawn occurs in a separate pass so newly born children are not updated 
    // in the same tick loop, preventing infinite growth cascades.
    let numCurrentNodes = nodes.length;
    for (let i = 0; i < numCurrentNodes; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        // Spawn requirements: rule activated growth flag, and parent node has reached full maturity (>= 95% size cap)
        let matThreshold = (n.genome && typeof n.genome.sizeMaturityThreshold === 'number')
            ? n.genome.sizeMaturityThreshold
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.sizeMaturityThreshold) ? WorldGenome.constants.sizeMaturityThreshold : 0.95);
        let isMature = (n.size >= n.getSizeCap() * matThreshold) || (n.size >= n.getSizeCap() - 0.1);
        let isBuilding = n.meristemBuildProgress > 0 || n.activeBuildSlot !== undefined;

        let maxGrowthStress = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.stressGrowthInhibition !== undefined) ? WorldGenome.constants.stressGrowthInhibition : 0.70;
        let maxCrowding = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.densityCrowdingThreshold !== undefined) ? WorldGenome.constants.densityCrowdingThreshold : 0.50;
        let isPhysicallyBlocked = (n.physicalStress > 0.35) || (n.crowdingDensity > maxCrowding) || (n.stress > maxGrowthStress);

        if (isPhysicallyBlocked && n.meristemBuildProgress === 0.0) {
            n.wantsToGrow = false;
            n.activeBuildSlot = undefined;
            continue;
        }

        if ((n.wantsToGrow && isMature) || isBuilding) {

            // If just starting, find a slot first
            if (n.meristemBuildProgress === 0.0 && n.activeBuildSlot === undefined) {
                let totalSlots = (typeof n.getMeristemSlots === 'function') ? n.getMeristemSlots() : 6;
                let order = (n.genome && Array.isArray(n.genome.slotFiringOrder)) ? n.genome.slotFiringOrder : [3, 2, 4, 1, 5, 0];
                let slotsToCheck = [];
                if (n.growTargetSlot !== null && n.growTargetSlot !== undefined && n.growTargetSlot >= 0 && n.growTargetSlot < totalSlots) {
                    slotsToCheck.push(n.growTargetSlot);
                }
                for (let s of order) {
                    if (s >= 0 && s < totalSlots && !slotsToCheck.includes(s)) {
                        slotsToCheck.push(s);
                    }
                }
                for (let s = 0; s < totalSlots; s++) {
                    if (!slotsToCheck.includes(s)) {
                        slotsToCheck.push(s);
                    }
                }

                for (let s of slotsToCheck) {
                    if (s >= 0 && s < totalSlots && s !== n.parentSlotIndex && (!n.occupiedSlots || !n.occupiedSlots[s]) && (!n.firedSlots || !n.firedSlots[s])) {
                        // Check if the spatial coordinate in that slot direction is physically blocked by an overlapping node
                        let slotAngle = s * n.getSlotIntervalAngle();
                        let absoluteAngle = n.baseAngle + slotAngle;
                        let spawnDist = n.size + 2.0;
                        let cx = n.x + Math.cos(absoluteAngle) * spawnDist;
                        let cy = n.y + Math.sin(absoluteAngle) * spawnDist;
                        let blocker = (typeof SpatialHashGrid !== 'undefined' && SpatialHashGrid.findNodeAt) ? SpatialHashGrid.findNodeAt(cx, cy, 1.0) : null;
                        if (blocker && blocker !== n) {
                            // Target slot space is physically occupied, cannot sprout into obstruction
                            continue;
                        }

                        n.activeBuildSlot = s;
                        if (!n.firedSlots) n.firedSlots = {};
                        n.firedSlots[s] = true; // Invariant: immediately and permanently lock slot so it can never be unfired
                        break;
                    }
                }

                if (n.activeBuildSlot === undefined) {
                    // No open slot found, abort
                    n.wantsToGrow = false;
                    n.growTargetSlot = null;
                    continue;
                }
            }

            // Calculate base cost and likelihood
            let buildCost = (typeof WorldGenome !== 'undefined' && typeof WorldGenome.getMeristemBuildCost === 'function')
                ? WorldGenome.getMeristemBuildCost(n.size)
                : (5.0 + n.size * 0.5);

            let isReproductiveSeed = (n.growBias && n.growBias[6] > 0.30);
            let buildRate = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.meristemBuildRate !== undefined)
                ? WorldGenome.constants.meristemBuildRate
                : 0.05;

            // Reproductive seeds take a long time to construct and require substantial parental investment
            let buildSpeed;
            if (isReproductiveSeed) {
                let seedBuildRate = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.seedBuildRate !== undefined)
                    ? WorldGenome.constants.seedBuildRate
                    : 0.005;
                let seedCostMult = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.seedBuildCostMultiplier !== undefined)
                    ? WorldGenome.constants.seedBuildCostMultiplier
                    : 3.0;
                buildSpeed = seedBuildRate * n.getMeristemLikelihood();
                buildCost *= seedCostMult;
            } else {
                buildSpeed = buildRate * n.getMeristemLikelihood();
            }

            let tickCost = buildCost * buildSpeed;

            // Only progress if resources are available
            if (n.sugar >= tickCost && n.water >= tickCost) {
                n.sugar -= tickCost;
                n.water -= tickCost;
                n.meristemBuildProgress += buildSpeed;
            } else {
                // Not enough resources to build this tick: construction simply pauses (never cancels)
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
                    let childTraits = bias;

                    // Check if spawning an offspring reproductive seed (reproduction event)
                    let isOffspringSeed = (bias[6] > 0.30);
                    let childGenome = n.genome;
                    let childGeneration = n.generation || 1;
                    let childMutationLog = (n.mutationLog && n.mutationLog.length > 0) ? [...n.mutationLog] : ['🌱 Lineage Origin Baseline'];

                    if (isOffspringSeed && typeof MutationEngine !== 'undefined' && MutationEngine.config.enabled) {
                        if (Math.random() < MutationEngine.config.mutationRate) {
                            let parentSpeciesId = n.genome ? n.genome.speciesId : 'seed1';
                            childGenome = MutationEngine.mutateGenome(n.genome);
                            childGenome.speciesId = parentSpeciesId + '_' + Math.random().toString(36).substr(2, 5);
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

                    // Newborn seeds start as embryonic pods and grow up to maturity on parent
                    if (isOffspringSeed) {
                        child.size = 2.0;
                    }

                    // Newborn organs start unanchored; root organs anchor only when matured
                    child.isAnchored = false;

                    // Provision child organ with resources from parent
                    if (child.traits[6] > 0.40) {
                        // Reproductive seed: parent commits substantial stored reserves to provision offspring payload
                        let endowmentSugar = Math.min(n.sugar * 0.45, child.getSugarCapacity() * 0.45);
                        let endowmentWater = Math.min(n.water * 0.45, child.getWaterCapacity() * 0.45);
                        n.sugar = Math.max(0, n.sugar - endowmentSugar);
                        n.water = Math.max(0, n.water - endowmentWater);
                        child.sugar = Math.max(buildCost * 0.1, endowmentSugar);
                        child.water = Math.max(buildCost * 0.1, endowmentWater);
                    } else {
                        // Vegetative buds receive a starting endowment from parent
                        // Vegetative buds receive a starting endowment from parent
                        let endowmentSugar = Math.min(n.sugar * 0.2, child.getSugarCapacity() * 0.5);
                        let endowmentWater = Math.min(n.water * 0.2, child.getWaterCapacity() * 0.5);
                        n.sugar = Math.max(0, n.sugar - endowmentSugar);
                        n.water = Math.max(0, n.water - endowmentWater);
                        child.sugar = Math.max(buildCost * 0.1, endowmentSugar); 
                        child.water = Math.max(buildCost * 0.1, endowmentWater); 
                    }

                    // Align the child's parent connector pointing directly back to parent at Slot 0 (6 o'clock)
                    child.parentSlotIndex = 0;

                    n.occupiedSlots[s] = child;
                    if (!n.firedSlots) n.firedSlots = {};
                    n.firedSlots[s] = true;
                    n.childNodes.push(child);
                    nodes.push(child);

                    // Immediately broadcast signals from the newborn organ and propagate to parent
                    if (typeof emitNodeSignals === 'function') {
                        emitNodeSignals(child);
                    }
                    if (typeof updateAllSignalEmissions === 'function') {
                        updateAllSignalEmissions(nodes);
                    }
                    if (typeof propagateAllSignals === 'function') {
                        propagateAllSignals(nodes);
                    }

                    if (n.lastDecision && n.lastDecision.events) {
                        n.lastDecision.events.push(`🌱 Spawned child node #${child.id} at slot #${s}`);
                    }
                }

                // Completed construction: reset active building state
                n.wantsToGrow = false;
                n.growTargetSlot = null;
                n.growBias = null;
                n.meristemBuildProgress = 0.0;
                n.activeBuildSlot = undefined;
            }
        }
    }

    // === STEP 9: STARVATION & DEHYDRATION DEATH ===
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        let deathStress = (n.genome && typeof n.genome.deathStressThreshold === 'number')
            ? n.genome.deathStressThreshold
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.deathStressThreshold) ? WorldGenome.constants.deathStressThreshold : 1.0);

        if (n.stress >= deathStress ||
            (n.size <= 0.8 && n.parentNode) ||
            n.age > n.getMaxAge()) {
            n.alive = false;
        }
    }

    // === STEP 10: FINALIZE INSPECTED NODE DECISION AUDIT ===
    if (nodeAudit && inspectedNode) {
        let matThresh = (inspectedNode.genome && typeof inspectedNode.genome.sizeMaturityThreshold === 'number')
            ? inspectedNode.genome.sizeMaturityThreshold
            : ((typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.sizeMaturityThreshold) ? WorldGenome.constants.sizeMaturityThreshold : 0.95);
        let isMature = (inspectedNode.size >= inspectedNode.getSizeCap() * matThresh) || (inspectedNode.size >= inspectedNode.getSizeCap() - 0.1);
        let isBuilding = inspectedNode.meristemBuildProgress > 0 || inspectedNode.activeBuildSlot !== undefined;

        if (nodeAudit.metabolism) {
            nodeAudit.metabolism.transpirationLoss = inspectedNode.transpirationLoss || 0;
            nodeAudit.metabolism.waterFlow = inspectedNode.connector_waterFlow || 0;
            nodeAudit.metabolism.sugarFlow = inspectedNode.connector_sugarFlow || 0;
        }

        let statusDiag = "Idle (No growth rule triggered)";
        if (inspectedNode.meristemBuildProgress >= 1.0) {
            statusDiag = `Spawning Child Bud at Slot #${inspectedNode.activeBuildSlot}!`;
        } else if (isBuilding) {
            statusDiag = `Constructing Bud at Slot #${inspectedNode.activeBuildSlot} (${Math.round(inspectedNode.meristemBuildProgress * 100)}%)`;
        } else if (inspectedNode.wantsToGrow) {
            if (!isMature) {
                statusDiag = `⏳ Budding On Hold: Parent Node Maturing (${inspectedNode.size.toFixed(1)} / ${inspectedNode.getSizeCap().toFixed(1)} size, ${Math.round((inspectedNode.size / inspectedNode.getSizeCap()) * 100)}%)`;
            } else {
                statusDiag = `Seeking open radial slot to initiate budding...`;
            }
        }

        nodeAudit.meristem = {
            isMature: isMature,
            maturityFraction: inspectedNode.size / (inspectedNode.getSizeCap() * matThresh),
            isBuilding: isBuilding,
            activeSlot: inspectedNode.activeBuildSlot,
            progress: inspectedNode.meristemBuildProgress,
            wantsToGrow: inspectedNode.wantsToGrow,
            firingOrder: (inspectedNode.genome && inspectedNode.genome.slotFiringOrder) || [2, 4, 3, 1, 5, 0],
            totalSlots: inspectedNode.getMeristemSlots(),
            statusText: statusDiag
        };

        // Derive high-level intention
        if (nodeAudit.meristem && nodeAudit.meristem.isBuilding) {
            nodeAudit.intention = `🟣 Building Bud at Slot #${nodeAudit.meristem.activeSlot} (${Math.round(nodeAudit.meristem.progress * 100)}%)`;
        } else if (inspectedNode.stress > 0.6) {
            nodeAudit.intention = `🔴 High Stress (${Math.round(inspectedNode.stress * 100)}%) - Conserving Resources`;
        } else if (nodeAudit.growth && nodeAudit.growth.grew) {
            nodeAudit.intention = `🟢 Photosynthesizing & Expanding Tissue (+${nodeAudit.growth.growAmount.toFixed(4)} size)`;
        } else if (nodeAudit.growth && nodeAudit.growth.statusText.includes("Capped")) {
            nodeAudit.intention = `🟡 Resource Banking (At Max Size Cap ${nodeAudit.growth.sizeCap.toFixed(1)})`;
        } else {
            nodeAudit.intention = `🌿 Physiological Maintenance`;
        }

        inspectedNode.recordDecision(simTickCount, nodeAudit);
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
// SPATIAL HASH GRID PARTITIONING ENGINE (O(N) Collision & Proximity Solver)
// ─────────────────────────────────────────────────────────────────────────────

const SpatialHashGrid = {
    cellSize: 80,
    invCellSize: 1 / 80,
    cols: 48,
    rows: 30,
    buckets: [], // Pre-allocated array of bucket arrays

    init(worldW = 3840, worldH = 2400, cellSize = 80) {
        this.cellSize = cellSize;
        this.invCellSize = 1 / cellSize;
        this.cols = Math.ceil(worldW / cellSize);
        this.rows = Math.ceil(worldH / cellSize);
        let totalBuckets = this.cols * this.rows;
        this.buckets = new Array(totalBuckets);
        for (let i = 0; i < totalBuckets; i++) {
            this.buckets[i] = [];
        }
    },

    clear() {
        for (let i = 0; i < this.buckets.length; i++) {
            this.buckets[i].length = 0; // zero-alloc fast clear
        }
    },

    build(nodeList) {
        if (!this.buckets || this.buckets.length === 0) {
            this.init(
                typeof WORLD_W !== 'undefined' ? WORLD_W : 3840,
                typeof WORLD_H !== 'undefined' ? WORLD_H : 2400,
                this.cellSize
            );
        }
        this.clear();
        let cols = this.cols;
        let rows = this.rows;
        let inv = this.invCellSize;

        for (let i = 0; i < nodeList.length; i++) {
            let n = nodeList[i];
            if (!n || typeof n.x !== 'number' || typeof n.y !== 'number' || isNaN(n.x) || isNaN(n.y)) continue;
            let cx = Math.floor(n.x * inv);
            let cy = Math.floor(n.y * inv);
            if (isNaN(cx) || cx < 0) cx = 0; else if (cx >= cols) cx = cols - 1;
            if (isNaN(cy) || cy < 0) cy = 0; else if (cy >= rows) cy = rows - 1;
            let idx = cy * cols + cx;
            if (this.buckets[idx]) {
                this.buckets[idx].push(n);
            }
        }
    },

    /**
     * Resolves all body repulsion collision pairs using forward-neighbor cell checking.
     * Prevents duplicate collision checks and avoids O(N^2) pairwise comparisons.
     */
    resolveCollisions() {
        let cols = this.cols;
        let rows = this.rows;
        let buckets = this.buckets;

        // 4 Forward-neighbor offsets: [dx, dy]
        // 1. Right (1, 0)
        // 2. Down-Right (1, 1)
        // 3. Down (0, 1)
        // 4. Down-Left (-1, 1)
        const neighborOffsets = [
            [1, 0],
            [1, 1],
            [0, 1],
            [-1, 1]
        ];

        for (let cy = 0; cy < rows; cy++) {
            let rowOffset = cy * cols;
            for (let cx = 0; cx < cols; cx++) {
                let cellIdx = rowOffset + cx;
                let b1 = buckets[cellIdx];
                let len1 = b1.length;
                if (len1 === 0) continue;

                // 1. Internal cell pairs (i vs j where j > i)
                for (let i = 0; i < len1; i++) {
                    let n1 = b1[i];
                    for (let j = i + 1; j < len1; j++) {
                        this._collideNodes(n1, b1[j]);
                    }
                }

                // 2. Forward adjacent cell pairs
                for (let o = 0; o < 4; o++) {
                    let ncx = cx + neighborOffsets[o][0];
                    let ncy = cy + neighborOffsets[o][1];

                    if (ncx >= 0 && ncx < cols && ncy >= 0 && ncy < rows) {
                        let b2 = buckets[ncy * cols + ncx];
                        let len2 = b2.length;
                        if (len2 === 0) continue;

                        for (let i = 0; i < len1; i++) {
                            let n1 = b1[i];
                            for (let j = 0; j < len2; j++) {
                                this._collideNodes(n1, b2[j]);
                            }
                        }
                    }
                }
            }
        }
    },

    _collideNodes(n1, n2) {
        let dx = n2.x - n1.x;
        let dy = n2.y - n1.y;
        let distSq = dx * dx + dy * dy;
        let minDist = n1.size + n2.size;
        let proxDist = minDist * 1.5;

        // Accumulate proximity crowding density
        if (distSq < proxDist * proxDist && distSq > 0.0001) {
            n1.crowdingDensity = (n1.crowdingDensity || 0) + 0.15;
            n2.crowdingDensity = (n2.crowdingDensity || 0) + 0.15;

            if (distSq < minDist * minDist) {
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

                // Record compression strain from physical overlap
                n1.compressionStrain = (n1.compressionStrain || 0) + (overlap / Math.max(1, n1.size));
                n2.compressionStrain = (n2.compressionStrain || 0) + (overlap / Math.max(1, n2.size));
            }
        }
    },

    /**
     * Fast O(1) point-to-node proximity lookup.
     * @param {number} x - World X coordinate
     * @param {number} y - World Y coordinate
     * @param {number} margin - Extra hit distance margin
     * @returns {Node|null} Closest node within radius, or null
     */
    findNodeAt(x, y, margin = 0) {
        if (!this.buckets || this.buckets.length === 0) return null;
        let inv = this.invCellSize;
        let cx = Math.floor(x * inv);
        let cy = Math.floor(y * inv);
        let minCx = Math.max(0, cx - 1);
        let maxCx = Math.min(this.cols - 1, cx + 1);
        let minCy = Math.max(0, cy - 1);
        let maxCy = Math.min(this.rows - 1, cy + 1);

        let closest = null;
        let closestDist = Infinity;

        for (let r = minCy; r <= maxCy; r++) {
            let rowOffset = r * this.cols;
            for (let c = minCx; c <= maxCx; c++) {
                let bucket = this.buckets[rowOffset + c];
                for (let i = 0; i < bucket.length; i++) {
                    let n = bucket[i];
                    let dx = n.x - x;
                    let dy = n.y - y;
                    let d = Math.sqrt(dx * dx + dy * dy);
                    let hitRadius = n.size + margin;
                    if (d <= hitRadius && d < closestDist) {
                        closest = n;
                        closestDist = d;
                    }
                }
            }
        }
        return closest;
    },

    /**
     * Fast radius search executing callback on matching nodes.
     */
    queryRadius(x, y, radius, callback) {
        if (!this.buckets || this.buckets.length === 0) return;
        let inv = this.invCellSize;
        let minCx = Math.max(0, Math.floor((x - radius) * inv));
        let maxCx = Math.min(this.cols - 1, Math.floor((x + radius) * inv));
        let minCy = Math.max(0, Math.floor((y - radius) * inv));
        let maxCy = Math.min(this.rows - 1, Math.floor((y + radius) * inv));
        let rSq = radius * radius;

        for (let cy = minCy; cy <= maxCy; cy++) {
            let rowOffset = cy * this.cols;
            for (let cx = minCx; cx <= maxCx; cx++) {
                let bucket = this.buckets[rowOffset + cx];
                for (let i = 0; i < bucket.length; i++) {
                    let n = bucket[i];
                    let dx = n.x - x;
                    let dy = n.y - y;
                    if (dx * dx + dy * dy <= rSq) {
                        if (callback(n) === false) return;
                    }
                }
            }
        }
    }
};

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

        let damping = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.damping !== undefined) ? WorldGenome.constants.damping : 0.85;
        let elasticity = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.boundaryElasticity !== undefined) ? WorldGenome.constants.boundaryElasticity : 0.40;

        // Damping/friction reduces oscillation and brings branch structures to rest
        vx *= damping;
        vy *= damping;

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
            n.px = n.x + Math.abs(vx) * elasticity;
        } else if (n.x > WORLD_W - pad) {
            n.x = WORLD_W - pad;
            n.px = n.x - Math.abs(vx) * elasticity;
        }
        if (n.y < pad) {
            n.y = pad;
            n.py = n.y + Math.abs(vy) * elasticity;
        } else if (n.y > WORLD_H - pad) {
            n.y = WORLD_H - pad;
            n.py = n.y - Math.abs(vy) * elasticity;
        }
    }

    // Initialize physical strain accumulators for this physics step
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        n.compressionStrain = 0;
        n.crowdingDensity = 0;
        n.tensionStrain = 0;
    }

    // === 2. ITERATIVE CONSTRAINTS SOLVER ===
    // Loops multiple times to distribute forces evenly across complex chains
    const constraintIterations = 3;
    for (let iter = 0; iter < constraintIterations; iter++) {

        // --- CONSTRAINT A: BODY REPULSION (Spatial Hash Grid O(N)) ---
        // Efficiently prevents nodes from overlapping physically using spatial hash partitioning
        SpatialHashGrid.build(nodes);
        SpatialHashGrid.resolveCollisions();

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
            let baseDistStiff = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.distanceSpringStiffness !== undefined) ? WorldGenome.constants.distanceSpringStiffness : 0.50;
            let stiffness = baseDistStiff * n.getStructuralRigidity();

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

            // Track tension strain
            let distStrain = Math.abs(dist - restLength) / restLength;
            n.tensionStrain = Math.max(n.tensionStrain || 0, distStrain);
            p.tensionStrain = Math.max(p.tensionStrain || 0, distStrain * 0.5);

            // Tension failure check: snaps connector if stretched too far
            let maxTension = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.maxTensionThreshold !== undefined) ? WorldGenome.constants.maxTensionThreshold : 1.50;
            if (Math.abs(dist - restLength) > restLength * maxTension) {
                detachNode(n, true);
            }
        }

        // --- CONSTRAINT C: ANGULAR RESTORATION SPRINGS ---
        // Stiff joints pull children back towards their genetic slot orientation.
        for (let i = 0; i < nodes.length; i++) {
            let p = nodes[i];
            if (!p) continue;

            // Compute baseline global rotation based on connector direction angle
            if (p.parentNode && !p.isDetached) {
                let dx = p.x - p.parentNode.x;
                let dy = p.y - p.parentNode.y;
                let angFromParent = Math.atan2(dy, dx);
                let pSlot = (p.parentSlotIndex !== null && p.parentSlotIndex !== undefined) ? p.parentSlotIndex : 0;
                let slotAng = (typeof p.getSlotIntervalAngle === 'function') ? p.getSlotIntervalAngle() : Math.PI / 3;
                p.baseAngle = angFromParent + Math.PI - pSlot * slotAng;
            }
            if (typeof p.baseAngle !== 'number' || isNaN(p.baseAngle)) {
                p.baseAngle = -Math.PI / 2;
            }

            // Apply angular restoration torque to children
            for (let slotIdx in p.occupiedSlots) {
                let c = p.occupiedSlots[slotIdx];
                if (!c || c.isDetached) continue;

                // Target orientation based on slots and base angle
                let slotAng = (typeof p.getSlotIntervalAngle === 'function') ? p.getSlotIntervalAngle() : Math.PI / 3;
                let targetAngle = p.baseAngle + Number(slotIdx) * slotAng;

                let dx = c.x - p.x;
                let dy = c.y - p.y;
                let currentAngle = Math.atan2(dy, dx);

                let dAng = targetAngle - currentAngle;
                // Normalize angle delta to -PI..PI range
                while (dAng > Math.PI) dAng -= Math.PI * 2;
                while (dAng < -Math.PI) dAng += Math.PI * 2;

                let dist = Math.sqrt(dx * dx + dy * dy);
                let baseAngStiff = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.angularSpringStiffness !== undefined) ? WorldGenome.constants.angularSpringStiffness : 0.15;
                let rigidity = (typeof c.getStructuralRigidity === 'function') ? c.getStructuralRigidity() : 1.0;
                let restoreStiffness = baseAngStiff * rigidity;

                // Calculate restoration force vectors
                let fx = -Math.sin(currentAngle) * dAng * dist * restoreStiffness;
                let fy = Math.cos(currentAngle) * dAng * dist * restoreStiffness;

                if (!isNaN(fx) && !isNaN(fy)) {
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

    // Finalize physical stress synthesis across nodes
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        let compNorm = Math.min(1.0, (n.compressionStrain || 0) / constraintIterations);
        let crowdNorm = Math.min(1.0, (n.crowdingDensity || 0) / constraintIterations);
        let tensNorm = Math.min(1.0, (n.tensionStrain || 0));
        n.physicalStress = Math.min(1.0, compNorm * 0.55 + crowdNorm * 0.40 + tensNorm * 0.30);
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
                if (!parent.firedSlots) parent.firedSlots = {};
                parent.firedSlots[slotIdx] = true;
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
