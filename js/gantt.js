(function () {
    let panBound = false;
    let movedDuringPan = false;
    const collapsedProjects = new Set();

    function toggleProjetoCollapse(projName) {
        if (collapsedProjects.has(projName)) collapsedProjects.delete(projName);
        else collapsedProjects.add(projName);
        App.renderizarVisaoAtual();
    }

    function expandirRecolherTodos(expandir) {
        if (expandir) {
            collapsedProjects.clear();
        } else {
            Object.keys(Store.state.settings.projetosAnos).forEach(p => collapsedProjects.add(p));
        }
        App.renderizarVisaoAtual();
    }

    function initPan() {
        if (panBound) return;
        const container = document.getElementById('gantt-container');
        if (!container) return;
        panBound = true;

        let isPanning = false;
        let startX = 0;
        let startY = 0;
        let scrollLeft = 0;
        let scrollTop = 0;

        container.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || e.target.closest('.task-wrapper') || e.target.closest('.col-proj-clickable')) return;
            isPanning = true;
            movedDuringPan = false;
            startX = e.pageX - container.offsetLeft;
            startY = e.pageY - container.offsetTop;
            scrollLeft = container.scrollLeft;
            scrollTop = container.scrollTop;
        });

        window.addEventListener('mouseup', () => {
            if (!isPanning) return;
            isPanning = false;
            container.classList.remove('panning');
            setTimeout(() => { movedDuringPan = false; }, 40);
        });

        container.addEventListener('mousemove', (e) => {
            if (!isPanning) return;
            const x = e.pageX - container.offsetLeft;
            const y = e.pageY - container.offsetTop;
            if (Math.abs(x - startX) > 5 || Math.abs(y - startY) > 5) {
                movedDuringPan = true;
                container.classList.add('panning');
            }
            if (!movedDuringPan) return;
            e.preventDefault();
            container.scrollLeft = scrollLeft - (x - startX);
            container.scrollTop = scrollTop - (y - startY);
        });
    }

    function onCellClick(e, projeto, area, dataISO) {
        if (movedDuringPan) return;
        if (e.target.closest('.task-wrapper')) return;
        Modals.abrirModalAcao(null, { projeto, area, inicio: dataISO, fim: Dates.addDays(dataISO, 4) });
    }

    function render(ano, tFiltradas, projsVisiveis, aF, escala, termoBusca) {
        initPan();
        const container = document.getElementById('gantt-container');
        if (!container) return;

        const prevScrollLeft = container.scrollLeft;
        const prevScrollTop = container.scrollTop;

        const startStr = `${ano}-01-01`;
        const endStr = `${ano}-12-31`;
        const totalDias = Dates.diffDays(endStr, startStr) + 1;
        const hojeISO = Dates.todayISO();
        const cwAtual = Dates.getCW(new Date());
        const anoAtual = new Date().getFullYear();

        const dArr = [];
        for (let i = 0; i < totalDias; i++) {
            const iso = Dates.addDays(startStr, i);
            const dt = Dates.parseISO(iso);
            const mo = dt.getMonth();
            dArr.push({
                ds: iso,
                d: dt.getDate(),
                mo,
                q: Math.floor(mo / 3) + 1,
                mCurto: Dates.MESES_CURTO[mo],
                mLongo: Dates.MESES_LONGO[mo],
                s: dt.getDay(),
                y: dt.getFullYear(),
                cw: Dates.getCW(dt),
                isMonthEnd: dt.getDate() === Dates.daysInMonth(dt.getFullYear(), mo),
                isWeekEnd: dt.getDay() === 0
            });
        }

        if (projsVisiveis.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <strong>Nenhum projeto encontrado para ${ano}</strong>
                    Cadastre um projeto em <b>Setup</b> ou importe uma planilha em <b>Excel &amp; Exportar</b>.
                </div>`;
            return;
        }

        let colgroup = '<colgroup><col class="col-proj"><col class="col-area">';
        for (let i = 0; i < dArr.length; i++) colgroup += '<col class="day-col">';
        colgroup += '</colgroup>';

        let h = `<div class="gantt-inner" id="gantt-inner">`;
        h += `<svg class="gantt-dep-svg" id="gantt-dep-svg" aria-hidden="true"></svg>`;
        h += `<table class="gantt-table zoom-${escala}">${colgroup}<thead>`;

        if (escala === 'trimestral') {
            h += `<tr class="head-ano"><th class="col-proj">PROJETO</th><th class="col-area">${ano}</th>`;
            for (let i = 0; i < dArr.length; i++) {
                const q = dArr[i].q;
                let span = 1;
                while (i + 1 < dArr.length && dArr[i + 1].q === q) { span++; i++; }
                h += `<th colspan="${span}">Q${q} ${ano}</th>`;
            }
            h += `</tr><tr class="head-mes"><th class="col-proj"></th><th class="col-area">SETOR</th>`;
            for (let i = 0; i < dArr.length; i++) {
                let span = 1;
                while (i + 1 < dArr.length && dArr[i + 1].mo === dArr[i].mo) { span++; i++; }
                h += `<th colspan="${span}">${dArr[i].mCurto}</th>`;
            }
            h += `</tr>`;
        } else if (escala === 'mensal') {
            h += `<tr class="head-ano"><th class="col-proj">PROJETO</th><th class="col-area">${ano}</th>`;
            h += `<th colspan="${dArr.length}">${ano}</th></tr>`;
            h += `<tr class="head-mes"><th class="col-proj"></th><th class="col-area">SETOR</th>`;
            for (let i = 0; i < dArr.length; i++) {
                let span = 1;
                while (i + 1 < dArr.length && dArr[i + 1].mo === dArr[i].mo) { span++; i++; }
                h += `<th colspan="${span}">${dArr[i].mLongo.toUpperCase()}</th>`;
            }
            h += `</tr>`;
        } else {
            h += `<tr class="head-mes"><th class="col-proj">PROJETO</th><th class="col-area">${ano}</th>`;
            for (let i = 0; i < dArr.length; i++) {
                let span = 1;
                while (i + 1 < dArr.length && dArr[i + 1].mo === dArr[i].mo) { span++; i++; }
                h += `<th colspan="${span}">${dArr[i].mCurto}</th>`;
            }
            h += `</tr>`;

            h += `<tr class="head-cw"><th class="col-proj"></th><th class="col-area">SETOR</th>`;
            for (let i = 0; i < dArr.length; i++) {
                const cwNum = dArr[i].cw;
                let span = 1;
                while (i + 1 < dArr.length && dArr[i + 1].cw === cwNum) { span++; i++; }
                const isCurr = (cwNum === cwAtual && dArr[i].y === anoAtual);
                h += `<th colspan="${span}" style="${isCurr ? 'background:var(--bg-current-cw); color:var(--ink-primary); font-weight:800;' : ''}">${escala === 'semanal' ? 'CW' : 'CW '}${cwNum}</th>`;
            }
            h += `</tr>`;

            if (escala === 'diario') {
                h += `<tr class="head-dia"><th class="col-proj"></th><th class="col-area"></th>`;
                dArr.forEach(d => {
                    const cls = [
                        'day-head',
                        (d.s === 0 || d.s === 6) ? 'is-weekend' : '',
                        d.ds === hojeISO ? 'is-today' : ''
                    ].filter(Boolean).join(' ');
                    h += `<th class="${cls}">${d.d}</th>`;
                });
                h += `</tr>`;
            }
        }
        h += `</thead><tbody>`;

        const esc = Store.escapeHtml;
        const tarefasRenderizadas = [];

        projsVisiveis.forEach(proj => {
            const areasProj = Store.state.settings.areas[proj] || [];
            const exibe = aF === 'ALL' ? areasProj : areasProj.filter(a => a === aF);
            const projMeta = Store.state.settings.projetosMeta?.[proj];
            const descCurta = projMeta?.descricao ? esc(projMeta.descricao) : `${areasProj.length} setor(es)`;
            const projArg = Store.escapeAttr(proj);

            if (collapsedProjects.has(proj)) {
                const qtProj = tFiltradas.filter(x => x.projeto === proj).length;
                h += `<tr>
                    <td class="col-proj col-proj-clickable" onclick="Gantt.toggleProjetoCollapse('${projArg}')">
                        <div class="col-proj-sticky-text" title="Clique para expandir ${esc(proj)}">
                            <span class="col-proj-name"><span class="proj-caret">▸</span>${esc(proj)}</span>
                            <span class="col-proj-sub">${qtProj} atividade(s)</span>
                        </div>
                    </td>
                    <td class="col-area" style="color:var(--ink-muted); font-style:italic;">Recolhido (${exibe.length})</td>
                    <td colspan="${dArr.length}" style="text-align:left; padding-left:14px; color:var(--ink-muted); font-size:11px; cursor:pointer;" onclick="Gantt.toggleProjetoCollapse('${projArg}')">
                        Clique para expandir os setores de ${esc(proj)}
                    </td>
                </tr>`;
                return;
            }

            if (exibe.length === 0) {
                if (aF === 'ALL') {
                    h += `<tr>
                        <td class="col-proj"><div class="col-proj-sticky-text"><span class="col-proj-name" title="${esc(proj)}">${esc(proj)}</span><span class="col-proj-sub">${descCurta}</span></div></td>
                        <td class="col-area" style="color:var(--ink-muted);">Sem setor</td>
                        <td colspan="${dArr.length}" style="text-align:left; padding-left:14px; color:var(--ink-muted); font-size:11.5px;">Cadastre setores em Setup para lançar atividades neste projeto.</td>
                    </tr>`;
                }
                return;
            }

            const areasData = [];
            let totalRowsProj = 0;

            exibe.forEach(areaNome => {
                const tArea = tFiltradas
                    .filter(x => x.projeto === proj && x.area === areaNome)
                    .sort((a, b) => a.inicio.localeCompare(b.inicio));

                const camadas = [];
                tArea.forEach(t => {
                    const cam = camadas.find(lane => {
                        const last = lane[lane.length - 1];
                        const lastMax = (last.fimReal && last.fimReal > last.fim) ? last.fimReal : last.fim;
                        return t.inicio > lastMax;
                    });
                    if (cam) cam.push(t);
                    else camadas.push([t]);
                });

                if (camadas.length === 0) camadas.push([]);
                areasData.push({ areaNome, camadas });
                totalRowsProj += camadas.length;
            });

            let isFirstRowProj = true;
            areasData.forEach(data => {
                data.camadas.forEach((camada, cIdx) => {
                    h += `<tr>`;
                    if (isFirstRowProj) {
                        h += `<td rowspan="${totalRowsProj}" class="col-proj col-proj-clickable" onclick="Gantt.toggleProjetoCollapse('${projArg}')">
                            <div class="col-proj-sticky-text" title="${esc(proj)}${projMeta?.descricao ? ' — ' + esc(projMeta.descricao) : ''} (clique para recolher)">
                                <span class="col-proj-name"><span class="proj-caret">▾</span>${esc(proj)}</span>
                                <span class="col-proj-sub">${descCurta}</span>
                            </div>
                        </td>`;
                        isFirstRowProj = false;
                    }
                    if (cIdx === 0) {
                        h += `<td rowspan="${data.camadas.length}" class="col-area" title="${esc(data.areaNome)}">${esc(data.areaNome)}</td>`;
                    }

                    dArr.forEach(d => {
                        const task = camada.find(x => x.inicio === d.ds || (d.ds === startStr && x.inicio < startStr));
                        const cellCls = [
                            'day-cell',
                            (d.s === 0 || d.s === 6) ? 'is-weekend' : '',
                            d.ds === hojeISO ? 'is-today' : '',
                            d.isWeekEnd ? 'week-end' : '',
                            d.isMonthEnd ? 'month-end' : ''
                        ].filter(Boolean).join(' ');

                        const projArg = esc(proj).replace(/'/g, '&#39;');
                        const areaArg = esc(data.areaNome).replace(/'/g, '&#39;');
                        h += `<td class="${cellCls}" onclick="Gantt.onCellClick(event, '${projArg}', '${areaArg}', '${d.ds}')">`;

                        if (task) {
                            tarefasRenderizadas.push(task);
                            const tEndMax = (task.fimReal && task.fimReal > task.fim) ? task.fimReal : task.fim;
                            const visibleStart = Dates.maxISO(task.inicio, startStr);
                            const visibleEnd = Dates.minISO(tEndMax, endStr);
                            const durTotalVisible = Math.max(1, Dates.diffDays(visibleEnd, visibleStart) + 1);

                            const plannedVisibleEnd = Dates.minISO(task.fim, visibleEnd);
                            const plannedDur = plannedVisibleEnd < visibleStart ? 0 : (Dates.diffDays(plannedVisibleEnd, visibleStart) + 1);
                            const plannedPct = durTotalVisible > 0 ? (plannedDur / durTotalVisible) * 100 : 0;
                            const delayPct = Math.max(0, 100 - plannedPct);
                            const isDelayedReal = Boolean(task.fimReal && task.fimReal > task.fim);

                            const clVemDeTras = task.inicio < startStr ? 'vem-de-tras' : '';
                            const clContinua = tEndMax > endStr ? 'continua-frente' : '';

                            const faseMeta = Store.getFaseMeta(task.faseApqp);
                            const haystack = Store.normalizarTexto(`${task.texto} ${task.responsavel || ''} ${task.projeto} ${task.area} ${faseMeta ? faseMeta.nome : ''}`);
                            const matchBusca = !termoBusca || haystack.includes(Store.normalizarTexto(termoBusca));
                            const clDimmed = matchBusca ? '' : 'task-dimmed';

                            const bloq = Store.isBloqueada(task);
                            const fut = Store.isFutura(task);
                            const classOverride = bloq ? 'bloqueada' : (fut ? 'futura' : '');

                            const diasRestantes = Dates.diffDays(task.fim, hojeISO);
                            let isPendente = (task.progresso || 0) < 100;
                            let subBadge = '';
                            let tituloAlerta = 'Prazo crítico';
                            if (task.subtarefas && task.subtarefas.length > 0) {
                                const pendentes = task.subtarefas.filter(s => !s.feita).length;
                                isPendente = pendentes > 0;
                                if (pendentes > 0) tituloAlerta = `${pendentes} item(ns) pendente(s) no checklist`;
                                subBadge = `<span class="task-badge sub-count">${task.subtarefas.length - pendentes}/${task.subtarefas.length}</span>`;
                            }

                            let iconeAlerta = '';
                            if (isPendente && diasRestantes <= 3 && !fut) {
                                iconeAlerta = `<span class="task-alert" title="${esc(tituloAlerta)}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 9v4M12 17h.01"/><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg></span>`;
                            }

                            let badgesHtml = '';
                            if (faseMeta) {
                                badgesHtml += `<span class="apqp-chip ${faseMeta.id}">${faseMeta.codigo}</span>`;
                            }
                            if ((task.nivelEscalonamento || 0) > 0) {
                                badgesHtml += `<span class="task-badge escalado">L${task.nivelEscalonamento}</span>`;
                            }
                            if (task.comentarios && task.comentarios.length > 0) {
                                badgesHtml += `<span class="task-badge comentario">${task.comentarios.length}</span>`;
                            }

                            const isMilestoneNode = task.status === 'milestone' && durTotalVisible <= 2;
                            const idSafe = esc(task.id);

                            if (isMilestoneNode) {
                                h += `<div class="task-wrapper is-milestone-node ${clDimmed}" data-task-id="${idSafe}" id="task-${idSafe}"
                                        onclick="Gantt.onTaskClick(event, '${idSafe}')"
                                        oncontextmenu="App.abrirContextMenu(event, '${idSafe}')"
                                        onmouseenter="Gantt.onTaskHover('${idSafe}', true)"
                                        onmousemove="Gantt.showTooltip(event, '${idSafe}')"
                                        onmouseleave="Gantt.onTaskHover('${idSafe}', false); Gantt.hideTooltip();"
                                        style="width:max-content;">
                                        <span class="milestone-diamond"></span>
                                        <div class="task-label">${iconeAlerta}${badgesHtml}<span>${esc(task.texto)}</span>${subBadge}</div>
                                      </div>`;
                            } else {
                                h += `<div class="task-wrapper ${clDimmed}" data-task-id="${idSafe}" id="task-${idSafe}"
                                        onclick="Gantt.onTaskClick(event, '${idSafe}')"
                                        oncontextmenu="App.abrirContextMenu(event, '${idSafe}')"
                                        onmouseenter="Gantt.onTaskHover('${idSafe}', true)"
                                        onmousemove="Gantt.showTooltip(event, '${idSafe}')"
                                        onmouseleave="Gantt.onTaskHover('${idSafe}', false); Gantt.hideTooltip();"
                                        style="width:calc(${durTotalVisible * 100}% + ${durTotalVisible - 1}px);">
                                        <div class="task-bar ${task.status} ${clVemDeTras} ${clContinua} ${classOverride}" style="width:${plannedPct}%;">
                                            <div class="progress-fill" style="width:${task.progresso || 0}%;"></div>
                                        </div>
                                        ${isDelayedReal && delayPct > 0 ? `<div class="task-delay-bar" style="width:${delayPct}%; left:${plannedPct}%;"></div>` : ''}
                                        <div class="task-label">${iconeAlerta}${badgesHtml}<span>${esc(task.texto)}</span>${subBadge}</div>
                                      </div>`;
                            }
                        }

                        h += `</td>`;
                    });

                    h += `</tr>`;
                });
            });
        });

        h += `</tbody></table></div>`;
        container.innerHTML = h;

        if (prevScrollLeft > 0 || prevScrollTop > 0) {
            container.scrollLeft = prevScrollLeft;
            container.scrollTop = prevScrollTop;
        }

        requestAnimationFrame(() => desenharDependencias(tarefasRenderizadas));
    }

    function desenharDependencias(tarefasVisiveis) {
        const svg = document.getElementById('gantt-dep-svg');
        const inner = document.getElementById('gantt-inner');
        const toggle = document.getElementById('toggle-dependencias');
        if (!svg || !inner) return;

        if (toggle && !toggle.checked) {
            svg.innerHTML = '';
            return;
        }

        const innerRect = inner.getBoundingClientRect();
        svg.setAttribute('width', inner.scrollWidth);
        svg.setAttribute('height', inner.scrollHeight);

        const defs = `
            <defs>
                <marker id="dep-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
                </marker>
                <marker id="dep-arrow-blocked" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706"/>
                </marker>
                <marker id="dep-arrow-hi" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#DA2128"/>
                </marker>
            </defs>`;

        let paths = '';
        tarefasVisiveis.forEach(t => {
            if (!t.bloqueadaPor) return;
            const fromEl = document.getElementById(`task-${t.bloqueadaPor}`);
            const toEl = document.getElementById(`task-${t.id}`);
            if (!fromEl || !toEl) return;

            const fromBar = fromEl.querySelector('.task-bar, .milestone-diamond') || fromEl;
            const toBar = toEl.querySelector('.task-bar, .milestone-diamond') || toEl;

            const r1 = fromBar.getBoundingClientRect();
            const r2 = toBar.getBoundingClientRect();

            const x1 = r1.right - innerRect.left;
            const y1 = r1.top + r1.height / 2 - innerRect.top;
            const x2 = r2.left - innerRect.left - 3;
            const y2 = r2.top + r2.height / 2 - innerRect.top;

            const blocked = Store.isBloqueada(t);
            const dx = Math.max(22, Math.abs(x2 - x1) * 0.45);
            const dPath = (x2 >= x1 - 6)
                ? `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
                : `M ${x1} ${y1} L ${x1 + 14} ${y1} L ${x1 + 14} ${(y1 + y2) / 2} L ${x2 - 14} ${(y1 + y2) / 2} L ${x2 - 14} ${y2} L ${x2} ${y2}`;

            const cls = blocked ? 'dep-path dep-blocked' : 'dep-path';
            const marker = blocked ? 'url(#dep-arrow-blocked)' : 'url(#dep-arrow)';
            paths += `<path class="${cls}" data-from="${Store.escapeHtml(t.bloqueadaPor)}" data-to="${Store.escapeHtml(t.id)}" d="${dPath}" marker-end="${marker}" />`;
        });

        svg.innerHTML = defs + paths;
    }

    function onTaskHover(id, entering) {
        const paths = document.querySelectorAll(`#gantt-dep-svg .dep-path`);
        paths.forEach(p => {
            const match = p.dataset.from === id || p.dataset.to === id;
            if (entering && match) {
                p.classList.add('dep-highlight');
                p.setAttribute('marker-end', 'url(#dep-arrow-hi)');
            } else {
                p.classList.remove('dep-highlight');
                p.setAttribute('marker-end', p.classList.contains('dep-blocked') ? 'url(#dep-arrow-blocked)' : 'url(#dep-arrow)');
            }
        });
    }

    function onTaskClick(e, id) {
        if (e) e.stopPropagation();
        if (movedDuringPan) return;
        Modals.abrirModalAcao(id);
    }

    function irParaHoje(forceChangeYear = false) {
        const anoAtual = new Date().getFullYear();
        const sel = document.getElementById('filtro-ano-view');
        if (sel && parseInt(sel.value, 10) !== anoAtual) {
            if (forceChangeYear) {
                sel.value = anoAtual;
                App.trocarAno();
                setTimeout(() => irParaHoje(false), 120);
            }
            return;
        }
        const container = document.getElementById('gantt-container');
        const todayCell = container?.querySelector('td.is-today, th.is-today');
        if (container && todayCell) {
            const colProjW = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--col-proj-w'), 10) || 132;
            const colAreaW = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--col-area-w'), 10) || 164;
            const targetLeft = Math.max(0, todayCell.offsetLeft - colProjW - colAreaW - 140);
            container.scrollTo({ left: targetLeft, behavior: 'smooth' });
        }
    }

    function showTooltip(e, id) {
        const t = Store.state.tarefas.find(x => x.id === id);
        if (!t) return;
        const el = document.getElementById('custom-tooltip');
        if (!el) return;

        const esc = Store.escapeHtml;
        const fase = Store.getFaseMeta(t.faseApqp);
        const statusLabel = t.status === 'suporte' ? 'Suporte / Atenção' : t.status === 'milestone' ? 'Milestone / Marco' : 'Informativo';

        let extra = '';
        if (t.bloqueadaPor) {
            const pred = Store.state.tarefas.find(x => x.id === t.bloqueadaPor);
            if (pred) {
                const stPred = (pred.progresso || 0) >= 100 ? 'Concluída' : 'Pendente';
                extra += `<div class="tt-divider" style="color:#fde047;"><strong>Dependência:</strong> ${esc(pred.texto)} (${stPred})</div>`;
            }
        }

        if (t.subtarefas && t.subtarefas.length > 0) {
            const feitas = t.subtarefas.filter(s => s.feita).length;
            extra += `<div class="tt-divider"><strong>Checklist (${feitas}/${t.subtarefas.length}):</strong>`;
            t.subtarefas.slice(0, 4).forEach(s => {
                extra += `<div style="${s.feita ? 'color:#94a3b8; text-decoration:line-through;' : ''}">• ${esc(s.texto)}</div>`;
            });
            if (t.subtarefas.length > 4) extra += `<div style="color:#94a3b8;">+${t.subtarefas.length - 4} item(ns)</div>`;
            extra += `</div>`;
        }

        if (t.comentarios && t.comentarios.length > 0) {
            const ult = t.comentarios[t.comentarios.length - 1];
            const txt = ult.texto.length > 90 ? ult.texto.slice(0, 90) + '...' : ult.texto;
            extra += `<div class="tt-divider" style="font-style:italic; color:#cbd5e1;">"${esc(txt)}" — ${esc(ult.autor)}</div>`;
        }

        let fimRealLine = '';
        if (t.fimReal) {
            const atrasou = t.fimReal > t.fim;
            fimRealLine = `<div class="tt-row" style="${atrasou ? 'color:#fca5a5;' : ''}"><strong>Conclusão Real:</strong> ${Dates.formatBR(t.fimReal)}${atrasou ? ' (Atraso)' : ''}</div>`;
        }

        el.innerHTML = `
            <div class="tt-title">${esc(t.texto)}</div>
            <div class="tt-row"><strong>Projeto / Setor:</strong> ${esc(t.projeto)} • ${esc(t.area)}</div>
            ${fase ? `<div class="tt-row"><strong>Fase APQP:</strong> ${esc(fase.nome)}</div>` : ''}
            <div class="tt-row"><strong>Responsável:</strong> ${esc(t.responsavel || 'Não definido')}</div>
            <div class="tt-row"><strong>Prazo:</strong> ${Dates.formatBR(t.inicio)} a ${Dates.formatBR(t.fim)}</div>
            ${fimRealLine}
            <div class="tt-row"><strong>Status:</strong> ${statusLabel} • <strong>Progresso:</strong> ${t.progresso || 0}%${(t.nivelEscalonamento || 0) > 0 ? ` • <strong>L${t.nivelEscalonamento}</strong>` : ''}</div>
            ${extra}
        `;

        el.style.display = 'block';
        const rect = el.getBoundingClientRect();
        let left = e.clientX + 16;
        let top = e.clientY + 16;
        if (left + rect.width > window.innerWidth - 12) left = e.clientX - rect.width - 16;
        if (top + rect.height > window.innerHeight - 12) top = e.clientY - rect.height - 16;
        el.style.left = Math.max(8, left) + 'px';
        el.style.top = Math.max(8, top) + 'px';
    }

    function hideTooltip() {
        const el = document.getElementById('custom-tooltip');
        if (el) el.style.display = 'none';
    }

    window.Gantt = {
        render,
        toggleProjetoCollapse,
        expandirRecolherTodos,
        onCellClick,
        onTaskClick,
        onTaskHover,
        irParaHoje,
        showTooltip,
        hideTooltip
    };
})();
