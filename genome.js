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
        this.growthRate = 0.0005;         // size growth rate per tick (reduced to slow explosion)
        this.growthSugarCost = 0.5;       // sugar cost per unit of size growth
        this.growthWaterCost = 0.5;       // water cost per unit of size growth

        // Base Rates
        this.baseRespirationRate = 0.002; // Base cost per unit of size per tick

        // Trait metabolic costs (multipliers)
        // 0=Photo, 1=Vascular, 2=Motile, 3=Defense, 4=Storage, 5=Root, 6=Structure, 7=Sensing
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

        // ── Rule Engine (Phase 3) ───────────────────────────────────────────
        this.mutationRate = 0.05;
        this.instructionRules = []; // The raw data
        this.compiledRules = [];    // The fast executable functions

        this.generateDefaultSeedRules();
        this.compileRules();
    }

    generateDefaultSeedRules() {
        this.instructionRules = [
            {
                // IF own.sugar < 0.2 THEN DIE
                conditions: [ { op: "LT", type: "VAR", left: "sugar", right: 0.2 } ],
                actions: [ { type: "DIE" } ]
            },
            {
                // IF env.light > 0.6 AND own.sizeRatio > 0.7 AND own.sugarRatio > 0.6
                // THEN GROW_MERISTEM (Prevents parent from starving itself!)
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

    compileRules() {
        this.compiledRules = [];
        for (let ruleData of this.instructionRules) {
            let condFuncs = ruleData.conditions.map(c => this.compileCondition(c));
            let actFuncs = ruleData.actions.map(a => this.compileAction(a));

            this.compiledRules.push({
                check: (node) => {
                    for (let i = 0; i < condFuncs.length; i++) {
                        if (!condFuncs[i](node)) return false;
                    }
                    return true;
                },
                execute: (node) => {
                    for (let i = 0; i < actFuncs.length; i++) {
                        actFuncs[i](node);
                    }
                }
            });
        }
    }

    compileCondition(cond) {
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

        let getLeft = (node) => {
            if (cond.type === "VAR") return node[cond.left];
            if (cond.type === "ENV") {
                if (cond.left === "light" && typeof getLightAt === 'function') return getLightAt(node.x, node.y);
                // add water later
                return 0;
            }
            if (cond.type === "SIGNAL") return node.receivedSignals[cond.left];
            return 0;
        };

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

        if (cond.op === "GT") return (n) => getLeft(n) > getRight(n);
        if (cond.op === "LT") return (n) => getLeft(n) < getRight(n);
        if (cond.op === "EQ") return (n) => getLeft(n) === getRight(n);
        
        return (n) => false;
    }

    compileAction(act) {
        if (act.type === "DIE") {
            return (n) => { n.alive = false; };
        }
        if (act.type === "GROW_MERISTEM") {
            return (n) => {
                // Determine cost - 20% of max capacity
                let sugarCost = n.getSizeCap() * 0.2; 
                let waterCost = n.getSizeCap() * 0.2;
                
                if (n.sugar >= sugarCost && n.water >= waterCost) {
                    // Do NOT deduct yet! We only deduct if it actually finds an empty slot and spawns successfully.
                    n.wantsToGrow = true;
                    n.growBias = act.bias;
                    n.growSugarCost = sugarCost;
                    n.growWaterCost = waterCost;
                }
            };
        }
        if (act.type === "ADJUST_PROPERTY") {
            return (n) => {
                let cost = 1.0;
                if (n.sugar >= cost) {
                    n.sugar -= cost;
                    n[act.prop + "Mod"] = (n[act.prop + "Mod"] || 0) + act.amount;
                }
            };
        }
        return (n) => {};
    }
}
