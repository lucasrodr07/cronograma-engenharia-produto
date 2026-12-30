(function () {
    let parsedImportBuffer = null;

    function statusParaLabel(status) {
        if (status === 'suporte') return 'Suporte / Atenção';
        if (status === 'milestone') return 'Milestone';
        return 'Informativo';
    }

    function labelParaStatus(val) {
        const n = Store.normalizarTexto(val);
        if (!n) return 'informativo';
        if (n.includes('suporte') || n.includes('atencao')) return 'suporte';
        if (n.includes('milestone') || n.includes('marco')) return 'milestone';
        if (n.includes('info') || n.includes('normal') || n.includes('operacional')) return 'informativo';
        return null;
    }

    function serializarChecklist(subs) {
        if (!Array.isArray(subs) || subs.length === 0) return '';
        return subs.map(s => `${s.feita ? '[x]' : '[ ]'} ${s.texto}`).join(' | ');
    }

    function deserializarChecklist(str) {
        if (!str || !String(str).trim()) return [];
        return String(str).split('|').map(item => item.trim()).filter(Boolean).map(item => {
            const m = item.match(/^\[(x|X| )\]\s*(.*)$/);
            if (m) {
                return { texto: m[2].trim(), feita: m[1].toLowerCase() === 'x', comentarios: [] };
            }
            return { texto: item, feita: false, comentarios: [] };
        }).filter(s => s.texto);
    }

    function serializarComentarios(coms) {
        if (!Array.isArray(coms) || coms.length === 0) return '';
        return coms.map(c => `${c.autor || 'Equipe'} (${c.dataHora || ''}): ${c.texto}`).join(' | ');
    }

    function deserializarComentarios(str) {
        if (!str || !String(str).trim()) return [];
        return String(str).split('|').map(item => item.trim()).filter(Boolean).map(item => {
            const m = item.match(/^(.+?)\s*\(([^)]*)\):\s*(.*)$/);
            if (m) return { autor: m[1].trim(), dataHora: m[2].trim(), texto: m[3].trim() };
            return { autor: 'Importado', dataHora: Dates.formatNowBR(), texto: item };
        }).filter(c => c.texto);
    }

    function gerarWorkbook(dadosBase) {
        if (typeof XLSX === 'undefined') {
            App.showToast('Biblioteca Excel não carregada.');
            return null;
        }

        const wb = XLSX.utils.book_new();

        // Aba 1: Atividades
        const rowsAtividades = dadosBase.tarefas.map(t => {
            const fase = Store.getFaseMeta(t.faseApqp);
            return {
                'ID': t.id,
                'Projeto': t.projeto,
                'Setor': t.area,
                'Fase APQP': fase ? fase.nome : '',
                'Atividade': t.texto,
                'Responsavel': t.responsavel || '',
                'Inicio Planejado': t.inicio || '',
                'Fim Planejado': t.fim || '',
                'Conclusao Real': t.fimReal || '',
                'Progresso (%)': Number(t.progresso) || 0,
                'Status': statusParaLabel(t.status),
                'Dependencia (ID)': t.bloqueadaPor || '',
                'Nivel Escalonamento': Number(t.nivelEscalonamento) || 0,
                'Checklist': serializarChecklist(t.subtarefas),
                'Comentarios': serializarComentarios(t.comentarios),
                'Historico Workflow': (t.workflowLog && t.workflowLog.length) ? JSON.stringify(t.workflowLog) : ''
            };
        });

        const headersAtiv = [
            'ID', 'Projeto', 'Setor', 'Fase APQP', 'Atividade', 'Responsavel',
            'Inicio Planejado', 'Fim Planejado', 'Conclusao Real', 'Progresso (%)',
            'Status', 'Dependencia (ID)', 'Nivel Escalonamento', 'Checklist',
            'Comentarios', 'Historico Workflow'
        ];
        const wsAtiv = XLSX.utils.json_to_sheet(rowsAtividades, { header: headersAtiv });
        wsAtiv['!cols'] = [
            { wch: 12 }, { wch: 18 }, { wch: 22 }, { wch: 28 }, { wch: 44 }, { wch: 24 },
            { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 13 },
            { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 42 },
            { wch: 40 }, { wch: 36 }
        ];
        wsAtiv['!autofilter'] = { ref: `A1:P${Math.max(1, rowsAtividades.length + 1)}` };
        XLSX.utils.book_append_sheet(wb, wsAtiv, 'Atividades');

        // Aba 2: Projetos
        const projsOrdenados = Object.keys(dadosBase.settings.projetosAnos || {}).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const rowsProjetos = projsOrdenados.map(p => {
            const anos = dadosBase.settings.projetosAnos[p] || [];
            const setores = dadosBase.settings.areas?.[p] || [];
            const desc = dadosBase.settings.projetosMeta?.[p]?.descricao || '';
            return {
                'Projeto': p,
                'Ano Inicio': anos.length ? Math.min(...anos) : new Date().getFullYear(),
                'Ano Fim': anos.length ? Math.max(...anos) : new Date().getFullYear(),
                'Setores': setores.join('; '),
                'Escopo / Descricao': desc
            };
        });
        const wsProj = XLSX.utils.json_to_sheet(rowsProjetos, {
            header: ['Projeto', 'Ano Inicio', 'Ano Fim', 'Setores', 'Escopo / Descricao']
        });
        wsProj['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 12 }, { wch: 48 }, { wch: 44 }];
        wsProj['!autofilter'] = { ref: `A1:E${Math.max(1, rowsProjetos.length + 1)}` };
        XLSX.utils.book_append_sheet(wb, wsProj, 'Projetos');

        // Aba 3: Pessoas
        const rowsPessoas = (dadosBase.pessoas || []).map(p => {
            const gestor = p.gestorId ? dadosBase.pessoas.find(g => g.id === p.gestorId) : null;
            return {
                'ID': p.id,
                'Nome': p.nome,
                'Cargo': p.cargo || '',
                'Gestor Direto': gestor ? gestor.nome : '',
                'Eh Gestor': p.isGestor ? 'Sim' : 'Não',
                'Areas': p.areasResp || '',
                'Ativo': p.ativo === false ? 'Não' : 'Sim'
            };
        });
        const wsPes = XLSX.utils.json_to_sheet(rowsPessoas, {
            header: ['ID', 'Nome', 'Cargo', 'Gestor Direto', 'Eh Gestor', 'Areas', 'Ativo']
        });
        wsPes['!cols'] = [{ wch: 12 }, { wch: 24 }, { wch: 28 }, { wch: 22 }, { wch: 11 }, { wch: 34 }, { wch: 10 }];
        wsPes['!autofilter'] = { ref: `A1:G${Math.max(1, rowsPessoas.length + 1)}` };
        XLSX.utils.book_append_sheet(wb, wsPes, 'Pessoas');

        // Aba 4: Resumo (somente leitura / gerencial)
        const total = dadosBase.tarefas.length;
        const concluidas = dadosBase.tarefas.filter(t => (t.progresso || 0) >= 100).length;
        const atrasadas = dadosBase.tarefas.filter(t => Store.isAtrasada(t)).length;
        const marcos = dadosBase.tarefas.filter(t => t.status === 'milestone').length;
        const progMedio = total ? Math.round(dadosBase.tarefas.reduce((a, t) => a + (t.progresso || 0), 0) / total) : 0;

        const resumoRows = [
            { 'Indicador': 'Exportado em', 'Valor': Dates.formatNowBR() },
            { 'Indicador': 'Total de Projetos', 'Valor': projsOrdenados.length },
            { 'Indicador': 'Total de Atividades', 'Valor': total },
            { 'Indicador': 'Atividades Concluídas', 'Valor': concluidas },
            { 'Indicador': 'Progresso Médio (%)', 'Valor': `${progMedio}%` },
            { 'Indicador': 'Atividades em Atraso', 'Valor': atrasadas },
            { 'Indicador': 'Marcos (Milestones)', 'Valor': marcos },
            { 'Indicador': 'Colaboradores Cadastrados', 'Valor': (dadosBase.pessoas || []).length }
        ];
        const wsResumo = XLSX.utils.json_to_sheet(resumoRows, { header: ['Indicador', 'Valor'] });
        wsResumo['!cols'] = [{ wch: 28 }, { wch: 24 }];
        XLSX.utils.book_append_sheet(wb, wsResumo, 'Resumo');

        return wb;
    }

    function exportarExcel() {
        const wb = gerarWorkbook(Store.state);
        if (!wb) return;
        const nome = `cronograma_engenharia_produto_${Dates.formatFileStamp()}.xlsx`;
        XLSX.writeFile(wb, nome);
        App.showToast(`Planilha "${nome}" exportada com sucesso.`, 'success');
    }

    function baixarModeloExcel() {
        const ano = new Date().getFullYear();
        const hoje = Dates.todayISO();
        const modelo = {
            settings: {
                projetosAnos: { 'PROJETO EXEMPLO': [ano] },
                projetosMeta: { 'PROJETO EXEMPLO': { descricao: 'Componente Genérico — Exemplo de Preenchimento' } },
                areas: { 'PROJETO EXEMPLO': ['Engenharia de Produto', 'Ferramental', 'Tryout', 'Qualidade / PPAP'] }
            },
            pessoas: [
                { id: 'P1', nome: 'Gestor Exemplo', cargo: 'Gerente de Engenharia de Produto', gestorId: null, isGestor: true, areasResp: 'Engenharia de Produto', ativo: true },
                { id: 'P2', nome: 'Engenheiro Exemplo', cargo: 'Engenheiro de Produto', gestorId: 'P1', isGestor: false, areasResp: 'Engenharia de Produto, Tryout', ativo: true }
            ],
            tarefas: [
                {
                    id: 'T1',
                    projeto: 'PROJETO EXEMPLO',
                    area: 'Engenharia de Produto',
                    faseApqp: 'f2',
                    texto: 'Liberação de desenho 3D e DFMEA',
                    responsavel: 'Engenheiro Exemplo',
                    inicio: hoje,
                    fim: Dates.addDays(hoje, 10),
                    fimReal: '',
                    progresso: 50,
                    status: 'informativo',
                    bloqueadaPor: '',
                    nivelEscalonamento: 0,
                    subtarefas: [
                        { texto: 'Revisão dimensional', feita: true, comentarios: [] },
                        { texto: 'Aprovação interna', feita: false, comentarios: [] }
                    ],
                    comentarios: [],
                    workflowLog: []
                },
                {
                    id: 'T2',
                    projeto: 'PROJETO EXEMPLO',
                    area: 'Tryout',
                    faseApqp: 'tryout',
                    texto: 'Tryout T1 — Validação inicial em máquina',
                    responsavel: 'Engenheiro Exemplo',
                    inicio: Dates.addDays(hoje, 12),
                    fim: Dates.addDays(hoje, 18),
                    fimReal: '',
                    progresso: 0,
                    status: 'milestone',
                    bloqueadaPor: 'T1',
                    nivelEscalonamento: 0,
                    subtarefas: [],
                    comentarios: [],
                    workflowLog: []
                }
            ]
        };

        const wb = gerarWorkbook(modelo);
        if (!wb) return;
        XLSX.writeFile(wb, 'modelo_cronograma_engenharia_produto.xlsx');
        App.showToast('Planilha modelo (.xlsx) baixada.', 'success');
    }

    function abrirModalImportacao() {
        parsedImportBuffer = null;
        const inp = document.getElementById('import-excel-file');
        if (inp) inp.value = '';
        const preview = document.getElementById('excel-validation-result');
        if (preview) { preview.hidden = true; preview.innerHTML = ''; }
        const btnConfirm = document.getElementById('btn-confirmar-import-excel');
        if (btnConfirm) btnConfirm.disabled = true;
        document.getElementById('modal-import-excel').style.display = 'flex';
    }

    function initDropzone() {
        const dz = document.getElementById('excel-dropzone');
        if (!dz || dz.dataset.bound) return;
        dz.dataset.bound = '1';

        ['dragenter', 'dragover'].forEach(ev => {
            dz.addEventListener(ev, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dz.classList.add('dragover');
            });
        });
        ['dragleave', 'drop'].forEach(ev => {
            dz.addEventListener(ev, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dz.classList.remove('dragover');
            });
        });
        dz.addEventListener('drop', (e) => {
            const file = e.dataTransfer?.files?.[0];
            if (file) processarArquivoExcel(file);
        });
    }

    function onArquivoSelecionado(event) {
        const file = event.target?.files?.[0];
        if (!file) return;
        processarArquivoExcel(file);
    }

    function encontrarAba(wb, nomesAlvo) {
        const normAlvos = nomesAlvo.map(Store.normalizarTexto);
        for (const sheetName of wb.SheetNames) {
            if (normAlvos.includes(Store.normalizarTexto(sheetName))) return sheetName;
        }
        return null;
    }

    function mapearLinhaNormalizada(row) {
        const out = {};
        Object.keys(row).forEach(k => {
            out[Store.normalizarTexto(k)] = row[k];
        });
        return out;
    }

    function getCampo(rowNorm, aliases) {
        for (const a of aliases) {
            const key = Store.normalizarTexto(a);
            if (rowNorm[key] !== undefined && rowNorm[key] !== null && String(rowNorm[key]).trim() !== '') {
                return rowNorm[key];
            }
        }
        return '';
    }

    function parseBoolPT(val, padrao = true) {
        if (val === '' || val === null || val === undefined) return padrao;
        const n = Store.normalizarTexto(val);
        if (['nao', 'false', '0', 'inativo', 'no', 'n'].includes(n)) return false;
        if (['sim', 'true', '1', 'ativo', 'yes', 's'].includes(n)) return true;
        return padrao;
    }

    function processarArquivoExcel(file) {
        const extOk = /\.(xlsx|xls)$/i.test(file.name);
        if (!extOk) {
            renderResultadoValidacao({
                valido: false,
                arquivo: file.name,
                erros: ['Formato inválido. Selecione um arquivo Excel com extensão .xlsx ou .xls.'],
                avisos: [],
                resumo: { projetos: 0, atividades: 0, pessoas: 0 }
            });
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array', cellDates: false });
                const resultado = validarEConverterWorkbook(wb, file.name);
                parsedImportBuffer = resultado.valido ? resultado.base : null;
                renderResultadoValidacao(resultado);
            } catch (err) {
                parsedImportBuffer = null;
                renderResultadoValidacao({
                    valido: false,
                    arquivo: file.name,
                    erros: ['Não foi possível ler o arquivo Excel. Verifique se ele não está corrompido ou protegido por senha.'],
                    avisos: [],
                    resumo: { projetos: 0, atividades: 0, pessoas: 0 }
                });
            }
        };
        reader.readAsArrayBuffer(file);
    }

    function validarEConverterWorkbook(wb, fileName) {
        const erros = [];
        const avisos = [];
        const projetosAnos = {};
        const projetosMeta = {};
        const areas = {};
        const pessoas = [];
        const tarefas = [];

        let abaAtiv = encontrarAba(wb, ['Atividades', 'Acoes', 'Cronograma', 'Tarefas']);
        if (!abaAtiv && wb.SheetNames.length === 1) {
            abaAtiv = wb.SheetNames[0];
            avisos.push(`Aba "Atividades" não encontrada pelo nome; utilizando a aba única "${abaAtiv}".`);
        }

        if (!abaAtiv) {
            erros.push('Aba obrigatória "Atividades" não encontrada na planilha.');
            return { valido: false, arquivo: fileName, erros, avisos, resumo: { projetos: 0, atividades: 0, pessoas: 0 } };
        }

        // 1. Ler aba Projetos (opcional)
        const abaProj = encontrarAba(wb, ['Projetos']);
        if (abaProj) {
            const rowsProj = XLSX.utils.sheet_to_json(wb.Sheets[abaProj], { defval: '' });
            rowsProj.forEach((r, idx) => {
                const rn = mapearLinhaNormalizada(r);
                const nome = String(getCampo(rn, ['Projeto', 'Nome', 'Codigo'])).toUpperCase().trim();
                if (!nome) return;
                const anoIni = parseInt(getCampo(rn, ['Ano Inicio', 'Inicio']), 10) || new Date().getFullYear();
                const anoFim = parseInt(getCampo(rn, ['Ano Fim', 'Fim']), 10) || anoIni;
                if (anoFim < anoIni) {
                    erros.push(`Aba Projetos, linha ${idx + 2}: Ano Fim (${anoFim}) menor que Ano Início (${anoIni}).`);
                    return;
                }
                projetosAnos[nome] = [];
                for (let y = anoIni; y <= anoFim; y++) projetosAnos[nome].push(y);

                const setoresRaw = String(getCampo(rn, ['Setores', 'Areas', 'Frentes']));
                areas[nome] = setoresRaw
                    ? setoresRaw.split(/[;,]/).map(s => s.trim()).filter(Boolean)
                    : [];

                const desc = String(getCampo(rn, ['Escopo / Descricao', 'Descricao', 'Escopo'])).trim();
                if (desc) projetosMeta[nome] = { descricao: desc };
            });
        } else {
            avisos.push('Aba "Projetos" não encontrada; os projetos e setores serão montados automaticamente a partir da aba Atividades.');
        }

        // 2. Ler aba Pessoas (opcional)
        const abaPes = encontrarAba(wb, ['Pessoas', 'Equipe', 'Colaboradores']);
        const gestorPendente = [];
        if (abaPes) {
            const rowsPes = XLSX.utils.sheet_to_json(wb.Sheets[abaPes], { defval: '' });
            rowsPes.forEach((r, idx) => {
                const rn = mapearLinhaNormalizada(r);
                const nome = String(getCampo(rn, ['Nome', 'Colaborador'])).trim();
                if (!nome) return;
                const id = String(getCampo(rn, ['ID'])).trim() || `P_IMP_${idx + 1}`;
                const cargo = String(getCampo(rn, ['Cargo', 'Funcao'])).trim();
                const gestorNome = String(getCampo(rn, ['Gestor Direto', 'Gestor', 'Responde para'])).trim();
                const isGestor = parseBoolPT(getCampo(rn, ['Eh Gestor', 'Gestor?', 'E Gestor']), false);
                const areasResp = String(getCampo(rn, ['Areas', 'Areas de Atuacao', 'Setores'])).trim();
                const ativo = parseBoolPT(getCampo(rn, ['Ativo', 'Status']), true);

                pessoas.push({ id, nome, cargo, gestorId: null, isGestor, areasResp, ativo });
                if (gestorNome) gestorPendente.push({ id, gestorNome });
            });

            const modeAtual = document.querySelector('input[name="import-mode"]:checked')?.value || 'replace';
            const poolPessoas = modeAtual === 'merge' ? [...pessoas, ...Store.state.pessoas] : pessoas;

            gestorPendente.forEach(item => {
                const p = pessoas.find(x => x.id === item.id);
                const alvo = Store.normalizarTexto(item.gestorNome);
                const g = poolPessoas.find(x => Store.normalizarTexto(x.nome) === alvo || Store.normalizarTexto(x.id) === alvo);
                if (p && g && g.id !== p.id) p.gestorId = g.id;
                else if (p) avisos.push(`Colaborador "${p.nome}": gestor "${item.gestorNome}" não localizado na aba Pessoas.`);
            });
        }

        // 3. Ler aba Atividades (obrigatória)
        const rowsAtiv = XLSX.utils.sheet_to_json(wb.Sheets[abaAtiv], { defval: '' });
        if (rowsAtiv.length === 0) {
            erros.push(`A aba "${abaAtiv}" não possui nenhuma linha de atividade.`);
            return { valido: false, arquivo: fileName, erros, avisos, resumo: { projetos: Object.keys(projetosAnos).length, atividades: 0, pessoas: pessoas.length } };
        }

        // Validar cabeçalhos mínimos presentes na primeira linha
        const firstNorm = mapearLinhaNormalizada(rowsAtiv[0]);
        const keys = Object.keys(firstNorm);
        const temCol = (aliases) => aliases.some(a => keys.includes(Store.normalizarTexto(a)));
        if (!temCol(['Projeto'])) erros.push('Coluna obrigatória ausente na aba Atividades: "Projeto".');
        if (!temCol(['Atividade', 'Acao', 'Descricao'])) erros.push('Coluna obrigatória ausente na aba Atividades: "Atividade".');
        if (!temCol(['Inicio Planejado', 'Inicio'])) erros.push('Coluna obrigatória ausente na aba Atividades: "Inicio Planejado".');
        if (!temCol(['Fim Planejado', 'Fim'])) erros.push('Coluna obrigatória ausente na aba Atividades: "Fim Planejado".');

        if (erros.length > 0) {
            return { valido: false, arquivo: fileName, erros, avisos, resumo: { projetos: Object.keys(projetosAnos).length, atividades: 0, pessoas: pessoas.length } };
        }

        const idsVistos = new Set();

        rowsAtiv.forEach((r, idx) => {
            const linhaNum = idx + 2;
            const rn = mapearLinhaNormalizada(r);
            const projeto = String(getCampo(rn, ['Projeto'])).toUpperCase().trim();
            const setor = String(getCampo(rn, ['Setor', 'Area', 'Frente'])).trim() || 'Geral';
            const texto = String(getCampo(rn, ['Atividade', 'Acao', 'Descricao'])).trim();
            const rawIni = getCampo(rn, ['Inicio Planejado', 'Inicio']);
            const rawFim = getCampo(rn, ['Fim Planejado', 'Fim']);

            // Linha totalmente em branco
            if (!projeto && !texto && !rawIni && !rawFim) return;

            if (!projeto) erros.push(`Linha ${linhaNum}: campo "Projeto" está vazio.`);
            if (!texto) erros.push(`Linha ${linhaNum}: campo "Atividade" está vazio.`);

            const inicio = Dates.parseFlexibleDate(rawIni);
            const fim = Dates.parseFlexibleDate(rawFim);
            if (!inicio) erros.push(`Linha ${linhaNum}: "Inicio Planejado" inválido ("${rawIni}"). Use AAAA-MM-DD ou DD/MM/AAAA.`);
            if (!fim) erros.push(`Linha ${linhaNum}: "Fim Planejado" inválido ("${rawFim}"). Use AAAA-MM-DD ou DD/MM/AAAA.`);
            if (inicio && fim && fim < inicio) {
                erros.push(`Linha ${linhaNum}: "Fim Planejado" (${fim}) é anterior ao "Inicio Planejado" (${inicio}).`);
            }

            const rawFimReal = getCampo(rn, ['Conclusao Real', 'Fim Real']);
            let fimReal = null;
            if (rawFimReal !== '') {
                fimReal = Dates.parseFlexibleDate(rawFimReal);
                if (!fimReal) erros.push(`Linha ${linhaNum}: "Conclusao Real" inválida ("${rawFimReal}").`);
            }

            const rawProg = getCampo(rn, ['Progresso (%)', 'Progresso', '%']);
            let progresso = 0;
            if (rawProg !== '') {
                const limpo = String(rawProg).replace('%', '').replace(',', '.').trim();
                const num = Number(limpo);
                if (isNaN(num) || num < 0 || num > 100) {
                    erros.push(`Linha ${linhaNum}: "Progresso (%)" deve estar entre 0 e 100 (valor encontrado: "${rawProg}").`);
                } else {
                    progresso = Math.round(num);
                }
            }

            const rawStatus = getCampo(rn, ['Status', 'Classificacao']);
            const status = labelParaStatus(rawStatus);
            if (!status) {
                erros.push(`Linha ${linhaNum}: Status "${rawStatus}" inválido. Use Informativo, Suporte / Atenção ou Milestone.`);
            }

            const rawFase = String(getCampo(rn, ['Fase APQP', 'Fase', 'APQP'])).trim();
            const faseApqp = Store.normalizarFaseApqp(rawFase);
            if (rawFase && !faseApqp) {
                avisos.push(`Linha ${linhaNum}: Fase APQP "${rawFase}" não reconhecida e deixada sem fase.`);
            }

            let id = String(getCampo(rn, ['ID'])).trim() || `T_IMP_${Date.now()}_${idx + 1}`;
            if (idsVistos.has(id)) {
                const novoId = `${id}_${idx + 1}`;
                avisos.push(`Linha ${linhaNum}: ID duplicado "${id}" ajustado automaticamente para "${novoId}".`);
                id = novoId;
            }
            idsVistos.add(id);

            const bloqueadaPor = String(getCampo(rn, ['Dependencia (ID)', 'Dependencia', 'Bloqueada por'])).trim();
            if (bloqueadaPor && bloqueadaPor === id) {
                erros.push(`Linha ${linhaNum}: atividade "${id}" não pode depender de si mesma.`);
            }

            const responsavel = String(getCampo(rn, ['Responsavel', 'Responsaveis'])).trim();
            const pessoaMatch = responsavel
                ? pessoas.find(p => Store.normalizarTexto(p.nome) === Store.normalizarTexto(responsavel.split(',')[0]))
                : null;

            const nivelEsc = Math.max(0, parseInt(getCampo(rn, ['Nivel Escalonamento', 'Escalonamento']), 10) || 0);
            const subtarefas = deserializarChecklist(getCampo(rn, ['Checklist', 'Subtarefas']));
            const comentarios = deserializarComentarios(getCampo(rn, ['Comentarios']));

            let workflowLog = [];
            const rawWf = getCampo(rn, ['Historico Workflow', 'Workflow']);
            if (rawWf) {
                try {
                    const parsedWf = JSON.parse(String(rawWf));
                    if (Array.isArray(parsedWf)) workflowLog = parsedWf;
                } catch {
                    avisos.push(`Linha ${linhaNum}: histórico de workflow ignorado por formato não-JSON.`);
                }
            }
            if (workflowLog.length === 0) {
                workflowLog = [{
                    tipo: 'criacao',
                    dataHora: Dates.formatNowBR(),
                    autor: App.getAutorAtual(),
                    justificativa: `Importado via Excel (${fileName})`,
                    nivelEscalonamento: nivelEsc
                }];
            }

            if (projeto && inicio && fim) {
                if (!projetosAnos[projeto]) projetosAnos[projeto] = [];
                const y1 = Dates.parseISO(inicio).getFullYear();
                const y2 = Dates.parseISO(fimReal && fimReal > fim ? fimReal : fim).getFullYear();
                for (let y = y1; y <= y2; y++) {
                    if (!projetosAnos[projeto].includes(y)) projetosAnos[projeto].push(y);
                }
                projetosAnos[projeto].sort((a, b) => a - b);

                if (!areas[projeto]) areas[projeto] = [];
                if (!areas[projeto].includes(setor)) areas[projeto].push(setor);
            }

            tarefas.push({
                id,
                projeto,
                area: setor,
                faseApqp,
                inicio: inicio || Dates.todayISO(),
                fim: fim || Dates.todayISO(),
                fimReal,
                progresso,
                status: status || 'informativo',
                bloqueadaPor,
                texto,
                responsavel,
                responsavelId: pessoaMatch ? pessoaMatch.id : null,
                subtarefas,
                nivelEscalonamento: nivelEsc,
                workflowLog,
                comentarios
            });
        });

        // Verificar referências de dependência
        const idsFinais = new Set(tarefas.map(t => t.id));
        const mode = document.querySelector('input[name="import-mode"]:checked')?.value || 'replace';
        if (mode === 'merge') {
            Store.state.tarefas.forEach(t => idsFinais.add(t.id));
        }
        tarefas.forEach(t => {
            if (t.bloqueadaPor && !idsFinais.has(t.bloqueadaPor)) {
                avisos.push(`Atividade "${t.texto}": dependência "${t.bloqueadaPor}" não existe na planilha e foi limpa.`);
                t.bloqueadaPor = '';
            }
        });

        const base = {
            settings: {
                projetosAnos,
                projetosMeta,
                areas,
                cores: Store.state.settings.cores
            },
            tarefas,
            pessoas
        };

        return {
            valido: erros.length === 0,
            arquivo: fileName,
            erros,
            avisos,
            base,
            resumo: {
                projetos: Object.keys(projetosAnos).length,
                atividades: tarefas.length,
                pessoas: pessoas.length
            }
        };
    }

    function renderResultadoValidacao(res) {
        const container = document.getElementById('excel-validation-result');
        const btnConfirm = document.getElementById('btn-confirmar-import-excel');
        if (!container) return;
        const esc = Store.escapeHtml;

        let html = `
            <div style="font-size:12px; font-weight:700; margin-bottom:8px;">Arquivo: <span class="mono">${esc(res.arquivo)}</span></div>
            <div class="import-summary-grid">
                <div class="import-stat"><strong>${res.resumo.projetos}</strong><span>Projetos</span></div>
                <div class="import-stat"><strong>${res.resumo.atividades}</strong><span>Atividades</span></div>
                <div class="import-stat"><strong>${res.resumo.pessoas}</strong><span>Colaboradores</span></div>
            </div>`;

        if (res.valido) {
            html += `<div class="import-alert success"><strong>Validação concluída sem erros.</strong> Clique em "Aplicar Importação" para atualizar o cronograma.</div>`;
        } else {
            html += `<div class="import-alert error">
                <strong>Foram encontrados ${res.erros.length} erro(s) que impedem a importação:</strong>
                <ul class="import-issue-list">${res.erros.map(e => `<li>${esc(e)}</li>`).join('')}</ul>
            </div>`;
        }

        if (res.avisos.length > 0) {
            html += `<div class="import-alert warning">
                <strong>Avisos (${res.avisos.length}):</strong>
                <ul class="import-issue-list">${res.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
            </div>`;
        }

        container.innerHTML = html;
        container.hidden = false;
        if (btnConfirm) btnConfirm.disabled = !res.valido;
    }

    function confirmarImportacao() {
        if (!parsedImportBuffer) {
            App.showToast('Selecione e valide uma planilha antes de aplicar.');
            return;
        }
        const mode = document.querySelector('input[name="import-mode"]:checked')?.value || 'replace';
        const qtAtiv = parsedImportBuffer.tarefas.length;
        const qtProj = Object.keys(parsedImportBuffer.settings.projetosAnos).length;

        if (mode === 'replace') {
            Store.substituirBase(parsedImportBuffer);
        } else {
            Store.mesclarBase(parsedImportBuffer);
        }

        parsedImportBuffer = null;
        Modals.fecharModais();
        App.initAnoSelector(true);
        App.renderizarTudo();
        App.showToast(`Importação aplicada com sucesso: ${qtProj} projeto(s) e ${qtAtiv} atividade(s).`, 'success');
    }

    /* ========================================================= */
    /* CSV, IMPRESSÃO / PDF E BACKUP JSON                        */
    /* ========================================================= */
    function exportarCSV() {
        const filtradas = App.getTarefasFiltradasAtual();
        const cols = [
            'ID', 'Projeto', 'Setor', 'Fase APQP', 'Atividade', 'Responsavel',
            'Inicio Planejado', 'Fim Planejado', 'Conclusao Real', 'Progresso (%)',
            'Status', 'Situacao', 'Dependencia', 'Escalonamento'
        ];
        const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

        const linhas = [cols.map(escapeCsv).join(';')];
        filtradas.forEach(t => {
            const fase = Store.getFaseMeta(t.faseApqp);
            const sit = (t.progresso || 0) >= 100
                ? (t.fimReal && t.fimReal > t.fim ? 'Concluída com atraso' : 'Concluída')
                : Store.isAtrasada(t) ? 'Atrasada' : Store.isBloqueada(t) ? 'Bloqueada' : 'Em andamento';

            linhas.push([
                t.id, t.projeto, t.area, fase ? fase.nome : '', t.texto, t.responsavel || '',
                t.inicio, t.fim, t.fimReal || '', t.progresso || 0,
                statusParaLabel(t.status), sit, t.bloqueadaPor || '', t.nivelEscalonamento ? `L${t.nivelEscalonamento}` : ''
            ].map(escapeCsv).join(';'));
        });

        const blob = new Blob(['\uFEFF' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `cronograma_engenharia_produto_${Dates.formatFileStamp()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        App.showToast(`CSV exportado (${filtradas.length} atividades).`, 'success');
    }

    function imprimirPDF() {
        const filtradas = App.getTarefasFiltradasAtual();
        const ano = document.getElementById('filtro-ano-view')?.value || new Date().getFullYear();
        const proj = document.getElementById('filtro-proj-view')?.value || 'ALL';
        const esc = Store.escapeHtml;

        const total = filtradas.length;
        const pct = total ? Math.round(filtradas.reduce((a, t) => a + (t.progresso || 0), 0) / total) : 0;
        const atrasos = filtradas.filter(t => Store.isAtrasada(t)).length;
        const marcos = filtradas.filter(t => t.status === 'milestone').length;

        const rows = filtradas
            .slice()
            .sort((a, b) => a.projeto.localeCompare(b.projeto) || a.inicio.localeCompare(b.inicio))
            .map(t => {
                const fase = Store.getFaseMeta(t.faseApqp);
                return `<tr>
                    <td><b>${esc(t.projeto)}</b><br>${esc(t.area)}</td>
                    <td>${fase ? esc(fase.codigo) : '—'}</td>
                    <td>${esc(t.texto)}</td>
                    <td>${esc(t.responsavel || '—')}</td>
                    <td>${Dates.formatBR(t.inicio, true)} a ${Dates.formatBR(t.fim, true)}${t.fimReal ? `<br>Real: ${Dates.formatBR(t.fimReal, true)}` : ''}</td>
                    <td>${t.progresso || 0}%</td>
                    <td>${Store.isAtrasada(t) ? 'Atrasada' : (t.progresso >= 100 ? 'Concluída' : statusParaLabel(t.status))}</td>
                </tr>`;
            }).join('');

        const printArea = document.getElementById('print-report');
        if (printArea) {
            printArea.innerHTML = `
                <div class="print-header">
                    <div class="print-header-left">
                        <img src="logo.png" alt="Motherson">
                        <div>
                            <h1>Cronograma Engenharia de Produto — APQP &amp; Tryout</h1>
                            <div>Ano base: ${esc(ano)} • Projeto: ${proj === 'ALL' ? 'Todos' : esc(proj)}</div>
                        </div>
                    </div>
                    <div class="print-meta">
                        Emitido em ${Dates.formatNowBR()}<br>
                        Por: ${esc(App.getAutorAtual())}
                    </div>
                </div>
                <div class="print-kpis">
                    <div class="print-kpi"><strong>${pct}%</strong><span>Progresso médio</span></div>
                    <div class="print-kpi"><strong>${total}</strong><span>Atividades filtradas</span></div>
                    <div class="print-kpi"><strong>${atrasos}</strong><span>Em atraso</span></div>
                    <div class="print-kpi"><strong>${marcos}</strong><span>Marcos (Gates)</span></div>
                </div>
                <table class="print-table">
                    <thead>
                        <tr>
                            <th>Projeto / Setor</th>
                            <th>Fase</th>
                            <th>Atividade</th>
                            <th>Responsável</th>
                            <th>Prazo</th>
                            <th>%</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>${rows || '<tr><td colspan="7">Nenhuma atividade no filtro atual.</td></tr>'}</tbody>
                </table>`;
        }
        window.print();
    }

    function exportarJSON() {
        const payload = {
            schema: 'cronograma-engenharia-produto-v1',
            exportedAt: new Date().toISOString(),
            settings: Store.state.settings,
            tarefas: Store.state.tarefas,
            pessoas: Store.state.pessoas
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `backup_cronograma_ep_${Dates.formatFileStamp()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        App.showToast('Backup JSON exportado.', 'success');
    }

    function importarJSON(event) {
        const file = event.target?.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const json = JSON.parse(e.target.result);
                if (!json || !json.settings || !Array.isArray(json.tarefas)) {
                    throw new Error('Estrutura inválida');
                }
                if (!confirm(`Restaurar backup JSON com ${json.tarefas.length} atividade(s)? A base atual será substituída.`)) {
                    event.target.value = '';
                    return;
                }
                Store.substituirBase(json);
                event.target.value = '';
                App.aplicarCoresCustomizadas(Store.state.settings.cores);
                App.initAnoSelector(true);
                App.renderizarTudo();
                App.showToast('Backup JSON restaurado com sucesso.', 'success');
            } catch {
                event.target.value = '';
                App.showToast('Arquivo JSON inválido ou incompatível.');
            }
        };
        reader.readAsText(file);
    }

    window.ExcelIO = {
        initDropzone,
        exportarExcel,
        baixarModeloExcel,
        abrirModalImportacao,
        onArquivoSelecionado,
        processarArquivoExcel,
        validarEConverterWorkbook,
        confirmarImportacao,
        exportarCSV,
        imprimirPDF,
        exportarJSON,
        importarJSON
    };
})();
