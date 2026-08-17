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
        id: "seed1",
        name: "Seed-1 (Pioneer Seed)",
        icon: "🌰",
        category: "Pioneer",
        author: "Antigravity AI",
        description: "Balanced colonizer with 50% Seed, 35% Storage, 10% Photo, and 5% Root. Sprouts anchoring subterranean roots and photosynthetic blades, building lateral branches that sprout roots and bud seeds.",
        size: 6.0,
        waterFrac: 1.0,
        sugarFrac: 1.0,
        traits: [0.10, 0.0, 0.0, 0.0, 0.35, 0.05, 0.50, 0.0],
        genomeParams: {
            sizeMaturityThreshold: 0.30,
            hydraulicConductivity: 1.0,
            sugarConductivity: 0.6,
            transpirationRate: 0.003,
            canalizationRate: 0.03,
            connectorDecayRate: 0.0008,
            maxAge: 26000,
            signalEmissionRate: [1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1.2, 1.0],
            signalDecayRate: [0.015, 0.015, 0.015, 0.015, 0.010, 0.012, 0.012, 0.015],
            signalRange: [250, 250, 250, 250, 300, 280, 300, 250],
            slotFiringOrder: [0, 2, 1, 5, 4]
        },
        instructionRules: [
            // Rule 1: Mature attached seed detaches with explosive fling
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 1 },
                    { op: "GT", type: "VAR", left: "sizeRatio", right: 0.65 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.33 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.33 }
                ],
                actions: [{ type: "DETACH" }]
            },
            // Rule 2: Free seed sprouts primary root
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "root", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0] }]
            },
            // Rule 3: Free seed sprouts photosynthetic leaf
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "photo", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] }]
            },
            // Rule 4: Free seed with active signals sprouts vascular branch
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "GT", type: "SIGNAL", left: "root", right: 0.10 },
                    { op: "GT", type: "SIGNAL", left: "photo", right: 0.10 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.40 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.40 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 1, bias: [0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] }]
            },
            // Rule 5: Branch grows solar leaf
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "LT", type: "SIGNAL", left: "photo", right: 0.25 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.25 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] }]
            },
            // Rule 6: Branch grows adventitious anchor root
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.30 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            // Rule 7: Branch produces reproductive seed when resources abundant
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.60 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.60 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 4, bias: [0.10, 0.0, 0.0, 0.0, 0.35, 0.05, 0.50, 0.0] }]
            },
            // Rule 8: Root creates secondary lateral branching roots
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.15 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            }
        ]
    },
    {
        id: "desert_succulent",
        name: "Arid Succulent Seed",
        icon: "🌵",
        category: "Arid",
        author: "Antigravity AI",
        description: "Drought and heat specialist with 50% Seed and 40% Storage. Features low transpiration, massive fluid storage tubers, and extensive lateral roots.",
        size: 6.0,
        waterFrac: 1.0,
        sugarFrac: 1.0,
        traits: [0.05, 0.0, 0.0, 0.0, 0.40, 0.05, 0.50, 0.0],
        genomeParams: {
            sizeMaturityThreshold: 0.35,
            hydraulicConductivity: 1.4,
            sugarConductivity: 0.8,
            transpirationRate: 0.0015,
            canalizationRate: 0.02,
            connectorDecayRate: 0.0004,
            maxAge: 34000,
            signalEmissionRate: [0.8, 1.0, 1.0, 1.0, 1.5, 1.2, 1.0, 1.0],
            signalDecayRate: [0.015, 0.015, 0.015, 0.015, 0.008, 0.010, 0.015, 0.015],
            signalRange: [200, 250, 250, 250, 350, 300, 250, 250],
            slotFiringOrder: [0, 2, 4, 1, 5]
        },
        instructionRules: [
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 1 },
                    { op: "GT", type: "VAR", left: "sizeRatio", right: 0.65 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.33 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.33 }
                ],
                actions: [{ type: "DETACH" }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "root", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.40 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.40 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 1, bias: [0.05, 0.05, 0.0, 0.0, 0.85, 0.05, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitStorage", right: 0.40 },
                    { op: "LT", type: "SIGNAL", left: "photo", right: 0.15 },
                    { op: "GT", type: "ENV", left: "light", right: 0.40 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [0.90, 0.0, 0.0, 0.0, 0.10, 0.0, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitStorage", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.30 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.15 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitStorage", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.60 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.60 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 4, bias: [0.05, 0.0, 0.0, 0.0, 0.40, 0.05, 0.50, 0.0] }]
            }
        ]
    },
    {
        id: "canopy_tree",
        name: "Canopy Sun-Seeker",
        icon: "🌳",
        category: "Tree",
        author: "Antigravity AI",
        description: "Vertical light competitor with 50% Seed, 25% Storage, and 15% Photo. Builds thick structural trunk columns anchored by wide subterranean roots.",
        size: 6.0,
        waterFrac: 1.0,
        sugarFrac: 1.0,
        traits: [0.15, 0.05, 0.0, 0.0, 0.25, 0.05, 0.50, 0.0],
        genomeParams: {
            sizeMaturityThreshold: 0.30,
            hydraulicConductivity: 1.5,
            sugarConductivity: 0.7,
            transpirationRate: 0.005,
            canalizationRate: 0.045,
            connectorDecayRate: 0.0008,
            maxAge: 38000,
            signalEmissionRate: [1.2, 1.2, 1.0, 1.0, 1.0, 1.2, 1.0, 1.0],
            signalDecayRate: [0.012, 0.012, 0.015, 0.015, 0.015, 0.012, 0.015, 0.015],
            signalRange: [300, 280, 250, 250, 250, 300, 250, 250],
            slotFiringOrder: [0, 1, 5, 2, 4]
        },
        instructionRules: [
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 1 },
                    { op: "GT", type: "VAR", left: "sizeRatio", right: 0.65 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.33 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.33 }
                ],
                actions: [{ type: "DETACH" }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "root", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "GT", type: "SIGNAL", left: "root", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [0.05, 0.85, 0.0, 0.0, 0.05, 0.0, 0.05, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "GT", type: "ENV", left: "light", right: 0.40 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [0.90, 0.05, 0.0, 0.0, 0.05, 0.0, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.30 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.15 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.60 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.60 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 1, bias: [0.15, 0.05, 0.0, 0.0, 0.25, 0.05, 0.50, 0.0] }]
            }
        ]
    },
    {
        id: "deep_taproot",
        name: "Deep Taproot Forager",
        icon: "🥕",
        category: "Subterranean",
        author: "Antigravity AI",
        description: "Subterranean moisture miner with 50% Seed, 27% Storage, and 15% Root. Continuously branches secondary and tertiary roots to feed strong shoot turgor.",
        size: 6.0,
        waterFrac: 1.0,
        sugarFrac: 1.0,
        traits: [0.08, 0.0, 0.0, 0.0, 0.27, 0.15, 0.50, 0.0],
        genomeParams: {
            sizeMaturityThreshold: 0.30,
            hydraulicConductivity: 1.8,
            sugarConductivity: 0.5,
            transpirationRate: 0.003,
            canalizationRate: 0.03,
            connectorDecayRate: 0.0006,
            maxAge: 30000,
            signalEmissionRate: [0.9, 1.0, 1.0, 1.0, 1.0, 1.6, 1.0, 1.0],
            signalDecayRate: [0.015, 0.015, 0.015, 0.015, 0.012, 0.008, 0.015, 0.015],
            signalRange: [250, 250, 250, 250, 280, 360, 250, 250],
            slotFiringOrder: [2, 4, 0, 1, 5]
        },
        instructionRules: [
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 1 },
                    { op: "GT", type: "VAR", left: "sizeRatio", right: 0.65 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.33 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.33 }
                ],
                actions: [{ type: "DETACH" }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "root", right: 0.15 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "photo", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [0.90, 0.0, 0.0, 0.0, 0.05, 0.05, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.15 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.35 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 4, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.60 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.60 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 1, bias: [0.08, 0.0, 0.0, 0.0, 0.27, 0.15, 0.50, 0.0] }]
            }
        ]
    },
    {
        id: "explosive_weed",
        name: "Sporeburst Pioneer",
        icon: "🌾",
        category: "Pioneer",
        author: "Antigravity AI",
        description: "Rapid r-strategist pioneer with 60% Seed and 20% Storage. Matures early at smaller thresholds, churning out agile, fast-dispersing seeds.",
        size: 5.0,
        waterFrac: 1.0,
        sugarFrac: 1.0,
        traits: [0.12, 0.0, 0.0, 0.0, 0.20, 0.08, 0.60, 0.0],
        genomeParams: {
            sizeMaturityThreshold: 0.22,
            hydraulicConductivity: 1.1,
            sugarConductivity: 0.6,
            transpirationRate: 0.004,
            canalizationRate: 0.035,
            connectorDecayRate: 0.001,
            maxAge: 20000,
            signalEmissionRate: [1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1.5, 1.0],
            signalDecayRate: [0.015, 0.015, 0.015, 0.015, 0.015, 0.012, 0.010, 0.015],
            signalRange: [250, 250, 250, 250, 250, 280, 320, 250],
            slotFiringOrder: [0, 2, 1, 4, 5]
        },
        instructionRules: [
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 1 },
                    { op: "GT", type: "VAR", left: "sizeRatio", right: 0.55 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.28 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.28 }
                ],
                actions: [{ type: "DETACH" }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "root", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "photo", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.15 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.45 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.45 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 1, bias: [0.12, 0.0, 0.0, 0.0, 0.20, 0.08, 0.60, 0.0] }]
            }
        ]
    },
    {
        id: "creeping_liana",
        name: "Creeping Tendril Vine",
        icon: "🌿",
        category: "Spreader",
        author: "Antigravity AI",
        description: "Horizontal ground runner with 50% Seed, 22% Storage, and 10% Root. Expands laterally across the ground, anchoring roots at nodal intervals to form a resilient linked web.",
        size: 6.0,
        waterFrac: 1.0,
        sugarFrac: 1.0,
        traits: [0.10, 0.08, 0.0, 0.0, 0.22, 0.10, 0.50, 0.0],
        genomeParams: {
            sizeMaturityThreshold: 0.28,
            hydraulicConductivity: 1.3,
            sugarConductivity: 0.7,
            transpirationRate: 0.0035,
            canalizationRate: 0.03,
            connectorDecayRate: 0.0008,
            maxAge: 28000,
            signalEmissionRate: [1.0, 1.2, 1.0, 1.0, 1.0, 1.2, 1.2, 1.0],
            signalDecayRate: [0.015, 0.010, 0.015, 0.015, 0.015, 0.012, 0.012, 0.015],
            signalRange: [250, 300, 250, 250, 250, 280, 280, 250],
            slotFiringOrder: [1, 5, 2, 4, 0]
        },
        instructionRules: [
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 1 },
                    { op: "GT", type: "VAR", left: "sizeRatio", right: 0.65 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.33 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.33 }
                ],
                actions: [{ type: "DETACH" }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "LT", type: "SIGNAL", left: "root", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitSeed", right: 0.40 },
                    { op: "EQ", type: "VAR", left: "isAttached", right: 0 },
                    { op: "GT", type: "SIGNAL", left: "root", right: 0.10 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 1, bias: [0.10, 0.70, 0.0, 0.0, 0.10, 0.10, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "LT", type: "SIGNAL", left: "photo", right: 0.20 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 0, bias: [0.90, 0.0, 0.0, 0.0, 0.10, 0.0, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.30 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.15 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 2, bias: [0.0, 0.0, 0.0, 0.0, 0.10, 0.90, 0.0, 0.0] }]
            },
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitBranch", right: 0.40 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.55 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.55 }
                ],
                actions: [{ type: "GROW_MERISTEM", slot: 5, bias: [0.10, 0.08, 0.0, 0.0, 0.22, 0.10, 0.50, 0.0] }]
            }
        ]
    }
];

// Active seed library (loaded from localStorage or defaults)
let seedBookLibrary = [];
let activeSeedId = "seed1";
let activeFilterCategory = "all";
let customSeedConfig = null;

/**
 * Creates a native Genome instance compiled with rules from any seed configuration object.
 * @param {Object} config
 * @returns {Genome}
 */
function createCustomGenome(config) {
    let g = new Genome(config ? config.id : "seed1");
    if (config && config.genomeParams) {
        Object.assign(g, JSON.parse(JSON.stringify(config.genomeParams)));
        g.speciesConstants = JSON.parse(JSON.stringify(config.genomeParams));
    }
    if (config && config.instructionRules) {
        g.compileRules(config.instructionRules);
    }
    return g;
}

/**
 * Loads library from browser LocalStorage with fallback to AI preset defaults.
 */
function loadSeedBookLibrary() {
    try {
        let saved = localStorage.getItem('ecosystem_seed_book_v14');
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
        localStorage.setItem('ecosystem_seed_book_v14', JSON.stringify(seedBookLibrary));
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
    let btnModalConfirm = document.getElementById('btn-modal-seed-confirm');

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

    if (btnModalConfirm && saveModal) {
        btnModalConfirm.addEventListener('click', () => {
            let name = inputModalName.value.trim() || "Custom Seed";
            let icon = inputModalIcon.value.trim() || "🌱";
            let cat = selectModalCat.value || "Custom";
            let desc = inputModalDesc.value.trim() || "Custom created species.";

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

    let visualList = document.getElementById('sc-rules-visual-list');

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
            spawnActiveSeedIntoWorld();
            btnSpawn.textContent = 'Spawned 🌱';
            setTimeout(() => {
                btnSpawn.textContent = '🌱 Spawn Seed';
            }, 1000);
        });
    }

    // Render visual rules list
    function renderVisualRulesList() {
        if (!visualList) return;
        visualList.innerHTML = '';

        if (!customSeedConfig.instructionRules || customSeedConfig.instructionRules.length === 0) {
            visualList.innerHTML = `<div style="font-size:0.72rem; color:var(--text-muted); padding:10px; text-align:center; font-style:italic;">No rules defined. Click '+ Add Rule' above.</div>`;
            return;
        }

        customSeedConfig.instructionRules.forEach((rule, rIdx) => {
            let card = document.createElement('div');
            card.className = 'sc-rule-card';

            let cardHeader = document.createElement('div');
            cardHeader.className = 'sc-rule-card-header';
            cardHeader.innerHTML = `
                <span class="sc-rule-title">Rule #${rIdx + 1}</span>
                <button class="sc-delete-btn" title="Delete entire rule">🗑 Delete</button>
            `;
            cardHeader.querySelector('.sc-delete-btn').addEventListener('click', () => {
                customSeedConfig.instructionRules.splice(rIdx, 1);
                renderVisualRulesList();
            });
            card.appendChild(cardHeader);

            // Conditions
            let condHeader = document.createElement('div');
            condHeader.style.fontSize = '0.68rem';
            condHeader.style.color = 'var(--text-muted)';
            condHeader.style.fontWeight = '600';
            condHeader.textContent = 'CONDITIONS (ALL MUST MATCH)';
            card.appendChild(condHeader);

            rule.conditions.forEach((cond, cIdx) => {
                let condRow = document.createElement('div');
                condRow.className = 'sc-condition-row';

                let typeHtml = `
                    <select class="sc-cond-type" title="Condition Type">
                        <option value="VAR" ${cond.type === 'VAR' ? 'selected' : ''}>Local Var</option>
                        <option value="ENV" ${cond.type === 'ENV' ? 'selected' : ''}>Environment</option>
                        <option value="SIGNAL" ${cond.type === 'SIGNAL' ? 'selected' : ''}>Signal</option>
                    </select>
                `;

                let leftOptions = [];
                if (cond.type === 'VAR') {
                    leftOptions = [
                        'sugar', 'sugarRatio', 'water', 'waterRatio', 'turgor', 'stress', 'size', 'sizeRatio', 'age', 'isAttached', 'isFree',
                        'traitPhoto', 'traitBranch', 'traitMotile', 'traitDefense',
                        'traitStorage', 'traitRoot', 'traitSeed', 'traitSensing'
                    ];
                } else if (cond.type === 'ENV') {
                    leftOptions = ['light'];
                } else {
                    leftOptions = ['photo', 'branch', 'motile', 'defense', 'storage', 'root', 'seed', 'sensing', '0', '1', '2', '3', '4', '5', '6', '7'];
                }

                let leftHtml = `
                    <select class="sc-cond-left" title="Left Value Variable">
                        ${leftOptions.map(opt => `<option value="${opt}" ${cond.left === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                    </select>
                `;

                let opHtml = `
                    <select class="sc-cond-op" title="Comparison Operator">
                        <option value="GT" ${cond.op === 'GT' ? 'selected' : ''}>&gt;</option>
                        <option value="LT" ${cond.op === 'LT' ? 'selected' : ''}>&lt;</option>
                        <option value="EQ" ${cond.op === 'EQ' ? 'selected' : ''}>=</option>
                    </select>
                `;

                let rightValue = typeof cond.right === 'number' ? cond.right : 0.5;
                let rightHtml = `
                    <input type="number" class="sc-cond-right" step="0.05" style="width: 60px;" value="${rightValue}" title="Right Constant Value">
                `;

                condRow.innerHTML = `
                    ${typeHtml}
                    ${leftHtml}
                    ${opHtml}
                    ${rightHtml}
                    <button class="sc-delete-btn sc-cond-delete" title="Delete condition">✕</button>
                `;

                condRow.querySelector('.sc-cond-type').addEventListener('change', (e) => {
                    cond.type = e.target.value;
                    if (cond.type === 'VAR') cond.left = 'sugarRatio';
                    else if (cond.type === 'ENV') cond.left = 'light';
                    else cond.left = 'root';
                    renderVisualRulesList();
                });

                condRow.querySelector('.sc-cond-left').addEventListener('change', (e) => {
                    cond.left = e.target.value;
                    syncFinalGenomeJson();
                });
                condRow.querySelector('.sc-cond-op').addEventListener('change', (e) => {
                    cond.op = e.target.value;
                    syncFinalGenomeJson();
                });
                condRow.querySelector('.sc-cond-right').addEventListener('change', (e) => {
                    cond.right = parseFloat(e.target.value) || 0;
                    syncFinalGenomeJson();
                });
                condRow.querySelector('.sc-cond-delete').addEventListener('click', () => {
                    rule.conditions.splice(cIdx, 1);
                    renderVisualRulesList();
                });

                card.appendChild(condRow);
            });

            // Actions
            let actHeader = document.createElement('div');
            actHeader.style.fontSize = '0.68rem';
            actHeader.style.color = 'var(--text-muted)';
            actHeader.style.fontWeight = '600';
            actHeader.style.marginTop = '8px';
            actHeader.textContent = 'ACTIONS (TRIGGERED IF CONDITIONS MET)';
            card.appendChild(actHeader);

            rule.actions.forEach((act, aIdx) => {
                let actRow = document.createElement('div');
                actRow.className = 'sc-action-row';

                let typeHtml = `
                    <select class="sc-act-type" title="Action Type" style="margin-bottom:4px;">
                        <option value="GROW_MERISTEM" ${act.type === 'GROW_MERISTEM' ? 'selected' : ''}>Grow Meristem</option>
                        <option value="DETACH" ${act.type === 'DETACH' ? 'selected' : ''}>Detach</option>
                        <option value="ADJUST_PROPERTY" ${act.type === 'ADJUST_PROPERTY' ? 'selected' : ''}>Adjust Property</option>
                        <option value="DIE" ${act.type === 'DIE' ? 'selected' : ''}>Die</option>
                    </select>
                `;

                let detailsHtml = '';
                if (act.type === 'GROW_MERISTEM') {
                    let biasStr = act.bias ? act.bias.join(', ') : '0,0,0,0,0,0,0,0';
                    detailsHtml = `
                        <div style="display:flex; gap:4px; align-items:center;">
                            <span style="font-size:0.65rem;">Slot:</span>
                            <input type="number" class="sc-act-slot" min="0" max="5" step="1" value="${act.slot !== undefined ? act.slot : ''}" placeholder="auto" style="width:40px;">
                            <span style="font-size:0.65rem; margin-left:4px;">Bias:</span>
                            <input type="text" class="sc-act-bias" value="${biasStr}" title="8 trait numbers" style="flex:1;">
                        </div>
                    `;
                } else if (act.type === 'ADJUST_PROPERTY') {
                    detailsHtml = `
                        <div style="display:flex; gap:4px; align-items:center;">
                            <span style="font-size:0.65rem;">Prop:</span>
                            <select class="sc-act-prop">
                                <option value="sizeCap" ${act.prop === 'sizeCap' ? 'selected' : ''}>sizeCap</option>
                            </select>
                            <span style="font-size:0.65rem; margin-left:4px;">Amt:</span>
                            <input type="number" class="sc-act-amount" step="0.5" value="${act.amount || 0}" style="width:50px;">
                        </div>
                    `;
                }

                actRow.innerHTML = `
                    <div style="display:flex; justify-content:space-between;">
                        ${typeHtml}
                        <button class="sc-delete-btn sc-act-delete" title="Delete action">✕</button>
                    </div>
                    ${detailsHtml}
                `;

                actRow.querySelector('.sc-act-type').addEventListener('change', (e) => {
                    act.type = e.target.value;
                    if (act.type === 'GROW_MERISTEM') {
                        act.bias = [0, 0, 0, 0, 0, 0, 0, 0];
                        delete act.prop;
                        delete act.amount;
                    } else if (act.type === 'ADJUST_PROPERTY') {
                        act.prop = 'sizeCap';
                        act.amount = 1.0;
                        delete act.bias;
                        delete act.slot;
                    } else {
                        delete act.bias;
                        delete act.slot;
                        delete act.prop;
                        delete act.amount;
                    }
                    renderVisualRulesList();
                });

                if (act.type === 'GROW_MERISTEM') {
                    actRow.querySelector('.sc-act-slot').addEventListener('change', (e) => {
                        let v = e.target.value;
                        if (v === "") delete act.slot;
                        else act.slot = parseInt(v);
                        syncFinalGenomeJson();
                    });
                    actRow.querySelector('.sc-act-bias').addEventListener('change', (e) => {
                        let parts = e.target.value.split(',').map(s => parseFloat(s.trim()));
                        if (parts.length === 8 && parts.every(p => !isNaN(p))) {
                            act.bias = parts;
                            syncFinalGenomeJson();
                        }
                    });
                } else if (act.type === 'ADJUST_PROPERTY') {
                    actRow.querySelector('.sc-act-prop').addEventListener('change', (e) => {
                        act.prop = e.target.value;
                        syncFinalGenomeJson();
                    });
                    actRow.querySelector('.sc-act-amount').addEventListener('change', (e) => {
                        act.amount = parseFloat(e.target.value) || 0.0;
                        syncFinalGenomeJson();
                    });
                }

                actRow.querySelector('.sc-act-delete').addEventListener('click', () => {
                    rule.actions.splice(aIdx, 1);
                    renderVisualRulesList();
                });

                card.appendChild(actRow);
            });

            visualList.appendChild(card);
        });

        syncFinalGenomeJson();
    }

    // Synchronize UI from customSeedConfig
    function syncSeedCreatorUI() {
        syncSeedCreatorUIElements();
        updateActiveBanners();
        syncFinalGenomeJson();
        renderUniversalMatrixGrid();
        syncUniversalJson();
    }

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
                if (!customSeedConfig.instructionRules) {
                    customSeedConfig.instructionRules = [];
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
    syncSeedCreatorUI();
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
