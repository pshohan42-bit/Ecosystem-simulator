// seed_creator.js
// ─────────────────────────────────────────────────────────────────────────────
// Handles the Seed Creator Workspace UI logic
// ─────────────────────────────────────────────────────────────────────────────

let customSeedConfig = null;

function initSeedCreatorWorkspace() {
    let defaultG = new Genome();
    customSeedConfig = {
        size: 12,
        waterFrac: 1.0,
        sugarFrac: 1.0,
        traits: [0.4, 0.1, 0.0, 0.0, 0.2, 0.3, 0.0, 0.0], // Photo, Vasc, Mot, Def, Stor, Root, Struct, Sense
        genomeParams: {
            traitWeights: JSON.parse(JSON.stringify(defaultG.traitWeights)),
            sizeMaturityThreshold: defaultG.sizeMaturityThreshold,
            hydraulicConductivity: defaultG.hydraulicConductivity,
            sugarConductivity: defaultG.sugarConductivity,
            transpirationRate: defaultG.transpirationRate,
            canalizationRate: defaultG.canalizationRate,
            connectorDecayRate: defaultG.connectorDecayRate,
            slotFiringOrder: [...(defaultG.slotFiringOrder || [0, 1, 5, 2, 4])]
        },
        instructionRules: [
            // 1. SEED/VASC -> VASCULAR (If both resources are full > 0.8)
            {
                conditions: [
                    { op: "LT", type: "VAR", left: "traitPhoto", right: 0.5 }, // Not a leaf
                    { op: "LT", type: "VAR", left: "traitRoot", right: 0.5 }, // Not a root
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.8 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.8 }
                ],
                actions: [{ type: "GROW_MERISTEM", bias: [0.0, 0.85, 0.0, 0.0, 0.05, 0.0, 0.1, 0.0] }]
            },
            // 2. SEED/VASC -> LEAF (If sugar is low < 0.5, but has water to spare > 0.3)
            {
                conditions: [
                    { op: "LT", type: "VAR", left: "traitPhoto", right: 0.5 }, // Not a leaf
                    { op: "LT", type: "VAR", left: "traitRoot", right: 0.5 }, // Not a root
                    { op: "LT", type: "VAR", left: "sugarRatio", right: 0.5 },
                    { op: "GT", type: "VAR", left: "waterRatio", right: 0.3 } 
                ],
                actions: [{ type: "GROW_MERISTEM", bias: [0.85, 0.05, 0.0, 0.0, 0.05, 0.0, 0.05, 0.0] }]
            },
            // 3. SEED -> ROOT (If water is low < 0.5, but has sugar to spare > 0.3)
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitStorage", right: 0.15 }, // Seed identifier
                    { op: "LT", type: "VAR", left: "waterRatio", right: 0.5 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.3 }
                ],
                actions: [{ type: "GROW_MERISTEM", bias: [0.0, 0.05, 0.0, 0.0, 0.1, 0.8, 0.05, 0.0] }]
            },
            // 4. ROOT -> ROOT (If self is root and water is low, requires sugar)
            {
                conditions: [
                    { op: "GT", type: "VAR", left: "traitRoot", right: 0.5 }, // Root identifier
                    { op: "LT", type: "VAR", left: "waterRatio", right: 0.5 },
                    { op: "GT", type: "VAR", left: "sugarRatio", right: 0.3 }
                ],
                actions: [{ type: "GROW_MERISTEM", bias: [0.0, 0.05, 0.0, 0.0, 0.1, 0.8, 0.05, 0.0] }]
            }
        ]
    };

    // DOM References
    let btnOpen = document.getElementById('btn-seed-creator');
    let btnClose = document.getElementById('btn-seed-creator-close');
    let win = document.getElementById('seed-creator-window');
    let header = document.getElementById('seed-creator-header');

    if (btnOpen && win) {
        btnOpen.addEventListener('click', () => {
            win.classList.remove('hidden');
            syncSeedCreatorUI();
        });
    }
    if (btnClose && win) {
        btnClose.addEventListener('click', () => {
            win.classList.add('hidden');
        });
    }

    if (win && header) {
        makeElementDraggable(win, header); // defined in ui.js
    }

    // Tabs logic
    let tabs = document.querySelectorAll('.seed-tab-btn');
    let contents = document.querySelectorAll('.seed-tab-content');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => {
                t.classList.remove('active');
                t.style.color = 'var(--text-muted)';
            });
            tab.classList.add('active');
            tab.style.color = 'var(--text-main)';
            
            let targetTab = tab.getAttribute('data-tab');
            contents.forEach(content => {
                if (content.id === targetTab) {
                    content.classList.remove('hidden');
                } else {
                    content.classList.add('hidden');
                }
            });
        });
    });

    // Populate Tab 1: Trait Sliders dynamically
    let traitContainer = document.getElementById('sc-trait-sliders-container');
    let traitNames = ['Photo', 'Vascular', 'Motile', 'Defense', 'Storage', 'Root', 'Structure', 'Sensing'];
    if (traitContainer) {
        traitContainer.innerHTML = '';
        traitNames.forEach((name, i) => {
            let row = document.createElement('div');
            row.className = 'slider-group';
            row.style.marginTop = '8px';
            row.innerHTML = `
                <label><span>${name}</span><span id="val-sc-t-${i}">0.00</span></label>
                <input type="range" class="sc-trait-slider" data-idx="${i}" min="0" max="1" step="0.05" value="0.0" style="height:4px;">
            `;
            traitContainer.appendChild(row);
        });

        // Add event listeners to sliders
        let scSliders = traitContainer.querySelectorAll('.sc-trait-slider');
        scSliders.forEach(sl => {
            sl.addEventListener('input', () => {
                let idx = parseInt(sl.getAttribute('data-idx'));
                customSeedConfig.traits[idx] = parseFloat(sl.value);
                document.getElementById(`val-sc-t-${idx}`).textContent = nf(customSeedConfig.traits[idx], 1, 2);
                updateTraitSum();
            });
        });
    }

    function updateTraitSum() {
        let sum = customSeedConfig.traits.reduce((a, b) => a + b, 0);
        let sumLbl = document.getElementById('val-sc-trait-sum');
        if (sumLbl) {
            sumLbl.textContent = nf(sum, 1, 2);
            if (Math.abs(sum - 1.0) < 0.001) {
                sumLbl.style.color = 'var(--green)';
            } else {
                sumLbl.style.color = '#fb923c'; // orange
            }
        }
    }

    let btnNormalize = document.getElementById('btn-sc-normalize-traits');
    if (btnNormalize) {
        btnNormalize.addEventListener('click', () => {
            let sum = customSeedConfig.traits.reduce((a, b) => a + b, 0);
            if (sum > 0) {
                customSeedConfig.traits = customSeedConfig.traits.map(t => parseFloat((t / sum).toFixed(4)));
            } else {
                customSeedConfig.traits = [0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125, 0.125];
            }
            let roundedSum = customSeedConfig.traits.reduce((a, b) => a + b, 0);
            if (roundedSum !== 1.0) {
                customSeedConfig.traits[0] = parseFloat((customSeedConfig.traits[0] + (1.0 - roundedSum)).toFixed(4));
            }
            syncSeedCreatorUI();
        });
    }

    // Tab 1: Attributes sliders
    let slSize = document.getElementById('sl-sc-size');
    let lblSize = document.getElementById('val-sc-size');
    if (slSize && lblSize) {
        slSize.addEventListener('input', () => {
            customSeedConfig.size = parseFloat(slSize.value);
            lblSize.textContent = customSeedConfig.size;
        });
    }

    let slWater = document.getElementById('sl-sc-water');
    let lblWater = document.getElementById('val-sc-water');
    if (slWater && lblWater) {
        slWater.addEventListener('input', () => {
            customSeedConfig.waterFrac = parseFloat(slWater.value);
            lblWater.textContent = nf(customSeedConfig.waterFrac, 1, 1);
        });
    }

    let slSugar = document.getElementById('sl-sc-sugar');
    let lblSugar = document.getElementById('val-sc-sugar');
    if (slSugar && lblSugar) {
        slSugar.addEventListener('input', () => {
            customSeedConfig.sugarFrac = parseFloat(slSugar.value);
            lblSugar.textContent = nf(customSeedConfig.sugarFrac, 1, 1);
        });
    }

    // Tab 2: Physiological constants
    function bindParamSlider(id, valId, paramKey, min, max, isFloat = true) {
        let sl = document.getElementById(id);
        let lbl = document.getElementById(valId);
        if (!sl || !lbl) return;
        sl.addEventListener('input', () => {
            let val = parseFloat(sl.value);
            customSeedConfig.genomeParams[paramKey] = val;
            lbl.textContent = isFloat ? val.toFixed(3) : val.toString();
        });
    }

    let txStrategyJson = document.getElementById('tx-gp-strategy-json');
    let strategyStatus = document.getElementById('gp-strategy-json-status');
    if (txStrategyJson) {
        txStrategyJson.addEventListener('input', () => {
            try {
                let parsed = JSON.parse(txStrategyJson.value);
                customSeedConfig.genomeParams.traitWeights = parsed;
                if (strategyStatus) strategyStatus.textContent = '';
            } catch (e) {
                if (strategyStatus) strategyStatus.textContent = 'Error: ' + e.message;
            }
        });
    }

    bindParamSlider('sl-gp-sizeMaturity', 'val-gp-sizeMaturity', 'sizeMaturityThreshold', 0.1, 1.0, true);
    bindParamSlider('sl-gp-hydraulic', 'val-gp-hydraulic', 'hydraulicConductivity', 0.05, 3.0, true);
    bindParamSlider('sl-gp-sugarCond', 'val-gp-sugarCond', 'sugarConductivity', 0.05, 3.0, true);
    bindParamSlider('sl-gp-transp', 'val-gp-transp', 'transpirationRate', 0.0, 0.05, true);
    bindParamSlider('sl-gp-canal', 'val-gp-canal', 'canalizationRate', 0.0, 0.2, true);
    bindParamSlider('sl-gp-decay', 'val-gp-decay', 'connectorDecayRate', 0.0, 0.02, true);

    let txtFiringOrder = document.getElementById('txt-gp-firingOrder');
    if (txtFiringOrder) {
        txtFiringOrder.addEventListener('change', () => {
            let parts = txtFiringOrder.value.split(',').map(s => parseInt(s.trim()));
            let valid = parts.filter(n => !isNaN(n) && n >= 0 && n <= 5);
            customSeedConfig.genomeParams.slotFiringOrder = valid;
            txtFiringOrder.value = valid.join(', ');
        });
    }

    // Tab 3: Rule Editor Mode Toggling (Visual vs JSON)
    let btnRuleMode = document.getElementById('btn-sc-rule-mode');
    let visualList = document.getElementById('sc-rules-visual-list');
    let jsonContainer = document.getElementById('sc-rules-json-container');
    let txJson = document.getElementById('tx-sc-rules-json');
    let jsonStatus = document.getElementById('sc-rules-json-status');
    let ruleEditorMode = 'visual'; // 'visual' or 'json'

    if (btnRuleMode && visualList && jsonContainer && txJson) {
        btnRuleMode.addEventListener('click', () => {
            if (ruleEditorMode === 'visual') {
                ruleEditorMode = 'json';
                btnRuleMode.textContent = 'Visual Mode';
                btnRuleMode.classList.add('on');
                visualList.classList.add('hidden');
                jsonContainer.classList.remove('hidden');
                txJson.value = JSON.stringify(customSeedConfig.instructionRules, null, 2);
                if (jsonStatus) jsonStatus.textContent = '';
            } else {
                // Parse and validate JSON before switching back
                try {
                    let parsed = JSON.parse(txJson.value);
                    if (!Array.isArray(parsed)) throw new Error("Rules must be an array of rule objects.");
                    customSeedConfig.instructionRules = parsed;
                    ruleEditorMode = 'visual';
                    btnRuleMode.textContent = 'JSON Mode';
                    btnRuleMode.classList.remove('on');
                    jsonContainer.classList.add('hidden');
                    visualList.classList.remove('hidden');
                    renderVisualRulesList();
                } catch (e) {
                    if (jsonStatus) jsonStatus.textContent = 'Error: ' + e.message;
                }
            }
        });

        txJson.addEventListener('input', () => {
            try {
                let parsed = JSON.parse(txJson.value);
                if (Array.isArray(parsed)) {
                    customSeedConfig.instructionRules = parsed;
                    if (jsonStatus) jsonStatus.textContent = '';
                } else {
                    if (jsonStatus) jsonStatus.textContent = 'Error: Must be a JSON array';
                }
            } catch (e) {
                if (jsonStatus) jsonStatus.textContent = 'Error: ' + e.message;
            }
        });
    }

    // Add Rule Button
    let btnAddRule = document.getElementById('btn-sc-add-rule');
    if (btnAddRule) {
        btnAddRule.addEventListener('click', () => {
            let newRule = {
                conditions: [{ op: "GT", type: "VAR", left: "sugarRatio", right: 0.5 }],
                actions: [{ type: "GROW_MERISTEM", bias: [0.8, 0.05, 0, 0, 0.05, 0.05, 0, 0.05] }]
            };
            customSeedConfig.instructionRules.push(newRule);
            if (ruleEditorMode === 'visual') {
                renderVisualRulesList();
            } else {
                txJson.value = JSON.stringify(customSeedConfig.instructionRules, null, 2);
            }
        });
    }

    // Apply & Spawn Buttons
    let btnApply = document.getElementById('btn-sc-apply-spawns');
    if (btnApply) {
        btnApply.addEventListener('click', () => {
            btnApply.textContent = 'Applied ✓';
            btnApply.style.background = 'var(--accent)';
            btnApply.style.color = '#07090e';
            setTimeout(() => {
                btnApply.textContent = 'Apply to Spawner';
                btnApply.style.background = '';
                btnApply.style.color = '';
            }, 1000);
        });
    }

    let btnSpawn = document.getElementById('btn-sc-spawn-seed');
    if (btnSpawn) {
        btnSpawn.addEventListener('click', () => {
            // Force reset simulation
            nextNodeId = 1;
            selectedNode = null;
            nodeRecorder.clear();
            initSimulation();
            
            // Highlight spawn button feedback
            btnSpawn.textContent = 'Spawned 🌱';
            setTimeout(() => {
                btnSpawn.textContent = '🌱 Spawn Seed';
            }, 1000);
        });
    }

    // Render visual rules list
    function renderVisualRulesList() {
        if (!visualList) return;
        visualList.innerHTML = '';

        customSeedConfig.instructionRules.forEach((rule, rIdx) => {
            let card = document.createElement('div');
            card.className = 'sc-rule-card';
            
            // Header
            let cardHeader = document.createElement('div');
            cardHeader.className = 'sc-rule-card-header';
            cardHeader.innerHTML = `
                <span class="sc-rule-title">Rule #${rIdx + 1}</span>
                <button class="sc-delete-btn" title="Delete entire rule">🗑 Delete</button>
            `;
            cardHeader.querySelector('.sc-delete-btn').addEventListener('click', () => {
                customSeedConfig.instructionRules.splice(rIdx, 1);
                renderVisualRulesList();
            });
            card.appendChild(cardHeader);

            // Conditions Section
            let condHeader = document.createElement('div');
            condHeader.style.fontSize = '0.68rem';
            condHeader.style.color = 'var(--text-muted)';
            condHeader.style.fontWeight = '600';
            condHeader.textContent = 'CONDITIONS (ALL MUST MATCH)';
            card.appendChild(condHeader);

            rule.conditions.forEach((cond, cIdx) => {
                let condRow = document.createElement('div');
                condRow.className = 'sc-condition-row';
                
                let typeHtml = `
                    <select class="sc-cond-type" title="Condition Type">
                        <option value="VAR" ${cond.type === 'VAR' ? 'selected' : ''}>Local Var</option>
                        <option value="ENV" ${cond.type === 'ENV' ? 'selected' : ''}>Environment</option>
                        <option value="SIGNAL" ${cond.type === 'SIGNAL' ? 'selected' : ''}>Signal</option>
                    </select>
                `;

                let leftOptions = [];
                if (cond.type === 'VAR') {
                    leftOptions = [
                        'sugar', 'sugarRatio', 'water', 'turgor', 'stress', 'size', 'sizeRatio', 'age',
                        'traitPhoto', 'traitVascular', 'traitMotile', 'traitDefense', 
                        'traitStorage', 'traitRoot', 'traitStructure', 'traitSensing'
                    ];
                } else if (cond.type === 'ENV') {
                    leftOptions = ['light'];
                } else {
                    leftOptions = ['0', '1', '2', '3', '4', '5', '6', '7']; // signal channels
                }

                let leftHtml = `
                    <select class="sc-cond-left" title="Left Value Variable">
                        ${leftOptions.map(opt => `<option value="${opt}" ${cond.left === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                    </select>
                `;

                let opHtml = `
                    <select class="sc-cond-op" title="Comparison Operator">
                        <option value="GT" ${cond.op === 'GT' ? 'selected' : ''}>&gt;</option>
                        <option value="LT" ${cond.op === 'LT' ? 'selected' : ''}>&lt;</option>
                        <option value="EQ" ${cond.op === 'EQ' ? 'selected' : ''}>=</option>
                    </select>
                `;

                let rightValue = typeof cond.right === 'number' ? cond.right : 0.5;
                let rightHtml = `
                    <input type="number" class="sc-cond-right" step="0.05" style="width: 60px;" value="${rightValue}" title="Right Constant Value">
                `;

                condRow.innerHTML = `
                    ${typeHtml}
                    ${leftHtml}
                    ${opHtml}
                    ${rightHtml}
                    <button class="sc-delete-btn sc-cond-delete" title="Delete condition">✕</button>
                `;

                condRow.querySelector('.sc-cond-type').addEventListener('change', (e) => {
                    cond.type = e.target.value;
                    if (cond.type === 'VAR') cond.left = 'sugarRatio';
                    else if (cond.type === 'ENV') cond.left = 'light';
                    else cond.left = '0';
                    renderVisualRulesList();
                });
                
                condRow.querySelector('.sc-cond-left').addEventListener('change', (e) => {
                    cond.left = e.target.value;
                });
                condRow.querySelector('.sc-cond-op').addEventListener('change', (e) => {
                    cond.op = e.target.value;
                });
                condRow.querySelector('.sc-cond-right').addEventListener('change', (e) => {
                    cond.right = parseFloat(e.target.value) || 0;
                });
                condRow.querySelector('.sc-cond-delete').addEventListener('click', () => {
                    rule.conditions.splice(cIdx, 1);
                    renderVisualRulesList();
                });

                card.appendChild(condRow);
            });

            // Actions Section
            let actHeader = document.createElement('div');
            actHeader.style.fontSize = '0.68rem';
            actHeader.style.color = 'var(--text-muted)';
            actHeader.style.fontWeight = '600';
            actHeader.style.marginTop = '8px';
            actHeader.textContent = 'ACTIONS (TRIGGERED IF CONDITIONS MET)';
            card.appendChild(actHeader);

            rule.actions.forEach((act, aIdx) => {
                let actRow = document.createElement('div');
                actRow.className = 'sc-action-row';

                let typeHtml = `
                    <select class="sc-act-type" title="Action Type" style="margin-bottom:4px;">
                        <option value="GROW_MERISTEM" ${act.type === 'GROW_MERISTEM' ? 'selected' : ''}>Grow Meristem</option>
                        <option value="ADJUST_PROPERTY" ${act.type === 'ADJUST_PROPERTY' ? 'selected' : ''}>Adjust Property</option>
                        <option value="DIE" ${act.type === 'DIE' ? 'selected' : ''}>Die</option>
                        <option value="EMIT_SIGNAL" ${act.type === 'EMIT_SIGNAL' ? 'selected' : ''}>Emit Signal</option>
                    </select>
                `;

                let detailsHtml = '';
                if (act.type === 'GROW_MERISTEM') {
                    let biasStr = act.bias ? act.bias.join(', ') : '0,0,0,0,0,0,0,0';
                    detailsHtml = `
                        <div style="display:flex; gap:4px; align-items:center;">
                            <span style="font-size:0.65rem;">Slot:</span>
                            <input type="number" class="sc-act-slot" min="0" max="5" step="1" value="${act.slot !== undefined ? act.slot : ''}" placeholder="auto" style="width:40px;">
                            <span style="font-size:0.65rem; margin-left:4px;">Bias:</span>
                            <input type="text" class="sc-act-bias" value="${biasStr}" title="8 trait numbers" style="flex:1;">
                        </div>
                    `;
                } else if (act.type === 'ADJUST_PROPERTY') {
                    detailsHtml = `
                        <div style="display:flex; gap:4px; align-items:center;">
                            <span style="font-size:0.65rem;">Prop:</span>
                            <select class="sc-act-prop">
                                <option value="sizeCap" ${act.prop === 'sizeCap' ? 'selected' : ''}>sizeCap</option>
                            </select>
                            <span style="font-size:0.65rem; margin-left:4px;">Amt:</span>
                            <input type="number" class="sc-act-amount" step="0.5" value="${act.amount || 0}" style="width:50px;">
                        </div>
                    `;
                }

                actRow.innerHTML = `
                    <div style="display:flex; justify-content:space-between;">
                        ${typeHtml}
                        <button class="sc-delete-btn sc-act-delete" title="Delete action">✕</button>
                    </div>
                    ${detailsHtml}
                `;

                actRow.querySelector('.sc-act-type').addEventListener('change', (e) => {
                    act.type = e.target.value;
                    if (act.type === 'GROW_MERISTEM') {
                        act.bias = [0, 0, 0, 0, 0, 0, 0, 0];
                        delete act.prop;
                        delete act.amount;
                    } else if (act.type === 'ADJUST_PROPERTY') {
                        act.prop = 'sizeCap';
                        act.amount = 1.0;
                        delete act.bias;
                        delete act.slot;
                    } else {
                        delete act.bias;
                        delete act.slot;
                        delete act.prop;
                        delete act.amount;
                    }
                    renderVisualRulesList();
                });

                if (act.type === 'GROW_MERISTEM') {
                    actRow.querySelector('.sc-act-slot').addEventListener('change', (e) => {
                        let v = e.target.value;
                        if (v === "") delete act.slot;
                        else act.slot = parseInt(v);
                    });
                    actRow.querySelector('.sc-act-bias').addEventListener('change', (e) => {
                        let parts = e.target.value.split(',').map(s => parseFloat(s.trim()));
                        if (parts.length === 8 && parts.every(p => !isNaN(p))) {
                            act.bias = parts;
                        }
                    });
                } else if (act.type === 'ADJUST_PROPERTY') {
                    actRow.querySelector('.sc-act-prop').addEventListener('change', (e) => {
                        act.prop = e.target.value;
                    });
                    actRow.querySelector('.sc-act-amount').addEventListener('change', (e) => {
                        act.amount = parseFloat(e.target.value) || 0.0;
                    });
                }

                actRow.querySelector('.sc-act-delete').addEventListener('click', () => {
                    rule.actions.splice(aIdx, 1);
                    renderVisualRulesList();
                });

                card.appendChild(actRow);
            });

            visualList.appendChild(card);
        });
    }

    // Synchronize UI from customSeedConfig
    function syncSeedCreatorUI() {
        let slSize = document.getElementById('sl-sc-size');
        let lblSize = document.getElementById('val-sc-size');
        if (slSize && lblSize) {
            slSize.value = customSeedConfig.size;
            lblSize.textContent = customSeedConfig.size;
        }
        let slWater = document.getElementById('sl-sc-water');
        let lblWater = document.getElementById('val-sc-water');
        if (slWater && lblWater) {
            slWater.value = customSeedConfig.waterFrac;
            lblWater.textContent = nf(customSeedConfig.waterFrac, 1, 1);
        }
        let slSugar = document.getElementById('sl-sc-sugar');
        let lblSugar = document.getElementById('val-sc-sugar');
        if (slSugar && lblSugar) {
            slSugar.value = customSeedConfig.sugarFrac;
            lblSugar.textContent = nf(customSeedConfig.sugarFrac, 1, 1);
        }

        let traitContainer = document.getElementById('sc-trait-sliders-container');
        if (traitContainer) {
            let scSliders = traitContainer.querySelectorAll('.sc-trait-slider');
            scSliders.forEach(sl => {
                let idx = parseInt(sl.getAttribute('data-idx'));
                sl.value = customSeedConfig.traits[idx];
                document.getElementById(`val-sc-t-${idx}`).textContent = nf(customSeedConfig.traits[idx], 1, 2);
            });
            updateTraitSum();
        }

        let p = customSeedConfig.genomeParams;
        let txStrategyJson = document.getElementById('tx-gp-strategy-json');
        if (txStrategyJson && document.activeElement !== txStrategyJson) {
            txStrategyJson.value = JSON.stringify(p.traitWeights, null, 4);
            let strategyStatus = document.getElementById('gp-strategy-json-status');
            if (strategyStatus) strategyStatus.textContent = '';
        }

        let slGpSizeMaturity = document.getElementById('sl-gp-sizeMaturity');
        let valGpSizeMaturity = document.getElementById('val-gp-sizeMaturity');
        if(slGpSizeMaturity) { slGpSizeMaturity.value = p.sizeMaturityThreshold; valGpSizeMaturity.textContent = p.sizeMaturityThreshold.toFixed(2); }

        let slGpHydraulic = document.getElementById('sl-gp-hydraulic');
        let valGpHydraulic = document.getElementById('val-gp-hydraulic');
        if(slGpHydraulic) { slGpHydraulic.value = p.hydraulicConductivity; valGpHydraulic.textContent = p.hydraulicConductivity.toFixed(2); }

        let slGpSugarCond = document.getElementById('sl-gp-sugarCond');
        let valGpSugarCond = document.getElementById('val-gp-sugarCond');
        if(slGpSugarCond) { slGpSugarCond.value = p.sugarConductivity; valGpSugarCond.textContent = p.sugarConductivity.toFixed(2); }

        let slGpTransp = document.getElementById('sl-gp-transp');
        let valGpTransp = document.getElementById('val-gp-transp');
        if(slGpTransp) { slGpTransp.value = p.transpirationRate; valGpTransp.textContent = p.transpirationRate.toFixed(4); }

        let slGpCanal = document.getElementById('sl-gp-canal');
        let valGpCanal = document.getElementById('val-gp-canal');
        if(slGpCanal) { slGpCanal.value = p.canalizationRate; valGpCanal.textContent = p.canalizationRate.toFixed(3); }

        let slGpDecay = document.getElementById('sl-gp-decay');
        let valGpDecay = document.getElementById('val-gp-decay');
        if(slGpDecay) { slGpDecay.value = p.connectorDecayRate; valGpDecay.textContent = p.connectorDecayRate.toFixed(4); }

        let txtFiringOrder = document.getElementById('txt-gp-firingOrder');
        if (txtFiringOrder) {
            txtFiringOrder.value = (p.slotFiringOrder || [0, 1, 5, 2, 4]).join(', ');
        }

        renderVisualRulesList();
    }

    // Call sync once at init
    syncSeedCreatorUI();
}
