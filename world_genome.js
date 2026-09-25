// world_genome.js
// ─────────────────────────────────────────────────────────────────────────────
// Contains the universal physical and biological constraints of the environment.
// Unlike an individual Node's Genome, these rules apply globally to all organisms.
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_UNIVERSAL_TRAIT_WEIGHTS = {
    sizeCap: [35.0, 16.0, 14.0, 14.0, 22.0, 14.0, 12.0, 10.0], // Seeds and storage nodes are compact & smaller
    waterCapacity: [5.0, 6.0, 5.0, 5.0, 50.0, 20.0, 15.0, 5.0], // Storage & Root hold most fluid
    sugarCapacity: [5.0, 6.0, 5.0, 5.0, 50.0, 15.0, 35.0, 5.0], // Storage & Seed hold most sugar
    connectorLength: [1.0, 3.0, 1.0, 1.0, 1.0, 2.0, 1.0, 1.0], // Branch spans longest
    connectorThickness: [2.0, 14.0, 2.0, 4.0, 8.0, 8.0, 4.0, 2.0], // Branch builds thickest wood
    structuralRigidity: [0.2, 1.0, 0.4, 0.8, 0.5, 0.8, 0.6, 0.3], // Branch has maximum structural rigidity
    meristemSlots: [6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0, 6.0], // All cellular nodes have 6 radial clock slots (60 deg intervals)
    metabolicCost: [1.5, 0.4, 2.0, 1.0, 0.2, 0.8, 0.3, 1.0]  // Motile & Photo burn most; Storage & Seed lowest
};

/**
 * Metadata definition for all universal biophysical constants.
 * Used for dynamic UI generation, validation, and real-time tweaking.
 */
const UNIVERSAL_CONSTANT_DEFS = [
    // ── 1. Energy Harvesting & Moisture Absorption ──
    {
        category: 'Harvesting',
        catLabel: '🍃 Energy Harvesting & Absorption',
        key: 'photosynthesisEfficiency',
        label: 'Photosynthesis Rate',
        default: 0.015,
        step: 0.001,
        min: 0.001,
        max: 0.100,
        unit: 'sugar/tick',
        desc: 'Sugar generated per unit leaf trait per size per light intensity'
    },
    {
        category: 'Harvesting',
        catLabel: '🍃 Energy Harvesting & Absorption',
        key: 'photosynthesisWaterRatio',
        label: 'Photosynthesis Water Ratio',
        default: 0.8,
        step: 0.05,
        min: 0.0,
        max: 3.0,
        unit: 'water/sugar',
        desc: 'Water consumed per unit of sugar produced during photosynthesis'
    },
    {
        category: 'Harvesting',
        catLabel: '🍃 Energy Harvesting & Absorption',
        key: 'rootAbsorptionBase',
        label: 'Root Base Absorption',
        default: 0.05,
        step: 0.005,
        min: 0.001,
        max: 0.300,
        unit: 'water/tick',
        desc: 'Base water absorption rate per unit size touching moist soil'
    },
    {
        category: 'Harvesting',
        catLabel: '🍃 Energy Harvesting & Absorption',
        key: 'rootAbsorptionMultiplier',
        label: 'Root Trait Multiplier',
        default: 2.0,
        step: 0.1,
        min: 0.1,
        max: 10.0,
        unit: '×',
        desc: 'Multiplier scaling moisture intake for specialized root tissue'
    },
    {
        category: 'Harvesting',
        catLabel: '🍃 Energy Harvesting & Absorption',
        key: 'transpirationRate',
        label: 'Transpiration Pull',
        default: 0.003,
        step: 0.0005,
        min: 0.0001,
        max: 0.020,
        unit: 'loss/tick',
        desc: 'Atmospheric evaporation rate driving hydraulic suction through xylem'
    },

    // ── 2. Fluid Transport & Vascularization ──
    {
        category: 'Vascular',
        catLabel: '🚰 Fluid Transport & Vascularization',
        key: 'hydraulicConductivity',
        label: 'Xylem Conductivity',
        default: 1.0,
        step: 0.1,
        min: 0.1,
        max: 5.0,
        unit: 'flux/grad',
        desc: 'Water flow speed through connectors down the potential gradient'
    },
    {
        category: 'Vascular',
        catLabel: '🚰 Fluid Transport & Vascularization',
        key: 'sugarConductivity',
        label: 'Phloem Conductivity',
        default: 0.6,
        step: 0.05,
        min: 0.05,
        max: 5.0,
        unit: 'flux/grad',
        desc: 'Sugar diffusion speed through phloem down concentration gradient'
    },
    {
        category: 'Vascular',
        catLabel: '🚰 Fluid Transport & Vascularization',
        key: 'canalizationRate',
        label: 'Canalization Rate',
        default: 0.03,
        step: 0.005,
        min: 0.001,
        max: 0.200,
        unit: 'thick/flow',
        desc: 'Adaptive wood growth: rate branches thicken under heavy resource flow'
    },
    {
        category: 'Vascular',
        catLabel: '🚰 Fluid Transport & Vascularization',
        key: 'connectorDecayRate',
        label: 'Vascular Decay Rate',
        default: 0.0008,
        step: 0.0001,
        min: 0.00005,
        max: 0.010,
        unit: 'loss/tick',
        desc: 'Rate under-utilized connectors wither and thin out over time'
    },

    // ── 3. Metabolism, Stress & Mortality ──
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'baseRespirationRate',
        label: 'Base Respiration Rate',
        default: 0.002,
        step: 0.0002,
        min: 0.0001,
        max: 0.020,
        unit: 'cost/size',
        desc: 'Base metabolic sugar & water burned per tick per unit of biomass'
    },
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'deathStressThreshold',
        label: 'Death Stress Threshold',
        default: 0.85,
        step: 0.05,
        min: 0.20,
        max: 2.00,
        unit: 'stress',
        desc: 'Critical stress level (from starvation, dehydration, physical compression) causing cell death'
    },
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'stressTurgorWeight',
        label: 'Dehydration Stress Weight',
        default: 0.4,
        step: 0.05,
        min: 0.0,
        max: 1.0,
        unit: 'weight',
        desc: 'Relative impact of dehydration (low turgor) on total cell stress'
    },
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'stressSugarWeight',
        label: 'Starvation Stress Weight',
        default: 0.4,
        step: 0.05,
        min: 0.0,
        max: 1.0,
        unit: 'weight',
        desc: 'Relative impact of energy starvation (low sugar) on total cell stress'
    },
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'stressPhysicalWeight',
        label: 'Physical Stress Weight',
        default: 0.5,
        step: 0.05,
        min: 0.0,
        max: 1.0,
        unit: 'weight',
        desc: 'Relative impact of mechanical compression, crowding density, and tension strain on cell stress'
    },
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'stressGrowthInhibition',
        label: 'Stress Growth Block Limit',
        default: 0.70,
        step: 0.05,
        min: 0.10,
        max: 1.00,
        unit: 'stress',
        desc: 'Stress threshold above which physical expansion and meristem budding are inhibited'
    },
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'densityCrowdingThreshold',
        label: 'Crowding Density Limit',
        default: 0.50,
        step: 0.05,
        min: 0.10,
        max: 1.00,
        unit: 'density',
        desc: 'Local neighbor crowding fraction that induces physical stress and suppresses growth'
    },
    {
        category: 'Metabolism',
        catLabel: '⚖️ Metabolism, Stress & Senescence',
        key: 'baseLifespan',
        label: 'Base Lifespan',
        default: 25000,
        step: 1000,
        min: 1000,
        max: 100000,
        unit: 'ticks',
        desc: 'Baseline maximum lifespan in ticks before natural aging senescence'
    },

    // ── 4. Physical Growth & Meristem Budding ──
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'growthRate',
        label: 'Physical Growth Rate',
        default: 0.0005,
        step: 0.0001,
        min: 0.00005,
        max: 0.005,
        unit: 'size/tick',
        desc: 'Expansion speed of juvenile nodes toward their mature size cap'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'growthSugarCost',
        label: 'Growth Sugar Cost',
        default: 0.5,
        step: 0.05,
        min: 0.05,
        max: 2.00,
        unit: 'sugar/size',
        desc: 'Sugar converted into physical cellular mass per unit growth'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'growthWaterCost',
        label: 'Growth Water Cost',
        default: 0.5,
        step: 0.05,
        min: 0.05,
        max: 2.00,
        unit: 'water/size',
        desc: 'Water converted into physical cellular mass per unit growth'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'growthAreaScale',
        label: 'Area Cost Scaling',
        default: 0.2,
        step: 0.02,
        min: 0.0,
        max: 1.0,
        unit: 'coeff',
        desc: 'Area cost multiplier (A=πr²): larger nodes cost progressively more to grow'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'sizeMaturityThreshold',
        label: 'Maturity Threshold',
        default: 0.95,
        step: 0.05,
        min: 0.10,
        max: 1.00,
        unit: '% size',
        desc: 'Minimum maturity fraction required before a node can initiate budding'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'baseMeristemCost',
        label: 'Base Meristem Cost',
        default: 5.0,
        step: 0.5,
        min: 0.5,
        max: 50.0,
        unit: 'resources',
        desc: 'Upfront biomass required to initiate a new newborn child bud'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'meristemSizeScaling',
        label: 'Meristem Size Cost Coeff',
        default: 0.5,
        step: 0.05,
        min: 0.0,
        max: 2.0,
        unit: 'coeff',
        desc: 'Additional meristem cost scaled with parent node size'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'meristemBuildRate',
        label: 'Meristem Build Speed',
        default: 0.05,
        step: 0.005,
        min: 0.005,
        max: 0.500,
        unit: 'prog/tick',
        desc: 'Build progress added per tick toward completing a child bud'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'seedBuildRate',
        label: 'Seed Build Speed',
        default: 0.005,
        step: 0.001,
        min: 0.001,
        max: 0.050,
        unit: 'prog/tick',
        desc: 'Build progress per tick when generating a reproductive seed pod; lower values make seed creation deliberate'
    },
    {
        category: 'Growth',
        catLabel: '🌱 Physical Growth & Meristems',
        key: 'seedBuildCostMultiplier',
        label: 'Seed Build Cost Multiplier',
        default: 3.0,
        step: 0.2,
        min: 1.0,
        max: 10.0,
        unit: '× cost',
        desc: 'Resource investment multiplier required to synthesize high-density reproductive seeds'
    },

    // ── 5. Decomposition & Soil Recycling ──
    {
        category: 'Decomposition',
        catLabel: '🍂 Decomposition & Recycling',
        key: 'decompositionRate',
        label: 'Decomposition Rate',
        default: 0.005,
        step: 0.0005,
        min: 0.0005,
        max: 0.050,
        unit: 'decay/tick',
        desc: 'Rate at which dead, rotting nodes decompose and fade away'
    },
    {
        category: 'Decomposition',
        catLabel: '🍂 Decomposition & Recycling',
        key: 'soilReturnEfficiency',
        label: 'Soil Return Efficiency',
        default: 0.01,
        step: 0.002,
        min: 0.001,
        max: 0.100,
        unit: '%/tick',
        desc: 'Percentage of decomposing biomass deposited directly back to soil cell'
    },

    // ── 6. Mechanical World Physics ──
    {
        category: 'Physics',
        catLabel: '🌐 Mechanical Physics & Forces',
        key: 'damping',
        label: 'Kinetic Damping',
        default: 0.85,
        step: 0.01,
        min: 0.50,
        max: 0.99,
        unit: 'coeff',
        desc: 'Velocity friction damping reducing vibration and bringing branches to rest'
    },
    {
        category: 'Physics',
        catLabel: '🌐 Mechanical Physics & Forces',
        key: 'boundaryElasticity',
        label: 'Boundary Elasticity',
        default: 0.40,
        step: 0.05,
        min: 0.0,
        max: 1.0,
        unit: 'bounce',
        desc: 'Soft bounce reflection multiplier when floating nodes hit world boundaries'
    },
    {
        category: 'Physics',
        catLabel: '🌐 Mechanical Physics & Forces',
        key: 'distanceSpringStiffness',
        label: 'Distance Spring Stiffness',
        default: 0.25,
        step: 0.05,
        min: 0.05,
        max: 1.00,
        unit: 'stiff',
        desc: 'Tensile spring force keeping connected branches at natural rest length'
    },
    {
        category: 'Physics',
        catLabel: '🌐 Mechanical Physics & Forces',
        key: 'angularSpringStiffness',
        label: 'Angular Joint Stiffness',
        default: 0.06,
        step: 0.01,
        min: 0.01,
        max: 0.80,
        unit: 'torque',
        desc: 'Restoration torque resisting bending away from genetic slot orientation'
    },
    {
        category: 'Physics',
        catLabel: '🌐 Mechanical Physics & Forces',
        key: 'maxTensionThreshold',
        label: 'Max Tension Snap Limit',
        default: 1.50,
        step: 0.05,
        min: 1.05,
        max: 3.00,
        unit: '× rest',
        desc: 'Connector snapping limit: breaks connection if stretched beyond this ratio'
    },
    {
        category: 'Physics',
        catLabel: '🌐 Mechanical Physics & Forces',
        key: 'seedFlingSpeedMin',
        label: 'Seed Fling Speed (Min)',
        default: 70.0,
        step: 5.0,
        min: 10.0,
        max: 200.0,
        unit: 'px/tick',
        desc: 'Minimum explosive launch speed when dispersing detached reproductive seeds'
    },
    {
        category: 'Physics',
        catLabel: '🌐 Mechanical Physics & Forces',
        key: 'seedFlingSpeedMax',
        label: 'Seed Fling Speed (Max)',
        default: 110.0,
        step: 5.0,
        min: 20.0,
        max: 300.0,
        unit: 'px/tick',
        desc: 'Maximum explosive launch speed when dispersing detached reproductive seeds'
    }
];

// Extract pure key-value default object
const DEFAULT_UNIVERSAL_CONSTANTS = {};
for (let def of UNIVERSAL_CONSTANT_DEFS) {
    DEFAULT_UNIVERSAL_CONSTANTS[def.key] = def.default;
}

const WorldGenome = {
    // === UNIVERSAL PHYSICAL STRATEGY MATRIX ===
    traitWeights: JSON.parse(JSON.stringify(DEFAULT_UNIVERSAL_TRAIT_WEIGHTS)),

    // === UNIVERSAL BIOPHYSICAL & PHYSICAL CONSTANTS ===
    constants: JSON.parse(JSON.stringify(DEFAULT_UNIVERSAL_CONSTANTS)),

    // Defines how likely a node is to spawn a meristem based on its traits:
    // [Photo, Branch, Motile, Defense, Storage, Root, Seed, Sensing]
    meristemLikelihood: [0.0, 1.0, 0.0, 0.0, 1.0, 0.8, 1.0, 0.0],

    /**
     * Calculates the metabolic cost (water and sugar) required to spawn a new meristem.
     * Cost scales linearly with the physical size of the parent node.
     */
    getMeristemBuildCost: function (parentSize) {
        let base = this.constants.baseMeristemCost !== undefined ? this.constants.baseMeristemCost : 5.0;
        let scale = this.constants.meristemSizeScaling !== undefined ? this.constants.meristemSizeScaling : 0.5;
        return base + (parentSize * scale);
    },

    /**
     * Physical area multiplier. Cost to grow physical size increases linearly 
     * with current size, because Area = pi * r^2.
     */
    getGrowthCostMultiplier: function (currentSize) {
        let scale = this.constants.growthAreaScale !== undefined ? this.constants.growthAreaScale : 0.2;
        return Math.max(1.0, currentSize * scale);
    },

    /**
     * Saves customized universal trait weights and constants to LocalStorage.
     */
    saveAll: function () {
        this.saveTraitWeights();
        this.saveConstants();
    },

    saveTraitWeights: function () {
        try {
            localStorage.setItem('ecosystem_universal_trait_weights_v5', JSON.stringify(this.traitWeights));
        } catch (e) {
            console.warn("Could not save universal trait weights:", e);
        }
    },

    saveConstants: function () {
        try {
            localStorage.setItem('ecosystem_universal_constants_v4', JSON.stringify(this.constants));
        } catch (e) {
            console.warn("Could not save universal constants:", e);
        }
    },

    /**
     * Loads customized universal trait weights and constants from LocalStorage if available.
     */
    loadAll: function () {
        this.loadTraitWeights();
        this.loadConstants();
    },

    loadTraitWeights: function () {
        try {
            let saved = localStorage.getItem('ecosystem_universal_trait_weights_v5');
            if (saved) {
                let parsed = JSON.parse(saved);
                if (parsed && typeof parsed === 'object') {
                    Object.assign(this.traitWeights, parsed);
                }
            } else {
                this.saveTraitWeights();
            }
        } catch (e) {
            console.warn("Could not load universal trait weights:", e);
        }
    },

    loadConstants: function () {
        try {
            let saved = localStorage.getItem('ecosystem_universal_constants_v4');
            if (saved) {
                let parsed = JSON.parse(saved);
                if (parsed && typeof parsed === 'object') {
                    Object.assign(this.constants, parsed);
                }
            } else {
                this.saveConstants();
            }
        } catch (e) {
            console.warn("Could not load universal constants:", e);
        }
    },

    /**
     * Restores default universal physical constants.
     */
    resetTraitWeights: function () {
        this.traitWeights = JSON.parse(JSON.stringify(DEFAULT_UNIVERSAL_TRAIT_WEIGHTS));
        this.saveTraitWeights();
    },

    resetConstants: function () {
        this.constants = JSON.parse(JSON.stringify(DEFAULT_UNIVERSAL_CONSTANTS));
        this.saveConstants();
    },

    resetAll: function () {
        this.resetTraitWeights();
        this.resetConstants();
    }
};

// Auto-load on initialization
WorldGenome.loadAll();
