const fs = require('fs');

const baseSeed = {
    id: "creeping_liana",
    name: "Creeping Tendril Vine",
    icon: "🌿",
    category: "Custom",
    author: "User",
    description: "A fast-growing creeping vine that roots down and climbs up. Prioritizes seed production over endless climbing.",
    size: 6,
    waterFrac: 1,
    sugarFrac: 1,
    traits: [0.100, 0.080, 0.000, 0.000, 0.220, 0.100, 0.500, 0.000],
    genomeParams: {
        sizeMaturityThreshold: 0.95,
        hydraulicConductivity: 1.3,
        sugarConductivity: 0.7,
        transpirationRate: 0.0035,
        canalizationRate: 0.03,
        connectorDecayRate: 0.0008,
        maxAge: 28000,
        signalEmissionRate: [1, 1.2, 1, 1, 1, 1.2, 1.2, 1],
        signalDecayRate: [0.015, 0.01, 0.015, 0.015, 0.015, 0.012, 0.012, 0.015],
        signalRange: [250, 300, 250, 250, 250, 280, 280, 250],
        slotFiringOrder: [2, 4, 3, 1, 5, 0]
    },
    pipelines: [
        { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 1, threshold1: 0.00, sensor2: 11, operator2: 1, threshold2: 0.80, actionType: 1, targetSlot: 0, traitBias: [0,0,0,0,0,0,0,0] },
        { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 4, operator2: 0, threshold2: 0.50, actionType: 0, targetSlot: 1, traitBias: [0,0,0,0,0,1,0,0] },
        { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 0, operator2: 0, threshold2: 0.05, actionType: 0, targetSlot: 2, traitBias: [0.8,0.1,0,0,0.1,0,0,0] },
        { active: true, epiTrait: 6, epiThreshold: 0.40, sensor1: 13, operator1: 0, threshold1: 1.00, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 3, traitBias: [0.1,0.7,0,0,0.1,0,0.1,0] },
        { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 0, operator1: 0, threshold1: 0.80, sensor2: 8, operator2: 1, threshold2: 0.25, actionType: 0, targetSlot: 4, traitBias: [0.8,0.1,0,0,0.1,0,0,0] },
        { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 10, operator1: 1, threshold1: 0.40, sensor2: 8, operator2: 1, threshold2: 0.60, actionType: 0, targetSlot: 2, traitBias: [0.1,0.08,0,0,0.22,0.1,0.5,0] },
        { active: true, epiTrait: 1, epiThreshold: 0.40, sensor1: 1, operator1: 0, threshold1: 0.90, sensor2: 8, operator2: 1, threshold2: 0.70, actionType: 0, targetSlot: 3, traitBias: [0.1,0.7,0,0,0.1,0,0.1,0] },
        { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 1, traitBias: [0,0,0,0,0,1,0,0] },
        { active: true, epiTrait: 1, epiThreshold: 0.20, sensor1: 9, operator1: 0, threshold1: 0.50, sensor2: 4, operator2: 0, threshold2: 0.40, actionType: 0, targetSlot: 5, traitBias: [0,0,0,0,0,1,0,0] }
    ]
};

// Guarantee 16 pipelines (padding with duplicates toggled false)
while (baseSeed.pipelines.length < 16) {
    let duplicate = JSON.parse(JSON.stringify(baseSeed.pipelines[baseSeed.pipelines.length % 9]));
    duplicate.active = false;
    baseSeed.pipelines.push(duplicate);
}

const variations = [
    {
        name: "Deep Root Anchor",
        icon: "🥔",
        desc: "Invests heavily in underground root networks before creeping. Slow to start, but highly drought resistant.",
        traits: [0.100, 0.050, 0.000, 0.000, 0.350, 0.400, 0.100, 0.000], // High storage + root
        mutations: { hydraulicConductivity: 1.8, maxAge: 35000, transpirationRate: 0.002 } // Efficient water transport
    },
    {
        name: "Strangling Canopy",
        icon: "🌳",
        desc: "Aggressive vertical climbing and heavy leaf production. High sugar output but requires constant water supply.",
        traits: [0.450, 0.350, 0.000, 0.000, 0.100, 0.050, 0.050, 0.000], // High photo + branch
        mutations: { sugarConductivity: 1.2, hydraulicConductivity: 1.5, transpirationRate: 0.005 } // High transport and loss
    },
    {
        name: "Desert Creeper",
        icon: "🌵",
        desc: "Low to the ground, extremely conservative with water. Very slow growth but survives harsh dry patches.",
        traits: [0.050, 0.050, 0.000, 0.000, 0.600, 0.100, 0.200, 0.000], // Massive storage
        mutations: { transpirationRate: 0.0005, sizeMaturityThreshold: 0.98, maxAge: 40000 } // Tiny water loss
    },
    {
        name: "Rapid Weed",
        icon: "🌼",
        desc: "Lives fast, dies young. Pours all resources into rapid seed production. Spreads quickly but dies off.",
        traits: [0.100, 0.100, 0.000, 0.000, 0.050, 0.050, 0.700, 0.000], // Massive seed bias
        mutations: { connectorDecayRate: 0.005, maxAge: 8000, canalizationRate: 0.08 } // Fast decay, short life
    }
];

const seeds = [baseSeed];

for (let v of variations) {
    let seed = JSON.parse(JSON.stringify(baseSeed));
    seed.id = v.name.toLowerCase().replace(/ /g, "_");
    seed.name = v.name;
    seed.icon = v.icon;
    seed.description = v.desc;
    seed.traits = v.traits;
    Object.assign(seed.genomeParams, v.mutations);
    seeds.push(seed);
}

let output = "const DEFAULT_SEED_BOOK = [\n";
seeds.forEach((seed, index) => {
    output += "    {\n";
    output += `        id: "${seed.id}",\n`;
    output += `        name: "${seed.name}",\n`;
    output += `        icon: "${seed.icon}",\n`;
    output += `        category: "${seed.category}",\n`;
    output += `        author: "${seed.author}",\n`;
    output += `        description: "${seed.description}",\n`;
    output += `        size: ${seed.size},\n`;
    output += `        waterFrac: ${seed.waterFrac},\n`;
    output += `        sugarFrac: ${seed.sugarFrac},\n`;
    output += `        traits: [${seed.traits.map(t => t.toFixed(3)).join(", ")}],\n`;
    output += `        genomeParams: ${JSON.stringify(seed.genomeParams)},\n`;
    output += `        pipelines: [\n`;
    seed.pipelines.forEach((p, pIdx) => {
        output += `            { active: ${p.active}, epiTrait: ${p.epiTrait}, epiThreshold: ${p.epiThreshold.toFixed(2)}, sensor1: ${p.sensor1}, operator1: ${p.operator1}, threshold1: ${p.threshold1.toFixed(2)}, sensor2: ${p.sensor2}, operator2: ${p.operator2}, threshold2: ${p.threshold2.toFixed(2)}, actionType: ${p.actionType}, targetSlot: ${p.targetSlot}, traitBias: [${p.traitBias.map(t => t.toFixed(3)).join(",")}] }${pIdx < 15 ? ',' : ''}\n`;
    });
    output += `        ]\n`;
    output += `    }${index < seeds.length - 1 ? ',' : ''}\n`;
});
output += "];";

const fileContent = fs.readFileSync('d:/Workspace/Ecosystem simulator/seed_creator.js', 'utf8');

// The regex will match the DEFAULT_SEED_BOOK array up until the "// Active seed library" comment
// Using a robust multiline match
const regex = /const DEFAULT_SEED_BOOK = \[[\s\S]*?\];\s*\/\/\s*Active seed library/;

if (regex.test(fileContent)) {
    // Replace the block with our 5 seeds and put the comment back
    let newContent = fileContent.replace(regex, output + '\n\n// Active seed library');
    
    // Bump the localStorage key string everywhere it appears
    newContent = newContent.replace(/ecosystem_seed_book_v[0-9]+/g, 'ecosystem_seed_book_v33');
    
    fs.writeFileSync('d:/Workspace/Ecosystem simulator/seed_creator.js', newContent);
    console.log("Successfully injected 5 seeds via Regex!");
} else {
    console.error("Regex could not match DEFAULT_SEED_BOOK block in seed_creator.js!");
}
