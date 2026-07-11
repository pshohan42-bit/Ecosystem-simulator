// app.js
// ─────────────────────────────────────────────────────────────────────────────
// MAIN p5.js ENTRYPOINT
// ─────────────────────────────────────────────────────────────────────────────

function setup() {
    let container = document.getElementById('canvas-container');
    let cnv = createCanvas(container.clientWidth, container.clientHeight);
    cnv.parent(container);
    cnv.id('main-canvas');

    colorMode(RGB, 255);

    initFields();
    initClouds();
    initRenderer();
    initSimulation();
    initSidebar();
}

function draw() {
    background(8, 7, 5);

    let dt = deltaTime * 0.001;
    
    updateEnvironment(dt);
    
    // Run simulation tick(s) based on speed multiplier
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
    
    updateHUD(); // UI update

    push();
    translate(camX, camY);
    scale(camZoom);

    drawFields();

    // World border
    noFill();
    stroke(255, 255, 255, 25);
    strokeWeight(2 / camZoom);
    rect(0, 0, WORLD_W, WORLD_H);

    // ── Simulation entities go here ──────────────────────────────────────────
    if (typeof drawNodes === 'function') {
        drawNodes();
    }

    pop();
}

// ─────────────────────────────────────────────────────────────────────────────
// MOUSE / INPUT
// ─────────────────────────────────────────────────────────────────────────────

let selectedNode = null;
let draggedNode = null;
let currentToolMode = 'select'; // 'select', 'create', 'delete'
let creationState = 'idle';     // 'idle', 'placed_node'
let newlyCreatedNode = null;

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
    
    // Normalize traits so they sum to 1.0 (if sum > 0)
    let sum = traits.reduce((a, b) => a + b, 0);
    if (sum > 0) {
        for (let i = 0; i < 8; i++) {
            traits[i] /= sum;
        }
    } else {
        traits[6] = 1.0; // default to structure
    }
    
    return { size, waterFrac, sugarFrac, traits };
}

function connectNodeToParent(child, parent, thickness = 2.0) {
    if (!child || !parent) return;
    
    child.parentNode = parent;
    parent.childNodes.push(child);
    
    let angle = atan2(parent.y - child.y, parent.x - child.x);
    child.connector.directionAngle = angle;
    child.connector.length = dist(child.x, child.y, parent.x, parent.y);
    child.connector.thickness = thickness;
}

function deleteNode(n) {
    let index = nodes.indexOf(n);
    if (index >= 0) {
        nodes.splice(index, 1);
    }
    
    // Disconnect from parent
    if (n.parentNode) {
        let idx = n.parentNode.childNodes.indexOf(n);
        if (idx >= 0) {
            n.parentNode.childNodes.splice(idx, 1);
        }
    }
    
    // Orphan all children
    for (let child of n.childNodes) {
        child.parentNode = null;
        child.isDetached = true;
    }
    
    // Reset selected/tracked references
    if (selectedNode === n) selectedNode = null;
    if (lastSelectedNode === n) lastSelectedNode = null;
    if (nodeRecorder.trackedNodeId === n.id) {
        nodeRecorder.clear();
    }
    
    totalNodes = nodes.length;
}

function mousePressed(event) {
    // Only handle clicks on the main simulation canvas
    if (event && event.target && event.target.id !== 'main-canvas') return;
    
    if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
    
    // Check if clicked on a node
    let w = screenToWorld(mouseX, mouseY);
    let clickedNode = null;
    if (typeof nodes !== 'undefined') {
        for (let i = nodes.length - 1; i >= 0; i--) {
            let n = nodes[i];
            let d = dist(w.x, w.y, n.x, n.y);
            if (d <= n.size + (5 / camZoom)) {
                clickedNode = n;
                break;
            }
        }
    }
    
    if (currentToolMode === 'select') {
        if (clickedNode) {
            selectedNode = clickedNode;
            draggedNode = clickedNode;
        } else {
            // Clicked outside any node — do NOT deselect!
            // Start panning camera
            isPanning = true;
            panStartX = mouseX; panStartY = mouseY;
            camStartX = camX;   camStartY = camY;
        }
    } else if (currentToolMode === 'create') {
        if (creationState === 'idle') {
            // First Click: Spawn independent node at click position
            let config = getNewNodeConfig();
            
            // Create the node (it assigns ID internally)
            let n = new Node(w.x, w.y, new Genome(), config.traits, null, 0);
            n.size = config.size;
            n.water = n.getWaterCapacity() * config.waterFrac;
            n.sugar = n.getSugarCapacity() * config.sugarFrac;
            
            nodes.push(n);
            totalNodes = nodes.length;
            
            newlyCreatedNode = n;
            creationState = 'placed_node';
            
            // Auto-select the newly created node so the user sees its telemetry immediately
            selectedNode = n;
        } else if (creationState === 'placed_node') {
            // Second Click: Connect to parent if clicked on a node
            if (clickedNode && clickedNode !== newlyCreatedNode) {
                connectNodeToParent(newlyCreatedNode, clickedNode);
            }
            // Reset state
            newlyCreatedNode = null;
            creationState = 'idle';
        }
    } else if (currentToolMode === 'delete') {
        if (clickedNode) {
            deleteNode(clickedNode);
        }
    }
}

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

function mouseReleased() { 
    isPanning = false; 
    draggedNode = null;
}

function mouseWheel(event) {
    // Only zoom when scrolling directly on the main canvas
    if (event && event.target && event.target.id !== 'main-canvas') return;
    
    if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return; // ignore scrolling on sidebar
    let factor   = 1.08;
    let prevZoom = camZoom;
    camZoom = event.delta > 0 ? camZoom / factor : camZoom * factor;
    camZoom = constrain(camZoom, 0.05, 20.0);
    camX = mouseX - (mouseX - camX) * (camZoom / prevZoom);
    camY = mouseY - (mouseY - camY) * (camZoom / prevZoom);
    return false;
}

function doubleClicked(event) {
    if (event && event.target && event.target.id !== 'main-canvas') return;
    if (mouseX < 0 || mouseX > width || mouseY < 0 || mouseY > height) return;
    camZoom = 0.28;
    camX = width  / 2 - (WORLD_W / 2) * camZoom;
    camY = height / 2 - (WORLD_H / 2) * camZoom;
}

function windowResized() {
    let container = document.getElementById('canvas-container');
    if (container) {
        resizeCanvas(container.clientWidth, container.clientHeight);
    }
}
