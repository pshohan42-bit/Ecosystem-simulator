// mutation.js
// ─────────────────────────────────────────────────────────────────────────────
// Genetic Mutation & Evolutionary Adaptation Engine
// Simulates molecular drift, gene duplication, parameter divergence, and rule synthesis
// when organisms reproduce offspring seeds.
// ─────────────────────────────────────────────────────────────────────────────

const MutationEngine = {
    // Global mutation probabilities (customizable in UI)
    config: {
        enabled: true,
        mutationRate: 0.25,          // 25% chance per offspring seed to undergo genetic mutation
        traitDriftRate: 0.04,        // Standard deviation of trait vector Gaussian drift
        paramDriftRate: 0.08,        // Relative variation of physiological parameters (+/- 8%)
        
        // Rule mutation sub-probabilities (when rule mutation occurs)
        ruleMutationChance: 0.45,    // Chance to mutate developmental rules
        probChangeThreshold: 0.40,   // Shift numerical threshold (+/- 10-25%)
        probChangeAction: 0.25,      // Shift target slot or action trait bias
        probAddCondition: 0.15,      // Add a new condition to a rule (specialization)
        probRemoveCondition: 0.10,   // Remove a condition from a rule (generalization)
        probAddRule: 0.08,           // Gene duplication with divergence / novel rule synthesis
        probDeleteRule: 0.03         // Prune an obsolete rule (if > 4 rules)
    },

    // Vocabulary of valid biological properties, signals, and operations for generating/mutating rules
    ruleVocab: {
        varNames: [
            'sugarRatio', 'waterRatio', 'sizeRatio', 'stress', 'turgor', 'isAttached',
            'traitPhoto', 'traitBranch', 'traitStorage', 'traitRoot', 'traitSeed'
        ],
        operators: ['GT', 'LT', 'EQ'],
        signalChannels: ['photo', 'branch', 'storage', 'root', 'seed'],
        envProperties: ['light', 'water'],
        actionTypes: ['GROW_MERISTEM', 'ADJUST_PROPERTY', 'DETACH', 'DIE']
    },

    /**
     * Mutates an 8-trait allocation array.
     * Perturbs values with Gaussian noise, enforces non-negativity, and re-normalizes sum to 1.0.
     * @param {Array<number>} traits 
     * @param {number} driftSigma 
     * @returns {Array<number>}
     */
    mutateTraits(traits, driftSigma = null) {
        let base = (Array.isArray(traits) && traits.length === 8) 
            ? traits 
            : [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
        let sigma = driftSigma !== null ? driftSigma : this.config.traitDriftRate;

        let mutated = base.map(t => {
            let u1 = Math.random() || 0.0001;
            let u2 = Math.random() || 0.0001;
            let z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
            let val = (typeof t === 'number' && !isNaN(t)) ? t : 0.125;
            return Math.max(0.0, val + z0 * sigma);
        });

        // Strict conservation of trait budget (Zero-Sum Invariant: sum = 1.00)
        let sum = mutated.reduce((a, b) => a + b, 0);
        if (sum > 0.0001) {
            return mutated.map(v => Number((v / sum).toFixed(4)));
        }
        return [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
    },

    /**
     * Mutates physiological genome parameters with percentage drift.
     * @param {Object} params 
     * @param {number} driftRate 
     * @returns {Object}
     */
    mutateGenomeParams(params, driftRate = null) {
        let drift = driftRate !== null ? driftRate : this.config.paramDriftRate;
        let copy = JSON.parse(JSON.stringify(params || {}));

        let perturb = (val, minVal, maxVal, fallback) => {
            let base = (typeof val === 'number' && !isNaN(val)) ? val : fallback;
            let delta = (Math.random() - 0.5) * 2.0 * drift * (base || 1.0);
            return Math.max(minVal, Math.min(maxVal, Number((base + delta).toFixed(4))));
        };

        copy.sizeMaturityThreshold = perturb(copy.sizeMaturityThreshold, 0.20, 0.90, 0.75);
        copy.hydraulicConductivity = perturb(copy.hydraulicConductivity, 0.2, 2.5, 1.0);
        copy.sugarConductivity = perturb(copy.sugarConductivity, 0.2, 2.5, 0.6);
        copy.transpirationRate = perturb(copy.transpirationRate, 0.0008, 0.02, 0.003);
        copy.canalizationRate = perturb(copy.canalizationRate, 0.008, 0.10, 0.03);
        copy.connectorDecayRate = perturb(copy.connectorDecayRate, 0.0002, 0.005, 0.0008);
        copy.maxAge = Math.round(perturb(copy.maxAge, 10000, 60000, 25000));

        if (Array.isArray(copy.signalEmissionRate)) {
            copy.signalEmissionRate = copy.signalEmissionRate.map(v => perturb(v, 0.4, 2.5, 1.0));
        }
        if (Array.isArray(copy.signalDecayRate)) {
            copy.signalDecayRate = copy.signalDecayRate.map(v => perturb(v, 0.005, 0.04, 0.015));
        }

        // Slot firing order mutation (swap two slots with 15% probability)
        if (Array.isArray(copy.slotFiringOrder) && copy.slotFiringOrder.length > 1 && Math.random() < 0.15) {
            let idxA = Math.floor(Math.random() * copy.slotFiringOrder.length);
            let idxB = Math.floor(Math.random() * copy.slotFiringOrder.length);
            let temp = copy.slotFiringOrder[idxA];
            copy.slotFiringOrder[idxA] = copy.slotFiringOrder[idxB];
            copy.slotFiringOrder[idxB] = temp;
        }

        return copy;
    },

    /**
     * Generates a single new valid random condition.
     * @returns {Object}
     */
    generateRandomCondition() {
        let r = Math.random();
        if (r < 0.55) {
            let varList = ['sugarRatio', 'waterRatio', 'sizeRatio', 'stress', 'isAttached'];
            let v = varList[Math.floor(Math.random() * varList.length)];
            let op = v === 'isAttached' ? 'EQ' : (Math.random() > 0.5 ? 'GT' : 'LT');
            let right = v === 'isAttached' ? (Math.random() > 0.5 ? 1 : 0) : Number((0.2 + Math.random() * 0.5).toFixed(2));
            return { op: op, type: "VAR", left: v, right: right };
        } else if (r < 0.85) {
            let sig = this.ruleVocab.signalChannels[Math.floor(Math.random() * this.ruleVocab.signalChannels.length)];
            let op = Math.random() > 0.5 ? 'GT' : 'LT';
            let right = Number((0.08 + Math.random() * 0.25).toFixed(2));
            return { op: op, type: "SIGNAL", left: sig, right: right };
        } else {
            let op = Math.random() > 0.5 ? 'GT' : 'LT';
            return { op: op, type: "ENV", left: "light", right: Number((0.2 + Math.random() * 0.6).toFixed(2)) };
        }
    },

    /**
     * Mutates a single condition object (threshold, variable, or comparison operator).
     * @param {Object} cond 
     */
    mutateSingleCondition(cond) {
        if (!cond) return;
        let mutationChoice = Math.random();

        if (mutationChoice < 0.65 && typeof cond.right === 'number') {
            // 1. Shift numerical threshold
            if (cond.left === 'isAttached' || cond.left === 'isFree') {
                cond.right = cond.right === 1 ? 0 : 1;
            } else if (cond.left === 'age') {
                cond.right = Math.max(50, Math.round(cond.right * (0.8 + Math.random() * 0.4)));
            } else {
                let delta = (Math.random() - 0.5) * 0.16;
                cond.right = Math.max(0.05, Math.min(0.95, Number((cond.right + delta).toFixed(2))));
            }
        } else if (mutationChoice < 0.85) {
            // 2. Flip comparison operator
            if (cond.op === 'GT') cond.op = 'LT';
            else if (cond.op === 'LT') cond.op = 'GT';
        } else {
            // 3. Switch variable channel within the same type
            if (cond.type === 'SIGNAL') {
                cond.left = this.ruleVocab.signalChannels[Math.floor(Math.random() * this.ruleVocab.signalChannels.length)];
            } else if (cond.type === 'VAR' && cond.left !== 'isAttached') {
                let relatedVars = ['sugarRatio', 'waterRatio', 'sizeRatio', 'stress'];
                cond.left = relatedVars[Math.floor(Math.random() * relatedVars.length)];
            }
        }
    },

    /**
     * Mutates a single action object (target slot, trait bias, or adjustment amount).
     * @param {Object} act 
     */
    mutateSingleAction(act) {
        if (!act) return;
        if (act.type === 'GROW_MERISTEM') {
            let choice = Math.random();
            if (choice < 0.40 && act.slot !== undefined) {
                // Mutate target slot: shift radial clock position
                let slotDelta = Math.random() > 0.5 ? 1 : -1;
                act.slot = ((act.slot + slotDelta) % 6 + 6) % 6;
            } else if (choice < 0.90 && Array.isArray(act.bias)) {
                // Mutate the organ trait recipe spawned by this meristem
                act.bias = this.mutateTraits(act.bias, 0.05);
            }
        } else if (act.type === 'ADJUST_PROPERTY') {
            if (typeof act.amount === 'number') {
                act.amount = Number((act.amount + (Math.random() - 0.5) * 0.1).toFixed(3));
            }
        }
    },

    /**
     * Deep-mutates instruction rules according to biological principles:
     * - Threshold shifting (Regulatory Tuning)
     * - Action parameter / recipe mutation
     * - Condition addition (Niche Specialization)
     * - Condition removal (Generalization)
     * - Gene Duplication with Divergence
     * - Rule Pruning
     * @param {Array<Object>} rules 
     * @returns {Array<Object>}
     */
    mutateRules(rules) {
        if (!Array.isArray(rules) || rules.length === 0) return rules;
        let mutatedRules = JSON.parse(JSON.stringify(rules));

        // 1. Mutate existing rules
        mutatedRules.forEach(rule => {
            if (!rule.conditions || !rule.actions) return;

            // A. Condition threshold / operator mutations
            if (Math.random() < this.config.probChangeThreshold && rule.conditions.length > 0) {
                let targetCond = rule.conditions[Math.floor(Math.random() * rule.conditions.length)];
                this.mutateSingleCondition(targetCond);
            }

            // B. Action parameter mutations (slot / organ recipe bias)
            if (Math.random() < this.config.probChangeAction && rule.actions.length > 0) {
                let targetAct = rule.actions[Math.floor(Math.random() * rule.actions.length)];
                this.mutateSingleAction(targetAct);
            }

            // C. Add a condition to this rule (tightening specificity)
            if (Math.random() < this.config.probAddCondition && rule.conditions.length < 5) {
                rule.conditions.push(this.generateRandomCondition());
            }

            // D. Remove a condition from this rule (broadening sensitivity)
            if (Math.random() < this.config.probRemoveCondition && rule.conditions.length > 1) {
                let removeIdx = rule.conditions.length > 2 ? 1 + Math.floor(Math.random() * (rule.conditions.length - 1)) : 0;
                rule.conditions.splice(removeIdx, 1);
            }
        });

        // 2. Gene Duplication with Divergence & Novel Synthesis
        if (Math.random() < this.config.probAddRule && mutatedRules.length < 12) {
            let choice = Math.random();
            if (choice < 0.70) {
                // Gene Duplication: Clone an existing active developmental sub-program
                let sourceIdx = Math.floor(Math.random() * mutatedRules.length);
                let clonedRule = JSON.parse(JSON.stringify(mutatedRules[sourceIdx]));
                if (clonedRule.actions && clonedRule.actions[0] && clonedRule.actions[0].slot !== undefined) {
                    clonedRule.actions[0].slot = (clonedRule.actions[0].slot + 1) % 6;
                    if (Array.isArray(clonedRule.actions[0].bias)) {
                        clonedRule.actions[0].bias = this.mutateTraits(clonedRule.actions[0].bias, 0.08);
                    }
                }
                if (clonedRule.conditions && clonedRule.conditions[0]) {
                    this.mutateSingleCondition(clonedRule.conditions[0]);
                }
                mutatedRules.push(clonedRule);
            } else {
                // Novel Rule Synthesis
                let novelRule = {
                    conditions: [this.generateRandomCondition()],
                    actions: [{
                        type: "GROW_MERISTEM",
                        slot: Math.floor(Math.random() * 6),
                        bias: this.mutateTraits([0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125], 0.15)
                    }]
                };
                mutatedRules.push(novelRule);
            }
        }

        // 3. Prune / Delete an obsolete rule
        if (Math.random() < this.config.probDeleteRule && mutatedRules.length > 4) {
            let deleteIdx = Math.floor(Math.random() * mutatedRules.length);
            // Protect primary detachment and origin germination rules
            if (deleteIdx >= 2) {
                mutatedRules.splice(deleteIdx, 1);
            }
        }

        return mutatedRules;
    },

    /**
     * Complete organism mutation pass on seed reproduction.
     * Takes parent genome and returns a mutated clone Genome instance.
     * @param {Genome} parentGenome 
     * @returns {Genome}
     */
    mutateGenome(parentGenome) {
        if (!parentGenome) return new Genome();

        // 1. Mutate biophysical parameters
        let newParams = this.mutateGenomeParams(parentGenome.speciesConstants || {});

        // 2. Clone and mutate instruction rules
        let sourceRules = (Array.isArray(parentGenome.instructionRules) && parentGenome.instructionRules.length > 0)
            ? parentGenome.instructionRules
            : parentGenome.generateDefaultSeedRules();
        let newRules = JSON.parse(JSON.stringify(sourceRules || []));

        if (Math.random() < this.config.ruleMutationChance) {
            newRules = this.mutateRules(newRules);
        }

        // 3. Generate lineage tag
        let baseId = parentGenome.speciesId || "seed1";
        let mutationTag = baseId.split('_m')[0] + '_m' + Math.floor(Math.random() * 9000 + 1000);

        // 4. Instantiate and compile validated genome
        let mutatedGenome = new Genome(mutationTag, newParams, newRules);
        mutatedGenome.startingChildAllocation = this.mutateTraits(parentGenome.startingChildAllocation || [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125]);
        mutatedGenome.compileRules(newRules);

        return mutatedGenome;
    },

    /**
     * Compares parent and mutated child genomes/traits to generate human-readable mutation diff logs.
     * @param {Genome} parentGenome 
     * @param {Array<number>} parentTraits 
     * @param {Genome} mutatedGenome 
     * @param {Array<number>} mutatedTraits 
     * @returns {Array<string>}
     */
    generateMutationDiffLog(parentGenome, parentTraits, mutatedGenome, mutatedTraits) {
        let diffs = [];

        // 1. Trait Vector Shifts
        if (parentTraits && mutatedTraits) {
            let traitNames = ['Photo', 'Branch', 'Motile', 'Defense', 'Storage', 'Root', 'Seed', 'Sensing'];
            let significantShifts = [];
            for (let i = 0; i < 8; i++) {
                let delta = (mutatedTraits[i] || 0) - (parentTraits[i] || 0);
                if (Math.abs(delta) >= 0.015) {
                    let sign = delta > 0 ? '+' : '';
                    significantShifts.push(`${traitNames[i]} ${sign}${(delta * 100).toFixed(1)}%`);
                }
            }
            if (significantShifts.length > 0) {
                diffs.push(`🧬 Trait Drift: ${significantShifts.join(', ')}`);
            }
        }

        // 2. Biophysical Parameter Changes
        if (parentGenome && mutatedGenome) {
            let p1 = parentGenome.speciesConstants || parentGenome;
            let p2 = mutatedGenome.speciesConstants || mutatedGenome;
            let paramKeys = ['hydraulicConductivity', 'sugarConductivity', 'transpirationRate', 'canalizationRate', 'sizeMaturityThreshold', 'maxAge'];
            let labels = {
                hydraulicConductivity: 'Hydraulic Flow',
                sugarConductivity: 'Sugar Flow',
                transpirationRate: 'Transpiration',
                canalizationRate: 'Canalization',
                sizeMaturityThreshold: 'Maturity Threshold',
                maxAge: 'Lifespan'
            };
            for (let k of paramKeys) {
                if (p1[k] !== undefined && p2[k] !== undefined) {
                    let diff = p2[k] - p1[k];
                    if (Math.abs(diff) > 0.0001 && Math.abs(diff / (p1[k] || 1)) >= 0.03) {
                        let sign = diff > 0 ? '+' : '';
                        let formatVal = v => (Math.abs(v) < 0.01 ? v.toFixed(4) : v.toFixed(2));
                        diffs.push(`⚙️ ${labels[k]}: ${formatVal(p1[k])} → ${formatVal(p2[k])} (${sign}${(diff * 100 / p1[k]).toFixed(0)}%)`);
                    }
                }
            }
        }

        // 3. Instruction Rule Count & Structural Changes
        if (parentGenome && mutatedGenome && parentGenome.instructionRules && mutatedGenome.instructionRules) {
            let r1 = parentGenome.instructionRules;
            let r2 = mutatedGenome.instructionRules;
            if (r2.length > r1.length) {
                diffs.push(`🌱 Gene Duplication: Added ${r2.length - r1.length} new developmental rule(s) (Total: ${r2.length})`);
            } else if (r2.length < r1.length) {
                diffs.push(`✂️ Gene Pruning: Streamlined genome (-${r1.length - r2.length} rule)`);
            }

            // Compare condition thresholds & action slots
            let minLen = Math.min(r1.length, r2.length);
            for (let i = 0; i < minLen; i++) {
                let ruleA = r1[i];
                let ruleB = r2[i];
                if (ruleA.conditions && ruleB.conditions) {
                    if (ruleA.conditions.length !== ruleB.conditions.length) {
                        diffs.push(`📜 Rule #${i + 1} Conditions: ${ruleA.conditions.length} → ${ruleB.conditions.length} terms`);
                    } else {
                        for (let c = 0; c < ruleA.conditions.length; c++) {
                            let ca = ruleA.conditions[c];
                            let cb = ruleB.conditions[c];
                            if (ca && cb && ca.right !== cb.right && typeof ca.right === 'number' && typeof cb.right === 'number') {
                                if (Math.abs(ca.right - cb.right) >= 0.02) {
                                    diffs.push(`🎯 Rule #${i + 1} Threshold: ${ca.left} ${cb.op} ${ca.right.toFixed(2)} → ${cb.right.toFixed(2)}`);
                                }
                            }
                        }
                    }
                }
                if (ruleA.actions && ruleB.actions && ruleA.actions[0] && ruleB.actions[0]) {
                    let aa = ruleA.actions[0];
                    let ab = ruleB.actions[0];
                    if (aa.slot !== undefined && ab.slot !== undefined && aa.slot !== ab.slot) {
                        diffs.push(`🔄 Rule #${i + 1} Target Slot: Slot ${aa.slot} → Slot ${ab.slot}`);
                    }
                }
            }
        }

        if (diffs.length === 0) {
            diffs.push(`✨ Lineage Baseline (Fidelity Clone)`);
        }

        return diffs;
    }
};
