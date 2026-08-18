// mutation.js
// ─────────────────────────────────────────────────────────────────────────────
// Genetic Mutation & Evolutionary Adaptation Engine (Bitflag/SoA Version)
// Simulates continuous mathematical drift across the flat genome arrays.
// ─────────────────────────────────────────────────────────────────────────────

const MutationEngine = {
    config: {
        enabled: true,
        mutationRate: 0.25,          // 25% chance per offspring seed to mutate
        traitDriftRate: 0.04,        // Gaussian drift standard deviation for trait arrays
        paramDriftRate: 0.08,        // Float array drift for global properties
        thresholdDriftRate: 0.05,    // Gaussian drift for sensor thresholds (0.0 to 1.0)
        
        probBitFlip: 0.05,           // Chance to turn a pipeline ON or OFF (Pseudogenization)
        probGeneDuplication: 0.02,   // Chance to overwrite one pipeline with another
        probSensorSwap: 0.05,        // Chance to change which sensor is being read
        probOperatorSwap: 0.10,      // Chance to flip < to >
        probActionSwap: 0.02         // Chance to change action type (e.g., Grow -> Die)
    },

    /**
     * Entry point: mutates a GenomeData object and returns a new copy.
     */
    mutateGenome(parentGenome) {
        let child = parentGenome.clone();
        
        // 1. Mutate Global Regulators
        this.mutateGlobalParams(child.globalParams);
        
        // Signal parameters (Optional physical mutation)
        this.mutateFloatArray(child.signalEmissionRate, 0.4, 2.5, this.config.paramDriftRate);
        this.mutateFloatArray(child.signalDecayRate, 0.005, 0.04, this.config.paramDriftRate);
        
        // 2. Mutate Global Baseline Traits
        child.globalTraitWeights = new Float32Array(this.mutateTraits(Array.from(child.globalTraitWeights)));

        // 3. Mutate the 16 Genetic Pipelines
        this.mutatePipelines(child);

        return child;
    },

    mutateGlobalParams(params) {
        let perturb = (val, minVal, maxVal) => {
            let delta = (Math.random() - 0.5) * 2.0 * this.config.paramDriftRate * (val || 1.0);
            return Math.max(minVal, Math.min(maxVal, val + delta));
        };

        params[0] = Math.round(perturb(params[0], 10000, 60000)); // maxAge
        params[1] = perturb(params[1], 0.20, 0.95); // sizeMaturityThreshold
        params[2] = perturb(params[2], 0.2, 2.5);   // hydraulicConductivity
        params[3] = perturb(params[3], 0.2, 2.5);   // sugarConductivity
        params[4] = perturb(params[4], 0.0008, 0.02); // transpirationRate
        params[5] = perturb(params[5], 0.008, 0.10);  // canalizationRate
        params[6] = perturb(params[6], 0.0002, 0.005); // connectorDecayRate
        params[7] = perturb(params[7], 0.5, 2.0);   // metabolicRate
    },

    mutateFloatArray(arr, minVal, maxVal, driftRate) {
        for (let i = 0; i < arr.length; i++) {
            let delta = (Math.random() - 0.5) * 2.0 * driftRate * arr[i];
            arr[i] = Math.max(minVal, Math.min(maxVal, arr[i] + delta));
        }
    },

    mutateTraits(traits, driftSigma = null) {
        let sigma = driftSigma !== null ? driftSigma : this.config.traitDriftRate;
        let mutated = traits.map(t => {
            let u1 = Math.random() || 0.0001;
            let u2 = Math.random() || 0.0001;
            let z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
            return Math.max(0.0, t + z0 * sigma);
        });

        // Zero-Sum Invariant: sum = 1.00
        let sum = mutated.reduce((a, b) => a + b, 0);
        if (sum > 0.0001) return mutated.map(v => v / sum);
        return [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
    },

    mutatePipelines(genome) {
        // Gene Duplication: overwrite a random pipeline with another random pipeline
        if (Math.random() < this.config.probGeneDuplication) {
            let src = Math.floor(Math.random() * 16);
            let dst = Math.floor(Math.random() * 16);
            if (src !== dst) {
                // Copy ACTIVE bit
                if (genome.activeFlags & (1 << src)) {
                    genome.activeFlags |= (1 << dst);
                } else {
                    genome.activeFlags &= ~(1 << dst);
                }
                genome.epiTrait[dst] = genome.epiTrait[src];
                genome.epiThreshold[dst] = genome.epiThreshold[src];
                genome.sensor1[dst] = genome.sensor1[src];
                genome.operator1[dst] = genome.operator1[src];
                genome.threshold1[dst] = genome.threshold1[src];
                genome.sensor2[dst] = genome.sensor2[src];
                genome.operator2[dst] = genome.operator2[src];
                genome.threshold2[dst] = genome.threshold2[src];
                genome.actionType[dst] = genome.actionType[src];
                genome.targetSlot[dst] = genome.targetSlot[src];
                for(let i=0; i<8; i++) {
                    genome.traitBias[dst * 8 + i] = genome.traitBias[src * 8 + i];
                }
            }
        }

        // Independent point mutations across all 16 pipelines
        for (let i = 0; i < 16; i++) {
            // Pseudogenization (Bit-flipping ON/OFF)
            if (Math.random() < this.config.probBitFlip) {
                genome.activeFlags ^= (1 << i);
            }

            // Continuous Math Drift (Thresholds bound between 0.0 and 1.0)
            genome.epiThreshold[i] = this.driftThreshold(genome.epiThreshold[i]);
            genome.threshold1[i] = this.driftThreshold(genome.threshold1[i]);
            genome.threshold2[i] = this.driftThreshold(genome.threshold2[i]);

            // Discrete Categorical Mutations
            if (Math.random() < this.config.probSensorSwap) genome.sensor1[i] = Math.floor(Math.random() * 18);
            if (Math.random() < this.config.probSensorSwap) genome.sensor2[i] = Math.floor(Math.random() * 18);
            if (Math.random() < this.config.probOperatorSwap) genome.operator1[i] = (genome.operator1[i] === 0) ? 1 : 0;
            if (Math.random() < this.config.probOperatorSwap) genome.operator2[i] = (genome.operator2[i] === 0) ? 1 : 0;
            if (Math.random() < this.config.probActionSwap) genome.actionType[i] = Math.floor(Math.random() * 4); // GROW, DETACH, STORE, DIE

            // Slot mutation (0 to 5)
            if (Math.random() < this.config.probSensorSwap) genome.targetSlot[i] = Math.floor(Math.random() * 6);

            // Trait Bias Mutation
            let slice = Array.from(genome.traitBias.slice(i * 8, i * 8 + 8));
            let mutatedSlice = this.mutateTraits(slice);
            for (let j = 0; j < 8; j++) {
                genome.traitBias[i * 8 + j] = mutatedSlice[j];
            }
        }
    },

    driftThreshold(val) {
        let u1 = Math.random() || 0.0001;
        let u2 = Math.random() || 0.0001;
        let z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
        return Math.max(0.0, Math.min(1.0, val + z0 * this.config.thresholdDriftRate));
    },

    generateMutationDiffLog(parent, parentTraits, child, childTraits) {
        let log = [];
        // Optional: Implement a diff logic to write human-readable logs for what changed.
        // E.g., "Pipeline 3 activated", "Root trait increased 4%"
        log.push("🧬 Continuous Mathematical Drift Applied");
        return log;
    }
};
