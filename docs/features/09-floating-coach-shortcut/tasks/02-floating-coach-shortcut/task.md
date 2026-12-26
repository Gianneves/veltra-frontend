# 02: Atalho flutuante e indicador de novidade

**Status:** em andamento

**Objetivo:** exibir um avatar flutuante nas páginas autenticadas (exceto a tela do chat) que leva ao chat do coach e mostra um único indicador de novidade quando há Balanço semanal ou Insight novo/atualizado não visto, atualizando por navegação/foco/ações e marcando o conteúdo como visto apenas onde o texto aparece.

**Escopo:** entram o client e os tipos `coach-updates`, o `CoachUpdatesProvider`/`useCoachUpdates`, o componente `coach-shortcut` no layout autenticado com folga inferior no `<main>`, o indicador único acessível em pt-BR, a atualização em montagem/troca de rota/foco/visibilidade e a marcação de visto no `weekly-review-card`, no detalhe da atividade e no feed de insights. Ficam de fora as rotas/entidade do backend (01), qualquer mudança no ciclo do Balanço/Insight/Plano/chat, runner de frontend novo e notificações fora do produto.

**Bloqueada por:** 01 — Novidade do coach no backend.

**Decisões consumidas de outras tarefas:** 01 — Novidade do coach no backend: `GET /coach/updates` e `POST /coach/updates/seen` com `{ hasUnread }`, `items: [{ kind, contentId }]`, baseline/versão canônica e semântica de elegibilidade.

**LLD de origem:** §11.13 — Novidade do coach e atalho flutuante; §17.1 — App Router; §17.3 — Client HTTP; §17.4 — Chat do coach; §17.5 — Design system; §17.6 — Páginas e dados; §18 — Verificação, scripts e testes.

**LLD a atualizar:** §17.1 — App Router; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §18 — Verificação, scripts e testes (se o roteiro/verificação mudar); §20 — Lacunas e cuidados conhecidos (remover marcadores `(F09, planejado)` do escopo do frontend e registrar o as-built); HLD §5.1, §6.12 e §11; `docs/design-system.md` §Componentes (`coach-shortcut`).

## Critérios de aceite

- [ ] **CA1** · `src/lib/api/coach-updates.ts` expõe `getCoachUpdates()` (`GET /coach/updates`) e `markCoachUpdatesSeen(items)` (`POST /coach/updates/seen`), usando o client existente e tipos novos em `src/lib/api/types.ts` (`CoachUpdateKind`, `CoachUpdateItem`, `CoachUpdatesStatus`), devolvendo `{ hasUnread }` e propagando erro. `CoachUpdatesProvider` (`src/hooks/use-coach-updates.tsx`) consulta ao montar, trocar de rota, recuperar foco/visibilidade da janela e após marcar visto, sem polling; erro na consulta mantém `hasUnread` falso; `markSeen` usa a resposta sem nova consulta e erro ao marcar não bloqueia a tela.
- [ ] **CA2** · O componente `coach-shortcut` em `src/components/ui/coach-shortcut.tsx`, montado no `(authenticated)/layout.tsx` dentro do `AuthGuard`, aparece no canto inferior direito das páginas autenticadas, usa o avatar do coach, os tokens do design system e o rótulo "Falar com o coach"; não aparece em `/coach/chat` nem em `/login`; o `<main>` ganha folga inferior para o conteúdo rolar acima do avatar; o clique navega para `/coach/chat` com ou sem indicador e não marca conteúdo como visto.
- [ ] **CA3** · Com `hasUnread` verdadeiro, o avatar mostra um único indicador `primary` sem contagem nem tipo, com o texto acessível "O coach tem uma novidade para você." em pt-BR; sem novidade ou em erro de verificação o avatar continua visível e navegável, sem indicador e sem bloquear leitura/ações da página.
- [ ] **CA4** · O `weekly-review-card` marca `kind: "weekly_review"` quando o conteúdo do Balanço é renderizado na semana expandida (inclusive ao gerar/atualizar enquanto aberto); o Dashboard/`GET /weekly-reviews/latest` não marca. O detalhe da atividade marca `kind: "insight"` quando `insight.content` é renderizado (existente ou gerado); Insight pendente/falho sem texto não marca. O feed de insights marca em uma única chamada os itens retornados com conteúdo exibido. Falha na marcação não apaga o conteúdo nem bloqueia a tela; abrir o chat pelo avatar não marca nada.
- [ ] **CA5** · Com múltiplos conteúdos novos o indicador é único e permanece enquanto houver pelo menos um não visto; ver o último apaga; conteúdo novo/atualizado depois reacende; conteúdo de outro atleta não acende nem é marcado por esta conta; Alertas de saúde e de orientação e o comportamento de conversa/histórico/propostas do chat ficam inalterados.
- [ ] **CA6** · `npx tsc --noEmit` passa no frontend; o roteiro manual da spec §8.3 é executado e registra os resultados esperados, incluindo erro simulado da rota de novidade; os documentos do escopo (HLD/LLD/design system) são atualizados com o as-built e sem os marcadores `(F09, planejado)` do frontend.
