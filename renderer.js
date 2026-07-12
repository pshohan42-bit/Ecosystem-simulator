// renderer.js
// ─────────────────────────────────────────────────────────────────────────────
// CAMERA
let camX, camY;
let camZoom   = 0.28;
let isPanning = false;
let panStartX, panStartY, camStartX, camStartY;

function initRenderer() {
    camX = width  / 2 - (WORLD_W / 2) * camZoom;
    camY = height / 2 - (WORLD_H / 2) * camZoom;
}

function drawFields() {
    noStroke();

    let tl = screenToWorld(0, 0);
    let br = screenToWorld(width, height);
    let c0 = max(0, floor(tl.x / TILE_SIZE));
    let c1 = min(GRID_COLS - 1, ceil(br.x / TILE_SIZE));
    let r0 = max(0, floor(tl.y / TILE_SIZE));
    let r1 = min(GRID_ROWS - 1, ceil(br.y / TILE_SIZE));

    let daylight = daylightLevel();

    for (let r = r0; r <= r1; r++) {
        let wy = r * TILE_SIZE + TILE_SIZE * 0.5;
        for (let c = c0; c <= c1; c++) {
            let wx = c * TILE_SIZE + TILE_SIZE * 0.5;

            let light = 1.0;
            if (envParams.showLight) {
                let shadow = envParams.showClouds ? shadowAt(wx, wy) : 0;
                light = envParams.ambientFloor + (1 - envParams.ambientFloor) * daylight * (1 - shadow * envParams.shadowStrength);
            }

            let rr = 255;
            let gg = 255;
            let bb = 255;

            if (envParams.showWater) {
                let w = (waterField[r][c] / envParams.waterMaxCapacity) * envParams.waterIntensity;
                rr = lerp(rr, 0, w);
                gg = lerp(gg, 100, w);
                // bb stays 255
            } 
            
            if (envParams.showNutrients) {
                let n = nutrientField[r][c] * envParams.nutrientIntensity;
                rr = lerp(rr, 139, n);
                gg = lerp(gg, 69, n);
                bb = lerp(bb, 19, n);
            }

            rr *= light;
            gg *= light;
            bb *= light;

            fill(rr, gg, bb);
            rect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE + 1, TILE_SIZE + 1);
        }
    }
    
    // ── Field Value Text Overlay (when zoomed in) ───────────────────────
    // Show water and nutrient values on tiles so you can debug field behavior
    if (envParams.showFieldValues && camZoom > 0.8) {
        textAlign(CENTER, CENTER);
        noStroke();
        
        // Skip tiles for readability: show every Nth tile based on zoom
        let skip = camZoom > 2.0 ? 1 : 2;
        
        for (let r = r0; r <= r1; r += skip) {
            for (let c = c0; c <= c1; c += skip) {
                let cx = c * TILE_SIZE + TILE_SIZE * 0.5;
                let cy = r * TILE_SIZE + TILE_SIZE * 0.5;
                
                let wVal = waterField[r][c];
                let nVal = nutrientField[r][c];
                
                // Compute background luminance to choose text color
                let bgLum = ((waterField[r][c] / envParams.waterMaxCapacity) * 0.4 + nutrientField[r][c] * 0.3) * daylightLevel();
                
                // Water value — use bright cyan on dark bg, dark blue on light bg
                if (envParams.showWater) {
                    let tSize = max(7, TILE_SIZE * 0.35);
                    textSize(tSize);
                    if (bgLum > 0.4) {
                        fill(0, 30, 120, 220);  // dark blue on light background
                    } else {
                        fill(100, 200, 255, 220);  // bright cyan on dark background
                    }
                    text(nf(wVal, 0, 2), cx, cy - TILE_SIZE * 0.15);
                }
                
                // Nutrient value — use bright orange on dark bg, dark brown on light bg
                if (envParams.showNutrients) {
                    let tSize = max(6, TILE_SIZE * 0.28);
                    textSize(tSize);
                    if (bgLum > 0.4) {
                        fill(100, 40, 0, 200);     // dark brown on light background
                    } else {
                        fill(255, 180, 60, 200);   // bright orange on dark background
                    }
                    text('n' + nf(nVal, 0, 2), cx, cy + TILE_SIZE * 0.25);
                }
            }
        }
    }
}

function screenToWorld(sx, sy) {
    return { x: (sx - camX) / camZoom, y: (sy - camY) / camZoom };
}
function worldToScreen(wx, wy) {
    return { x: wx * camZoom + camX, y: wy * camZoom + camY };
}

// ─────────────────────────────────────────────────────────────────────────────
// NODE RENDERING
// ─────────────────────────────────────────────────────────────────────────────

// Indices: 0=Photo, 1=Vascular, 2=Motile, 3=Defense, 4=Storage, 5=Root, 6=Structure, 7=Sensing
const TRAIT_COLORS = [
    [34, 197, 94],   // 0: Photo (Green)
    [161, 98, 7],    // 1: Vascular (Light Brown)
    [234, 179, 8],   // 2: Motile (Yellow)
    [239, 68, 68],   // 3: Defense (Red)
    [254, 243, 199], // 4: Storage (Creme)
    [37, 99, 235],   // 5: Root (Deep Blue)
    [82, 82, 91],    // 6: Structure (Dark Grey)
    [168, 85, 247]   // 7: Sensing (Purple)
];

function drawNodes() {
    if (typeof nodes === 'undefined') return;
    
    // ── Draw Connectors ─────────────────────────────────────────────────────
    for (let n of nodes) {
        if (!n.parentNode || n.isDetached) continue;
        
        let connector = n.connector;
        let totalFlow = connector.waterChannel.flowRate + connector.sugarChannel.flowRate;
        
        // Base connector color: brown, brightens with flow
        let flowIntensity = constrain(totalFlow * 5, 0, 1); // normalize flow for visual
        
        if (n.alive && n.parentNode.alive) {
            // Living connection: brown → gold with high flow
            let cr = lerp(80, 200, flowIntensity);
            let cg = lerp(60, 160, flowIntensity);
            let cb = lerp(40, 40, flowIntensity);
            stroke(cr, cg, cb, 200);
        } else {
            // Dead connection: grey, faded
            stroke(60, 60, 60, 80);
        }
        
        strokeWeight(max(0.5, connector.thickness));
        line(n.x, n.y, n.parentNode.x, n.parentNode.y);
        
        // ── Flow Particles (visible when zoomed in) ─────────────────────────
        if (camZoom > 0.4) {
            drawConnectorFlow(n, n.parentNode, connector);
        }
    }
    
    // ── Draw Nodes ──────────────────────────────────────────────────────────
    for (let n of nodes) {
        // ── Dead Node Rendering ─────────────────────────────────────────────
        if (!n.alive) {
            noStroke();
            // Fade from dark grey to near-invisible as decomposition progresses
            let alpha = lerp(160, 20, n.decompositionProgress);
            let grey = lerp(80, 40, n.decompositionProgress);
            fill(grey, grey, grey, alpha);
            
            // Shrink as decomposition progresses
            let deadSize = n.size * lerp(1.0, 0.4, n.decompositionProgress);
            circle(n.x, n.y, deadSize * 2);
            
            // Decomposition particles (nutrient release)
            if (n.decompositionProgress < 0.8 && camZoom > 0.4) {
                let particleCount = floor(3 * (1 - n.decompositionProgress));
                for (let p = 0; p < particleCount; p++) {
                    let angle = (simTickCount * 0.02 + p * TWO_PI / particleCount) % TWO_PI;
                    let pDist = deadSize * (0.8 + sin(simTickCount * 0.05 + p) * 0.4);
                    let px = n.x + cos(angle) * pDist;
                    let py = n.y + sin(angle) * pDist;
                    fill(139, 100, 50, alpha * 0.5);
                    circle(px, py, 3 / camZoom);
                }
            }
            continue;
        }
        
        // ── Living Node Rendering ───────────────────────────────────────────
        
        // Find dominant trait
        let maxTrait = 0;
        let domIdx = 0;
        for (let i = 0; i < 8; i++) {
            if (n.traits[i] > maxTrait) {
                maxTrait = n.traits[i];
                domIdx = i;
            }
        }
        
        let c = TRAIT_COLORS[domIdx];
        
        // Age modifies lightness (scale: 1.5 to 0.8 as it ages up to 300 ticks)
        let ageFactor = constrain(map(n.age, 0, 300, 1.5, 0.8), 0.8, 1.5);
        
        // ── Resource Stress Desaturation (Phase 2) ─────────────────────────
        // Low resources → desaturate the node color (washed out look)
        let healthFactor = constrain(1.0 - n.stress, 0.3, 1.0);
        
        // Blend toward grey when stressed
        let finalR = lerp(120, c[0] * ageFactor, healthFactor);
        let finalG = lerp(120, c[1] * ageFactor, healthFactor);
        let finalB = lerp(120, c[2] * ageFactor, healthFactor);
        
        // Base color
        noStroke();
        fill(finalR, finalG, finalB);
        
        // Size shrinks slightly with low turgor (wilting effect)
        let visualSize = n.size * lerp(0.7, 1.0, n.turgor);
        circle(n.x, n.y, visualSize * 2);
        
        // Water (Turgor) Ring — thinner/more transparent when stressed
        if (n.turgor > 0.05) {
            stroke(37, 99, 235, 180 * n.turgor);
            strokeWeight(visualSize * 0.3 * n.turgor);
            noFill();
            circle(n.x, n.y, visualSize * 1.5);
        }
        
        // Sugar (Core)
        noStroke();
        let sugarRatio = constrain(n.sugar / max(1, n.getSugarCapacity()), 0, 1);
        if (sugarRatio > 0.05) {
            fill(255, 255, 255, 220);
            circle(n.x, n.y, visualSize * 2 * sugarRatio * 0.6);
        }
        
        // ── Transpiration Particles (Phase 2) ───────────────────────────────
        // Tiny blue droplets rising from nodes that are actively transpiring
        if (n.transpirationLoss > 0.01 && camZoom > 0.4) {
            let intensity = constrain(n.transpirationLoss * 20, 0, 1);
            let numDroplets = floor(1 + intensity * 3);
            for (let d = 0; d < numDroplets; d++) {
                let phase = (simTickCount * 0.08 + d * 1.5 + n.id * 0.7) % 3.0;
                if (phase < 2.0) {
                    let dropX = n.x + sin(simTickCount * 0.03 + d * 2.1 + n.id) * visualSize * 0.6;
                    let dropY = n.y - visualSize - phase * 8;
                    let dropAlpha = (1 - phase / 2.0) * 180 * intensity;
                    fill(100, 160, 255, dropAlpha);
                    noStroke();
                    circle(dropX, dropY, 2.5 / camZoom);
                }
            }
        }
        
        // Selection highlight
        if (typeof selectedNode !== 'undefined' && selectedNode === n) {
            stroke(255);
            strokeWeight(1 / camZoom);
            noFill();
            circle(n.x, n.y, visualSize * 2 + 6 / camZoom);
        }

        // Debug text on zoom
        if (camZoom > 1.2) {
            fill(255, 255, 255, 180);
            noStroke();
            textSize(10 / camZoom);
            textAlign(LEFT, CENTER);
            let txt = `ID: ${n.id}\nΨw: ${nf(n.getWaterPotential(), 1, 2)}\nΨs: ${nf(n.getSugarPotential(), 1, 2)}\nTur: ${nf(n.turgor, 1, 2)}\nStr: ${nf(n.stress, 1, 2)}`;
            text(txt, n.x + visualSize + 4 / camZoom, n.y);
        }
    }

    // ── Creation State Connector Preview ──────────────────────────────────────
    if (typeof currentToolMode !== 'undefined' && currentToolMode === 'create' && 
        typeof creationState !== 'undefined' && creationState === 'placed_node' && newlyCreatedNode) {
        
        let mWorld = screenToWorld(mouseX, mouseY);
        
        // Find if hovering over a valid potential parent node
        let hoverNode = null;
        for (let n of nodes) {
            if (n === newlyCreatedNode) continue;
            let d = dist(mWorld.x, mWorld.y, n.x, n.y);
            if (d <= n.size + (5 / camZoom)) {
                hoverNode = n;
                break;
            }
        }
        
        // Render preview line
        if (hoverNode) {
            stroke(56, 189, 248, 180); // Bright cyan
            strokeWeight(3.0);
            line(newlyCreatedNode.x, newlyCreatedNode.y, hoverNode.x, hoverNode.y);
            
            // Draw hover indicator around potential parent
            noFill();
            stroke(56, 189, 248, 255);
            strokeWeight(1.5 / camZoom);
            circle(hoverNode.x, hoverNode.y, hoverNode.size * 2 + 8 / camZoom);
        } else {
            // Draw dashed line to cursor
            stroke(255, 255, 255, 100);
            strokeWeight(1.5 / camZoom);
            let steps = 20;
            for (let i = 0; i <= steps; i++) {
                let t = i / steps;
                let px = lerp(newlyCreatedNode.x, mWorld.x, t);
                let py = lerp(newlyCreatedNode.y, mWorld.y, t);
                if (i % 2 === 0) {
                    circle(px, py, 2 / camZoom);
                }
            }
        }
    }

    // ── Tool Mode Cursor Overlays ─────────────────────────────────────────────
    if (mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height) {
        let mWorld = screenToWorld(mouseX, mouseY);
        
        if (currentToolMode === 'create' && creationState === 'idle') {
            let config = getNewNodeConfig();
            
            // Draw a ghost node showing size and color (based on traits)
            let traits = config.traits;
            let maxTrait = 0;
            let domIdx = 0;
            for (let i = 0; i < 8; i++) {
                if (traits[i] > maxTrait) {
                    maxTrait = traits[i];
                    domIdx = i;
                }
            }
            let c = TRAIT_COLORS[domIdx];
            
            noStroke();
            fill(c[0], c[1], c[2], 80); // Translucent
            circle(mWorld.x, mWorld.y, config.size * 2);
            
            // Outer dashed boundary
            stroke(c[0], c[1], c[2], 120);
            strokeWeight(1 / camZoom);
            noFill();
            circle(mWorld.x, mWorld.y, config.size * 2 + 4 / camZoom);
        } else if (currentToolMode === 'delete') {
            // Draw red crosshair cursor indicating delete tool
            stroke(239, 68, 68, 180); // Red
            strokeWeight(1.5 / camZoom);
            noFill();
            circle(mWorld.x, mWorld.y, 16 / camZoom);
            line(mWorld.x - 12 / camZoom, mWorld.y, mWorld.x + 12 / camZoom, mWorld.y);
            line(mWorld.x, mWorld.y - 12 / camZoom, mWorld.x, mWorld.y + 12 / camZoom);
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS: Flow animation particles
// ─────────────────────────────────────────────────────────────────────────────
function drawConnectorFlow(n, parent, connector) {
    let wRate = connector.waterChannel.flowRate || 0;
    let sRate = connector.sugarChannel.flowRate || 0;
    
    if (wRate <= 0.005 && sRate <= 0.005) return;
    
    let dx = parent.x - n.x;
    let dy = parent.y - n.y;
    let len = Math.sqrt(dx * dx + dy * dy);
    if (len < 5) return;
    
    // Perpendicular unit vector for offset
    let angle = Math.atan2(dy, dx);
    let perpX = -Math.sin(angle);
    let perpY = Math.cos(angle);
    
    // Offset proportional to connector thickness
    let thickness = max(0.5, connector.thickness);
    let offsetDist = thickness * 0.45 + 1.2 / camZoom;
    
    // Draw water flow (cyan/blue particles)
    if (wRate > 0.005) {
        let wFlowVal = connector.waterChannel.flowVal || 0;
        let direction = wFlowVal >= 0 ? 1 : -1;
        let pColor = [56, 189, 248]; // vibrant light blue
        drawFlowParticlesOnLine(n.x, n.y, parent.x, parent.y, perpX * offsetDist, perpY * offsetDist, direction, wRate, pColor, len);
    }
    
    // Draw sugar flow (golden/orange particles)
    if (sRate > 0.005) {
        let sFlowVal = connector.sugarChannel.flowVal || 0;
        let direction = sFlowVal >= 0 ? 1 : -1;
        let pColor = [251, 191, 36]; // vibrant amber/gold
        drawFlowParticlesOnLine(n.x, n.y, parent.x, parent.y, -perpX * offsetDist, -perpY * offsetDist, direction, sRate, pColor, len);
    }
}

function drawFlowParticlesOnLine(x1, y1, x2, y2, ox, oy, direction, flowRate, col, len) {
    // Determine the number of particles based on length (1 particle every 20px)
    let particleSpacing = 20; 
    let numParticles = Math.max(1, Math.floor(len / particleSpacing));
    
    // Particle size represents flow volume/rate
    let size = constrain(flowRate * 12 + 1.0, 1.2, 4.0) / camZoom;
    
    // Speed of flow (pixels per tick). Higher flow rate = faster movement.
    let speed = constrain(flowRate * 8.0, 0.4, 4.0);
    
    // Animation progress: offset along the line (0..1)
    let progressOffset = (simTickCount * speed) / len;
    
    noStroke();
    let alpha = constrain(flowRate * 250, 70, 230);
    fill(col[0], col[1], col[2], alpha);
    
    for (let i = 0; i < numParticles; i++) {
        let t = i / numParticles;
        
        // Add flow progress based on direction
        if (direction > 0) {
            t = (t + progressOffset) % 1.0;
        } else {
            t = (t - progressOffset) % 1.0;
            if (t < 0) t += 1.0;
        }
        
        let px = lerp(x1, x2, t) + ox;
        let py = lerp(y1, y2, t) + oy;
        
        circle(px, py, size);
    }
}
