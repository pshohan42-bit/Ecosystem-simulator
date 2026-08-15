// species_tree.js
// ─────────────────────────────────────────────────────────────────────────────
// Tree of Species & Phylogenetic Lineage Registry
// Minimalist, Compact Deterministic Cladogram with Glowing Dots,
// 100% Real-Time Live Population Dashboard, and On-Demand Clade Inspection.
// ─────────────────────────────────────────────────────────────────────────────

const SpeciesRegistry = {
    // Master registry map: speciesId -> Clade Object
    clades: new Map(),

    // Visual icons for known root species
    speciesIcons: {
        'seed1': '🌰',
        'desert_succulent': '🌵',
        'canopy_tree': '🌳',
        'deep_taproot': '🥕',
        'explosive_weed': '🌾',
        'creeping_liana': '🌿'
    },

    speciesDisplayNames: {
        'seed1': 'Seed-1 (Pioneer Seed)',
        'desert_succulent': 'Arid Succulent Seed',
        'canopy_tree': 'Canopy Sun-Seeker',
        'deep_taproot': 'Deep Taproot Forager',
        'explosive_weed': 'Sporeburst Pioneer',
        'creeping_liana': 'Creeping Tendril Vine'
    },

    // Trait Colors: [Photo, Branch, Motile, Defense, Storage, Root, Seed, Sensing]
    traitColors: [
        '#22c55e', // Photo: green
        '#b45309', // Branch: brown
        '#a855f7', // Motile: purple
        '#ef4444', // Defense: red
        '#06b6d4', // Storage: cyan
        '#3b82f6', // Root: blue
        '#ec4899', // Seed: pink
        '#eab308'  // Sensing: yellow
    ],

    traitNames: ['Photo', 'Branch', 'Motile', 'Defense', 'Storage', 'Root', 'Seed', 'Sensing'],

    // UI & Canvas camera state
    uiState: {
        activeFilter: 'all', // 'all', 'living', 'extinct'
        searchQuery: '',
        selectedCladeId: null,
        hoveredCladeId: null,
        // Canvas camera
        camX: 0,
        camY: 30,
        zoom: 1.0,
        isPanning: false,
        lastMouseX: 0,
        lastMouseY: 0
    },

    // Compact Tree Layout Nodes Map: cladeId -> { x, y, clade, radius }
    treeLayoutNodes: new Map(),
    layoutDirty: true,
    animFrameId: null,

    /**
     * Initializes the registry with default founder species blueprints.
     */
    init() {
        this.clades.clear();
        this.treeLayoutNodes.clear();
        this.layoutDirty = true;
        let founders = (typeof DEFAULT_SEED_BOOK !== 'undefined') ? DEFAULT_SEED_BOOK : [];
        for (let f of founders) {
            this.registerSpecies(
                f.id,
                null,
                f.name,
                f.icon || '🌱',
                1,
                f.traits,
                f.genomeParams,
                f.instructionRules,
                ['🌱 Founder Species (Gen 1)']
            );
        }
    },

    /**
     * Registers a new or existing species clade in the phylogenetic tree.
     */
    registerSpecies(speciesId, parentSpeciesId, name = null, icon = null, generation = 1, traits = null, genomeParams = null, instructionRules = null, mutationLog = null) {
        if (!speciesId) speciesId = 'seed1';

        if (this.clades.has(speciesId)) {
            let existing = this.clades.get(speciesId);
            if (mutationLog && (!existing.mutationLog || existing.mutationLog.length === 0)) {
                existing.mutationLog = mutationLog;
            }
            return existing;
        }

        // Determine friendly name and icon
        let baseName = this.speciesDisplayNames[speciesId] || name || speciesId;
        let baseIcon = this.speciesIcons[speciesId] || icon || '🧬';
        if (speciesId.includes('_m')) {
            let parentTag = speciesId.split('_m')[0];
            let ancestorName = this.speciesDisplayNames[parentTag] || parentTag;
            baseName = `${ancestorName} (Variant ${speciesId.split('_m')[1]})`;
            baseIcon = this.speciesIcons[parentTag] || '🧬';
        }

        let clade = {
            id: speciesId,
            parentId: parentSpeciesId || null,
            childrenIds: [],
            name: baseName,
            icon: baseIcon,
            generation: generation || 1,
            traits: traits ? [...traits] : [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125],
            genomeParams: genomeParams ? JSON.parse(JSON.stringify(genomeParams)) : {},
            instructionRules: instructionRules ? JSON.parse(JSON.stringify(instructionRules)) : [],
            mutationLog: mutationLog || ['🌱 Clade Registered'],
            birthTick: typeof simTickCount !== 'undefined' ? simTickCount : 0,
            extinctionTick: null,
            isExtinct: false,
            livingCount: 1,
            totalEverBorn: 1
        };

        this.clades.set(speciesId, clade);

        // Attach to parent's children array
        if (parentSpeciesId && this.clades.has(parentSpeciesId)) {
            let parentClade = this.clades.get(parentSpeciesId);
            if (!parentClade.childrenIds.includes(speciesId)) {
                parentClade.childrenIds.push(speciesId);
            }
        }

        this.layoutDirty = true;
        return clade;
    },

    /**
     * Scans active simulation nodes and updates living counts & extinction statuses in real time.
     * @param {Array<Node>} nodes 
     */
    updateLivingCounts(nodes) {
        if (!Array.isArray(nodes)) return;

        // Reset living counts for all clades
        for (let clade of this.clades.values()) {
            clade.livingCount = 0;
        }

        // Count current living instances
        for (let i = 0; i < nodes.length; i++) {
            let n = nodes[i];
            if (!n.alive) continue;

            let sId = (n.genome && n.genome.speciesId) ? n.genome.speciesId : 'seed1';
            let clade = this.clades.get(sId);

            if (!clade) {
                clade = this.registerSpecies(
                    sId,
                    null,
                    null,
                    null,
                    n.generation || 1,
                    n.traits,
                    n.genome ? n.genome.speciesConstants : null,
                    n.genome ? n.genome.instructionRules : null,
                    n.mutationLog || (n.genome ? n.genome.mutationLog : null)
                );
            }

            clade.livingCount++;
            clade.isExtinct = false;
        }

        // Update extinction ticks for zero-population clades
        let curTick = typeof simTickCount !== 'undefined' ? simTickCount : 0;
        for (let clade of this.clades.values()) {
            if (clade.livingCount === 0 && !clade.isExtinct && curTick > (clade.birthTick + 60)) {
                clade.isExtinct = true;
                clade.extinctionTick = curTick;
            }
        }
    },

    /**
     * Computes global evolutionary & biodiversity statistics.
     * @returns {Object}
     */
    getStatistics() {
        let totalLivingNodes = 0;
        let totalClades = this.clades.size;
        let activeClades = 0;
        let extinctClades = 0;
        let maxGeneration = 1;
        let speciesCounts = [];

        for (let clade of this.clades.values()) {
            if (clade.generation > maxGeneration) maxGeneration = clade.generation;
            if (clade.livingCount > 0) {
                activeClades++;
                totalLivingNodes += clade.livingCount;
                speciesCounts.push({ id: clade.id, name: clade.name, icon: clade.icon, count: clade.livingCount });
            } else {
                extinctClades++;
            }
        }

        // Sort by population
        speciesCounts.sort((a, b) => b.count - a.count);

        let dominantSpecies = speciesCounts.length > 0 
            ? { ...speciesCounts[0], percentage: totalLivingNodes > 0 ? (speciesCounts[0].count / totalLivingNodes * 100).toFixed(1) : 0 }
            : { name: 'None', count: 0, percentage: 0 };

        // Shannon Diversity Index: H' = - sum(p_i * ln(p_i))
        let shannonIndex = 0;
        // Simpson Diversity Index: D = 1 - sum(p_i^2)
        let simpsonSum = 0;

        if (totalLivingNodes > 0) {
            for (let sp of speciesCounts) {
                let pi = sp.count / totalLivingNodes;
                if (pi > 0) {
                    shannonIndex -= pi * Math.log(pi);
                    simpsonSum += pi * pi;
                }
            }
        }
        let simpsonIndex = 1.0 - simpsonSum;

        return {
            totalLivingNodes,
            totalClades,
            activeClades,
            extinctClades,
            maxGeneration,
            dominantSpecies,
            shannonIndex: Number(shannonIndex.toFixed(3)),
            simpsonIndex: Number(simpsonIndex.toFixed(3)),
            speciesRankings: speciesCounts
        };
    },

    /**
     * Compact Deterministic Hierarchical Tree Layout Algorithm.
     * Shrinks leaf spacing to 32px so the entire tree fits comfortably in view.
     */
    computeHierarchicalLayout() {
        this.treeLayoutNodes.clear();

        // 1. Identify root founder clades
        let rootClades = [];
        for (let clade of this.clades.values()) {
            if (!clade.parentId || !this.clades.has(clade.parentId)) {
                rootClades.push(clade);
            }
        }

        let nodeSpacingX = 32; // Compact width per leaf
        let levelSpacingY = 85; // Clean vertical depth

        // Recursive helper to calculate total subtree width in pixels
        let getSubtreePixelWidth = (clade) => {
            if (!clade.childrenIds || clade.childrenIds.length === 0) {
                return nodeSpacingX;
            }
            let childWidthSum = 0;
            for (let cId of clade.childrenIds) {
                let child = this.clades.get(cId);
                if (child) childWidthSum += getSubtreePixelWidth(child);
            }
            return Math.max(nodeSpacingX, childWidthSum);
        };

        // Recursive tree node placer
        let placeSubtree = (clade, leftX, depth) => {
            let subtreeW = getSubtreePixelWidth(clade);
            let cx = leftX + subtreeW / 2;
            let cy = depth * levelSpacingY + 35;

            this.treeLayoutNodes.set(clade.id, {
                id: clade.id,
                x: cx,
                y: cy,
                clade: clade,
                radius: 6.0,
                subtreeWidth: subtreeW
            });

            if (clade.childrenIds && clade.childrenIds.length > 0) {
                let curChildLeft = leftX;
                for (let cId of clade.childrenIds) {
                    let child = this.clades.get(cId);
                    if (child) {
                        let childW = getSubtreePixelWidth(child);
                        placeSubtree(child, curChildLeft, depth + 1);
                        curChildLeft += childW;
                    }
                }
            }
        };

        // Calculate total combined width of all roots to center the tree
        let totalTreesWidth = 0;
        let rootWidths = rootClades.map(r => {
            let w = getSubtreePixelWidth(r);
            totalTreesWidth += w;
            return w;
        });
        totalTreesWidth += Math.max(0, (rootClades.length - 1) * 45);

        let curStartX = -totalTreesWidth / 2;
        rootClades.forEach((root, idx) => {
            let w = rootWidths[idx];
            placeSubtree(root, curStartX, 0);
            curStartX += w + 45;
        });

        this.layoutDirty = false;
    },

    /**
     * Determines dominant trait color for a clade.
     */
    getDominantTraitColor(traits) {
        if (!traits || traits.length !== 8) return '#38bdf8';
        let maxVal = -1;
        let maxIdx = 0;
        for (let i = 0; i < 8; i++) {
            if (traits[i] > maxVal) {
                maxVal = traits[i];
                maxIdx = i;
            }
        }
        return this.traitColors[maxIdx] || '#38bdf8';
    },

    /**
     * Updates top stats banner DOM elements live on every animation frame.
     */
    updateLiveBanner(stats) {
        let elLiving = document.getElementById('stat-tree-living');
        let elClades = document.getElementById('stat-tree-clades');
        let elMaxGen = document.getElementById('stat-tree-maxgen');
        let elDominant = document.getElementById('stat-tree-dominant');
        let elDominantSub = document.getElementById('stat-tree-dominant-sub');
        let elDiversity = document.getElementById('stat-tree-diversity');

        let elBtnLiving = document.getElementById('btn-tree-filter-living');
        let elBtnExtinct = document.getElementById('btn-tree-filter-extinct');

        if (elLiving) elLiving.textContent = stats.totalLivingNodes;
        if (elClades) elClades.innerHTML = `${stats.activeClades} <span style="font-size:0.75rem; color:var(--text-muted);">/ ${stats.totalClades}</span>`;
        if (elMaxGen) elMaxGen.textContent = `Gen ${stats.maxGeneration}`;
        if (elDominant) elDominant.innerHTML = `${stats.dominantSpecies.icon || '👑'} ${stats.dominantSpecies.name}`;
        if (elDominantSub) elDominantSub.textContent = `${stats.dominantSpecies.count} nodes (${stats.dominantSpecies.percentage}%)`;
        if (elDiversity) elDiversity.textContent = stats.shannonIndex;

        if (elBtnLiving) elBtnLiving.textContent = `🟢 Living (${stats.activeClades})`;
        if (elBtnExtinct) elBtnExtinct.textContent = `💀 Extinct (${stats.extinctClades})`;
    },

    /**
     * Renders the complete Tree workspace into the modal window.
     */
    renderWorkspace(containerEl) {
        if (!containerEl) return;
        this.updateLivingCounts(typeof nodes !== 'undefined' ? nodes : []);
        let stats = this.getStatistics();

        let html = `
            <!-- Top Metric Banner (Updated Live Continuously) -->
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:8px; margin-bottom:10px;">
                <div class="stat-card" style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px; text-align:center;">
                    <div style="font-size:0.62rem; text-transform:uppercase; color:var(--text-muted);">Living Nodes</div>
                    <div style="font-size:1.25rem; font-weight:700; color:#4ade80; margin-top:2px;" id="stat-tree-living">${stats.totalLivingNodes}</div>
                </div>
                <div class="stat-card" style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px; text-align:center;">
                    <div style="font-size:0.62rem; text-transform:uppercase; color:var(--text-muted);">Active Clades</div>
                    <div style="font-size:1.25rem; font-weight:700; color:#c084fc; margin-top:2px;" id="stat-tree-clades">${stats.activeClades} <span style="font-size:0.75rem; color:var(--text-muted);">/ ${stats.totalClades}</span></div>
                </div>
                <div class="stat-card" style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px; text-align:center;">
                    <div style="font-size:0.62rem; text-transform:uppercase; color:var(--text-muted);">Max Generation</div>
                    <div style="font-size:1.25rem; font-weight:700; color:#38bdf8; margin-top:2px;" id="stat-tree-maxgen">Gen ${stats.maxGeneration}</div>
                </div>
                <div class="stat-card" style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px; text-align:center;">
                    <div style="font-size:0.62rem; text-transform:uppercase; color:var(--text-muted);">Dominant Clade</div>
                    <div style="font-size:0.82rem; font-weight:700; color:#facc15; margin-top:3px; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;" id="stat-tree-dominant" title="${stats.dominantSpecies.name}">
                        ${stats.dominantSpecies.icon || '👑'} ${stats.dominantSpecies.name}
                    </div>
                    <div style="font-size:0.62rem; color:var(--text-muted);" id="stat-tree-dominant-sub">${stats.dominantSpecies.count} nodes (${stats.dominantSpecies.percentage}%)</div>
                </div>
                <div class="stat-card" style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:8px 10px; text-align:center;">
                    <div style="font-size:0.62rem; text-transform:uppercase; color:var(--text-muted);">Biodiversity (H')</div>
                    <div style="font-size:1.25rem; font-weight:700; color:#ec4899; margin-top:2px;" id="stat-tree-diversity">${stats.shannonIndex}</div>
                </div>
            </div>

            <!-- Workspace Filter & Search Controls Bar -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; gap:8px; flex-wrap:wrap;">
                <div style="display:flex; gap:6px;">
                    <button class="toggle-btn ${this.uiState.activeFilter === 'all' ? 'on' : ''}" id="btn-tree-filter-all">All Clades</button>
                    <button class="toggle-btn ${this.uiState.activeFilter === 'living' ? 'on' : ''}" id="btn-tree-filter-living">🟢 Living (${stats.activeClades})</button>
                    <button class="toggle-btn ${this.uiState.activeFilter === 'extinct' ? 'on' : ''}" id="btn-tree-filter-extinct">💀 Extinct (${stats.extinctClades})</button>
                </div>

                <div style="display:flex; gap:8px; align-items:center;">
                    <input type="text" id="input-tree-search" placeholder="🔍 Search species..." value="${this.uiState.searchQuery}"
                        style="width:180px; padding:4px 8px; font-size:0.72rem; background:rgba(0,0,0,0.35); color:var(--text-main); border:1px solid var(--border-glass); border-radius:var(--radius-sm); outline:none;">
                    <button class="btn btn-secondary" id="btn-tree-fit" style="font-size:0.68rem; padding:4px 8px;" title="Reset view and fit full tree">⟲ Fit Tree</button>
                </div>
            </div>

            <!-- Main Canvas & Clade Detail View Split Container -->
            <div style="display:flex; gap:10px; flex:1; min-height:460px; height:calc(100% - 130px); position:relative;">
                
                <!-- Left: Minimalist Compact Cladogram Canvas -->
                <div style="flex:1; position:relative; border-radius:8px; overflow:hidden; border:1px solid rgba(255,255,255,0.08); background:#06080e;">
                    <canvas id="species-tree-canvas" style="width:100%; height:100%; display:block; cursor:grab;"></canvas>

                    <!-- Floating Canvas Controls Overlay -->
                    <div style="position:absolute; bottom:12px; left:12px; display:flex; gap:6px; z-index:10; background:rgba(15,23,42,0.85); backdrop-filter:blur(6px); border:1px solid rgba(255,255,255,0.1); border-radius:6px; padding:4px;">
                        <button class="floating-btn" id="btn-tree-zoom-in" title="Zoom In" style="padding:2px 8px; font-weight:700;">+</button>
                        <button class="floating-btn" id="btn-tree-zoom-out" title="Zoom Out" style="padding:2px 8px; font-weight:700;">-</button>
                        <button class="floating-btn" id="btn-tree-zoom-fit" title="Fit to Tree" style="padding:2px 8px; font-size:0.68rem;">Fit</button>
                        <div style="font-size:0.65rem; color:var(--text-muted); align-self:center; margin-left:4px;" id="lbl-tree-zoom">100%</div>
                    </div>

                    <div style="position:absolute; top:10px; left:12px; font-size:0.65rem; color:var(--text-muted); pointer-events:none; background:rgba(0,0,0,0.6); padding:3px 8px; border-radius:4px;">
                        🟢 Glowing Dot = Living • ⚪ Dim Dot = Extinct • 🖱️ Click dot to inspect details
                    </div>
                </div>

                <!-- Right: Selected Clade Detailed Genetics & Mutation Changelog -->
                <div class="clade-detail-panel" id="species-tree-detail-panel" style="width:310px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:12px; overflow-y:auto;">
                    ${this.renderSelectedCladeDetail()}
                </div>
            </div>
        `;

        containerEl.innerHTML = html;
        this.bindWorkspaceEvents(containerEl);
        this.initCanvasVisualizer();
    },

    /**
     * Initializes the interactive HTML5 canvas engine with clean Cladogram Layout.
     */
    initCanvasVisualizer() {
        let canvas = document.getElementById('species-tree-canvas');
        if (!canvas) return;

        let ctx = canvas.getContext('2d');
        let dpr = window.devicePixelRatio || 1;

        let resizeCanvas = () => {
            let rect = canvas.getBoundingClientRect();
            canvas.width = rect.width * dpr;
            canvas.height = rect.height * dpr;
        };
        resizeCanvas();

        this.computeHierarchicalLayout();

        // If camera not yet positioned, auto fit
        if (this.uiState.camX === 0 && this.uiState.camY === 30) {
            this.fitTreeToView(canvas);
        }

        // Real-time live render loop
        if (this.animFrameId) cancelAnimationFrame(this.animFrameId);

        let loop = () => {
            let win = document.getElementById('species-tree-window');
            if (!win || win.classList.contains('hidden') || !document.getElementById('species-tree-canvas')) {
                return;
            }

            // Live updates
            this.updateLivingCounts(typeof nodes !== 'undefined' ? nodes : []);
            let stats = this.getStatistics();
            this.updateLiveBanner(stats);

            if (this.layoutDirty) {
                this.computeHierarchicalLayout();
            }

            this.drawTreeCanvas(canvas, ctx, dpr);
            this.animFrameId = requestAnimationFrame(loop);
        };
        this.animFrameId = requestAnimationFrame(loop);

        // === CANVAS INTERACTIVE EVENT LISTENERS ===
        let isDragging = false;
        let dragDistance = 0;

        canvas.onmousedown = (e) => {
            isDragging = true;
            dragDistance = 0;
            this.uiState.lastMouseX = e.clientX;
            this.uiState.lastMouseY = e.clientY;
            canvas.style.cursor = 'grabbing';
        };

        window.onmousemove = (e) => {
            let canvasEl = document.getElementById('species-tree-canvas');
            if (!canvasEl) return;

            let dx = e.clientX - this.uiState.lastMouseX;
            let dy = e.clientY - this.uiState.lastMouseY;
            this.uiState.lastMouseX = e.clientX;
            this.uiState.lastMouseY = e.clientY;

            if (isDragging) {
                dragDistance += Math.hypot(dx, dy);
                this.uiState.camX -= dx / this.uiState.zoom;
                this.uiState.camY -= dy / this.uiState.zoom;
            } else {
                // Hover detection
                let rect = canvasEl.getBoundingClientRect();
                let mx = e.clientX - rect.left;
                let my = e.clientY - rect.top;
                let hovered = this.hitTestNode(canvasEl, mx, my);
                if (hovered !== this.uiState.hoveredCladeId) {
                    this.uiState.hoveredCladeId = hovered ? hovered.id : null;
                    canvasEl.style.cursor = hovered ? 'pointer' : 'grab';
                }
            }
        };

        window.onmouseup = (e) => {
            if (isDragging) {
                isDragging = false;
                if (canvas) canvas.style.cursor = 'grab';
            }
        };

        canvas.onclick = (e) => {
            if (dragDistance > 5) return; // ignore click if dragging
            let rect = canvas.getBoundingClientRect();
            let mx = e.clientX - rect.left;
            let my = e.clientY - rect.top;
            let hit = this.hitTestNode(canvas, mx, my);
            if (hit) {
                this.uiState.selectedCladeId = hit.id;
                this.updateDetailPanel();
            }
        };

        canvas.ondblclick = (e) => {
            let rect = canvas.getBoundingClientRect();
            let mx = e.clientX - rect.left;
            let my = e.clientY - rect.top;
            let hit = this.hitTestNode(canvas, mx, my);
            if (hit) {
                this.focusSpeciesInWorld(hit.id);
            }
        };

        canvas.onwheel = (e) => {
            e.preventDefault();
            let rect = canvas.getBoundingClientRect();
            let mx = e.clientX - rect.left;
            let my = e.clientY - rect.top;

            let prevZoom = this.uiState.zoom;
            let zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
            let newZoom = Math.max(0.2, Math.min(4.0, prevZoom * zoomFactor));

            // Zoom centered on mouse cursor
            let wx = (mx - rect.width / 2) / prevZoom + this.uiState.camX;
            let wy = (my - 30) / prevZoom + this.uiState.camY;

            this.uiState.zoom = newZoom;
            this.uiState.camX = wx - (mx - rect.width / 2) / newZoom;
            this.uiState.camY = wy - (my - 30) / newZoom;

            let lblZoom = document.getElementById('lbl-tree-zoom');
            if (lblZoom) lblZoom.textContent = `${Math.round(newZoom * 100)}%`;
        };

        // Floating Zoom controls
        let btnZoomIn = document.getElementById('btn-tree-zoom-in');
        let btnZoomOut = document.getElementById('btn-tree-zoom-out');
        let btnFit = document.getElementById('btn-tree-zoom-fit');
        let btnTopFit = document.getElementById('btn-tree-fit');

        if (btnZoomIn) {
            btnZoomIn.onclick = () => {
                this.uiState.zoom = Math.min(4.0, this.uiState.zoom * 1.25);
                let lblZoom = document.getElementById('lbl-tree-zoom');
                if (lblZoom) lblZoom.textContent = `${Math.round(this.uiState.zoom * 100)}%`;
            };
        }
        if (btnZoomOut) {
            btnZoomOut.onclick = () => {
                this.uiState.zoom = Math.max(0.2, this.uiState.zoom * 0.8);
                let lblZoom = document.getElementById('lbl-tree-zoom');
                if (lblZoom) lblZoom.textContent = `${Math.round(this.uiState.zoom * 100)}%`;
            };
        }
        if (btnFit) btnFit.onclick = () => this.fitTreeToView(canvas);
        if (btnTopFit) btnTopFit.onclick = () => this.fitTreeToView(canvas);
    },

    /**
     * Hit tests if screen mouse (mx, my) is over any clade dot.
     */
    hitTestNode(canvas, mx, my) {
        let rect = canvas.getBoundingClientRect();
        let zoom = this.uiState.zoom;
        let camX = this.uiState.camX;
        let camY = this.uiState.camY;

        let query = (this.uiState.searchQuery || '').toLowerCase();
        let filter = this.uiState.activeFilter;

        for (let item of this.treeLayoutNodes.values()) {
            let clade = item.clade;

            // Apply filters
            if (filter === 'living' && clade.livingCount === 0) continue;
            if (filter === 'extinct' && clade.livingCount > 0) continue;
            if (query && !clade.name.toLowerCase().includes(query) && !clade.id.toLowerCase().includes(query)) continue;

            let sx = (item.x - camX) * zoom + rect.width / 2;
            let sy = (item.y - camY) * zoom + 30;
            let r = Math.max(10, (item.radius + 6) * zoom);

            let dist = Math.hypot(mx - sx, my - sy);
            if (dist <= r + 4) {
                return clade;
            }
        }
        return null;
    },

    /**
     * Automatically scales and centers the camera to frame the full compact phylogenetic tree.
     */
    fitTreeToView(canvas) {
        if (!canvas || this.treeLayoutNodes.size === 0) return;
        let rect = canvas.getBoundingClientRect();

        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let item of this.treeLayoutNodes.values()) {
            if (item.x < minX) minX = item.x;
            if (item.x > maxX) maxX = item.x;
            if (item.y < minY) minY = item.y;
            if (item.y > maxY) maxY = item.y;
        }

        let treeW = Math.max(100, maxX - minX + 80);
        let treeH = Math.max(100, maxY - minY + 80);

        let scaleX = rect.width / treeW;
        let scaleY = rect.height / treeH;
        let fitZoom = Math.min(1.5, Math.max(0.4, Math.min(scaleX, scaleY) * 0.90));

        this.uiState.zoom = fitZoom;
        this.uiState.camX = (minX + maxX) / 2;
        this.uiState.camY = (minY + maxY) / 2 - 10;

        let lblZoom = document.getElementById('lbl-tree-zoom');
        if (lblZoom) lblZoom.textContent = `${Math.round(fitZoom * 100)}%`;
    },

    /**
     * Draws the Minimalist Compact Cladogram with Glowing Dots on canvas.
     */
    drawTreeCanvas(canvas, ctx, dpr) {
        let rect = canvas.getBoundingClientRect();
        ctx.save();
        ctx.scale(dpr, dpr);

        let w = rect.width;
        let h = rect.height;
        let zoom = this.uiState.zoom;
        let camX = this.uiState.camX;
        let camY = this.uiState.camY;

        // Clear background
        ctx.fillStyle = '#06080e';
        ctx.fillRect(0, 0, w, h);

        // Draw subtle background grid
        ctx.strokeStyle = 'rgba(255,255,255,0.02)';
        ctx.lineWidth = 1;
        let gridSize = 40 * zoom;
        if (gridSize > 12) {
            let startGridX = ((w / 2 - camX * zoom) % gridSize + gridSize) % gridSize;
            let startGridY = ((30 - camY * zoom) % gridSize + gridSize) % gridSize;
            ctx.beginPath();
            for (let x = startGridX; x < w; x += gridSize) {
                ctx.moveTo(x, 0); ctx.lineTo(x, h);
            }
            for (let y = startGridY; y < h; y += gridSize) {
                ctx.moveTo(0, y); ctx.lineTo(w, y);
            }
            ctx.stroke();
        }

        let query = (this.uiState.searchQuery || '').toLowerCase();
        let filter = this.uiState.activeFilter;

        // 1. DRAW SMOOTH CUBIC BEZIER LINEAGE CONNECTORS
        for (let item of this.treeLayoutNodes.values()) {
            let childClade = item.clade;
            if (!childClade.parentId || !this.treeLayoutNodes.has(childClade.parentId)) continue;

            let parentItem = this.treeLayoutNodes.get(childClade.parentId);

            // Screen coords
            let px = (parentItem.x - camX) * zoom + w / 2;
            let py = (parentItem.y - camY) * zoom + 30;
            let cx = (item.x - camX) * zoom + w / 2;
            let cy = (item.y - camY) * zoom + 30;

            let midY = (py + cy) / 2;

            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.bezierCurveTo(px, midY, cx, midY, cx, cy);

            let isLivingBranch = childClade.livingCount > 0;
            let isSelectedBranch = (this.uiState.selectedCladeId === childClade.id || this.uiState.selectedCladeId === childClade.parentId);

            if (isSelectedBranch) {
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = Math.max(2.5, 3.5 * zoom);
                ctx.setLineDash([]);
            } else if (isLivingBranch) {
                let grad = ctx.createLinearGradient(px, py, cx, cy);
                grad.addColorStop(0, this.getDominantTraitColor(parentItem.clade.traits));
                grad.addColorStop(1, this.getDominantTraitColor(childClade.traits));
                ctx.strokeStyle = grad;
                ctx.lineWidth = Math.max(1.5, 2.2 * zoom);
                ctx.setLineDash([]);
            } else {
                ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
                ctx.lineWidth = Math.max(1, 1.2 * zoom);
                ctx.setLineDash([3 * zoom, 3 * zoom]);
            }
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // 2. DRAW CLADE DOTS (CLEAN & MINIMALIST)
        let hoveredItem = null;

        for (let item of this.treeLayoutNodes.values()) {
            let clade = item.clade;

            // Apply filters
            let matchesFilter = true;
            if (filter === 'living' && clade.livingCount === 0) matchesFilter = false;
            if (filter === 'extinct' && clade.livingCount > 0) matchesFilter = false;
            if (query && !clade.name.toLowerCase().includes(query) && !clade.id.toLowerCase().includes(query)) matchesFilter = false;

            let sx = (item.x - camX) * zoom + w / 2;
            let sy = (item.y - camY) * zoom + 30;

            // Cull nodes outside screen
            if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) continue;

            let isSelected = (this.uiState.selectedCladeId === clade.id);
            let isHovered = (this.uiState.hoveredCladeId === clade.id);
            let isLiving = clade.livingCount > 0;
            let dominantColor = this.getDominantTraitColor(clade.traits);

            if (isHovered) hoveredItem = { item, sx, sy, clade, isLiving };

            let baseR = isSelected ? 8.0 : (isHovered ? 7.0 : item.radius);
            let r = Math.max(4, baseR * zoom);

            // Glowing Outer Halo for Living / Selected Clades
            if (isSelected || isLiving) {
                let glowR = isSelected ? r * 2.8 : r * 2.0;
                let glowGrad = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, glowR);
                glowGrad.addColorStop(0, isSelected ? 'rgba(250, 204, 21, 0.55)' : `${dominantColor}66`);
                glowGrad.addColorStop(1, 'transparent');
                ctx.fillStyle = glowGrad;
                ctx.beginPath();
                ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
                ctx.fill();
            }

            // Dot Core Circle
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fillStyle = isSelected ? '#facc15' : (isLiving ? dominantColor : '#475569');
            ctx.fill();

            // Inner dark center for contrast
            ctx.beginPath();
            ctx.arc(sx, sy, Math.max(1.5, r * 0.45), 0, Math.PI * 2);
            ctx.fillStyle = isSelected ? '#1e1b4b' : (isLiving ? '#070a13' : '#1e293b');
            ctx.fill();

            // Outer Selection Ring
            if (isSelected) {
                ctx.beginPath();
                ctx.arc(sx, sy, r + 3 * zoom, 0, Math.PI * 2);
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }

        // 3. MINIMALIST HOVER TOOLTIP
        if (hoveredItem) {
            let { sx, sy, clade, isLiving } = hoveredItem;
            let tipText = `${clade.icon} ${clade.name} • Gen ${clade.generation} (${isLiving ? `🟢 ${clade.livingCount} alive` : '💀 Extinct'})`;
            
            ctx.font = 'bold 11px Inter, sans-serif';
            let textW = ctx.measureText(tipText).width;
            let tipX = sx + 12;
            let tipY = sy - 10;
            if (tipX + textW + 16 > w) tipX = sx - textW - 20;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = 1;
            this.roundRect(ctx, tipX, tipY - 14, textW + 14, 22, 4);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(tipText, tipX + 7, tipY - 3);
        }

        ctx.restore();
    },

    /**
     * Helper to draw rounded rectangle on canvas.
     */
    roundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    },

    /**
     * Updates the right-hand inspection sidebar for selected clade.
     */
    updateDetailPanel() {
        let panel = document.getElementById('species-tree-detail-panel');
        if (panel) {
            panel.innerHTML = this.renderSelectedCladeDetail();
            this.bindDetailEvents(panel);
        }
    },

    /**
     * Renders detailed breakdown of selected clade (traits, rules, mutation history).
     */
    renderSelectedCladeDetail() {
        let clade = this.clades.get(this.uiState.selectedCladeId);
        if (!clade) {
            let firstClade = this.clades.values().next().value;
            if (firstClade) {
                this.uiState.selectedCladeId = firstClade.id;
                clade = firstClade;
            } else {
                return '<div class="empty-state">Click any dot in the tree to inspect species details</div>';
            }
        }

        let traitNames = ['Photosynthesis', 'Branch Structure', 'Motility', 'Defense', 'Storage Tuber', 'Root System', 'Seed Reproduction', 'Hormone Sensing'];

        return `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                <div>
                    <h3 style="font-size:0.95rem; color:var(--text-main); margin:0; display:flex; align-items:center; gap:6px;">
                        <span>${clade.icon}</span> ${clade.name}
                    </h3>
                    <div style="font-size:0.65rem; color:var(--text-muted); font-family:var(--font-mono); margin-top:2px;">
                        ID: ${clade.id} | Born: Tick ${clade.birthTick}
                    </div>
                </div>
                <span style="font-size:0.68rem; color:#c084fc; font-weight:700; background:rgba(192, 132, 252, 0.15); padding:2px 6px; border-radius:4px;">Gen ${clade.generation}</span>
            </div>

            <!-- Population & Focus Button -->
            <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:6px 10px; border-radius:6px; margin-bottom:10px;">
                <div style="font-size:0.75rem; font-weight:700; color:${clade.livingCount > 0 ? '#4ade80' : '#94a3b8'};">
                    ${clade.livingCount > 0 ? `🟢 ${clade.livingCount} Living Organisms` : '💀 Extinct Clade'}
                </div>
                <button class="btn btn-secondary btn-focus-clade" data-clade-id="${clade.id}" 
                    title="Center world camera on living plant" style="padding:2px 8px; font-size:0.65rem; border-radius:4px; ${clade.livingCount === 0 ? 'opacity:0.4; pointer-events:none;' : ''}">
                    🔍 Locate in World
                </button>
            </div>

            <!-- Evolutionary Mutation Log -->
            <div style="margin-top:8px;">
                <h4 style="font-size:0.68rem; text-transform:uppercase; color:var(--text-muted); margin-bottom:4px;">🧬 Evolutionary Diffs (vs Ancestor)</h4>
                <div style="display:flex; flex-direction:column; gap:4px; max-height:110px; overflow-y:auto; padding-right:2px;">
                    ${(clade.mutationLog || ['Origin Founder Baseline']).map(m => `
                        <div style="font-size:0.65rem; color:var(--text-main); background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.06); padding:3px 6px; border-radius:4px; line-height:1.3;">
                            ${m}
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- 8-Trait Allocation Profile -->
            <div style="margin-top:10px;">
                <h4 style="font-size:0.68rem; text-transform:uppercase; color:var(--text-muted); margin-bottom:4px;">8-Trait Allocation</h4>
                <div style="display:flex; flex-direction:column; gap:3px;">
                    ${clade.traits.map((t, idx) => `
                        <div style="display:flex; align-items:center; justify-content:space-between; font-size:0.65rem;">
                            <span style="color:var(--text-muted); width:90px;">${traitNames[idx]}</span>
                            <div style="flex:1; height:4px; background:rgba(255,255,255,0.05); margin:0 6px; border-radius:2px; overflow:hidden;">
                                <div style="width:${t*100}%; height:100%; background:${this.traitColors[idx]};"></div>
                            </div>
                            <span style="font-family:var(--font-mono); color:var(--text-main); width:32px; text-align:right;">${(t*100).toFixed(1)}%</span>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- Developmental Rules Count -->
            <div style="margin-top:10px; padding-top:6px; border-top:1px dashed rgba(255,255,255,0.06); font-size:0.68rem; color:var(--text-muted); display:flex; justify-content:space-between;">
                <span>Active Developmental Rules:</span>
                <span style="font-weight:700; color:var(--text-main);">${clade.instructionRules ? clade.instructionRules.length : 0} rules</span>
            </div>
        `;
    },

    /**
     * Binds DOM listeners for workspace buttons, searches, and filters.
     */
    bindWorkspaceEvents(containerEl) {
        let btnAll = containerEl.querySelector('#btn-tree-filter-all');
        let btnLiving = containerEl.querySelector('#btn-tree-filter-living');
        let btnExtinct = containerEl.querySelector('#btn-tree-filter-extinct');
        let inputSearch = containerEl.querySelector('#input-tree-search');

        let updateFilter = (filter) => {
            this.uiState.activeFilter = filter;
            if (btnAll) btnAll.classList.toggle('on', filter === 'all');
            if (btnLiving) btnLiving.classList.toggle('on', filter === 'living');
            if (btnExtinct) btnExtinct.classList.toggle('on', filter === 'extinct');
        };

        if (btnAll) btnAll.onclick = () => updateFilter('all');
        if (btnLiving) btnLiving.onclick = () => updateFilter('living');
        if (btnExtinct) btnExtinct.onclick = () => updateFilter('extinct');

        if (inputSearch) {
            inputSearch.oninput = () => {
                this.uiState.searchQuery = inputSearch.value.trim();
            };
        }

        this.bindDetailEvents(containerEl);
    },

    bindDetailEvents(containerEl) {
        containerEl.querySelectorAll('.btn-focus-clade').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                let cId = btn.getAttribute('data-clade-id');
                this.focusSpeciesInWorld(cId);
            };
        });
    },

    /**
     * Live periodic update method called from the main simulation HUD loop.
     */
    updateCanvasView() {
        this.updateLivingCounts(typeof nodes !== 'undefined' ? nodes : []);
        let stats = this.getStatistics();
        this.updateLiveBanner(stats);
        this.updateDetailPanel();
    },

    /**
     * Smooth-pans the world simulation camera to the first living individual of the requested species.
     */
    focusSpeciesInWorld(speciesId) {
        if (typeof nodes === 'undefined' || !Array.isArray(nodes)) return;
        for (let n of nodes) {
            if (n.alive && n.genome && n.genome.speciesId === speciesId) {
                if (typeof camX !== 'undefined' && typeof camY !== 'undefined' && typeof width !== 'undefined') {
                    camX = width / 2 - n.x * camZoom;
                    camY = height / 2 - n.y * camZoom;
                    selectedNode = n;
                }
                break;
            }
        }
    }
};

/**
 * Initializes DOM listeners and window handling for Tree of Species Workspace.
 */
function initTreeOfSpeciesWorkspace() {
    let win = document.getElementById('species-tree-window');
    let content = document.getElementById('species-tree-content');
    let header = document.getElementById('species-tree-header');
    let btnClose = document.getElementById('btn-species-tree-close');
    let btnRefresh = document.getElementById('btn-species-tree-refresh');

    let btnSidebar = document.getElementById('btn-tree-of-species');
    let btnTop = document.getElementById('btn-top-open-tree');
    let btnTopSeed = document.getElementById('btn-top-open-seedbook');

    function openTreeWindow() {
        if (!win || !content) return;
        win.classList.remove('hidden');
        SpeciesRegistry.renderWorkspace(content);
    }

    function closeTreeWindow() {
        if (win) win.classList.add('hidden');
        if (SpeciesRegistry.animFrameId) {
            cancelAnimationFrame(SpeciesRegistry.animFrameId);
            SpeciesRegistry.animFrameId = null;
        }
    }

    if (btnSidebar) btnSidebar.addEventListener('click', openTreeWindow);
    if (btnTop) btnTop.addEventListener('click', openTreeWindow);
    if (btnClose) btnClose.addEventListener('click', closeTreeWindow);
    if (btnRefresh && content) btnRefresh.addEventListener('click', () => SpeciesRegistry.renderWorkspace(content));

    if (btnTopSeed) {
        let btnSeedOpen = document.getElementById('btn-seed-creator');
        btnTopSeed.addEventListener('click', () => {
            if (btnSeedOpen) btnSeedOpen.click();
        });
    }

    if (win && header && typeof makeElementDraggable === 'function') {
        makeElementDraggable(win, header);
    }
}

// Initialize registry on module load
if (typeof DEFAULT_SEED_BOOK !== 'undefined') {
    SpeciesRegistry.init();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTreeOfSpeciesWorkspace);
} else {
    initTreeOfSpeciesWorkspace();
}
