(function () {
    const iconSun = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
    const iconMoon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

    const ALL_VIEWS = ['gantt', 'lista', 'projetos', 'organograma', 'pessoas'];

    let visaoAtual = 'gantt';
    let statusAtivos = { informativo: true, suporte: true, milestone: true, operacional: true };
    let filtroAtrasadas = false;
    let filtroEscalonadas = false;
    let filtroMarcos = false;
    let currentContextId = null;
    let buscaTimer = null;
    let tarefasFiltradasCache = [];

    let cmdPaletteIndex = 0;
    let currentCmdResults = [];

    function showToast(message, type = 'error') {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            if (container.contains(toast)) container.removeChild(toast);
        }, 3800);
    }

    function getAutorAtual() {
        const inp = document.getElementById('autor-atual');
        return inp && inp.value.trim() ? inp.value.trim() : 'Lucas Rodrigues';
    }

    function aplicarCoresCustomizadas(c) {
        if (!c) return;
        const root = document.documentElement;
        if (c.info) root.style.setProperty('--bg-info', c.info);
        if (c.suporte) root.style.setProperty('--bg-suporte', c.suporte);
        if (c.milestone) root.style.setProperty('--bg-milestone', c.milestone);
        if (c.bloqueada) root.style.setProperty('--bg-bloqueada', c.bloqueada);
        if (c.futura) root.style.setProperty('--bg-futura', c.futura);
    }

    function initTheme() {
        const prefs = Store.getPrefs();
        const isDark = prefs.theme === 'dark';
        document.body.classList.toggle('dark-theme', isDark);
        const ic = document.getElementById('tema-icone');
        if (ic) ic.innerHTML = isDark ? iconMoon : iconSun;
    }

    function toggleTheme() {
        const isDark = !document.body.classList.contains('dark-theme');
        document.body.classList.toggle('dark-theme', isDark);
        Store.savePrefs({ theme: isDark ? 'dark' : 'light' });
        const ic = document.getElementById('tema-icone');
        if (ic) ic.innerHTML = isDark ? iconMoon : iconSun;
    }

    function initDensidade() {
        const prefs = Store.getPrefs();
        const val = prefs.densidade || 'confortavel';
        const sel = document.getElementById('filtro-densidade');
        if (sel) sel.value = val;
        document.documentElement.style.setProperty('--row-height', val === 'compacto' ? '30px' : '44px');
    }

    function alterarDensidade() {
        const val = document.getElementById('filtro-densidade')?.value || 'confortavel';
        document.documentElement.style.setProperty('--row-height', val === 'compacto' ? '30px' : '44px');
        Store.savePrefs({ densidade: val });
        renderizarVisaoAtual();
    }

    function initAnoSelector(forceRebuild = false) {
        const sel = document.getElementById('filtro-ano-view');
        if (!sel) return;
        const atualSel = parseInt(sel.value, 10);
        if (!forceRebuild && sel.options.length > 0) return;

        const anos = Store.getAnosDisponiveis();
        sel.innerHTML = anos.map(a => `<option value="${a}">${a}</option>`).join('');

        const prefs = Store.getPrefs();
        const anoAtual = new Date().getFullYear();
        const alvo = (atualSel && anos.includes(atualSel))
            ? atualSel
            : (prefs.ano && anos.includes(Number(prefs.ano)) ? Number(prefs.ano) : anoAtual);
        sel.value = String(alvo);
    }

    function trocarAno() {
        const ano = parseInt(document.getElementById('filtro-ano-view').value, 10);
        Store.savePrefs({ ano });
        renderizarTudo();
    }

    function updatePeopleBadge() {
        const el = document.getElementById('nav-badge-pessoas');
        if (el) {
            const ativos = Store.state.pessoas.filter(p => p.ativo).length;
            el.textContent = String(ativos);
        }
    }

    function popularFiltros() {
        const ano = parseInt(document.getElementById('filtro-ano-view').value, 10) || new Date().getFullYear();
        const projsDoAno = Store.getProjetosDoAno(ano);
        const prefs = Store.getPrefs();
        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;

        const selProj = document.getElementById('filtro-proj-view');
        const prevProj = selProj.value || prefs.filtroProj || 'ALL';
        selProj.innerHTML = '<option value="ALL">Todos Projetos</option>' +
            projsDoAno.map(p => `<option value="${escA(p)}">${esc(p)}</option>`).join('');
        selProj.value = (prevProj !== 'ALL' && projsDoAno.includes(prevProj)) ? prevProj : 'ALL';
        selProj.classList.toggle('filtro-ativo', selProj.value !== 'ALL');

        atualizarFiltroAreas(projsDoAno);

        const selFase = document.getElementById('filtro-fase-view');
        const prevFase = selFase.value || prefs.filtroFase || 'ALL';
        Modals.popularSelectFases(selFase, 'Fases APQP');
        selFase.value = [...selFase.options].some(o => o.value === prevFase) ? prevFase : 'ALL';
        selFase.classList.toggle('filtro-ativo', selFase.value !== 'ALL');

        const selResp = document.getElementById('filtro-resp-view');
        const prevResp = selResp.value || prefs.filtroResp || 'ALL';
        const resps = new Set();
        Store.state.pessoas.filter(p => p.ativo !== false).forEach(p => resps.add(p.nome));
        Store.state.tarefas.forEach(t => {
            if (t.responsavel) {
                t.responsavel.split(',').forEach(r => { if (r.trim()) resps.add(r.trim()); });
            }
        });
        selResp.innerHTML = '<option value="ALL">Responsáveis</option>' +
            Array.from(resps).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(r => `<option value="${escA(r)}">${esc(r)}</option>`).join('');
        selResp.value = (prevResp !== 'ALL' && resps.has(prevResp)) ? prevResp : 'ALL';
        selResp.classList.toggle('filtro-ativo', selResp.value !== 'ALL');

        updatePeopleBadge();
    }

    function atualizarFiltroAreas(projsDoAno) {
        const selProj = document.getElementById('filtro-proj-view');
        const selArea = document.getElementById('filtro-area-view');
        const prefs = Store.getPrefs();
        const prevArea = selArea.value || prefs.filtroArea || 'ALL';
        const pF = selProj.value;
        const setAreas = new Set();

        if (pF === 'ALL') {
            projsDoAno.forEach(p => (Store.state.settings.areas[p] || []).forEach(a => setAreas.add(a)));
        } else {
            (Store.state.settings.areas[pF] || []).forEach(a => setAreas.add(a));
        }

        const esc = Store.escapeHtml;
        const escA = Store.escapeAttr;
        selArea.innerHTML = '<option value="ALL">Todos Setores</option>' +
            Array.from(setAreas).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(a => `<option value="${escA(a)}">${esc(a)}</option>`).join('');
        selArea.value = (prevArea !== 'ALL' && setAreas.has(prevArea)) ? prevArea : 'ALL';
        selArea.classList.toggle('filtro-ativo', selArea.value !== 'ALL');
    }

    function onFiltroProjetoChange() {
        const ano = parseInt(document.getElementById('filtro-ano-view').value, 10) || new Date().getFullYear();
        atualizarFiltroAreas(Store.getProjetosDoAno(ano));
        salvarFiltrosEAtualizar();
    }

    function salvarFiltrosEAtualizar() {
        const pF = document.getElementById('filtro-proj-view').value;
        const aF = document.getElementById('filtro-area-view').value;
        const fF = document.getElementById('filtro-fase-view').value;
        const rF = document.getElementById('filtro-resp-view').value;

        document.getElementById('filtro-proj-view').classList.toggle('filtro-ativo', pF !== 'ALL');
        document.getElementById('filtro-area-view').classList.toggle('filtro-ativo', aF !== 'ALL');
        document.getElementById('filtro-fase-view').classList.toggle('filtro-ativo', fF !== 'ALL');
        document.getElementById('filtro-resp-view').classList.toggle('filtro-ativo', rF !== 'ALL');

        Store.savePrefs({ filtroProj: pF, filtroArea: aF, filtroFase: fF, filtroResp: rF });
        renderizarVisaoAtual();
    }

    function salvarPreferenciasEAtualizar() {
        const escala = document.getElementById('filtro-escala').value;
        Store.savePrefs({ escala });
        renderizarVisaoAtual();
    }

    function toggleFiltroStatus(status) {
        statusAtivos[status] = !statusAtivos[status];
        if (status === 'informativo') statusAtivos.operacional = statusAtivos.informativo;
        document.getElementById('leg-' + status)?.classList.toggle('disabled', !statusAtivos[status]);
        renderizarVisaoAtual();
    }

    function toggleFiltroRapido(tipo) {
        if (tipo === 'atrasadas') {
            filtroAtrasadas = !filtroAtrasadas;
            document.getElementById('btn-quick-atrasadas')?.classList.toggle('active', filtroAtrasadas);
        } else if (tipo === 'escalonadas') {
            filtroEscalonadas = !filtroEscalonadas;
            document.getElementById('btn-quick-escalonadas')?.classList.toggle('active', filtroEscalonadas);
        } else if (tipo === 'marcos') {
            filtroMarcos = !filtroMarcos;
            document.getElementById('btn-quick-marcos')?.classList.toggle('active', filtroMarcos);
        }
        if (visaoAtual === 'organograma' || visaoAtual === 'pessoas') {
            trocarVisao('gantt');
            return;
        }
        renderizarVisaoAtual();
    }

    function filtrarTryoutRapido() {
        const selFase = document.getElementById('filtro-fase-view');
        if (!selFase) return;
        selFase.value = selFase.value === 'tryout' ? 'ALL' : 'tryout';
        if (visaoAtual === 'organograma' || visaoAtual === 'pessoas') {
            trocarVisao('gantt');
        }
        salvarFiltrosEAtualizar();
    }

    function limparFiltros() {
        document.getElementById('filtro-busca').value = '';
        document.getElementById('filtro-proj-view').value = 'ALL';
        document.getElementById('filtro-area-view').value = 'ALL';
        document.getElementById('filtro-fase-view').value = 'ALL';
        document.getElementById('filtro-resp-view').value = 'ALL';

        filtroAtrasadas = false;
        filtroEscalonadas = false;
        filtroMarcos = false;
        statusAtivos = { informativo: true, suporte: true, milestone: true, operacional: true };

        ['atrasadas', 'escalonadas', 'marcos'].forEach(k => document.getElementById(`btn-quick-${k}`)?.classList.remove('active'));
        ['informativo', 'suporte', 'milestone'].forEach(k => document.getElementById(`leg-${k}`)?.classList.remove('disabled'));

        Store.savePrefs({ filtroProj: 'ALL', filtroArea: 'ALL', filtroFase: 'ALL', filtroResp: 'ALL' });
        renderizarTudo();
    }

    function atualizarIndicadorFiltrosAtivos() {
        let count = 0;
        if (document.getElementById('filtro-busca')?.value.trim()) count++;
        if (document.getElementById('filtro-proj-view')?.value !== 'ALL') count++;
        if (document.getElementById('filtro-area-view')?.value !== 'ALL') count++;
        if (document.getElementById('filtro-fase-view')?.value !== 'ALL') count++;
        if (document.getElementById('filtro-resp-view')?.value !== 'ALL') count++;
        if (filtroAtrasadas) count++;
        if (filtroEscalonadas) count++;
        if (filtroMarcos) count++;
        if (!statusAtivos.informativo || !statusAtivos.suporte || !statusAtivos.milestone) count++;

        const btnClear = document.getElementById('btn-limpar-filtros');
        if (btnClear) btnClear.hidden = count === 0;

        const badge = document.getElementById('badge-filtros-ativos');
        if (badge) {
            badge.hidden = count === 0;
            badge.textContent = String(count);
        }
    }

    function getTarefasFiltradasAtual() {
        return tarefasFiltradasCache;
    }

    function renderizarTudo() {
        popularFiltros();
        renderizarVisaoAtual();
    }

    function renderizarVisaoAtual() {
        const ano = parseInt(document.getElementById('filtro-ano-view').value, 10) || new Date().getFullYear();
        const startStr = `${ano}-01-01`;
        const endStr = `${ano}-12-31`;

        const pF = document.getElementById('filtro-proj-view').value;
        const aF = document.getElementById('filtro-area-view').value;
        const fF = document.getElementById('filtro-fase-view').value;
        const rF = document.getElementById('filtro-resp-view').value;
        const escala = document.getElementById('filtro-escala').value;
        const termoBusca = document.getElementById('filtro-busca').value.trim();

        const projsDoAno = Store.getProjetosDoAno(ano);
        const projsVisiveis = pF === 'ALL' ? projsDoAno : projsDoAno.filter(p => p === pF);

        const filtradas = Store.state.tarefas.filter(t => {
            const endMax = (t.fimReal && t.fimReal > t.fim) ? t.fimReal : t.fim;
            const noAno = !(endMax < startStr || t.inicio > endStr);
            if (!noAno) return false;
            if (pF !== 'ALL' && t.projeto !== pF) return false;
            if (aF !== 'ALL' && t.area !== aF) return false;
            if (fF !== 'ALL' && t.faseApqp !== fF) return false;
            if (rF !== 'ALL') {
                const nomes = (t.responsavel || '').split(',').map(s => s.trim());
                if (!nomes.includes(rF)) return false;
            }
            if (statusAtivos[t.status] === false) return false;
            if (filtroAtrasadas && !Store.isAtrasada(t)) return false;
            if (filtroEscalonadas && (t.nivelEscalonamento || 0) <= 0) return false;
            if (filtroMarcos && t.status !== 'milestone') return false;
            return true;
        });

        tarefasFiltradasCache = filtradas;
        Views.atualizarKPIs(filtradas);
        atualizarIndicadorFiltrosAtivos();
        updatePeopleBadge();

        const elHeader = document.getElementById('data-header');
        if (elHeader) elHeader.textContent = `Ano Base: ${ano}`;

        const elCount = document.getElementById('contador-resultados');
        if (elCount) {
            elCount.textContent = `${filtradas.length} ${filtradas.length === 1 ? 'atividade' : 'atividades'} • ${projsVisiveis.length} ${projsVisiveis.length === 1 ? 'projeto' : 'projetos'}`;
        }

        if (visaoAtual === 'gantt') {
            Gantt.render(ano, filtradas, projsVisiveis, aF, escala, termoBusca);
        } else if (visaoAtual === 'lista') {
            Views.renderLista(filtradas, termoBusca);
        } else if (visaoAtual === 'projetos') {
            Views.renderProjetos(ano, projsVisiveis, filtradas);
        } else if (visaoAtual === 'organograma') {
            Org.renderOrgChart();
        } else if (visaoAtual === 'pessoas') {
            Org.renderPeopleDirectory();
        }
    }

    function trocarVisao(novaVisao) {
        if (!ALL_VIEWS.includes(novaVisao)) novaVisao = 'gantt';
        visaoAtual = novaVisao;
        Store.savePrefs({ visao: novaVisao });

        document.querySelectorAll('.view-switcher[role="tablist"] .view-tab').forEach(btn => {
            const ativo = btn.dataset.view === novaVisao;
            btn.classList.toggle('active', ativo);
            btn.setAttribute('aria-selected', String(ativo));
        });

        ALL_VIEWS.forEach(v => {
            const sec = document.getElementById(`view-${v}`);
            if (sec) sec.hidden = v !== novaVisao;
        });

        const usaFiltrosCronograma = ['gantt', 'lista', 'projetos'].includes(novaVisao);
        const drawer = document.getElementById('filters-drawer');
        if (drawer) drawer.style.display = usaFiltrosCronograma ? '' : 'none';

        const quickWrap = document.getElementById('quick-pills-wrap');
        if (quickWrap) quickWrap.style.display = usaFiltrosCronograma ? '' : 'none';

        const btnMobFiltros = document.getElementById('btn-mobile-filtros');
        if (btnMobFiltros) btnMobFiltros.style.display = usaFiltrosCronograma ? '' : 'none';

        const btnHoje = document.getElementById('btn-hoje');
        if (btnHoje) btnHoje.style.display = novaVisao === 'gantt' ? 'inline-flex' : 'none';

        document.querySelectorAll('.gantt-only-ctrl').forEach(el => {
            el.style.display = novaVisao === 'gantt' ? '' : 'none';
        });

        if (novaVisao === 'organograma') {
            Org.resetFitOnNextRender();
        }

        renderizarVisaoAtual();
    }

    function toggleFiltrosMobile() {
        document.getElementById('filters-drawer')?.classList.toggle('mobile-open');
    }

    function toggleDropdown(id) {
        const menu = document.getElementById(id);
        const btn = document.getElementById('btn-menu-excel');
        if (!menu) return;
        const willOpen = !menu.classList.contains('open');
        fecharDropdowns();
        if (willOpen) {
            menu.classList.add('open');
            btn?.setAttribute('aria-expanded', 'true');
        }
    }

    function fecharDropdowns() {
        document.querySelectorAll('.dropdown-menu.open').forEach(m => m.classList.remove('open'));
        document.getElementById('btn-menu-excel')?.setAttribute('aria-expanded', 'false');
    }

    function debounceBusca() {
        clearTimeout(buscaTimer);
        buscaTimer = setTimeout(() => renderizarVisaoAtual(), 200);
    }

    function abrirContextMenu(e, id) {
        e.preventDefault();
        e.stopPropagation();
        currentContextId = id;
        const menu = document.getElementById('context-menu');
        menu.style.display = 'flex';
        let x = e.clientX;
        let y = e.clientY;
        if (x + 200 > window.innerWidth) x = window.innerWidth - 210;
        if (y + 210 > window.innerHeight) y = window.innerHeight - 220;
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
    }

    function cmAcao(e, acao) {
        if (e) e.stopPropagation();
        document.getElementById('context-menu').style.display = 'none';
        if (!currentContextId) return;
        const t = Store.state.tarefas.find(x => x.id === currentContextId);
        if (!t) return;

        if (acao === 'concluir') {
            t.progresso = 100;
            t.fimReal = Dates.todayISO();
            if (t.subtarefas?.length) t.subtarefas.forEach(s => { s.feita = true; });
            Store.salvar();
            showToast('Atividade concluída (100%).', 'success');
            renderizarTudo();
        } else if (acao === 'suporte') {
            t.status = 'suporte';
            Store.salvar();
            showToast('Status alterado para Suporte / Atenção.', 'success');
            renderizarTudo();
        } else if (acao === 'informativo') {
            t.status = 'informativo';
            Store.salvar();
            showToast('Status alterado para Informativo.', 'success');
            renderizarTudo();
        } else if (acao === 'duplicar') {
            const copia = JSON.parse(JSON.stringify(t));
            copia.id = 'T' + Date.now();
            copia.texto = `${t.texto} (cópia)`;
            copia.progresso = 0;
            copia.fimReal = null;
            copia.nivelEscalonamento = 0;
            copia.workflowLog = [{
                tipo: 'criacao',
                dataHora: Dates.formatNowBR(),
                autor: getAutorAtual(),
                justificativa: `Duplicada a partir de ${t.id}`,
                nivelEscalonamento: 0
            }];
            Store.state.tarefas.push(copia);
            Store.garantirIntegridade(true);
            showToast('Atividade duplicada.', 'success');
            renderizarTudo();
        } else if (acao === 'excluir') {
            if (!confirm(`Excluir a atividade "${t.texto}"?`)) return;
            Store.state.tarefas = Store.state.tarefas.filter(x => x.id !== t.id);
            Store.state.tarefas.forEach(x => { if (x.bloqueadaPor === t.id) x.bloqueadaPor = ''; });
            Store.salvar();
            showToast('Atividade excluída.', 'success');
            renderizarTudo();
        }
    }

    /* ========================================================= */
    /* PALETA DE COMANDOS (Ctrl+K)                               */
    /* ========================================================= */
    function openCommandPalette() {
        const inp = document.getElementById('cmd-palette-input');
        if (inp) inp.value = '';
        cmdPaletteIndex = 0;
        renderCommandPaletteResults('');
        document.getElementById('modal-command-palette').style.display = 'flex';
        setTimeout(() => inp?.focus(), 40);
    }

    function getCommandPaletteItems(query) {
        const q = Store.normalizarTexto(query);
        const items = [
            { group: 'Navegação', label: 'Cronograma Gantt', hint: '1', run: () => trocarVisao('gantt') },
            { group: 'Navegação', label: 'Lista & Quadro Kanban', hint: '2', run: () => trocarVisao('lista') },
            { group: 'Navegação', label: 'Portfólio de Projetos & Radar', hint: '3', run: () => trocarVisao('projetos') },
            { group: 'Navegação', label: 'Organograma Interativo', hint: '4', run: () => trocarVisao('organograma') },
            { group: 'Navegação', label: 'Diretório de Pessoas', hint: '5', run: () => trocarVisao('pessoas') },
            { group: 'Ações', label: 'Nova Atividade no Cronograma', hint: '+ Atividade', run: () => Modals.abrirModalAcao(null) },
            { group: 'Ações', label: 'Cadastrar Novo Colaborador', hint: '+ Pessoa', run: () => Modals.abrirModalPessoa(null) },
            { group: 'Ações', label: 'Exportar Backup Excel (.xlsx)', hint: 'Excel', run: () => ExcelIO.exportarExcel() },
            { group: 'Ações', label: 'Importar / Atualizar via Excel (.xlsx)', hint: 'Excel', run: () => ExcelIO.abrirModalImportacao() },
            { group: 'Ações', label: 'Setup de Projetos e Setores', hint: 'Setup', run: () => Modals.abrirModalConfig() },
            { group: 'Ações', label: 'Alternar Tema Claro / Escuro', hint: 'Tema', run: () => toggleTheme() }
        ];

        Store.state.pessoas.slice(0, 60).forEach(p => {
            items.push({
                group: 'Colaboradores',
                label: p.nome,
                hint: p.cargo || 'Colaborador',
                extra: p.areasResp || '',
                run: () => {
                    trocarVisao('organograma');
                    setTimeout(() => Org.focusNode(p.id), 40);
                }
            });
        });

        Store.state.tarefas.slice(0, 80).forEach(t => {
            items.push({
                group: 'Atividades',
                label: t.texto,
                hint: `${t.projeto} • ${t.progresso || 0}%`,
                extra: `${t.area} ${t.responsavel || ''}`,
                run: () => Modals.abrirModalAcao(t.id)
            });
        });

        if (!q) return items.slice(0, 12);
        return items.filter(it => Store.normalizarTexto(`${it.label} ${it.hint} ${it.extra || ''}`).includes(q)).slice(0, 14);
    }

    function renderCommandPaletteResults(query) {
        const listEl = document.getElementById('cmd-palette-results');
        if (!listEl) return;
        currentCmdResults = getCommandPaletteItems(query);
        if (cmdPaletteIndex >= currentCmdResults.length) cmdPaletteIndex = 0;

        if (currentCmdResults.length === 0) {
            listEl.innerHTML = '<div class="empty-state" style="padding:20px;">Nenhum comando, atividade ou colaborador encontrado.</div>';
            return;
        }

        const esc = Store.escapeHtml;
        listEl.innerHTML = currentCmdResults.map((it, idx) => `
            <button type="button" class="cmd-item ${idx === cmdPaletteIndex ? 'active' : ''}" onclick="App.executeCommandPaletteItem(${idx})">
                <span><strong>${esc(it.label)}</strong><small>${esc(it.group)}</small></span>
                <span class="mono" style="font-size:11px; color:var(--ink-muted);">${esc(it.hint)}</span>
            </button>`).join('');
    }

    function executeCommandPaletteItem(idx) {
        const item = currentCmdResults[idx];
        Modals.fecharModais();
        if (item && typeof item.run === 'function') item.run();
    }

    function handleCommandPaletteKey(e) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (currentCmdResults.length > 0) {
                cmdPaletteIndex = (cmdPaletteIndex + 1) % currentCmdResults.length;
                renderCommandPaletteResults(e.target.value);
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (currentCmdResults.length > 0) {
                cmdPaletteIndex = (cmdPaletteIndex - 1 + currentCmdResults.length) % currentCmdResults.length;
                renderCommandPaletteResults(e.target.value);
            }
        } else if (e.key === 'Enter') {
            e.preventDefault();
            executeCommandPaletteItem(cmdPaletteIndex);
        }
    }

    function bindGlobalEvents() {
        document.addEventListener('click', (e) => {
            const cm = document.getElementById('context-menu');
            if (cm && cm.style.display === 'flex' && !cm.contains(e.target)) {
                cm.style.display = 'none';
            }
            if (!e.target.closest('.dropdown-wrap')) {
                fecharDropdowns();
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                Modals.fecharModais();
                fecharDropdowns();
                const cm = document.getElementById('context-menu');
                if (cm) cm.style.display = 'none';
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                openCommandPalette();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
                e.preventDefault();
                if (visaoAtual === 'organograma') {
                    document.getElementById('org-search-input')?.focus();
                } else if (visaoAtual === 'pessoas') {
                    document.getElementById('dir-search-input')?.focus();
                } else {
                    const drawer = document.getElementById('filters-drawer');
                    if (drawer) drawer.classList.add('mobile-open');
                    document.getElementById('filtro-busca')?.focus();
                }
                return;
            }
            const emCampo = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
            if (!emCampo && !e.ctrlKey && !e.metaKey && !e.altKey) {
                if (e.key === 't' || e.key === 'T') {
                    if (visaoAtual === 'gantt') Gantt.irParaHoje(true);
                } else if (e.key === '1') trocarVisao('gantt');
                else if (e.key === '2') trocarVisao('lista');
                else if (e.key === '3') trocarVisao('projetos');
                else if (e.key === '4') trocarVisao('organograma');
                else if (e.key === '5') trocarVisao('pessoas');
            }
        });

        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('mousedown', (e) => {
                if (e.target === overlay) Modals.fecharModais();
            });
        });

        const autorInp = document.getElementById('autor-atual');
        if (autorInp) {
            const prefs = Store.getPrefs();
            if (prefs.autor) autorInp.value = prefs.autor;
            autorInp.addEventListener('change', () => {
                Store.savePrefs({ autor: autorInp.value.trim() || 'Lucas Rodrigues' });
            });
        }
    }

    function bootstrap() {
        Store.carregar();
        Org.initPrefs();
        aplicarCoresCustomizadas(Store.state.settings.cores);
        initTheme();
        initDensidade();
        initAnoSelector(true);

        const prefs = Store.getPrefs();
        const selEscala = document.getElementById('filtro-escala');
        if (selEscala && prefs.escala) selEscala.value = prefs.escala;

        const defaultView = prefs.visao && ALL_VIEWS.includes(prefs.visao)
            ? prefs.visao
            : (window.innerWidth <= 768 ? 'lista' : 'gantt');

        bindGlobalEvents();
        ExcelIO.initDropzone();
        popularFiltros();
        trocarVisao(defaultView);

        if (defaultView === 'gantt') {
            setTimeout(() => Gantt.irParaHoje(false), 120);
        }
    }

    window.App = {
        showToast,
        getAutorAtual,
        aplicarCoresCustomizadas,
        toggleTheme,
        alterarDensidade,
        initAnoSelector,
        trocarAno,
        onFiltroProjetoChange,
        salvarFiltrosEAtualizar,
        salvarPreferenciasEAtualizar,
        toggleFiltroStatus,
        toggleFiltroRapido,
        filtrarTryoutRapido,
        limparFiltros,
        getTarefasFiltradasAtual,
        renderizarTudo,
        renderizarVisaoAtual,
        trocarVisao,
        toggleFiltrosMobile,
        toggleDropdown,
        fecharDropdowns,
        debounceBusca,
        abrirContextMenu,
        cmAcao,
        openCommandPalette,
        renderCommandPaletteResults,
        executeCommandPaletteItem,
        handleCommandPaletteKey
    };

    document.addEventListener('DOMContentLoaded', bootstrap);
})();
