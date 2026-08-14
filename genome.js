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
        // === PHYSICAL STRATEGY MATRIX (Trait Weights) ===
        // Each array corresponds to the 8 traits: 
        // [Photo, Vascular, Motile, Defense, Storage, Root, Structure, Sensing]
        this.traitWeights = {
            sizeCap:            [40.0, 15.0, 15.0, 15.0, 35.0, 15.0, 25.0, 10.0],
            waterCapacity:      [ 5.0,  5.0,  5.0,  5.0, 50.0, 20.0,  5.0,  5.0], // Specialized by storage/root
            sugarCapacity:      [ 5.0,  5.0,  5.0,  5.0, 50.0, 20.0,  5.0,  5.0], // Specialized by storage
            connectorLength:    [ 1.0,  3.0,  1.0,  1.0,  1.0,  2.0,  1.5,  1.0], // Multiplier on node sizes
            connectorThickness: [ 2.0, 12.0,  2.0,  4.0,  8.0,  8.0, 10.0,  2.0], // Vascular/Struct have thicker limits
            structuralRigidity: [ 0.2,  0.9,  0.4,  0.8,  0.5,  0.8,  1.0,  0.3], // Physics rigidity
            meristemSlots:      [ 2.0,  8.0,  4.0,  4.0,  4.0,  6.0,  6.0,  4.0], // Vascular has most
            metabolicCost:      [ 1.5,  0.5,  2.0,  1.0,  0.2,  0.8,  0.5,  1.0]  // Ongoing respiration
        };

        this.sizeMaturityThreshold = 0.8; // Nodes must reach 80% of sizeCap to spawn children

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

        // === 8-SIGNAL PARAMETERS (Phase 4) ===
        this.signalEmissionRate = [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]; // Rate at which trait allocation broadcasts signals
        this.signalDecayRate    = [0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015]; // Exponential spatial decay per unit distance
        this.signalRange        = [250, 250, 250, 250, 250, 250, 250, 250]; // Maximum propagation distance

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
    compileRules(rules) {
        if (rules && Array.isArray(rules)) {
            this.instructionRules = JSON.parse(JSON.stringify(rules));
        }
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

        // === SIGNAL CHANNEL RESOLVER ===
        let parseSignalChannel = (key) => {
            if (typeof key === 'number') return key;
            let num = parseInt(key);
            if (!isNaN(num)) return num;
            let map = {
                'photo': 0, 'leaf': 0, 'light': 0, 'light_response': 0,
                'branch': 1, 'stem': 1, 'wood': 1, 'vascular': 1, 'transport': 1, 'transport_capacity': 1,
                'motile': 2, 'mobility': 2, 'flex': 2,
                'defense': 3, 'armor': 3, 'toxin': 3,
                'storage': 4, 'bulb': 4,
                'root': 5, 'ground': 5, 'fluid': 5, 'fluid_absorption': 5,
                'seed': 6, 'fruit': 6, 'reproduction': 6, 'structure': 6, 'rigidity': 6, 'structural_investment': 6,
                'sensing': 7, 'sensor': 7, 'signal_sensitivity': 7, 'hormones': 7
            };
            let lower = (key || '').toString().toLowerCase();
            return map[lower] !== undefined ? map[lower] : 0;
        };

        // === VALUE RESOLVER (LEFT SIDE) ===
        // Evaluates where the node needs to look to grab the left variable
        let getLeft = (node) => {
            if (cond.type === "VAR") return node[cond.left];
            if (cond.type === "ENV") {
                if (cond.left === "light" && typeof getLightAt === 'function') return getLightAt(node.x, node.y);
                // Future expansion: env.water, env.nutrients
                return 0;
            }
            if (cond.type === "SIGNAL") {
                let ch = parseSignalChannel(cond.left);
                return (node.receivedSignals && node.receivedSignals[ch] !== undefined) ? node.receivedSignals[ch] : 0;
            }
            return 0;
        };

        // === VALUE RESOLVER (RIGHT SIDE) ===
        // Evaluates the right side, which could be a raw number or another variable/signal
        let getRight = (node) => {
            if (typeof cond.right === 'number') return cond.right;
            if (typeof cond.right === 'object') {
                if (cond.right.type === "VAR") return node[cond.right.left];
                if (cond.right.type === "SIGNAL") {
                    let ch = parseSignalChannel(cond.right.left);
                    return (node.receivedSignals && node.receivedSignals[ch] !== undefined) ? node.receivedSignals[ch] : 0;
                }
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

        // === DETACH: SEVER FROM PARENT & FLING OUTWARD ===
        if (act.type === "DETACH") {
            return (n) => {
                if (typeof detachNode === 'function') {
                    detachNode(n, true);
                } else if (n.parentNode) {
                    let p = n.parentNode;
                    let idx = p.childNodes.indexOf(n);
                    if (idx >= 0) p.childNodes.splice(idx, 1);
                    n.parentNode = null;
                    n.isDetached = false;
                    if (n.connector) n.connector.thickness = 0;
                }
            };
        }

        // === GROW: SPAWN MERISTEM ===
        if (act.type === "GROW_MERISTEM") {
            return (n) => {
                // Signal intention to grow. The actual cost deduction and spawning 
                // happens gradually over multiple ticks in simulation.js (Step 8).
                n.wantsToGrow = true;
                n.growBias = act.bias;
                n.growTargetSlot = (act.slot !== undefined) ? act.slot : null;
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
