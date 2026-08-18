// node.js
// ─────────────────────────────────────────────────────────────────────────────
// The Node class is the basic structural, metabolic, and physical building block
// of the organism. In this simulation, there are no separate classes for Leaves,
// Roots, or Stems. Instead, every segment is a Node, and its specific behavior
// (gathering light, absorbing water, transporting nutrients, or physical structure)
// is determined by its 8-channel genetic Trait Matrix.
// ─────────────────────────────────────────────────────────────────────────────

let nextNodeId = 1; // Global counter to assign a unique incrementing ID to each node

class Node {
    /**
     * Creates a new structural/physiological node.
     * @param {number} x - Initial absolute horizontal position in world coordinates.
     * @param {number} y - Initial absolute vertical position in world coordinates.
     * @param {Genome} genome - Reference to the genome defining species-wide rules and constraints.
     * @param {Array<number>} traitMatrix - Array of 8 normalized floats (summing to 1.0) defining traits:
     *                                      [Photo, Vascular, Motile, Defense, Storage, Root, Structure, Sensing]
     * @param {Node|null} parentNode - The parent node this node branched from. Null for the initial seed.
     * @param {number} directionAngle - The orientation angle (in radians) of this node's parent connector.
     */
    constructor(x, y, genome, traitMatrix, parentNode = null, directionAngle = 0) {
        // === IDENTITY ===
        this.id = nextNodeId++;
        let safeX = (typeof x === 'number' && !isNaN(x)) ? x : (typeof WORLD_W !== 'undefined' ? WORLD_W / 2 : 1920);
        let safeY = (typeof y === 'number' && !isNaN(y)) ? y : (typeof WORLD_H !== 'undefined' ? WORLD_H / 2 : 1200);
        this.x = safeX; // Current X coordinate in physics engine
        this.y = safeY; // Current Y coordinate in physics engine

        // === VERLET INTEGRATION PHYSICS STATE ===
        // Instead of storing velocity directly (vx, vy), Verlet physics derives
        // velocity by subtracting the previous frame's coordinates (px, py) from the current.
        this.px = safeX; // Previous frame X coordinate
        this.py = safeY; // Previous frame Y coordinate
        this.baseAngle = (typeof directionAngle === 'number' && !isNaN(directionAngle)) ? directionAngle : -Math.PI / 2; // Absolute angular orientation

        this.age = 0; // Lifespan counter measured in simulation ticks
        this.alive = true; // State flag; dead nodes decompose and eventually disappear

        // === GENOME & TRAITS ===
        this.genome = genome;
        this.traits = traitMatrix; // Immutable birth allocation of metabolic functions
        this.generation = parentNode ? (parentNode.generation || 1) : 1;
        this.mutationLog = []; // Human-readable mutation history log vs parent

        // === PHYSICAL PHYSIOLOGY ===
        // Nodes start tiny if they branch from a parent (budding), but the initial seed starts mature.
        this.size = parentNode ? 2.0 : 12.0;
        this.turgor = 1.0; // Water pressure fraction (0..1), calculated as water / capacity
        this.stress = 0.0; // Combined starvation/dehydration metric that leads to death if too high

        // === RESOURCE RESIDUALS ===
        // Seed starts with a full resource container. Budding children start empty and receive
        // their initial resources from the parent node during the spawning tick.
        this.water = parentNode ? 0 : this.getWaterCapacity();
        this.sugar = parentNode ? 0 : this.getSugarCapacity();

        // === PHYSIOLOGICAL TRACKING (For UI, Graphs, and Genome Rules) ===
        this.waterDelta = 0; // Net water gain/loss during this tick
        this.sugarDelta = 0; // Net sugar gain/loss during this tick
        this.connector_waterFlow = 0; // Absolute value of water transferred through this node's connector
        this.connector_sugarFlow = 0; // Absolute value of sugar transferred through this node's connector
        this.transpirationLoss = 0;    // Water lost to the atmosphere through transpiration
        this.deathTick = -1;           // The global tick count when this node died
        this.decompositionProgress = 0; // Progress bar for structural decay after death (0..1)

        // === NEURAL / CELLULAR SIGNALS ===
        // 8 distinct channels used for signal propagation throughout the network.
        this.emittedSignals = new Float32Array(8); // Signals this node is preparing to broadcast
        this.receivedSignals = new Float32Array(8); // Cumulative signal strengths received from neighbors

        // === STRUCTURAL RELATIONSHIPS ===
        this.parentNode = parentNode; // Reference to parent (xylem/phloem source/sink)
        this.childNodes = [];         // List of child branches
        this.isAnchored = false;      // True if root anchor is fixed in space (Verlet physics cannot move it)
        this.isDetached = false;       // True if physical connector has snapped or been severed

        // === RADIAL MERISTEM CLOCK GEOMETRY ===
        // Clock face layout (6 slots): 0: 6 o'clock (Parent), 1: 8 o'clock, 2: 10 o'clock, 3: 12 o'clock, 4: 2 o'clock, 5: 4 o'clock.
        this.slotIntervalAngle = Math.PI / 3; // 60 degrees. Yields 6 slots.
        this.parentSlotIndex = parentNode ? 0 : null; // Slot 0 = 6 o'clock (points directly to parent)
        this.occupiedSlots = {};              // Maps integer slot index -> child Node reference
        this.firedSlots = {};                 // Developmental invariant: records all slots that have ever fired to prevent duplicate growth
        this.meristemBuildProgress = 0.0;     // Progress (0..1) toward completing the newborn bud
        this.activeBuildSlot = undefined;     // The specific clock face slot index being grown into

        // === DECISION & BEHAVIOR DEBUGGING ===
        // Stores real-time audit traces when selected in Node Explorer
        this.decisionLog = [];                // Rolling ring buffer of recent tick audit records (max 50)
        this.lastDecision = null;             // Most recent tick decision & rule evaluation breakdown

        // === GENOME RULE ENGINE STATE ===
        this.wantsToGrow = false; // Flag set by GROW_MERISTEM rule to request spawning
        this.growBias = null;     // Genome trait allocation parameters to pass to the newborn child
        this.growTargetSlot = null; // Specific slot index targeted for growth (if set by rule)
        this.sizeCapMod = 0;      // Local size limit modifier adjusted by the ADJUST_PROPERTY action

        // === CONNECTOR SEGMENT ===
        // Represents the physical straw (xylem/phloem bridge) connecting this node to its parent.
        this.connector = {
            directionAngle: directionAngle, // Natural rest angle of connection
            length: 0,                      // Calculated physical length of connector
            thickness: 1.0,                 // Physical thickness (increases flow capacity & structural strength)
            waterChannel: { flowRate: 0 },  // Flow metrics (water)
            sugarChannel: { flowRate: 0 }   // Flow metrics (sugar)
        };
    }

    /**
     * Resolves the universal physical Strategy Matrix.
     */
    getTraitWeights() {
        if (typeof WorldGenome !== 'undefined' && WorldGenome.traitWeights) {
            return WorldGenome.traitWeights;
        }
        if (this.genome && this.genome.traitWeights) {
            return this.genome.traitWeights;
        }
        return {
            sizeCap: [40.0, 18.0, 15.0, 15.0, 45.0, 15.0, 25.0, 10.0],
            waterCapacity: [5.0, 6.0, 5.0, 5.0, 50.0, 20.0, 15.0, 5.0],
            sugarCapacity: [5.0, 6.0, 5.0, 5.0, 50.0, 15.0, 35.0, 5.0],
            connectorLength: [1.0, 3.0, 1.0, 1.0, 1.0, 2.0, 1.0, 1.0],
            connectorThickness: [2.0, 14.0, 2.0, 4.0, 8.0, 8.0, 4.0, 2.0],
            structuralRigidity: [0.2, 1.0, 0.4, 0.8, 0.5, 0.8, 0.6, 0.3],
            meristemSlots: [0.0, 6.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
            metabolicCost: [1.5, 0.4, 2.0, 1.0, 0.2, 0.8, 0.3, 1.0]
        };
    }

    /**
     * Performs a mathematical dot-product of the node's local trait profile 
     * and the provided strategy weight matrix from the Universal World Laws.
     * @param {Array} weightArray An array of 8 multipliers mapping to the 8 traits.
     * @returns {number} The dynamically calculated property value.
     */
    getTraitWeightedValue(weightArray) {
        let value = 0;
        for (let i = 0; i < 8; i++) {
            value += this.traits[i] * weightArray[i];
        }
        return value;
    }

    /**
     * Calculates the local maximum size limit of this node based on its traits.
     */
    getSizeCap() {
        return this.getTraitWeightedValue(this.getTraitWeights().sizeCap) + this.sizeCapMod;
    }

    /**
     * Normalizes the current size to a 0..1 fraction relative to its capacity.
     */
    get sizeRatio() {
        return this.size / this.getSizeCap();
    }

    /**
     * Normalizes current sugar storage to a 0..1 fraction.
     */
    get sugarRatio() {
        let cap = this.getSugarCapacity();
        return cap > 0 ? this.sugar / cap : 0;
    }

    /**
     * Normalizes current water storage to a 0..1 fraction.
     */
    get waterRatio() {
        let cap = this.getWaterCapacity();
        return cap > 0 ? this.water / cap : 0;
    }

    /**
     * Normalizes current physical size to a 0..1 fraction of maximum size capacity.
     */
    get sizeRatio() {
        let cap = this.getSizeCap();
        return cap > 0 ? this.size / cap : 0;
    }

    /**
     * Returns 1 if attached to a parent node, 0 if free/autonomous root.
     */
    get isAttached() {
        return (this.parentNode !== null && !this.isDetached) ? 1 : 0;
    }

    /**
     * Returns 1 if independent/free, 0 if attached to a parent.
     */
    get isFree() {
        return this.parentNode === null ? 1 : 0;
    }

    /**
     * Calculates the maximum natural lifespan in ticks based on tissue specialization.
     * Seeds and woody structures live longer; active foliage has natural turnover.
     * @returns {number}
     */
    getMaxAge() {
        let baseDefault = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.baseLifespan)
            ? WorldGenome.constants.baseLifespan
            : 25000;
        let base = (this.genome && typeof this.genome.maxAge === 'number') ? this.genome.maxAge : baseDefault;
        // Free seeds (unattached): Dormant embryo protection (3x longer until germinated)
        if (this.traits[6] > 0.40 && !this.parentNode) return base * 3.0;
        // Wood / Branch structural nodes: Form persistent trunks (1.6x)
        if (this.traits[1] > 0.40) return base * 1.6;
        // Storage tubers: High starch/water banks (2.0x)
        if (this.traits[4] > 0.40) return base * 2.0;
        // Subterranean roots: Enduring ground anchors (1.4x)
        if (this.traits[5] > 0.40) return base * 1.4;
        // Active leaves: Extended lifespan for sustained photosynthesis (2.5x)
        if (this.traits[0] > 0.40) return base * 2.5;
        return base * 1.0;
    }

    /**
     * Capacity scales directly with physical size. Bigger nodes hold more water.
     */
    getWaterCapacity() {
        return this.getTraitWeightedValue(this.getTraitWeights().waterCapacity) * this.size;
    }

    /**
     * Capacity scales directly with physical size. Bigger nodes hold more sugar.
     */
    getSugarCapacity() {
        return this.getTraitWeightedValue(this.getTraitWeights().sugarCapacity) * this.size;
    }

    /**
     * Calculates the respiration rate (resource cost) per tick.
     * Calculated as: Base Cost * Node Size * Trait Weighted Cost
     */
    getMetabolicRate() {
        let costMultiplier = this.getTraitWeightedValue(this.getTraitWeights().metabolicCost);
        let worldResp = (typeof WorldGenome !== 'undefined' && WorldGenome.constants && WorldGenome.constants.baseRespirationRate)
            ? WorldGenome.constants.baseRespirationRate
            : 0.002;
        let baseResp = (this.genome && typeof this.genome.baseRespirationRate === 'number') ? this.genome.baseRespirationRate : worldResp;
        return baseResp * this.size * costMultiplier;
    }

    getConnectorThicknessCap() {
        return this.getTraitWeightedValue(this.getTraitWeights().connectorThickness);
    }

    // === TRAIT GETTERS FOR RULE EVALUATOR ===
    get traitPhoto() { return this.traits[0]; }
    get traitBranch() { return this.traits[1]; }
    get traitVascular() { return this.traits[1]; } // backward compatible alias
    get traitMotile() { return this.traits[2]; }
    get traitDefense() { return this.traits[3]; }
    get traitStorage() { return this.traits[4]; }
    get traitRoot() { return this.traits[5]; }
    get traitSeed() { return this.traits[6]; }
    get traitStructure() { return this.traits[6]; } // backward compatible alias
    get traitSensing() { return this.traits[7]; }

    getSlotIntervalAngle() {
        return Math.PI / 3; // Exactly 60 degrees (6 radial clock slots)
    }

    getConnectorLengthMultiplier() {
        return this.getTraitWeightedValue(this.getTraitWeights().connectorLength);
    }

    getStructuralRigidity() {
        return this.getTraitWeightedValue(this.getTraitWeights().structuralRigidity);
    }

    getMeristemSlots() {
        return 6; // Standard 6-slot radial clock architecture (0: 6 o'clock .. 5: 4 o'clock)
    }

    getMeristemLikelihood() {
        let weights = (typeof WorldGenome !== 'undefined' && WorldGenome.meristemLikelihood)
            ? WorldGenome.meristemLikelihood
            : [0.0, 1.0, 0.0, 0.0, 1.0, 0.8, 1.0, 0.0];
        let val = this.getTraitWeightedValue(weights);
        return Math.max(0.15, val);
    }

    /**
     * Water Potential (Ψ) measures the pressure of water in the node.
     * Normalizes to 0..1. Water flows from high potential to low potential.
     */
    getWaterPotential() {
        let cap = this.getWaterCapacity();
        return cap > 0 ? this.water / cap : 0;
    }

    /**
     * Sugar Potential measures concentration. Sugar diffuses from areas of high
     * concentration (source leaves) to low concentration (sink roots).
     */
    getSugarPotential() {
        let cap = this.getSugarCapacity();
        return cap > 0 ? this.sugar / cap : 0;
    }

    /**
     * Traverses parent and children to compile a list of active connection bridges.
     * Used heavily by the physical spring solver and resource flow algorithms.
     * @returns {Array<Object>} List of neighbors containing the Node reference and Connector bridge.
     */
    getConnectedNeighbors() {
        let neighbors = [];
        if (this.parentNode && !this.isDetached) {
            neighbors.push({ node: this.parentNode, connector: this.connector });
        }
        for (let child of this.childNodes) {
            if (!child.isDetached) {
                neighbors.push({ node: child, connector: child.connector });
            }
        }
        return neighbors;
    }

    /**
     * Finds the root ancestor of this plant organism by following parent links.
     * @returns {Node} The root organism node.
     */
    getRootOrganism() {
        let curr = this;
        let visited = new Set();
        while (curr.parentNode && !curr.isDetached && !visited.has(curr.parentNode)) {
            visited.add(curr);
            curr = curr.parentNode;
        }
        return curr;
    }

    /**
     * Records a structured decision and state audit record for this simulation tick.
     * Maintains a rolling ring buffer of the last 50 decisions for live UI tracing.
     * @param {number} tick - Simulation tick number
     * @param {Object} record - Structured decision audit payload
     */
    recordDecision(tick, record) {
        record.tick = tick;
        record.timestamp = Date.now();
        this.lastDecision = record;

        if (!this.decisionLog) this.decisionLog = [];
        this.decisionLog.push(record);
        if (this.decisionLog.length > 50) {
            this.decisionLog.shift(); // Keep latest 50 entries
        }
    }
}
