(function () {
    const ORG_NODE_W = 246;
    const ORG_NODE_H = 108;

    const orgState = {
        orientation: 'vertical',
        showInactive: false,
        collapsedIds: new Set(),
        selectedId: null,
        scale: 1,
        tx: 0,
        ty: 0,
        layout: null,
        initializedFit: false
    };

    const dirFilter = {
        search: '',
        status: 'active',
        onlyManagers: false
    };

    let stageEventsBound = false;
    let dirShellRendered = false;

    function initPrefs() {
        const prefs = Store.getPrefs();
        if (prefs.orgOrientation === 'horizontal' || prefs.orgOrientation === 'vertical') {
            orgState.orientation = prefs.orgOrientation;
        }
    }

    function buildOrgForest() {
        const visiblePeople = Store.state.pessoas.filter(p => orgState.showInactive || p.ativo);
        const byId = new Map();
        visiblePeople.forEach(p => byId.set(p.id, { person: p, children: [], parentId: null }));

        const roots = [];
        visiblePeople.forEach(p => {
            const node = byId.get(p.id);
            if (p.gestorId && p.gestorId !== p.id && byId.has(p.gestorId)) {
                node.parentId = p.gestorId;
                byId.get(p.gestorId).children.push(node);
            } else {
                roots.push(node);
            }
        });

        const sortNodes = (list) => {
            list.sort((a, b) => {
                if ((a.children.length > 0) !== (b.children.length > 0)) return a.children.length > 0 ? -1 : 1;
                return a.person.nome.localeCompare(b.person.nome, 'pt-BR');
            });
            list.forEach(n => sortNodes(n.children));
        };
        sortNodes(roots);

        // Proteção contra ciclos
        const visited = new Set();
        const sanitizeTree = (node) => {
            if (visited.has(node.person.id)) return null;
            visited.add(node.person.id);
            node.children = node.children.map(sanitizeTree).filter(Boolean);
            return node;
        };
        const cleanRoots = roots.map(sanitizeTree).filter(Boolean);

        const countSubtree = (node) => {
            let total = 0;
            node.children.forEach(c => { total += 1 + countSubtree(c); });
            node.totalSubordinates = total;
            return total;
        };
        cleanRoots.forEach(countSubtree);

        return { roots: cleanRoots, byId };
    }

    function layoutOrgForest(roots) {
        const orient = orgState.orientation;
        const collapsed = orgState.collapsedIds;
        const positions = new Map();
        const edges = [];

        if (orient === 'vertical') {
            const H_GAP = 28;
            const V_GAP = 62;

            const measure = (node) => {
                const kids = collapsed.has(node.person.id) ? [] : node.children;
                if (kids.length === 0) {
                    node._span = ORG_NODE_W;
                    return node._span;
                }
                let sum = 0;
                kids.forEach((k, idx) => {
                    sum += measure(k);
                    if (idx > 0) sum += H_GAP;
                });
                node._span = Math.max(ORG_NODE_W, sum);
                return node._span;
            };

            const place = (node, leftX, depth) => {
                const kids = collapsed.has(node.person.id) ? [] : node.children;
                const x = leftX + (node._span - ORG_NODE_W) / 2;
                const y = depth * (ORG_NODE_H + V_GAP);
                positions.set(node.person.id, { node, x, y });

                if (kids.length > 0) {
                    let kidsTotalW = 0;
                    kids.forEach((k, idx) => { kidsTotalW += k._span + (idx > 0 ? H_GAP : 0); });
                    let curX = leftX + (node._span - kidsTotalW) / 2;
                    kids.forEach(k => {
                        place(k, curX, depth + 1);
                        const kp = positions.get(k.person.id);
                        edges.push({
                            fromId: node.person.id,
                            toId: k.person.id,
                            x1: x + ORG_NODE_W / 2,
                            y1: y + ORG_NODE_H,
                            x2: kp.x + ORG_NODE_W / 2,
                            y2: kp.y
                        });
                        curX += k._span + H_GAP;
                    });
                }
            };

            let forestX = 0;
            roots.forEach(r => {
                measure(r);
                place(r, forestX, 0);
                forestX += r._span + 60;
            });
        } else {
            const LEVEL_GAP = 84;
            const V_SIB_GAP = 20;

            const measure = (node) => {
                const kids = collapsed.has(node.person.id) ? [] : node.children;
                if (kids.length === 0) {
                    node._span = ORG_NODE_H;
                    return node._span;
                }
                let sum = 0;
                kids.forEach((k, idx) => {
                    sum += measure(k);
                    if (idx > 0) sum += V_SIB_GAP;
                });
                node._span = Math.max(ORG_NODE_H, sum);
                return node._span;
            };

            const place = (node, topY, depth) => {
                const kids = collapsed.has(node.person.id) ? [] : node.children;
                const x = depth * (ORG_NODE_W + LEVEL_GAP);
                const y = topY + (node._span - ORG_NODE_H) / 2;
                positions.set(node.person.id, { node, x, y });

                if (kids.length > 0) {
                    let kidsTotalH = 0;
                    kids.forEach((k, idx) => { kidsTotalH += k._span + (idx > 0 ? V_SIB_GAP : 0); });
                    let curY = topY + (node._span - kidsTotalH) / 2;
                    kids.forEach(k => {
                        place(k, curY, depth + 1);
                        const kp = positions.get(k.person.id);
                        edges.push({
                            fromId: node.person.id,
                            toId: k.person.id,
                            x1: x + ORG_NODE_W,
                            y1: y + ORG_NODE_H / 2,
                            x2: kp.x,
                            y2: kp.y + ORG_NODE_H / 2
                        });
                        curY += k._span + V_SIB_GAP;
                    });
                }
            };

            let forestY = 0;
            roots.forEach(r => {
                measure(r);
                place(r, forestY, 0);
                forestY += r._span + 44;
            });
        }

        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        positions.forEach(({ x, y }) => {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x + ORG_NODE_W > maxX) maxX = x + ORG_NODE_W;
            if (y + ORG_NODE_H > maxY) maxY = y + ORG_NODE_H;
        });
        if (!Number.isFinite(minX)) { minX = 0; minY = 0; maxX = 400; maxY = 200; }

        return {
            positions,
            edges,
            bounds: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY }
        };
    }

    function getOrgRoleClass(person, hasChildren) {
        const cargo = (person.cargo || '').toLowerCase();
        if (!person.gestorId || cargo.includes('evp') || cargo.includes('diretor')) return 'role-exec';
        if (person.isGestor || hasChildren || cargo.includes('gerente') || cargo.includes('coordenador')) return 'role-mgr';
        return 'role-spec';
    }

    function getHierarchyChain(personId) {
        const chain = [];
        const seen = new Set();
        let cur = Store.state.pessoas.find(p => p.id === personId);
        while (cur && !seen.has(cur.id)) {
            seen.add(cur.id);
            chain.unshift(cur);
            cur = cur.gestorId ? Store.state.pessoas.find(p => p.id === cur.gestorId) : null;
        }
        return chain;
    }

    function renderOrgChart() {
        bindStageEvents();
        const stage = document.getElementById('org-stage');
        const nodesLayer = document.getElementById('org-nodes-layer');
        const svgLayer = document.getElementById('org-svg-layer');
        const statsPill = document.getElementById('org-stats-pill');
        const orientVertBtn = document.getElementById('org-orient-vertical');
        const orientHorizBtn = document.getElementById('org-orient-horizontal');
        const chkInactive = document.getElementById('org-show-inactive');

        if (!stage || !nodesLayer || !svgLayer) return;

        stage.classList.toggle('horizontal', orgState.orientation === 'horizontal');
        orientVertBtn?.classList.toggle('active', orgState.orientation === 'vertical');
        orientHorizBtn?.classList.toggle('active', orgState.orientation === 'horizontal');
        if (chkInactive) chkInactive.checked = orgState.showInactive;

        const { roots, byId } = buildOrgForest();
        const layout = layoutOrgForest(roots);
        orgState.layout = layout;

        const selectedId = orgState.selectedId;
        const chainIds = new Set();
        const directReportIds = new Set();

        if (selectedId && Store.state.pessoas.some(p => p.id === selectedId)) {
            getHierarchyChain(selectedId).forEach(p => chainIds.add(p.id));
            const selNode = byId.get(selectedId);
            if (selNode) selNode.children.forEach(c => directReportIds.add(c.person.id));
        }

        const hasSelection = chainIds.size > 0;
        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;

        const svgW = Math.max(800, layout.bounds.maxX + 200);
        const svgH = Math.max(600, layout.bounds.maxY + 200);
        svgLayer.setAttribute('width', String(svgW));
        svgLayer.setAttribute('height', String(svgH));

        svgLayer.innerHTML = layout.edges.map(edge => {
            const isChain = hasSelection && (
                (chainIds.has(edge.fromId) && chainIds.has(edge.toId)) ||
                (edge.fromId === selectedId && directReportIds.has(edge.toId))
            );
            const cls = hasSelection ? (isChain ? 'org-edge highlighted' : 'org-edge dimmed') : 'org-edge';
            let d = '';
            if (orgState.orientation === 'vertical') {
                const midY = (edge.y1 + edge.y2) / 2;
                d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`;
            } else {
                const midX = (edge.x1 + edge.x2) / 2;
                d = `M ${edge.x1} ${edge.y1} C ${midX} ${edge.y1}, ${midX} ${edge.y2}, ${edge.x2} ${edge.y2}`;
            }
            return `<path class="${cls}" d="${d}"></path>`;
        }).join('');

        if (layout.positions.size === 0) {
            nodesLayer.innerHTML = `
                <div class="org-empty-box">
                    <h3>Nenhum colaborador ativo visível</h3>
                    <p>Marque "Exibir inativos" ou cadastre um novo colaborador.</p>
                </div>`;
        } else {
            let html = '';
            layout.positions.forEach(({ node, x, y }) => {
                const p = node.person;
                const hasKids = node.children.length > 0;
                const isCollapsed = orgState.collapsedIds.has(p.id);
                const roleClass = getOrgRoleClass(p, hasKids);
                const linkedCount = Store.getLinkedTasksForPerson(p).length;

                let highlightCls = '';
                if (hasSelection) {
                    if (p.id === selectedId) highlightCls = 'selected';
                    else if (chainIds.has(p.id) || directReportIds.has(p.id)) highlightCls = 'in-chain';
                    else highlightCls = 'dimmed';
                }

                const areaFirst = p.areasResp ? p.areasResp.split(',')[0].trim() : 'Geral';
                const toggleLabel = isCollapsed ? `+${node.totalSubordinates}` : '−';

                html += `
                    <div class="org-node-card ${roleClass} ${p.ativo ? '' : 'inactive'} ${highlightCls}"
                         data-person-id="${escA(p.id)}"
                         style="transform: translate(${x}px, ${y}px);"
                         onclick="Org.selectNode('${escA(p.id)}')">
                        <div class="org-node-head">
                            <div class="org-avatar">${esc(Store.getInitials(p.nome))}</div>
                            <div class="org-node-identity">
                                <div class="org-node-name" title="${escA(p.nome)}">${esc(p.nome)}</div>
                                <div class="org-node-role" title="${escA(p.cargo || 'Cargo não definido')}">${esc(p.cargo || 'Colaborador')}</div>
                            </div>
                        </div>
                        <div class="org-node-foot">
                            <span class="org-area-pill" title="${escA(p.areasResp || '')}">${esc(areaFirst)}</span>
                            <span class="mono" style="font-size:10px;">${hasKids ? `${node.children.length} dir.` : ''}${hasKids && linkedCount > 0 ? ' • ' : ''}${linkedCount > 0 ? `${linkedCount} at.` : ''}</span>
                        </div>
                        ${hasKids ? `<button type="button" class="org-expand-btn" onclick="event.stopPropagation(); Org.toggleCollapse('${escA(p.id)}')" title="${isCollapsed ? 'Expandir equipe' : 'Recolher equipe'}">${toggleLabel}</button>` : ''}
                    </div>`;
            });
            nodesLayer.innerHTML = html;
        }

        if (statsPill) {
            statsPill.textContent = `${layout.positions.size} de ${Store.state.pessoas.length} colaboradores exibidos`;
        }

        renderChainBanner();
        renderDrawer();

        if (!orgState.initializedFit && layout.positions.size > 0) {
            requestAnimationFrame(() => {
                const rect = stage.getBoundingClientRect();
                if (rect.width > 100 && rect.height > 100) {
                    orgState.initializedFit = true;
                    fitToScreen();
                } else {
                    applyTransform();
                }
            });
        } else {
            applyTransform();
        }
    }

    function applyTransform() {
        const vp = document.getElementById('org-viewport');
        const zoomLbl = document.getElementById('org-zoom-label');
        if (vp) {
            vp.style.transform = `translate(${orgState.tx.toFixed(1)}px, ${orgState.ty.toFixed(1)}px) scale(${orgState.scale.toFixed(3)})`;
        }
        if (zoomLbl) {
            zoomLbl.textContent = `${Math.round(orgState.scale * 100)}%`;
        }
    }

    function setOrientation(orient) {
        orgState.orientation = orient;
        Store.savePrefs({ orgOrientation: orient });
        orgState.initializedFit = false;
        renderOrgChart();
    }

    function toggleShowInactive(checked) {
        orgState.showInactive = Boolean(checked);
        orgState.initializedFit = false;
        renderOrgChart();
    }

    function toggleCollapse(personId) {
        if (orgState.collapsedIds.has(personId)) orgState.collapsedIds.delete(personId);
        else orgState.collapsedIds.add(personId);
        renderOrgChart();
    }

    function expandAll(expand) {
        if (expand) {
            orgState.collapsedIds.clear();
        } else {
            const { byId } = buildOrgForest();
            byId.forEach((node, id) => {
                if (node.parentId && node.children.length > 0) orgState.collapsedIds.add(id);
            });
        }
        orgState.initializedFit = false;
        renderOrgChart();
    }

    function zoomBy(factor, pivotX, pivotY) {
        const stage = document.getElementById('org-stage');
        if (!stage) return;
        const rect = stage.getBoundingClientRect();
        const cx = pivotX !== undefined ? pivotX : rect.width / 2;
        const cy = pivotY !== undefined ? pivotY : rect.height / 2;

        const oldScale = orgState.scale;
        const nextScale = Math.max(0.22, Math.min(1.9, oldScale * factor));
        const ratio = nextScale / oldScale;

        orgState.tx = cx - (cx - orgState.tx) * ratio;
        orgState.ty = cy - (cy - orgState.ty) * ratio;
        orgState.scale = nextScale;
        applyTransform();
    }

    function fitToScreen() {
        const stage = document.getElementById('org-stage');
        const layout = orgState.layout;
        if (!stage || !layout || layout.positions.size === 0) return;

        const rect = stage.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 80) return;
        const sw = Math.max(260, rect.width - 56);
        const sh = Math.max(220, rect.height - 104);
        const bw = Math.max(240, layout.bounds.width);
        const bh = Math.max(120, layout.bounds.height);

        const scale = Math.max(0.24, Math.min(1.0, Math.min(sw / bw, sh / bh)));
        orgState.scale = scale;
        orgState.tx = (rect.width - bw * scale) / 2 - layout.bounds.minX * scale;
        orgState.ty = Math.max(20, (rect.height - 48 - bh * scale) / 2 - layout.bounds.minY * scale);
        applyTransform();
    }

    function selectNode(personId) {
        orgState.selectedId = personId;
        renderOrgChart();
    }

    function closeDrawer() {
        orgState.selectedId = null;
        renderOrgChart();
    }

    function focusNode(personId) {
        const person = Store.state.pessoas.find(p => p.id === personId);
        if (!person) return;
        if (!person.ativo && !orgState.showInactive) {
            orgState.showInactive = true;
        }
        const chain = getHierarchyChain(personId);
        chain.forEach(p => orgState.collapsedIds.delete(p.id));
        orgState.selectedId = personId;
        orgState.initializedFit = true;
        renderOrgChart();

        requestAnimationFrame(() => {
            const stage = document.getElementById('org-stage');
            const pos = orgState.layout?.positions.get(personId);
            if (stage && pos) {
                const rect = stage.getBoundingClientRect();
                if (rect.width < 80) return;
                const targetScale = Math.max(0.75, Math.min(1.02, orgState.scale));
                orgState.scale = targetScale;
                orgState.tx = rect.width / 2 - (pos.x + ORG_NODE_W / 2) * targetScale;
                orgState.ty = rect.height / 2 - (pos.y + ORG_NODE_H / 2) * targetScale;
                applyTransform();
            }
        });
    }

    function renderChainBanner() {
        const banner = document.getElementById('org-chain-banner');
        if (!banner) return;
        if (!orgState.selectedId) {
            banner.style.display = 'none';
            return;
        }
        const chain = getHierarchyChain(orgState.selectedId);
        if (chain.length === 0) {
            banner.style.display = 'none';
            return;
        }
        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;
        banner.style.display = 'flex';
        banner.innerHTML = `
            <div class="chain-crumbs">
                <span class="chain-label">Cadeia Hierárquica:</span>
                ${chain.map((p, idx) => `
                    ${idx > 0 ? '<span class="chain-sep">→</span>' : ''}
                    <button type="button" class="chain-crumb-btn ${p.id === orgState.selectedId ? 'current' : ''}" onclick="Org.focusNode('${escA(p.id)}')">
                        ${esc(p.nome)}
                    </button>`).join('')}
            </div>
            <button type="button" class="btn btn-secondary btn-sm" onclick="Org.closeDrawer()">Limpar Seleção</button>`;
    }

    function renderDrawer() {
        const drawer = document.getElementById('org-drawer');
        const inner = document.getElementById('org-drawer-content');
        if (!drawer || !inner) return;

        const p = orgState.selectedId ? Store.state.pessoas.find(x => x.id === orgState.selectedId) : null;
        if (!p) {
            drawer.classList.remove('open');
            return;
        }

        drawer.classList.add('open');
        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;
        const gestor = p.gestorId ? Store.state.pessoas.find(x => x.id === p.gestorId) : null;
        const directReports = Store.state.pessoas.filter(x => x.gestorId === p.id && (orgState.showInactive || x.ativo));
        const linkedTasks = Store.getLinkedTasksForPerson(p);
        const areasList = (p.areasResp || '').split(',').map(s => s.trim()).filter(Boolean);

        inner.innerHTML = `
            <div class="drawer-head">
                <div class="drawer-identity">
                    <div class="org-avatar drawer-avatar">${esc(Store.getInitials(p.nome))}</div>
                    <div style="min-width:0;">
                        <h3>${esc(p.nome)}</h3>
                        <div class="drawer-role">${esc(p.cargo || 'Cargo não definido')}</div>
                    </div>
                </div>
                <button type="button" class="modal-close" onclick="Org.closeDrawer()" aria-label="Fechar painel">&times;</button>
            </div>

            <div class="drawer-tags">
                <span class="status-pill ${p.ativo ? 'ok' : 'late'}">${p.ativo ? 'Ativo' : 'Inativo (Legado)'}</span>
                ${p.isGestor ? '<span class="status-pill future">Gestor</span>' : ''}
                <span class="mono id-chip" title="ID do colaborador">ID: ${esc(p.id)}</span>
            </div>

            <div class="drawer-section">
                <div class="drawer-section-title">Áreas sob Responsabilidade</div>
                <div class="drawer-chips">
                    ${areasList.length > 0 ? areasList.map(a => `<span class="org-area-pill">${esc(a)}</span>`).join('') : '<span class="helper-note" style="margin:0;">Nenhuma área especificada</span>'}
                </div>
            </div>

            <div class="drawer-section">
                <div class="drawer-section-title">Gestor Imediato</div>
                ${gestor
                    ? `<button type="button" class="drawer-list-btn" onclick="Org.focusNode('${escA(gestor.id)}')">
                            <div><strong>${esc(gestor.nome)}</strong><small>${esc(gestor.cargo || '')}</small></div>
                            <span>Ver →</span>
                       </button>`
                    : '<div class="helper-note" style="margin:0;">Líder Máximo / Topo da Estrutura</div>'}
            </div>

            <div class="drawer-section">
                <div class="drawer-section-title">Subordinados Diretos (${directReports.length})</div>
                ${directReports.length === 0
                    ? '<div class="helper-note" style="margin:0;">Sem subordinados diretos cadastrados.</div>'
                    : directReports.map(sub => `
                        <button type="button" class="drawer-list-btn" onclick="Org.focusNode('${escA(sub.id)}')">
                            <div><strong>${esc(sub.nome)}</strong><small>${esc(sub.cargo || '')}</small></div>
                            <span>→</span>
                        </button>`).join('')}
            </div>

            <div class="drawer-section">
                <div class="drawer-section-title">Atividades Vinculadas (${linkedTasks.length})</div>
                ${linkedTasks.length === 0
                    ? '<div class="drawer-empty-note">Nenhuma atividade vinculada no momento.</div>'
                    : linkedTasks.map(t => {
                        const c = Store.getTaskStatus(t);
                        return `
                        <button type="button" class="drawer-list-btn" onclick="Modals.abrirModalAcao('${escA(t.id)}')">
                            <div style="min-width:0;">
                                <strong class="truncate">${esc(t.texto)}</strong>
                                <small>${esc(t.projeto)} • ${t.progresso}%</small>
                            </div>
                            <span class="status-pill ${c.isOverdue ? 'late' : (c.isDone ? 'ok' : 'future')}">${c.isDone ? '100%' : Dates.formatBR(t.fim, true)}</span>
                        </button>`;
                    }).join('')}
            </div>

            <div class="drawer-footer">
                <button type="button" class="btn btn-primary btn-full" onclick="Modals.abrirModalAcao(null, { responsavel: '${escA(p.nome)}' })">+ Atribuir Nova Atividade</button>
                <div class="drawer-footer-row">
                    <button type="button" class="btn btn-secondary" style="flex:1;" onclick="Modals.abrirModalPessoa('${escA(p.id)}')">Editar Perfil</button>
                    <button type="button" class="btn btn-secondary" style="flex:1;" onclick="Org.verNoGantt('${escA(p.nome)}')">Ver no Gantt</button>
                </div>
            </div>`;
    }

    function verNoGantt(personName) {
        const sel = document.getElementById('filtro-resp-view');
        if (sel) {
            if (![...sel.options].some(o => o.value === personName)) {
                const opt = document.createElement('option');
                opt.value = personName;
                opt.textContent = personName;
                sel.appendChild(opt);
            }
            sel.value = personName;
            App.salvarFiltrosEAtualizar();
        }
        App.trocarVisao('gantt');
    }

    function inspectOrFilterPerson(personName) {
        const person = Store.state.pessoas.find(p => Store.normalizarTexto(p.nome) === Store.normalizarTexto(personName));
        if (person) {
            App.trocarVisao('organograma');
            setTimeout(() => focusNode(person.id), 50);
        } else {
            verNoGantt(personName);
        }
    }

    function handleSearch(query) {
        const drop = document.getElementById('org-search-results');
        if (!drop) return;
        const q = Store.normalizarTexto(query);
        if (!q) {
            drop.style.display = 'none';
            drop.innerHTML = '';
            return;
        }

        const matches = Store.state.pessoas
            .filter(p => orgState.showInactive || p.ativo)
            .filter(p => Store.normalizarTexto(`${p.nome} ${p.cargo} ${p.areasResp}`).includes(q))
            .slice(0, 10);

        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;
        if (matches.length === 0) {
            drop.innerHTML = '<div style="padding:10px; font-size:12px; color:var(--ink-muted);">Nenhum colaborador encontrado.</div>';
        } else {
            drop.innerHTML = matches.map(p => `
                <button type="button" class="org-search-option" onclick="Org.selectSearchMatch('${escA(p.id)}')">
                    <strong>${esc(p.nome)}</strong>
                    <span>${esc(p.cargo || 'Sem cargo')} • ${esc(p.areasResp || 'Geral')}</span>
                </button>`).join('');
        }
        drop.style.display = 'block';
    }

    function selectSearchMatch(personId) {
        const drop = document.getElementById('org-search-results');
        const inp = document.getElementById('org-search-input');
        if (drop) drop.style.display = 'none';
        const p = Store.state.pessoas.find(x => x.id === personId);
        if (inp && p) inp.value = p.nome;
        focusNode(personId);
    }

    function bindStageEvents() {
        if (stageEventsBound) return;
        const stage = document.getElementById('org-stage');
        if (!stage) return;
        stageEventsBound = true;

        let dragging = false;
        let startX = 0;
        let startY = 0;
        let origTx = 0;
        let origTy = 0;

        stage.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || e.target.closest('.org-node-card') || e.target.closest('button')) return;
            dragging = true;
            stage.classList.add('panning');
            startX = e.clientX;
            startY = e.clientY;
            origTx = orgState.tx;
            origTy = orgState.ty;
        });

        window.addEventListener('mousemove', (e) => {
            if (!dragging) return;
            orgState.tx = origTx + (e.clientX - startX);
            orgState.ty = origTy + (e.clientY - startY);
            applyTransform();
        });

        window.addEventListener('mouseup', () => {
            if (!dragging) return;
            dragging = false;
            stage.classList.remove('panning');
        });

        // Suporte a toque (arrastar no celular/tablet)
        let touchDragging = false;
        let tStartX = 0;
        let tStartY = 0;
        stage.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1 || e.target.closest('button')) return;
            touchDragging = true;
            tStartX = e.touches[0].clientX;
            tStartY = e.touches[0].clientY;
            origTx = orgState.tx;
            origTy = orgState.ty;
        }, { passive: true });

        stage.addEventListener('touchmove', (e) => {
            if (!touchDragging || e.touches.length !== 1) return;
            const dx = e.touches[0].clientX - tStartX;
            const dy = e.touches[0].clientY - tStartY;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
                orgState.tx = origTx + dx;
                orgState.ty = origTy + dy;
                applyTransform();
            }
        }, { passive: true });

        stage.addEventListener('touchend', () => {
            touchDragging = false;
        });

        stage.addEventListener('wheel', (e) => {
            e.preventDefault();
            const rect = stage.getBoundingClientRect();
            const factor = e.deltaY < 0 ? 1.1 : 0.91;
            zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
        }, { passive: false });

        document.addEventListener('click', (e) => {
            const drop = document.getElementById('org-search-results');
            if (drop && !e.target.closest('.org-search-wrap')) {
                drop.style.display = 'none';
            }
        });
    }

    /* ========================================================= */
    /* DIRETÓRIO DE COLABORADORES (SEM PERDER FOCO NA BUSCA)     */
    /* ========================================================= */
    function renderPeopleDirectory() {
        const container = document.getElementById('pessoas-container');
        if (!container) return;

        if (!dirShellRendered || !document.getElementById('people-dir-grid')) {
            dirShellRendered = true;
            container.innerHTML = `
                <div class="people-dir-toolbar">
                    <div class="people-dir-head-row">
                        <div>
                            <h3>Diretório de Colaboradores</h3>
                            <span id="people-dir-summary" class="panel-sub"></span>
                        </div>
                        <div class="people-dir-primary-actions">
                            <button type="button" class="btn btn-secondary" onclick="App.trocarVisao('organograma')">Organograma</button>
                            <button type="button" class="btn btn-primary" id="btn-dir-nova-pessoa" onclick="Modals.abrirModalPessoa(null)">+ Nova Pessoa</button>
                        </div>
                    </div>
                    <div class="people-dir-controls">
                        <input type="text" id="dir-search-input" value="${Store.escapeAttr(dirFilter.search)}" placeholder="Buscar nome, cargo ou área..." oninput="Org.onDirFilterChange()">
                        <select id="dir-status-select" onchange="Org.onDirFilterChange()">
                            <option value="active" ${dirFilter.status === 'active' ? 'selected' : ''}>Somente Ativos</option>
                            <option value="all" ${dirFilter.status === 'all' ? 'selected' : ''}>Todos os Registros</option>
                            <option value="inactive" ${dirFilter.status === 'inactive' ? 'selected' : ''}>Somente Inativos</option>
                        </select>
                        <label class="toggle-dep-wrap">
                            <input type="checkbox" id="dir-only-managers" ${dirFilter.onlyManagers ? 'checked' : ''} onchange="Org.onDirFilterChange()">
                            <span>Apenas Gestores</span>
                        </label>
                    </div>
                </div>
                <div id="people-dir-grid" class="directory-grid"></div>`;
        }

        renderPeopleDirectoryGrid();
    }

    function onDirFilterChange() {
        dirFilter.search = document.getElementById('dir-search-input')?.value || '';
        dirFilter.status = document.getElementById('dir-status-select')?.value || 'active';
        dirFilter.onlyManagers = Boolean(document.getElementById('dir-only-managers')?.checked);
        renderPeopleDirectoryGrid();
    }

    function renderPeopleDirectoryGrid() {
        const grid = document.getElementById('people-dir-grid');
        const summary = document.getElementById('people-dir-summary');
        if (!grid) return;

        const q = Store.normalizarTexto(dirFilter.search);
        const list = Store.state.pessoas.filter(p => {
            if (dirFilter.status === 'active' && !p.ativo) return false;
            if (dirFilter.status === 'inactive' && p.ativo) return false;
            if (dirFilter.onlyManagers && !p.isGestor) return false;
            if (q && !Store.normalizarTexto(`${p.nome} ${p.cargo} ${p.areasResp} ${p.id}`).includes(q)) return false;
            return true;
        });

        const activeTotal = Store.state.pessoas.filter(p => p.ativo).length;
        const inactiveTotal = Store.state.pessoas.length - activeTotal;
        if (summary) {
            summary.textContent = `${activeTotal} ativos • ${inactiveTotal} inativos • ${Store.state.pessoas.length} no organograma`;
        }

        if (list.length === 0) {
            grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><strong>Nenhum colaborador encontrado</strong>Ajuste os filtros ou cadastre um novo colaborador.</div>';
            return;
        }

        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;
        grid.innerHTML = list.map(p => {
            const gestor = p.gestorId ? Store.state.pessoas.find(g => g.id === p.gestorId) : null;
            const directCount = Store.state.pessoas.filter(s => s.gestorId === p.id && s.ativo).length;
            const tasksCount = Store.getLinkedTasksForPerson(p).length;

            return `
                <article class="person-dir-card ${p.ativo ? '' : 'inactive'}">
                    <div class="pdc-head">
                        <div class="org-avatar ${p.isGestor ? 'is-manager' : ''}">${esc(Store.getInitials(p.nome))}</div>
                        <div class="pdc-identity">
                            <div class="pdc-name" title="${escA(p.nome)}">${esc(p.nome)}</div>
                            <div class="pdc-role" title="${escA(p.cargo || '')}">${esc(p.cargo || 'Cargo não definido')}</div>
                        </div>
                        <span class="status-pill ${p.ativo ? 'ok' : 'late'}">${p.ativo ? 'Ativo' : 'Inativo'}</span>
                    </div>
                    <div class="pdc-meta">
                        <div><strong>Áreas:</strong> ${esc(p.areasResp || '—')}</div>
                        <div><strong>Gestor:</strong> ${gestor ? esc(gestor.nome) : 'Líder Máximo'}</div>
                        <div class="pdc-counts">
                            <span><strong>Equipe direta:</strong> ${directCount}</span>
                            <span><strong>Atividades:</strong> ${tasksCount}</span>
                        </div>
                    </div>
                    <div class="pdc-actions">
                        <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" onclick="Org.inspectOrFilterPerson('${escA(p.nome)}')">Ver no Org</button>
                        <button type="button" class="btn btn-secondary btn-sm" style="flex:1;" onclick="Modals.abrirModalPessoa('${escA(p.id)}')">Editar</button>
                        <button type="button" class="btn btn-secondary btn-sm" onclick="Modals.togglePessoaAtivo('${escA(p.id)}')" title="${p.ativo ? 'Marcar como inativo preservando histórico' : 'Reativar colaborador'}">
                            ${p.ativo ? 'Inativar' : 'Reativar'}
                        </button>
                    </div>
                </article>`;
        }).join('');
    }

    function resetFitOnNextRender() {
        orgState.initializedFit = false;
    }

    window.Org = {
        initPrefs,
        renderOrgChart,
        renderPeopleDirectory,
        onDirFilterChange,
        setOrientation,
        toggleShowInactive,
        toggleCollapse,
        expandAll,
        zoomBy,
        fitToScreen,
        selectNode,
        closeDrawer,
        focusNode,
        handleSearch,
        selectSearchMatch,
        verNoGantt,
        inspectOrFilterPerson,
        resetFitOnNextRender
    };
})();
