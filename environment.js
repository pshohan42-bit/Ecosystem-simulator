// environment.js
// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTS
const SIDEBAR_W = 320;
const TILE_SIZE = 24;
const GRID_COLS = 160;
const GRID_ROWS = 100;
const WORLD_W = TILE_SIZE * GRID_COLS;
const WORLD_H = TILE_SIZE * GRID_ROWS;

// FIELDS
let waterField = [];
let nutrientField = [];
let hydroZoneGrid = [];
let infiniteSpringGrid = [];

// PARAMETERS
let envParams = {
    showWater: true,
    showNutrients: false,
    showLight: true,
    showClouds: true,
    showFieldValues: false,  // Show field values overlay disabled
    showSignals: false,     // Toggle 8-signal visualizer overlay
    signalChannel: 'all',   // Active signal channel to visualize: 'all' or 0..7
    waterMaxCapacity: 120.0, // 5x Higher groundwater capacity (from 24.0 -> 120.0)
    waterRegen: 0.0040,      // 5x Higher natural replenishment
    waterIntensity: 1.0,
    waterDiffusion: 0.50,    // High diffusion so moisture surges from springs into root zones
    nutrientRegen: 0.0001,
    nutrientIntensity: 1.0,
    nutrientDiffusion: 0.02, // How quickly nutrients spread
    daySpeed: 0.00015,
    ambientFloor: 0.08,
    shadowStrength: 0.85,
    cloudSpeed: 1.0,
    waterScale: 2.5,
    waterContrast: 1.8,
    nutrientScale: 3.5,
    nutrientContrast: 2.0,
};

// LIGHTING & TIME
let dayTime = 0.3;

// CLOUDS
let clouds = [];
const NUM_CLOUDS = 10;

function initFields() {
    noiseSeed(137);
    
    // Procedural hydrological zones: Wet aquifers, infinite springs, and arid deserts
    let hydroCenters = [
        { x: 0.18, y: 0.32, radius: 0.26, mult: 2.2, type: 'wet' },       // NW Wetland Aquifer
        { x: 0.78, y: 0.28, radius: 0.29, mult: 0.25, type: 'dry' },     // NE Arid Sand Dune
        { x: 0.30, y: 0.78, radius: 0.28, mult: 0.30, type: 'dry' },     // SW Parched Scrubland
        { x: 0.82, y: 0.76, radius: 0.27, mult: 2.2, type: 'wet' },       // SE Oasis Basin
        { x: 0.50, y: 0.50, radius: 0.24, mult: 1.8, type: 'river' }      // Central Riverbed Valley
    ];

    // Unlimited perpetual spring heads (Infinite Water Sources)
    let infiniteSprings = [
        { x: 0.18, y: 0.32, radius: 0.09 }, // NW Perennial Aquifer Spring
        { x: 0.50, y: 0.50, radius: 0.08 }, // Central Mountain Spring Head
        { x: 0.82, y: 0.76, radius: 0.09 }  // SE Deep Oasis Well
    ];

    for (let r = 0; r < GRID_ROWS; r++) {
        waterField[r] = new Float32Array(GRID_COLS);
        nutrientField[r] = new Float32Array(GRID_COLS);
        hydroZoneGrid[r] = new Float32Array(GRID_COLS);
        infiniteSpringGrid[r] = new Uint8Array(GRID_COLS);

        for (let c = 0; c < GRID_COLS; c++) {
            let nx = c / GRID_COLS;
            let ny = r / GRID_ROWS;

            let baseWaterNoise = noise(nx * envParams.waterScale, ny * envParams.waterScale);
            baseWaterNoise += noise(nx * envParams.waterScale * 2.8 + 50, ny * envParams.waterScale * 2.8 + 50) * 0.4;
            baseWaterNoise = constrain(pow(baseWaterNoise / 1.35, envParams.waterContrast), 0.15, 1.0);

            // Hydrological zone blending
            let zoneFactor = 1.0;
            for (let hz of hydroCenters) {
                let dist = Math.hypot(nx - hz.x, ny - hz.y);
                let influence = Math.max(0, 1.0 - dist / hz.radius);
                if (influence > 0) {
                    let smooth = influence * influence * (3 - 2 * influence);
                    zoneFactor = zoneFactor * (1 - smooth) + hz.mult * smooth;
                }
            }
            hydroZoneGrid[r][c] = zoneFactor;

            // Check infinite spring
            let isSpring = false;
            for (let sp of infiniteSprings) {
                if (Math.hypot(nx - sp.x, ny - sp.y) < sp.radius) {
                    isSpring = true;
                    break;
                }
            }
            if (isSpring) {
                infiniteSpringGrid[r][c] = 1;
                zoneFactor = Math.max(zoneFactor, 2.5);
                hydroZoneGrid[r][c] = zoneFactor;
            }

            // Compute local water capacity and initial storage (5x Higher)
            let cellMaxCap = envParams.waterMaxCapacity * zoneFactor;
            waterField[r][c] = isSpring ? cellMaxCap : constrain(baseWaterNoise * cellMaxCap, 1.0, cellMaxCap);

            let n = noise(nx * envParams.nutrientScale + 200, ny * envParams.nutrientScale + 200);
            n += noise(nx * envParams.nutrientScale * 2.5 + 300, ny * envParams.nutrientScale * 2.5 + 300) * 0.35;
            nutrientField[r][c] = constrain(pow(n / 1.35, envParams.nutrientContrast), 0, 1);
        }
    }
}

function initClouds() {
    clouds = [];
    for (let i = 0; i < NUM_CLOUDS; i++) {
        clouds.push({
            x: random(0, WORLD_W),
            y: random(WORLD_H * 0.1, WORLD_H * 0.9),
            baseSpeedX: random(20, 60),
            baseSpeedY: random(-5, 5),
            rx: random(250, 700),
            ry: random(100, 280),
            density: random(0.35, 0.75),
        });
    }
}

function updateEnvironment(dt, tickMultiplier = 1) {
    let mult = Math.max(0, tickMultiplier);
    dayTime = (dayTime + envParams.daySpeed * mult) % 1.0;

    for (let cl of clouds) {
        cl.x += cl.baseSpeedX * envParams.cloudSpeed * dt;
        cl.y += cl.baseSpeedY * envParams.cloudSpeed * dt;
        if (cl.x - cl.rx > WORLD_W) cl.x = -cl.rx;
        if (cl.x + cl.rx < 0) cl.x = WORLD_W + cl.rx;
        if (cl.y < 0 || cl.y > WORLD_H) cl.baseSpeedY *= -1;
    }

    // ── Regen: natural replenishment scaled proportionally with global speed ─────────
    let effectiveWaterRegen = envParams.waterRegen * mult;
    let effectiveNutrientRegen = envParams.nutrientRegen * mult;

    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            let zoneMult = hydroZoneGrid[r] ? hydroZoneGrid[r][c] : 1.0;
            let cellMaxCap = envParams.waterMaxCapacity * zoneMult;
            let cellRegen = effectiveWaterRegen * Math.max(0.2, zoneMult);

            // Infinite spring head: perpetual unlimited water
            if (infiniteSpringGrid[r] && infiniteSpringGrid[r][c]) {
                waterField[r][c] = cellMaxCap;
            } else if (waterField[r][c] < cellMaxCap) {
                waterField[r][c] = min(cellMaxCap, waterField[r][c] + cellRegen);
            }

            if (nutrientField[r][c] < 1.0) {
                nutrientField[r][c] = min(1.0, nutrientField[r][c] + effectiveNutrientRegen);
            }
        }
    }

    // ── Diffusion: neighboring cells equalize ────────────────────────────
    if (envParams.waterDiffusion > 0) {
        diffuseField(waterField, Math.min(0.85, envParams.waterDiffusion * mult));
    }
    if (envParams.nutrientDiffusion > 0) {
        diffuseField(nutrientField, Math.min(0.85, envParams.nutrientDiffusion * mult));
    }

    // Re-top unlimited springs after diffusion so they stay full
    for (let r = 0; r < GRID_ROWS; r++) {
        if (!infiniteSpringGrid[r]) continue;
        for (let c = 0; c < GRID_COLS; c++) {
            if (infiniteSpringGrid[r][c]) {
                let cellMaxCap = envParams.waterMaxCapacity * (hydroZoneGrid[r] ? hydroZoneGrid[r][c] : 2.5);
                waterField[r][c] = cellMaxCap;
            }
        }
    }
}

/**
 * Simple 4-neighbor diffusion pass.
 * Each cell shares a fraction of its difference with each orthogonal neighbor.
 * rate = fraction of the gradient that moves per tick (0..1).
 */
function diffuseField(field, rate) {
    // We need a temp buffer so reads don't see partially-written values.
    if (!diffuseField._buf || diffuseField._buf.length !== GRID_ROWS) {
        diffuseField._buf = [];
        for (let r = 0; r < GRID_ROWS; r++) {
            diffuseField._buf[r] = new Float32Array(GRID_COLS);
        }
    }
    let buf = diffuseField._buf;

    // Copy current field into buffer
    for (let r = 0; r < GRID_ROWS; r++) {
        buf[r].set(field[r]);
    }

    let isWater = (field === waterField);

    // Apply diffusion from buffer → field
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            let val = buf[r][c];
            let delta = 0;
            let neighbors = 0;

            // 4-neighbor (von Neumann)
            if (r > 0) { delta += buf[r - 1][c] - val; neighbors++; }
            if (r < GRID_ROWS - 1) { delta += buf[r + 1][c] - val; neighbors++; }
            if (c > 0) { delta += buf[r][c - 1] - val; neighbors++; }
            if (c < GRID_COLS - 1) { delta += buf[r][c + 1] - val; neighbors++; }

            let cellCap = isWater 
                ? envParams.waterMaxCapacity * (hydroZoneGrid[r] ? hydroZoneGrid[r][c] : 1.0)
                : 1.0;

            field[r][c] = constrain(val + (delta / neighbors) * rate, 0, cellCap);
        }
    }
}

function daylightLevel() {
    return constrain(sin(dayTime * TWO_PI - HALF_PI) * 0.5 + 0.5, 0, 1);
}

function shadowAt(wx, wy) {
    let maxShadow = 0;
    for (let cl of clouds) {
        let dx = (wx - cl.x) / cl.rx;
        let dy = (wy - cl.y) / cl.ry;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1.0) {
            let s = (1 - d2) * (1 - d2) * cl.density;
            if (s > maxShadow) maxShadow = s;
        }
    }
    return maxShadow;
}

// PUBLIC FIELD API
function consumeWater(wx, wy, maxAmount) {
    let { col, row } = worldToCell(wx, wy);
    if (!inBounds(col, row)) return 0;
    let available = waterField[row][col];
    let toTake = min(available, maxAmount);
    waterField[row][col] -= toTake;
    return toTake;
}

function consumeNutrients(wx, wy, maxAmount) {
    let { col, row } = worldToCell(wx, wy);
    if (!inBounds(col, row)) return 0;
    let available = nutrientField[row][col];
    let toTake = min(available, maxAmount);
    nutrientField[row][col] -= toTake;
    return toTake;
}

function depositNutrients(wx, wy, amount) {
    let { col, row } = worldToCell(wx, wy);
    if (!inBounds(col, row)) return;
    nutrientField[row][col] = min(1, nutrientField[row][col] + amount);
}

function getLightAt(wx, wy) {
    if (!envParams.showLight) return 1.0;
    let shadow = envParams.showClouds ? shadowAt(wx, wy) : 0;
    return envParams.ambientFloor + (1 - envParams.ambientFloor) * daylightLevel() * (1 - shadow * envParams.shadowStrength);
}

function getWaterAt(wx, wy) {
    let { col, row } = worldToCell(wx, wy);
    if (!inBounds(col, row)) return 0;
    let cap = envParams.waterMaxCapacity * (hydroZoneGrid[row] ? hydroZoneGrid[row][col] : 1.0);
    return cap > 0 ? constrain(waterField[row][col] / cap, 0, 1) : 0;
}

function getNutrientsAt(wx, wy) {
    let { col, row } = worldToCell(wx, wy);
    if (!inBounds(col, row)) return 0;
    return constrain(nutrientField[row][col], 0, 1);
}

function worldToCell(wx, wy) {
    return { col: floor(wx / TILE_SIZE), row: floor(wy / TILE_SIZE) };
}
function inBounds(col, row) {
    return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}
