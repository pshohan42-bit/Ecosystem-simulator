// genome.js
// ─────────────────────────────────────────────────────────────────────────────
// Genome holds the flat Structure of Arrays (SoA) for the Bitflag rule engine.
// All strings and dynamic AST rules have been replaced by ultra-fast typed arrays.
// ─────────────────────────────────────────────────────────────────────────────

// SENSORS (What the plant can "feel")
// The 8 Signal Gradients:
const SENSOR_SIG_PHOTO   = 0;
const SENSOR_SIG_BRANCH  = 1;
const SENSOR_SIG_DEFENSE = 2;
const SENSOR_SIG_STORAGE = 3;
const SENSOR_SIG_ROOT    = 4;
const SENSOR_SIG_SEED    = 5;
const SENSOR_SIG_SENSING = 6;
const SENSOR_SIG_MOTILE  = 7;

// Internal / Physical State:
const SENSOR_SUGAR       = 8;  // Internal sugar ratio
const SENSOR_WATER       = 9;  // Internal water ratio
const SENSOR_AGE         = 10; // Node age in ticks (normalized)
const SENSOR_SIZE        = 11; // Node physical size ratio
const SENSOR_STRESS      = 12; // Physical crowding/stress
const SENSOR_IS_ATTACHED = 13; // 1 if attached to parent, 0 if free seed

// Environmental Sensors (Read directly from the background grid)
const SENSOR_ENV_LIGHT    = 14; 
const SENSOR_ENV_WATER    = 15;
const SENSOR_ENV_NUTRIENT = 16;

const SENSOR_ALWAYS      = 17; // Dummy sensor that always returns 1.0 (for unconditional pipelines)

// OPERATORS
const OP_LESS_THAN    = 0;
const OP_GREATER_THAN = 1;

// ACTIONS (Developmental Decisions)
const ACT_GROW   = 0; // Grow a new meristem bud
const ACT_DETACH = 1; // Sever connection to parent
const ACT_STORE  = 2; // Dump energy into storage (no new growth)
const ACT_DIE    = 3; // Apoptosis (programmed cell death)
const ACT_ADJUST_PROPERTY = 4; // Adjust local node properties (e.g. sizeCap)

class Genome {
    constructor(speciesId = "seed1") {
        this.speciesId = speciesId;

        // --- GLOBAL PHENOTYPE ---
        this.globalTraitWeights = new Float32Array([0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125]); 
        this.color = [100, 200, 100]; 

        // --- GLOBAL GENETIC REGULATORS ---
        this.globalParams = new Float32Array(8);
        this.globalParams[0] = 28000;  // maxAge
        this.globalParams[1] = 0.95;   // sizeMaturityThreshold
        this.globalParams[2] = 1.3;    // hydraulicConductivity
        this.globalParams[3] = 0.7;    // sugarConductivity
        this.globalParams[4] = 0.0035; // transpirationRate
        this.globalParams[5] = 0.03;   // canalizationRate
        this.globalParams[6] = 0.0008; // connectorDecayRate
        this.globalParams[7] = 1.0;    // metabolicRate

        // Other generic params used in the engine (for compatibility)
        this.growthRate = 0.0005;
        this.growthSugarCost = 0.5;
        this.growthWaterCost = 0.5;
        this.baseRespirationRate = 0.002;
        this.deathStressThreshold = 0.85;
        this.decompositionRate = 0.005;
        this.signalEmissionRate = [1, 1.2, 1, 1, 1, 1.2, 1.2, 1];
        this.signalDecayRate = [0.015, 0.01, 0.015, 0.015, 0.015, 0.012, 0.012, 0.015];
        this.signalRange = [250, 300, 250, 250, 250, 280, 280, 250];
        this.slotFiringOrder = [2, 4, 3, 1, 5, 0];
        
        // --- 16 GENERIC PIPELINES ---
        this.activeFlags = 0; // 32-bit integer (Bits 0-15 turn pipelines ON/OFF)
        
        // EPIGENETICS (Continuous Tissue Filtering)
        this.epiTrait = new Uint8Array(16);       // Which of the 8 traits to check (0 to 7)
        this.epiThreshold = new Float32Array(16); // Minimum required trait value (e.g. 0.4)

        // CONDITION 1
        this.sensor1 = new Uint8Array(16);   
        this.operator1 = new Uint8Array(16); 
        this.threshold1 = new Float32Array(16);
        
        // CONDITION 2
        this.sensor2 = new Uint8Array(16);
        this.operator2 = new Uint8Array(16);
        this.threshold2 = new Float32Array(16);

        // ACTION
        this.actionType = new Uint8Array(16); 
        this.targetSlot = new Uint8Array(16); 
        this.traitBias = new Float32Array(16 * 8); // 8 traits per pipeline
    }

    clone() {
        let copy = new Genome(this.speciesId);
        copy.globalTraitWeights.set(this.globalTraitWeights);
        copy.color = [...this.color];
        copy.globalParams.set(this.globalParams);
        
        // Copy generic params
        copy.growthRate = this.growthRate;
        copy.growthSugarCost = this.growthSugarCost;
        copy.growthWaterCost = this.growthWaterCost;
        copy.baseRespirationRate = this.baseRespirationRate;
        copy.deathStressThreshold = this.deathStressThreshold;
        copy.decompositionRate = this.decompositionRate;
        copy.signalEmissionRate = [...this.signalEmissionRate];
        copy.signalDecayRate = [...this.signalDecayRate];
        copy.signalRange = [...this.signalRange];
        copy.slotFiringOrder = [...this.slotFiringOrder];

        // Copy arrays
        copy.activeFlags = this.activeFlags;
        copy.epiTrait.set(this.epiTrait);
        copy.epiThreshold.set(this.epiThreshold);
        copy.sensor1.set(this.sensor1);
        copy.operator1.set(this.operator1);
        copy.threshold1.set(this.threshold1);
        copy.sensor2.set(this.sensor2);
        copy.operator2.set(this.operator2);
        copy.threshold2.set(this.threshold2);
        copy.actionType.set(this.actionType);
        copy.targetSlot.set(this.targetSlot);
        copy.traitBias.set(this.traitBias);
        
        return copy;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// HARDCODED TRANSLATION SEEDS (For Phase 1 Engine Testing)
// ─────────────────────────────────────────────────────────────────────────────

function createCreepingVineGenome() {
    let g = new Genome("creeping_vine");
    
    // Enable Pipelines 0 through 6 (7 pipelines total)
    g.activeFlags = 0b0000000001111111;
    
    // PIPELINE 0: Detach if Seed and Mature
    g.epiTrait[0] = 6; // Seed Trait
    g.epiThreshold[0] = 0.4;
    g.sensor1[0] = SENSOR_IS_ATTACHED;
    g.operator1[0] = OP_GREATER_THAN;
    g.threshold1[0] = 0.0;
    g.sensor2[0] = SENSOR_SIZE;
    g.operator2[0] = OP_GREATER_THAN;
    g.threshold2[0] = 0.8;
    g.actionType[0] = ACT_DETACH;

    // PIPELINE 1: Seed Germinates Root (Slot 1 - Down)
    g.epiTrait[1] = 6;
    g.epiThreshold[1] = 0.4;
    g.sensor1[1] = SENSOR_IS_ATTACHED;
    g.operator1[1] = OP_LESS_THAN;
    g.threshold1[1] = 1.0;
    g.sensor2[1] = SENSOR_SIG_ROOT;
    g.operator2[1] = OP_LESS_THAN;
    g.threshold2[1] = 0.5;
    g.actionType[1] = ACT_GROW;
    g.targetSlot[1] = 1; 
    g.traitBias.set([0, 0, 0, 0, 0, 1.0, 0, 0], 1 * 8); // 100% Root

    // PIPELINE 2: Seed Germinates Cotyledon Leaf (Slot 2 - Left)
    g.epiTrait[2] = 6;
    g.epiThreshold[2] = 0.4;
    g.sensor1[2] = SENSOR_IS_ATTACHED;
    g.operator1[2] = OP_LESS_THAN;
    g.threshold1[2] = 1.0;
    g.sensor2[2] = SENSOR_SIG_PHOTO;
    g.operator2[2] = OP_LESS_THAN;
    g.threshold2[2] = 0.05;
    g.actionType[2] = ACT_GROW;
    g.targetSlot[2] = 2; 
    // Resilient Leaf: 80% Photo, 10% Vascular (to pull water), 10% Storage (to survive droughts)
    g.traitBias.set([0.8, 0.1, 0, 0, 0.1, 0, 0, 0], 2 * 8); 

    // PIPELINE 3: Seed Grows Stem/Branch (Slot 3 - Up) if resources adequate
    g.epiTrait[3] = 6;
    g.epiThreshold[3] = 0.4;
    g.sensor1[3] = SENSOR_IS_ATTACHED;
    g.operator1[3] = OP_LESS_THAN;
    g.threshold1[3] = 1.0; // MUST be detached to grow a stem!
    g.sensor2[3] = SENSOR_SUGAR;
    g.operator2[3] = OP_GREATER_THAN;
    g.threshold2[3] = 0.6; // Requires adequate sugar built up by the cotyledon
    g.actionType[3] = ACT_GROW;
    g.targetSlot[3] = 3; 
    g.traitBias.set([0.1, 0.7, 0, 0, 0.1, 0, 0.1, 0], 3 * 8); // 70% Branch

    // PIPELINE 4: Branch Lateral Leaves (Slot 2 or 4)
    g.epiTrait[4] = 1; // Branch Trait
    g.epiThreshold[4] = 0.4;
    g.sensor1[4] = SENSOR_SIG_PHOTO;
    g.operator1[4] = OP_LESS_THAN;
    g.threshold1[4] = 0.8;
    g.sensor2[4] = SENSOR_SUGAR;
    g.operator2[4] = OP_GREATER_THAN;
    g.threshold2[4] = 0.25;
    g.actionType[4] = ACT_GROW;
    g.targetSlot[4] = 4; // Right lateral
    g.traitBias.set([0.8, 0.1, 0, 0, 0.1, 0, 0, 0], 4 * 8); // Resilient Leaf

    // PIPELINE 5: Branch Reproduction (Seed) [PRIORITIZED BEFORE CLIMBING]
    g.epiTrait[5] = 1;
    g.epiThreshold[5] = 0.4;
    g.sensor1[5] = SENSOR_AGE;
    g.operator1[5] = OP_GREATER_THAN;
    g.threshold1[5] = 0.4; // Normalized age > 40%
    g.sensor2[5] = SENSOR_SUGAR;
    g.operator2[5] = OP_GREATER_THAN;
    g.threshold2[5] = 0.6; // Requires high sugar to seed
    g.actionType[5] = ACT_GROW;
    g.targetSlot[5] = 2; // Left lateral for heavy seeds
    g.traitBias.set([0.1, 0.08, 0, 0, 0.22, 0.1, 0.5, 0], 5 * 8); // Seed bias

    // PIPELINE 6: Branch Extension (Climbing Up)
    g.epiTrait[6] = 1;
    g.epiThreshold[6] = 0.4;
    g.sensor1[6] = SENSOR_SIG_BRANCH;
    g.operator1[6] = OP_LESS_THAN;
    g.threshold1[6] = 0.9;
    g.sensor2[6] = SENSOR_SUGAR;
    g.operator2[6] = OP_GREATER_THAN;
    g.threshold2[6] = 0.7; // MASSIVELY increased so the vine only climbs when it is wealthy
    g.actionType[6] = ACT_GROW;
    g.targetSlot[6] = 3; // Straight Up
    g.traitBias.set([0.1, 0.7, 0, 0, 0.1, 0, 0.1, 0], 6 * 8); // Branch bias

    return g;
}
