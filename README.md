# Cronograma Engenharia de Produto

Ferramenta web de cronograma e estrutura organizacional voltada para **Engenharia de Produto** (fases APQP, Tryout, PPAP e SOP), pronta para uso em desktop e mobile, com persistência local no navegador e ciclo completo de backup e atualização via planilha Excel (`.xlsx`).

## Funcionalidades

- **Cinco módulos integrados:**
  - **Gantt Interativo:** escalas Diária, Semanal (CW), Mensal e Trimestral, cabeçalho e colunas `PROJETO`/`SETOR` fixos, recolher/expandir projetos, arraste para navegação (pan), barras de progresso, barra hachurada de atraso real vs. planejado, marcos em formato diamante, conectores de dependência em SVG e clique em célula vazia para criar atividade naquela data.
  - **Lista & Quadro Kanban:** alternância entre tabela ordenável (cartões otimizados para toque no celular) e quadro Kanban em 4 estágios (`Em Atraso / Bloqueadas`, `Planejadas / Futuras`, `Em Execução` e `Concluídas`).
  - **Projetos, Radar & Carga:** cartões de saúde por projeto (barra empilhada concluídas/em curso/atrasadas e fases APQP), **Radar de Atenção Imediata** e **Carga por Responsável** integrada ao Organograma.
  - **Organograma Interativo:** árvore hierárquica com orientação Vertical e Horizontal, zoom/pan (mouse e toque no celular), ajuste automático à tela, busca instantânea com foco, destaque da cadeia hierárquica completa, recolher/expandir por gestor e gaveta lateral com áreas, subordinados diretos, atividades vinculadas e atalho para filtrar no Gantt.
  - **Diretório de Pessoas:** cadastro completo de colaboradores com preservação de ID, validação contra ciclos na escolha do gestor imediato, filtro por status (ativos, todos, inativos) e gestores, inativação segura preservando histórico e propagação automática ao renomear.
- **Gestão de Engenharia de Produto (APQP & Tryout):**
  - Fases APQP (`F1 Planejamento`, `F2 Projeto do Produto`, `F3 Projeto do Processo`, `Tryout T0/T1/T2`, `F4 Validação PPAP`, `F5 SOP & Produção`).
  - Dependências com bloqueio visual e validação contra ciclos, checklists de subtarefas com progresso automático e comentários por item.
  - Workflow de remarcação com justificativa obrigatória e escalonamento hierárquico (`L1`, `L2`, ...) seguindo a árvore cadastrada em **Pessoas**.
  - Reinicialização operacional segura em **Setup** (zera projetos e atividades mantendo integralmente todos os colaboradores e a hierarquia).
- **Importação e exportação:**
  - **Excel (`.xlsx`):** exporta arquivo em 4 abas (`Atividades`, `Projetos`, `Pessoas` e `Resumo`), permite editar na planilha e reimportar validando colunas, datas, status, progresso e dependências — com opção de **substituir a base** ou **mesclar/atualizar por ID** e relatório claro de erros, avisos e sucesso.
  - **Planilha modelo (`.xlsx`)**, **CSV (UTF-8)** da visão filtrada, **Impressão / PDF** e **Backup / Restauração JSON**.
- **Paleta de Comandos (`Ctrl + K`):** navegação rápida entre módulos, colaboradores e atividades.

## Estrutura da planilha Excel (`.xlsx`)

| Aba | Obrigatória na importação | Principais colunas |
| :--- | :---: | :--- |
| `Atividades` | Sim | `ID`, `Projeto`, `Setor`, `Fase APQP`, `Atividade`, `Responsavel`, `Inicio Planejado`, `Fim Planejado`, `Conclusao Real`, `Progresso (%)`, `Status`, `Dependencia (ID)`, `Nivel Escalonamento`, `Checklist`, `Comentarios`, `Historico Workflow` |
| `Projetos` | Não | `Projeto`, `Ano Inicio`, `Ano Fim`, `Setores`, `Escopo / Descricao` |
| `Pessoas` | Não | `ID`, `Nome`, `Cargo`, `Gestor Direto`, `Eh Gestor`, `Areas`, `Ativo` |
| `Resumo` | Ignorada | Indicadores gerenciais gerados na exportação |

Datas aceitas na importação: `AAAA-MM-DD`, `DD/MM/AAAA` ou formato nativo de data do Excel.

## Persistência local e nota sobre Firebase

Esta aplicação armazena os dados localmente no navegador via `localStorage` e usa planilhas `.xlsx` (ou `.json`) para backup e compartilhamento, dispensando backend externo e mantendo o repositório sem chaves de API.

> **Nota sobre Firebase Web (para projetos que utilizam Firestore):** a `apiKey` presente na configuração web do Firebase não é um segredo — ela atua apenas como identificador público do projeto cliente. Em aplicações com Firebase, a segurança real é garantida exclusivamente pelas **Firestore Security Rules** (controle de leitura/escrita e autenticação) combinadas com **restrição de domínio (HTTP Referrer)** no console do Google Cloud. Como este projeto opera em modo local com sincronização via Excel, o Firebase não é utilizado aqui.

## Como executar

Não exige etapa de build:

1. Abra `index.html` diretamente no navegador, **ou**
2. Sirva localmente com um servidor estático:
   ```bash
   python3 -m http.server 8080
   ```
   e acesse `http://localhost:8080`.
3. Publicado no GitHub Pages diretamente a partir da branch `main`.

## Atalhos de teclado

- `Ctrl + K` — abrir paleta de comandos
- `Ctrl + F` — focar busca da visão atual
- `T` — ir para a data de hoje no Gantt
- `1` a `5` — alternar entre Gantt, Lista/Kanban, Projetos, Organograma e Pessoas
- `Esc` — fechar modais e menus
