(function () {
    let sortKey = 'inicio';
    let sortDir = 1;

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

    function ordenarLista(chave) {
        if (sortKey === chave) sortDir *= -1;
        else { sortKey = chave; sortDir = 1; }
        App.renderizarVisaoAtual();
    }

    function getStatusChip(t) {
        if ((t.progresso || 0) >= 100) {
            if (t.fimReal && t.fimReal > t.fim) return '<span class="status-pill late">Concluída c/ atraso</span>';
            return '<span class="status-pill ok">Concluída</span>';
        }
        if (Store.isAtrasada(t)) return '<span class="status-pill late">Atrasada</span>';
        if (Store.isBloqueada(t)) return '<span class="status-pill blocked">Bloqueada</span>';
        if (t.status === 'milestone') return '<span class="status-pill milestone">Milestone</span>';
        if (t.status === 'suporte') return '<span class="status-pill warn">Atenção</span>';
        if (Store.isFutura(t)) return '<span class="status-pill future">Futura</span>';
        return '<span class="status-pill ok">Em andamento</span>';
    }

    function renderLista(tFiltradas, termoBusca) {
        const container = document.getElementById('lista-container');
        if (!container) return;

        const esc = Store.escapeHtml;
        const termo = Store.normalizarTexto(termoBusca || '');
        const lista = tFiltradas.filter(t => {
            if (!termo) return true;
            const fase = Store.getFaseMeta(t.faseApqp);
            return Store.normalizarTexto(`${t.texto} ${t.projeto} ${t.area} ${t.responsavel || ''} ${fase ? fase.nome : ''}`).includes(termo);
        });

        if (lista.length === 0) {
            container.innerHTML = `<div class="empty-state"><strong>Nenhuma atividade encontrada</strong>Ajuste os filtros ou clique em <b>Nova Atividade</b>.</div>`;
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
            const idSafe = esc(t.id);
            const escBadge = (t.nivelEscalonamento || 0) > 0 ? `<span class="task-badge escalado">L${t.nivelEscalonamento}</span>` : '';
            const subBadge = t.subtarefas?.length ? `<span class="task-badge sub-count">${t.subtarefas.filter(s => s.feita).length}/${t.subtarefas.length}</span>` : '';
            const fasePill = fase ? `<span class="apqp-chip ${fase.id}" title="${esc(fase.nome)}">${fase.codigo}</span>` : '<span style="color:var(--ink-muted);">—</span>';
            const statusChip = getStatusChip(t);

            tableHtml += `
                <tr onclick="Modals.abrirModalAcao('${idSafe}')">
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
        container.innerHTML = tableHtml + cardsHtml;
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

    function renderProjetos(ano, projsVisiveis) {
        const container = document.getElementById('projetos-container');
        if (!container) return;

        if (projsVisiveis.length === 0) {
            container.innerHTML = `<div class="empty-state"><strong>Nenhum projeto cadastrado em ${ano}</strong>Clique em <b>Setup</b> para criar projetos ou importe via Excel.</div>`;
            return;
        }

        const esc = Store.escapeHtml;
        let html = `<div class="projetos-grid">`;

        projsVisiveis.forEach(proj => {
            const meta = Store.state.settings.projetosMeta?.[proj] || {};
            const anos = Store.state.settings.projetosAnos[proj] || [ano];
            const periodoLabel = anos.length > 1 ? `${Math.min(...anos)}–${Math.max(...anos)}` : String(anos[0]);
            const tarefasProj = Store.state.tarefas.filter(t => t.projeto === proj);
            const total = tarefasProj.length;
            const prog = total > 0 ? Math.round(tarefasProj.reduce((acc, t) => acc + (t.progresso || 0), 0) / total) : 0;
            const atrasos = tarefasProj.filter(t => Store.isAtrasada(t)).length;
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

            const projArg = esc(proj).replace(/'/g, '&#39;');
            html += `
                <article class="project-card">
                    <div class="pc-header">
                        <div>
                            <h3 class="pc-title">${esc(proj)}</h3>
                            <p class="pc-desc">${esc(meta.descricao || 'Projeto de Engenharia de Produto')}</p>
                        </div>
                        <span class="pc-years">${periodoLabel}</span>
                    </div>

                    <div class="progress-inline">
                        <div class="progress-track"><div class="progress-bar-inner ${prog >= 100 ? 'done' : atrasos > 0 ? 'late' : ''}" style="width:${prog}%;"></div></div>
                        <span class="mono" style="font-size:12px; font-weight:800;">${prog}%</span>
                    </div>

                    <div class="pc-metrics">
                        <div class="pc-metric"><span class="pc-metric-val">${total}</span><span class="pc-metric-lbl">Atividades</span></div>
                        <div class="pc-metric"><span class="pc-metric-val ${atrasos > 0 ? 'danger' : ''}">${atrasos}</span><span class="pc-metric-lbl">Atrasos</span></div>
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
        ordenarLista,
        renderLista,
        concluirRapido,
        renderProjetos,
        abrirProjetoNoGantt
    };
})();
