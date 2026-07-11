// node.js
// ─────────────────────────────────────────────────────────────────────────────

let nextNodeId = 1;

class Node {
    constructor(x, y, genome, traitMatrix, parentNode = null, directionAngle = 0) {
        // Identity
        this.id = nextNodeId++;
        this.x = x;
        this.y = y;
        this.age = 0;
        this.alive = true;
        
        // Genome & Traits
        this.genome = genome;
        this.traits = traitMatrix; // array of 8 floats, sum=1
        
        // Physical State
        this.size = 12.0; // Starts at 12 radius (diameter 24 = exactly 1 environment tile)
        this.turgor = 1.0;
        this.stress = 0.0;
        
        // Resources (start with some base amounts)
        this.water = this.getWaterCapacity();
        this.sugar = this.getSugarCapacity();
        
        // ── Resource Deltas (Phase 2) ───────────────────────────────────────
        // Track how resources changed this tick (for genome rules in Phase 3)
        this.waterDelta = 0;
        this.sugarDelta = 0;
        
        // ── Flow Tracking (Phase 2) ─────────────────────────────────────────
        // Total resource flow through this node's connector this tick
        this.connector_waterFlow = 0;  // absolute water moved through connector
        this.connector_sugarFlow = 0;  // absolute sugar moved through connector
        
        // ── Transpiration (Phase 2) ─────────────────────────────────────────
        this.transpirationLoss = 0;    // water lost to transpiration this tick
        
        // ── Death & Decomposition (Phase 2) ─────────────────────────────────
        this.deathTick = -1;           // tick when this node died (-1 = still alive)
        this.decompositionProgress = 0; // 0 = freshly dead, 1 = fully decomposed
        
        // Signals
        this.emittedSignals = new Float32Array(8);
        this.receivedSignals = new Float32Array(8);
        
        // Structure
        this.parentNode = parentNode;
        this.childNodes = [];
        this.isAnchored = false;
        this.isDetached = false;       // true if connector has been severed
        
        // Connector (PART OF NODE)
        this.connector = {
            directionAngle: directionAngle,
            length: 0,
            thickness: 1.0,
            waterChannel: { flowRate: 0 },
            sugarChannel: { flowRate: 0 }
        };
    }
    
    getWaterCapacity() {
        return this.genome.baseWaterCapacity * this.size;
    }
    
    getSugarCapacity() {
        return this.genome.baseSugarCapacity * this.size;
    }
    
    getMetabolicRate() {
        let costMultiplier = 0;
        for(let i=0; i<8; i++) {
            costMultiplier += this.traits[i] * this.genome.traitMetabolicCosts[i];
        }
        return this.genome.baseRespirationRate * this.size * costMultiplier;
    }
    
    // ── Water Potential (Phase 2) ───────────────────────────────────────────
    // Ψ = water / waterCapacity — the "fullness fraction"
    // Water flows from high Ψ to low Ψ
    getWaterPotential() {
        let cap = this.getWaterCapacity();
        return cap > 0 ? this.water / cap : 0;
    }
    
    // ── Sugar Potential (Phase 2) ───────────────────────────────────────────
    // Sugar concentration = sugar / sugarCapacity
    // Sugar flows from high concentration to low concentration (source → sink)
    getSugarPotential() {
        let cap = this.getSugarCapacity();
        return cap > 0 ? this.sugar / cap : 0;
    }
    
    // ── Get All Connected Neighbors (Phase 2) ──────────────────────────────
    // Returns parent + children (all nodes connected via connectors)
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
}
