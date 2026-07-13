// simulation.js
// ─────────────────────────────────────────────────────────────────────────────
// STATE & LOOP
let simIsPaused = false;
let simTickCount = 0;
let totalNodes = 0;
let nodes = [];
let seedNode = null;

function initSimulation() {
    simIsPaused = false;
    simTickCount = 0;
    nodes = [];

    // Spawn seed at the exact middle of the world
    let cx = WORLD_W / 2;
    let cy = WORLD_H / 2;

    if (typeof Genome !== 'undefined' && typeof Node !== 'undefined') {
        let defaultGenome = new Genome();
        // Indices: 0=Photo, 1=Vascular, 2=Motile, 3=Defense, 4=Storage, 5=Root, 6=Structure, 7=Sensing
        // Seed traits: 40% Storage, 20% Root, 20% Vascular, 10% Photo, 10% Structure
        let seedTraits = [0.1, 0.2, 0.0, 0.0, 0.4, 0.2, 0.0, 0.0];

        seedNode = new Node(cx, cy, defaultGenome, seedTraits, null, 0);
        seedNode.isAnchored = true;
        // Start with some resources
        seedNode.water = seedNode.getWaterCapacity();
        seedNode.sugar = seedNode.getSugarCapacity();
        nodes.push(seedNode);
    }

    totalNodes = nodes.length;
}

// ─────────────────────────────────────────────────────────────────────────────
// PHASE 2: RESOURCE TRANSPORT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Compute and apply water flow between all connected node pairs.
 * 
 * WATER POTENTIAL GRADIENT:
 * Each node has a "water potential" Ψ = water / waterCapacity (0..1).
 * Water flows from HIGH Ψ to LOW Ψ, like water flowing downhill.
 * 
 * HOW A NODE DECIDES WHERE TO SEND WATER:
 * It doesn't actively decide — it's passive physics. For each connected 
 * neighbor, the gradient (Ψ_self - Ψ_neighbor) determines:
 *   - If positive: water flows OUT to that neighbor
 *   - If negative: water flows IN from that neighbor
 *   - If zero: no flow (equilibrium)
 * 
 * HOW MUCH FLOWS:
 * flowAmount = gradient × connector.thickness × genome.hydraulicConductivity
 * Thicker connectors carry more water. The gradient magnitude determines speed.
 * 
 * WHAT CREATES THE GRADIENT:
 * - Transpiration: leaf-like nodes (high light_response trait) lose water to air
 *   proportional to local light. This lowers their Ψ, creating suction.
 * - Root absorption: root-like nodes absorb from the environment, raising their Ψ.
 * - Together, this creates a natural flow: roots → stems → leaves
 */
function computeWaterFlow() {
    // Process each node — compute flow with all connected neighbors
    // We use a "half-edge" approach: only process flow through a node's OWN
    // connector (to parent), so each edge is processed exactly once.

    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive || !n.parentNode || n.isDetached) continue;
        if (!n.parentNode.alive) continue;

        let parent = n.parentNode;
        let connector = n.connector;

        // Water potential gradient: child → parent
        let childPsi = n.getWaterPotential();
        let parentPsi = parent.getWaterPotential();
        let gradient = childPsi - parentPsi;  // positive = child has more water

        // Flow amount = gradient × thickness × conductivity
        let flowAmount = gradient * connector.thickness * n.genome.hydraulicConductivity;

        // Clamp: can't send more than what the sender has, or more than receiver can hold
        if (flowAmount > 0) {
            // Child → Parent (child has more water)
            flowAmount = min(flowAmount, n.water);
            flowAmount = min(flowAmount, parent.getWaterCapacity() - parent.water);
        } else {
            // Parent → Child (parent has more water)
            flowAmount = max(flowAmount, -parent.water);
            flowAmount = max(flowAmount, -(n.getWaterCapacity() - n.water));
        }

        // Apply transfer
        n.water -= flowAmount;
        parent.water += flowAmount;

        // Track absolute flow through this connector (for canalization)
        let absFlow = abs(flowAmount);
        n.connector_waterFlow = absFlow;
        connector.waterChannel.flowRate = absFlow;
        connector.waterChannel.flowVal = flowAmount; // signed: positive = child→parent
    }
}

/**
 * Compute and apply sugar flow between all connected node pairs.
 * 
 * SUGAR CONCENTRATION GRADIENT:
 * Each node has sugar concentration = sugar / sugarCapacity (0..1).
 * Sugar flows from HIGH concentration (source) to LOW concentration (sink).
 * 
 * SOURCES: Nodes doing photosynthesis (high light_response + good light) produce
 * sugar, raising their concentration.
 * 
 * SINKS: Nodes consuming sugar (respiration, growth) but not producing any
 * become low-concentration sinks.
 * 
 * This creates a natural flow: leaves → stems → roots, the reverse of water flow.
 * Together, water and sugar form a two-way transport system through the same
 * connector network — just like xylem and phloem in real plants.
 */
function computeSugarFlow() {
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive || !n.parentNode || n.isDetached) continue;
        if (!n.parentNode.alive) continue;

        let parent = n.parentNode;
        let connector = n.connector;

        // Sugar concentration gradient: child → parent
        let childConc = n.getSugarPotential();
        let parentConc = parent.getSugarPotential();
        let gradient = childConc - parentConc;  // positive = child has more sugar

        // Flow amount = gradient × thickness × conductivity
        let flowAmount = gradient * connector.thickness * n.genome.sugarConductivity;

        // Clamp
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

        // Track flow
        let absFlow = abs(flowAmount);
        n.connector_sugarFlow = absFlow;
        connector.sugarChannel.flowRate = absFlow;
        connector.sugarChannel.flowVal = flowAmount; // signed: positive = child→parent
    }
}

/**
 * Transpiration: nodes lose water to air proportional to:
 *   - Their light_response trait allocation (leaf-like = more transpiration)
 *   - Local light intensity (more light = more water loss)
 *   - Their size
 * 
 * This is the ENGINE that drives water flow through the entire organism.
 * Without transpiration, there's no gradient, and water just sits still.
 * In real plants, this is called the transpiration-cohesion-tension mechanism.
 */
function computeTranspiration() {
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        let localLight = getLightAt(n.x, n.y);

        // Transpiration = light_response_trait × localLight × transpirationRate × size
        // trait[0] = light_response (Photo)
        let loss = n.traits[0] * localLight * n.genome.transpirationRate * n.size;

        // Can't lose more water than we have
        loss = min(loss, n.water);

        n.water -= loss;
        n.transpirationLoss = loss;
    }
}

/**
 * Update connector thickness based on resource flow (canalization).
 * 
 * High flow → connector thickens → can carry more flow → positive feedback loop.
 * No flow → connector decays → thins → eventually severs → detachment.
 * 
 * This is how vascular strands self-organize without a blueprint.
 */
function updateConnectors() {
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive || !n.parentNode || n.isDetached) continue;

        let connector = n.connector;
        let totalFlow = n.connector_waterFlow + n.connector_sugarFlow;

        // Canalization: thicken proportional to flow
        connector.thickness += n.genome.canalizationRate * totalFlow;

        // Natural decay: thin when no flow
        connector.thickness -= n.genome.connectorDecayRate * (1.0 - min(totalFlow, 1.0));

        // Clamp
        connector.thickness = constrain(connector.thickness, 0, n.genome.thicknessCap);

        // If thickness drops to 0, sever the connection
        if (connector.thickness <= 0) {
            n.isDetached = true;
            // Remove from parent's children list
            if (n.parentNode) {
                let idx = n.parentNode.childNodes.indexOf(n);
                if (idx >= 0) n.parentNode.childNodes.splice(idx, 1);
                n.parentNode = null;
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// PHASE 2: DEATH & DECOMPOSITION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Process decomposition for dead nodes.
 * Dead tissue:
 *   - Stays in place, rendered grey/faded
 *   - Releases resources to environment over time
 *   - Eventually fully decomposes (can be removed)
 */
function processDecomposition() {
    for (let i = nodes.length - 1; i >= 0; i--) {
        let n = nodes[i];
        if (n.alive) continue;

        // Record death tick if not already set
        if (n.deathTick < 0) {
            n.deathTick = simTickCount;
        }

        // Release resources to environment
        let waterRelease = n.water * n.genome.decompositionRate;
        let sugarRelease = n.sugar * n.genome.decompositionRate;

        if (waterRelease > 0.001) {
            // Return water to the environment field
            let { col, row } = worldToCell(n.x, n.y);
            if (inBounds(col, row)) {
                waterField[row][col] = min(envParams.waterMaxCapacity, waterField[row][col] + waterRelease * 0.01);
            }
            n.water -= waterRelease;
        }

        if (sugarRelease > 0.001) {
            // Sugar decomposes into nutrients
            depositNutrients(n.x, n.y, sugarRelease * 0.01);
            n.sugar -= sugarRelease;
        }

        // Update decomposition progress
        n.decompositionProgress = constrain(n.decompositionProgress + n.genome.decompositionRate, 0, 1);

        // Fully decomposed → remove from simulation
        if (n.decompositionProgress >= 1.0) {
            // Disconnect from parent
            if (n.parentNode) {
                let idx = n.parentNode.childNodes.indexOf(n);
                if (idx >= 0) n.parentNode.childNodes.splice(idx, 1);
            }
            // Orphan all children (they become independent roots)
            for (let child of n.childNodes) {
                child.parentNode = null;
                child.isDetached = true;
            }
            nodes.splice(i, 1);
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN UPDATE LOOP
// ─────────────────────────────────────────────────────────────────────────────

function updateSimulation() {
    if (simIsPaused) return;

    // Increment tick
    simTickCount++;

    // ── STEP 1: Per-node environment sampling, metabolism, resource gathering ──
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        let prevWater = n.water;
        let prevSugar = n.sugar;

        n.age++;

        // Base consumption (Respiration costs BOTH water and sugar)
        let respRate = n.getMetabolicRate();
        n.water -= respRate;
        n.sugar -= respRate;

        // Gather sugar (Photosynthesis)
        let lightLvl = getLightAt(n.x, n.y);
        let photoProduced = n.traits[0] * n.size * lightLvl * 0.015; // 0=Photo trait
        n.sugar = min(n.getSugarCapacity(), n.sugar + photoProduced);

        // Gather water from environment (Roots)
        let thirst = n.getWaterCapacity() - n.water;
        if (thirst > 0) {
            // max gathering rate per tick based on size and Root trait (trait index 5)
            // Reduced baseline offset from 0.1 to 0.01 so leaf nodes cannot gather water from ground.
            let maxGather = 0.05 * n.size * (0.0001 + n.traits[5] * 2.0);
            let amount = min(thirst, maxGather);
            let gathered = consumeWater(n.x, n.y, amount);
            n.water += gathered;
        }

        // ── STEP 2: Transpiration (Phase 2) ──
        // (handled below in computeTranspiration for clarity)

        // Turgor logic
        n.turgor = constrain(n.water / max(1, n.getWaterCapacity()), 0, 1);

        // Stress logic (starving of either resource increases stress)
        let sugarRatio = constrain(n.sugar / max(1, n.getSugarCapacity()), 0, 1);
        n.stress = (1.0 - n.turgor) * 0.5 + (1.0 - sugarRatio) * 0.5;

        // Track resource deltas (for future genome rule conditions)
        n.waterDelta = n.water - prevWater;
        n.sugarDelta = n.sugar - prevSugar;
    }

    // ── STEP 3: Transpiration (Phase 2) ──────────────────────────────────────
    computeTranspiration();

    // ── STEP 4: Resource flow through connectors (Phase 2) ──────────────────
    computeWaterFlow();
    computeSugarFlow();

    // ── STEP 5: Update connectors (canalization + decay) (Phase 2) ──────────
    updateConnectors();

    // ── STEP 5.5: Physics (Verlet Integration) ───────────────────────────────
    computePhysics();

    // ── STEP 6: Size growth ─────────────────────────────────────────────────
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        if (n.sugar > 0 && n.water > 0 && n.size < n.getSizeCap()) {
            let growAmount = n.genome.growthRate * min(n.sugar, n.water);
            let sugarCost = growAmount * n.genome.growthSugarCost;
            let waterCost = growAmount * n.genome.growthWaterCost;

            if (n.sugar >= sugarCost && n.water >= waterCost) {
                n.size = min(n.getSizeCap(), n.size + growAmount);
                n.sugar -= sugarCost;
                n.water -= waterCost;
            }
        }
    }

    // ── STEP 7: Genome Rule Execution (Phase 3) ─────────────────────────────
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;
        
        // Reset per-tick flags
        n.wantsToGrow = false;
        n.growBias = null;
        
        // Execute fast compiled functions
        if (n.genome.compiledRules) {
            for (let rule of n.genome.compiledRules) {
                if (rule.check(n)) {
                    rule.execute(n);
                }
            }
        }
    }

    // ── STEP 8: Meristem Growth (Phase 3) ───────────────────────────────────
    // We do this in a separate loop so we don't accidentally evaluate newly spawned nodes 
    // in the same tick they were born, preventing infinite spawn loops.
    let numCurrentNodes = nodes.length;
    for (let i = 0; i < numCurrentNodes; i++) {
        let n = nodes[i];
        if (!n.alive) continue;
        
        if (n.wantsToGrow && n.size >= n.getSizeCap() * n.genome.sizeMaturityThreshold) {
            // Find next available slot
            let totalSlots = Math.floor(Math.PI * 2 / n.slotIntervalAngle);
            
            for (let offset = 1; offset <= totalSlots / 2; offset++) {
                let checkSlots = [
                    (n.parentSlotIndex + offset) % totalSlots,
                    (n.parentSlotIndex - offset + totalSlots) % totalSlots
                ];
                
                let foundSlot = false;
                for (let s of checkSlots) {
                    if (!n.occupiedSlots[s]) {
                        // Slot available! Spawn child.
                        let slotAngle = s * n.slotIntervalAngle;
                        // Child base angle is absolute rotation from parent's rotation
                        let absoluteAngle = n.baseAngle + slotAngle;
                        
                        let spawnDist = n.size + 2.0;
                        let cx = n.x + Math.cos(absoluteAngle) * spawnDist;
                        let cy = n.y + Math.sin(absoluteAngle) * spawnDist;
                        
                        // Pass bias from rule, otherwise fallback to genome default
                        let bias = n.growBias || n.genome.startingChildAllocation;
                        
                        let child = new Node(cx, cy, n.genome, bias, n, absoluteAngle);
                        // Endow child with the exact cost paid by parent
                        n.sugar -= n.growSugarCost;
                        n.water -= n.growWaterCost;
                        child.sugar = n.growSugarCost;
                        child.water = n.growWaterCost;

                        // Child's parent connector points back (-PI)
                        child.parentSlotIndex = Math.floor(Math.PI / child.slotIntervalAngle) % totalSlots;
                        
                        n.occupiedSlots[s] = child;
                        n.childNodes.push(child);
                        nodes.push(child);
                        
                        foundSlot = true;
                        break;
                    }
                }
                if (foundSlot) break;
            }
        }
    }

    // ── STEP 9: Death checks (Phase 2) ──────────────────────────────────────
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (!n.alive) continue;

        // Die if completely desiccated, starved, over-stressed, or too old
        if (n.water <= 0 || n.sugar <= 0 ||
            n.stress > n.genome.deathStressThreshold ||
            n.age > n.genome.maxAge) {
            n.alive = false;
        }
    }

    // ── STEP 8: Decomposition of dead nodes (Phase 2) ───────────────────────
    processDecomposition();

    // Update total count
    totalNodes = nodes.length;

    // Record graph data for the current tick
    if (typeof nodeRecorder !== 'undefined') {
        nodeRecorder.update();
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// PHASE 3: PHYSICS (Verlet Integration)
// ─────────────────────────────────────────────────────────────────────────────

function computePhysics() {
    let dt = 1.0; 
    
    // 1. Integration (update positions)
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (n.isAnchored) {
            n.px = n.x;
            n.py = n.y;
            continue;
        }

        let vx = n.x - n.px;
        let vy = n.y - n.py;
        
        // Apply damping (friction)
        vx *= 0.85; 
        vy *= 0.85;

        // Apply global gravity (if configured, else 0)
        let ax = 0;
        let ay = 0; // Removed gravity

        n.px = n.x;
        n.py = n.y;
        
        n.x += vx + ax * dt * dt;
        n.y += vy + ay * dt * dt;
        
        // Floor boundary
        if (n.y > WORLD_H - n.size) {
            n.y = WORLD_H - n.size;
            n.px = n.x + vx * 0.5; // friction on floor
        }
    }

    // 2. Constraints Solver
    const constraintIterations = 3;
    for (let iter = 0; iter < constraintIterations; iter++) {
        
        // A. Repulsion (Hard Collision)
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
        
        // B. Distance Constraints (Connectors)
        for (let i = 0; i < nodes.length; i++) {
            let n = nodes[i];
            if (!n.parentNode || n.isDetached) continue;
            
            let p = n.parentNode;
            let dx = n.x - p.x;
            let dy = n.y - p.y;
            let dist = Math.sqrt(dx * dx + dy * dy) || 1;
            
            let restLength = n.size + p.size + 2.0; 
            
            let diff = (dist - restLength) / dist;
            let stiffness = 0.5; 
            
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
            
            // Connector Breaking
            if (Math.abs(dist - restLength) > restLength * 1.5) { 
                n.isDetached = true;
                // clear slot
                for (let k in p.occupiedSlots) {
                    if (p.occupiedSlots[k] === n) delete p.occupiedSlots[k];
                }
            }
        }
        
        // C. Angular Constraints
        for (let i = 0; i < nodes.length; i++) {
            let p = nodes[i];
            
            if (p.parentNode && !p.isDetached) {
                let dx = p.x - p.parentNode.x;
                let dy = p.y - p.parentNode.y;
                let angFromParent = Math.atan2(dy, dx);
                p.baseAngle = angFromParent - p.parentSlotIndex * p.slotIntervalAngle - Math.PI;
            }
            
            for (let slotIdx in p.occupiedSlots) {
                let c = p.occupiedSlots[slotIdx];
                if (!c || c.isDetached) continue;
                
                let targetAngle = p.baseAngle + slotIdx * p.slotIntervalAngle;
                
                let dx = c.x - p.x;
                let dy = c.y - p.y;
                let currentAngle = Math.atan2(dy, dx);
                
                let dAng = targetAngle - currentAngle;
                while (dAng > Math.PI) dAng -= Math.PI * 2;
                while (dAng < -Math.PI) dAng += Math.PI * 2;
                
                let dist = Math.sqrt(dx * dx + dy * dy);
                let restoreStiffness = 0.15; 
                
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

function stepSimulation() {
    let wasPaused = simIsPaused;
    simIsPaused = false;
    updateSimulation();
    simIsPaused = true;
}

/**
 * Spawn a test organism: 3 roots → vascular → vascular → 3 leaves
 * 
 * Structure:
 *        Leaf1   Leaf2   Leaf3
 *           \     |     /
 *          [ Vascular Upper ]
 *                |
 *          [ Vascular Lower ]
 *           /    |    \
 *        Root1  Root2  Root3
 * 
 * Water flows: roots → vascular → leaves (driven by transpiration)
 * Sugar flows: leaves → vascular → roots (driven by photosynthesis)
 */
function spawnTestChain() {
    // Clear existing nodes
    nodes = [];
    nextNodeId = 1;

    let cx = WORLD_W / 2;
    let cy = WORLD_H / 2;
    let genome = new Genome();

    // Helper to create and register a node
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

    // Trait presets
    // 0=Photo, 1=Vascular, 2=Motile, 3=Defense, 4=Storage, 5=Root, 6=Structure, 7=Sensing
    let rootTraits = [0.05, 0.05, 0.0, 0.0, 0.1, 0.70, 0.1, 0.0];
    let vascTraits = [0.05, 0.55, 0.0, 0.0, 0.1, 0.00, 0.25, 0.0];
    let leafTraits = [0.70, 0.10, 0.0, 0.0, 0.05, 0.00, 0.05, 0.05];

    let vSpacing = 80;   // vertical spacing between tiers
    let hSpread = 70;   // horizontal spread for root/leaf fans

    // ── Lower Vascular Hub (center) ─────────────────────────────────────
    let vascLower = makeNode(cx, cy + 20, vascTraits, null, -Math.PI / 2, 14, 0, 0.5, 0.5, null, false);

    // ── 3 Root Nodes (below lower vascular) ─────────────────────────────
    let rootY = cy + 20 + vSpacing;
    makeNode(cx - hSpread, rootY, rootTraits, vascLower, Math.PI / 2 - 0.4, 16, 3.0, 1.0, 0.2, 4, true);
    makeNode(cx, rootY + 15, rootTraits, vascLower, Math.PI / 2, 18, 3.5, 1.0, 0.2, 3, true);
    makeNode(cx + hSpread, rootY, rootTraits, vascLower, Math.PI / 2 + 0.4, 16, 3.0, 1.0, 0.2, 2, true);

    // ── Upper Vascular Hub (above lower vascular) ───────────────────────
    let vascUpper = makeNode(cx, cy + 20 - vSpacing, vascTraits, vascLower, -Math.PI / 2, 14, 4.0, 0.5, 0.5, 0, false);

    // ── 3 Leaf Nodes (above upper vascular) ─────────────────────────────
    let leafY = cy + 20 - vSpacing * 2;
    makeNode(cx - hSpread, leafY, leafTraits, vascUpper, -Math.PI / 2 + 0.4, 20, 2.0, 0.5, 0.3, 5, false);
    makeNode(cx, leafY - 15, leafTraits, vascUpper, -Math.PI / 2, 22, 2.5, 0.5, 0.3, 0, false);
    makeNode(cx + hSpread, leafY, leafTraits, vascUpper, -Math.PI / 2 - 0.4, 20, 2.0, 0.5, 0.3, 1, false);

    seedNode = vascLower;
    totalNodes = nodes.length;
}

