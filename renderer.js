// renderer.js
// ─────────────────────────────────────────────────────────────────────────────
// HARDWARE-ACCELERATED WEBGL 2.0 INSTANCED RENDERING ENGINE
// Author: Pranto Shohan <pshohan42@gmail.com>
// 
// This module implements high-throughput WebGL2 instanced rendering:
// 1. Environmental Field Grid: 1 draw call using GPU data texture + procedural shader.
// 2. Vascular Connectors: 1 instanced draw call (unit quad line extrusion).
// 3. Organ Nodes: 1 instanced draw call (multi-feature circle SDF for body, turgor ring, sugar core).
// 4. Interactive Overlays: 2D canvas pass for selection indicators, meristem arcs, and tool cursors.
// ─────────────────────────────────────────────────────────────────────────────

// CAMERA STATE
let camX, camY;
let camZoom = 0.28;
let isPanning = false;
let panStartX, panStartY, camStartX, camStartY;

// TRAIT COLORS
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

// WEBGL CONTEXT & GPU RESOURCE REPOSITORIES
let gl = null;
let glCanvas = null;

// Shader Programs
let fieldProg = null;
let connectorProg = null;
let nodeProg = null;

// Field GPU Resources
let fieldQuadVAO = null;
let fieldTexture = null;
let fieldDataBuffer = null;

// Connector GPU Resources
let connectorVAO = null;
let connectorVBO = null;
let connectorData = null;
let maxConnectors = 65536;

// Node GPU Resources
let nodeVAO = null;
let nodeVBO = null;
let nodeData = null;
let maxNodes = 65536;

// ─────────────────────────────────────────────────────────────────────────────
// SHADER COMPILATION & PROGRAM LINKING HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function glCompileShader(glCtx, type, source) {
    let shader = glCtx.createShader(type);
    if (!shader) return null;
    glCtx.shaderSource(shader, source.trim());
    glCtx.compileShader(shader);
    if (!glCtx.getShaderParameter(shader, glCtx.COMPILE_STATUS)) {
        let info = glCtx.getShaderInfoLog(shader);
        console.error('WebGL Shader Compilation Error:', info, source);
        glCtx.deleteShader(shader);
        return null;
    }
    return shader;
}

function glLinkProgram(glCtx, vsSource, fsSource) {
    let vs = glCompileShader(glCtx, glCtx.VERTEX_SHADER, vsSource);
    let fs = glCompileShader(glCtx, glCtx.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return null;

    let program = glCtx.createProgram();
    glCtx.attachShader(program, vs);
    glCtx.attachShader(program, fs);
    glCtx.linkProgram(program);

    if (!glCtx.getProgramParameter(program, glCtx.LINK_STATUS)) {
        console.error('WebGL Program Linking Error:', glCtx.getProgramInfoLog(program));
        glCtx.deleteProgram(program);
        return null;
    }
    return program;
}

// ─────────────────────────────────────────────────────────────────────────────
// GLSL SHADER SOURCES (OpenGL ES 3.00)
// ─────────────────────────────────────────────────────────────────────────────

// 1. Environmental Field Shaders
const FIELD_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_pos; // (0,0) to (1,1)

uniform vec4 u_camera;     // x: camX, y: camY, z: camZoom
uniform vec2 u_resolution; // canvas width, height
uniform vec2 u_worldSize;  // WORLD_W, WORLD_H

out vec2 v_uv;

void main() {
    v_uv = a_pos;
    vec2 worldPos = a_pos * u_worldSize;
    vec2 screenPos = worldPos * u_camera.z + u_camera.xy;
    vec2 clipPos = (screenPos / u_resolution) * 2.0 - 1.0;
    clipPos.y = -clipPos.y;
    gl_Position = vec4(clipPos, 0.0, 1.0);
}
`;

const FIELD_FS = `#version 300 es
precision highp float;

in vec2 v_uv;

uniform sampler2D u_fieldTex;
uniform vec2 u_worldSize;
uniform float u_showWater;
uniform float u_showNutrients;
uniform float u_showLight;
uniform float u_showClouds;
uniform float u_daylight;
uniform float u_ambientFloor;
uniform float u_shadowStrength;
uniform float u_waterIntensity;
uniform float u_nutrientIntensity;

// Max 10 dynamic clouds
uniform vec4 u_clouds[10]; // x, y, rx, ry
uniform float u_cloudDensity[10];

out vec4 fragColor;

void main() {
    // Sample terrain field data: R=waterRatio, G=nutrientRatio, B=zoneFactor, A=unused
    vec4 field = texture(u_fieldTex, v_uv);
    float w = clamp(field.r * u_waterIntensity, 0.0, 1.0);
    float n = clamp(field.g * u_nutrientIntensity, 0.0, 1.0);
    float zone = field.b;

    vec3 col = vec3(1.0);

    if (u_showWater > 0.5) {
        vec3 springCol = vec3(0.0, 160.0/255.0, 1.0);
        vec3 aridCol = vec3(
            mix(230.0/255.0, 165.0/255.0, w * 0.7),
            mix(205.0/255.0, 135.0/255.0, w * 0.7),
            mix(160.0/255.0, 100.0/255.0, w * 0.7)
        );
        vec3 temperateCol = mix(vec3(1.0), vec3(15.0/255.0, 95.0/255.0, 205.0/255.0), w);
        vec3 oasisCol = mix(vec3(1.0), vec3(6.0/255.0, 120.0/255.0, 235.0/255.0), w);

        // Smooth transition across hydrological biomes
        float tAridToTemp = smoothstep(0.45, 0.75, max(zone, 0.0));
        vec3 terrainCol = mix(aridCol, temperateCol, tAridToTemp);
        float tTempToOasis = smoothstep(1.3, 1.7, max(zone, 0.0));
        terrainCol = mix(terrainCol, oasisCol, tTempToOasis);

        if (zone < 0.0) {
            float springMask = clamp(-zone, 0.0, 1.0);
            col = mix(terrainCol, springCol, springMask * 0.95);
        } else {
            col = terrainCol;
        }
    }

    if (u_showNutrients > 0.5) {
        col.r = mix(col.r, 139.0/255.0, n);
        col.g = mix(col.g, 69.0/255.0, n);
        col.b = mix(col.b, 19.0/255.0, n);
    }

    // Cloud shadow & atmospheric daylight
    float light = 1.0;
    if (u_showLight > 0.5) {
        float maxShadow = 0.0;
        if (u_showClouds > 0.5) {
            vec2 worldPos = v_uv * u_worldSize;
            for (int i = 0; i < 10; i++) {
                vec4 cl = u_clouds[i];
                if (cl.z > 0.0) {
                    float dx = (worldPos.x - cl.x) / cl.z;
                    float dy = (worldPos.y - cl.y) / cl.w;
                    float d2 = dx * dx + dy * dy;
                    if (d2 < 1.0) {
                        float s = (1.0 - d2) * (1.0 - d2) * u_cloudDensity[i];
                        if (s > maxShadow) maxShadow = s;
                    }
                }
            }
        }
        light = u_ambientFloor + (1.0 - u_ambientFloor) * u_daylight * (1.0 - maxShadow * u_shadowStrength);
    }

    col *= light;
    fragColor = vec4(col, 1.0);
}
`;

// 2. Vascular Connector Shaders (Instanced line quads)
const CONNECTOR_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_vertex;    // Unit line quad: [-0.5, 0.0] to [0.5, 1.0]
layout(location = 1) in vec2 a_p1;        // Child pos
layout(location = 2) in vec2 a_p2;        // Parent pos
layout(location = 3) in float a_thick;    // Connector thickness
layout(location = 4) in vec4 a_color;     // Connector RGBA

uniform vec4 u_camera;     // x: camX, y: camY, z: camZoom
uniform vec2 u_resolution; // canvas width, height

out vec4 v_color;
out float v_distEdge;

void main() {
    vec2 delta = a_p2 - a_p1;
    float len = length(delta);
    vec2 dir = len > 0.001 ? delta / len : vec2(0.0, 1.0);
    vec2 perp = vec2(-dir.y, dir.x);

    // Enforce minimum thickness in screen pixels for visibility on zoom out
    float minThickWorld = 2.0 / u_camera.z;
    float actualThick = max(a_thick, minThickWorld);

    vec2 worldPos = a_p1 + dir * (a_vertex.y * len) + perp * (a_vertex.x * actualThick);
    vec2 screenPos = worldPos * u_camera.z + u_camera.xy;
    vec2 clipPos = (screenPos / u_resolution) * 2.0 - 1.0;
    clipPos.y = -clipPos.y;

    gl_Position = vec4(clipPos, 0.0, 1.0);
    v_color = a_color;
    v_distEdge = a_vertex.x * 2.0; // [-1.0, 1.0] across line thickness
}
`;

const CONNECTOR_FS = `#version 300 es
precision highp float;

in vec4 v_color;
in float v_distEdge;

out vec4 fragColor;

void main() {
    float distEdge = abs(v_distEdge);
    float alpha = 1.0 - smoothstep(0.70, 1.0, distEdge);
    fragColor = vec4(v_color.rgb, v_color.a * alpha);
}
`;

// 3. Node Shaders (Instanced billboard quads with analytical SDF)
const NODE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_vertex; // Unit quad in [-1.5, 1.5]
layout(location = 1) in vec2 a_pos;    // World pos (x, y)
layout(location = 2) in float a_radius;// visualSize
layout(location = 3) in vec4 a_color;  // Body RGBA
layout(location = 4) in float a_turgor;// Turgor (0..1)
layout(location = 5) in float a_sugar; // Sugar ratio (0..1)
layout(location = 6) in float a_isDead;// 1.0 if dead, 0.0 if alive

uniform vec4 u_camera;
uniform vec2 u_resolution;

out vec2 v_uv;
out vec4 v_color;
out float v_turgor;
out float v_sugar;
out float v_isDead;
out float v_radius;

void main() {
    v_uv = a_vertex;
    v_color = a_color;
    v_turgor = a_turgor;
    v_sugar = a_sugar;
    v_isDead = a_isDead;
    v_radius = a_radius;

    vec2 worldPos = a_pos + a_vertex * a_radius;
    vec2 screenPos = worldPos * u_camera.z + u_camera.xy;
    vec2 clipPos = (screenPos / u_resolution) * 2.0 - 1.0;
    clipPos.y = -clipPos.y;

    gl_Position = vec4(clipPos, 0.0, 1.0);
}
`;

const NODE_FS = `#version 300 es
precision highp float;

in vec2 v_uv;
in vec4 v_color;
in float v_turgor;
in float v_sugar;
in float v_isDead;
in float v_radius;

uniform vec4 u_camera;

out vec4 fragColor;

void main() {
    float dist = length(v_uv);
    if (dist > 1.45) {
        discard;
    }

    // Screen-space pixel antialiasing width
    float pixelSize = 1.0 / max(0.001, v_radius * u_camera.z);
    float aa = clamp(pixelSize * 1.5, 0.015, 0.25);

    vec4 finalColor = vec4(0.0);

    // 1. Water Turgor Ring (Rendered as halo outside node boundary)
    if (v_isDead < 0.5 && v_turgor > 0.05) {
        float ringCenter = 1.15;
        float ringWidth = 0.25 * v_turgor;
        float ringDist = abs(dist - ringCenter);
        float ringAlpha = (1.0 - smoothstep(ringWidth - aa, ringWidth + aa, ringDist)) * (v_turgor * 0.70);
        vec4 ringCol = vec4(37.0/255.0, 99.0/255.0, 235.0/255.0, ringAlpha);
        finalColor = ringCol;
    }

    // 2. Node Body (dist <= 1.0)
    if (dist <= 1.0 + aa) {
        float bodyAlpha = 1.0 - smoothstep(1.0 - aa, 1.0, dist);
        vec4 bodyCol = vec4(v_color.rgb, v_color.a * bodyAlpha);

        // 3. Sugar Core (inner white core)
        if (v_isDead < 0.5 && v_sugar > 0.05) {
            float coreRadius = v_sugar * 0.6;
            if (dist <= coreRadius + aa) {
                float coreAlpha = 1.0 - smoothstep(coreRadius - aa, coreRadius, dist);
                vec4 sugarCol = vec4(1.0, 1.0, 1.0, 0.86 * coreAlpha);
                bodyCol = mix(bodyCol, sugarCol, sugarCol.a);
            }
        }

        // Composite body over turgor ring
        finalColor = mix(finalColor, bodyCol, bodyCol.a);
    }

    if (finalColor.a < 0.01) {
        discard;
    }

    fragColor = finalColor;
}
`;

// ─────────────────────────────────────────────────────────────────────────────
// INITIALIZATION
// ─────────────────────────────────────────────────────────────────────────────

function initRenderer() {
    camX = width / 2 - (WORLD_W / 2) * camZoom;
    camY = height / 2 - (WORLD_H / 2) * camZoom;

    initWebGL();
}

function initWebGL() {
    glCanvas = document.getElementById('webgl-canvas');
    if (!glCanvas) {
        let container = document.getElementById('canvas-container');
        if (!container) return;
        glCanvas = document.createElement('canvas');
        glCanvas.id = 'webgl-canvas';
        container.insertBefore(glCanvas, container.firstChild);
    }

    let container = document.getElementById('canvas-container');
    glCanvas.width = container ? container.clientWidth : window.innerWidth;
    glCanvas.height = container ? container.clientHeight : window.innerHeight;

    try {
        gl = glCanvas.getContext('webgl2', {
            alpha: false,
            antialias: true,
            depth: false,
            powerPreference: 'high-performance'
        });
    } catch (e) {
        console.warn('WebGL2 context initialization failed, falling back to 2D canvas:', e);
        gl = null;
        return;
    }

    if (!gl) {
        console.warn('WebGL2 is not supported in this browser.');
        return;
    }

    // Enable standard alpha blending
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);

    // 1. Compile Programs
    fieldProg = glLinkProgram(gl, FIELD_VS, FIELD_FS);
    connectorProg = glLinkProgram(gl, CONNECTOR_VS, CONNECTOR_FS);
    nodeProg = glLinkProgram(gl, NODE_VS, NODE_FS);

    if (!fieldProg || !connectorProg || !nodeProg) {
        console.error('Failed to initialize WebGL2 programs.');
        gl = null;
        return;
    }

    // 2. Setup Field Quad & Texture
    fieldQuadVAO = gl.createVertexArray();
    gl.bindVertexArray(fieldQuadVAO);

    let fieldQuadVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fieldQuadVBO);
    // 2 triangles covering [0, 0] to [1, 1]
    const quadVertices = new Float32Array([
        0.0, 0.0,
        1.0, 0.0,
        0.0, 1.0,
        0.0, 1.0,
        1.0, 0.0,
        1.0, 1.0
    ]);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Request extensions for floating-point textures and filtering
    const extFloatLinear = gl.getExtension('OES_texture_float_linear');
    gl.getExtension('EXT_color_buffer_float');

    // Create 160x100 Field Data Texture
    fieldTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const filter = extFloatLinear ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);

    fieldDataBuffer = new Float32Array(GRID_ROWS * GRID_COLS * 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, GRID_COLS, GRID_ROWS, 0, gl.RGBA, gl.FLOAT, fieldDataBuffer);

    // 3. Setup Connector VAO & Buffers
    connectorVAO = gl.createVertexArray();
    gl.bindVertexArray(connectorVAO);

    let connBaseVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, connBaseVBO);
    // Unit quad segment from [0.0] to [1.0] along length, [-0.5, 0.5] along width
    const connQuad = new Float32Array([
        -0.5, 0.0,
         0.5, 0.0,
        -0.5, 1.0,
        -0.5, 1.0,
         0.5, 0.0,
         0.5, 1.0
    ]);
    gl.bufferData(gl.ARRAY_BUFFER, connQuad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Instanced VBO: 9 floats per connector [p1(2), p2(2), thick(1), color(4)]
    connectorData = new Float32Array(maxConnectors * 9);
    connectorVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, connectorVBO);
    gl.bufferData(gl.ARRAY_BUFFER, connectorData.byteLength, gl.DYNAMIC_DRAW);

    const CONN_STRIDE = 9 * 4;
    // a_p1 (location = 1)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, CONN_STRIDE, 0);
    gl.vertexAttribDivisor(1, 1);
    // a_p2 (location = 2)
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, CONN_STRIDE, 2 * 4);
    gl.vertexAttribDivisor(2, 1);
    // a_thick (location = 3)
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, CONN_STRIDE, 4 * 4);
    gl.vertexAttribDivisor(3, 1);
    // a_color (location = 4)
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, CONN_STRIDE, 5 * 4);
    gl.vertexAttribDivisor(4, 1);

    // 4. Setup Node VAO & Buffers
    nodeVAO = gl.createVertexArray();
    gl.bindVertexArray(nodeVAO);

    let nodeBaseVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nodeBaseVBO);
    // Unit billboard quad spanning [-1.5, 1.5]
    const nodeQuad = new Float32Array([
        -1.5, -1.5,
         1.5, -1.5,
        -1.5,  1.5,
        -1.5,  1.5,
         1.5, -1.5,
         1.5,  1.5
    ]);
    gl.bufferData(gl.ARRAY_BUFFER, nodeQuad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // Instanced VBO: 10 floats per node [pos(2), radius(1), color(4), turgor(1), sugar(1), isDead(1)]
    nodeData = new Float32Array(maxNodes * 10);
    nodeVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nodeVBO);
    gl.bufferData(gl.ARRAY_BUFFER, nodeData.byteLength, gl.DYNAMIC_DRAW);

    const NODE_STRIDE = 10 * 4;
    // a_pos (location = 1)
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, NODE_STRIDE, 0);
    gl.vertexAttribDivisor(1, 1);
    // a_radius (location = 2)
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, NODE_STRIDE, 2 * 4);
    gl.vertexAttribDivisor(2, 1);
    // a_color (location = 3)
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, NODE_STRIDE, 3 * 4);
    gl.vertexAttribDivisor(3, 1);
    // a_turgor (location = 4)
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, NODE_STRIDE, 7 * 4);
    gl.vertexAttribDivisor(4, 1);
    // a_sugar (location = 5)
    gl.enableVertexAttribArray(5);
    gl.vertexAttribPointer(5, 1, gl.FLOAT, false, NODE_STRIDE, 8 * 4);
    gl.vertexAttribDivisor(5, 1);
    // a_isDead (location = 6)
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 1, gl.FLOAT, false, NODE_STRIDE, 9 * 4);
    gl.vertexAttribDivisor(6, 1);

    gl.bindVertexArray(null);
}

function resizeRenderer(w, h) {
    if (glCanvas) {
        glCanvas.width = w;
        glCanvas.height = h;
    }
    if (gl) {
        gl.viewport(0, 0, w, h);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// DRAW ENVIRONMENTAL FIELDS
// ─────────────────────────────────────────────────────────────────────────────

function drawFields() {
    if (!gl) {
        drawFieldsFallback();
        return;
    }

    // 1. Clear WebGL screen to background color
    gl.clearColor(8 / 255, 7 / 255, 5 / 255, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // 2. Pack 160x100 environmental simulation grid into float buffer
    let idx = 0;
    let waterMax = envParams.waterMaxCapacity;
    for (let r = 0; r < GRID_ROWS; r++) {
        let wRow = waterField[r];
        let nRow = nutrientField[r];
        let zRow = hydroZoneGrid[r];
        let sRow = infiniteSpringGrid[r];

        for (let c = 0; c < GRID_COLS; c++) {
            let zf = zRow ? zRow[c] : 1.0;
            let isSpring = sRow && sRow[c];
            let cellMax = waterMax * zf;

            fieldDataBuffer[idx]     = cellMax > 0 ? (wRow[c] / cellMax) : 0.0;
            fieldDataBuffer[idx + 1] = nRow[c];
            fieldDataBuffer[idx + 2] = isSpring ? -1.0 : zf;
            fieldDataBuffer[idx + 3] = 1.0;
            idx += 4;
        }
    }

    // 3. Upload sub-image to GPU
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID_COLS, GRID_ROWS, gl.RGBA, gl.FLOAT, fieldDataBuffer);

    // 4. Render World Quad in 1 draw call
    gl.useProgram(fieldProg);
    gl.uniform1i(gl.getUniformLocation(fieldProg, 'u_fieldTex'), 0);
    gl.uniform4f(gl.getUniformLocation(fieldProg, 'u_camera'), camX, camY, camZoom, 0.0);
    gl.uniform2f(gl.getUniformLocation(fieldProg, 'u_resolution'), glCanvas.width, glCanvas.height);
    gl.uniform2f(gl.getUniformLocation(fieldProg, 'u_worldSize'), WORLD_W, WORLD_H);

    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_showWater'), envParams.showWater ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_showNutrients'), envParams.showNutrients ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_showLight'), envParams.showLight ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_showClouds'), envParams.showClouds ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_daylight'), daylightLevel());
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_ambientFloor'), envParams.ambientFloor);
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_shadowStrength'), envParams.shadowStrength);
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_waterIntensity'), envParams.waterIntensity);
    gl.uniform1f(gl.getUniformLocation(fieldProg, 'u_nutrientIntensity'), envParams.nutrientIntensity);

    // Pass up to 10 clouds to fragment shader for GPU shadow calculation
    for (let i = 0; i < 10; i++) {
        let cl = clouds[i];
        let locCl = gl.getUniformLocation(fieldProg, `u_clouds[${i}]`);
        let locDen = gl.getUniformLocation(fieldProg, `u_cloudDensity[${i}]`);
        if (cl && locCl) {
            gl.uniform4f(locCl, cl.x, cl.y, cl.rx, cl.ry);
            gl.uniform1f(locDen, cl.density);
        } else if (locCl) {
            gl.uniform4f(locCl, 0, 0, 0, 0);
            gl.uniform1f(locDen, 0);
        }
    }

    gl.bindVertexArray(fieldQuadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
}

// ─────────────────────────────────────────────────────────────────────────────
// DRAW CONNECTORS & NODES (INSTANCED HARDWARE DRAW CALLS)
// ─────────────────────────────────────────────────────────────────────────────

function drawNodes() {
    if (typeof nodes === 'undefined' || !nodes) return;

    if (!gl) {
        drawNodesFallback();
        return;
    }

    // ── 1. Batch Vascular Connectors ─────────────────────────────────────────
    let connCount = 0;
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        let p = n.parentNode;
        if (!p || n.isDetached) continue;

        if (connCount >= maxConnectors) {
            // Dynamically double buffer capacity
            maxConnectors *= 2;
            let newBuf = new Float32Array(maxConnectors * 9);
            newBuf.set(connectorData);
            connectorData = newBuf;
            gl.bindBuffer(gl.ARRAY_BUFFER, connectorVBO);
            gl.bufferData(gl.ARRAY_BUFFER, connectorData.byteLength, gl.DYNAMIC_DRAW);
        }

        let connector = n.connector;
        let totalFlow = (connector.waterChannel ? connector.waterChannel.flowRate : 0) + 
                         (connector.sugarChannel ? connector.sugarChannel.flowRate : 0);
        let flowIntensity = Math.min(1.0, Math.max(0.0, totalFlow * 5.0));

        let cr, cg, cb, ca;
        if (n.alive && p.alive) {
            cr = (80 + (200 - 80) * flowIntensity) / 255;
            cg = (60 + (160 - 60) * flowIntensity) / 255;
            cb = 40 / 255;
            ca = 200 / 255;
        } else {
            cr = 60 / 255; cg = 60 / 255; cb = 60 / 255; ca = 80 / 255;
        }

        let thick = Math.max(0.5, connector.thickness || 1.0);
        let cIdx = connCount * 9;
        connectorData[cIdx + 0] = n.x;
        connectorData[cIdx + 1] = n.y;
        connectorData[cIdx + 2] = p.x;
        connectorData[cIdx + 3] = p.y;
        connectorData[cIdx + 4] = thick;
        connectorData[cIdx + 5] = cr;
        connectorData[cIdx + 6] = cg;
        connectorData[cIdx + 7] = cb;
        connectorData[cIdx + 8] = ca;
        connCount++;
    }

    if (connCount > 0) {
        gl.useProgram(connectorProg);
        gl.uniform4f(gl.getUniformLocation(connectorProg, 'u_camera'), camX, camY, camZoom, 0.0);
        gl.uniform2f(gl.getUniformLocation(connectorProg, 'u_resolution'), glCanvas.width, glCanvas.height);

        gl.bindBuffer(gl.ARRAY_BUFFER, connectorVBO);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, connectorData.subarray(0, connCount * 9));

        gl.bindVertexArray(connectorVAO);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, connCount);
        gl.bindVertexArray(null);
    }

    // ── 2. Batch Organ Nodes ─────────────────────────────────────────────────
    let nodeCount = 0;
    for (let i = 0; i < nodes.length; i++) {
        let n = nodes[i];
        if (nodeCount >= maxNodes) {
            maxNodes *= 2;
            let newBuf = new Float32Array(maxNodes * 10);
            newBuf.set(nodeData);
            nodeData = newBuf;
            gl.bindBuffer(gl.ARRAY_BUFFER, nodeVBO);
            gl.bufferData(gl.ARRAY_BUFFER, nodeData.byteLength, gl.DYNAMIC_DRAW);
        }

        let nIdx = nodeCount * 10;
        let isDead = n.alive ? 0.0 : 1.0;

        if (!n.alive) {
            let decomp = n.decompositionProgress || 0.0;
            let alpha = (160 + (20 - 160) * decomp) / 255;
            let grey = (80 + (40 - 80) * decomp) / 255;
            let deadSize = n.size * (1.0 + (0.4 - 1.0) * decomp);

            nodeData[nIdx + 0] = n.x;
            nodeData[nIdx + 1] = n.y;
            nodeData[nIdx + 2] = deadSize;
            nodeData[nIdx + 3] = grey;
            nodeData[nIdx + 4] = grey;
            nodeData[nIdx + 5] = grey;
            nodeData[nIdx + 6] = alpha;
            nodeData[nIdx + 7] = 0.0; // turgor
            nodeData[nIdx + 8] = 0.0; // sugar
            nodeData[nIdx + 9] = 1.0; // isDead
        } else {
            // Find dominant trait
            let maxTrait = 0;
            let domIdx = 0;
            for (let t = 0; t < 8; t++) {
                if (n.traits[t] > maxTrait) {
                    maxTrait = n.traits[t];
                    domIdx = t;
                }
            }

            let c = TRAIT_COLORS[domIdx];
            let ageNorm = Math.min(1.0, Math.max(0.0, (n.age || 0) / 300));
            let ageFactor = 1.5 + (0.8 - 1.5) * ageNorm;
            let healthFactor = Math.min(1.0, Math.max(0.3, 1.0 - (n.stress || 0.0)));

            let finalR = (120 + (c[0] * ageFactor - 120) * healthFactor) / 255;
            let finalG = (120 + (c[1] * ageFactor - 120) * healthFactor) / 255;
            let finalB = (120 + (c[2] * ageFactor - 120) * healthFactor) / 255;

            let visualSize = n.size * (0.7 + 0.3 * (n.turgor || 1.0));
            let cap = typeof n.getSugarCapacity === 'function' ? n.getSugarCapacity() : 10;
            let sugarRatio = Math.min(1.0, Math.max(0.0, (n.sugar || 0) / Math.max(1.0, cap)));

            nodeData[nIdx + 0] = n.x;
            nodeData[nIdx + 1] = n.y;
            nodeData[nIdx + 2] = visualSize;
            nodeData[nIdx + 3] = finalR;
            nodeData[nIdx + 4] = finalG;
            nodeData[nIdx + 5] = finalB;
            nodeData[nIdx + 6] = 1.0;
            nodeData[nIdx + 7] = n.turgor || 0.0;
            nodeData[nIdx + 8] = sugarRatio;
            nodeData[nIdx + 9] = 0.0; // living
        }

        nodeCount++;
    }

    if (nodeCount > 0) {
        gl.useProgram(nodeProg);
        gl.uniform4f(gl.getUniformLocation(nodeProg, 'u_camera'), camX, camY, camZoom, 0.0);
        gl.uniform2f(gl.getUniformLocation(nodeProg, 'u_resolution'), glCanvas.width, glCanvas.height);

        gl.bindBuffer(gl.ARRAY_BUFFER, nodeVBO);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, nodeData.subarray(0, nodeCount * 10));

        gl.bindVertexArray(nodeVAO);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nodeCount);
        gl.bindVertexArray(null);
    }

    // ── 3. Render High-Detail Overlays on 2D Transparent Layer ────────────────
    renderInteractiveOverlays();
}

/**
 * Renders interactive items, active meristem buds, and tool previews
 * cleanly on the 2D overlay canvas with zero GPU state switching.
 */
function renderInteractiveOverlays() {
    // ── Meristem Buds (Active construction arcs) ────────────────────────────
    for (let n of nodes) {
        if (n.alive && n.meristemBuildProgress > 0 && n.activeBuildSlot !== undefined) {
            let slotInterval = typeof n.getSlotIntervalAngle === 'function' ? n.getSlotIntervalAngle() : (Math.PI / 3);
            let slotAngle = n.activeBuildSlot * slotInterval;
            let absoluteAngle = (n.baseAngle || 0) + slotAngle;
            let visualSize = n.size * (0.7 + 0.3 * (n.turgor || 1.0));
            let spawnDist = visualSize + 2.0;
            let budX = n.x + Math.cos(absoluteAngle) * spawnDist;
            let budY = n.y + Math.sin(absoluteAngle) * spawnDist;
            let budRadius = Math.max(2.5, visualSize * (0.35 + 0.45 * n.meristemBuildProgress));

            let pulse = (Math.sin(frameCount * 0.15) + 1) * 0.5;
            let glowAlpha = 140 + pulse * 100;

            push();
            stroke(56, 189, 248, glowAlpha);
            strokeWeight((1.5 + pulse * 1.5) / camZoom);
            fill(52, 211, 153, 200);
            circle(budX, budY, budRadius * 2);

            fill(250, 204, 21, 240);
            noStroke();
            circle(budX, budY, budRadius * 1.1);

            stroke(255, 255, 255, 230);
            strokeWeight(1.8 / camZoom);
            noFill();
            arc(budX, budY, budRadius * 2.6, budRadius * 2.6, -HALF_PI, -HALF_PI + TWO_PI * n.meristemBuildProgress);
            pop();
        }
    }

    // ── Selection Highlight ─────────────────────────────────────────────────
    if (typeof selectedNode !== 'undefined' && selectedNode) {
        let visualSize = selectedNode.alive ? 
            selectedNode.size * (0.7 + 0.3 * (selectedNode.turgor || 1.0)) : 
            selectedNode.size * (1.0 + (0.4 - 1.0) * (selectedNode.decompositionProgress || 0.0));
        stroke(255);
        strokeWeight(1.5 / camZoom);
        noFill();
        circle(selectedNode.x, selectedNode.y, visualSize * 2 + 6 / camZoom);
    }

    // ── Signal Visualizer Overlays ──────────────────────────────────────────
    if (typeof envParams !== 'undefined' && envParams.showSignals) {
        drawSignalOverlays();
    }

    // ── Animated Flow Particles along Connectors ────────────────────────────
    for (let n of nodes) {
        if (n.alive && n.parentNode && n.parentNode.alive && !n.isDetached) {
            drawConnectorFlowParticles(n, n.parentNode, n.connector);
        }
    }

    // ── Tool Mode Cursor Overlays ───────────────────────────────────────────
    renderToolCursors();
}

function drawConnectorFlowParticles(child, parent, connector) {
    if (!connector) return;
    let dx = parent.x - child.x;
    let dy = parent.y - child.y;
    let len = Math.sqrt(dx * dx + dy * dy);
    if (len < 4) return;

    let angle = Math.atan2(dy, dx);
    let perpX = -Math.sin(angle);
    let perpY = Math.cos(angle);

    let thickness = Math.max(0.5, connector.thickness || 1.0);
    let offsetDist = thickness * 0.4 + 1.5;

    let wRate = connector.waterChannel ? (connector.waterChannel.flowRate || 0) : 0;
    if (wRate > 0.003) {
        let wDir = (connector.waterChannel.flowVal || 0) >= 0 ? 1 : -1;
        drawFlowDots(child.x, child.y, parent.x, parent.y, perpX * offsetDist, perpY * offsetDist, wDir, wRate, [56, 189, 248], len);
    }

    let sRate = connector.sugarChannel ? (connector.sugarChannel.flowRate || 0) : 0;
    if (sRate > 0.003) {
        let sDir = (connector.sugarChannel.flowVal || 0) >= 0 ? 1 : -1;
        drawFlowDots(child.x, child.y, parent.x, parent.y, -perpX * offsetDist, -perpY * offsetDist, sDir, sRate, [251, 191, 36], len);
    }
}

function drawFlowDots(x1, y1, x2, y2, ox, oy, direction, flowRate, col, len) {
    let numDots = Math.max(1, Math.min(12, Math.round(len / 18 * Math.min(1.5, Math.max(0.3, flowRate * 6)))));
    let dotSize = Math.min(3.5, Math.max(1.0, flowRate * 10 + 0.8));
    let speed = Math.min(3.5, Math.max(0.3, flowRate * 6.0));
    let phase = (simTickCount * speed * 0.012);

    noStroke();
    let alpha = Math.min(220, Math.max(50, flowRate * 200));
    fill(col[0], col[1], col[2], alpha);

    for (let i = 0; i < numDots; i++) {
        let t = (i / numDots + phase) % 1.0;
        if (direction < 0) t = 1.0 - t;
        let px = (x1 + (x2 - x1) * t) + ox;
        let py = (y1 + (y2 - y1) * t) + oy;
        circle(px, py, dotSize * 2);
    }
}

function renderToolCursors() {
    if (typeof currentToolMode === 'undefined') return;

    // Creation preview dashed line
    if (currentToolMode === 'create' && typeof creationState !== 'undefined' &&
        creationState === 'placed_node' && newlyCreatedNode) {

        let mWorld = screenToWorld(mouseX, mouseY);
        let hoverMargin = 5 / camZoom;
        let hoverNode = null;
        if (typeof SpatialHashGrid !== 'undefined' && SpatialHashGrid.findNodeAt) {
            let candidate = SpatialHashGrid.findNodeAt(mWorld.x, mWorld.y, hoverMargin);
            if (candidate && candidate !== newlyCreatedNode) hoverNode = candidate;
        }

        if (hoverNode) {
            stroke(56, 189, 248, 180);
            strokeWeight(3.0 / camZoom);
            line(newlyCreatedNode.x, newlyCreatedNode.y, hoverNode.x, hoverNode.y);

            noFill();
            stroke(56, 189, 248, 255);
            strokeWeight(1.5 / camZoom);
            circle(hoverNode.x, hoverNode.y, hoverNode.size * 2 + 8 / camZoom);
        } else {
            stroke(255, 255, 255, 100);
            strokeWeight(1.5 / camZoom);
            let steps = 20;
            for (let i = 0; i <= steps; i++) {
                let t = i / steps;
                let px = newlyCreatedNode.x + (mWorld.x - newlyCreatedNode.x) * t;
                let py = newlyCreatedNode.y + (mWorld.y - newlyCreatedNode.y) * t;
                if (i % 2 === 0) circle(px, py, 2 / camZoom);
            }
        }
    }

    // Cursor ghost preview
    if (mouseX >= 0 && mouseX <= width && mouseY >= 0 && mouseY <= height) {
        let mWorld = screenToWorld(mouseX, mouseY);

        if (currentToolMode === 'create' && typeof creationState !== 'undefined' && creationState === 'idle') {
            let config = (typeof getNewNodeConfig === 'function') ? getNewNodeConfig() : { size: 14, traits: [0,1,0,0,0,0,0,0] };
            let maxTrait = 0;
            let domIdx = 0;
            for (let i = 0; i < 8; i++) {
                if (config.traits[i] > maxTrait) {
                    maxTrait = config.traits[i];
                    domIdx = i;
                }
            }
            let c = TRAIT_COLORS[domIdx];

            noStroke();
            fill(c[0], c[1], c[2], 80);
            circle(mWorld.x, mWorld.y, config.size * 2);

            stroke(c[0], c[1], c[2], 120);
            strokeWeight(1 / camZoom);
            noFill();
            circle(mWorld.x, mWorld.y, config.size * 2 + 4 / camZoom);
        } else if (currentToolMode === 'delete') {
            stroke(239, 68, 68, 180);
            strokeWeight(1.5 / camZoom);
            noFill();
            circle(mWorld.x, mWorld.y, 16 / camZoom);
            line(mWorld.x - 12 / camZoom, mWorld.y, mWorld.x + 12 / camZoom, mWorld.y);
            line(mWorld.x, mWorld.y - 12 / camZoom, mWorld.x, mWorld.y + 12 / camZoom);
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// COORDINATE PROJECTIONS & HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function screenToWorld(sx, sy) {
    return { x: (sx - camX) / camZoom, y: (sy - camY) / camZoom };
}

function worldToScreen(wx, wy) {
    return { x: wx * camZoom + camX, y: wy * camZoom + camY };
}

// ─────────────────────────────────────────────────────────────────────────────
// 8-SIGNAL VISUALIZER OVERLAYS (Phase 4)
// ─────────────────────────────────────────────────────────────────────────────

function drawSignalOverlays() {
    if (!envParams.showSignals || typeof nodes === 'undefined') return;

    let isAll = (envParams.signalChannel === 'all');
    let targetChannel = isAll ? -1 : parseInt(envParams.signalChannel);

    for (let n of nodes) {
        if (!n.alive) continue;
        let visualSize = n.size * (0.7 + 0.3 * (n.turgor || 1.0));

        if (isAll) {
            for (let i = 0; i < 8; i++) {
                let sig = n.receivedSignals ? n.receivedSignals[i] : 0;
                if (sig > 0.04) {
                    let col = (typeof SIGNAL_COLORS !== 'undefined') ? SIGNAL_COLORS[i] : TRAIT_COLORS[i];
                    let pulse = Math.sin(simTickCount * 0.04 + i * 0.8 + n.id) * 2.0;
                    let haloRadius = visualSize + sig * (visualSize * 1.5 + 12);

                    noStroke();
                    fill(col[0], col[1], col[2], sig * 55);
                    circle(n.x, n.y, (haloRadius + pulse) * 2);

                    stroke(col[0], col[1], col[2], sig * 110);
                    strokeWeight(1 / camZoom);
                    noFill();
                    circle(n.x, n.y, (haloRadius + pulse) * 1.6);
                }
            }
        } else if (!isNaN(targetChannel) && targetChannel >= 0 && targetChannel < 8) {
            let sig = n.receivedSignals ? n.receivedSignals[targetChannel] : 0;
            if (sig > 0.02) {
                let col = (typeof SIGNAL_COLORS !== 'undefined') ? SIGNAL_COLORS[targetChannel] : TRAIT_COLORS[targetChannel];
                let pulse = Math.sin(simTickCount * 0.05 + n.id * 0.5) * 2.5;
                let maxHalo = visualSize + sig * (visualSize * 2.2 + 18);

                noStroke();
                fill(col[0], col[1], col[2], sig * 75);
                circle(n.x, n.y, (maxHalo + pulse) * 2);

                fill(col[0], col[1], col[2], sig * 120);
                circle(n.x, n.y, (visualSize + sig * (visualSize * 1.1 + 8)) * 2);

                stroke(col[0], col[1], col[2], sig * 180);
                strokeWeight(1.5 / camZoom);
                noFill();
                circle(n.x, n.y, (maxHalo + pulse) * 1.8);
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// CANVAS 2D FALLBACK (Active only if WebGL2 is not supported on host)
// ─────────────────────────────────────────────────────────────────────────────

function drawFieldsFallback() {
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
            let rr = 255, gg = 255, bb = 255;
            if (envParams.showWater) {
                let zoneFactor = (typeof hydroZoneGrid !== 'undefined' && hydroZoneGrid[r]) ? hydroZoneGrid[r][c] : 1.0;
                let cellMax = envParams.waterMaxCapacity * zoneFactor;
                let w = constrain(waterField[r][c] / cellMax, 0, 1) * envParams.waterIntensity;
                let isInfinite = (typeof infiniteSpringGrid !== 'undefined' && infiniteSpringGrid[r] && infiniteSpringGrid[r][c]);
                if (isInfinite) {
                    rr = lerp(rr, 0, 0.95); gg = lerp(gg, 160, 0.95); bb = 255;
                } else if (zoneFactor < 0.6) {
                    rr = lerp(230, 165, w * 0.7); gg = lerp(205, 135, w * 0.7); bb = lerp(160, 100, w * 0.7);
                } else if (zoneFactor > 1.4) {
                    rr = lerp(rr, 6, w); gg = lerp(gg, 120, w); bb = lerp(bb, 235, w);
                } else {
                    rr = lerp(rr, 15, w); gg = lerp(gg, 95, w); bb = lerp(bb, 205, w);
                }
            }
            if (envParams.showNutrients) {
                let n = nutrientField[r][c] * envParams.nutrientIntensity;
                rr = lerp(rr, 139, n); gg = lerp(gg, 69, n); bb = lerp(bb, 19, n);
            }
            rr *= light; gg *= light; bb *= light;
            drawingContext.fillStyle = `rgb(${rr|0}, ${gg|0}, ${bb|0})`;
            drawingContext.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE + 1, TILE_SIZE + 1);
        }
    }
}

function drawNodesFallback() {
    for (let n of nodes) {
        if (!n.parentNode || n.isDetached) continue;
        let connector = n.connector;
        let totalFlow = (connector.waterChannel ? connector.waterChannel.flowRate : 0) + 
                         (connector.sugarChannel ? connector.sugarChannel.flowRate : 0);
        let flowIntensity = constrain(totalFlow * 5, 0, 1);
        if (n.alive && n.parentNode.alive) {
            stroke(lerp(80, 200, flowIntensity), lerp(60, 160, flowIntensity), 40, 200);
        } else {
            stroke(60, 60, 60, 80);
        }
        strokeWeight(max(0.5, connector.thickness));
        line(n.x, n.y, n.parentNode.x, n.parentNode.y);
    }
    for (let n of nodes) {
        if (!n.alive) {
            noStroke();
            let alpha = lerp(160, 20, n.decompositionProgress);
            let grey = lerp(80, 40, n.decompositionProgress);
            fill(grey, grey, grey, alpha);
            circle(n.x, n.y, n.size * lerp(1.0, 0.4, n.decompositionProgress) * 2);
            continue;
        }
        let maxTrait = 0, domIdx = 0;
        for (let i = 0; i < 8; i++) {
            if (n.traits[i] > maxTrait) { maxTrait = n.traits[i]; domIdx = i; }
        }
        let c = TRAIT_COLORS[domIdx];
        let ageFactor = constrain(map(n.age, 0, 300, 1.5, 0.8), 0.8, 1.5);
        let healthFactor = constrain(1.0 - n.stress, 0.3, 1.0);
        noStroke();
        fill(lerp(120, c[0] * ageFactor, healthFactor), lerp(120, c[1] * ageFactor, healthFactor), lerp(120, c[2] * ageFactor, healthFactor));
        let visualSize = n.size * lerp(0.7, 1.0, n.turgor);
        circle(n.x, n.y, visualSize * 2);
        if (n.turgor > 0.05) {
            stroke(37, 99, 235, 180 * n.turgor);
            strokeWeight(visualSize * 0.3 * n.turgor);
            noFill();
            circle(n.x, n.y, visualSize * 1.5);
        }
        let sugarRatio = constrain(n.sugar / max(1, n.getSugarCapacity()), 0, 1);
        if (sugarRatio > 0.05) {
            noStroke();
            fill(255, 255, 255, 220);
            circle(n.x, n.y, visualSize * 2 * sugarRatio * 0.6);
        }
    }
    renderInteractiveOverlays();
}
