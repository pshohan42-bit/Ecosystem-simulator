// renderer.js
// ─────────────────────────────────────────────────────────────────────────────
// CAMERA
let camX, camY;
let camZoom = 0.28;
let isPanning = false;
let panStartX, panStartY, camStartX, camStartY;

function initRenderer() {
    camX = width / 2 - (WORLD_W / 2) * camZoom;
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
                let zoneFactor = (typeof hydroZoneGrid !== 'undefined' && hydroZoneGrid[r]) ? hydroZoneGrid[r][c] : 1.0;
                let cellMax = envParams.waterMaxCapacity * zoneFactor;
                let w = constrain(waterField[r][c] / cellMax, 0, 1) * envParams.waterIntensity;
                
                let isInfinite = (typeof infiniteSpringGrid !== 'undefined' && infiniteSpringGrid[r] && infiniteSpringGrid[r][c]);
                if (isInfinite) {
                    // Infinite Spring Head: Pure crystal sapphire glow
                    rr = lerp(rr, 0, 0.95);
                    gg = lerp(gg, 160, 0.95);
                    bb = 255;
                } else if (zoneFactor < 0.6) {
                    // Arid Desert / Parched Zone: Warm sandy earthy tones
                    rr = lerp(230, 165, w * 0.7);
                    gg = lerp(205, 135, w * 0.7);
                    bb = lerp(160, 100, w * 0.7);
                } else if (zoneFactor > 1.4) {
                    // Wet Oasis / Deep Aquifer: Rich vibrant cyan-blue moisture
                    rr = lerp(rr, 6, w);
                    gg = lerp(gg, 120, w);
                    bb = lerp(bb, 235, w);
                } else {
                    // Temperate Plains: Crisp sky-blue moisture
                    rr = lerp(rr, 15, w);
                    gg = lerp(gg, 95, w);
                    bb = lerp(bb, 205, w);
                }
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

// Indices: 0=Photo, 1=Branch, 2=Motile, 3=Defense, 4=Storage, 5=Root, 6=Seed, 7=Sensing
const TRAIT_COLORS = [
    [34, 197, 94],   // 0: Photo (Leaf Green)
    [161, 98, 7],    // 1: Branch (Wood Brown)
    [234, 179, 8],   // 2: Motile (Amber Yellow)
    [239, 68, 68],   // 3: Defense (Crimson Red)
    [254, 243, 199], // 4: Storage (Cream White)
    [37, 99, 235],   // 5: Root (Deep Blue)
    [236, 72, 153],  // 6: Seed (Rose Pink)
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
        let flowIntensity = constrain(totalFlow * 5, 0, 1);

        if (n.alive && n.parentNode.alive) {
            let cr = lerp(80, 200, flowIntensity);
            let cg = lerp(60, 160, flowIntensity);
            let cb = lerp(40, 40, flowIntensity);
            stroke(cr, cg, cb, 200);
        } else {
            stroke(60, 60, 60, 80);
        }

        strokeWeight(max(0.5, connector.thickness));
        line(n.x, n.y, n.parentNode.x, n.parentNode.y);

        // ── Animated Flow Particles ─────────────────────────────────────────
        if (n.alive && n.parentNode.alive) {
            drawConnectorFlowParticles(n, n.parentNode, connector);
        }
    }

    // ── 8-Signal Visualizer Overlays (Phase 4) ──────────────────────────────
    drawSignalOverlays();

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

    }

    // ── Meristem Buds at the Front ──────────────────────────────────────────
    // Draw all active budding progress on top of node bodies
    for (let n of nodes) {
        if (n.alive && n.meristemBuildProgress > 0 && n.activeBuildSlot !== undefined) {
            let slotAngle = n.activeBuildSlot * n.getSlotIntervalAngle();
            let absoluteAngle = n.baseAngle + slotAngle;
            let visualSize = n.size * lerp(0.7, 1.0, n.turgor);
            let spawnDist = visualSize + 2.0;
            let budX = n.x + cos(absoluteAngle) * spawnDist;
            let budY = n.y + sin(absoluteAngle) * spawnDist;
            
            // Progressive swell from 35% to 80% of juvenile parent size
            let budRadius = max(2.5, lerp(visualSize * 0.35, visualSize * 0.80, n.meristemBuildProgress));

            // Pulsing construction glow
            let pulse = (sin(frameCount * 0.15) + 1) * 0.5;
            let glowAlpha = 140 + pulse * 100;

            push();
            // Outer construction aura
            stroke(56, 189, 248, glowAlpha);
            strokeWeight((1.5 + pulse * 1.5) / camZoom);
            fill(52, 211, 153, 200);
            circle(budX, budY, budRadius * 2);

            // Inner bud core
            fill(250, 204, 21, 240);
            noStroke();
            circle(budX, budY, budRadius * 1.1);

            // Radial progress indicator ring around the bud
            stroke(255, 255, 255, 230);
            strokeWeight(1.8 / camZoom);
            noFill();
            arc(budX, budY, budRadius * 2.6, budRadius * 2.6, -HALF_PI, -HALF_PI + TWO_PI * n.meristemBuildProgress);
            pop();
        }
    }

    // ── Selection & Debug Overlays ──────────────────────────────────────────
    // Draw selection outlines and debug info labels on top of everything
    for (let n of nodes) {
        let visualSize = n.alive ? 
            n.size * lerp(0.7, 1.0, n.turgor) : 
            n.size * lerp(1.0, 0.4, n.decompositionProgress);

        // Selection highlight
        if (typeof selectedNode !== 'undefined' && selectedNode === n) {
            stroke(255);
            strokeWeight(1 / camZoom);
            noFill();
            circle(n.x, n.y, visualSize * 2 + 6 / camZoom);
        }

        // Debug text on zoom
        if (n.alive && camZoom > 1.2) {
            fill(255, 255, 255, 180);
            noStroke();
            textSize(10 / camZoom);
            textAlign(LEFT, CENTER);
            let txt = `ID: ${n.id}\nΨw: ${nf(n.getWaterPotential(), 1, 2)}\nΨs: ${nf(n.getSugarPotential(), 1, 2)}\nTur: ${nf(n.turgor, 1, 2)}\nStr: ${nf(n.stress, 1, 2)}`;
            if (envParams.showSignals && typeof getDominantReceivedSignal === 'function') {
                let domSig = getDominantReceivedSignal(n);
                if (domSig.value > 0.01) {
                    txt += `\nSig: ${domSig.name} (${nf(domSig.value, 1, 2)})`;
                }
            }
            text(txt, n.x + visualSize + 4 / camZoom, n.y);
        }
    }

    // ── Creation State Connector Preview ──────────────────────────────────────
    if (typeof currentToolMode !== 'undefined' && currentToolMode === 'create' &&
        typeof creationState !== 'undefined' && creationState === 'placed_node' && newlyCreatedNode) {

        let mWorld = screenToWorld(mouseX, mouseY);

        // Find if hovering over a valid potential parent node
        let hoverMargin = 5 / camZoom;
        let hoverNode = null;
        if (typeof SpatialHashGrid !== 'undefined' && SpatialHashGrid.findNodeAt) {
            let candidate = SpatialHashGrid.findNodeAt(mWorld.x, mWorld.y, hoverMargin);
            if (candidate && candidate !== newlyCreatedNode) {
                hoverNode = candidate;
            }
        }
        if (!hoverNode) {
            for (let n of nodes) {
                if (n === newlyCreatedNode) continue;
                let d = dist(mWorld.x, mWorld.y, n.x, n.y);
                if (d <= n.size + hoverMargin) {
                    hoverNode = n;
                    break;
                }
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
// HELPER: Animated flow particles along connectors
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Draw animated water and sugar flow particles along a connector.
 * Water (cyan) and sugar (gold) travel on opposite sides of the line.
 * Particle count, size, speed, and opacity are all proportional to actual flow rate.
 */
function drawConnectorFlowParticles(child, parent, connector) {
    let dx = parent.x - child.x;
    let dy = parent.y - child.y;
    let len = Math.sqrt(dx * dx + dy * dy);
    if (len < 4) return;

    // Perpendicular unit vector — offsets water vs sugar to opposite sides
    let angle = Math.atan2(dy, dx);
    let perpX = -Math.sin(angle);
    let perpY = Math.cos(angle);

    // Offset distance scales with connector thickness
    let thickness = max(0.5, connector.thickness);
    let offsetDist = thickness * 0.4 + 1.5;

    // Water flow (cyan/blue)
    let wRate = connector.waterChannel.flowRate || 0;
    if (wRate > 0.003) {
        let wDir = (connector.waterChannel.flowVal || 0) >= 0 ? 1 : -1;
        drawFlowDots(
            child.x, child.y, parent.x, parent.y,
            perpX * offsetDist, perpY * offsetDist,
            wDir, wRate, [56, 189, 248], len
        );
    }

    // Sugar flow (gold/amber)
    let sRate = connector.sugarChannel.flowRate || 0;
    if (sRate > 0.003) {
        let sDir = (connector.sugarChannel.flowVal || 0) >= 0 ? 1 : -1;
        drawFlowDots(
            child.x, child.y, parent.x, parent.y,
            -perpX * offsetDist, -perpY * offsetDist,
            sDir, sRate, [251, 191, 36], len
        );
    }
}

/**
 * Draw animated dots flowing along a line segment.
 * @param {number} x1,y1     Start point (child node position)
 * @param {number} x2,y2     End point (parent node position)
 * @param {number} ox,oy     Perpendicular offset (for side-by-side channels)
 * @param {number} direction  1 = child→parent, -1 = parent→child
 * @param {number} flowRate   Absolute flow rate (units/tick)
 * @param {number[]} col      RGB color array
 * @param {number} len        Length of the connector in world units
 */
function drawFlowDots(x1, y1, x2, y2, ox, oy, direction, flowRate, col, len) {
    // Number of particles: more flow = more dots, at least 1
    let numDots = constrain(Math.round(len / 18 * constrain(flowRate * 6, 0.3, 1.5)), 1, 12);

    // Dot radius: larger dots = more flow volume
    let dotSize = constrain(flowRate * 10 + 0.8, 1.0, 3.5);

    // Animation speed: faster flow = faster animation
    let speed = constrain(flowRate * 6.0, 0.3, 3.5);

    // Phase offset animates over time
    let phase = (simTickCount * speed * 0.012);

    noStroke();
    let alpha = constrain(flowRate * 200, 50, 220);
    fill(col[0], col[1], col[2], alpha);

    for (let i = 0; i < numDots; i++) {
        // Evenly space dots along the line, then animate
        let t = (i / numDots + phase) % 1.0;

        // Reverse direction if flowing parent→child
        if (direction < 0) t = 1.0 - t;

        let px = lerp(x1, x2, t) + ox;
        let py = lerp(y1, y2, t) + oy;

        circle(px, py, dotSize * 2);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// 8-SIGNAL VISUALIZER OVERLAYS (Phase 4)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Renders glowing signal halos around nodes when Signal Overlay is enabled.
 */
function drawSignalOverlays() {
    if (!envParams.showSignals || typeof nodes === 'undefined') return;

    let isAll = (envParams.signalChannel === 'all');
    let targetChannel = isAll ? -1 : parseInt(envParams.signalChannel);

    for (let n of nodes) {
        if (!n.alive) continue;

        let visualSize = n.size * lerp(0.7, 1.0, n.turgor);

        if (isAll) {
            // Render composite signals for all channels where received > 0.04
            for (let i = 0; i < 8; i++) {
                let sig = n.receivedSignals[i];
                if (sig > 0.04) {
                    let col = (typeof SIGNAL_COLORS !== 'undefined') ? SIGNAL_COLORS[i] : TRAIT_COLORS[i];
                    let pulse = Math.sin(simTickCount * 0.04 + i * 0.8 + n.id) * 2.0;
                    let haloRadius = visualSize + sig * (visualSize * 1.5 + 12);

                    // Soft outer aura
                    noStroke();
                    fill(col[0], col[1], col[2], sig * 55);
                    circle(n.x, n.y, (haloRadius + pulse) * 2);

                    // Inner border ring
                    stroke(col[0], col[1], col[2], sig * 110);
                    strokeWeight(1 / camZoom);
                    noFill();
                    circle(n.x, n.y, (haloRadius + pulse) * 1.6);
                }
            }
        } else if (!isNaN(targetChannel) && targetChannel >= 0 && targetChannel < 8) {
            // Render specific selected signal channel
            let sig = n.receivedSignals[targetChannel];
            if (sig > 0.02) {
                let col = (typeof SIGNAL_COLORS !== 'undefined') ? SIGNAL_COLORS[targetChannel] : TRAIT_COLORS[targetChannel];
                let pulse = Math.sin(simTickCount * 0.05 + n.id * 0.5) * 2.5;
                let maxHalo = visualSize + sig * (visualSize * 2.2 + 18);

                // Outer soft radiant aura
                noStroke();
                fill(col[0], col[1], col[2], sig * 75);
                circle(n.x, n.y, (maxHalo + pulse) * 2);

                // Mid glow core
                fill(col[0], col[1], col[2], sig * 120);
                circle(n.x, n.y, (visualSize + sig * (visualSize * 1.1 + 8)) * 2);

                // Outer boundary wave ring
                stroke(col[0], col[1], col[2], sig * 180);
                strokeWeight(1.5 / camZoom);
                noFill();
                circle(n.x, n.y, (maxHalo + pulse) * 1.8);
            }
        }
    }
}


