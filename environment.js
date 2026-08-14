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

// PARAMETERS
let envParams = {
    showWater: true,
    showNutrients: false,
    showLight: true,
    showClouds: true,
    showFieldValues: true,  // Show field values when zoomed in
    showSignals: false,     // Toggle 8-signal visualizer overlay
    signalChannel: 'all',   // Active signal channel to visualize: 'all' or 0..7
    waterMaxCapacity: 8.0,  // Increased ground water capacity for realistic root absorption
    waterRegen: 0.001,
    waterIntensity: 1.0,
    waterDiffusion: 0.1,   // How quickly water spreads to neighboring cells
    nutrientRegen: 0.001,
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
    for (let r = 0; r < GRID_ROWS; r++) {
        waterField[r] = new Float32Array(GRID_COLS);
        nutrientField[r] = new Float32Array(GRID_COLS);
        for (let c = 0; c < GRID_COLS; c++) {
            let nx = c / GRID_COLS;
            let ny = r / GRID_ROWS;

            let w = noise(nx * envParams.waterScale, ny * envParams.waterScale);
            w += noise(nx * envParams.waterScale * 2.8 + 50, ny * envParams.waterScale * 2.8 + 50) * 0.4;
            waterField[r][c] = constrain(pow(w / 1.4, envParams.waterContrast), 0, 1) * envParams.waterMaxCapacity;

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

function updateEnvironment(dt) {
    dayTime = (dayTime + envParams.daySpeed) % 1.0;

    for (let cl of clouds) {
        cl.x += cl.baseSpeedX * envParams.cloudSpeed * dt;
        cl.y += cl.baseSpeedY * envParams.cloudSpeed * dt;
        if (cl.x - cl.rx > WORLD_W) cl.x = -cl.rx;
        if (cl.x + cl.rx < 0) cl.x = WORLD_W + cl.rx;
        if (cl.y < 0 || cl.y > WORLD_H) cl.baseSpeedY *= -1;
    }

    // ── Regen: slow natural replenishment ────────────────────────────────
    for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
            if (waterField[r][c] < envParams.waterMaxCapacity) {
                waterField[r][c] = min(envParams.waterMaxCapacity, waterField[r][c] + envParams.waterRegen * envParams.waterMaxCapacity);
            }
            if (nutrientField[r][c] < 1.0) {
                nutrientField[r][c] = min(1.0, nutrientField[r][c] + envParams.nutrientRegen);
            }
        }
    }

    // ── Diffusion: neighboring cells equalize ────────────────────────────
    // Without this, a node drains its local cell to 0 and starves even
    // though surrounding cells are full. Diffusion makes water "flow in"
    // from neighbors — each cell moves a fraction of its difference with
    // each neighbor toward equilibrium.
    if (envParams.waterDiffusion > 0) {
        diffuseField(waterField, envParams.waterDiffusion);
    }
    if (envParams.nutrientDiffusion > 0) {
        diffuseField(nutrientField, envParams.nutrientDiffusion);
    }
}

/**
 * Simple 4-neighbor diffusion pass.
 * Each cell shares a fraction of its difference with each orthogonal neighbor.
 * rate = fraction of the gradient that moves per tick (0..1).
 */
function diffuseField(field, rate) {
    // We need a temp buffer so reads don't see partially-written values.
    // For performance, we reuse a single static buffer.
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

            // Move a fraction of the average gradient
            let maxCap = (field === waterField) ? envParams.waterMaxCapacity : 1.0;
            field[r][c] = constrain(val + (delta / neighbors) * rate, 0, maxCap);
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

function worldToCell(wx, wy) {
    return { col: floor(wx / TILE_SIZE), row: floor(wy / TILE_SIZE) };
}
function inBounds(col, row) {
    return col >= 0 && col < GRID_COLS && row >= 0 && row < GRID_ROWS;
}
