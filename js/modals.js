(function () {
    let subtarefasEditando = [];
    let comentariosEditando = [];
    let workflowLogEditando = [];

    function fecharModais() {
        document.querySelectorAll('.modal-overlay').forEach(m => { m.style.display = 'none'; });
        subtarefasEditando = [];
        comentariosEditando = [];
        workflowLogEditando = [];
    }

    function popularSelectFases(selectEl, includeAllLabel) {
        if (!selectEl) return;
        let html = includeAllLabel
            ? `<option value="ALL">${includeAllLabel}</option>`
            : `<option value="">Sem fase definida</option>`;
        Store.FASES_APQP.forEach(f => {
            html += `<option value="${f.id}">${f.nome}</option>`;
        });
        selectEl.innerHTML = html;
    }

    function atualizarAreasDoModalAcao() {
        const p = document.getElementById('i-projeto')?.value;
        const sA = document.getElementById('i-area');
        if (!sA) return;
        sA.innerHTML = '';
        const lista = (p && Store.state.settings.areas[p]) ? Store.state.settings.areas[p] : [];
        if (lista.length === 0) {
            sA.innerHTML = '<option value="Geral">Geral</option>';
        } else {
            lista.forEach(a => {
                sA.innerHTML += `<option value="${Store.escapeHtml(a)}">${Store.escapeHtml(a)}</option>`;
            });
        }
    }

    function abrirModalAcao(id = null, defaults = null) {
        const t = id ? Store.state.tarefas.find(x => x.id === id) : null;
        document.getElementById('modal-titulo').textContent = t ? 'Editar Atividade' : 'Nova Atividade';
        document.getElementById('i-id').value = t ? t.id : '';

        popularSelectFases(document.getElementById('i-fase-apqp'), null);

        // Popula projetos disponíveis
        const selP = document.getElementById('i-projeto');
        const todosProjs = Object.keys(Store.state.settings.projetosAnos).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        selP.innerHTML = '';
        todosProjs.forEach(p => {
            selP.innerHTML += `<option value="${Store.escapeHtml(p)}">${Store.escapeHtml(p)}</option>`;
        });
        if (todosProjs.length === 0) {
            selP.innerHTML = '<option value="">Cadastre um projeto em Setup</option>';
        }

        // Popula dependências
        const sBloq = document.getElementById('i-bloqueada-por');
        sBloq.innerHTML = '<option value="">Nenhuma dependência</option>';
        Store.state.tarefas.forEach(tar => {
            if (!id || tar.id !== id) {
                sBloq.innerHTML += `<option value="${Store.escapeHtml(tar.id)}">[${Store.escapeHtml(tar.projeto)}] ${Store.escapeHtml(tar.texto)} (${Store.escapeHtml(tar.id)})</option>`;
            }
        });

        const campoFim = document.getElementById('i-fim');

        if (t) {
            if (t.projeto && ![...selP.options].some(o => o.value === t.projeto)) {
                selP.innerHTML += `<option value="${Store.escapeHtml(t.projeto)}">${Store.escapeHtml(t.projeto)}</option>`;
            }
            selP.value = t.projeto || '';
            atualizarAreasDoModalAcao();

            const selA = document.getElementById('i-area');
            if (t.area && ![...selA.options].some(o => o.value === t.area)) {
                selA.innerHTML += `<option value="${Store.escapeHtml(t.area)}">${Store.escapeHtml(t.area)}</option>`;
            }
            selA.value = t.area || '';

            document.getElementById('i-fase-apqp').value = t.faseApqp || '';
            document.getElementById('i-inicio').value = t.inicio || Dates.todayISO();
            campoFim.value = t.fim || Dates.todayISO();
            document.getElementById('i-fim-real').value = t.fimReal || '';
            document.getElementById('i-progresso').value = t.progresso ?? 0;
            document.getElementById('i-status').value = (!t.status || t.status === 'operacional') ? 'informativo' : t.status;
            sBloq.value = t.bloqueadaPor || '';
            document.getElementById('i-texto').value = t.texto || '';
            document.getElementById('i-responsavel').value = t.responsavel || '';

            subtarefasEditando = JSON.parse(JSON.stringify(t.subtarefas || []));
            subtarefasEditando.forEach(s => { if (!s.comentarios) s.comentarios = []; s._panelOpen = false; });
            comentariosEditando = JSON.parse(JSON.stringify(t.comentarios || []));
            workflowLogEditando = JSON.parse(JSON.stringify(t.workflowLog || []));

            document.getElementById('btn-excluir').style.display = 'inline-flex';
            const temResp = Boolean(t.responsavel && t.responsavel.trim().length > 0);
            campoFim.readOnly = temResp;
            campoFim.title = temResp ? 'Data bloqueada para alteração direta. Use Remarcação ou Escalonamento na aba Workflow.' : '';
        } else {
            if (defaults?.projeto && [...selP.options].some(o => o.value === defaults.projeto)) {
                selP.value = defaults.projeto;
            } else {
                const filtroP = document.getElementById('filtro-proj-view')?.value;
                if (filtroP && filtroP !== 'ALL' && [...selP.options].some(o => o.value === filtroP)) {
                    selP.value = filtroP;
                }
            }
            atualizarAreasDoModalAcao();
            if (defaults?.area) {
                const selA = document.getElementById('i-area');
                if ([...selA.options].some(o => o.value === defaults.area)) selA.value = defaults.area;
            }

            const inicioPadrao = defaults?.inicio || Dates.todayISO();
            const fimPadrao = defaults?.fim || Dates.addDays(inicioPadrao, 5);
            document.getElementById('i-fase-apqp').value = defaults?.faseApqp || '';
            document.getElementById('i-inicio').value = inicioPadrao;
            campoFim.value = fimPadrao;
            document.getElementById('i-fim-real').value = '';
            document.getElementById('i-progresso').value = 0;
            document.getElementById('i-status').value = 'informativo';
            sBloq.value = '';
            document.getElementById('i-texto').value = '';
            document.getElementById('i-responsavel').value = '';
            subtarefasEditando = [];
            comentariosEditando = [];
            workflowLogEditando = [];

            document.getElementById('btn-excluir').style.display = 'none';
            campoFim.readOnly = false;
            campoFim.title = '';
        }

        renderRespTags();
        renderizarSubtarefasModal();
        renderizarWorkflowTab();
        renderizarComentariosTab();

        document.getElementById('modal-acao').style.display = 'flex';
        switchTab('tab-workflow', document.querySelector('#modal-right-panel .tab-btn[data-tab="tab-workflow"]'));
    }

    function renderRespTags() {
        const container = document.getElementById('resp-sugestoes');
        const inp = document.getElementById('i-responsavel');
        if (!container || !inp) return;

        const currentArr = inp.value.split(',').map(s => s.trim()).filter(Boolean);
        const allResps = new Set();
        Store.state.pessoas.forEach(p => allResps.add(p.nome));
        Store.state.tarefas.forEach(t => {
            if (t.responsavel) {
                t.responsavel.split(',').forEach(r => {
                    const n = r.trim();
                    if (n) allResps.add(n);
                });
            }
        });

        let html = '';
        Array.from(allResps).sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach(name => {
            const isSelected = currentArr.includes(name);
            const cad = Store.state.pessoas.find(p => p.nome === name);
            const isLegado = !cad || cad.ativo === false;
            if (isLegado && !isSelected) return;

            let cls = 'resp-tag';
            if (isSelected) cls += ' selected';
            if (isLegado) cls += ' legado';
            let label = name;
            if (!cad) label += ' (externo)';
            else if (cad.ativo === false) label += ' (inativo)';

            const safeArg = Store.escapeHtml(name).replace(/'/g, '&#39;');
            html += `<button type="button" class="${cls}" onclick="Modals.toggleResp('${safeArg}')">${Store.escapeHtml(label)}</button>`;
        });

        container.innerHTML = html;
    }

    function toggleResp(name) {
        const inp = document.getElementById('i-responsavel');
        if (!inp) return;
        let arr = inp.value.split(',').map(s => s.trim()).filter(Boolean);
        if (arr.includes(name)) arr = arr.filter(x => x !== name);
        else arr.push(name);
        inp.value = arr.join(', ');
        renderRespTags();
    }

    function renderizarSubtarefasModal() {
        const container = document.getElementById('lista-subtarefas-modal');
        if (!container) return;
        const esc = Store.escapeHtml;

        let html = '';
        subtarefasEditando.forEach((s, idx) => {
            const cCount = s.comentarios ? s.comentarios.length : 0;
            html += `
                <div class="subtask-item">
                    <input type="checkbox" ${s.feita ? 'checked' : ''} onchange="Modals.toggleSubtarefa(${idx})">
                    <span class="${s.feita ? 'subtask-done' : ''}">${esc(s.texto)}</span>
                    <button type="button" class="subtask-comment-toggle" onclick="Modals.toggleSubtaskComment(${idx})" title="Comentários desta subtarefa">
                        💬${cCount > 0 ? ` <b>${cCount}</b>` : ''}
                    </button>
                    <button type="button" class="btn-del-tiny" onclick="Modals.removerSubtarefa(${idx})" title="Remover item">&times;</button>
                </div>
                <div class="subtask-comment-panel ${s._panelOpen ? 'open' : ''}" id="subtask-comment-panel-${idx}">
                    <div class="comment-section" id="subtask-comment-list-${idx}" style="max-height:110px;"></div>
                    <div class="comment-input-row" style="margin-top:6px;">
                        <input type="text" id="subtask-comment-input-${idx}" placeholder="Comentar subtarefa..." onkeypress="if(event.key==='Enter'){event.preventDefault();Modals.adicionarComentarioSubtarefa(${idx});}">
                        <button type="button" class="btn btn-secondary" onclick="Modals.adicionarComentarioSubtarefa(${idx})">Enviar</button>
                    </div>
                </div>`;
        });
        container.innerHTML = html;

        subtarefasEditando.forEach((s, idx) => {
            if (s._panelOpen) renderizarComentariosSubtarefa(idx);
        });

        const inpProg = document.getElementById('i-progresso');
        if (subtarefasEditando.length > 0) {
            const feitas = subtarefasEditando.filter(s => s.feita).length;
            inpProg.value = Math.round((feitas / subtarefasEditando.length) * 100);
            inpProg.readOnly = true;
        } else {
            inpProg.readOnly = false;
        }
    }

    function adicionarSubtarefa() {
        const inp = document.getElementById('nova-subtarefa-txt');
        const txt = inp.value.trim();
        if (!txt) return;
        subtarefasEditando.push({ texto: txt, feita: false, comentarios: [], _panelOpen: false });
        inp.value = '';
        renderizarSubtarefasModal();
    }

    function toggleSubtarefa(idx) {
        subtarefasEditando[idx].feita = !subtarefasEditando[idx].feita;
        renderizarSubtarefasModal();
    }

    function removerSubtarefa(idx) {
        subtarefasEditando.splice(idx, 1);
        renderizarSubtarefasModal();
    }

    function toggleSubtaskComment(idx) {
        subtarefasEditando[idx]._panelOpen = !subtarefasEditando[idx]._panelOpen;
        renderizarSubtarefasModal();
    }

    function renderizarComentariosSubtarefa(idx) {
        const listEl = document.getElementById(`subtask-comment-list-${idx}`);
        if (!listEl) return;
        const comentarios = subtarefasEditando[idx].comentarios || [];
        if (comentarios.length === 0) {
            listEl.innerHTML = '<div style="font-size:11px; color:var(--ink-muted); text-align:center;">Sem comentários neste item.</div>';
            return;
        }
        listEl.innerHTML = comentarios.map(c => `
            <div class="comment-bubble">
                <div class="cm-header"><span>${Store.escapeHtml(c.autor)}</span><span class="cm-time">${Store.escapeHtml(c.dataHora)}</span></div>
                <div>${Store.escapeHtml(c.texto)}</div>
            </div>`).join('');
        listEl.scrollTop = listEl.scrollHeight;
    }

    function adicionarComentarioSubtarefa(idx) {
        const inp = document.getElementById(`subtask-comment-input-${idx}`);
        const texto = inp?.value.trim();
        if (!texto) return;
        if (!subtarefasEditando[idx].comentarios) subtarefasEditando[idx].comentarios = [];
        subtarefasEditando[idx].comentarios.push({
            autor: App.getAutorAtual(),
            texto,
            dataHora: Dates.formatNowBR()
        });
        inp.value = '';
        subtarefasEditando[idx]._panelOpen = true;
        renderizarSubtarefasModal();
    }

    function renderizarWorkflowTab() {
        const container = document.getElementById('workflow-content');
        const id = document.getElementById('i-id').value;
        if (!id) {
            container.innerHTML = '<p class="empty-state" style="padding:20px;">Salve a atividade para registrar remarcações e escalonamentos.</p>';
            return;
        }

        const t = Store.state.tarefas.find(x => x.id === id);
        const log = t ? (t.workflowLog || []) : workflowLogEditando;
        const esc = Store.escapeHtml;

        let html = '';
        if (log.length === 0) {
            html = '<p class="empty-state" style="padding:20px;">Nenhum evento de workflow registrado.</p>';
        } else {
            [...log].reverse().forEach(entry => {
                const cls = entry.tipo === 'escalonamento' ? 'escalonamento' : entry.tipo === 'remarcacao' ? 'remarcacao' : 'criacao';
                const titulo = entry.tipo === 'escalonamento' ? 'Escalonamento' : entry.tipo === 'remarcacao' ? 'Remarcação' : 'Criação';
                html += `
                    <div class="timeline-entry ${cls}">
                        <div class="tl-header">
                            <span>${titulo}${entry.nivelEscalonamento ? ` (L${entry.nivelEscalonamento})` : ''}</span>
                            <span class="mono" style="font-size:10.5px;">${esc(entry.dataHora)}</span>
                        </div>
                        <div class="tl-body">
                            ${entry.autor ? `<strong>Por:</strong> ${esc(entry.autor)}<br>` : ''}
                            ${entry.justificativa ? `<strong>Motivo:</strong> ${esc(entry.justificativa)}<br>` : ''}
                            ${entry.novaData ? `<strong>Novo prazo:</strong> ${esc(entry.novaData)}<br>` : ''}
                            ${entry.novoResponsavel ? `<strong>Responsável assumido:</strong> ${esc(entry.novoResponsavel)}` : ''}
                        </div>
                    </div>`;
            });
        }

        if (t && t.responsavel && t.responsavel.trim().length > 0) {
            html += `
                <div class="wf-btn-row">
                    <button type="button" class="btn btn-warning" onclick="Modals.solicitarRemarcacao()">Solicitar Remarcação</button>
                    <button type="button" class="btn btn-danger-outline" onclick="Modals.escalonarAtraso()">Escalonar Atraso</button>
                </div>
                <div id="wf-form-container"></div>`;
        } else {
            html += `<p class="helper-note">Atribua um responsável para habilitar o fluxo de remarcação e escalonamento.</p>`;
        }

        container.innerHTML = html;
    }

    function solicitarRemarcacao() {
        const container = document.getElementById('wf-form-container');
        container.innerHTML = `
            <div class="wf-modal-inner">
                <label for="wf-nova-data">Novo Fim Planejado</label>
                <input type="date" id="wf-nova-data" value="${document.getElementById('i-fim').value}">
                <label for="wf-justificativa">Justificativa Técnica</label>
                <textarea id="wf-justificativa" placeholder="Informe o motivo da remarcação de prazo..."></textarea>
                <div class="btn-row">
                    <button type="button" class="btn btn-success" onclick="Modals.confirmarRemarcacao()">Confirmar Remarcação</button>
                    <button type="button" class="btn btn-secondary" onclick="document.getElementById('wf-form-container').innerHTML=''">Cancelar</button>
                </div>
            </div>`;
    }

    function confirmarRemarcacao() {
        const novaData = document.getElementById('wf-nova-data').value;
        const justificativa = document.getElementById('wf-justificativa').value.trim();
        const id = document.getElementById('i-id').value;
        if (!novaData) { App.showToast('Informe a nova data planejada.'); return; }
        if (!justificativa) { App.showToast('A justificativa é obrigatória.'); return; }

        const t = Store.state.tarefas.find(x => x.id === id);
        if (!t) return;
        if (novaData < t.inicio) { App.showToast('O novo prazo não pode ser anterior ao início.'); return; }

        t.fim = novaData;
        t.workflowLog = t.workflowLog || [];
        t.workflowLog.push({
            tipo: 'remarcacao',
            dataHora: Dates.formatNowBR(),
            autor: App.getAutorAtual(),
            justificativa,
            novaData: Dates.formatBR(novaData),
            nivelEscalonamento: t.nivelEscalonamento || 0
        });

        Store.garantirIntegridade(true);
        document.getElementById('i-fim').value = novaData;
        workflowLogEditando = [...t.workflowLog];
        renderizarWorkflowTab();
        App.renderizarTudo();
        App.showToast('Prazo remarcado e registrado no histórico.', 'success');
    }

    function escalonarAtraso() {
        const id = document.getElementById('i-id').value;
        const t = Store.state.tarefas.find(x => x.id === id);
        if (!t) return;

        const nomeResp = t.responsavel ? t.responsavel.split(',')[0].trim() : '';
        const pessoa = Store.state.pessoas.find(p => p.nome === nomeResp);
        const container = document.getElementById('wf-form-container');

        if (!pessoa) {
            container.innerHTML = `<div class="wf-modal-inner"><p style="color:#dc2626; font-weight:600; margin-top:0;">"${Store.escapeHtml(nomeResp)}" não está cadastrado em Pessoas. Cadastre o colaborador e defina um gestor para escalonar.</p><button type="button" class="btn btn-secondary" onclick="document.getElementById('wf-form-container').innerHTML=''">Fechar</button></div>`;
            return;
        }
        if (!pessoa.gestorId) {
            container.innerHTML = `<div class="wf-modal-inner"><p style="color:#dc2626; font-weight:600; margin-top:0;">Este responsável já é líder máximo na hierarquia (sem gestor imediato).</p><button type="button" class="btn btn-secondary" onclick="document.getElementById('wf-form-container').innerHTML=''">Fechar</button></div>`;
            return;
        }
        const gestor = Store.state.pessoas.find(p => p.id === pessoa.gestorId);
        if (!gestor) { App.showToast('Gestor imediato não encontrado.'); return; }

        const novoNivel = (t.nivelEscalonamento || 0) + 1;
        const gestorNomeArg = Store.escapeHtml(gestor.nome).replace(/'/g, '&#39;');
        container.innerHTML = `
            <div class="wf-modal-inner">
                <p style="margin-top:0;"><strong>Transferir responsabilidade para:</strong> ${Store.escapeHtml(gestor.nome)} (Nível L${novoNivel})</p>
                <label for="wf-nova-data-escalon">Novo Prazo Acordado</label>
                <input type="date" id="wf-nova-data-escalon" value="${document.getElementById('i-fim').value}">
                <label for="wf-justificativa-escalon">Motivo do Escalonamento</label>
                <textarea id="wf-justificativa-escalon" placeholder="Descreva o bloqueio crítico que gerou o escalonamento..."></textarea>
                <div class="btn-row">
                    <button type="button" class="btn btn-danger" onclick="Modals.confirmarEscalonamento('${Store.escapeHtml(gestor.id)}', '${gestorNomeArg}', ${novoNivel})">Confirmar Escalonamento L${novoNivel}</button>
                    <button type="button" class="btn btn-secondary" onclick="document.getElementById('wf-form-container').innerHTML=''">Cancelar</button>
                </div>
            </div>`;
    }

    function confirmarEscalonamento(gestorId, gestorNome, novoNivel) {
        const novaData = document.getElementById('wf-nova-data-escalon').value;
        const justificativa = document.getElementById('wf-justificativa-escalon').value.trim();
        const id = document.getElementById('i-id').value;
        if (!novaData || !justificativa) { App.showToast('Preencha o novo prazo e a justificativa.'); return; }

        const t = Store.state.tarefas.find(x => x.id === id);
        if (!t) return;

        t.fim = novaData;
        t.responsavel = gestorNome;
        t.responsavelId = gestorId;
        t.nivelEscalonamento = novoNivel;
        t.workflowLog = t.workflowLog || [];
        t.workflowLog.push({
            tipo: 'escalonamento',
            dataHora: Dates.formatNowBR(),
            autor: App.getAutorAtual(),
            justificativa,
            novaData: Dates.formatBR(novaData),
            novoResponsavel: gestorNome,
            nivelEscalonamento: novoNivel
        });

        Store.garantirIntegridade(true);
        document.getElementById('i-fim').value = novaData;
        document.getElementById('i-fim').readOnly = true;
        document.getElementById('i-responsavel').value = gestorNome;
        workflowLogEditando = [...t.workflowLog];
        renderRespTags();
        renderizarWorkflowTab();
        App.renderizarTudo();
        App.showToast(`Atividade escalonada para ${gestorNome} (L${novoNivel}).`, 'success');
    }

    function renderizarComentariosTab() {
        const listEl = document.getElementById('comment-list');
        if (!listEl) return;
        if (comentariosEditando.length === 0) {
            listEl.innerHTML = '<div class="empty-state" style="padding:20px;">Nenhum comentário registrado.</div>';
            return;
        }
        listEl.innerHTML = comentariosEditando.map(c => `
            <div class="comment-bubble">
                <div class="cm-header"><span>${Store.escapeHtml(c.autor)}</span><span class="cm-time">${Store.escapeHtml(c.dataHora)}</span></div>
                <div>${Store.escapeHtml(c.texto)}</div>
            </div>`).join('');
        listEl.scrollTop = listEl.scrollHeight;
    }

    function adicionarComentario() {
        const input = document.getElementById('comment-input');
        const texto = input.value.trim();
        if (!texto) return;

        const novo = { autor: App.getAutorAtual(), texto, dataHora: Dates.formatNowBR() };
        comentariosEditando.push(novo);
        input.value = '';
        renderizarComentariosTab();

        const id = document.getElementById('i-id').value;
        if (id) {
            const t = Store.state.tarefas.find(x => x.id === id);
            if (t) {
                t.comentarios = [...(t.comentarios || []), novo];
                Store.salvar();
                App.renderizarVisaoAtual();
            }
        }
    }

    function switchTab(tabId, btn) {
        document.querySelectorAll('#modal-right-panel .tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('#modal-right-panel .tab-panel').forEach(p => p.classList.remove('active'));
        if (btn) btn.classList.add('active');
        document.getElementById(tabId)?.classList.add('active');
        if (tabId === 'tab-workflow') renderizarWorkflowTab();
        if (tabId === 'tab-comentarios') renderizarComentariosTab();
    }

    function temCicloDependencia(idAtual, depId) {
        if (!idAtual || !depId) return false;
        const visitados = new Set([idAtual]);
        let cursor = depId;
        while (cursor) {
            if (visitados.has(cursor)) return true;
            visitados.add(cursor);
            const t = Store.state.tarefas.find(x => x.id === cursor);
            cursor = t ? t.bloqueadaPor : '';
        }
        return false;
    }

    function salvarTarefa() {
        const projeto = document.getElementById('i-projeto').value;
        const area = document.getElementById('i-area').value;
        const faseApqp = document.getElementById('i-fase-apqp').value;
        const inicio = document.getElementById('i-inicio').value;
        const fim = document.getElementById('i-fim').value;
        const fimReal = document.getElementById('i-fim-real').value || null;
        const texto = document.getElementById('i-texto').value.trim();
        const responsavel = document.getElementById('i-responsavel').value.trim();
        const bloqueadaPor = document.getElementById('i-bloqueada-por').value;
        const status = document.getElementById('i-status').value;
        const progresso = Math.max(0, Math.min(100, parseInt(document.getElementById('i-progresso').value, 10) || 0));
        const id = document.getElementById('i-id').value;

        if (!projeto || !area) { App.showToast('Selecione Projeto e Setor.'); return; }
        if (!texto) { App.showToast('Informe a descrição da atividade.'); return; }
        if (!inicio || !fim) { App.showToast('Informe as datas de início e fim planejado.'); return; }
        if (fim < inicio) { App.showToast('A data fim não pode ser anterior ao início.'); return; }
        if (id && temCicloDependencia(id, bloqueadaPor)) { App.showToast('Dependência circular detectada. Escolha outra atividade.'); return; }

        let responsavelId = null;
        if (responsavel) {
            const principal = responsavel.split(',')[0].trim();
            const p = Store.state.pessoas.find(x => x.nome === principal);
            if (p) responsavelId = p.id;
        }

        const subtarefasLimpas = subtarefasEditando.map(s => ({
            texto: s.texto,
            feita: Boolean(s.feita),
            comentarios: Array.isArray(s.comentarios) ? s.comentarios : []
        }));

        if (id) {
            const idx = Store.state.tarefas.findIndex(x => x.id === id);
            if (idx >= 0) {
                const atual = Store.state.tarefas[idx];
                Store.state.tarefas[idx] = {
                    ...atual,
                    projeto,
                    area,
                    faseApqp,
                    inicio,
                    fim,
                    fimReal,
                    progresso,
                    status,
                    bloqueadaPor,
                    texto,
                    responsavel,
                    responsavelId,
                    subtarefas: subtarefasLimpas,
                    comentarios: comentariosEditando
                };
            }
        } else {
            const novoId = 'T' + Date.now();
            Store.state.tarefas.push({
                id: novoId,
                projeto,
                area,
                faseApqp,
                inicio,
                fim,
                fimReal,
                progresso,
                status,
                bloqueadaPor,
                texto,
                responsavel,
                responsavelId,
                subtarefas: subtarefasLimpas,
                nivelEscalonamento: 0,
                workflowLog: [{
                    tipo: 'criacao',
                    dataHora: Dates.formatNowBR(),
                    autor: App.getAutorAtual(),
                    justificativa: 'Criação da atividade',
                    nivelEscalonamento: 0
                }],
                comentarios: comentariosEditando
            });
        }

        Store.garantirIntegridade(true);
        fecharModais();
        App.renderizarTudo();
        App.showToast(id ? 'Atividade atualizada.' : 'Atividade criada.', 'success');
    }

    function apagarTarefaAtual() {
        const id = document.getElementById('i-id').value;
        if (!id) return;
        if (!confirm('Deseja excluir esta atividade e todo o seu histórico?')) return;
        Store.state.tarefas = Store.state.tarefas.filter(x => x.id !== id);
        Store.state.tarefas.forEach(t => { if (t.bloqueadaPor === id) t.bloqueadaPor = ''; });
        Store.salvar();
        fecharModais();
        App.renderizarTudo();
        App.showToast('Atividade excluída.', 'success');
    }

    /* ========================================================= */
    /* MODAL SETUP (PROJETOS, SETORES, CORES, RESET)             */
    /* ========================================================= */
    function abrirModalConfig() {
        renderizarListasConfig();
        document.getElementById('modal-config').style.display = 'flex';
    }

    function renderizarListasConfig() {
        const esc = Store.escapeHtml;
        const projs = Object.keys(Store.state.settings.projetosAnos).sort((a, b) => a.localeCompare(b, 'pt-BR'));

        let hP = '';
        projs.forEach(p => {
            const anos = Store.state.settings.projetosAnos[p] || [];
            const faixa = anos.length ? `${Math.min(...anos)}–${Math.max(...anos)}` : '-';
            const pArg = esc(p).replace(/'/g, '&#39;');
            hP += `<div class="item-row">
                <div><strong>${esc(p)}</strong> <span class="mono" style="font-size:10.5px; color:var(--ink-muted);">(${faixa})</span></div>
                <div class="item-row-actions">
                    <button type="button" class="btn-mini edit" onclick="Modals.carregarProjSetup('${pArg}')">Editar</button>
                    <button type="button" class="btn-mini danger" onclick="Modals.removerP('${pArg}')">Excluir</button>
                </div>
            </div>`;
        });
        document.getElementById('lista-projetos-config').innerHTML = hP || '<div style="padding:10px; color:var(--ink-muted);">Nenhum projeto cadastrado.</div>';

        let hA = '';
        projs.forEach(p => {
            const setores = Store.state.settings.areas[p] || [];
            const pArg = esc(p).replace(/'/g, '&#39;');
            setores.forEach((a, i) => {
                hA += `<div class="item-row">
                    <span><b>[${esc(p)}]</b> ${esc(a)}</span>
                    <button type="button" class="btn-mini danger" onclick="Modals.removerA('${pArg}', ${i})">Excluir</button>
                </div>`;
            });
        });
        document.getElementById('lista-areas-config').innerHTML = hA || '<div style="padding:10px; color:var(--ink-muted);">Nenhum setor cadastrado.</div>';

        const sel = document.getElementById('cfg-area-proj');
        const valorAtual = sel.value;
        sel.innerHTML = projs.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
        if (valorAtual && projs.includes(valorAtual)) sel.value = valorAtual;

        const cores = Store.state.settings.cores || Store.DEFAULT_COLORS;
        document.getElementById('cor-info').value = cores.info || Store.DEFAULT_COLORS.info;
        document.getElementById('cor-suporte').value = cores.suporte || Store.DEFAULT_COLORS.suporte;
        document.getElementById('cor-milestone').value = cores.milestone || Store.DEFAULT_COLORS.milestone;
        document.getElementById('cor-bloqueada').value = cores.bloqueada || Store.DEFAULT_COLORS.bloqueada;
        document.getElementById('cor-futura').value = cores.futura || Store.DEFAULT_COLORS.futura;
    }

    function carregarProjSetup(nome) {
        document.getElementById('cfg-novo-proj').value = nome;
        const anos = Store.state.settings.projetosAnos[nome] || [];
        if (anos.length > 0) {
            document.getElementById('cfg-proj-inicio').value = `${Math.min(...anos)}-01`;
            document.getElementById('cfg-proj-fim').value = `${Math.max(...anos)}-12`;
        }
        document.getElementById('cfg-proj-desc').value = Store.state.settings.projetosMeta?.[nome]?.descricao || '';
    }

    function adicionarOuAtualizarProjetoConfig() {
        const nome = document.getElementById('cfg-novo-proj').value.toUpperCase().trim();
        const startVal = document.getElementById('cfg-proj-inicio').value;
        const endVal = document.getElementById('cfg-proj-fim').value;
        const desc = document.getElementById('cfg-proj-desc').value.trim();

        if (!nome) { App.showToast('Informe o nome do projeto.'); return; }
        const anoBase = parseInt(document.getElementById('filtro-ano-view')?.value, 10) || new Date().getFullYear();
        const yStart = startVal ? parseInt(startVal.split('-')[0], 10) : anoBase;
        const yEnd = endVal ? parseInt(endVal.split('-')[0], 10) : yStart;
        if (yEnd < yStart) { App.showToast('O fim do projeto não pode ser anterior ao início.'); return; }

        const anos = [];
        for (let y = yStart; y <= yEnd; y++) anos.push(y);
        Store.state.settings.projetosAnos[nome] = anos;
        if (!Store.state.settings.areas[nome]) Store.state.settings.areas[nome] = [];
        if (!Store.state.settings.projetosMeta) Store.state.settings.projetosMeta = {};
        if (desc) Store.state.settings.projetosMeta[nome] = { descricao: desc };

        Store.salvar();
        document.getElementById('cfg-novo-proj').value = '';
        document.getElementById('cfg-proj-inicio').value = '';
        document.getElementById('cfg-proj-fim').value = '';
        document.getElementById('cfg-proj-desc').value = '';
        renderizarListasConfig();
        App.renderizarTudo();
        App.showToast(`Projeto "${nome}" salvo.`, 'success');
    }

    function removerP(nome) {
        const qt = Store.state.tarefas.filter(t => t.projeto === nome).length;
        const msg = `Excluir o projeto "${nome}"${qt > 0 ? ` e suas ${qt} atividade(s)` : ''}?`;
        if (!confirm(msg)) return;
        Store.state.tarefas = Store.state.tarefas.filter(t => t.projeto !== nome);
        delete Store.state.settings.projetosAnos[nome];
        delete Store.state.settings.areas[nome];
        if (Store.state.settings.projetosMeta) delete Store.state.settings.projetosMeta[nome];
        Store.salvar();
        renderizarListasConfig();
        App.renderizarTudo();
        App.showToast(`Projeto "${nome}" excluído.`, 'success');
    }

    function adicionarAreaConfig() {
        const p = document.getElementById('cfg-area-proj').value;
        const n = document.getElementById('cfg-nova-area').value.trim();
        if (!p || !n) { App.showToast('Selecione um projeto e informe o setor.'); return; }
        if (!Store.state.settings.areas[p]) Store.state.settings.areas[p] = [];
        if (!Store.state.settings.areas[p].includes(n)) {
            Store.state.settings.areas[p].push(n);
            Store.state.settings.areas[p].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        }
        Store.salvar();
        document.getElementById('cfg-nova-area').value = '';
        renderizarListasConfig();
        App.renderizarTudo();
        App.showToast(`Setor "${n}" adicionado em ${p}.`, 'success');
    }

    function aplicarSetoresPadraoAPQP() {
        const p = document.getElementById('cfg-area-proj').value;
        if (!p) { App.showToast('Cadastre e selecione um projeto primeiro.'); return; }
        const atuais = Store.state.settings.areas[p] || [];
        Store.state.settings.areas[p] = Array.from(new Set([...atuais, ...Store.SETORES_PADRAO_APQP]));
        Store.salvar();
        renderizarListasConfig();
        App.renderizarTudo();
        App.showToast(`Setores padrão de Engenharia de Produto aplicados em ${p}.`, 'success');
    }

    function removerA(p, idx) {
        const areaNome = Store.state.settings.areas[p][idx];
        const qt = Store.state.tarefas.filter(t => t.projeto === p && t.area === areaNome).length;
        const msg = `Remover o setor "${areaNome}" de ${p}${qt > 0 ? ` e apagar ${qt} atividade(s)` : ''}?`;
        if (!confirm(msg)) return;
        Store.state.tarefas = Store.state.tarefas.filter(t => !(t.projeto === p && t.area === areaNome));
        Store.state.settings.areas[p].splice(idx, 1);
        Store.salvar();
        renderizarListasConfig();
        App.renderizarTudo();
        App.showToast('Setor removido.', 'success');
    }

    function salvarCoresCustomizadas() {
        const cores = {
            info: document.getElementById('cor-info').value,
            suporte: document.getElementById('cor-suporte').value,
            milestone: document.getElementById('cor-milestone').value,
            bloqueada: document.getElementById('cor-bloqueada').value,
            futura: document.getElementById('cor-futura').value
        };
        Store.state.settings.cores = cores;
        Store.salvar();
        App.aplicarCoresCustomizadas(cores);
        App.showToast('Cores atualizadas.', 'success');
    }

    function restaurarCoresOriginais() {
        Store.state.settings.cores = { ...Store.DEFAULT_COLORS };
        Store.salvar();
        App.aplicarCoresCustomizadas(Store.DEFAULT_COLORS);
        renderizarListasConfig();
        App.showToast('Cores padrão restauradas.', 'success');
    }

    function restaurarDadosExemplo() {
        if (!confirm('Restaurar a base com os projetos e atividades de exemplo? Os dados atuais serão substituídos.')) return;
        Store.restaurarExemplos();
        renderizarListasConfig();
        App.renderizarTudo();
        App.showToast('Dados de exemplo restaurados.', 'success');
    }

    function limparBaseCompleta() {
        if (!confirm('Limpar todos os projetos, setores, atividades e colaboradores desta base local?')) return;
        Store.limparTudo();
        renderizarListasConfig();
        App.renderizarTudo();
        App.showToast('Base local limpa.', 'warning');
    }

    /* ========================================================= */
    /* MODAL PESSOAS (EQUIPE E HIERARQUIA)                       */
    /* ========================================================= */
    function abrirModalPessoas() {
        limparFormPessoa();
        const busca = document.getElementById('busca-pessoas-modal');
        if (busca) busca.value = '';
        atualizarDropdownGestorModal();
        renderizarListaPessoasModal();
        document.getElementById('modal-pessoas').style.display = 'flex';
    }

    function renderizarListaPessoasModal() {
        const container = document.getElementById('lista-pessoas-modal');
        const termo = Store.normalizarTexto(document.getElementById('busca-pessoas-modal')?.value || '');
        const esc = Store.escapeHtml;

        const filtradas = Store.state.pessoas.filter(p => {
            if (!termo) return true;
            return Store.normalizarTexto(`${p.nome} ${p.cargo || ''} ${p.areasResp || ''}`).includes(termo);
        });

        if (filtradas.length === 0) {
            container.innerHTML = '<div class="empty-state" style="padding:18px;">Nenhum colaborador encontrado.</div>';
            return;
        }

        container.innerHTML = filtradas.map(p => {
            const gestor = p.gestorId ? Store.state.pessoas.find(g => g.id === p.gestorId) : null;
            const iniciais = p.nome.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
            const idSafe = esc(p.id);
            return `
                <div class="pessoa-card ${p.ativo === false ? 'inativo' : ''}">
                    <div class="pessoa-avatar ${p.isGestor ? 'is-manager' : ''}">${esc(iniciais)}</div>
                    <div class="pessoa-info">
                        <div class="pessoa-nome">${esc(p.nome)} ${p.ativo === false ? '<span style="color:#dc2626; font-size:10.5px;">(Inativo)</span>' : ''}</div>
                        <div class="pessoa-meta"><strong>Cargo:</strong> ${esc(p.cargo || 'Não informado')} • <strong>Gestor:</strong> ${p.isGestor ? 'Sim' : 'Não'}</div>
                        <div class="pessoa-meta"><strong>Áreas:</strong> ${esc(p.areasResp || '—')} • <strong>Responde a:</strong> ${esc(gestor ? gestor.nome : 'Líder Máximo')}</div>
                    </div>
                    <div class="pessoa-actions">
                        <button type="button" class="btn-mini edit" onclick="Modals.editarPessoa('${idSafe}')">Editar</button>
                        <button type="button" class="btn-mini danger" onclick="Modals.removerPessoa('${idSafe}')">Excluir</button>
                    </div>
                </div>`;
        }).join('');
    }

    function atualizarDropdownGestorModal() {
        const sel = document.getElementById('pessoa-gestor-select');
        const editId = document.getElementById('pessoa-edit-id').value;
        sel.innerHTML = '<option value="">Nenhum (Líder Máximo)</option>';
        Store.state.pessoas.forEach(p => {
            if (p.id !== editId && p.ativo !== false) {
                sel.innerHTML += `<option value="${Store.escapeHtml(p.id)}">${Store.escapeHtml(p.nome)}</option>`;
            }
        });
    }

    function salvarPessoa() {
        const nome = document.getElementById('pessoa-nome-input').value.trim();
        const cargo = document.getElementById('pessoa-cargo-input').value.trim();
        const gestorId = document.getElementById('pessoa-gestor-select').value || null;
        const isGestor = document.getElementById('pessoa-isgestor-select').value === 'true';
        const areasResp = document.getElementById('pessoa-areas-input').value.trim();
        const ativo = document.getElementById('pessoa-ativo-select').value === 'true';
        const editId = document.getElementById('pessoa-edit-id').value;

        if (!nome) { App.showToast('Informe o nome completo do colaborador.'); return; }

        if (editId) {
            const idx = Store.state.pessoas.findIndex(p => p.id === editId);
            if (idx >= 0) {
                const nomeAntigo = Store.state.pessoas[idx].nome;
                Store.state.pessoas[idx] = { id: editId, nome, cargo, gestorId, isGestor, areasResp, ativo };
                if (nomeAntigo && nomeAntigo !== nome) {
                    Store.state.tarefas.forEach(t => {
                        if (t.responsavelId === editId || t.responsavel === nomeAntigo) {
                            t.responsavel = t.responsavel
                                .split(',')
                                .map(s => s.trim() === nomeAntigo ? nome : s.trim())
                                .join(', ');
                        }
                    });
                }
            }
            App.showToast('Colaborador atualizado.', 'success');
        } else {
            Store.state.pessoas.push({
                id: 'P' + Date.now(),
                nome,
                cargo,
                gestorId,
                isGestor,
                areasResp,
                ativo
            });
            App.showToast('Colaborador cadastrado.', 'success');
        }

        Store.salvar();
        limparFormPessoa();
        atualizarDropdownGestorModal();
        renderizarListaPessoasModal();
        App.renderizarTudo();
    }

    function editarPessoa(id) {
        const p = Store.state.pessoas.find(x => x.id === id);
        if (!p) return;
        document.getElementById('pessoa-edit-id').value = p.id;
        atualizarDropdownGestorModal();
        document.getElementById('pessoa-nome-input').value = p.nome;
        document.getElementById('pessoa-cargo-input').value = p.cargo || '';
        document.getElementById('pessoa-isgestor-select').value = p.isGestor ? 'true' : 'false';
        document.getElementById('pessoa-areas-input').value = p.areasResp || '';
        document.getElementById('pessoa-ativo-select').value = p.ativo !== false ? 'true' : 'false';

        const sel = document.getElementById('pessoa-gestor-select');
        if (p.gestorId && ![...sel.options].some(o => o.value === p.gestorId)) {
            const g = Store.state.pessoas.find(x => x.id === p.gestorId);
            if (g) sel.innerHTML += `<option value="${Store.escapeHtml(g.id)}">${Store.escapeHtml(g.nome)} (Inativo)</option>`;
        }
        sel.value = p.gestorId || '';
        document.getElementById('btn-cancelar-edicao-pessoa').style.display = 'inline-flex';
        document.getElementById('form-pessoa-titulo').textContent = 'Editar Colaborador';
        document.getElementById('pessoa-nome-input').focus();
    }

    function cancelarEdicaoPessoa() {
        limparFormPessoa();
        atualizarDropdownGestorModal();
    }

    function limparFormPessoa() {
        document.getElementById('pessoa-edit-id').value = '';
        document.getElementById('pessoa-nome-input').value = '';
        document.getElementById('pessoa-cargo-input').value = '';
        document.getElementById('pessoa-gestor-select').value = '';
        document.getElementById('pessoa-isgestor-select').value = 'false';
        document.getElementById('pessoa-areas-input').value = '';
        document.getElementById('pessoa-ativo-select').value = 'true';
        document.getElementById('btn-cancelar-edicao-pessoa').style.display = 'none';
        document.getElementById('form-pessoa-titulo').textContent = 'Cadastrar Colaborador';
    }

    function removerPessoa(id) {
        const p = Store.state.pessoas.find(x => x.id === id);
        if (!p) return;
        const subs = Store.state.pessoas.filter(x => x.gestorId === id);
        const msg = `Excluir "${p.nome}"?${subs.length > 0 ? `\n\n${subs.length} subordinado(s) ficarão sem gestor imediato.` : ''}`;
        if (!confirm(msg)) return;
        subs.forEach(s => { s.gestorId = null; });
        Store.state.pessoas = Store.state.pessoas.filter(x => x.id !== id);
        Store.salvar();
        limparFormPessoa();
        atualizarDropdownGestorModal();
        renderizarListaPessoasModal();
        App.renderizarTudo();
        App.showToast('Colaborador excluído.', 'success');
    }

    window.Modals = {
        fecharModais,
        popularSelectFases,
        atualizarAreasDoModalAcao,
        abrirModalAcao,
        renderRespTags,
        toggleResp,
        renderizarSubtarefasModal,
        adicionarSubtarefa,
        toggleSubtarefa,
        removerSubtarefa,
        toggleSubtaskComment,
        adicionarComentarioSubtarefa,
        renderizarWorkflowTab,
        solicitarRemarcacao,
        confirmarRemarcacao,
        escalonarAtraso,
        confirmarEscalonamento,
        renderizarComentariosTab,
        adicionarComentario,
        switchTab,
        salvarTarefa,
        apagarTarefaAtual,
        abrirModalConfig,
        renderizarListasConfig,
        carregarProjSetup,
        adicionarOuAtualizarProjetoConfig,
        removerP,
        adicionarAreaConfig,
        aplicarSetoresPadraoAPQP,
        removerA,
        salvarCoresCustomizadas,
        restaurarCoresOriginais,
        restaurarDadosExemplo,
        limparBaseCompleta,
        abrirModalPessoas,
        renderizarListaPessoasModal,
        atualizarDropdownGestorModal,
        salvarPessoa,
        editarPessoa,
        cancelarEdicaoPessoa,
        removerPessoa
    };
})();
