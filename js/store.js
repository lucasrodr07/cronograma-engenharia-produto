(function () {
    const STORAGE_KEY = 'cep_base_v1';
    const PREFS_KEY = 'cep_prefs_v1';

    const FASES_APQP = [
        { id: 'f1', codigo: 'F1', nome: 'Fase 1 — Planejamento', aliases: ['fase 1', 'f1', 'planejamento', 'fase 1 - planejamento'] },
        { id: 'f2', codigo: 'F2', nome: 'Fase 2 — Projeto do Produto', aliases: ['fase 2', 'f2', 'projeto do produto', 'produto', 'cad', 'dfmea'] },
        { id: 'f3', codigo: 'F3', nome: 'Fase 3 — Projeto do Processo', aliases: ['fase 3', 'f3', 'projeto do processo', 'processo', 'ferramental', 'pfmea'] },
        { id: 'tryout', codigo: 'TRY', nome: 'Tryout (T0 / T1 / T2)', aliases: ['tryout', 'try', 't0', 't1', 't2', 't3', 'tryout (t0 / t1 / t2)'] },
        { id: 'f4', codigo: 'F4', nome: 'Fase 4 — Validação (PPAP)', aliases: ['fase 4', 'f4', 'validacao', 'validação', 'ppap', 'validacao (ppap)'] },
        { id: 'f5', codigo: 'F5', nome: 'Fase 5 — SOP & Produção', aliases: ['fase 5', 'f5', 'sop', 'producao', 'produção', 'retroalimentacao'] }
    ];

    const SETORES_PADRAO_APQP = [
        'Engenharia de Produto',
        'CAD / Projeto 3D',
        'Ferramental',
        'Tryout',
        'Qualidade / PPAP',
        'Compras / Fornecedores'
    ];

    const DEFAULT_COLORS = {
        info: '#2563eb',
        suporte: '#9333ea',
        milestone: '#ea580c',
        bloqueada: '#fde047',
        futura: '#bfdbfe'
    };

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str).replace(/[&<>"']/g, m => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[m]));
    }

    function normalizarTexto(s) {
        return String(s || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();
    }

    function normalizarFaseApqp(valor) {
        if (!valor) return '';
        const norm = normalizarTexto(valor);
        for (const f of FASES_APQP) {
            if (f.id === norm || normalizarTexto(f.nome) === norm || normalizarTexto(f.codigo) === norm) {
                return f.id;
            }
            if (f.aliases.some(a => normalizarTexto(a) === norm || norm.includes(normalizarTexto(a)))) {
                return f.id;
            }
        }
        return '';
    }

    function getFaseMeta(faseId) {
        return FASES_APQP.find(f => f.id === faseId) || null;
    }

    function criarDadosExemplo() {
        const hoje = Dates.todayISO();
        const anoAtual = new Date().getFullYear();
        const anoProx = anoAtual + 1;
        const baseRef = Dates.minISO(hoje, `${anoAtual}-12-05`);
        const d = (offset) => Dates.addDays(baseRef, offset);

        const pessoas = [
            {
                id: 'P1',
                nome: 'Marcos Tavares',
                cargo: 'Gerente de Engenharia de Produto',
                gestorId: null,
                isGestor: true,
                areasResp: 'Engenharia de Produto, APQP, Aprovação de Marcos',
                ativo: true
            },
            {
                id: 'P2',
                nome: 'Patrícia Costa',
                cargo: 'Coordenadora de Projetos',
                gestorId: 'P1',
                isGestor: true,
                areasResp: 'Engenharia de Produto, Tryout, PPAP',
                ativo: true
            },
            {
                id: 'P3',
                nome: 'Rafael Mendes',
                cargo: 'Engenheiro de Produto Pleno',
                gestorId: 'P2',
                isGestor: false,
                areasResp: 'Engenharia de Produto, CAD / Projeto 3D',
                ativo: true
            },
            {
                id: 'P4',
                nome: 'Camila Rocha',
                cargo: 'Engenheira de Ferramental',
                gestorId: 'P2',
                isGestor: false,
                areasResp: 'Ferramental, Tryout',
                ativo: true
            },
            {
                id: 'P5',
                nome: 'Bruno Ferreira',
                cargo: 'Analista de Qualidade APQP',
                gestorId: 'P1',
                isGestor: false,
                areasResp: 'Qualidade / PPAP, Tryout',
                ativo: true
            },
            {
                id: 'P6',
                nome: 'Juliana Alves',
                cargo: 'Compradora de Desenvolvimento',
                gestorId: 'P1',
                isGestor: false,
                areasResp: 'Compras / Fornecedores',
                ativo: true
            }
        ];

        const projetosAnos = {
            'PROJETO ALFA': [anoAtual, anoProx],
            'PROJETO BETA': [anoAtual, anoProx],
            'PROJETO GAMA': [anoAtual]
        };

        const projetosMeta = {
            'PROJETO ALFA': { descricao: 'Conjunto Suporte Painel Frontal — Componente Polimérico' },
            'PROJETO BETA': { descricao: 'Sistema de Vedação Lateral — Perfil Elastômero' },
            'PROJETO GAMA': { descricao: 'Módulo de Fixação Interna — Estampagem & Montagem' }
        };

        const areas = {
            'PROJETO ALFA': ['Engenharia de Produto', 'Ferramental', 'Tryout', 'Qualidade / PPAP'],
            'PROJETO BETA': ['Engenharia de Produto', 'Compras / Fornecedores', 'Tryout', 'Qualidade / PPAP'],
            'PROJETO GAMA': ['Engenharia de Produto', 'Ferramental', 'Tryout']
        };

        const tarefas = [
            {
                id: 'T101',
                projeto: 'PROJETO ALFA',
                area: 'Engenharia de Produto',
                faseApqp: 'f2',
                inicio: d(-26),
                fim: d(-10),
                fimReal: d(-11),
                progresso: 100,
                status: 'informativo',
                bloqueadaPor: '',
                texto: 'Congelamento de dados 3D e DFMEA Revisão B',
                responsavel: 'Rafael Mendes',
                responsavelId: 'P3',
                subtarefas: [
                    { texto: 'Revisão de tolerâncias críticas GD&T', feita: true, comentarios: [] },
                    { texto: 'Análise de interferência em montagem virtual', feita: true, comentarios: [] },
                    { texto: 'Aprovação interna do DFMEA', feita: true, comentarios: [] }
                ],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Rafael Mendes', justificativa: 'Abertura da atividade no cronograma APQP', nivelEscalonamento: 0 }
                ],
                comentarios: [
                    { autor: 'Rafael Mendes', texto: 'Pacote 3D liberado com 1 dia de antecedência para usinagem.', dataHora: Dates.formatNowBR() }
                ]
            },
            {
                id: 'T102',
                projeto: 'PROJETO ALFA',
                area: 'Ferramental',
                faseApqp: 'f3',
                inicio: d(-9),
                fim: d(6),
                fimReal: null,
                progresso: 67,
                status: 'informativo',
                bloqueadaPor: 'T101',
                texto: 'Construção do molde de injeção 2 cavidades',
                responsavel: 'Camila Rocha',
                responsavelId: 'P4',
                subtarefas: [
                    { texto: 'Usinagem de machos e matrizes', feita: true, comentarios: [] },
                    { texto: 'Ajuste do sistema de refrigeração conformal', feita: true, comentarios: [] },
                    { texto: 'Polimento final e montagem da base', feita: false, comentarios: [] }
                ],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Camila Rocha', justificativa: 'Lançamento da etapa de ferramental', nivelEscalonamento: 0 }
                ],
                comentarios: []
            },
            {
                id: 'T103',
                projeto: 'PROJETO ALFA',
                area: 'Tryout',
                faseApqp: 'tryout',
                inicio: d(7),
                fim: d(15),
                fimReal: null,
                progresso: 0,
                status: 'suporte',
                bloqueadaPor: 'T102',
                texto: 'Tryout T0 / T1 em prensa 320T e ajuste de parâmetros',
                responsavel: 'Camila Rocha, Rafael Mendes',
                responsavelId: 'P4',
                subtarefas: [
                    { texto: 'Setup de máquina e validação de fechamento', feita: false, comentarios: [] },
                    { texto: 'Injeção de lote inicial (30 peças)', feita: false, comentarios: [] },
                    { texto: 'Relatório de empenamento e marcas de fluxo', feita: false, comentarios: [] }
                ],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Patrícia Costa', justificativa: 'Programação do primeiro tryout', nivelEscalonamento: 0 }
                ],
                comentarios: []
            },
            {
                id: 'T104',
                projeto: 'PROJETO ALFA',
                area: 'Qualidade / PPAP',
                faseApqp: 'f4',
                inicio: d(18),
                fim: d(18),
                fimReal: null,
                progresso: 0,
                status: 'milestone',
                bloqueadaPor: 'T103',
                texto: 'Marco: Submissão PPAP Nível 3 e aprovação dimensional',
                responsavel: 'Bruno Ferreira',
                responsavelId: 'P5',
                subtarefas: [],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Bruno Ferreira', justificativa: 'Marco contratual de entrega PPAP', nivelEscalonamento: 0 }
                ],
                comentarios: []
            },
            {
                id: 'T201',
                projeto: 'PROJETO BETA',
                area: 'Engenharia de Produto',
                faseApqp: 'f1',
                inicio: d(-22),
                fim: d(-14),
                fimReal: d(-10),
                progresso: 100,
                status: 'informativo',
                bloqueadaPor: '',
                texto: 'Especificação técnica de composto elastômero e requisitos',
                responsavel: 'Rafael Mendes',
                responsavelId: 'P3',
                subtarefas: [],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Rafael Mendes', justificativa: 'Início Fase 1 APQP', nivelEscalonamento: 0 }
                ],
                comentarios: [
                    { autor: 'Rafael Mendes', texto: 'Concluído com 4 dias de atraso aguardando laudo de laboratório.', dataHora: Dates.formatNowBR() }
                ]
            },
            {
                id: 'T202',
                projeto: 'PROJETO BETA',
                area: 'Compras / Fornecedores',
                faseApqp: 'f3',
                inicio: d(-12),
                fim: d(-2),
                fimReal: null,
                progresso: 50,
                status: 'suporte',
                bloqueadaPor: '',
                texto: 'Homologação de matéria-prima e entrega de insertos metálicos',
                responsavel: 'Patrícia Costa',
                responsavelId: 'P2',
                subtarefas: [
                    { texto: 'Validação de certificado de composição', feita: true, comentarios: [] },
                    { texto: 'Recebimento de lote piloto para tryout', feita: false, comentarios: [{ autor: 'Juliana Alves', texto: 'Fornecedor confirmou embarque expresso.', dataHora: Dates.formatNowBR() }] }
                ],
                nivelEscalonamento: 1,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Juliana Alves', justificativa: 'Lançamento da compra de lote piloto', nivelEscalonamento: 0 },
                    { tipo: 'escalonamento', dataHora: Dates.formatNowBR(), autor: 'Juliana Alves', justificativa: 'Atraso no desembaraço aduaneiro dos insertos', novaData: Dates.formatBR(d(-2)), novoResponsavel: 'Patrícia Costa', nivelEscalonamento: 1 }
                ],
                comentarios: [
                    { autor: 'Patrícia Costa', texto: 'Acompanhamento diário com logística para liberar o Tryout T1.', dataHora: Dates.formatNowBR() }
                ]
            },
            {
                id: 'T203',
                projeto: 'PROJETO BETA',
                area: 'Tryout',
                faseApqp: 'tryout',
                inicio: d(1),
                fim: d(11),
                fimReal: null,
                progresso: 20,
                status: 'informativo',
                bloqueadaPor: 'T202',
                texto: 'Tryout T1 extrusão contínua e teste de estanqueidade',
                responsavel: 'Camila Rocha, Bruno Ferreira',
                responsavelId: 'P4',
                subtarefas: [],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Camila Rocha', justificativa: 'Planejamento Tryout T1', nivelEscalonamento: 0 }
                ],
                comentarios: []
            },
            {
                id: 'T204',
                projeto: 'PROJETO BETA',
                area: 'Qualidade / PPAP',
                faseApqp: 'f5',
                inicio: d(24),
                fim: d(24),
                fimReal: null,
                progresso: 0,
                status: 'milestone',
                bloqueadaPor: 'T203',
                texto: 'Marco: Liberação SOP — Run at Rate 300 pçs/turno',
                responsavel: 'Marcos Tavares',
                responsavelId: 'P1',
                subtarefas: [],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Marcos Tavares', justificativa: 'Marco de entrada em produção seriada', nivelEscalonamento: 0 }
                ],
                comentarios: []
            },
            {
                id: 'T301',
                projeto: 'PROJETO GAMA',
                area: 'Engenharia de Produto',
                faseApqp: 'f2',
                inicio: d(-5),
                fim: d(8),
                fimReal: null,
                progresso: 55,
                status: 'informativo',
                bloqueadaPor: '',
                texto: 'Simulação estrutural FEA e revisão de espessura de chapa',
                responsavel: 'Rafael Mendes',
                responsavelId: 'P3',
                subtarefas: [
                    { texto: 'Malha de elementos finitos', feita: true, comentarios: [] },
                    { texto: 'Validação de esforço de vibração', feita: false, comentarios: [] }
                ],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Rafael Mendes', justificativa: 'Criação da atividade', nivelEscalonamento: 0 }
                ],
                comentarios: []
            },
            {
                id: 'T302',
                projeto: 'PROJETO GAMA',
                area: 'Tryout',
                faseApqp: 'tryout',
                inicio: d(12),
                fim: d(20),
                fimReal: null,
                progresso: 0,
                status: 'informativo',
                bloqueadaPor: 'T301',
                texto: 'Tryout T2 estamparia progressiva e relatório CMM',
                responsavel: 'Camila Rocha',
                responsavelId: 'P4',
                subtarefas: [],
                nivelEscalonamento: 0,
                workflowLog: [
                    { tipo: 'criacao', dataHora: Dates.formatNowBR(), autor: 'Camila Rocha', justificativa: 'Planejamento Tryout T2', nivelEscalonamento: 0 }
                ],
                comentarios: []
            }
        ];

        return {
            settings: {
                projetosAnos,
                projetosMeta,
                areas,
                cores: { ...DEFAULT_COLORS }
            },
            tarefas,
            pessoas
        };
    }

    const state = {
        settings: {
            projetosAnos: {},
            projetosMeta: {},
            areas: {},
            cores: { ...DEFAULT_COLORS }
        },
        tarefas: [],
        pessoas: []
    };

    function carregar() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.settings && Array.isArray(parsed.tarefas)) {
                    state.settings = {
                        projetosAnos: parsed.settings.projetosAnos || {},
                        projetosMeta: parsed.settings.projetosMeta || {},
                        areas: parsed.settings.areas || {},
                        cores: { ...DEFAULT_COLORS, ...(parsed.settings.cores || {}) }
                    };
                    state.tarefas = parsed.tarefas || [];
                    state.pessoas = Array.isArray(parsed.pessoas) ? parsed.pessoas : [];
                    garantirIntegridade(false);
                    return;
                }
            }
        } catch (err) {
            console.warn('Falha ao ler base local, carregando dados iniciais:', err);
        }

        const exemplo = criarDadosExemplo();
        state.settings = exemplo.settings;
        state.tarefas = exemplo.tarefas;
        state.pessoas = exemplo.pessoas;
        garantirIntegridade(true);
    }

    function salvar() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                settings: state.settings,
                tarefas: state.tarefas,
                pessoas: state.pessoas,
                updatedAt: new Date().toISOString()
            }));
            const pill = document.getElementById('sync-status');
            const lbl = document.getElementById('sync-label');
            if (pill && lbl) {
                pill.classList.add('saving');
                lbl.textContent = 'Salvo agora';
                clearTimeout(window._saveFeedbackTimer);
                window._saveFeedbackTimer = setTimeout(() => {
                    pill.classList.remove('saving');
                    lbl.textContent = 'Salvo localmente';
                }, 1300);
            }
        } catch (err) {
            console.error('Erro ao gravar no localStorage:', err);
        }
    }

    function garantirIntegridade(persist = true) {
        const anosMap = state.settings.projetosAnos;
        const areasMap = state.settings.areas;
        if (!state.settings.projetosMeta) state.settings.projetosMeta = {};

        state.tarefas.forEach(t => {
            if (!t.id) t.id = 'T' + Date.now() + Math.floor(Math.random() * 1000);
            if (!t.projeto) t.projeto = 'SEM PROJETO';
            if (!t.area) t.area = 'Geral';
            if (!anosMap[t.projeto]) anosMap[t.projeto] = [];
            if (!areasMap[t.projeto]) areasMap[t.projeto] = [];

            const dIn = Dates.parseISO(t.inicio);
            const dFim = Dates.parseISO(t.fim);
            const dReal = Dates.parseISO(t.fimReal);
            const maxD = (dReal && dFim && dReal > dFim) ? dReal : (dFim || dIn);

            if (dIn && maxD) {
                for (let y = dIn.getFullYear(); y <= maxD.getFullYear(); y++) {
                    if (!anosMap[t.projeto].includes(y)) anosMap[t.projeto].push(y);
                }
                anosMap[t.projeto].sort((a, b) => a - b);
            }
            if (t.area && !areasMap[t.projeto].includes(t.area)) {
                areasMap[t.projeto].push(t.area);
                areasMap[t.projeto].sort();
            }

            t.progresso = Math.max(0, Math.min(100, Number(t.progresso) || 0));
            t.status = (!t.status || t.status === 'operacional') ? 'informativo' : t.status;
            t.faseApqp = normalizarFaseApqp(t.faseApqp || '');
            t.nivelEscalonamento = Number(t.nivelEscalonamento ?? t.nivelEscalonamiento ?? 0) || 0;
            if (!Array.isArray(t.subtarefas)) t.subtarefas = [];
            t.subtarefas.forEach(st => {
                if (!Array.isArray(st.comentarios)) st.comentarios = [];
            });
            if (!Array.isArray(t.comentarios)) t.comentarios = [];
            if (!Array.isArray(t.workflowLog)) t.workflowLog = [];
        });

        if (persist) salvar();
    }

    function getPrefs() {
        try {
            return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
        } catch {
            return {};
        }
    }

    function savePrefs(patch) {
        const atual = getPrefs();
        const next = { ...atual, ...patch };
        try {
            localStorage.setItem(PREFS_KEY, JSON.stringify(next));
        } catch {
            // Ignora indisponibilidade de storage
        }
        return next;
    }

    function isAtrasada(t) {
        const hoje = Dates.todayISO();
        if (t.fimReal && (t.progresso || 0) === 100) {
            return t.fimReal > t.fim;
        }
        return t.fim < hoje && (t.progresso || 0) < 100;
    }

    function isBloqueada(t) {
        if (!t.bloqueadaPor || (t.progresso || 0) >= 100) return false;
        const pred = state.tarefas.find(x => x.id === t.bloqueadaPor);
        return Boolean(pred && (pred.progresso || 0) < 100);
    }

    function isFutura(t) {
        if (isBloqueada(t)) return false;
        return t.inicio > Dates.todayISO() && (t.progresso || 0) === 0;
    }

    function getProjetosDoAno(ano) {
        const lista = [];
        for (const p of Object.keys(state.settings.projetosAnos)) {
            const anos = state.settings.projetosAnos[p] || [];
            if (anos.includes(ano)) lista.push(p);
        }
        return lista.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    }

    function getAnosDisponiveis() {
        const anos = new Set();
        const anoAtual = new Date().getFullYear();
        for (let y = Math.min(2025, anoAtual - 1); y <= Math.max(2032, anoAtual + 5); y++) {
            anos.add(y);
        }
        Object.values(state.settings.projetosAnos).forEach(arr => {
            (arr || []).forEach(y => { if (Number.isInteger(y)) anos.add(y); });
        });
        return Array.from(anos).sort((a, b) => a - b);
    }

    function restaurarExemplos() {
        const ex = criarDadosExemplo();
        state.settings = ex.settings;
        state.tarefas = ex.tarefas;
        state.pessoas = ex.pessoas;
        garantirIntegridade(true);
    }

    function limparTudo() {
        state.settings = {
            projetosAnos: {},
            projetosMeta: {},
            areas: {},
            cores: { ...DEFAULT_COLORS }
        };
        state.tarefas = [];
        state.pessoas = [];
        salvar();
    }

    function substituirBase(novaBase) {
        state.settings = {
            projetosAnos: novaBase.settings?.projetosAnos || {},
            projetosMeta: novaBase.settings?.projetosMeta || {},
            areas: novaBase.settings?.areas || {},
            cores: { ...DEFAULT_COLORS, ...(novaBase.settings?.cores || state.settings.cores || {}) }
        };
        state.tarefas = Array.isArray(novaBase.tarefas) ? novaBase.tarefas : [];
        state.pessoas = Array.isArray(novaBase.pessoas) ? novaBase.pessoas : [];
        garantirIntegridade(true);
    }

    function mesclarBase(novaBase) {
        if (novaBase.settings?.projetosAnos) {
            for (const [p, anos] of Object.entries(novaBase.settings.projetosAnos)) {
                const atuais = state.settings.projetosAnos[p] || [];
                state.settings.projetosAnos[p] = Array.from(new Set([...atuais, ...anos])).sort((a, b) => a - b);
            }
        }
        if (novaBase.settings?.projetosMeta) {
            state.settings.projetosMeta = { ...state.settings.projetosMeta, ...novaBase.settings.projetosMeta };
        }
        if (novaBase.settings?.areas) {
            for (const [p, setores] of Object.entries(novaBase.settings.areas)) {
                const atuais = state.settings.areas[p] || [];
                state.settings.areas[p] = Array.from(new Set([...atuais, ...setores])).sort();
            }
        }
        if (Array.isArray(novaBase.pessoas)) {
            novaBase.pessoas.forEach(np => {
                const idx = state.pessoas.findIndex(x => x.id === np.id || normalizarTexto(x.nome) === normalizarTexto(np.nome));
                if (idx >= 0) state.pessoas[idx] = { ...state.pessoas[idx], ...np };
                else state.pessoas.push(np);
            });
        }
        if (Array.isArray(novaBase.tarefas)) {
            novaBase.tarefas.forEach(nt => {
                const idx = state.tarefas.findIndex(x => x.id === nt.id);
                if (idx >= 0) state.tarefas[idx] = { ...state.tarefas[idx], ...nt };
                else state.tarefas.push(nt);
            });
        }
        garantirIntegridade(true);
    }

    window.Store = {
        FASES_APQP,
        SETORES_PADRAO_APQP,
        DEFAULT_COLORS,
        state,
        escapeHtml,
        normalizarTexto,
        normalizarFaseApqp,
        getFaseMeta,
        carregar,
        salvar,
        garantirIntegridade,
        getPrefs,
        savePrefs,
        isAtrasada,
        isBloqueada,
        isFutura,
        getProjetosDoAno,
        getAnosDisponiveis,
        restaurarExemplos,
        limparTudo,
        substituirBase,
        mesclarBase
    };
})();
