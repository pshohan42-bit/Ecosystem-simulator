// signals.js
// ─────────────────────────────────────────────────────────────────────────────
// 8-SIGNAL PROPAGATION ENGINE (Phase 4)
//
// Every node has an 8-channel biochemical/electrical signal emitter & receiver.
// 1. EMISSION: Nodes broadcast signals proportional to their trait allocations.
// 2. PROPAGATION: Signals travel across connectors to connected neighbors.
// 3. DECAY: Signals attenuate exponentially with Euclidean connector distance.
// ─────────────────────────────────────────────────────────────────────────────

const SIGNAL_NAMES = [
    'Photo',      // 0: light_response (Green)
    'Branch',     // 1: branching_stem (Wood Brown)
    'Motile',     // 2: mobility (Yellow)
    'Defense',    // 3: defense (Red)
    'Storage',    // 4: storage (Creme)
    'Root',       // 5: fluid_absorption (Deep Blue)
    'Seed',       // 6: reproduction_seed (Rose Pink)
    'Sensing'     // 7: signal_sensitivity (Purple)
];

const SIGNAL_COLORS = [
    [34, 197, 94],   // 0: Photo (Green)
    [161, 98, 7],    // 1: Branch (Wood Brown)
    [234, 179, 8],   // 2: Motile (Yellow)
    [239, 68, 68],   // 3: Defense (Red)
    [254, 243, 199], // 4: Storage (Creme)
    [37, 99, 235],   // 5: Root (Deep Blue)
    [236, 72, 153],  // 6: Seed (Rose Pink)
    [168, 85, 247]   // 7: Sensing (Purple)
];

/**
 * Computes emitted signals for an individual node based on its trait allocation.
 * @param {Node} node
 */
function emitNodeSignals(node) {
    if (!node.alive) {
        node.emittedSignals.fill(0);
        return;
    }

    let rates = node.genome.signalEmissionRate || [1, 1, 1, 1, 1, 1, 1, 1];
    for (let i = 0; i < 8; i++) {
        // Broadcast intensity is proportional to trait allocation * genetic emission rate
        node.emittedSignals[i] = node.traits[i] * (rates[i] !== undefined ? rates[i] : 1.0);
    }
}

/**
 * Updates signal emission for all nodes in the simulation.
 * @param {Array<Node>} nodeList
 */
function updateAllSignalEmissions(nodeList) {
    for (let i = 0; i < nodeList.length; i++) {
        emitNodeSignals(nodeList[i]);
    }
}

/**
 * Propagates emitted signals through the physical connector network to neighboring nodes.
 * Applies distance decay and accumulates received signals.
 * @param {Array<Node>} nodeList
 */
function propagateAllSignals(nodeList) {
    let numNodes = nodeList.length;
    if (numNodes === 0) return;

    // Static reusable flat buffer to hold accumulated received signals (zero GC allocations)
    if (!propagateAllSignals._buffer || propagateAllSignals._buffer.length < numNodes * 8) {
        let newCap = Math.max(1024 * 8, numNodes * 8 * 2);
        propagateAllSignals._buffer = new Float32Array(newCap);
    }
    let nextReceived = propagateAllSignals._buffer;
    nextReceived.fill(0, 0, numNodes * 8);

    // Step 1: Accumulate signals across active connections
    for (let i = 0; i < numNodes; i++) {
        let n = nodeList[i];
        if (!n.alive) continue;

        let decayRates = n.genome.signalDecayRate || [0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015];
        let ranges = n.genome.signalRange || [250, 250, 250, 250, 250, 250, 250, 250];
        let baseOffset = i * 8;

        // Receive signals from connected neighbors (parent & children)
        let neighbors = n.getConnectedNeighbors();
        for (let j = 0; j < neighbors.length; j++) {
            let neighbor = neighbors[j].node;
            if (!neighbor || !neighbor.alive) continue;

            let dx = n.x - neighbor.x;
            let dy = n.y - neighbor.y;
            let dist = Math.sqrt(dx * dx + dy * dy);

            for (let axis = 0; axis < 8; axis++) {
                let range = ranges[axis] || 250;
                if (dist <= range) {
                    let decayRate = decayRates[axis] || 0.015;
                    let decayFactor = Math.exp(-dist * decayRate);
                    let incomingSignal = neighbor.emittedSignals[axis] * decayFactor;
                    nextReceived[baseOffset + axis] += incomingSignal;
                }
            }
        }
    }

    // Step 2: Write accumulated signals back to node instances with smooth clamping
    for (let i = 0; i < numNodes; i++) {
        let n = nodeList[i];
        if (!n.alive) {
            n.receivedSignals.fill(0);
            continue;
        }

        let baseOffset = i * 8;
        for (let axis = 0; axis < 8; axis++) {
            // Clamp signal accumulation to 0..1 for standard rule thresholds
            n.receivedSignals[axis] = Math.min(1.0, nextReceived[baseOffset + axis]);
        }
    }
}

/**
 * Returns the dominant received signal index and its strength for a node.
 * @param {Node} node
 * @returns {{index: number, name: string, value: number, color: Array<number>}}
 */
function getDominantReceivedSignal(node) {
    let maxVal = 0;
    let maxIdx = 0;
    for (let i = 0; i < 8; i++) {
        if (node.receivedSignals[i] > maxVal) {
            maxVal = node.receivedSignals[i];
            maxIdx = i;
        }
    }
    return {
        index: maxIdx,
        name: SIGNAL_NAMES[maxIdx],
        value: maxVal,
        color: SIGNAL_COLORS[maxIdx]
    };
}
