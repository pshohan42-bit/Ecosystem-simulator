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
    // Branch (Index 1), Storage (Index 4), Root (Index 5), and Seed (Index 6) have radial slots for branching, lateral rooting & germination. Leaf/Motile/Defense have 0.
    meristemSlots: [0.0, 6.0, 0.0, 0.0, 6.0, 4.0, 6.0, 0.0],
    metabolicCost: [1.5, 0.4, 2.0, 1.0, 0.2, 0.8, 0.3, 1.0]  // Motile & Photo burn most; Storage & Seed lowest
};

const WorldGenome = {
    // === UNIVERSAL PHYSICAL STRATEGY MATRIX ===
    // Defines how physical, mechanical, and metabolic properties scale with the 8 traits:
    // [0: Photo, 1: Branch (Structural Stem), 2: Motile, 3: Defense, 4: Storage, 5: Root, 6: Seed (Reproductive), 7: Sensing]
    traitWeights: JSON.parse(JSON.stringify(DEFAULT_UNIVERSAL_TRAIT_WEIGHTS)),

    // Defines how likely a node is to spawn a meristem based on its traits.
    // [Photo, Branch, Motile, Defense, Storage, Root, Seed, Sensing]
    meristemLikelihood: [0.0, 1.0, 0.0, 0.0, 1.0, 0.8, 1.0, 0.0],

    // Base cost for the physical matter required to form a new meristem bud
    baseMeristemCost: 5.0,

    // How much growth progress is made per unit of energy spent
    meristemBuildRate: 0.05,

    /**
     * Calculates the metabolic cost (water and sugar) required to spawn a new meristem.
     * Cost scales linearly with the physical size of the parent node.
     */
    getMeristemBuildCost: function (parentSize) {
        return this.baseMeristemCost + (parentSize * 0.5);
    },

    /**
     * Physical area multiplier. Cost to grow physical size increases linearly 
     * with current size, because Area = pi * r^2.
     */
    getGrowthCostMultiplier: function (currentSize) {
        return Math.max(1.0, currentSize * 0.2);
    },

    /**
     * Saves customized universal trait weights to LocalStorage.
     */
    saveTraitWeights: function () {
        try {
            localStorage.setItem('ecosystem_universal_trait_weights_v4', JSON.stringify(this.traitWeights));
        } catch (e) {
            console.warn("Could not save universal trait weights:", e);
        }
    },

    /**
     * Loads customized universal trait weights from LocalStorage if available.
     */
    loadTraitWeights: function () {
        try {
            let saved = localStorage.getItem('ecosystem_universal_trait_weights_v4');
            if (saved) {
                let parsed = JSON.parse(saved);
                if (parsed && typeof parsed === 'object') {
                    Object.assign(this.traitWeights, parsed);
                }
            }
        } catch (e) {
            console.warn("Could not load universal trait weights:", e);
        }
    },

    /**
     * Restores default universal physical constants.
     */
    resetTraitWeights: function () {
        this.traitWeights = JSON.parse(JSON.stringify(DEFAULT_UNIVERSAL_TRAIT_WEIGHTS));
        this.saveTraitWeights();
    }
};

// Auto-load on initialization
WorldGenome.loadTraitWeights();
