// app.js
// ─────────────────────────────────────────────────────────────────────────────
// MAIN p5.js ENTRYPOINT & USER INTERACTION LAYER
// 
// This file initializes the application canvas, manages global drawing ticks,
// provides view navigation (panning/zooming), and processes mouse clicks for
// selecting, creating, dragging, and deleting nodes.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Setup function run once by p5.js on start.
 * Sets up canvas sizing, loads rendering assets, and initializes simulation
 * and environment structures.
 */
function setup() {
    let container = document.getElementById('canvas-container');
    let cnv = createCanvas(container.clientWidth, container.clientHeight);
    cnv.parent(container);
    cnv.id('main-canvas');

    colorMode(RGB, 255);

    // Initializations from various sub-modules
    initFields();       // environment.js: sets up soil grid & light grids
    initClouds();       // environment.js: spawns atmospheric wind clouds
    initRenderer();     // renderer.js: sets up color schemes and graphics buffers
    initSimulation();   // simulation.js: places seed node at center of world
    initSidebar();      // ui.js: binds sidebar sliders, speed buttons, and tabs
    initSeedCreatorWorkspace(); // seed_creator.js: handles seed creation UI
}

/**
 * Main draw loop run by p5.js at 60 FPS.
 * Executes simulation ticks based on speed multiplier and handles viewport transformation.
 */
function draw() {
    if (typeof gl !== 'undefined' && gl) {
        clear(); // Clear 2D overlay canvas to keep transparent for WebGL
    } else {
        background(8, 7, 5); // Dark earth theme fallback
    }

    let dt = deltaTime * 0.001; // elapsed frame time in seconds
    
    // environment.js: advances day/night, clouds, water replenishment in 1:1 lockstep with simulation speed
    let tickMult = !simIsPaused ? simSpeedMultiplier : 0;
    updateEnvironment(dt, tickMult);
    
    // --- MULTI-TICK SPEED SYSTEM ---
    // Runs multiple simulation ticks per frame to speed up plant growth.
    // If speed is fraction (e.g. 0.25), runs a tick once every few frames.
    if (!simIsPaused) {
        if (simSpeedMultiplier < 1) {
            let framesPerTick = Math.round(1 / simSpeedMultiplier);
            if (frameCount % framesPerTick === 0) {
                updateSimulation();
            }
        } else {
            for (let i = 0; i < simSpeedMultiplier; i++) {
                updateSimulation();
            }
        }
    }
    
    updateHUD(); // ui.js: updates panel metrics (totals, tick counters, details)

    // --- VIEWPORT TRANSFORMS (CAM PAN/ZOOM) ---
    push();
    translate(camX, camY);
    scale(camZoom);

    drawFields(); // renderer.js: draws soil grid, water levels, light fields

    // Draw world bounding border
    noFill();
    stroke(255, 255, 255, 25);
    strokeWeight(2 / camZoom);
    rect(0, 0, WORLD_W, WORLD_H);

    // renderer.js: renders nodes, connectors, flows, and signals
    if (typeof drawNodes === 'function') {
        drawNodes();
    }

    pop();
}

// ─────────────────────────────────────────────────────────────────────────────
// USER INPUT & MOUSE INTERACTIONS
// ─────────────────────────────────────────────────────────────────────────────

let selectedNode = null;       // Reference to node currently clicked & inspected
let draggedNode = null;        // Reference to node being dragged by physics selector
let currentToolMode = 'select'; // Active tool: 'select' (physics drag), 'create', 'delete'
let creationState = 'idle';     // Spawning sub-state: 'idle', 'placed_node' (placed but unconnected)
let newlyCreatedNode = null;   // Temporary pointer to newly placed node

/**
 * Reads trait editor UI sliders to build custom traits for node creation.
 */
function getNewNodeConfig() {
    let sizeEl = document.getElementById('sl-c-size');
    let waterEl = document.getElementById('sl-c-water');
    let sugarEl = document.getElementById('sl-c-sugar');
    
    let size = sizeEl ? parseFloat(sizeEl.value) : 14;
    let waterFrac = waterEl ? parseFloat(waterEl.value) : 0.5;
    let sugarFrac = sugarEl ? parseFloat(sugarEl.value) : 0.5;
    
    let traits = [];
    let traitSliders = document.querySelectorAll('.trait-editor-slider');
    if (traitSliders.length > 0) {
        traitSliders.forEach(slider => {
            let idx = parseInt(slider.getAttribute('data-idx'));
            traits[idx] = parseFloat(slider.value);
        });
    } else {
        traits = [0.25, 0.25, 0.0, 0.0, 0.10, 0.20, 0.20, 0.00];
    }
    
    // Normalize traits so they sum to 1.0 (requirement for cell differentiation)
    let sum = traits.reduce((a, b) => a + b, 0);
    if (sum > 0) {
        for (let i = 0; i < 8; i++) {
            traits[i] /= sum;
        }
    } else {
        traits[6] = 1.0; // default to structure structure
    }
    
    return { size, waterFrac, sugarFrac, traits };
}

/**
 * Physically links a child node to a parent node, setting rest lengths and angles.
 */
function connectNodeToParent(child, parent, thickness = 2.0) {
    if (!child || !parent) return;
    
    child.parentNode = parent;
    parent.childNodes.push(child);
    
    // Calculate polar angles relative to parent coordinates
    let angle = atan2(parent.y - child.y, parent.x - child.x);
    child.connector.directionAngle = angle;
    child.connector.length = dist(child.x, child.y, parent.x, parent.y);
    child.connector.thickness = thickness;
}

/**
 * Deletes a node, disconnects links, and orphans child nodes.
 */
function deleteNode(n) {
    let index = nodes.indexOf(n);
    if (index >= 0) {
        nodes.splice(index, 1);
    }
    
    // Disconnect parent link
    if (n.parentNode) {
        let idx = n.parentNode.childNodes.indexOf(n);
        if (idx >= 0) {
            n.parentNode.childNodes.splice(idx, 1);
        }
    }
    
    // Sever connector links for children, orphaning them to become free floating nodes
    for (let child of n.childNodes) {
        if (typeof detachNode === 'function') {
            detachNode(child, true);
        } else {
            child.parentNode = null;
            child.isDetached = false;
        }
    }
    
    // Reset selected inspector references
    if (selectedNode === n) selectedNode = null;
    if (lastSelectedNode === n) lastSelectedNode = null;
    if (nodeRecorder.trackedNodeId === n.id) {
        nodeRecorder.clear();
    }
    
    totalNodes = nodes.length;
}

/**
 * Mouse press listener. Processes clicks depending on the active tool mode.
 */
function mousePressed(event) {
    // Only register clicks landing directly on the p5 canvas element
    if (event && event.target && event.target.id !== 'main-canvas') return;
    
    if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
    
    // Translate screen mouse coordinates to absolute world coordinates
    let w = screenToWorld(mouseX, mouseY);
    let hitMargin = 5 / camZoom;
    let clickedNode = (typeof SpatialHashGrid !== 'undefined' && SpatialHashGrid.findNodeAt)
        ? SpatialHashGrid.findNodeAt(w.x, w.y, hitMargin)
        : null;
    
    if (!clickedNode && typeof nodes !== 'undefined') {
        for (let i = nodes.length - 1; i >= 0; i--) {
            let n = nodes[i];
            let d = dist(w.x, w.y, n.x, n.y);
            if (d <= n.size + hitMargin) {
                clickedNode = n;
                break;
            }
        }
    }
    
    // SELECT TOOL: Selects node or initiates panning
    if (currentToolMode === 'select') {
        if (clickedNode) {
            selectedNode = clickedNode;
            draggedNode = clickedNode; // locks node to cursor position
        } else {
            isPanning = true;
            panStartX = mouseX; panStartY = mouseY;
            camStartX = camX;   camStartY = camY;
        }
    } 
    // CREATE TOOL: Places a new node, and links it to a parent on second click
    else if (currentToolMode === 'create') {
        if (creationState === 'idle') {
            let config = getNewNodeConfig();
            let genome;
            let traits = config.traits;
            let size = config.size;
            let waterFrac = config.waterFrac;
            let sugarFrac = config.sugarFrac;
            
            if (customSeedConfig) {
                genome = createCustomGenome(customSeedConfig);
                traits = [...customSeedConfig.traits];
                size = customSeedConfig.size;
                waterFrac = customSeedConfig.waterFrac;
                sugarFrac = customSeedConfig.sugarFrac;
            } else {
                genome = new Genome();
            }
            
            let n = new Node(w.x, w.y, genome, traits, null, 0);
            n.size = size;
            n.water = n.getWaterCapacity() * waterFrac;
            n.sugar = n.getSugarCapacity() * sugarFrac;
            
            nodes.push(n);
            totalNodes = nodes.length;
            
            newlyCreatedNode = n;
            creationState = 'placed_node';
            selectedNode = n; // Show inspector details immediately
        } else if (creationState === 'placed_node') {
            // Second Click: if clicked node is a different node, link them
            if (clickedNode && clickedNode !== newlyCreatedNode) {
                connectNodeToParent(newlyCreatedNode, clickedNode);
            }
            newlyCreatedNode = null;
            creationState = 'idle';
        }
    } 
    // DELETE TOOL: Removes clicked nodes
    else if (currentToolMode === 'delete') {
        if (clickedNode) {
            deleteNode(clickedNode);
        }
    }
}

/**
 * Handles node dragging and viewport panning when drag is active.
 */
function mouseDragged() {
    if (currentToolMode === 'select' && draggedNode) {
        let w = screenToWorld(mouseX, mouseY);
        draggedNode.x = w.x;
        draggedNode.y = w.y;
    } else if (isPanning) {
        camX = camStartX + (mouseX - panStartX);
        camY = camStartY + (mouseY - panStartY);
    }
}

/**
 * Releases panning and dragging locks.
 */
function mouseReleased() { 
    isPanning = false; 
    draggedNode = null;
}

/**
 * Handles scrolling wheel zoom actions centered on the mouse position.
 */
function mouseWheel(event) {
    if (event && event.target && event.target.id !== 'main-canvas') return;
    if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
    
    let factor   = 1.08;
    let prevZoom = camZoom;
    camZoom = event.delta > 0 ? camZoom / factor : camZoom * factor;
    camZoom = constrain(camZoom, 0.05, 20.0);
    
    // Zoom centered on the mouse coordinates
    camX = mouseX - (mouseX - camX) * (camZoom / prevZoom);
    camY = mouseY - (mouseY - camY) * (camZoom / prevZoom);
    return false;
}

/**
 * Double click resets screen panning and zoom coordinates to default center focus.
 */
function doubleClicked(event) {
    if (event && event.target && event.target.id !== 'main-canvas') return;
    if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
    
    camZoom = 0.28;
    camX = width  / 2 - (WORLD_W / 2) * camZoom;
    camY = height / 2 - (WORLD_H / 2) * camZoom;
}

/**
 * Responsive canvas resize handling.
 */
function windowResized() {
    let container = document.getElementById('canvas-container');
    if (container) {
        resizeCanvas(container.clientWidth, container.clientHeight);
        if (typeof resizeRenderer === 'function') {
            resizeRenderer(container.clientWidth, container.clientHeight);
        }
    }
}
