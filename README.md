# Cronograma Engenharia de Produto

Ferramenta web de cronograma voltada para **Engenharia de Produto** (fases APQP, Tryout, PPAP e SOP), pronta para uso em desktop e mobile, com persistência local no navegador e ciclo completo de backup e atualização via planilha Excel (`.xlsx`).

## Funcionalidades

- **Três modos de visualização:**
  - **Gantt Interativo:** escalas Diária, Semanal (CW) e Mensal, cabeçalho e colunas de Projeto/Setor fixos, arraste horizontal/vertical (pan), barras de progresso, barra hachurada de atraso real vs. planejado, marcos em formato diamante, conectores de dependência em SVG e clique em célula vazia para criar atividade naquela data.
  - **Lista / Cards Mobile:** tabela ordenável no desktop e cartões otimizados para toque no celular, com conclusão rápida e status em tempo real.
  - **Resumo por Projeto:** visão consolidada por projeto com progresso médio, contagem de atrasos, marcos, atividades em Tryout/PPAP e distribuição por fase APQP.
- **Gestão completa de Engenharia de Produto:**
  - Cadastro, edição e exclusão de projetos, setores/frentes (com atalho para aplicar setores padrão APQP) e atividades.
  - Classificação por **Fase APQP / Tryout** (`F1 Planejamento`, `F2 Projeto do Produto`, `F3 Projeto do Processo`, `Tryout T0/T1/T2`, `F4 Validação PPAP`, `F5 SOP & Produção`).
  - Controle de **dependências** (com detecção de bloqueio e validação contra ciclos), **checklists de subtarefas** com cálculo automático de progresso e comentários por item.
  - **Workflow de prazos e escalonamento:** remarcação com justificativa obrigatória e escalonamento hierárquico (`L1`, `L2`, ...) baseado no organograma cadastrado em **Pessoas**.
- **Filtros e indicadores:**
  - KPIs de progresso global, atrasos, marcos e validações Tryout/PPAP.
  - Busca instantânea (`Ctrl+F`), filtros por ano, projeto, setor, fase APQP, responsável, atrasadas, escalonadas, marcos e legenda clicável.
  - Tema claro/escuro e densidade visual confortável ou compacta.
- **Importação e exportação:**
  - **Excel (`.xlsx`):** exporta arquivo estruturado em 4 abas (`Atividades`, `Projetos`, `Pessoas` e `Resumo`), permite editar na planilha e reimportar validando colunas, datas, status, progresso e dependências — com opção de **substituir a base** ou **mesclar/atualizar por ID** e relatório claro de erros, avisos e sucesso.
  - **Planilha modelo (`.xlsx`):** download direto para iniciar uma base nova no Excel.
  - **CSV (UTF-8)** da visão filtrada, **Impressão / PDF** com layout de relatório executivo e **Backup / Restauração JSON**.

## Estrutura da planilha Excel (`.xlsx`)

| Aba | Obrigatória na importação | Principais colunas |
| :--- | :---: | :--- |
| `Atividades` | Sim | `ID`, `Projeto`, `Setor`, `Fase APQP`, `Atividade`, `Responsavel`, `Inicio Planejado`, `Fim Planejado`, `Conclusao Real`, `Progresso (%)`, `Status`, `Dependencia (ID)`, `Nivel Escalonamento`, `Checklist`, `Comentarios`, `Historico Workflow` |
| `Projetos` | Não | `Projeto`, `Ano Inicio`, `Ano Fim`, `Setores`, `Escopo / Descricao` |
| `Pessoas` | Não | `ID`, `Nome`, `Cargo`, `Gestor Direto`, `Eh Gestor`, `Areas`, `Ativo` |
| `Resumo` | Ignorada | Indicadores gerenciais gerados na exportação |

Datas aceitas na importação: `AAAA-MM-DD`, `DD/MM/AAAA` ou formato nativo de data do Excel.

## Persistência local e nota sobre Firebase

Esta versão armazena os dados diretamente no navegador via `localStorage` e usa arquivos `.xlsx` (ou `.json`) para backup e compartilhamento, dispensando backend externo e mantendo o repositório sem chaves de API.

> **Nota sobre Firebase Web (para projetos que utilizam Firestore):** a `apiKey` presente na configuração web do Firebase não é um segredo — ela serve apenas como identificador público do projeto cliente. Em aplicações com Firebase, a segurança real deve ser garantida exclusivamente pelas **Firestore Security Rules** (controle de leitura/escrita e autenticação) combinadas com **restrição de domínio (HTTP Referrer)** no console do Google Cloud. Como este projeto opera em modo local com sincronização por Excel, o Firebase não é utilizado aqui.

## Como executar

Não exige etapa de build nem servidor específico:

1. Clone o repositório e abra `index.html` diretamente no navegador, **ou**
2. Sirva localmente com qualquer servidor estático:
   ```bash
   python3 -m http.server 8080
   ```
   e acesse `http://localhost:8080`.
3. Também pode ser publicado diretamente pelo **GitHub Pages** a partir da branch `main`.

## Atalhos de teclado

- `Ctrl + F` — focar busca
- `T` — ir para a data de hoje no Gantt
- `1`, `2`, `3` — alternar entre Gantt, Lista e Projetos
- `Esc` — fechar modais e menus
