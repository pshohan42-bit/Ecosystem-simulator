// ui.js
// ─────────────────────────────────────────────────────────────────────────────
// GLOBALS & FLOATING CONTROLS
// ─────────────────────────────────────────────────────────────────────────────
let simSpeedMultiplier = 1;
let isInspectorPinned = false;
let lastSelectedNode = null;
let activeInspectorTab = 'metrics';

function makeElementDraggable(el, headerEl) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    headerEl.onmousedown = dragMouseDown;

    function dragMouseDown(e) {
        if (e.button !== 0) return; // Left click only
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    }

    function elementDrag(e) {
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        el.style.top = (el.offsetTop - pos2) + "px";
        el.style.left = (el.offsetLeft - pos1) + "px";
        el.style.bottom = 'auto';
        el.style.right = 'auto';
    }

    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// NODE DATA RECORDER & GRAPH
// ─────────────────────────────────────────────────────────────────────────────
const nodeRecorder = {
    trackedNodeId: null,     // ID of the node being tracked
    maxSamples: 300,         // Rolling buffer size (300 ticks of history)
    samples: [],
    _legendBuilt: false,     // Whether legend has been built for current node

    // Which series are visible (togglable via legend)
    seriesVisible: {
        water: true,
        sugar: true,
        turgor: true,
        stress: true,
        waterΔ: true,
        sugarΔ: true,
        transpiration: true,
    },

    // Series definitions: key, display name, color, value extractor, normalization range
    seriesDefs: [
        { key: 'water', label: 'Water', color: '#38bdf8', extract: s => s.water, range: 'capacity' },
        { key: 'sugar', label: 'Sugar', color: '#fbbf24', extract: s => s.sugar, range: 'capacity' },
        { key: 'turgor', label: 'Turgor', color: '#34d399', extract: s => s.turgor, range: 'unit' },
        { key: 'stress', label: 'Stress', color: '#ef4444', extract: s => s.stress, range: 'unit' },
        { key: 'waterΔ', label: 'W Δ', color: '#60a5fa', extract: s => s.waterDelta, range: 'delta' },
        { key: 'sugarΔ', label: 'S Δ', color: '#fb923c', extract: s => s.sugarDelta, range: 'delta' },
        { key: 'transpiration', label: 'Transp', color: '#a78bfa', extract: s => s.transpiration, range: 'auto' },
    ],

    clear() {
        this.samples = [];
        this.trackedNodeId = null;
        this._legendBuilt = false;
    },

    /**
     * Track node data: only resets when a different node is selected.
     * If selectedNode becomes null, it preserves previous data and stops adding samples.
     */
    update() {
        let currentId = (typeof selectedNode !== 'undefined' && selectedNode) ? selectedNode.id : null;

        if (currentId !== null) {
            // Selection changed to a different node — reset
            if (this.trackedNodeId !== null && currentId !== this.trackedNodeId) {
                this.samples = [];
                this._legendBuilt = false;
            }
            this.trackedNodeId = currentId;
        }

        // No node currently selected — nothing to record right now
        if (currentId === null) return;

        // Build legend once per node
        if (!this._legendBuilt) {
            buildGraphLegend();
            this._legendBuilt = true;
        }

        // Don't record duplicate ticks (if double-called within same tick)
        if (this.samples.length > 0 && this.samples[this.samples.length - 1].tick === simTickCount) return;

        // Find the node
        let node = selectedNode;
        if (!node) return;

        this.samples.push({
            tick: simTickCount,
            water: node.water,
            sugar: node.sugar,
            waterCap: node.getWaterCapacity(),
            sugarCap: node.getSugarCapacity(),
            turgor: node.turgor,
            stress: node.stress,
            waterDelta: node.waterDelta,
            sugarDelta: node.sugarDelta,
            transpiration: node.transpirationLoss,
        });
    },
};


// ─────────────────────────────────────────────────────────────────────────────
// GRAPH RENDERER (vanilla Canvas 2D)
// ─────────────────────────────────────────────────────────────────────────────

function renderNodeGraph() {
    let canvas = document.getElementById('node-graph');
    let legendEl = document.getElementById('graph-legend');
    let infoEl = document.getElementById('graph-info');
    if (!canvas || !legendEl) return;

    // Resize canvas to match its CSS displayed size (handles container resizes)
    let rect = canvas.getBoundingClientRect();
    let dpr = window.devicePixelRatio || 1;
    let cssW = Math.floor(rect.width);
    let cssH = Math.floor(rect.height);
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
        canvas.width = cssW * dpr;
        canvas.height = cssH * dpr;
    }

    let ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // scale for DPI
    let W = cssW;
    let H = cssH;

    // Clear
    ctx.clearRect(0, 0, W, H);

    let samples = nodeRecorder.samples;

    if (samples.length < 2) {
        // Draw empty state
        ctx.fillStyle = 'rgba(100, 116, 139, 0.3)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#64748b';
        ctx.font = '11px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (nodeRecorder.trackedNodeId !== null) {
            ctx.fillText('Collecting data...', W / 2, H / 2);
        } else {
            ctx.fillText('Select a node', W / 2, H / 2);
        }
        if (infoEl) infoEl.innerHTML = '';
        return;
    }

    // Background
    ctx.fillStyle = 'rgba(7, 9, 14, 0.85)';
    ctx.fillRect(0, 0, W, H);

    // Grid lines
    let padding = { left: 30, right: 8, top: 8, bottom: 16 };
    let plotW = W - padding.left - padding.right;
    let plotH = H - padding.top - padding.bottom;

    // Horizontal grid lines at 0, 0.25, 0.5, 0.75, 1.0
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        let y = padding.top + plotH * (1 - i / 4);
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(W - padding.right, y);
        ctx.stroke();
    }

    // Y-axis labels
    ctx.fillStyle = 'rgba(100, 116, 139, 0.7)';
    ctx.font = '9px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
        let y = padding.top + plotH * (1 - i / 4);
        ctx.fillText((i * 25) + '%', padding.left - 4, y);
    }

    // X-axis: tick labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    let firstTick = samples[0].tick;
    let lastTick = samples[samples.length - 1].tick;
    ctx.fillText('t' + firstTick, padding.left, H - padding.bottom + 3);
    ctx.fillText('t' + lastTick, W - padding.right, H - padding.bottom + 3);

    // ── Compute normalization ranges ────────────────────────────────────
    // 'unit' series are already 0..1
    // 'capacity' series normalize to the sample's own capacity at that tick
    // 'auto' series normalize to their own min..max
    // 'delta' series are normalized symmetrically around 0 (so 0 delta is exactly at 50% height)

    let autoRanges = {};  // key -> { min, max }
    let deltaRanges = {}; // key -> maxAbs

    // Compute auto and delta ranges
    for (let def of nodeRecorder.seriesDefs) {
        if (def.range === 'auto') {
            let mn = Infinity, mx = -Infinity;
            for (let s of samples) {
                let v = def.extract(s);
                if (v < mn) mn = v;
                if (v > mx) mx = v;
            }
            // Ensure non-zero range
            if (mx - mn < 0.05) { let mid = (mx + mn) / 2; mn = mid - 0.025; mx = mid + 0.025; }
            autoRanges[def.key] = { min: mn, max: mx };
        } else if (def.range === 'delta') {
            let maxAbs = 0.05; // minimum scale threshold to prevent noise magnification
            for (let s of samples) {
                let v = Math.abs(def.extract(s));
                if (v > maxAbs) maxAbs = v;
            }
            deltaRanges[def.key] = maxAbs;
        }
    }

    /** Normalize a value to 0..1 for plotting */
    function normalize(def, sample) {
        let v = def.extract(sample);
        if (def.range === 'unit') return v;
        if (def.range === 'capacity') {
            let cap = def.key === 'water' ? sample.waterCap : sample.sugarCap;
            return cap > 0 ? v / cap : 0;
        }
        if (def.range === 'delta') {
            let maxAbs = deltaRanges[def.key];
            // Scale -maxAbs..+maxAbs to 0..1 (so 0 delta maps to 0.5)
            return 0.5 + (v / (2 * maxAbs));
        }
        // auto
        let r = autoRanges[def.key];
        return (v - r.min) / (r.max - r.min);
    }

    // ── Draw each series ────────────────────────────────────────────────
    let n = samples.length;

    for (let def of nodeRecorder.seriesDefs) {
        if (!nodeRecorder.seriesVisible[def.key]) continue;

        ctx.strokeStyle = def.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();

        for (let i = 0; i < n; i++) {
            let x = padding.left + (i / (n - 1)) * plotW;
            let val = normalize(def, samples[i]);
            val = Math.max(0, Math.min(1, val));
            let y = padding.top + plotH * (1 - val);

            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }

        ctx.stroke();
    }

    // ── Draw a thin "now" line ──────────────────────────────────────────
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(W - padding.right, padding.top);
    ctx.lineTo(W - padding.right, H - padding.bottom);
    ctx.stroke();
    ctx.setLineDash([]);

    // ── Hover / latest values in info bar ────────────────────────────────
    let latest = samples[samples.length - 1];
    if (infoEl && latest) {
        let parts = [];
        for (let def of nodeRecorder.seriesDefs) {
            if (!nodeRecorder.seriesVisible[def.key]) continue;
            let v = def.extract(latest);
            let formatted = Math.abs(v) < 0.01 ? v.toFixed(4) : v.toFixed(2);
            parts.push(`<span style="color:${def.color}">${def.label}: ${formatted}</span>`);
        }
        infoEl.innerHTML = parts.join(' · ');
    }
}

/** Build the clickable legend — called once when recording starts */
function buildGraphLegend() {
    let legendEl = document.getElementById('graph-legend');
    if (!legendEl) return;

    legendEl.innerHTML = '';

    for (let def of nodeRecorder.seriesDefs) {
        let item = document.createElement('div');
        item.className = 'graph-legend-item' + (nodeRecorder.seriesVisible[def.key] ? '' : ' disabled');
        item.innerHTML = `<span class="graph-legend-swatch" style="background:${def.color}"></span>${def.label}`;
        item.addEventListener('click', () => {
            nodeRecorder.seriesVisible[def.key] = !nodeRecorder.seriesVisible[def.key];
            item.classList.toggle('disabled', !nodeRecorder.seriesVisible[def.key]);
        });
        legendEl.appendChild(item);
    }
}


// ─────────────────────────────────────────────────────────────────────────────
// UI CONTROLS WIRING
// ─────────────────────────────────────────────────────────────────────────────

const SIDEBAR_SETTINGS_KEY = 'ecosystem_sidebar_settings_v1';

function saveSidebarSettings() {
    try {
        let settings = {
            envParams: envParams,
            mutation: (typeof MutationEngine !== 'undefined' && MutationEngine.config) ? {
                enabled: MutationEngine.config.enabled,
                mutationRate: MutationEngine.config.mutationRate,
                traitDriftRate: MutationEngine.config.traitDriftRate,
                ruleMutationChance: MutationEngine.config.ruleMutationChance,
                baseLifespan: MutationEngine.config.baseLifespan
            } : null,
            spawnSelectedCount: parseInt(document.getElementById('input-sidebar-spawn-count')?.value) || 1,
            spawnRandomCount: parseInt(document.getElementById('input-sidebar-random-count')?.value) || 5
        };
        localStorage.setItem(SIDEBAR_SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
        console.warn("Could not save sidebar settings:", e);
    }
}

function loadSidebarSettings() {
    try {
        let saved = localStorage.getItem(SIDEBAR_SETTINGS_KEY);
        if (!saved) return;
        let s = JSON.parse(saved);
        if (s.envParams && typeof s.envParams === 'object') {
            Object.assign(envParams, s.envParams);
        }
        if (s.mutation && typeof MutationEngine !== 'undefined' && MutationEngine.config) {
            Object.assign(MutationEngine.config, s.mutation);
        }
        if (s.spawnSelectedCount) {
            let el = document.getElementById('input-sidebar-spawn-count');
            if (el) el.value = s.spawnSelectedCount;
        }
        if (s.spawnRandomCount) {
            let el = document.getElementById('input-sidebar-random-count');
            if (el) el.value = s.spawnRandomCount;
        }
    } catch (e) {
        console.warn("Could not load sidebar settings:", e);
    }
}

function initSidebar() {
    loadSidebarSettings();

    function bindSlider(id, valId, toParam, min, max) {
        let sl = document.getElementById(id);
        let lbl = document.getElementById(valId);
        if (!sl || !lbl) return;
        sl.addEventListener('input', () => {
            let t = parseFloat(sl.value);
            let mapped = min + (max - min) * t;
            toParam(mapped);
            lbl.textContent = nf(t, 1, 2);
            saveSidebarSettings();
        });
    }

    function bindDirectSlider(id, valId, toParam, formatFn = (v => v.toFixed(2))) {
        let sl = document.getElementById(id);
        let lbl = document.getElementById(valId);
        if (!sl || !lbl) return;
        sl.addEventListener('input', () => {
            let val = parseFloat(sl.value);
            toParam(val);
            lbl.textContent = formatFn(val);
            saveSidebarSettings();
        });
    }

    // Helper: toggle button
    function bindToggle(id, key) {
        let btn = document.getElementById(id);
        if (!btn) return;
        btn.addEventListener('click', () => {
            envParams[key] = !envParams[key];
            if (id === 'toggle-field-values') {
                btn.textContent = 'VAL';
            } else {
                btn.textContent = envParams[key] ? 'ON' : 'OFF';
            }
            btn.classList.toggle('on', envParams[key]);
            btn.classList.toggle('btn-primary', envParams[key]);
            btn.classList.toggle('btn-secondary', !envParams[key]);
            saveSidebarSettings();
        });
    }

    // Toggles
    bindToggle('toggle-water', 'showWater');
    bindToggle('toggle-nutrients', 'showNutrients');
    bindToggle('toggle-light', 'showLight');
    bindToggle('toggle-clouds', 'showClouds');
    bindToggle('toggle-field-values', 'showFieldValues');
    bindToggle('toggle-signals', 'showSignals');

    // Sync toggle buttons with loaded envParams
    function syncToggleBtn(id, key) {
        let btn = document.getElementById(id);
        if (btn && envParams[key] !== undefined) {
            if (id === 'toggle-field-values') {
                btn.textContent = 'VAL';
            } else {
                btn.textContent = envParams[key] ? 'ON' : 'OFF';
            }
            btn.classList.toggle('on', envParams[key]);
            btn.classList.toggle('btn-primary', envParams[key]);
            btn.classList.toggle('btn-secondary', !envParams[key]);
        }
    }
    syncToggleBtn('toggle-water', 'showWater');
    syncToggleBtn('toggle-nutrients', 'showNutrients');
    syncToggleBtn('toggle-light', 'showLight');
    syncToggleBtn('toggle-clouds', 'showClouds');
    syncToggleBtn('toggle-field-values', 'showFieldValues');
    syncToggleBtn('toggle-signals', 'showSignals');

    let selSignalChannel = document.getElementById('select-signal-channel');
    if (selSignalChannel) {
        if (envParams.signalChannel) selSignalChannel.value = envParams.signalChannel;
        selSignalChannel.addEventListener('change', () => {
            envParams.signalChannel = selSignalChannel.value;
            saveSidebarSettings();
        });
    }

    // Connect Water Sliders
    bindDirectSlider('sl-water-capacity', 'val-water-capacity', v => { envParams.waterMaxCapacity = v; }, v => v.toFixed(1));
    bindDirectSlider('sl-water-regen', 'val-water-regen', v => { envParams.waterRegen = v; }, v => v.toFixed(5));
    bindDirectSlider('sl-water-diffusion', 'val-water-diffusion', v => { envParams.waterDiffusion = v; }, v => v.toFixed(2));
    bindDirectSlider('sl-water-intensity', 'val-water-intensity', v => { envParams.waterIntensity = v; }, v => v.toFixed(2));
    bindDirectSlider('sl-water-scale', 'val-water-scale', v => { envParams.waterScale = v; initFields(); }, v => v.toFixed(1));
    bindDirectSlider('sl-water-contrast', 'val-water-contrast', v => { envParams.waterContrast = v; initFields(); }, v => v.toFixed(1));

    // Connect Nutrient Sliders
    bindSlider('sl-nutrient-regen', 'val-nutrient-regen', v => envParams.nutrientRegen = v, 0, 0.0002);
    bindSlider('sl-nutrient-intensity', 'val-nutrient-intensity', v => envParams.nutrientIntensity = v, 0, 1.0);
    bindSlider('sl-nutrient-scale', 'val-nutrient-scale', v => { envParams.nutrientScale = v; initFields(); }, 0.5, 10.0);
    bindSlider('sl-nutrient-contrast', 'val-nutrient-contrast', v => { envParams.nutrientContrast = v; initFields(); }, 0.5, 5.0);

    bindSlider('sl-day-speed', 'val-day-speed', v => envParams.daySpeed = v, 0, 0.0005);
    bindSlider('sl-shadow', 'val-shadow', v => envParams.shadowStrength = v, 0, 1.0);

    // Sync direct water sliders from loaded envParams
    function syncDirectSlider(id, valId, val, formatFn = (v => v.toFixed(2))) {
        let sl = document.getElementById(id);
        let lbl = document.getElementById(valId);
        if (sl && val !== undefined) sl.value = val;
        if (lbl && val !== undefined) lbl.textContent = formatFn(val);
    }
    syncDirectSlider('sl-water-capacity', 'val-water-capacity', envParams.waterMaxCapacity, v => v.toFixed(1));
    syncDirectSlider('sl-water-regen', 'val-water-regen', envParams.waterRegen, v => v.toFixed(5));
    syncDirectSlider('sl-water-diffusion', 'val-water-diffusion', envParams.waterDiffusion, v => v.toFixed(2));
    syncDirectSlider('sl-water-intensity', 'val-water-intensity', envParams.waterIntensity, v => v.toFixed(2));
    syncDirectSlider('sl-water-scale', 'val-water-scale', envParams.waterScale, v => v.toFixed(1));
    syncDirectSlider('sl-water-contrast', 'val-water-contrast', envParams.waterContrast, v => v.toFixed(1));

    // Play/Pause button
    let btnPlay = document.getElementById('btn-play-pause');
    if (btnPlay) {
        btnPlay.addEventListener('click', () => {
            simIsPaused = !simIsPaused;
            btnPlay.innerHTML = simIsPaused ? '▶ Play' : '⏸ Pause';
            btnPlay.classList.toggle('btn-secondary', simIsPaused);
            btnPlay.classList.toggle('btn-primary', !simIsPaused);
            syncSpeedControls();
        });
    }

    // Step button
    let btnStep = document.getElementById('btn-step');
    if (btnStep) {
        btnStep.addEventListener('click', () => {
            stepSimulation();
            if (btnPlay) {
                btnPlay.innerHTML = '▶ Play';
                btnPlay.classList.add('btn-secondary');
                btnPlay.classList.remove('btn-primary');
            }
            syncSpeedControls();
        });
    }

    // ── Phase 2: Test Chain Button ──────────────────────────────────────────
    let btnTestChain = document.getElementById('btn-test-chain');
    if (btnTestChain) {
        btnTestChain.addEventListener('click', () => {
            spawnTestChain();
            selectedNode = null;
            nodeRecorder.clear();
            // Reset camera to center on chain
            camZoom = 1.0;
            camX = width / 2 - (WORLD_W / 2) * camZoom;
            camY = height / 2 - (WORLD_H / 2) * camZoom;
        });
    }

    // ── Phase 2: Reset Button ───────────────────────────────────────────────
    let btnReset = document.getElementById('btn-reset');
    if (btnReset) {
        btnReset.addEventListener('click', () => {
            nextNodeId = 1;
            selectedNode = null;
            nodeRecorder.clear();
            initSimulation();
        });
    }

    // ── Sidebar Seed Spawning & Management Suite ──
    let btnSidebarSpawnSelected = document.getElementById('btn-sidebar-spawn-selected');
    if (btnSidebarSpawnSelected) {
        btnSidebarSpawnSelected.addEventListener('click', () => {
            let countInput = document.getElementById('input-sidebar-spawn-count');
            let count = countInput ? Math.max(1, parseInt(countInput.value) || 1) : 1;
            spawnSelectedSeeds(count, false);
            btnSidebarSpawnSelected.textContent = `Spawned (${count}) 🌱`;
            setTimeout(() => {
                btnSidebarSpawnSelected.textContent = '🌱 Spawn Selected';
            }, 1000);
        });
    }

    let btnSidebarSpawnRandom = document.getElementById('btn-sidebar-spawn-random');
    if (btnSidebarSpawnRandom) {
        btnSidebarSpawnRandom.addEventListener('click', () => {
            let countInput = document.getElementById('input-sidebar-random-count');
            let count = countInput ? Math.max(1, parseInt(countInput.value) || 1) : 5;
            spawnRandomSeeds(count);
            btnSidebarSpawnRandom.textContent = `Added (${count}) 🎲`;
            setTimeout(() => {
                btnSidebarSpawnRandom.textContent = '🎲 Add Random Seeds';
            }, 1000);
        });
    }

    let btnSidebarClearSeeds = document.getElementById('btn-sidebar-clear-seeds');
    if (btnSidebarClearSeeds) {
        btnSidebarClearSeeds.addEventListener('click', () => {
            clearAllSeeds(true);
            btnSidebarClearSeeds.textContent = 'Cleared 🧹';
            setTimeout(() => {
                btnSidebarClearSeeds.textContent = '🧹 Clear Seeds';
            }, 1000);
        });
    }

    let btnSidebarClearAll = document.getElementById('btn-sidebar-clear-all');
    if (btnSidebarClearAll) {
        btnSidebarClearAll.addEventListener('click', () => {
            clearAllNodes();
            btnSidebarClearAll.textContent = 'Emptied 🗑️';
            setTimeout(() => {
                btnSidebarClearAll.textContent = '🗑️ Clear All';
            }, 1000);
        });
    }

    // ── Floating Window & Top Speed Controls ────────────────────────────────
    let floatWindow = document.getElementById('node-floating-window');
    let floatHeader = document.getElementById('floating-window-header');
    if (floatWindow && floatHeader) {
        makeElementDraggable(floatWindow, floatHeader);
    }

    let btnPin = document.getElementById('btn-floating-pin');
    if (btnPin) {
        btnPin.addEventListener('click', () => {
            isInspectorPinned = !isInspectorPinned;
            btnPin.classList.toggle('active', isInspectorPinned);
        });
    }

    let btnClose = document.getElementById('btn-floating-close');
    if (btnClose) {
        btnClose.addEventListener('click', () => {
            isInspectorPinned = false;
            selectedNode = null;
            if (btnPin) btnPin.classList.remove('active');
            if (floatWindow) floatWindow.classList.add('hidden');
        });
    }

    // ── Inspector Sub-Tab Navigation (Metrics vs Decision Debugger) ──
    activeInspectorTab = 'metrics';
    let btnInspMetrics = document.getElementById('btn-insp-tab-metrics');
    let btnInspDebugger = document.getElementById('btn-insp-tab-debugger');
    if (btnInspMetrics && btnInspDebugger) {
        btnInspMetrics.addEventListener('click', () => {
            activeInspectorTab = 'metrics';
            btnInspMetrics.classList.add('active');
            btnInspDebugger.classList.remove('active');
            updateInspector();
        });
        btnInspDebugger.addEventListener('click', () => {
            activeInspectorTab = 'debugger';
            btnInspDebugger.classList.add('active');
            btnInspMetrics.classList.remove('active');
            updateInspector();
        });
    }

    let speedBtns = document.querySelectorAll('.speed-btn');
    speedBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            speedBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            let val = parseFloat(btn.getAttribute('data-speed'));
            if (val === 0) {
                simIsPaused = true;
            } else {
                simIsPaused = false;
                simSpeedMultiplier = val;
            }

            // Sync with sidebar Play/Pause button
            if (btnPlay) {
                btnPlay.innerHTML = simIsPaused ? '▶ Play' : '⏸ Pause';
                btnPlay.classList.toggle('btn-secondary', simIsPaused);
                btnPlay.classList.toggle('btn-primary', !simIsPaused);
            }
        });
    });

    // ── Interactive Tools Mode Switching ────────────────────────────────────
    let btnSelect = document.getElementById('btn-tool-select');
    let btnCreate = document.getElementById('btn-tool-create');
    let btnDelete = document.getElementById('btn-tool-delete');
    let creatorPanel = document.getElementById('creator-panel');

    function setToolMode(mode) {
        currentToolMode = mode;

        // Reset creation state if switching away or to
        creationState = 'idle';
        newlyCreatedNode = null;

        // Toggle button states
        if (btnSelect) btnSelect.classList.toggle('btn-active', mode === 'select');
        if (btnCreate) btnCreate.classList.toggle('btn-active', mode === 'create');
        if (btnDelete) btnDelete.classList.toggle('btn-active', mode === 'delete');

        // Toggle panel visibility
        if (creatorPanel) {
            if (mode === 'create') {
                creatorPanel.classList.remove('hidden');
            } else {
                creatorPanel.classList.add('hidden');
            }
        }
    }

    if (btnSelect) btnSelect.addEventListener('click', () => setToolMode('select'));
    if (btnCreate) btnCreate.addEventListener('click', () => setToolMode('create'));
    if (btnDelete) btnDelete.addEventListener('click', () => setToolMode('delete'));

    // Creator Sliders binding
    function bindCreatorSlider(id, valId, formatDec = 0) {
        let sl = document.getElementById(id);
        let lbl = document.getElementById(valId);
        if (!sl || !lbl) return;
        sl.addEventListener('input', () => {
            lbl.textContent = nf(parseFloat(sl.value), 1, formatDec);
        });
    }

    bindCreatorSlider('sl-c-size', 'val-c-size', 0);
    bindCreatorSlider('sl-c-water', 'val-c-water', 1);
    bindCreatorSlider('sl-c-sugar', 'val-c-sugar', 1);

    // Trait Sliders binding
    let traitSliders = document.querySelectorAll('.trait-editor-slider');
    let traitLabels = [
        document.getElementById('val-t-photo'),
        document.getElementById('val-t-vasc'),
        document.getElementById('val-t-motile'),
        document.getElementById('val-t-defense'),
        document.getElementById('val-t-storage'),
        document.getElementById('val-t-root'),
        document.getElementById('val-t-struct'),
        document.getElementById('val-t-sense')
    ];

    traitSliders.forEach(slider => {
        let idx = parseInt(slider.getAttribute('data-idx'));
        let lbl = traitLabels[idx];
        slider.addEventListener('input', () => {
            if (lbl) lbl.textContent = nf(parseFloat(slider.value), 1, 2);
        });
    });

    // Preset traits
    function applyPresetTraits(presetArr) {
        traitSliders.forEach(slider => {
            let idx = parseInt(slider.getAttribute('data-idx'));
            slider.value = presetArr[idx];
            let lbl = traitLabels[idx];
            if (lbl) lbl.textContent = nf(presetArr[idx], 1, 2);
        });
    }

    let btnLeafPreset = document.getElementById('btn-preset-leaf');
    if (btnLeafPreset) {
        btnLeafPreset.addEventListener('click', () => {
            applyPresetTraits([0.70, 0.10, 0.0, 0.0, 0.05, 0.00, 0.05, 0.05]);
        });
    }
    let btnRootPreset = document.getElementById('btn-preset-root');
    if (btnRootPreset) {
        btnRootPreset.addEventListener('click', () => {
            applyPresetTraits([0.05, 0.05, 0.0, 0.0, 0.1, 0.70, 0.1, 0.0]);
        });
    }
    let btnBranchPreset = document.getElementById('btn-preset-branch') || document.getElementById('btn-preset-vasc');
    if (btnBranchPreset) {
        btnBranchPreset.addEventListener('click', () => {
            applyPresetTraits([0.05, 0.70, 0.0, 0.0, 0.10, 0.05, 0.05, 0.05]);
        });
    }

    // ── Evolution & Mutation Controls ─────────────────────────────────────────
    let toggleMut = document.getElementById('toggle-mutation');
    if (toggleMut) {
        toggleMut.addEventListener('click', () => {
            if (typeof MutationEngine !== 'undefined') {
                MutationEngine.config.enabled = !MutationEngine.config.enabled;
                toggleMut.innerText = MutationEngine.config.enabled ? 'ON' : 'OFF';
                toggleMut.classList.toggle('on', MutationEngine.config.enabled);
                saveSidebarSettings();
            }
        });
    }

    let slMutRate = document.getElementById('sl-mut-rate');
    let lblMutRate = document.getElementById('val-mut-rate');
    if (slMutRate && lblMutRate) {
        slMutRate.addEventListener('input', () => {
            let val = parseInt(slMutRate.value);
            lblMutRate.textContent = `${val}%`;
            if (typeof MutationEngine !== 'undefined') {
                MutationEngine.config.mutationRate = val / 100.0;
            }
            saveSidebarSettings();
        });
    }

    let slTraitDrift = document.getElementById('sl-mut-trait-drift');
    let lblTraitDrift = document.getElementById('val-mut-trait-drift');
    if (slTraitDrift && lblTraitDrift) {
        slTraitDrift.addEventListener('input', () => {
            let val = parseFloat(slTraitDrift.value);
            lblTraitDrift.textContent = val.toFixed(2);
            if (typeof MutationEngine !== 'undefined') {
                MutationEngine.config.traitDriftRate = val;
            }
            saveSidebarSettings();
        });
    }

    let slRuleChance = document.getElementById('sl-mut-rule-chance');
    let lblRuleChance = document.getElementById('val-mut-rule-chance');
    if (slRuleChance && lblRuleChance) {
        slRuleChance.addEventListener('input', () => {
            let val = parseInt(slRuleChance.value);
            lblRuleChance.textContent = `${val}%`;
            if (typeof MutationEngine !== 'undefined') {
                MutationEngine.config.ruleMutationChance = val / 100.0;
            }
            saveSidebarSettings();
        });
    }

    let slLifespan = document.getElementById('sl-mut-lifespan');
    let lblLifespan = document.getElementById('val-mut-lifespan');
    if (slLifespan && lblLifespan) {
        slLifespan.addEventListener('input', () => {
            let val = parseInt(slLifespan.value);
            lblLifespan.textContent = val.toLocaleString();
            Genome.prototype.maxAge = val;
            if (typeof MutationEngine !== 'undefined') {
                MutationEngine.config.baseLifespan = val;
            }
            saveSidebarSettings();
        });
    }

    // Sync initial mutation state to DOM
    if (typeof MutationEngine !== 'undefined' && MutationEngine.config) {
        if (toggleMut) {
            toggleMut.innerText = MutationEngine.config.enabled ? 'ON' : 'OFF';
            toggleMut.classList.toggle('on', MutationEngine.config.enabled);
        }
        if (slMutRate && lblMutRate) {
            slMutRate.value = Math.round(MutationEngine.config.mutationRate * 100);
            lblMutRate.textContent = `${slMutRate.value}%`;
        }
        if (slTraitDrift && lblTraitDrift) {
            slTraitDrift.value = MutationEngine.config.traitDriftRate;
            lblTraitDrift.textContent = MutationEngine.config.traitDriftRate.toFixed(2);
        }
        if (slRuleChance && lblRuleChance) {
            slRuleChance.value = Math.round(MutationEngine.config.ruleMutationChance * 100);
            lblRuleChance.textContent = `${slRuleChance.value}%`;
        }
        if (slLifespan && lblLifespan) {
            let curLifespan = (typeof MutationEngine.config.baseLifespan === 'number') ? MutationEngine.config.baseLifespan : 25000;
            slLifespan.value = curLifespan;
            lblLifespan.textContent = curLifespan.toLocaleString();
        }
    }
}

function syncSpeedControls() {
    let speedBtns = document.querySelectorAll('.speed-btn');
    speedBtns.forEach(btn => {
        let val = parseFloat(btn.getAttribute('data-speed'));
        if (simIsPaused) {
            btn.classList.toggle('active', val === 0);
        } else {
            btn.classList.toggle('active', val === simSpeedMultiplier);
        }
    });
}

function renderMetricsView(n) {
    let maxTrait = 0;
    let domIdx = 0;
    let traitNames = ['Photo', 'Branch', 'Motile', 'Defense', 'Storage', 'Root', 'Seed', 'Sensing'];
    for (let i = 0; i < 8; i++) {
        if (n.traits[i] > maxTrait) {
            maxTrait = n.traits[i];
            domIdx = i;
        }
    }

    let domName = traitNames[domIdx];

    let html = `
        <div class="inspector-header" style="margin-top:0; border-top:none; border-bottom:1px dashed rgba(255,255,255,0.06); padding-bottom:6px; margin-bottom:10px;">
            <span class="inspector-badge" style="background: ${n.alive ? 'rgba(56, 189, 248, 0.15)' : 'rgba(255,255,255,0.05)'}; color: ${n.alive ? 'var(--accent)' : 'var(--text-muted)'}">${n.alive ? domName : 'DEAD'}</span>
            <span style="font-size:0.75rem; color:var(--text-muted)">DOMINANT TRAIT</span>
        </div>
        <div class="inspector-metrics">
            <div class="metric-card">
                <span class="metric-label">Age</span>
                <span class="metric-value">${n.age}</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Size</span>
                <span class="metric-value">${nf(n.size, 1, 1)}</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Water</span>
                <span class="metric-value">${nf(n.water, 1, 1)} / ${nf(n.getWaterCapacity(), 1, 0)}</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Ψ Water</span>
                <span class="metric-value" style="color: hsl(${210}, 80%, ${50 + n.getWaterPotential() * 30}%)">${nf(n.getWaterPotential(), 1, 3)}</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Sugar</span>
                <span class="metric-value">${nf(n.sugar, 1, 1)} / ${nf(n.getSugarCapacity(), 1, 0)}</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Ψ Sugar</span>
                <span class="metric-value" style="color: hsl(${40}, 80%, ${50 + n.getSugarPotential() * 30}%)">${nf(n.getSugarPotential(), 1, 3)}</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Turgor</span>
                <span class="metric-value">${nf(n.turgor * 100, 1, 0)}%</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Total Stress</span>
                <span class="metric-value" style="color: ${n.stress > 0.5 ? 'var(--red, #ef4444)' : 'inherit'}">${nf(n.stress * 100, 1, 0)}%</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Physical Stress</span>
                <span class="metric-value" style="color: ${(n.physicalStress || 0) > 0.35 ? '#f59e0b' : 'inherit'}">${nf((n.physicalStress || 0) * 100, 1, 0)}%</span>
            </div>
            <div class="metric-card">
                <span class="metric-label">Crowding Density</span>
                <span class="metric-value" style="color: ${(n.crowdingDensity || 0) > 0.4 ? '#f59e0b' : 'inherit'}">${nf((n.crowdingDensity || 0) * 100, 1, 0)}%</span>
            </div>
        </div>
    `;

    if (n.alive) {
        html += `
        <div class="flow-section" style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;">
            <h4 style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">Resource Flow</h4>
            <div class="inspector-metrics">
                <div class="metric-card">
                    <span class="metric-label">💧 Transpiration</span>
                    <span class="metric-value" style="color: #60a5fa">${nf(n.transpirationLoss, 1, 3)}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">💧 Water Δ</span>
                    <span class="metric-value" style="color: ${n.waterDelta >= 0 ? '#34d399' : '#ef4444'}">${n.waterDelta >= 0 ? '+' : ''}${nf(n.waterDelta, 1, 3)}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">🍬 Sugar Δ</span>
                    <span class="metric-value" style="color: ${n.sugarDelta >= 0 ? '#34d399' : '#ef4444'}">${n.sugarDelta >= 0 ? '+' : ''}${nf(n.sugarDelta, 1, 3)}</span>
                </div>
        `;

        if (n.parentNode && !n.isDetached) {
            html += `
                <div class="metric-card">
                    <span class="metric-label">🔗 Connector</span>
                    <span class="metric-value">${nf(n.connector.thickness, 1, 2)}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">💧 Water Flow</span>
                    <span class="metric-value">${nf(n.connector_waterFlow, 1, 3)}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">🍬 Sugar Flow</span>
                    <span class="metric-value">${nf(n.connector_sugarFlow, 1, 3)}</span>
                </div>
            `;
        }

        html += `</div></div>`;

        // ── Meristemic Growth Section ──
        let meristemStatusText = "None";
        let progressPercent = "0%";
        let hasActiveGrowth = n.meristemBuildProgress > 0 && n.activeBuildSlot !== undefined;
        if (hasActiveGrowth) {
            meristemStatusText = `Slot #${n.activeBuildSlot}`;
            progressPercent = `${nf(n.meristemBuildProgress * 100, 1, 0)}%`;
        }

        let totalSlots = (typeof n.getMeristemSlots === 'function') ? n.getMeristemSlots() : 6;
        let openSlotsCount = 0;
        let clockLabels = ["6 o'clock", "8 o'clock", "10 o'clock", "12 o'clock", "2 o'clock", "4 o'clock"];
        let slotItemsHtml = '';
        for (let s = 0; s < totalSlots; s++) {
            let isParent = (s === n.parentSlotIndex);
            let child = n.occupiedSlots ? n.occupiedSlots[s] : null;
            let isBuildingThis = (n.activeBuildSlot === s && n.meristemBuildProgress > 0);
            let statusText = '';
            let statusColor = 'var(--text-muted)';
            let clockDesc = clockLabels[s] || `${s * 60}°`;

            if (isParent) {
                statusText = `🔗 Parent (${n.parentNode ? 'Node #' + n.parentNode.id : 'Root'})`;
                statusColor = '#60a5fa';
            } else if (child && child.alive) {
                let typeLabel = (child.traits[6] > 0.4) ? 'Seed' : (child.traits[0] > 0.4 ? 'Leaf' : (child.traits[5] > 0.4 ? 'Root' : 'Branch'));
                statusText = `🟢 Child #${child.id} (${typeLabel})`;
                statusColor = '#34d399';
            } else if (isBuildingThis) {
                statusText = `🏗️ Building (${Math.round(n.meristemBuildProgress * 100)}%)`;
                statusColor = '#f59e0b';
            } else if (n.firedSlots && n.firedSlots[s]) {
                statusText = `🔒 Spent`;
                statusColor = 'rgba(255,255,255,0.4)';
            } else {
                openSlotsCount++;
                statusText = `✨ Open`;
                statusColor = '#facc15';
            }

            slotItemsHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.66rem; padding: 2px 4px; background: rgba(255,255,255,0.02); border-radius: 3px; margin-bottom: 2px;">
                    <span style="font-weight:600; color:var(--text-muted);">Slot #${s} <span style="font-weight:400; font-size:0.58rem; opacity:0.75; color:var(--text-muted);">(${clockDesc})</span></span>
                    <span style="color:${statusColor}; font-weight: 500;">${statusText}</span>
                </div>
            `;
        }

        html += `
        <div class="meristem-section" style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                <h4 style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin:0;">Radial Meristem Slots</h4>
                <span style="font-size:0.65rem; color:${openSlotsCount > 0 ? 'var(--accent)' : 'var(--text-muted)'}; font-weight:600;">${openSlotsCount} Open / ${n.parentSlotIndex !== null ? totalSlots - 1 : totalSlots} Usable</span>
            </div>
            <div class="inspector-metrics" style="margin-bottom: 8px;">
                <div class="metric-card">
                    <span class="metric-label">Active Bud</span>
                    <span class="metric-value" style="color: ${hasActiveGrowth ? 'var(--accent)' : 'var(--text-muted)'}">${meristemStatusText}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">Build Progress</span>
                    <span class="metric-value" style="color: ${hasActiveGrowth ? 'var(--green)' : 'var(--text-muted)'}">${progressPercent}</span>
                </div>
            </div>
            ${hasActiveGrowth ? `
            <div style="margin-top:4px; margin-bottom:8px; background: rgba(255,255,255,0.03); border-radius: 4px; height: 6px; overflow: hidden; border: 1px solid rgba(255,255,255,0.05);">
                <div style="background: var(--green); width: ${n.meristemBuildProgress * 100}%; height: 100%; transition: width 0.1s ease-out;"></div>
            </div>
            ` : ''}
            <div class="slot-breakdown-list" style="margin-top: 4px;">
                ${slotItemsHtml}
            </div>
        </div>
        `;
    } else {
        html += `
        <div class="flow-section" style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;">
            <h4 style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">Decomposition</h4>
            <div class="inspector-metrics">
                <div class="metric-card">
                    <span class="metric-label">Progress</span>
                    <span class="metric-value">${nf(n.decompositionProgress * 100, 1, 0)}%</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">Water Left</span>
                    <span class="metric-value">${nf(n.water, 1, 1)}</span>
                </div>
                <div class="metric-card">
                    <span class="metric-label">Sugar Left</span>
                    <span class="metric-value">${nf(n.sugar, 1, 1)}</span>
                </div>
            </div>
        </div>
        `;
    }

    html += `
        <div class="traits-section" style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;">
            <h4 style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">Traits Matrix</h4>
            <div class="traits-grid">
    `;

    for (let i = 0; i < 8; i++) {
        let val = n.traits[i];
        if (val > 0.01) {
            let tc = TRAIT_COLORS[i];
            html += `
                <div class="trait-row">
                    <span class="trait-label" style="width: 70px;">${traitNames[i]}</span>
                    <div class="trait-bar-container">
                        <div class="trait-bar" style="width: ${val * 100}%; background: rgb(${tc[0]}, ${tc[1]}, ${tc[2]});"></div>
                    </div>
                    <span class="trait-val" style="width: 30px;">${nf(val, 1, 2)}</span>
                </div>
            `;
        }
    }

    html += `</div></div>`;

    // ── 8-Signal Received Matrix ──
    if (n.alive && n.receivedSignals) {
        let hasSignals = false;
        for (let i = 0; i < 8; i++) {
            if (n.receivedSignals[i] > 0.005) { hasSignals = true; break; }
        }

        html += `
            <div class="signals-section" style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                    <h4 style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin:0;">Signals (Received)</h4>
                    <span style="font-size:0.65rem; color:var(--text-muted);">From Network</span>
                </div>
                <div class="traits-grid">
        `;

        if (hasSignals) {
            for (let i = 0; i < 8; i++) {
                let sVal = n.receivedSignals[i];
                if (sVal > 0.005) {
                    let tc = (typeof SIGNAL_COLORS !== 'undefined') ? SIGNAL_COLORS[i] : TRAIT_COLORS[i];
                    html += `
                        <div class="trait-row">
                            <span class="trait-label" style="width: 70px;">${traitNames[i]}</span>
                            <div class="trait-bar-container">
                                <div class="trait-bar" style="width: ${Math.min(100, sVal * 100)}%; background: rgb(${tc[0]}, ${tc[1]}, ${tc[2]}); box-shadow: 0 0 6px rgba(${tc[0]}, ${tc[1]}, ${tc[2]}, 0.4);"></div>
                            </div>
                            <span class="trait-val" style="width: 30px;">${nf(sVal, 1, 2)}</span>
                        </div>
                    `;
                }
            }
        } else {
            html += `<div style="font-size:0.7rem; color:var(--text-muted); padding:4px 0; font-style:italic;">No signals received yet</div>`;
        }

        html += `</div></div>`;
    }

    // ── Genetic Mutations History Section ──
    let mutLogs = (n.mutationLog && n.mutationLog.length > 0)
        ? n.mutationLog
        : ((n.genome && n.genome.mutationLog && n.genome.mutationLog.length > 0) ? n.genome.mutationLog : ['🌱 Lineage Origin Baseline']);

    html += `
        <div class="mutation-log-section" style="margin-top: 10px; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                <h4 style="font-size: 0.75rem; text-transform: uppercase; color: var(--text-muted); margin:0;">🧬 Genetic Mutations</h4>
                <span style="font-size:0.65rem; color:#c084fc; font-weight:600;">Gen ${n.generation || 1}</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:4px;">
    `;
    for (let logEntry of mutLogs) {
        html += `
            <div style="font-size:0.68rem; color:var(--text-main); background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:4px 8px; border-radius:4px; line-height:1.3; font-family:var(--font-sans);">
                ${logEntry}
            </div>
        `;
    }
    html += `</div></div>`;

    return html;
}

function renderDecisionDebugger(n) {
    let dec = n.lastDecision;
    let html = '';

    if (!dec) {
        return `
            <div style="text-align:center; padding:24px 10px; color:var(--text-muted); font-size:0.72rem; line-height:1.5;">
                <div style="font-size:1.6rem; margin-bottom:8px;">🧠</div>
                <strong style="color:var(--text-main);">Recording Decisions for Node #${n.id}...</strong><br>
                <span>Live telemetry will update automatically on the next simulation tick.</span>
            </div>
        `;
    }

    // ── 1. Real-Time Intention & State Card ──
    html += `
        <div class="debug-intention-card">
            <div class="debug-intention-badge">
                <span>${dec.intention || '🌿 Active State'}</span>
            </div>
            <div class="debug-intention-sub">
                Tick #${dec.tick} · Turgor: ${(dec.metabolism && dec.metabolism.turgor ? dec.metabolism.turgor * 100 : 0).toFixed(0)}% · Stress: ${(dec.metabolism && dec.metabolism.stress ? dec.metabolism.stress * 100 : 0).toFixed(0)}%
            </div>
        </div>
    `;

    // ── 2. Live Rule Reasoner (Condition-by-Condition Checklist) ──
    html += `
        <div style="margin-top: 4px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                <h4 style="font-size: 0.72rem; text-transform: uppercase; color: var(--text-muted); margin:0;">🔬 Genetic Rules Reasoner</h4>
                <span style="font-size:0.62rem; color:var(--text-muted);">${dec.rules ? dec.rules.length : 0} Rules</span>
            </div>
    `;

    if (dec.rules && dec.rules.length > 0) {
        dec.rules.forEach((r, idx) => {
            let isFired = (dec.firedRuleIndex === idx);
            let badgeText = '⏸️ Inactive';
            let badgeClass = 'blocked';
            let badgeTitle = 'Conditions not met';

            if (r.passed) {
                if (isFired) {
                    badgeText = '⚡ Executed';
                    badgeClass = 'fired';
                    badgeTitle = 'Action triggered on this tick';
                } else if (dec.firedRuleIndex !== undefined && dec.firedRuleIndex !== null && dec.firedRuleIndex !== idx) {
                    badgeText = '✓ Ready';
                    badgeClass = 'ready';
                    badgeTitle = `Conditions met, but Rule #${dec.firedRuleIndex + 1} was prioritized first`;
                } else if (dec.meristem && dec.meristem.isBuilding) {
                    badgeText = '🏗️ Building';
                    badgeClass = 'ready';
                    badgeTitle = `Node is currently busy constructing a bud at slot #${dec.meristem.activeSlot} (${Math.round(dec.meristem.progress * 100)}%)`;
                } else if (n) {
                    let totalSlots = (typeof n.getMeristemSlots === 'function') ? n.getMeristemSlots() : 6;
                    let openSlots = [];
                    for (let s = 0; s < totalSlots; s++) {
                        if (s !== n.parentSlotIndex && (!n.occupiedSlots || !n.occupiedSlots[s]) && (!n.firedSlots || !n.firedSlots[s])) {
                            openSlots.push(s);
                        }
                    }
                    if (openSlots.length === 0) {
                        badgeText = '🔒 Slots Full';
                        badgeClass = 'blocked';
                        badgeTitle = 'Conditions met, but all growth slots on this node have already fired or are occupied';
                    } else if (dec.meristem && !dec.meristem.isMature) {
                        badgeText = '🌱 Maturing';
                        badgeClass = 'ready';
                        badgeTitle = `Conditions met, waiting for node size to reach maturity (${Math.round((dec.meristem.maturityFraction || 0) * 100)}%)`;
                    } else {
                        badgeText = '✓ Ready';
                        badgeClass = 'ready';
                        badgeTitle = 'Conditions met (ready in standby)';
                    }
                } else {
                    badgeText = '✓ Ready';
                    badgeClass = 'ready';
                    badgeTitle = 'Conditions met';
                }
            }

            html += `
                <div class="debug-rule-card ${isFired ? 'fired' : ''}">
                    <div class="debug-rule-header">
                        <span class="debug-rule-title">Rule #${idx + 1}</span>
                        <span class="debug-rule-status-badge ${badgeClass}" title="${badgeTitle}">
                            ${badgeText}
                        </span>
                    </div>
                    <div class="debug-cond-list">
            `;

            (r.conditions || []).forEach(c => {
                let statusIcon = c.passed ? '✅ TRUE' : '❌ FALSE';
                let statusClass = c.passed ? 'debug-cond-passed' : 'debug-cond-failed';
                html += `
                    <div class="debug-cond-row">
                        <span style="color:var(--text-main); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:200px;" title="${c.text}">${c.text}</span>
                        <span class="${statusClass}">${statusIcon}</span>
                    </div>
                `;
            });

            html += `
                    </div>
                    <div class="debug-rule-action">
                        ↳ Action: ${r.actionDescription}
                    </div>
                </div>
            `;
        });
    } else {
        html += `<div style="font-size:0.68rem; color:var(--text-muted); font-style:italic;">No instruction rules compiled in genome.</div>`;
    }
    html += `</div>`;

    // ── 3. Real-Time Resource Flows & Cash Flow Balance ──
    if (dec.metabolism) {
        let meta = dec.metabolism;
        html += `
            <div style="margin-top: 6px;">
                <h4 style="font-size: 0.72rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">⚖️ Resource Balance / Tick</h4>
                <div class="inspector-metrics" style="grid-template-columns: 1fr 1fr;">
                    <div class="metric-card">
                        <span class="metric-label">🍃 Photosynthesis</span>
                        <span class="metric-value" style="color: #34d399">+${nf(meta.photoProduced || 0, 1, 3)}</span>
                    </div>
                    <div class="metric-card">
                        <span class="metric-label">💧 Root Intake</span>
                        <span class="metric-value" style="color: #60a5fa">+${nf(meta.waterGathered || 0, 1, 3)}</span>
                    </div>
                    <div class="metric-card">
                        <span class="metric-label">🔥 Respiration</span>
                        <span class="metric-value" style="color: #f87171">-${nf(meta.respCost || 0, 1, 3)}</span>
                    </div>
                    <div class="metric-card">
                        <span class="metric-label">💨 Transpiration</span>
                        <span class="metric-value" style="color: #93c5fd">-${nf(meta.transpirationLoss || 0, 1, 3)}</span>
                    </div>
                </div>
            </div>
        `;
    }

    // ── 4. Growth & Reproduction Diagnostics ──
    html += `
        <div style="margin-top: 6px;">
            <h4 style="font-size: 0.72rem; text-transform: uppercase; color: var(--text-muted); margin-bottom: 6px;">🌱 Growth & Meristem Status</h4>
            <div class="inspector-metrics">
                <div class="metric-card" style="grid-column: span 2;">
                    <span class="metric-label">Tissue Growth</span>
                    <span class="metric-value" style="font-size:0.68rem; color:var(--text-main);">${dec.growth ? dec.growth.statusText : 'Idle'}</span>
                </div>
                <div class="metric-card" style="grid-column: span 2;">
                    <span class="metric-label">Meristem Budding</span>
                    <span class="metric-value" style="font-size:0.68rem; color:${dec.meristem && dec.meristem.isBuilding ? 'var(--accent)' : 'var(--text-muted)'}">${dec.meristem ? dec.meristem.statusText : 'Idle'}</span>
                </div>
            </div>
        </div>
    `;

    // ── 5. Chronological Decision & Event Log ──
    html += `
        <div style="margin-top: 6px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                <h4 style="font-size: 0.72rem; text-transform: uppercase; color: var(--text-muted); margin:0;">📜 Decision History</h4>
                <span style="font-size:0.62rem; color:var(--text-muted);">${n.decisionLog ? n.decisionLog.length : 0} samples</span>
            </div>
            <div style="display:flex; flex-direction:column-reverse; gap:4px; max-height:140px; overflow-y:auto; padding-right:2px;">
    `;

    if (n.decisionLog && n.decisionLog.length > 0) {
        n.decisionLog.slice(-20).forEach(entry => {
            let eventText = (entry.events && entry.events.length > 0) ? ` · ${entry.events.join(', ')}` : '';
            html += `
                <div class="debug-timeline-item">
                    <span style="color:var(--accent); font-weight:600;">#${entry.tick}</span>
                    <span style="color:var(--text-main);">${entry.intention || 'Physiological tick'}${eventText}</span>
                </div>
            `;
        });
    } else {
        html += `<div style="font-size:0.65rem; color:var(--text-muted); font-style:italic;">No recorded events yet</div>`;
    }

    html += `</div></div>`;

    return html;
}

function updateInspector() {
    let windowEl = document.getElementById('node-floating-window');
    let contentEl = document.getElementById('node-floating-content');
    if (!windowEl || !contentEl) return;

    let n = selectedNode;

    // If not selected but pinned, show pinned target
    if (!n && isInspectorPinned && lastSelectedNode) {
        n = lastSelectedNode;
    }

    if (n) {
        lastSelectedNode = n;
    }

    // Hide if nothing to show
    if (!n) {
        windowEl.classList.add('hidden');
        return;
    }

    windowEl.classList.remove('hidden');

    let titleEl = document.getElementById('floating-title');
    if (titleEl) {
        titleEl.textContent = `Node #${n.id}`;
    }

    if (activeInspectorTab === 'debugger') {
        contentEl.innerHTML = renderDecisionDebugger(n);
    } else {
        contentEl.innerHTML = renderMetricsView(n);
    }
}

function updateHUD() {
    let elFps = document.getElementById('val-fps');
    let elTick = document.getElementById('val-tick');
    let elNodes = document.getElementById('val-nodes');

    if (elFps) elFps.innerText = floor(frameRate());
    if (elTick) elTick.innerText = simTickCount;
    if (elNodes) elNodes.innerText = totalNodes;

    // Time of day label logic mapped from app.js drawHUD
    let elDayTime = document.getElementById('val-daytime');
    let elDaylight = document.getElementById('val-daylight');
    if (elDayTime && elDaylight) {
        let dl = daylightLevel();
        let labels = ['Night', 'Sunrise', 'Day', 'Sunset', 'Night'];
        let phase = floor(dayTime * 4.5);
        let label = labels[min(phase, 4)];

        elDayTime.innerText = label;
        elDaylight.innerText = nf(dl * 100, 0, 0) + '%';
    }

    updateInspector();

    // ── Tree of Species: Real-time live synchronization if window is visible ──
    let treeWin = document.getElementById('species-tree-window');
    if (treeWin && !treeWin.classList.contains('hidden') && simTickCount % 15 === 0) {
        if (typeof SpeciesRegistry !== 'undefined') {
            let treeCanvas = document.getElementById('species-tree-canvas');
            if (treeCanvas) {
                SpeciesRegistry.updateCanvasView();
            } else {
                let treeContent = document.getElementById('species-tree-content');
                if (treeContent) SpeciesRegistry.renderWorkspace(treeContent);
            }
        }
    }

    // ── Node Graph: render ───────────────────────────────────────────────────
    renderNodeGraph();
}
