// world_genome.js
// ─────────────────────────────────────────────────────────────────────────────
// Contains the universal physical and biological constraints of the environment.
// Unlike an individual Node's Genome, these rules apply globally to all organisms.
// ─────────────────────────────────────────────────────────────────────────────

const WorldGenome = {
    // Defines how likely a node is to spawn a meristem based on its traits.
    // [Photo, Vascular, Motile, Defense, Storage, Root, Structure, Sensing]
    // Leaves (0) rarely branch. Stems (1) and Roots (5) branch often.
    meristemLikelihood: [ 0.05, 1.0, 0.2, 0.5, 0.1, 1.0, 0.8, 0.5 ],

    // Base cost for the physical matter required to form a new meristem bud
    baseMeristemCost: 5.0,

    // How much growth progress is made per unit of energy spent
    meristemBuildRate: 0.05,

    /**
     * Calculates the metabolic cost (water and sugar) required to spawn a new meristem.
     * Cost scales linearly with the physical size of the parent node, meaning
     * large leaves require drastically more energy to branch than small stems.
     */
    getMeristemBuildCost: function(parentSize) {
        return this.baseMeristemCost + (parentSize * 0.5);
    },

    /**
     * Physical area multiplier. Cost to grow physical size increases linearly 
     * with current size, because Area = pi * r^2. The derivative (growth) is proportional to r.
     */
    getGrowthCostMultiplier: function(currentSize) {
        return Math.max(1.0, currentSize * 0.2);
    }
};
