(function () {
    let sortKey = 'inicio';
    let sortDir = 1;
    let boardMode = 'lista'; // 'lista' | 'kanban'

    function atualizarKPIs(filtradas) {
        const total = filtradas.length;
        const concluidas = filtradas.filter(t => (t.progresso || 0) >= 100).length;
        const pct = total > 0 ? Math.round(filtradas.reduce((acc, t) => acc + (t.progresso || 0), 0) / total) : 0;
        const atrasos = filtradas.filter(t => Store.isAtrasada(t)).length;
        const marcos = filtradas.filter(t => t.status === 'milestone').length;
        const tryouts = filtradas.filter(t => (t.faseApqp === 'tryout' || t.faseApqp === 'f4') && (t.progresso || 0) < 100).length;

        const elPct = document.getElementById('kpi-progresso-total');
        const elDesc = document.getElementById('kpi-concluidas-desc');
        const elAtrasos = document.getElementById('kpi-atrasos');
        const elMarcos = document.getElementById('kpi-milestones');
        const elTryout = document.getElementById('kpi-tryout');
        const donut = document.getElementById('donut-progresso');
        const ringAtrasos = document.getElementById('circle-atrasos');

        if (elPct) elPct.textContent = `${pct}%`;
        if (elDesc) elDesc.textContent = `${concluidas} de ${total} concluídas`;
        if (elAtrasos) elAtrasos.textContent = String(atrasos);
        if (elMarcos) elMarcos.textContent = String(marcos);
        if (elTryout) elTryout.textContent = String(tryouts);
        if (donut) donut.style.setProperty('--p', `${pct}%`);
        if (ringAtrasos) ringAtrasos.classList.toggle('has-alert', atrasos > 0);
    }

    function setBoardMode(mode) {
        boardMode = mode;
        App.renderizarVisaoAtual();
    }

    function ordenarLista(chave) {
        if (sortKey === chave) sortDir *= -1;
        else { sortKey = chave; sortDir = 1; }
        App.renderizarVisaoAtual();
    }

    function getStatusChip(t) {
        const c = Store.getTaskStatus(t);
        if (c.isDone) {
            if (c.isCompletedLate) return '<span class="status-pill late">Concluída c/ atraso</span>';
            return '<span class="status-pill ok">Concluída</span>';
        }
        if (c.isOverdue) return `<span class="status-pill late">Atrasada ${c.delayDays}d</span>`;
        if (c.isBlocked) return '<span class="status-pill blocked">Bloqueada</span>';
        if (t.status === 'milestone') return '<span class="status-pill milestone">Milestone</span>';
        if (t.status === 'suporte') return '<span class="status-pill warn">Atenção</span>';
        if (c.isFuture) return '<span class="status-pill future">Futura</span>';
        return '<span class="status-pill ok">Em andamento</span>';
    }

    function renderLista(tFiltradas, termoBusca) {
        const container = document.getElementById('lista-container');
        if (!container) return;

        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;
        const termo = Store.normalizarTexto(termoBusca || '');
        const lista = tFiltradas.filter(t => {
            if (!termo) return true;
            const fase = Store.getFaseMeta(t.faseApqp);
            return Store.normalizarTexto(`${t.texto} ${t.projeto} ${t.area} ${t.responsavel || ''} ${fase ? fase.nome : ''}`).includes(termo);
        });

        const headerBar = `
            <div class="board-mode-bar">
                <div class="board-mode-left">
                    <div class="view-switcher compact-switcher">
                        <button type="button" class="view-tab ${boardMode === 'lista' ? 'active' : ''}" onclick="Views.setBoardMode('lista')">Tabela / Cards</button>
                        <button type="button" class="view-tab ${boardMode === 'kanban' ? 'active' : ''}" onclick="Views.setBoardMode('kanban')">Quadro Kanban</button>
                    </div>
                    <span class="result-counter">${lista.length} ${lista.length === 1 ? 'atividade' : 'atividades'}</span>
                </div>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="btn btn-secondary btn-sm" onclick="ExcelIO.exportarCSV()">Exportar CSV</button>
                    <button type="button" class="btn btn-primary btn-sm" onclick="Modals.abrirModalAcao(null)">+ Nova Atividade</button>
                </div>
            </div>`;

        if (lista.length === 0) {
            container.innerHTML = headerBar + `<div class="empty-state"><strong>Nenhuma atividade encontrada</strong>Ajuste os filtros ou clique em <b>Nova Atividade</b>.</div>`;
            return;
        }

        if (boardMode === 'kanban') {
            const cols = [
                { id: 'critico', title: 'Em Atraso / Bloqueadas', color: '#dc2626', items: [] },
                { id: 'planejado', title: 'Planejadas / Futuras', color: '#64748b', items: [] },
                { id: 'execucao', title: 'Em Execução', color: 'var(--bg-info)', items: [] },
                { id: 'concluido', title: 'Concluídas', color: '#10b981', items: [] }
            ];

            lista.forEach(t => {
                const c = Store.getTaskStatus(t);
                if (c.isDone) cols[3].items.push({ t, c });
                else if (c.isOverdue || c.isBlocked) cols[0].items.push({ t, c });
                else if (c.isFuture || (t.progresso || 0) === 0) cols[1].items.push({ t, c });
                else cols[2].items.push({ t, c });
            });

            container.innerHTML = headerBar + `
                <div class="kanban-grid">
                    ${cols.map(col => `
                        <div class="kanban-col">
                            <div class="kanban-col-head" style="border-bottom-color:${col.color};">
                                <span>${col.title}</span>
                                <span class="mono" style="font-size:11px; color:var(--ink-muted);">${col.items.length}</span>
                            </div>
                            ${col.items.length === 0
                                ? '<div class="empty-state" style="padding:22px 10px; font-size:11.5px;">Sem itens neste estágio</div>'
                                : col.items.map(({ t, c }) => {
                                    const fase = Store.getFaseMeta(t.faseApqp);
                                    const idSafe = escA(t.id);
                                    const barCls = c.isDone ? 'done' : (c.isOverdue ? 'late' : '');
                                    return `
                                    <article class="kanban-card" onclick="Modals.abrirModalAcao('${idSafe}')" oncontextmenu="App.abrirContextMenu(event, '${idSafe}')">
                                        <div class="kanban-card-top">
                                            <span>${esc(t.projeto)} • ${esc(t.area)}</span>
                                            ${c.isEscalated ? `<span class="task-badge escalado">L${c.nivelEsc}</span>` : `<span class="mono">${t.progresso || 0}%</span>`}
                                        </div>
                                        <div class="kanban-card-title">
                                            ${fase ? `<span class="apqp-chip ${fase.id}" style="margin-right:4px;">${fase.codigo}</span>` : ''}${esc(t.texto)}
                                        </div>
                                        <div class="progress-track"><div class="progress-bar-inner ${barCls}" style="width:${t.progresso || 0}%;"></div></div>
                                        <div class="kanban-card-top">
                                            <span>${esc(t.responsavel || 'Sem responsável')}</span>
                                            <span class="mono" style="${c.isOverdue ? 'color:#dc2626; font-weight:700;' : ''}">${Dates.formatBR(t.fim, true)}</span>
                                        </div>
                                    </article>`;
                                }).join('')}
                        </div>`).join('')}
                </div>`;
            return;
        }

        lista.sort((a, b) => {
            let va = a[sortKey] ?? '';
            let vb = b[sortKey] ?? '';
            if (sortKey === 'progresso') return ((Number(va) || 0) - (Number(vb) || 0)) * sortDir;
            return String(va).localeCompare(String(vb), 'pt-BR') * sortDir;
        });

        const arrow = (k) => sortKey === k ? (sortDir === 1 ? ' ↑' : ' ↓') : '';

        let tableHtml = `
            <div class="list-table-wrap">
                <table class="list-table">
                    <thead>
                        <tr>
                            <th onclick="Views.ordenarLista('projeto')">Projeto / Setor${arrow('projeto')}</th>
                            <th onclick="Views.ordenarLista('faseApqp')">Fase APQP${arrow('faseApqp')}</th>
                            <th onclick="Views.ordenarLista('texto')">Atividade${arrow('texto')}</th>
                            <th onclick="Views.ordenarLista('responsavel')">Responsável${arrow('responsavel')}</th>
                            <th onclick="Views.ordenarLista('inicio')">Prazo${arrow('inicio')}</th>
                            <th onclick="Views.ordenarLista('progresso')">Progresso${arrow('progresso')}</th>
                            <th>Situação</th>
                            <th style="width:92px;">Ações</th>
                        </tr>
                    </thead>
                    <tbody>`;

        let cardsHtml = `<div class="mobile-cards-list">`;

        lista.forEach(t => {
            const fase = Store.getFaseMeta(t.faseApqp);
            const atrasada = Store.isAtrasada(t);
            const prog = t.progresso || 0;
            const barCls = prog >= 100 ? 'done' : (atrasada ? 'late' : '');
            const idSafe = escA(t.id);
            const escBadge = (t.nivelEscalonamento || 0) > 0 ? `<span class="task-badge escalado">L${t.nivelEscalonamento}</span>` : '';
            const subBadge = t.subtarefas?.length ? `<span class="task-badge sub-count">${t.subtarefas.filter(s => s.feita).length}/${t.subtarefas.length}</span>` : '';
            const fasePill = fase ? `<span class="apqp-chip ${fase.id}" title="${escA(fase.nome)}">${fase.codigo}</span>` : '<span style="color:var(--ink-muted);">—</span>';
            const statusChip = getStatusChip(t);

            tableHtml += `
                <tr onclick="Modals.abrirModalAcao('${idSafe}')" oncontextmenu="App.abrirContextMenu(event, '${idSafe}')">
                    <td>
                        <span class="cell-project">${esc(t.projeto)}</span>
                        <span class="cell-sector">${esc(t.area)}</span>
                    </td>
                    <td>${fasePill}</td>
                    <td>
                        <div class="cell-title-main">
                            <span>${esc(t.texto)}</span>
                            ${escBadge}${subBadge}
                        </div>
                    </td>
                    <td>${esc(t.responsavel || '—')}</td>
                    <td class="mono" style="white-space:nowrap; font-size:11.5px;">
                        ${Dates.formatBR(t.inicio, true)} → ${Dates.formatBR(t.fim, true)}
                        ${t.fimReal ? `<div style="font-size:10px; color:${t.fimReal > t.fim ? '#dc2626' : '#0f766e'};">Real: ${Dates.formatBR(t.fimReal, true)}</div>` : ''}
                    </td>
                    <td>
                        <div class="progress-inline">
                            <div class="progress-track"><div class="progress-bar-inner ${barCls}" style="width:${prog}%;"></div></div>
                            <span class="mono" style="font-size:11px; font-weight:700; width:34px; text-align:right;">${prog}%</span>
                        </div>
                    </td>
                    <td>${statusChip}</td>
                    <td onclick="event.stopPropagation()">
                        <div style="display:flex; gap:4px;">
                            ${prog < 100 ? `<button type="button" class="btn-mini" title="Concluir 100%" onclick="Views.concluirRapido('${idSafe}')">✓</button>` : ''}
                            <button type="button" class="btn-mini edit" onclick="Modals.abrirModalAcao('${idSafe}')">Editar</button>
                        </div>
                    </td>
                </tr>`;

            cardsHtml += `
                <article class="task-mobile-card status-${t.status} ${atrasada ? 'is-late' : ''}" onclick="Modals.abrirModalAcao('${idSafe}')">
                    <div class="tmc-top">
                        <div>
                            <div class="tmc-proj">${esc(t.projeto)} • ${esc(t.area)}</div>
                            <div class="tmc-title">${esc(t.texto)}</div>
                        </div>
                        ${statusChip}
                    </div>
                    <div class="tmc-meta">
                        ${fase ? `<span class="apqp-chip ${fase.id}">${fase.nome}</span>` : ''}
                        ${escBadge}
                        ${subBadge}
                        <span><strong>Resp.:</strong> ${esc(t.responsavel || 'Não definido')}</span>
                        <span class="mono">${Dates.formatBR(t.inicio, true)} → ${Dates.formatBR(t.fim, true)}</span>
                    </div>
                    <div class="progress-inline">
                        <div class="progress-track"><div class="progress-bar-inner ${barCls}" style="width:${prog}%;"></div></div>
                        <span class="mono" style="font-size:11px; font-weight:700;">${prog}%</span>
                    </div>
                </article>`;
        });

        tableHtml += `</tbody></table></div>`;
        cardsHtml += `</div>`;
        container.innerHTML = headerBar + tableHtml + cardsHtml;
    }

    function concluirRapido(id) {
        const t = Store.state.tarefas.find(x => x.id === id);
        if (!t) return;
        t.progresso = 100;
        if (!t.fimReal) t.fimReal = Dates.todayISO();
        if (t.subtarefas && t.subtarefas.length > 0) {
            t.subtarefas.forEach(s => { s.feita = true; });
        }
        Store.salvar();
        App.showToast('Atividade marcada como concluída.', 'success');
        App.renderizarTudo();
    }

    function renderProjetos(ano, projsVisiveis, tFiltradas) {
        const container = document.getElementById('projetos-container');
        if (!container) return;

        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;

        if (projsVisiveis.length === 0) {
            const activePeople = Store.state.pessoas.filter(p => p.ativo).length;
            container.innerHTML = `
                <div class="empty-state" style="background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-lg);">
                    <strong>Nenhum projeto cadastrado em ${ano}</strong>
                    <p style="margin:6px 0 14px;">Todos os <b>${activePeople}</b> colaboradores ativos da estrutura organizacional estão prontos para atribuição.</p>
                    <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary" onclick="Modals.abrirModalConfig()">Cadastrar Projeto em Setup</button>
                        <button type="button" class="btn btn-excel" onclick="ExcelIO.abrirModalImportacao()">Importar Excel (.xlsx)</button>
                        <button type="button" class="btn btn-secondary" onclick="App.trocarVisao('organograma')">Abrir Organograma</button>
                    </div>
                </div>`;
            return;
        }

        let html = `<div class="projetos-grid">`;

        projsVisiveis.forEach(proj => {
            const meta = Store.state.settings.projetosMeta?.[proj] || {};
            const anos = Store.state.settings.projetosAnos[proj] || [ano];
            const periodoLabel = anos.length > 1 ? `${Math.min(...anos)}–${Math.max(...anos)}` : String(anos[0]);
            const tarefasProj = Store.state.tarefas.filter(t => t.projeto === proj);
            const total = tarefasProj.length;
            const prog = total > 0 ? Math.round(tarefasProj.reduce((acc, t) => acc + (t.progresso || 0), 0) / total) : 0;

            let done = 0, late = 0, active = 0;
            tarefasProj.forEach(t => {
                const c = Store.getTaskStatus(t);
                if (c.isDone) done++;
                else if (c.isOverdue) late++;
                else active++;
            });
            const wDone = total ? (done / total) * 100 : 0;
            const wAct = total ? (active / total) * 100 : 0;
            const wLate = total ? (late / total) * 100 : 0;

            const marcos = tarefasProj.filter(t => t.status === 'milestone').length;
            const tryouts = tarefasProj.filter(t => t.faseApqp === 'tryout' || t.faseApqp === 'f4').length;

            const fasesCount = {};
            tarefasProj.forEach(t => {
                if (t.faseApqp) fasesCount[t.faseApqp] = (fasesCount[t.faseApqp] || 0) + 1;
            });
            const fasesBadges = Object.entries(fasesCount).map(([fId, qt]) => {
                const fm = Store.getFaseMeta(fId);
                return fm ? `<span class="apqp-chip ${fm.id}">${fm.codigo}: ${qt}</span>` : '';
            }).join('');

            const projArg = escA(proj);
            html += `
                <article class="project-card">
                    <div class="pc-header">
                        <div>
                            <h3 class="pc-title">${esc(proj)}</h3>
                            <p class="pc-desc">${esc(meta.descricao || 'Projeto de Engenharia de Produto')}</p>
                        </div>
                        <span class="pc-years">${periodoLabel}</span>
                    </div>

                    <div>
                        <div class="health-stack-bar" title="Concluídas: ${done} • Em curso: ${active} • Atrasadas: ${late}">
                            <div class="hs-done" style="width:${wDone.toFixed(1)}%"></div>
                            <div class="hs-active" style="width:${wAct.toFixed(1)}%"></div>
                            <div class="hs-late" style="width:${wLate.toFixed(1)}%"></div>
                        </div>
                        <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--ink-muted); margin-top:4px;">
                            <span>Concluídas: <b>${done}</b> • Em curso: <b>${active}</b></span>
                            <span class="mono" style="font-weight:800; color:var(--ink-primary);">${prog}%</span>
                        </div>
                    </div>

                    <div class="pc-metrics">
                        <div class="pc-metric"><span class="pc-metric-val">${total}</span><span class="pc-metric-lbl">Atividades</span></div>
                        <div class="pc-metric"><span class="pc-metric-val ${late > 0 ? 'danger' : ''}">${late}</span><span class="pc-metric-lbl">Atrasos</span></div>
                        <div class="pc-metric"><span class="pc-metric-val ${marcos > 0 ? 'warn' : ''}">${marcos}</span><span class="pc-metric-lbl">Marcos</span></div>
                        <div class="pc-metric"><span class="pc-metric-val">${tryouts}</span><span class="pc-metric-lbl">Tryout/PPAP</span></div>
                    </div>

                    <div class="pc-phases">
                        ${fasesBadges || '<span style="font-size:11px; color:var(--ink-muted);">Sem fases APQP associadas ainda</span>'}
                    </div>

                    <div class="pc-actions">
                        <button type="button" class="btn btn-secondary" style="flex:1;" onclick="Views.abrirProjetoNoGantt('${projArg}')">Ver no Gantt</button>
                        <button type="button" class="btn btn-primary" onclick="Modals.abrirModalAcao(null, { projeto: '${projArg}' })">+ Atividade</button>
                    </div>
                </article>`;
        });
        html += `</div>`;

        // Radar de Atenção Imediata + Carga por Responsável
        const tasksBase = Array.isArray(tFiltradas) ? tFiltradas : Store.state.tarefas;
        const hojeISO = Dates.todayISO();

        const radar = tasksBase
            .map(t => ({ t, c: Store.getTaskStatus(t) }))
            .filter(({ t, c }) => {
                if (c.isDone) return false;
                const diasRest = Dates.diffDays(t.fim, hojeISO);
                return c.isOverdue || c.isBlocked || c.isEscalated || diasRest <= 5 || t.status === 'suporte';
            })
            .sort((a, b) => {
                const score = (x) => (x.c.isOverdue ? 1000 + x.c.delayDays : 0) + (x.c.isEscalated ? 400 : 0) + (x.c.isBlocked ? 200 : 0);
                return score(b) - score(a);
            })
            .slice(0, 10);

        const cargaMap = {};
        tasksBase.forEach(t => {
            const c = Store.getTaskStatus(t);
            const nomes = (t.responsavel || '').split(',').map(s => s.trim()).filter(Boolean);
            const alvos = nomes.length ? nomes : ['Não atribuído'];
            alvos.forEach(n => {
                if (!cargaMap[n]) cargaMap[n] = { total: 0, open: 0, overdue: 0 };
                cargaMap[n].total += 1;
                if (!c.isDone) cargaMap[n].open += 1;
                if (c.isOverdue) cargaMap[n].overdue += 1;
            });
        });
        const topCarga = Object.entries(cargaMap).sort((a, b) => b[1].total - a[1].total).slice(0, 8);
        const maxCarga = topCarga.length ? topCarga[0][1].total : 1;

        html += `
            <div class="portfolio-insights-grid">
                <section class="insight-panel">
                    <div class="insight-panel-head">
                        <div>
                            <h3>Radar de Atenção Imediata</h3>
                            <span class="panel-sub">Atividades atrasadas, escalonadas, bloqueadas ou vencendo em até 5 dias</span>
                        </div>
                        <span class="status-pill ${radar.length > 0 ? 'late' : 'ok'}">${radar.length} item(ns)</span>
                    </div>
                    <div class="radar-list">
                        ${radar.length === 0
                            ? '<div class="empty-state" style="padding:20px;">Nenhum risco crítico nos filtros atuais.</div>'
                            : radar.map(({ t, c }) => {
                                let pillCls = 'future', pillTxt = `Vence ${Dates.formatBR(t.fim, true)}`;
                                if (c.isOverdue) { pillCls = 'late'; pillTxt = `${c.delayDays}d atraso`; }
                                else if (c.isEscalated) { pillCls = 'late'; pillTxt = `Escalonado L${c.nivelEsc}`; }
                                else if (c.isBlocked) { pillCls = 'blocked'; pillTxt = 'Bloqueada'; }
                                return `
                                <div class="radar-item" onclick="Modals.abrirModalAcao('${escA(t.id)}')">
                                    <div style="min-width:0;">
                                        <div class="radar-title">${esc(t.texto)}</div>
                                        <div class="radar-meta">${esc(t.projeto)} • ${esc(t.area)} • ${esc(t.responsavel || 'Sem responsável')}</div>
                                    </div>
                                    <span class="status-pill ${pillCls}">${pillTxt}</span>
                                </div>`;
                            }).join('')}
                    </div>
                </section>

                <section class="insight-panel">
                    <div class="insight-panel-head">
                        <div>
                            <h3>Carga por Responsável</h3>
                            <span class="panel-sub">Clique em um nome para localizar no Organograma</span>
                        </div>
                        <button type="button" class="btn btn-secondary btn-sm" onclick="App.trocarVisao('organograma')">Organograma</button>
                    </div>
                    <div class="workload-list">
                        ${topCarga.length === 0
                            ? '<div class="empty-state" style="padding:20px;">Sem responsáveis atribuídos.</div>'
                            : topCarga.map(([nome, st]) => {
                                const w = Math.max(8, (st.total / maxCarga) * 100);
                                return `
                                <div class="workload-row" onclick="Org.inspectOrFilterPerson('${escA(nome)}')">
                                    <div class="workload-top">
                                        <span>${esc(nome)}</span>
                                        <span class="mono" style="font-size:11px; color:var(--ink-muted);">${st.open} abertas / ${st.total} total</span>
                                    </div>
                                    <div class="progress-track">
                                        <div class="progress-bar-inner ${st.overdue > 0 ? 'late' : ''}" style="width:${w.toFixed(1)}%;"></div>
                                    </div>
                                </div>`;
                            }).join('')}
                    </div>
                </section>
            </div>`;

        container.innerHTML = html;
    }

    function abrirProjetoNoGantt(proj) {
        const sel = document.getElementById('filtro-proj-view');
        if (sel) {
            sel.value = proj;
            App.onFiltroProjetoChange();
        }
        App.trocarVisao('gantt');
    }

    window.Views = {
        atualizarKPIs,
        setBoardMode,
        ordenarLista,
        renderLista,
        concluirRapido,
        renderProjetos,
        abrirProjetoNoGantt
    };
})();
