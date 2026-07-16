// genome.js
// ─────────────────────────────────────────────────────────────────────────────
// The Genome class holds species-level physical and resource parameters, and is
// the host of the Rule Compiler. Genomes contain standard parameters such as
// growth rates, connector capacities, metabolic multipliers, and raw JSON rules.
// During initialization, these JSON rules are compiled into native JavaScript 
// functions for execution speed.
// ─────────────────────────────────────────────────────────────────────────────

class Genome {
    constructor() {
        // === PHYSICAL CONSTANTS ===
        this.sizeCap = 24.0; // Max diameter 48 (covers 4 grid tiles)
        this.sizeMaturityThreshold = 0.8; // Nodes must reach 80% of sizeCap to spawn children

        // === BASE RESOURCE CAPACITIES ===
        // Multiplied by node size to determine total node capacity
        this.baseWaterCapacity = 20.0;
        this.baseSugarCapacity = 20.0;

        // === CONNECTOR CAPACITIES ===
        this.thicknessCap = 8.0; // Max connector thickness (determines max flow)
        this.lengthCap = 30.0;    // Max physical length of a single connector spring

        // === FLOW PARAMETERS (Phase 2) ===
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

        // === DEATH & DECOMPOSITION (Phase 2) ===
        this.deathStressThreshold = 1.0;  // die if stress exceeds this (turgor/starvation ratios)
        this.maxAge = 50000;              // die of old age (measured in ticks)
        this.decompositionRate = 0.005;   // fraction of resources released per tick when decomposing

        // === GROWTH PARAMETERS ===
        this.growthRate = 0.0005;         // size growth rate per tick (reduced to slow explosion)
        this.growthSugarCost = 0.5;       // sugar cost per unit of size growth
        this.growthWaterCost = 0.5;       // water cost per unit of size growth

        // === METABOLIC BASES ===
        this.baseRespirationRate = 0.002; // Base respiration cost per unit of size per tick

        // Trait metabolic multipliers (weighting cost for each channel)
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

        // === RULE ENGINE CONFIGURATION ===
        this.mutationRate = 0.05;   // Probability that a child's rule will mutate at birth
        this.instructionRules = []; // Array storing raw JSON data representation of rules
        this.compiledRules = [];    // Array storing compiled arrow functions containing JS logic

        // === SLOT FIRING ORDER ===
        // The checking priority list of slot indices for spawning new meristems.
        // Index 0 is 12 o'clock, 1 is 2 o'clock, 5 is 10 o'clock, 2 is 4 o'clock, 4 is 8 o'clock.
        // Slot 3 (6 o'clock) is the parent connector slot, which is reserved.
        // This array is evolvable/mutable in future phases.
        this.slotFiringOrder = [0, 1, 5, 2, 4];

        // Initialize default rules and compile them to functions
        this.generateDefaultSeedRules();
        this.compileRules();
    }

    /**
     * Spawns default rules. These can be mutated during reproduction.
     * Rule structures are JSON objects containing list of conditions and actions.
     */
    generateDefaultSeedRules() {
        this.instructionRules = [
            {
                // RULE 1: Self-Preservation via Termination
                // IF own.sugar < 0.2 THEN DIE
                conditions: [{ op: "LT", type: "VAR", left: "sugar", right: 0.2 }],
                actions: [{ type: "DIE" }]
            },
            {
                // RULE 2: Resource-Safe Meristem Budding
                // IF env.light > 0.6 AND own.sizeRatio > 0.7 AND own.sugarRatio > 0.6
                // THEN GROW_MERISTEM
                conditions: [
                    { op: "GT", type: "ENV", left: "light", right: 0.6 },
                    { op: "GT", type: "VAR", left: "sizeRatio", right: 0.7 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.6 }
                ],
                actions: [
                    { type: "GROW_MERISTEM", bias: [0.8, 0.05, 0, 0, 0, 0.05, 0, 0.1] }
                ]
            }
        ];
    }

    /**
     * Iterates over raw instruction rules and converts them into optimized,
     * executable JavaScript arrow functions. 
     * Executing native functions in a loop is order-of-magnitude faster than
     * parsing or interpreting JSON strings during every tick.
     */
    compileRules() {
        this.compiledRules = [];
        for (let ruleData of this.instructionRules) {
            // Compile every condition in the rule into an array of functions
            let condFuncs = ruleData.conditions.map(c => this.compileCondition(c));
            // Compile every action in the rule into an array of functions
            let actFuncs = ruleData.actions.map(a => this.compileAction(a));

            // Push a single compiled rule object containing a check and execute routine
            this.compiledRules.push({
                // Returns true only if all condition functions evaluate to true
                check: (node) => {
                    for (let i = 0; i < condFuncs.length; i++) {
                        if (!condFuncs[i](node)) return false;
                    }
                    return true;
                },
                // Executes all actions sequentially on the node
                execute: (node) => {
                    for (let i = 0; i < actFuncs.length; i++) {
                        actFuncs[i](node);
                    }
                }
            });
        }
    }

    /**
     * Recursively compiles a single condition JSON object.
     * Supports nested AND/OR operations, comparing local variables,
     * environmental values, and neighbor signals.
     * @param {Object} cond - The condition blueprint object.
     * @returns {Function} A function accepting a node and returning a boolean.
     */
    compileCondition(cond) {
        // === NESTED LOGICAL OPERATORS ===
        if (cond.type === "AND") {
            let funcs = cond.conditions.map(c => this.compileCondition(c));
            return (n) => {
                for (let i = 0; i < funcs.length; i++) {
                    if (!funcs[i](n)) return false;
                }
                return true;
            };
        }
        if (cond.type === "OR") {
            let funcs = cond.conditions.map(c => this.compileCondition(c));
            return (n) => {
                for (let i = 0; i < funcs.length; i++) {
                    if (funcs[i](n)) return true;
                }
                return false;
            };
        }

        // === VALUE RESOLVER (LEFT SIDE) ===
        // Evaluates where the node needs to look to grab the left variable
        let getLeft = (node) => {
            if (cond.type === "VAR") return node[cond.left];
            if (cond.type === "ENV") {
                if (cond.left === "light" && typeof getLightAt === 'function') return getLightAt(node.x, node.y);
                // Future expansion: env.water, env.nutrients
                return 0;
            }
            if (cond.type === "SIGNAL") return node.receivedSignals[cond.left];
            return 0;
        };

        // === VALUE RESOLVER (RIGHT SIDE) ===
        // Evaluates the right side, which could be a raw number or another variable/signal
        let getRight = (node) => {
            if (typeof cond.right === 'number') return cond.right;
            if (typeof cond.right === 'object') {
                if (cond.right.type === "VAR") return node[cond.right.left];
                if (cond.right.type === "SIGNAL") return node.receivedSignals[cond.right.left];
                if (cond.right.type === "ENV") {
                    if (cond.right.left === "light" && typeof getLightAt === 'function') return getLightAt(node.x, node.y);
                    return 0;
                }
            }
            return 0;
        };

        // === LOGICAL OPERATORS ===
        if (cond.op === "GT") return (n) => getLeft(n) > getRight(n);
        if (cond.op === "LT") return (n) => getLeft(n) < getRight(n);
        if (cond.op === "EQ") return (n) => getLeft(n) === getRight(n);

        return (n) => false; // Fallback for invalid operators
    }

    /**
     * Compiles an action JSON object into a mutation function.
     * Actions can kill nodes, mutate physical bounds, or spawn child nodes.
     * @param {Object} act - The action blueprint object.
     * @returns {Function} A function accepting a node and executing changes.
     */
    compileAction(act) {
        // === TERM: DIE ===
        if (act.type === "DIE") {
            return (n) => { n.alive = false; };
        }

        // === GROW: SPAWN MERISTEM ===
        if (act.type === "GROW_MERISTEM") {
            return (n) => {
                // Determine resource costs: 20% of max size cap for sugar/water
                let sugarCost = n.getSizeCap() * 0.2;
                let waterCost = n.getSizeCap() * 0.2;

                if (n.sugar >= sugarCost && n.water >= waterCost) {
                    // Do NOT deduct yet! We only deduct if a free slot is actually
                    // found in Step 8 (simulation.js) and the child is successfully born.
                    n.wantsToGrow = true;
                    n.growBias = act.bias;
                    n.growSugarCost = sugarCost;
                    n.growWaterCost = waterCost;
                    n.growTargetSlot = (act.slot !== undefined) ? act.slot : null;
                }
            };
        }

        // === UPGRADE: ADJUST PHYSICAL PROPERTY ===
        // Spends 1.0 sugar to increase/decrease structural limits (e.g. sizeCapMod)
        if (act.type === "ADJUST_PROPERTY") {
            return (n) => {
                let cost = 1.0;
                if (n.sugar >= cost) {
                    n.sugar -= cost;
                    n[act.prop + "Mod"] = (n[act.prop + "Mod"] || 0) + act.amount;
                }
            };
        }
        return (n) => { }; // Fallback for invalid action type
    }
}
