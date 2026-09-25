# 05 - Rendering and UI

## 1. Renderer (`renderer.js`)
Approach: hybrid **WebGL2 instanced rendering** for bulk geometry plus the **p5 2D canvas** on top for overlays. Falls back to full p5 2D drawing if WebGL2 or shader compilation fails (`drawFieldsFallback`, `drawNodesFallback`, lines 1054-1149).

### 1.1 Passes per frame (`app.js:draw`)
| Pass | Function | Technique |
|---|---|---|
| Field | `drawFields` (568) | Pack 160x100 grid into `Float32Array(w*h*4)` (R = water/cellCap, G = nutrient, B = zone factor or -1 for springs), `texSubImage2D` to an `RGBA32F` texture (LINEAR if `OES_texture_float_linear` else NEAREST), draw one quad. Fragment shader colors arid/temperate/oasis biomes with smoothstep, spring overlay, nutrient tint, daylight and up to 10 cloud shadows (uniform arrays) computed on GPU |
| Connectors | `drawNodes` (645) | CPU builds `Float32Array` of 9 floats per connector (child pos, parent pos, thickness, RGBA), `bufferSubData`, `drawArraysInstanced(TRIANGLES,0,6,count)`. Vertex shader extrudes a quad (min screen thickness 2 px); fragment does edge AA. Color lerps brown -> amber with `flow*5`; dead = grey |
| Nodes | same | 10 floats per node (pos, radius, RGBA, turgor, sugar ratio, isDead); billboard quad `[-1.5,1.5]`; fragment SDF draws body circle, blue turgor halo ring (`turgor` sets width/alpha), white sugar core (radius `0.6*sugar`), AA width from zoom |
| Overlays | `renderInteractiveOverlays` (804) | p5 2D: meristem bud circles with progress arc, selection ring, optional signal halos (`drawSignalOverlays`), animated flow dots along each connector (water cyan / sugar amber, up to 12 dots x 2 channels per connector), tool ghosts and delete crosshair |

Buffers start at 65,536 instances and double when exceeded. Programs: field, connector, node (GLSL ES 3.00 strings at lines 99-361).

Visual encoding of state: dominant trait -> palette color (`TRAIT_COLORS`); color brightens when young (`ageFactor 1.5 -> 0.8` over 300 ticks) and desaturates toward grey with stress (`healthFactor = clamp(1-stress, 0.3, 1)`); radius `size * (0.7 + 0.3*turgor)` (so turgor also changes drawn size but not physics size); dead nodes shrink to 40% and fade over decomposition.

### 1.2 Camera
Globals `camX, camY, camZoom (0.28 initial)`; `screenToWorld/worldToScreen` (987). World-to-clip is computed in shaders from `u_camera = (camX, camY, camZoom)` and canvas resolution; overlays rely on p5 `translate(camX,camY); scale(camZoom)`. Zoom clamp 0.05-20, factor 1.08 per wheel notch, centered on cursor (`app.js:298`); double click resets to fit-ish view (`zoom 0.28`). No DPI scaling on the WebGL canvas; canvas size follows `#canvas-container`.

## 2. Interaction (`app.js`)
- Picking uses `SpatialHashGrid.findNodeAt` (built during the last physics step) with a `5/zoom` margin, falling back to a linear scan.
- Tools (`currentToolMode`): **select** (click selects; dragging a node teleports it to the cursor each event, bypassing physics constraints for that tick; drag on empty space pans), **create** (click 1 places a node from the create-panel sliders or active seed; click 2 on another node links it as child via `connectNodeToParent`), **delete** (`deleteNode`, orphans children with fling).
- Only events whose target is `#main-canvas` are handled.

## 3. UI structure (`index.html`, `ui.js`)
- **Top bar**: FPS/tick/nodes/time-of-day HUD, speed buttons (pause, 0.5x, 1x, 2x, 5x, 10x), quick-open Seed Book and Tree of Species.
- **Right sidebar** (`<details>` panels): Simulation (play/pause, step, reset, test chain, spawn selected N / random N, clear seeds / clear all), Interactive Tools (select/create/delete, creator trait sliders + leaf/root/branch presets), Water, Nutrients, Light & Clouds, 8-Signal Network (overlay toggle + channel select), Evolution & Mutation, Node Graph. Sliders write straight into `envParams`/`MutationEngine.config`, then `saveSidebarSettings()`; some (`waterScale/contrast`, nutrient scale/contrast) call `initFields()` and therefore **regenerate and reset the entire terrain**.
- **Floating windows** (draggable header via `makeElementDraggable`): Node Inspector, Seed Book workspace, Tree of Species. Global `document.onmousemove/onmouseup` handlers are overwritten by each drag helper, and `species_tree.js` assigns `window.onmousemove/onmouseup` - handlers can clobber each other.
- Error overlay: `window.onerror` + `unhandledrejection` write into `#error-overlay` (the only debugging aid).

## 4. Node inspector (`ui.js:859-1369`)
Two tabs, re-rendered by assigning `innerHTML` **every frame** (`updateHUD -> updateInspector`):
- **Metrics**: dominant trait badge, age, size, water/sugar with capacities, potentials, turgor, total/physical stress, crowding, resource flows, connector thickness/flows, radial slot table (parent / child / building / spent / open) with clock labels, trait bars, received-signal bars, mutation log.
- **Decision debugger**: intention card, "Genetic Rules Reasoner" (expects `dec.rules[].conditions[]` - **never populated any more, always shows "No instruction rules compiled"**), per-tick resource balance (photosynthesis, root intake, respiration, transpiration), growth and meristem status text, last 20 decision-log entries. The audit object is built in `updateSimulation` (`simulation.js:589-603`, `1042-1095`) only for the selected/pinned node.
- Pin button keeps inspecting `lastSelectedNode` after deselection.

## 5. Graphs (`ui.js:44-324`)
`nodeRecorder` samples the selected node every tick (300-sample ring, resets when the selection changes). `renderNodeGraph` draws a vanilla Canvas 2D line chart: series water/sugar (normalized to capacity), turgor, stress (0..1), water/sugar delta (symmetric around 0.5), transpiration (auto-scaled); clickable legend toggles series; DPI-aware.

## 6. Seed Book workspace (`seed_creator.js`)
See 04 sec 6 for functionality. UI implementation notes: entirely string-templated `innerHTML` with inline listeners; re-render on every change (`renderVisualRulesList()` after each edit); `syncSeedCreatorUI` is closure-scoped and exported through `window.syncSeedCreatorUI` to avoid a ReferenceError from outside (a logged bug); preserving focus on re-render is hand-coded (`data-const-key` / `data-prop`). Tab contents: Seed Book (grid of cards with mini trait bars), Universal (constants by category / matrix table / JSON with live apply), Genome Parameters, Final Genome JSON.

## 7. Tree of Species UI (`species_tree.js`)
Modal window with stat cards (living nodes, active clades, max generation, dominant clade, Shannon H'), filter buttons, search, canvas cladogram (glowing dots for living, dim for extinct), zoom buttons, detail panel with mutation log, 8-trait bars, "Locate in World". Runs its own `requestAnimationFrame` loop while visible; `updateHUD` also refreshes it every 15 ticks.
