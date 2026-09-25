// seed_creator.js
// ─────────────────────────────────────────────────────────────────────────────
// SEED BOOK & SPECIES WORKSPACE
//
// Manages the preset Species Library (Seed Book), Universal Physical Constants,
// customizable species blueprints, and the real-time two-way Final Gene JSON editor.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Default Seed Species Presets written by AI agent.
 * Each species embodies a distinct morphological, metabolic, and ecological strategy.
 * 8 Traits: [0: Photo, 1: Branch, 2: Motile, 3: Defense, 4: Storage, 5: Root, 6: Seed, 7: Sensing]
 * Universal physics rules (traitWeights) are defined in WorldGenome.
 */
const DEFAULT_SEED_BOOK = [
    {
        id: "creeping_liana",
        name: "Creeping Tendril Vine",
        icon: "🌿",
        category: "Custom",
        author: "User",
        description: "A fast-growing creeping vine that roots down and climbs up. Prioritizes seed production over endless climbing.",
        size: 6,
        waterFrac: 1,
        sugarFrac: 1,
        traits: [0.100, 0.080, 0.000, 0.000, 0.220, 0.100, 0.500, 0.000],
        genomeParams: {"sizeMaturityThreshold":0.95,"hydraulicConductivity":1.3,"sugarConductivity":0.7,"transpirationRate":0.0035,"canalizationRate":0.03,"connectorDecayRate":0.0008,"maxAge":28000,"signalEmissionRate":[1,1.2,1,1,1,1.2,1.2,1],"signalDecayRate":[0.015,0.01,0.015,0.015,0.015,0.012,0.012,0.015],"signalRange":[250,300,250,250,250,280,280,250],"slotFiringOrder":[2,4,3,1,5,0]},
        pipelines: [
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 5, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] }
        ]
    },
    {
        id: "deep_root_anchor",
        name: "Deep Root Anchor",
        icon: "🥔",
        category: "Custom",
        author: "User",
        description: "Invests heavily in underground root networks before creeping. Slow to start, but highly drought resistant.",
        size: 6,
        waterFrac: 1,
        sugarFrac: 1,
        traits: [0.100, 0.050, 0.000, 0.000, 0.350, 0.400, 0.100, 0.000],
        genomeParams: {"sizeMaturityThreshold":0.95,"hydraulicConductivity":1.8,"sugarConductivity":0.7,"transpirationRate":0.002,"canalizationRate":0.03,"connectorDecayRate":0.0008,"maxAge":35000,"signalEmissionRate":[1,1.2,1,1,1,1.2,1.2,1],"signalDecayRate":[0.015,0.01,0.015,0.015,0.015,0.012,0.012,0.015],"signalRange":[250,300,250,250,250,280,280,250],"slotFiringOrder":[2,4,3,1,5,0]},
        pipelines: [
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 5, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] }
        ]
    },
    {
        id: "strangling_canopy",
        name: "Strangling Canopy",
        icon: "🌳",
        category: "Custom",
        author: "User",
        description: "Aggressive vertical climbing and heavy leaf production. High sugar output but requires constant water supply.",
        size: 6,
        waterFrac: 1,
        sugarFrac: 1,
        traits: [0.450, 0.350, 0.000, 0.000, 0.100, 0.050, 0.050, 0.000],
        genomeParams: {"sizeMaturityThreshold":0.95,"hydraulicConductivity":1.5,"sugarConductivity":1.2,"transpirationRate":0.005,"canalizationRate":0.03,"connectorDecayRate":0.0008,"maxAge":28000,"signalEmissionRate":[1,1.2,1,1,1,1.2,1.2,1],"signalDecayRate":[0.015,0.01,0.015,0.015,0.015,0.012,0.012,0.015],"signalRange":[250,300,250,250,250,280,280,250],"slotFiringOrder":[2,4,3,1,5,0]},
        pipelines: [
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 5, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] }
        ]
    },
    {
        id: "desert_creeper",
        name: "Desert Creeper",
        icon: "🌵",
        category: "Custom",
        author: "User",
        description: "Low to the ground, extremely conservative with water. Very slow growth but survives harsh dry patches.",
        size: 6,
        waterFrac: 1,
        sugarFrac: 1,
        traits: [0.050, 0.050, 0.000, 0.000, 0.600, 0.100, 0.200, 0.000],
        genomeParams: {"sizeMaturityThreshold":0.98,"hydraulicConductivity":1.3,"sugarConductivity":0.7,"transpirationRate":0.0005,"canalizationRate":0.03,"connectorDecayRate":0.0008,"maxAge":40000,"signalEmissionRate":[1,1.2,1,1,1,1.2,1.2,1],"signalDecayRate":[0.015,0.01,0.015,0.015,0.015,0.012,0.012,0.015],"signalRange":[250,300,250,250,250,280,280,250],"slotFiringOrder":[2,4,3,1,5,0]},
        pipelines: [
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 5, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] }
        ]
    },
    {
        id: "rapid_weed",
        name: "Rapid Weed",
        icon: "🌼",
        category: "Custom",
        author: "User",
        description: "Lives fast, dies young. Pours all resources into rapid seed production. Spreads quickly but dies off.",
        size: 6,
        waterFrac: 1,
        sugarFrac: 1,
        traits: [0.100, 0.100, 0.000, 0.000, 0.050, 0.050, 0.700, 0.000],
        genomeParams: {"sizeMaturityThreshold":0.95,"hydraulicConductivity":1.3,"sugarConductivity":0.7,"transpirationRate":0.0035,"canalizationRate":0.08,"connectorDecayRate":0.005,"maxAge":8000,"signalEmissionRate":[1,1.2,1,1,1,1.2,1.2,1],"signalDecayRate":[0.015,0.01,0.015,0.015,0.015,0.012,0.012,0.015],"signalRange":[250,300,250,250,250,280,280,250],"slotFiringOrder":[2,4,3,1,5,0]},
        pipelines: [
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 5, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0.000,0.000,0.000,0.000,0.000,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0.000,0.000,0.000,0.000,0.000,1.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.800,0.100,0.000,0.000,0.100,0.000,0.000,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.100,0.080,0.000,0.000,0.220,0.100,0.500,0.000] },
            { active: false, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.100,0.700,0.000,0.000,0.100,0.000,0.100,0.000] }
        ]
    }
];

// Active seed library (loaded from localStorage or defaults)
let seedBookLibrary = [];
let activeSeedId = "creeping_liana";
let activeFilterCategory = "all";
let customSeedConfig = null;

/**
 * Creates a native Genome instance compiled with rules from any seed configuration object.
 */
function createGenomeFromConfig(config) {
    let g = new Genome(config.id || 'custom');
    if (config && config.traits) {
        g.startingChildAllocation = [...config.traits];
    }
    if (config && config.genomeParams) {
        Object.assign(g, config.genomeParams);
    }
    if (config && config.pipelines) {
        for (let i = 0; i < config.pipelines.length; i++) {
            if (i >= 16) break;
            let p = config.pipelines[i];
            if (p.active) {
                g.activeFlags |= (1 << i);
            } else {
                g.activeFlags &= ~(1 << i);
            }
            g.epiTrait[i] = p.epiTrait || 0;
            g.epiThreshold[i] = p.epiThreshold || 0;
            g.sensor1[i] = p.sensor1 || 0;
            g.operator1[i] = p.operator1 || 0;
            g.threshold1[i] = p.threshold1 || 0;
            g.sensor2[i] = p.sensor2 || 0;
            g.operator2[i] = p.operator2 || 0;
            g.threshold2[i] = p.threshold2 || 0;
            g.actionType[i] = p.actionType || 0;
            g.targetSlot[i] = p.targetSlot || 0;
            if (p.traitBias && p.traitBias.length === 8) {
                for (let t = 0; t < 8; t++) {
                    g.traitBias[i * 8 + t] = p.traitBias[t];
                }
            }
        }
    }
    return g;
}
const createCustomGenome = createGenomeFromConfig;

/**
 * Loads library from browser LocalStorage with fallback to AI preset defaults.
 */
function loadSeedBookLibrary() {
    try {
        let saved = localStorage.getItem('ecosystem_seed_book_v33');
        if (saved) {
            let parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && parsed.length > 0) {
                seedBookLibrary = parsed;
                return;
            }
        }
    } catch (e) {
        console.warn("Could not load Seed Book from localStorage:", e);
    }
    // Fallback to defaults
    seedBookLibrary = JSON.parse(JSON.stringify(DEFAULT_SEED_BOOK));
    saveSeedBookLibrary();
}

function saveSeedBookLibrary() {
    try {
        localStorage.setItem('ecosystem_seed_book_v33', JSON.stringify(seedBookLibrary));
    } catch (e) {
        console.warn("Could not save Seed Book to localStorage:", e);
    }
}

/**
 * Main initialization entrypoint for Seed Book & Seed Creator workspace.
 */
function initSeedCreatorWorkspace() {
    loadSeedBookLibrary();

    // Default to the first seed in library
    let initialSeed = seedBookLibrary.find(s => s.id === activeSeedId) || seedBookLibrary[0];
    if (initialSeed) {
        activeSeedId = initialSeed.id;
        customSeedConfig = JSON.parse(JSON.stringify(initialSeed));
    } else {
        customSeedConfig = JSON.parse(JSON.stringify(DEFAULT_SEED_BOOK[0]));
    }

    // DOM References
    let btnOpen = document.getElementById('btn-seed-creator');
    let btnClose = document.getElementById('btn-seed-creator-close');
    let win = document.getElementById('seed-creator-window');
    let header = document.getElementById('seed-creator-header');
    let btnSidebarBook = document.getElementById('btn-sidebar-open-seedbook');

    function openSeedWindow(tabId = 'tab-seed-book') {
        if (!win) return;
        win.classList.remove('hidden');
        switchSeedTab(tabId);
        renderSeedBookGrid();
        syncSeedCreatorUI();
    }

    if (btnOpen) btnOpen.addEventListener('click', () => openSeedWindow('tab-seed-book'));
    if (btnSidebarBook) btnSidebarBook.addEventListener('click', () => openSeedWindow('tab-seed-book'));
    if (btnClose && win) btnClose.addEventListener('click', () => win.classList.add('hidden'));

    if (win && header && typeof makeElementDraggable === 'function') {
        makeElementDraggable(win, header);
    }

    // Tab Navigation Logic
    let tabs = document.querySelectorAll('.seed-tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            let targetTab = tab.getAttribute('data-tab');
            switchSeedTab(targetTab);
        });
    });

    function switchSeedTab(targetTabId) {
        let tabs = document.querySelectorAll('.seed-tab-btn');
        let contents = document.querySelectorAll('.seed-tab-content');

        tabs.forEach(t => {
            let isTarget = t.getAttribute('data-tab') === targetTabId;
            t.classList.toggle('active', isTarget);
            t.style.color = isTarget ? 'var(--text-main)' : 'var(--text-muted)';
        });

        contents.forEach(content => {
            if (content.id === targetTabId) {
                content.classList.remove('hidden');
            } else {
                content.classList.add('hidden');
            }
        });

        if (targetTabId === 'tab-seed-book') {
            renderSeedBookGrid();
        } else if (targetTabId === 'tab-universal-constants') {
            renderUniversalMatrixGrid();
            syncUniversalJson();
        } else if (targetTabId === 'tab-final-genome') {
            syncFinalGenomeJson();
        } else if (targetTabId === 'tab-genome-parameters') {
            syncSeedCreatorUIElements();
        }
    }

    // ── Seed Book Search & Category Filters ──
    let searchInput = document.getElementById('input-seed-search');
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            renderSeedBookGrid();
        });
    }

    let filterPills = document.querySelectorAll('.seed-filter-pill');
    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            activeFilterCategory = pill.getAttribute('data-cat') || 'all';
            renderSeedBookGrid();
        });
    });

    // ── Seed Book Action Buttons ──
    let btnNewSeed = document.getElementById('btn-sb-new-seed');
    if (btnNewSeed) {
        btnNewSeed.addEventListener('click', () => {
            customSeedConfig = {
                id: "custom_" + Date.now(),
                name: "New Custom Species",
                icon: "🌱",
                category: "Custom",
                author: "User",
                description: "Custom designed species created in the Seed Creator Workspace.",
                size: 12,
                waterFrac: 1.0,
                sugarFrac: 1.0,
                traits: [0.30, 0.30, 0.0, 0.0, 0.10, 0.20, 0.10, 0.0],
                genomeParams: JSON.parse(JSON.stringify(DEFAULT_SEED_BOOK[0].genomeParams)),
                instructionRules: [
                    {
                        conditions: [{ op: "GT", type: "VAR", left: "sugarRatio", right: 0.6 }],
                        actions: [{ type: "GROW_MERISTEM", bias: [0.6, 0.2, 0, 0, 0.1, 0.1, 0, 0] }]
                    }
                ]
            };
            syncSeedCreatorUI();
            switchSeedTab('tab-genome-parameters');
        });
    }

    let btnSaveCurrent = document.getElementById('btn-sb-save-current');
    let btnSaveToBookFooter = document.getElementById('btn-sc-save-to-book');
    if (btnSaveCurrent) btnSaveCurrent.addEventListener('click', openSaveSeedModal);
    if (btnSaveToBookFooter) btnSaveToBookFooter.addEventListener('click', openSaveSeedModal);

    let btnResetDefaults = document.getElementById('btn-sb-reset-defaults');
    if (btnResetDefaults) {
        btnResetDefaults.addEventListener('click', () => {
            if (confirm("Reset Seed Book to AI Default Presets? Any custom species will be restored.")) {
                seedBookLibrary = JSON.parse(JSON.stringify(DEFAULT_SEED_BOOK));
                saveSeedBookLibrary();
                setActiveSeed(DEFAULT_SEED_BOOK[0].id);
                renderSeedBookGrid();
            }
        });
    }

    // ── Export & Import ──
    let btnExportAll = document.getElementById('btn-sb-export-all');
    if (btnExportAll) {
        btnExportAll.addEventListener('click', () => {
            let dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(seedBookLibrary, null, 2));
            let downloadAnchor = document.createElement('a');
            downloadAnchor.setAttribute("href", dataStr);
            downloadAnchor.setAttribute("download", "ecosystem_seed_book.json");
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            downloadAnchor.remove();
        });
    }

    let btnImportJson = document.getElementById('btn-sb-import-json');
    let fileInput = document.getElementById('input-seed-file-import');
    if (btnImportJson && fileInput) {
        btnImportJson.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => {
            let file = e.target.files[0];
            if (!file) return;
            let reader = new FileReader();
            reader.onload = (event) => {
                try {
                    let parsed = JSON.parse(event.target.result);
                    if (Array.isArray(parsed)) {
                        seedBookLibrary = parsed;
                    } else if (parsed && parsed.name && parsed.traits) {
                        seedBookLibrary.unshift(parsed);
                    }
                    saveSeedBookLibrary();
                    renderSeedBookGrid();
                    alert("Seeds imported successfully!");
                } catch (err) {
                    alert("Invalid JSON file: " + err.message);
                }
            };
            reader.readAsText(file);
        });
    }

    // ── Save Seed Modal Dialog Logic ──
    let saveModal = document.getElementById('seed-save-modal');
    let inputModalName = document.getElementById('input-modal-seed-name');
    let inputModalIcon = document.getElementById('input-modal-seed-icon');
    let selectModalCat = document.getElementById('select-modal-seed-cat');
    let inputModalDesc = document.getElementById('input-modal-seed-desc');
    let btnModalCancel = document.getElementById('btn-modal-seed-cancel');
    let btnModalOverride = document.getElementById('btn-modal-seed-override');
    let btnModalSaveAs = document.getElementById('btn-modal-seed-saveas');

    function openSaveSeedModal() {
        if (!saveModal) return;
        saveModal.classList.remove('hidden');
        if (inputModalName) inputModalName.value = customSeedConfig.name || "My Custom Species";
        if (inputModalIcon) inputModalIcon.value = customSeedConfig.icon || "🌿";
        if (selectModalCat) selectModalCat.value = customSeedConfig.category || "Custom Variety";
        if (inputModalDesc) inputModalDesc.value = customSeedConfig.description || "A custom designed plant variety.";
    }

    if (btnModalCancel && saveModal) {
        btnModalCancel.addEventListener('click', () => saveModal.classList.add('hidden'));
    }

    // Option 1: Override Current Seed in-place
    if (btnModalOverride && saveModal) {
        btnModalOverride.addEventListener('click', () => {
            let name = inputModalName.value.trim() || customSeedConfig.name || "Custom Seed";
            let icon = inputModalIcon.value.trim() || customSeedConfig.icon || "🌱";
            let cat = selectModalCat.value || customSeedConfig.category || "Custom";
            let desc = inputModalDesc.value.trim() || customSeedConfig.description || "Custom created species.";

            let targetId = customSeedConfig.id || activeSeedId || ("custom_" + Date.now());
            let targetSeed = JSON.parse(JSON.stringify(customSeedConfig));
            targetSeed.id = targetId;
            targetSeed.name = name;
            targetSeed.icon = icon;
            targetSeed.category = cat;
            targetSeed.author = "User";
            targetSeed.description = desc;

            let existingIdx = seedBookLibrary.findIndex(s => s.id === targetId);
            if (existingIdx >= 0) {
                seedBookLibrary[existingIdx] = targetSeed;
            } else {
                seedBookLibrary.unshift(targetSeed);
            }
            saveSeedBookLibrary();
            setActiveSeed(targetId);
            saveModal.classList.add('hidden');
            renderSeedBookGrid();
            switchSeedTab('tab-seed-book');
        });
    }

    // Option 2: Save as a Brand New Seed
    if (btnModalSaveAs && saveModal) {
        btnModalSaveAs.addEventListener('click', () => {
            let name = inputModalName.value.trim() || "New Seed Variety";
            let icon = inputModalIcon.value.trim() || "🌱";
            let cat = selectModalCat.value || "Custom Variety";
            let desc = inputModalDesc.value.trim() || "New custom created species.";

            let newSeed = JSON.parse(JSON.stringify(customSeedConfig));
            newSeed.id = "custom_" + Date.now();
            newSeed.name = name;
            newSeed.icon = icon;
            newSeed.category = cat;
            newSeed.author = "User";
            newSeed.description = desc;

            seedBookLibrary.unshift(newSeed);
            saveSeedBookLibrary();
            setActiveSeed(newSeed.id);
            saveModal.classList.add('hidden');
            renderSeedBookGrid();
            switchSeedTab('tab-seed-book');
        });
    }

    // ── Tab 2: Universal Strategy Matrix & Biophysical Constants Interactive Editor ──
    let isUnivJsonMode = false;
    let activeUnivSubtab = 'constants'; // 'constants' or 'matrix'
    let btnUnivViewConstants = document.getElementById('btn-univ-view-constants');
    let btnUnivViewMatrix = document.getElementById('btn-univ-view-matrix');
    let btnUnivMode = document.getElementById('btn-univ-mode');
    let btnUnivReset = document.getElementById('btn-univ-reset');
    let univConstantsContainer = document.getElementById('univ-constants-container');
    let univGridContainer = document.getElementById('univ-grid-container');
    let univJsonContainer = document.getElementById('univ-json-container');
    let txUnivJson = document.getElementById('tx-univ-strategy-json');
    let univJsonStatus = document.getElementById('univ-json-status');

    const UNIV_MATRIX_PROPS = [
        { key: 'sizeCap', label: 'Size Cap', step: 1, min: 1, max: 100 },
        { key: 'waterCapacity', label: 'Water Cap', step: 1, min: 1, max: 200 },
        { key: 'sugarCapacity', label: 'Sugar Cap', step: 1, min: 1, max: 200 },
        { key: 'connectorLength', label: 'Max Length', step: 0.1, min: 0.2, max: 10 },
        { key: 'connectorThickness', label: 'Max Wood', step: 0.5, min: 0.5, max: 50 },
        { key: 'structuralRigidity', label: 'Rigidity', step: 0.05, min: 0, max: 1.0 },
        { key: 'meristemSlots', label: 'Slots', step: 1, min: 0, max: 6 },
        { key: 'metabolicCost', label: 'Metab. Burn', step: 0.1, min: 0.01, max: 10.0 }
    ];

    const TRAIT_HEADER_LABELS = [
        { name: 'Pho', color: 'rgb(34,197,94)' },
        { name: 'Bra', color: 'rgb(161,98,7)' },
        { name: 'Mot', color: 'rgb(234,179,8)' },
        { name: 'Def', color: 'rgb(239,68,68)' },
        { name: 'Sto', color: 'rgb(254,243,199)' },
        { name: 'Roo', color: 'rgb(37,99,235)' },
        { name: 'See', color: 'rgb(236,72,153)' },
        { name: 'Sen', color: 'rgb(168,85,247)' }
    ];

    function renderUniversalConstantsCards() {
        if (!univConstantsContainer) return;

        let activeEl = document.activeElement;
        let activeKey = activeEl ? activeEl.getAttribute('data-const-key') : null;

        // Group definitions by category
        let categories = {};
        if (typeof UNIVERSAL_CONSTANT_DEFS !== 'undefined') {
            for (let def of UNIVERSAL_CONSTANT_DEFS) {
                if (!categories[def.category]) {
                    categories[def.category] = { label: def.catLabel, items: [] };
                }
                categories[def.category].items.push(def);
            }
        }

        let html = '';
        for (let catKey in categories) {
            let cat = categories[catKey];
            html += `
                <div class="univ-category-card">
                    <h4 class="univ-category-title">${cat.label}</h4>
                    <div class="univ-param-grid">
            `;

            for (let p of cat.items) {
                let val = (WorldGenome.constants && WorldGenome.constants[p.key] !== undefined)
                    ? WorldGenome.constants[p.key]
                    : p.default;

                html += `
                    <div class="univ-param-row">
                        <div class="univ-param-header">
                            <span class="univ-param-label">${p.label}</span>
                            <span class="univ-param-unit">${p.unit}</span>
                        </div>
                        <div class="univ-param-desc">${p.desc}</div>
                        <div class="univ-param-controls">
                            <input type="range" 
                                class="univ-param-slider" 
                                data-const-key="${p.key}" 
                                min="${p.min}" 
                                max="${p.max}" 
                                step="${p.step}" 
                                value="${val}">
                            <input type="number" 
                                class="univ-param-input" 
                                data-const-key="${p.key}" 
                                min="${p.min}" 
                                max="${p.max}" 
                                step="${p.step}" 
                                value="${val}">
                        </div>
                    </div>
                `;
            }

            html += `</div></div>`;
        }

        univConstantsContainer.innerHTML = html;

        // Two-way synchronization between slider and numeric input
        let sliders = univConstantsContainer.querySelectorAll('.univ-param-slider');
        let inputs = univConstantsContainer.querySelectorAll('.univ-param-input');

        sliders.forEach(slider => {
            let key = slider.getAttribute('data-const-key');
            let companionInput = univConstantsContainer.querySelector(`.univ-param-input[data-const-key="${key}"]`);

            slider.addEventListener('input', () => {
                let val = parseFloat(slider.value);
                if (companionInput) companionInput.value = val;
                if (WorldGenome.constants) {
                    WorldGenome.constants[key] = val;
                    WorldGenome.saveConstants();
                    syncUniversalJson();
                }
            });
        });

        inputs.forEach(input => {
            let key = input.getAttribute('data-const-key');
            let companionSlider = univConstantsContainer.querySelector(`.univ-param-slider[data-const-key="${key}"]`);

            input.addEventListener('input', () => {
                let val = parseFloat(input.value);
                if (isNaN(val)) return;
                if (companionSlider) companionSlider.value = val;
                if (WorldGenome.constants) {
                    WorldGenome.constants[key] = val;
                    WorldGenome.saveConstants();
                    syncUniversalJson();
                }
            });
        });

        // Restore focus if re-rendered during typing
        if (activeKey) {
            let newActive = univConstantsContainer.querySelector(`.univ-param-input[data-const-key="${activeKey}"]`);
            if (newActive) newActive.focus();
        }
    }

    function renderUniversalMatrixGrid() {
        if (!univGridContainer) return;

        let activeEl = document.activeElement;
        let activeDataProp = activeEl ? activeEl.getAttribute('data-prop') : null;
        let activeDataIdx = activeEl ? activeEl.getAttribute('data-idx') : null;

        let html = `
            <table class="univ-matrix-table">
                <thead>
                    <tr>
                        <th style="text-align:left; color:var(--text-muted); width:85px;">Property</th>
                        ${TRAIT_HEADER_LABELS.map(t => `<th style="color:${t.color}; font-size:0.68rem;">${t.name}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
        `;

        UNIV_MATRIX_PROPS.forEach(p => {
            let arr = WorldGenome.traitWeights[p.key] || [0, 0, 0, 0, 0, 0, 0, 0];
            html += `
                <tr>
                    <td style="text-align:left; font-weight:600; color:var(--text-main); font-size:0.64rem;">${p.label}</td>
                    ${arr.map((val, idx) => `
                        <td>
                            <input type="number" 
                                class="univ-cell-input" 
                                data-prop="${p.key}" 
                                data-idx="${idx}" 
                                step="${p.step}" 
                                min="${p.min}" 
                                max="${p.max}" 
                                value="${val}" 
                                title="${p.label} for ${TRAIT_HEADER_LABELS[idx].name}">
                        </td>
                    `).join('')}
                </tr>
            `;
        });

        html += `</tbody></table>`;
        univGridContainer.innerHTML = html;

        // Attach listeners to input cells
        let inputs = univGridContainer.querySelectorAll('.univ-cell-input');
        inputs.forEach(input => {
            input.addEventListener('input', () => {
                let prop = input.getAttribute('data-prop');
                let idx = parseInt(input.getAttribute('data-idx'));
                let val = parseFloat(input.value);
                if (isNaN(val)) val = 0;

                if (WorldGenome.traitWeights[prop]) {
                    WorldGenome.traitWeights[prop][idx] = val;
                    WorldGenome.saveTraitWeights();
                    syncUniversalJson();
                }
            });
        });

        // Restore focus if re-rendered while editing
        if (activeDataProp && activeDataIdx !== null) {
            let newActive = univGridContainer.querySelector(`.univ-cell-input[data-prop="${activeDataProp}"][data-idx="${activeDataIdx}"]`);
            if (newActive) newActive.focus();
        }
    }

    function syncUniversalJson() {
        if (!txUnivJson) return;
        if (document.activeElement !== txUnivJson) {
            let payload = {
                traitWeights: WorldGenome.traitWeights,
                constants: WorldGenome.constants
            };
            txUnivJson.value = JSON.stringify(payload, null, 2);
            if (univJsonStatus) {
                univJsonStatus.textContent = '✓ Saved to LocalStorage & Simulation';
                univJsonStatus.style.color = '#10b981';
            }
        }
    }

    function setUnivSubtab(tabName) {
        activeUnivSubtab = tabName;
        isUnivJsonMode = false;
        if (btnUnivMode) {
            btnUnivMode.classList.remove('active');
            btnUnivMode.textContent = 'JSON';
        }

        if (btnUnivViewConstants) btnUnivViewConstants.classList.toggle('active', tabName === 'constants');
        if (btnUnivViewMatrix) btnUnivViewMatrix.classList.toggle('active', tabName === 'matrix');

        if (univJsonContainer) univJsonContainer.classList.add('hidden');

        if (tabName === 'constants') {
            if (univConstantsContainer) univConstantsContainer.classList.remove('hidden');
            if (univGridContainer) univGridContainer.classList.add('hidden');
            renderUniversalConstantsCards();
        } else {
            if (univConstantsContainer) univConstantsContainer.classList.add('hidden');
            if (univGridContainer) univGridContainer.classList.remove('hidden');
            renderUniversalMatrixGrid();
        }
    }

    if (btnUnivViewConstants) {
        btnUnivViewConstants.addEventListener('click', () => setUnivSubtab('constants'));
    }

    if (btnUnivViewMatrix) {
        btnUnivViewMatrix.addEventListener('click', () => setUnivSubtab('matrix'));
    }

    if (btnUnivMode) {
        btnUnivMode.addEventListener('click', () => {
            isUnivJsonMode = !isUnivJsonMode;
            if (isUnivJsonMode) {
                btnUnivMode.textContent = 'GUI Mode';
                btnUnivMode.classList.add('active');
                if (btnUnivViewConstants) btnUnivViewConstants.classList.remove('active');
                if (btnUnivViewMatrix) btnUnivViewMatrix.classList.remove('active');
                if (univConstantsContainer) univConstantsContainer.classList.add('hidden');
                if (univGridContainer) univGridContainer.classList.add('hidden');
                if (univJsonContainer) univJsonContainer.classList.remove('hidden');
                syncUniversalJson();
            } else {
                setUnivSubtab(activeUnivSubtab);
            }
        });
    }

    if (btnUnivReset) {
        btnUnivReset.addEventListener('click', () => {
            if (confirm("Reset all Universal Biophysical Constants & Strategy Matrix to default balanced laws?")) {
                WorldGenome.resetAll();
                renderUniversalConstantsCards();
                renderUniversalMatrixGrid();
                syncUniversalJson();
                btnUnivReset.textContent = 'Reset ✓';
                setTimeout(() => { btnUnivReset.textContent = '↺ Reset'; }, 1000);
            }
        });
    }

    if (txUnivJson) {
        txUnivJson.addEventListener('input', () => {
            try {
                let parsed = JSON.parse(txUnivJson.value);
                if (typeof parsed !== 'object' || parsed === null) throw new Error("Must be a JSON object.");
                
                if (parsed.traitWeights && typeof parsed.traitWeights === 'object') {
                    WorldGenome.traitWeights = parsed.traitWeights;
                } else if (!parsed.constants) {
                    // Backward compatible: direct traitWeights object
                    WorldGenome.traitWeights = parsed;
                }
                
                if (parsed.constants && typeof parsed.constants === 'object') {
                    Object.assign(WorldGenome.constants, parsed.constants);
                }

                WorldGenome.saveAll();
                renderUniversalConstantsCards();
                renderUniversalMatrixGrid();
                if (univJsonStatus) {
                    univJsonStatus.textContent = '✓ Valid Universal World Laws JSON (Applied)';
                    univJsonStatus.style.color = '#10b981';
                }
            } catch (err) {
                if (univJsonStatus) {
                    univJsonStatus.textContent = '⚠️ Invalid JSON: ' + err.message;
                    univJsonStatus.style.color = '#ef4444';
                }
            }
        });
    }

    // Initial render for Tab 2
    renderUniversalConstantsCards();
    renderUniversalMatrixGrid();

    // Populate Tab 3: Trait Sliders dynamically
    let traitContainer = document.getElementById('sc-trait-sliders-container');
    let traitNames = ['Photo (Leaf)', 'Branch (Stem)', 'Motile', 'Defense', 'Storage', 'Root', 'Seed (Repro)', 'Sensing'];
    if (traitContainer) {
        traitContainer.innerHTML = '';
        traitNames.forEach((name, i) => {
            let row = document.createElement('div');
            row.className = 'slider-group';
            row.style.marginTop = '6px';
            row.innerHTML = `
                <label><span>${name}</span><span id="val-sc-t-${i}">0.00</span></label>
                <input type="range" class="sc-trait-slider" data-idx="${i}" min="0" max="1" step="0.05" value="0.0" style="height:4px;">
            `;
            traitContainer.appendChild(row);
        });

        let scSliders = traitContainer.querySelectorAll('.sc-trait-slider');
        scSliders.forEach(sl => {
            sl.addEventListener('input', () => {
                let idx = parseInt(sl.getAttribute('data-idx'));
                customSeedConfig.traits[idx] = parseFloat(sl.value);
                document.getElementById(`val-sc-t-${idx}`).textContent = nf(customSeedConfig.traits[idx], 1, 2);
                updateTraitSum();
                syncFinalGenomeJson();
            });
        });
    }

    function updateTraitSum() {
        let sum = customSeedConfig.traits.reduce((a, b) => a + b, 0);
        let sumLbl = document.getElementById('val-sc-trait-sum');
        if (sumLbl) {
            sumLbl.textContent = nf(sum, 1, 2);
            if (Math.abs(sum - 1.0) < 0.001) {
                sumLbl.style.color = 'var(--green)';
            } else {
                sumLbl.style.color = '#fb923c';
            }
        }
    }

    let btnNormalize = document.getElementById('btn-sc-normalize-traits');
    if (btnNormalize) {
        btnNormalize.addEventListener('click', () => {
            let sum = customSeedConfig.traits.reduce((a, b) => a + b, 0);
            if (sum > 0) {
                customSeedConfig.traits = customSeedConfig.traits.map(t => parseFloat((t / sum).toFixed(4)));
            } else {
                customSeedConfig.traits = [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
            }
            let roundedSum = customSeedConfig.traits.reduce((a, b) => a + b, 0);
            if (roundedSum !== 1.0) {
                customSeedConfig.traits[0] = parseFloat((customSeedConfig.traits[0] + (1.0 - roundedSum)).toFixed(4));
            }
            syncSeedCreatorUI();
        });
    }

    // Attributes sliders
    let slSize = document.getElementById('sl-sc-size');
    let lblSize = document.getElementById('val-sc-size');
    if (slSize && lblSize) {
        slSize.addEventListener('input', () => {
            customSeedConfig.size = parseFloat(slSize.value);
            lblSize.textContent = customSeedConfig.size;
            syncFinalGenomeJson();
        });
    }

    let slWater = document.getElementById('sl-sc-water');
    let lblWater = document.getElementById('val-sc-water');
    if (slWater && lblWater) {
        slWater.addEventListener('input', () => {
            customSeedConfig.waterFrac = parseFloat(slWater.value);
            lblWater.textContent = nf(customSeedConfig.waterFrac, 1, 1);
            syncFinalGenomeJson();
        });
    }

    let slSugar = document.getElementById('sl-sc-sugar');
    let lblSugar = document.getElementById('val-sc-sugar');
    if (slSugar && lblSugar) {
        slSugar.addEventListener('input', () => {
            customSeedConfig.sugarFrac = parseFloat(slSugar.value);
            lblSugar.textContent = nf(customSeedConfig.sugarFrac, 1, 1);
            syncFinalGenomeJson();
        });
    }

    // Physiological constants sliders
    function bindParamSlider(id, valId, paramKey, min, max, isFloat = true) {
        let sl = document.getElementById(id);
        let lbl = document.getElementById(valId);
        if (!sl || !lbl) return;
        sl.addEventListener('input', () => {
            let val = parseFloat(sl.value);
            if (!customSeedConfig.genomeParams) customSeedConfig.genomeParams = {};
            customSeedConfig.genomeParams[paramKey] = val;
            lbl.textContent = isFloat ? val.toFixed(3) : val.toString();
            syncFinalGenomeJson();
        });
    }

    bindParamSlider('sl-gp-sizeMaturity', 'val-gp-sizeMaturity', 'sizeMaturityThreshold', 0.1, 1.0, true);
    bindParamSlider('sl-gp-hydraulic', 'val-gp-hydraulic', 'hydraulicConductivity', 0.05, 3.0, true);
    bindParamSlider('sl-gp-sugarCond', 'val-gp-sugarCond', 'sugarConductivity', 0.05, 3.0, true);
    bindParamSlider('sl-gp-transp', 'val-gp-transp', 'transpirationRate', 0.0, 0.05, true);
    bindParamSlider('sl-gp-canal', 'val-gp-canal', 'canalizationRate', 0.0, 0.2, true);
    bindParamSlider('sl-gp-decay', 'val-gp-decay', 'connectorDecayRate', 0.0, 0.02, true);

    function bindArrayParamInput(id, paramKey) {
        let txt = document.getElementById(id);
        if (!txt) return;
        txt.addEventListener('change', () => {
            let parts = txt.value.split(',').map(s => parseFloat(s.trim()));
            let valid = parts.filter(n => !isNaN(n));
            if (valid.length === 8) {
                if (!customSeedConfig.genomeParams) customSeedConfig.genomeParams = {};
                customSeedConfig.genomeParams[paramKey] = valid;
                txt.value = valid.join(', ');
                syncFinalGenomeJson();
            }
        });
    }

    bindArrayParamInput('txt-gp-sigEmission', 'signalEmissionRate');
    bindArrayParamInput('txt-gp-sigDecay', 'signalDecayRate');
    bindArrayParamInput('txt-gp-sigRange', 'signalRange');

    function renderVisualRulesList() {
        let visualList = document.getElementById('sc-rules-visual-list');
        if (!visualList) return;
        visualList.innerHTML = '';

        if (!customSeedConfig || !customSeedConfig.pipelines) {
            visualList.innerHTML = '<div style="color:var(--text-muted); font-size:0.7rem;">No pipelines defined in genome.</div>';
            return;
        }

        const sensorOptions = [
            {val: 17, text: 'ALWAYS (1.0)'},
            {val: 13, text: 'IS_ATTACHED'},
            {val: 11, text: 'SIZE'},
            {val: 10, text: 'AGE'},
            {val: 9,  text: 'WATER'},
            {val: 8,  text: 'SUGAR'},
            {val: 0,  text: 'SIG_PHOTO'},
            {val: 1,  text: 'SIG_BRANCH'},
            {val: 4,  text: 'SIG_ROOT'}
        ];

        const opOptions = [
            {val: 1, text: '>'},
            {val: 0, text: '<'}
        ];

        const actionOptions = [
            {val: 0, text: 'GROW'},
            {val: 1, text: 'DETACH'},
            {val: 2, text: 'STORE'},
            {val: 3, text: 'DIE'}
        ];

        customSeedConfig.pipelines.forEach((p, idx) => {
            let card = document.createElement('div');
            card.className = 'sc-rule-card';
            card.style.opacity = p.active ? '1.0' : '0.5';

            let sensorHtml = (sensorKey, opKey, threshKey) => `
                <div style="display:flex; gap:4px; align-items:center; margin-bottom:4px;">
                    <select class="p-sensor" data-key="${sensorKey}">
                        ${sensorOptions.map(opt => `<option value="${opt.val}" ${p[sensorKey] === opt.val ? 'selected' : ''}>${opt.text}</option>`).join('')}
                    </select>
                    <select class="p-op" data-key="${opKey}">
                        ${opOptions.map(opt => `<option value="${opt.val}" ${p[opKey] === opt.val ? 'selected' : ''}>${opt.text}</option>`).join('')}
                    </select>
                    <input type="number" step="0.05" class="p-thresh" data-key="${threshKey}" value="${p[threshKey]}" style="width:60px;">
                </div>
            `;

            card.innerHTML = `
                <div class="sc-rule-card-header" style="display:flex; justify-content:space-between; margin-bottom:6px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <input type="checkbox" class="p-active" ${p.active ? 'checked' : ''} title="Enable/Disable Pipeline">
                        <strong style="color:var(--text-main); font-size:0.75rem;">Slot ${idx}</strong>
                    </div>
                    <div style="display:flex; align-items:center; gap:4px; font-size:0.65rem;">
                        <span>Gate:</span>
                        <input type="number" class="p-epi" min="0" max="7" value="${p.epiTrait}" style="width:35px;" title="Tissue Index (0-7)">
                        <span>></span>
                        <input type="number" step="0.05" class="p-epi-thresh" value="${p.epiThreshold}" style="width:50px;">
                    </div>
                </div>

                <div style="display:flex; flex-direction:column; gap:4px; border-top:1px dashed rgba(255,255,255,0.1); padding-top:6px; margin-bottom:6px;">
                    <span style="font-size:0.65rem; color:var(--text-muted); font-weight:600;">SENSORS (AND)</span>
                    ${sensorHtml('sensor1', 'operator1', 'threshold1')}
                    ${sensorHtml('sensor2', 'operator2', 'threshold2')}
                </div>

                <div style="display:flex; flex-direction:column; gap:4px; border-top:1px dashed rgba(255,255,255,0.1); padding-top:6px;">
                    <span style="font-size:0.65rem; color:var(--text-muted); font-weight:600;">ACTION</span>
                    <div style="display:flex; gap:6px; align-items:center;">
                        <select class="p-action">
                            ${actionOptions.map(opt => `<option value="${opt.val}" ${p.actionType === opt.val ? 'selected' : ''}>${opt.text}</option>`).join('')}
                        </select>
                        <span style="font-size:0.65rem;">Target:</span>
                        <input type="number" min="0" max="5" class="p-target" value="${p.targetSlot}" style="width:35px;">
                    </div>
                    <div style="display:flex; gap:4px; align-items:center; margin-top:4px;">
                        <span style="font-size:0.65rem;">Bias:</span>
                        <input type="text" class="p-bias" value="${p.traitBias.join(', ')}" style="flex:1;">
                    </div>
                </div>
            `;

            let bindChange = (selector, key, isFloat, isArray) => {
                let els = card.querySelectorAll(selector);
                els.forEach(el => {
                    el.addEventListener('change', (e) => {
                        if (el.type === 'checkbox') {
                            p[key] = el.checked;
                        } else if (isArray) {
                            let parts = e.target.value.split(',').map(s => parseFloat(s.trim()));
                            if (parts.length === 8 && parts.every(val => !isNaN(val))) {
                                p[key] = parts;
                            }
                        } else {
                            p[key] = isFloat ? parseFloat(e.target.value) : parseInt(e.target.value);
                        }
                        syncFinalGenomeJson();
                        renderVisualRulesList();
                    });
                });
            };

            bindChange('.p-active', 'active', false, false);
            bindChange('.p-epi', 'epiTrait', false, false);
            bindChange('.p-epi-thresh', 'epiThreshold', true, false);
            
            card.querySelectorAll('.p-sensor').forEach(el => el.addEventListener('change', e => { p[e.target.dataset.key] = parseInt(e.target.value); syncFinalGenomeJson(); renderVisualRulesList(); }));
            card.querySelectorAll('.p-op').forEach(el => el.addEventListener('change', e => { p[e.target.dataset.key] = parseInt(e.target.value); syncFinalGenomeJson(); renderVisualRulesList(); }));
            card.querySelectorAll('.p-thresh').forEach(el => el.addEventListener('change', e => { p[e.target.dataset.key] = parseFloat(e.target.value); syncFinalGenomeJson(); renderVisualRulesList(); }));

            bindChange('.p-action', 'actionType', false, false);
            bindChange('.p-target', 'targetSlot', false, false);
            bindChange('.p-bias', 'traitBias', false, true);

            visualList.appendChild(card);
        });
    }

    let txtFiringOrder = document.getElementById('txt-gp-firingOrder');
    if (txtFiringOrder) {
        txtFiringOrder.addEventListener('change', () => {
            let parts = txtFiringOrder.value.split(',').map(s => parseInt(s.trim()));
            let valid = parts.filter(n => !isNaN(n) && n >= 0 && n <= 5);
            if (!customSeedConfig.genomeParams) customSeedConfig.genomeParams = {};
            customSeedConfig.genomeParams.slotFiringOrder = valid;
            txtFiringOrder.value = valid.join(', ');
            syncFinalGenomeJson();
        });
    }

    // Add Rule Button
    let btnAddRule = document.getElementById('btn-sc-add-rule');
    if (btnAddRule) {
        btnAddRule.addEventListener('click', () => {
            let newRule = {
                conditions: [{ op: "GT", type: "VAR", left: "sugarRatio", right: 0.5 }],
                actions: [{ type: "GROW_MERISTEM", bias: [0.7, 0.2, 0, 0, 0.05, 0.05, 0, 0] }]
            };
            if (!customSeedConfig.instructionRules) customSeedConfig.instructionRules = [];
            customSeedConfig.instructionRules.push(newRule);
            renderVisualRulesList();
            syncFinalGenomeJson();
        });
    }

    // Apply & Spawn Buttons
    let btnApply = document.getElementById('btn-sc-apply-spawns');
    if (btnApply) {
        btnApply.addEventListener('click', () => {
            btnApply.textContent = 'Active ✓';
            btnApply.style.background = 'var(--accent)';
            btnApply.style.color = '#07090e';
            updateActiveBanners();
            setTimeout(() => {
                btnApply.textContent = '✨ Set Active';
                btnApply.style.background = '';
                btnApply.style.color = '';
            }, 1000);
        });
    }

    let btnSpawn = document.getElementById('btn-sc-spawn-seed');
    if (btnSpawn) {
        btnSpawn.addEventListener('click', () => {
            let countInput = document.getElementById('input-sc-spawn-count');
            let count = countInput ? Math.max(1, parseInt(countInput.value) || 1) : 1;
            spawnSelectedSeeds(count, false);
            btnSpawn.textContent = `Spawned (${count}) 🌱`;
            setTimeout(() => {
                btnSpawn.textContent = '🌱 Spawn Selected';
            }, 1000);
        });
    }

    let btnSpawnRandom = document.getElementById('btn-sc-spawn-random');
    if (btnSpawnRandom) {
        btnSpawnRandom.addEventListener('click', () => {
            let countInput = document.getElementById('input-sc-random-count');
            let count = countInput ? Math.max(1, parseInt(countInput.value) || 1) : 5;
            spawnRandomSeeds(count);
            btnSpawnRandom.textContent = `Added (${count}) 🎲`;
            setTimeout(() => {
                btnSpawnRandom.textContent = '🎲 Add Random';
            }, 1000);
        });
    }

    let btnClearSeeds = document.getElementById('btn-sc-clear-seeds');
    if (btnClearSeeds) {
        btnClearSeeds.addEventListener('click', () => {
            clearAllSeeds(true);
            btnClearSeeds.textContent = 'Cleared 🧹';
            setTimeout(() => {
                btnClearSeeds.textContent = '🧹 Clear Seeds';
            }, 1000);
        });
    }

    /**
     * Translates a JSON developmental rule into clear, human-readable plain English.
     */
    function formatRuleInPlainEnglish(rule) {
        if (!rule) return "No rule defined.";
        let traitNames = ['Photosynthetic Leaf', 'Branch Stem', 'Motile Cilia', 'Defense Bark', 'Storage Tuber', 'Anchor Root', 'Reproductive Seed', 'Sensory Tissue'];

        let condTexts = [];
        if (rule.conditions && rule.conditions.length > 0) {
            rule.conditions.forEach(cond => {
                let left = cond.left;
                let op = cond.op;
                let right = cond.right;
                let percentVal = (typeof right === 'number') ? Math.round(right * 100) : right;

                if (cond.type === 'VAR') {
                    if (left === 'traitSeed') {
                        if (op === 'GT') condTexts.push(`this node is a Seed`);
                        else if (op === 'LT') condTexts.push(`this node is NOT a Seed`);
                    } else if (left === 'traitBranch') {
                        if (op === 'GT') condTexts.push(`this node is a Branch`);
                    } else if (left === 'traitRoot') {
                        if (op === 'GT') condTexts.push(`this node is a Root`);
                    } else if (left === 'traitPhoto') {
                        if (op === 'GT') condTexts.push(`this node is a Leaf`);
                    } else if (left === 'isAttached') {
                        if (right === 1 || (op === 'GT' && right === 0)) condTexts.push(`it is attached to a parent plant`);
                        else if (right === 0 || (op === 'LT' && right === 1)) condTexts.push(`it is a free, detached seed`);
                    } else if (left === 'isFree') {
                        if (right === 1) condTexts.push(`it is a free seed`);
                        else condTexts.push(`it is attached to a parent`);
                    } else if (left === 'sugarRatio') {
                        if (op === 'GT') condTexts.push(`stored sugar &gt; ${percentVal}%`);
                        else if (op === 'LT') condTexts.push(`stored sugar &lt; ${percentVal}%`);
                    } else if (left === 'waterRatio') {
                        if (op === 'GT') condTexts.push(`stored water &gt; ${percentVal}%`);
                        else if (op === 'LT') condTexts.push(`stored water &lt; ${percentVal}%`);
                    } else if (left === 'sizeRatio') {
                        if (op === 'GT') condTexts.push(`size &gt; ${percentVal}% maturity`);
                        else if (op === 'LT') condTexts.push(`size &lt; ${percentVal}% maturity`);
                    } else if (left === 'age') {
                        if (op === 'GT') condTexts.push(`age &gt; ${right} ticks`);
                        else if (op === 'LT') condTexts.push(`age &lt; ${right} ticks`);
                    } else {
                        condTexts.push(`${left} ${op === 'GT' ? '&gt;' : (op === 'LT' ? '&lt;' : '=')} ${right}`);
                    }
                } else if (cond.type === 'SIGNAL') {
                    if (op === 'LT') condTexts.push(`nearby ${left} signal is low (&lt; ${right})`);
                    else if (op === 'GT') condTexts.push(`nearby ${left} signal is high (&gt; ${right})`);
                } else if (cond.type === 'ENV') {
                    if (op === 'GT') condTexts.push(`local environmental ${left} is high (&gt; ${right})`);
                    else if (op === 'LT') condTexts.push(`local environmental ${left} is low (&lt; ${right})`);
                }
            });
        }

        let actTexts = [];
        if (rule.actions && rule.actions.length > 0) {
            rule.actions.forEach(act => {
                if (act.type === 'GROW_MERISTEM') {
                    let clockLabels = ["6 o'clock / Parent", "8 o'clock / Lower-Left", "10 o'clock / Upper-Left", "12 o'clock / Forward", "2 o'clock / Upper-Right", "4 o'clock / Lower-Right"];
                    let slotDesc = (act.slot !== undefined) ? `at Slot #${act.slot} (${clockLabels[act.slot] || act.slot})` : `at the next open slot`;
                    let organType = 'new bud';
                    if (Array.isArray(act.bias)) {
                        let maxIdx = 0, maxV = -1;
                        act.bias.forEach((v, i) => { if (v > maxV) { maxV = v; maxIdx = i; } });
                        if (maxV > 0.3) organType = traitNames[maxIdx];
                    }
                    actTexts.push(`grow a <strong>${organType}</strong> ${slotDesc}`);
                } else if (act.type === 'DETACH') {
                    actTexts.push(`<strong>detach from parent</strong> (launch seed to disperse)`);
                } else if (act.type === 'DIE') {
                    actTexts.push(`<strong>trigger cell death</strong> (decompose and recycle)`);
                } else if (act.type === 'ADJUST_PROPERTY') {
                    actTexts.push(`adjust ${act.prop} by ${act.amount}`);
                }
            });
        }

        let condStr = condTexts.length > 0 ? condTexts.join(' <em>AND</em> ') : 'always';
        let actStr = actTexts.length > 0 ? actTexts.join(', then ') : 'do nothing';

        return `<strong>IF</strong> ${condStr} &rarr; <strong>THEN</strong> ${actStr}`;
    }

    // Removed duplicate legacy renderVisualRulesList

    // Synchronize UI from customSeedConfig
    function syncSeedCreatorUI() {
        syncSeedCreatorUIElements();
        updateActiveBanners();
        syncFinalGenomeJson();
        renderUniversalMatrixGrid();
        syncUniversalJson();
    }
    window.syncSeedCreatorUI = syncSeedCreatorUI;

    // Synchronize slider and input DOM elements without touching the active textarea
    function syncSeedCreatorUIElements() {
        let slSize = document.getElementById('sl-sc-size');
        let lblSize = document.getElementById('val-sc-size');
        if (slSize && lblSize && customSeedConfig.size !== undefined) {
            slSize.value = customSeedConfig.size;
            lblSize.textContent = customSeedConfig.size;
        }
        let slWater = document.getElementById('sl-sc-water');
        let lblWater = document.getElementById('val-sc-water');
        if (slWater && lblWater && customSeedConfig.waterFrac !== undefined) {
            slWater.value = customSeedConfig.waterFrac;
            lblWater.textContent = nf(customSeedConfig.waterFrac, 1, 1);
        }
        let slSugar = document.getElementById('sl-sc-sugar');
        let lblSugar = document.getElementById('val-sc-sugar');
        if (slSugar && lblSugar && customSeedConfig.sugarFrac !== undefined) {
            slSugar.value = customSeedConfig.sugarFrac;
            lblSugar.textContent = nf(customSeedConfig.sugarFrac, 1, 1);
        }

        let traitContainer = document.getElementById('sc-trait-sliders-container');
        if (traitContainer && customSeedConfig.traits) {
            let scSliders = traitContainer.querySelectorAll('.sc-trait-slider');
            scSliders.forEach(sl => {
                let idx = parseInt(sl.getAttribute('data-idx'));
                if (customSeedConfig.traits[idx] !== undefined) {
                    sl.value = customSeedConfig.traits[idx];
                    document.getElementById(`val-sc-t-${idx}`).textContent = nf(customSeedConfig.traits[idx], 1, 2);
                }
            });
            updateTraitSum();
        }

        let p = customSeedConfig.genomeParams;
        if (p) {
            let slGpSizeMaturity = document.getElementById('sl-gp-sizeMaturity');
            let valGpSizeMaturity = document.getElementById('val-gp-sizeMaturity');
            if (slGpSizeMaturity && p.sizeMaturityThreshold !== undefined) {
                slGpSizeMaturity.value = p.sizeMaturityThreshold;
                valGpSizeMaturity.textContent = p.sizeMaturityThreshold.toFixed(2);
            }

            let slGpHydraulic = document.getElementById('sl-gp-hydraulic');
            let valGpHydraulic = document.getElementById('val-gp-hydraulic');
            if (slGpHydraulic && p.hydraulicConductivity !== undefined) {
                slGpHydraulic.value = p.hydraulicConductivity;
                valGpHydraulic.textContent = p.hydraulicConductivity.toFixed(2);
            }

            let slGpSugarCond = document.getElementById('sl-gp-sugarCond');
            let valGpSugarCond = document.getElementById('val-gp-sugarCond');
            if (slGpSugarCond && p.sugarConductivity !== undefined) {
                slGpSugarCond.value = p.sugarConductivity;
                valGpSugarCond.textContent = p.sugarConductivity.toFixed(2);
            }

            let slGpTransp = document.getElementById('sl-gp-transp');
            let valGpTransp = document.getElementById('val-gp-transp');
            if (slGpTransp && p.transpirationRate !== undefined) {
                slGpTransp.value = p.transpirationRate;
                valGpTransp.textContent = p.transpirationRate.toFixed(4);
            }

            let slGpCanal = document.getElementById('sl-gp-canal');
            let valGpCanal = document.getElementById('val-gp-canal');
            if (slGpCanal && p.canalizationRate !== undefined) {
                slGpCanal.value = p.canalizationRate;
                valGpCanal.textContent = p.canalizationRate.toFixed(3);
            }

            let slGpDecay = document.getElementById('sl-gp-decay');
            let valGpDecay = document.getElementById('val-gp-decay');
            if (slGpDecay && p.connectorDecayRate !== undefined) {
                slGpDecay.value = p.connectorDecayRate;
                valGpDecay.textContent = p.connectorDecayRate.toFixed(4);
            }

            let txtFiringOrder = document.getElementById('txt-gp-firingOrder');
            if (txtFiringOrder && p.slotFiringOrder) {
                txtFiringOrder.value = p.slotFiringOrder.join(', ');
            }

            let bindArrayGp = (id, key) => {
                let txt = document.getElementById(id);
                if (txt && p[key]) txt.value = p[key].join(', ');
            };
            bindArrayGp('txt-gp-sigEmission', 'signalEmissionRate');
            bindArrayGp('txt-gp-sigDecay', 'signalDecayRate');
            bindArrayGp('txt-gp-sigRange', 'signalRange');
        }

        renderVisualRulesList();
    }

    // Updates the Final Gene JSON textarea if not currently focused
    function syncFinalGenomeJson() {
        let txFinal = document.getElementById('tx-final-genome-json');
        let statusEl = document.getElementById('final-genome-status');
        if (!txFinal) return;
        if (document.activeElement !== txFinal) {
            txFinal.value = JSON.stringify(customSeedConfig, null, 2);
            if (statusEl) {
                statusEl.textContent = '✓ Synced with Workspace';
                statusEl.style.color = '#10b981';
            }
        }
    }

    // ── Bind Final Gene JSON Editor Controls ──
    let txFinal = document.getElementById('tx-final-genome-json');
    let statusFinal = document.getElementById('final-genome-status');
    let btnFgFormat = document.getElementById('btn-fg-format');
    let btnFgCopy = document.getElementById('btn-fg-copy');

    if (txFinal) {
        txFinal.addEventListener('input', () => {
            try {
                let parsed = JSON.parse(txFinal.value);
                if (typeof parsed !== 'object' || parsed === null) {
                    throw new Error("Genome must be a valid JSON object.");
                }

                // Update internal customSeedConfig
                customSeedConfig = parsed;

                // Provide sensible fallbacks if properties are missing
                if (!customSeedConfig.traits || !Array.isArray(customSeedConfig.traits)) {
                    customSeedConfig.traits = [0.25, 0.25, 0, 0, 0.1, 0.2, 0.2, 0];
                }
                if (!customSeedConfig.genomeParams) {
                    customSeedConfig.genomeParams = JSON.parse(JSON.stringify(DEFAULT_SEED_BOOK[0].genomeParams));
                }
                if (!customSeedConfig.pipelines) {
                    customSeedConfig.pipelines = JSON.parse(JSON.stringify(DEFAULT_SEED_BOOK[0].pipelines));
                }

                // Sync all UI inputs and visual rule cards
                syncSeedCreatorUIElements();
                updateActiveBanners();

                if (statusFinal) {
                    statusFinal.textContent = '✓ Valid Genome JSON (Synced to Workspace)';
                    statusFinal.style.color = '#10b981';
                }
            } catch (err) {
                if (statusFinal) {
                    statusFinal.textContent = '⚠️ Invalid JSON: ' + err.message;
                    statusFinal.style.color = '#ef4444';
                }
            }
        });
    }

    if (btnFgFormat && txFinal) {
        btnFgFormat.addEventListener('click', () => {
            try {
                let parsed = JSON.parse(txFinal.value);
                txFinal.value = JSON.stringify(parsed, null, 2);
                if (statusFinal) {
                    statusFinal.textContent = '✓ Formatted & Synced';
                    statusFinal.style.color = '#10b981';
                }
            } catch (e) {
                if (statusFinal) {
                    statusFinal.textContent = '⚠️ Cannot format: ' + e.message;
                    statusFinal.style.color = '#ef4444';
                }
            }
        });
    }

    if (btnFgCopy && txFinal) {
        btnFgCopy.addEventListener('click', () => {
            navigator.clipboard.writeText(txFinal.value).then(() => {
                btnFgCopy.textContent = 'Copied! ✓';
                btnFgCopy.style.background = 'var(--green)';
                btnFgCopy.style.color = '#07090e';
                setTimeout(() => {
                    btnFgCopy.textContent = '📋 Copy';
                    btnFgCopy.style.background = '';
                    btnFgCopy.style.color = '';
                }, 1200);
            });
        });
    }

    // Call sync once at init
    syncSeedCreatorUI();
    renderSeedBookGrid();
    renderUniversalMatrixGrid();
    syncUniversalJson();
}

/**
 * Updates UI banners indicating the active spawner seed.
 */
function updateActiveBanners() {
    let activeSeed = seedBookLibrary.find(s => s.id === activeSeedId) || customSeedConfig;
    if (!activeSeed) return;

    let bannerName = document.getElementById('val-active-seed-name');
    let bannerCat = document.getElementById('val-active-seed-cat');
    let sidebarSeedName = document.getElementById('val-sidebar-active-seed');

    let displayText = `${activeSeed.icon || '🌱'} ${activeSeed.name}`;
    if (bannerName) bannerName.textContent = displayText;
    if (bannerCat) bannerCat.textContent = activeSeed.category || 'Species';
    if (sidebarSeedName) sidebarSeedName.textContent = displayText;
}

/**
 * Sets the active seed species for the spawner and tool placements.
 * @param {string} seedId
 */
function setActiveSeed(seedId) {
    let seed = seedBookLibrary.find(s => s.id === seedId);
    if (!seed) return;

    activeSeedId = seedId;
    customSeedConfig = JSON.parse(JSON.stringify(seed));
    updateActiveBanners();
    renderSeedBookGrid();
    if (typeof window.syncSeedCreatorUI === 'function') {
        window.syncSeedCreatorUI();
    }
}

/**
 * Spawns the currently active seed into the center of the world.
 */
function spawnActiveSeedIntoWorld() {
    nextNodeId = 1;
    selectedNode = null;
    if (typeof nodeRecorder !== 'undefined') nodeRecorder.clear();
    initSimulation();
}

/**
 * Renders the Seed Book Cards Grid.
 */
function renderSeedBookGrid() {
    let grid = document.getElementById('seed-card-grid');
    if (!grid) return;

    grid.innerHTML = '';

    let searchInput = document.getElementById('input-seed-search');
    let query = (searchInput ? searchInput.value : '').toLowerCase().trim();

    let traitColors = (typeof TRAIT_COLORS !== 'undefined') ? TRAIT_COLORS : [
        [34, 197, 94], [161, 98, 7], [234, 179, 8], [239, 68, 68],
        [254, 243, 199], [37, 99, 235], [236, 72, 153], [168, 85, 247]
    ];

    let filtered = seedBookLibrary.filter(seed => {
        if (activeFilterCategory !== 'all') {
            if (activeFilterCategory === 'custom') {
                if (seed.author !== 'User') return false;
            } else {
                let catLower = (seed.category || '').toLowerCase();
                if (!catLower.includes(activeFilterCategory.toLowerCase())) return false;
            }
        }

        if (query) {
            let matchesName = (seed.name || '').toLowerCase().includes(query);
            let matchesDesc = (seed.description || '').toLowerCase().includes(query);
            let matchesCat = (seed.category || '').toLowerCase().includes(query);
            if (!matchesName && !matchesDesc && !matchesCat) return false;
        }

        return true;
    });

    if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 25px; color: var(--text-muted); font-size: 0.75rem; font-style: italic;">No seed species matching current filter.</div>`;
        return;
    }

    filtered.forEach(seed => {
        let isActive = (seed.id === activeSeedId);
        let card = document.createElement('div');
        card.className = 'seed-card' + (isActive ? ' active-seed' : '');

        let isCustom = (seed.author === 'User');
        let cardTop = `
            <div class="seed-card-top">
                <div class="seed-card-icon-title">
                    <span class="seed-card-icon">${seed.icon || '🌱'}</span>
                    <div>
                        <div class="seed-card-name">${seed.name}</div>
                        <span style="font-size:0.58rem; color:var(--text-muted);">${seed.author || 'Species'}</span>
                    </div>
                </div>
                <span class="seed-badge ${isCustom ? 'custom' : ''}">${seed.category || 'Species'}</span>
            </div>
        `;

        let cardDesc = `<div class="seed-card-desc" title="${seed.description}">${seed.description || 'No description provided.'}</div>`;

        let traitSlices = '';
        if (seed.traits) {
            for (let i = 0; i < 8; i++) {
                let val = seed.traits[i];
                if (val > 0.01) {
                    let col = traitColors[i];
                    let sName = (typeof SIGNAL_NAMES !== 'undefined') ? SIGNAL_NAMES[i] : i;
                    traitSlices += `<div class="seed-trait-slice" style="width:${val * 100}%; background:rgb(${col[0]},${col[1]},${col[2]});" title="${sName}: ${Math.round(val * 100)}%"></div>`;
                }
            }
        }
        let cardTraitBar = `<div class="seed-mini-trait-bar">${traitSlices}</div>`;

        let ruleCount = seed.instructionRules ? seed.instructionRules.length : 0;
        let cardStats = `
            <div class="seed-card-stats">
                <span>Size: ${seed.size || 12}</span>
                <span>H₂O: ${Math.round((seed.waterFrac || 1) * 100)}%</span>
                <span>Rules: ${ruleCount}</span>
            </div>
        `;

        let cardActions = `
            <div class="seed-card-actions">
                <button class="seed-action-btn primary btn-spawn-card" title="Reset and spawn this seed">🌱 Spawn</button>
                <button class="seed-action-btn ${isActive ? 'active-indicator' : ''} btn-active-card" title="Set as active spawner seed">${isActive ? '✓ Active' : '✨ Select'}</button>
                <button class="seed-action-btn btn-edit-card" title="Edit traits and rules in workspace">✏️ Edit</button>
                <button class="seed-action-btn btn-dup-card" title="Duplicate seed">📋</button>
                ${isCustom ? `<button class="seed-action-btn danger btn-del-card" title="Delete custom seed">🗑️</button>` : ''}
            </div>
        `;

        card.innerHTML = cardTop + cardDesc + cardTraitBar + cardStats + cardActions;

        card.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            setActiveSeed(seed.id);
        });

        card.querySelector('.btn-spawn-card').addEventListener('click', (e) => {
            e.stopPropagation();
            setActiveSeed(seed.id);
            spawnActiveSeedIntoWorld();
        });

        card.querySelector('.btn-active-card').addEventListener('click', (e) => {
            e.stopPropagation();
            setActiveSeed(seed.id);
        });

        card.querySelector('.btn-edit-card').addEventListener('click', (e) => {
            e.stopPropagation();
            setActiveSeed(seed.id);
            let tabBtn = document.querySelector('.seed-tab-btn[data-tab="tab-genome-parameters"]');
            if (tabBtn) tabBtn.click();
        });

        card.querySelector('.btn-dup-card').addEventListener('click', (e) => {
            e.stopPropagation();
            let dup = JSON.parse(JSON.stringify(seed));
            dup.id = "custom_" + Date.now();
            dup.name = seed.name + " (Copy)";
            dup.author = "User";
            dup.category = seed.category || "Custom";
            seedBookLibrary.unshift(dup);
            saveSeedBookLibrary();
            setActiveSeed(dup.id);
            renderSeedBookGrid();
        });

        let delBtn = card.querySelector('.btn-del-card');
        if (delBtn) {
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (confirm(`Delete custom species "${seed.name}"?`)) {
                    seedBookLibrary = seedBookLibrary.filter(s => s.id !== seed.id);
                    saveSeedBookLibrary();
                    if (activeSeedId === seed.id) {
                        activeSeedId = seedBookLibrary[0].id;
                        customSeedConfig = JSON.parse(JSON.stringify(seedBookLibrary[0]));
                    }
                    renderSeedBookGrid();
                }
            });
        }

        grid.appendChild(card);
    });
}
