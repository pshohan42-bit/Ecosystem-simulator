// genome.js
// ─────────────────────────────────────────────────────────────────────────────

class Genome {
    constructor() {
        // Physical Constants
        this.sizeCap = 24.0; // Max diameter 48 (covers 4 grid tiles)
        this.sizeMaturityThreshold = 0.8;

        // Resource Capacities
        this.baseWaterCapacity = 20.0;
        this.baseSugarCapacity = 20.0;

        // Connectors
        this.thicknessCap = 8.0;
        this.lengthCap = 30.0;

        // ── Flow Parameters (Phase 2) ──────────────────────────────────────
        // Hydraulic conductivity: how easily water flows through connectors
        // Real unit: water-units per tick per unit-thickness per unit-gradient
        this.hydraulicConductivity = 0.8;

        // Sugar conductivity: how easily sugar flows through connectors
        this.sugarConductivity = 0.5;

        // Transpiration rate constant: water lost to air per tick
        // transpiration = alloc[light_response] × localLight × k_transpiration × size
        // This creates the "pull" that drives water flow upward through the network
        this.transpirationRate = 0.006;

        // Connector canalization: how quickly thickness responds to flow
        this.canalizationRate = 0.02;     // thickness growth per unit flow
        this.connectorDecayRate = 0.001;  // thickness loss per tick when no flow

        // ── Death & Decomposition (Phase 2) ─────────────────────────────────
        this.deathStressThreshold = 1.0;  // die if stress exceeds this
        this.maxAge = 50000;               // die of old age
        this.decompositionRate = 0.005;   // fraction of remaining resources released per tick when dead

        // ── Growth Parameters ───────────────────────────────────────────────
        this.growthRate = 0.002;          // size growth rate per tick
        this.growthSugarCost = 0.5;       // sugar cost per unit of size growth
        this.growthWaterCost = 0.5;       // water cost per unit of size growth

        // Base Rates
        this.baseRespirationRate = 0.002; // Base cost per unit of size per tick

        // Trait metabolic costs (multipliers)
        // 0=Photo, 1=Vascular, 2=Motile, 3=Defense, 4=Storage, 5=Root, 6=Structure, 7=Sensing
        this.traitMetabolicCosts = [
            1.0,  // Photo (medium)
            1.5,  // Vascular (high - active transport)
            3.0,  // Motile (extreme - movement)
            1.5,  // Defense (high - chemical synthesis)
            0.2,  // Storage (very low - dormant)
            1.5,  // Root (high - active pumping)
            0.4,  // Structure (low - mostly dead wood/lignin)
            2.0   // Sensing (very high - neural activity)
        ];
    }
}
