// genome.js
// ─────────────────────────────────────────────────────────────────────────────
// The Genome class holds species-level physical and resource parameters, and is
// the host of the Rule Compiler. Genomes contain standard parameters such as
// growth rates, connector capacities, metabolic multipliers, and raw JSON rules.
// During initialization, these JSON rules are compiled into native JavaScript 
// functions for execution speed.
// ─────────────────────────────────────────────────────────────────────────────

class Genome {
    constructor(speciesId = "seed1", speciesConstants = {}, instructionRules = null) {
        this.speciesId = speciesId || "seed1";

        // === BIOPHYSICAL CONSTANTS & PHYSIOLOGY ===
        this.sizeMaturityThreshold = 0.35;
        this.hydraulicConductivity = 1.0;
        this.sugarConductivity = 0.6;
        this.transpirationRate = 0.003;
        this.canalizationRate = 0.03;
        this.connectorDecayRate = 0.0008;
        this.deathStressThreshold = 1.0;
        this.maxAge = 25000; // Balanced lifespan range (mutable in genome)
        this.decompositionRate = 0.005;
        this.growthRate = 0.0005;
        this.growthSugarCost = 0.5;
        this.growthWaterCost = 0.5;
        this.baseRespirationRate = 0.002;
        this.signalEmissionRate = [1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1.2, 1.0];
        this.signalDecayRate = [0.015, 0.015, 0.015, 0.015, 0.010, 0.012, 0.012, 0.015];
        this.signalRange = [250, 250, 250, 250, 300, 280, 300, 250];
        this.slotFiringOrder = [0, 2, 1, 5, 4];
        this.startingChildAllocation = [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];

        this.speciesConstants = {};
        if (speciesConstants && typeof speciesConstants === 'object') {
            Object.assign(this, speciesConstants);
            this.speciesConstants = JSON.parse(JSON.stringify(speciesConstants));
        }

        // === SIGNAL CHANNEL LOOKUP MAP ===
        this.signalMap = {
            'photo': 0, 'leaf': 0, 'light': 0, 'light_response': 0,
            'branch': 1, 'stem': 1, 'wood': 1, 'vascular': 1, 'transport': 1,
            'motile': 2, 'mobility': 2,
            'defense': 3, 'armor': 3,
            'storage': 4, 'bulb': 4,
            'root': 5, 'ground': 5, 'fluid': 5, 'fluid_absorption': 5,
            'seed': 6, 'fruit': 6, 'reproduction': 6, 'structure': 6,
            'sensing': 7, 'sensor': 7, 'hormones': 7
        };

        this.instructionRules = [];
        this.compiledRules = [];

        if (instructionRules && Array.isArray(instructionRules) && instructionRules.length > 0) {
            this.compileRules(instructionRules);
        } else {
            this.generateDefaultSeedRules();
            this.compileRules();
        }
    }

    /**
     * Creates an exact deep clone of this Genome instance.
     */
    clone() {
        return new Genome(this.speciesId, this.speciesConstants, this.instructionRules);
    }

    /**
     * Resolves a signal channel name or integer to a 0..7 index.
     */
    parseSignalChannel(key) {
        if (typeof key === 'number') return key;
        let num = parseInt(key);
        if (!isNaN(num)) return num;
        let lower = (key || '').toString().toLowerCase();
        return (this.signalMap && this.signalMap[lower] !== undefined) ? this.signalMap[lower] : 0;
    }

    /**
     * Strictly validates and sanitizes a raw rule object against the AST schema.
     * Guarantees that any malformed or mutated rule is repaired into a valid executable structure.
     * @param {Object} rule 
     * @returns {Object} A clean, validated rule object.
     */
    validateRule(rule) {
        if (!rule || typeof rule !== 'object') return null;
        let validRule = { conditions: [], actions: [] };

        // Validate conditions
        if (Array.isArray(rule.conditions)) {
            for (let cond of rule.conditions) {
                if (!cond || typeof cond !== 'object') continue;
                let op = (cond.op === 'LT' || cond.op === 'EQ') ? cond.op : 'GT';
                let type = (cond.type === 'SIGNAL' || cond.type === 'ENV') ? cond.type : 'VAR';
                let left = cond.left || 'sugarRatio';
                let right = typeof cond.right === 'number' ? cond.right : (typeof cond.right === 'object' ? cond.right : 0.5);
                validRule.conditions.push({ op, type, left, right });
            }
        }
        if (validRule.conditions.length === 0) {
            validRule.conditions.push({ op: 'GT', type: 'VAR', left: 'sugarRatio', right: 0.5 });
        }

        // Validate actions
        if (Array.isArray(rule.actions)) {
            for (let act of rule.actions) {
                if (!act || typeof act !== 'object') continue;
                if (act.type === 'GROW_MERISTEM') {
                    let slot = (typeof act.slot === 'number') ? ((act.slot % 6 + 6) % 6) : 0;
                    let bias = (Array.isArray(act.bias) && act.bias.length === 8)
                        ? [...act.bias]
                        : [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
                    let sum = bias.reduce((a, b) => a + (isNaN(b) ? 0 : Math.max(0, b)), 0);
                    if (sum > 0.0001) bias = bias.map(v => Number((Math.max(0, isNaN(v) ? 0 : v) / sum).toFixed(4)));
                    else bias = [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
                    validRule.actions.push({ type: 'GROW_MERISTEM', slot, bias });
                } else if (act.type === 'DETACH') {
                    validRule.actions.push({ type: 'DETACH' });
                } else if (act.type === 'DIE') {
                    validRule.actions.push({ type: 'DIE' });
                } else if (act.type === 'ADJUST_PROPERTY') {
                    validRule.actions.push({
                        type: 'ADJUST_PROPERTY',
                        prop: act.prop || 'sizeCap',
                        amount: typeof act.amount === 'number' ? act.amount : 0.1
                    });
                }
            }
        }
        if (validRule.actions.length === 0) {
            validRule.actions.push({
                type: 'GROW_MERISTEM',
                slot: 0,
                bias: [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125]
            });
        }
        return validRule;
    }

    /**
     * Spawns default rules.
     */
    generateDefaultSeedRules() {
        this.instructionRules = [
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
            }
        ];
    }

    /**
     * Iterates over raw instruction rules, validates them, and converts them into
     * optimized, fail-safe JavaScript arrow functions.
     */
    compileRules(rules) {
        let rawList = (rules && Array.isArray(rules)) ? rules : this.instructionRules;
        this.instructionRules = [];
        this.compiledRules = [];

        for (let ruleData of rawList) {
            let sanitized = this.validateRule(ruleData);
            if (!sanitized) continue;
            this.instructionRules.push(sanitized);

            let condFuncs = sanitized.conditions.map(c => this.compileCondition(c));
            let actFuncs = sanitized.actions.map(a => this.compileAction(a));

            this.compiledRules.push({
                check: (node) => {
                    try {
                        for (let i = 0; i < condFuncs.length; i++) {
                            if (!condFuncs[i](node)) return false;
                        }
                        return true;
                    } catch (e) {
                        return false;
                    }
                },
                execute: (node) => {
                    try {
                        let anySuccess = false;
                        for (let i = 0; i < actFuncs.length; i++) {
                            let res = actFuncs[i](node);
                            if (res) anySuccess = true;
                        }
                        return anySuccess;
                    } catch (e) {
                        // Fail-safe wrapper prevents crashes
                        return false;
                    }
                }
            });
        }
    }

    /**
     * Formats human-readable summary of actions in a rule.
     */
    describeActions(actions, node = null) {
        if (!actions || !Array.isArray(actions) || actions.length === 0) return "No Action";
        let traitNames = ['Photo', 'Branch', 'Motile', 'Defense', 'Storage', 'Root', 'Seed', 'Sensing'];
        return actions.map(act => {
            if (act.type === 'GROW_MERISTEM') {
                let slotText = act.slot !== undefined ? `Slot #${act.slot}` : 'Best Slot';
                let fallbackNotice = '';
                if (node && act.slot !== undefined) {
                    let totalSlots = (typeof node.getMeristemSlots === 'function') ? node.getMeristemSlots() : 6;
                    let targetIsInvalid = act.slot >= totalSlots || act.slot === node.parentSlotIndex || (node.occupiedSlots && node.occupiedSlots[act.slot]) || (node.firedSlots && node.firedSlots[act.slot]);
                    if (targetIsInvalid) {
                        let order = (node.genome && Array.isArray(node.genome.slotFiringOrder)) ? node.genome.slotFiringOrder : [0, 1, 5, 2, 4, 3];
                        let slotsToCheck = [];
                        for (let s of order) { if (s >= 0 && s < totalSlots && !slotsToCheck.includes(s)) slotsToCheck.push(s); }
                        for (let s = 0; s < totalSlots; s++) { if (!slotsToCheck.includes(s)) slotsToCheck.push(s); }
                        let fallbackSlot = slotsToCheck.find(s => s !== node.parentSlotIndex && (!node.occupiedSlots || !node.occupiedSlots[s]) && (!node.firedSlots || !node.firedSlots[s]));
                        if (fallbackSlot !== undefined) {
                            fallbackNotice = ` (➔ Fallback to Slot #${fallbackSlot})`;
                        } else {
                            fallbackNotice = ' (🔒 All Slots Spent)';
                        }
                    }
                }
                let domTrait = '';
                if (Array.isArray(act.bias)) {
                    let maxIdx = 0, maxV = -1;
                    act.bias.forEach((v, i) => { if (v > maxV) { maxV = v; maxIdx = i; } });
                    if (maxV > 0.3) domTrait = ` (${traitNames[maxIdx]} Bias)`;
                }
                return `🌱 Grow Bud at ${slotText}${domTrait}${fallbackNotice}`;
            }
            if (act.type === 'DETACH') return `⚡ Detach from Parent (Dispersal)`;
            if (act.type === 'DIE') return `💀 Trigger Cellular Death (Apoptosis)`;
            if (act.type === 'ADJUST_PROPERTY') return `🔧 Adjust ${act.prop} by ${act.amount > 0 ? '+' : ''}${act.amount}`;
            return act.type;
        }).join(', ');
    }

    /**
     * Evaluates a rule against a node and returns a detailed audit trace object
     * with human-readable condition breakdowns, live values, and pass/fail states.
     * @param {number} ruleIndex
     * @param {Node} node
     * @returns {Object} { ruleIndex, passed, conditions: [...], actionDescription }
     */
    evaluateRuleWithTrace(ruleIndex, node) {
        if (!this.instructionRules || !this.instructionRules[ruleIndex] || !node) return null;
        let rule = this.instructionRules[ruleIndex];
        let condTraces = [];
        let allPassed = true;

        for (let cond of (rule.conditions || [])) {
            let leftLabel = cond.left || 'unknown';
            let leftVal = 0;
            if (cond.type === 'VAR') {
                let v = node[cond.left];
                leftVal = typeof v === 'number' ? v : (v !== undefined ? Number(v) || 0 : 0);
            } else if (cond.type === 'ENV') {
                if (cond.left === 'light' && typeof getLightAt === 'function') {
                    leftVal = getLightAt(node.x, node.y);
                } else if ((cond.left === 'water' || cond.left === 'moisture') && typeof getWaterAt === 'function') {
                    leftVal = getWaterAt(node.x, node.y);
                } else if (cond.left === 'nutrients' && typeof getNutrientsAt === 'function') {
                    leftVal = getNutrientsAt(node.x, node.y);
                }
            } else if (cond.type === 'SIGNAL') {
                let ch = this.parseSignalChannel(cond.left);
                leftVal = (node.receivedSignals && typeof node.receivedSignals[ch] === 'number') ? node.receivedSignals[ch] : 0;
                leftLabel = `signal[${cond.left}]`;
            }

            let rightVal = 0;
            let rightLabel = typeof cond.right === 'number' ? cond.right.toString() : '';
            if (typeof cond.right === 'number') {
                rightVal = cond.right;
            } else if (cond.right && typeof cond.right === 'object') {
                if (cond.right.type === 'VAR') {
                    rightVal = node[cond.right.left] || 0;
                    rightLabel = cond.right.left;
                } else if (cond.right.type === 'SIGNAL') {
                    let ch = this.parseSignalChannel(cond.right.left);
                    rightVal = (node.receivedSignals && typeof node.receivedSignals[ch] === 'number') ? node.receivedSignals[ch] : 0;
                    rightLabel = `signal[${cond.right.left}]`;
                } else if (cond.right.type === 'ENV') {
                    if (cond.right.left === 'light' && typeof getLightAt === 'function') {
                        rightVal = getLightAt(node.x, node.y);
                    } else if ((cond.right.left === 'water' || cond.right.left === 'moisture') && typeof getWaterAt === 'function') {
                        rightVal = getWaterAt(node.x, node.y);
                    } else if (cond.right.left === 'nutrients' && typeof getNutrientsAt === 'function') {
                        rightVal = getNutrientsAt(node.x, node.y);
                    }
                    rightLabel = cond.right.left || 'env';
                }
            }

            let opSymbol = '>';
            let condPassed = false;
            if (cond.op === 'GT') {
                opSymbol = '>';
                condPassed = leftVal > rightVal;
            } else if (cond.op === 'LT') {
                opSymbol = '<';
                condPassed = leftVal < rightVal;
            } else if (cond.op === 'EQ') {
                opSymbol = '==';
                condPassed = leftVal === rightVal;
            }

            if (!condPassed) allPassed = false;

            condTraces.push({
                type: cond.type,
                leftKey: cond.left,
                leftLabel: leftLabel,
                leftVal: leftVal,
                op: cond.op,
                opSymbol: opSymbol,
                rightVal: rightVal,
                rightLabel: rightLabel,
                passed: condPassed,
                text: `${leftLabel} (${typeof leftVal === 'number' ? leftVal.toFixed(2) : leftVal}) ${opSymbol} ${typeof rightVal === 'number' ? rightVal.toFixed(2) : rightVal}`
            });
        }

        let actionDesc = this.describeActions(rule.actions, node);

        return {
            ruleIndex: ruleIndex,
            passed: allPassed,
            conditions: condTraces,
            actions: rule.actions,
            actionDescription: actionDesc
        };
    }

    /**
     * Recursively compiles a single condition JSON object.
     * Wrapped with defensive fail-safes.
     */
    compileCondition(cond) {
        if (!cond || typeof cond !== 'object') return () => false;

        // === NESTED LOGICAL OPERATORS ===
        if (cond.type === "AND" && Array.isArray(cond.conditions)) {
            let funcs = cond.conditions.map(c => this.compileCondition(c));
            return (n) => {
                for (let i = 0; i < funcs.length; i++) {
                    if (!funcs[i](n)) return false;
                }
                return true;
            };
        }
        if (cond.type === "OR" && Array.isArray(cond.conditions)) {
            let funcs = cond.conditions.map(c => this.compileCondition(c));
            return (n) => {
                for (let i = 0; i < funcs.length; i++) {
                    if (funcs[i](n)) return true;
                }
                return false;
            };
        }

        // === VALUE RESOLVER (LEFT SIDE) ===
        let getLeft = (node) => {
            if (!node) return 0;
            if (cond.type === "VAR") {
                let v = node[cond.left];
                return typeof v === 'number' ? v : (v !== undefined ? Number(v) || 0 : 0);
            }
            if (cond.type === "ENV") {
                if (cond.left === "light" && typeof getLightAt === 'function') return getLightAt(node.x, node.y);
                if ((cond.left === "water" || cond.left === "moisture") && typeof getWaterAt === 'function') return getWaterAt(node.x, node.y);
                if (cond.left === "nutrients" && typeof getNutrientsAt === 'function') return getNutrientsAt(node.x, node.y);
                return 0;
            }
            if (cond.type === "SIGNAL") {
                let ch = this.parseSignalChannel(cond.left);
                return (node.receivedSignals && typeof node.receivedSignals[ch] === 'number') ? node.receivedSignals[ch] : 0;
            }
            return 0;
        };

        // === VALUE RESOLVER (RIGHT SIDE) ===
        let getRight = (node) => {
            if (typeof cond.right === 'number') return cond.right;
            if (cond.right && typeof cond.right === 'object') {
                if (cond.right.type === "VAR" && node) return node[cond.right.left] || 0;
                if (cond.right.type === "SIGNAL" && node) {
                    let ch = this.parseSignalChannel(cond.right.left);
                    return (node.receivedSignals && typeof node.receivedSignals[ch] === 'number') ? node.receivedSignals[ch] : 0;
                }
                if (cond.right.type === "ENV" && node) {
                    if (cond.right.left === "light" && typeof getLightAt === 'function') return getLightAt(node.x, node.y);
                    if ((cond.right.left === "water" || cond.right.left === "moisture") && typeof getWaterAt === 'function') return getWaterAt(node.x, node.y);
                    if (cond.right.left === "nutrients" && typeof getNutrientsAt === 'function') return getNutrientsAt(node.x, node.y);
                    return 0;
                }
            }
            return 0;
        };

        // === LOGICAL OPERATORS ===
        if (cond.op === "GT") return (n) => getLeft(n) > getRight(n);
        if (cond.op === "LT") return (n) => getLeft(n) < getRight(n);
        if (cond.op === "EQ") return (n) => getLeft(n) === getRight(n);

        return (n) => false;
    }

    /**
     * Compiles an action JSON object into a safe execution closure.
     */
    compileAction(act) {
        if (!act || typeof act !== 'object') return () => false;

        // === DIE ===
        if (act.type === "DIE") {
            return (n) => {
                if (!n || !n.alive) return false;
                n.alive = false;
                return true;
            };
        }

        // === DETACH ===
        if (act.type === "DETACH") {
            return (n) => {
                if (!n || n.isDetached || !n.parentNode) return false;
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
                return true;
            };
        }

        // === GROW MERISTEM ===
        if (act.type === "GROW_MERISTEM") {
            return (n) => {
                if (!n) return false;
                let targetSlot = (act.slot !== undefined) ? act.slot : null;

                let totalSlots = (typeof n.getMeristemSlots === 'function') ? n.getMeristemSlots() : 6;
                let order = (n.genome && Array.isArray(n.genome.slotFiringOrder)) ? n.genome.slotFiringOrder : [0, 1, 5, 2, 4, 3];

                // Build candidate slot list covering ALL valid radial slots 0..totalSlots-1
                let slotsToCheck = [];
                if (targetSlot !== null && targetSlot !== undefined && targetSlot >= 0 && targetSlot < totalSlots) {
                    slotsToCheck.push(targetSlot);
                }
                for (let s of order) {
                    if (s >= 0 && s < totalSlots && !slotsToCheck.includes(s)) {
                        slotsToCheck.push(s);
                    }
                }
                for (let s = 0; s < totalSlots; s++) {
                    if (!slotsToCheck.includes(s)) {
                        slotsToCheck.push(s);
                    }
                }

                let chosenSlot = null;
                for (let s of slotsToCheck) {
                    if (s >= 0 && s < totalSlots && s !== n.parentSlotIndex && (!n.occupiedSlots || !n.occupiedSlots[s]) && (!n.firedSlots || !n.firedSlots[s])) {
                        chosenSlot = s;
                        break;
                    }
                }

                // If all candidate slots on this node are spent or occupied, abort without claiming growth
                if (chosenSlot === null) return false;

                n.wantsToGrow = true;
                n.growBias = act.bias;
                n.growTargetSlot = chosenSlot;
                return true;
            };
        }

        // === ADJUST PROPERTY ===
        if (act.type === "ADJUST_PROPERTY") {
            return (n) => {
                if (!n) return false;
                let cost = 1.0;
                if (n.sugar >= cost) {
                    n.sugar -= cost;
                    n[act.prop + "Mod"] = (n[act.prop + "Mod"] || 0) + (act.amount || 0);
                    return true;
                }
                return false;
            };
        }

        return (n) => false;
    }
}
