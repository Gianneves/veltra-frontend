# 02: Treino de força no Balanço semanal e no chat

**Status:** em andamento

**Objetivo:** fazer a Aderência semanal do Balanço contar os Treinos de força da semana do Plano vigente e fazer o chat e o Balanço semanal receberem os Treinos de força no contexto do coach — só para comentário em texto, sem criar, alterar ou propor Treino de força.

**Escopo:** entram a inclusão dos Treinos de força em `plannedSessions`/`completedSessions` de `buildWeeklyReviewMetrics`, o campo `treinosDeForca` no contexto do Balanço semanal, a inclusão dos treinos no `buildWeeklyReviewInputHash`, a leitura da janela pelo `WeeklyReviewsService` via `StrengthWorkoutsService`, o contexto do chat em `CoachService.buildContext` com a janela de 14 dias atrás a 14 dias à frente (ordenada por data, máximo 29) e os ajustes de prompt no chat e em `ai.service.ts` para `weekly_review`. Ficam de fora entidades/rotas (01), as telas do frontend (03 e 04), tarefa/tier/teto/timeout/parser novo de IA, criação de Proposta de treino de força e qualquer escrita da IA.

**Bloqueada por:** 01 — Treino de força no backend.

**Decisões consumidas de outras tarefas:** 01 — Treino de força no backend: contrato das entidades e de `StrengthWorkoutsService`, incluindo `findInDateRange` (inclusive, data ASC) e `findForCoach` (janela de -14 a +14 dias, data ASC, máximo 29), com data, nome, conclusão e exercícios (nome, séries, repetições, carga em kg).

**LLD de origem:** §8.18 — Treino de força; §11.1 — Limites; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.9 — Balanço semanal; §12 — AI service; §18.3 — Testes existentes; §19.4 — Nova regra de IA.

**LLD a atualizar:** §8.18 — Treino de força; §11.1 — Limites; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.9 — Balanço semanal; §12 — AI service; §18.3 — Testes existentes; §19.4 — Nova regra de IA; §20 — Lacunas e cuidados conhecidos (remover os marcadores `(F10, planejado)` do contexto do Balanço/chat e registrar o as-built); HLD §5.2, §6.14 e §11.

## Critérios de aceite

- [ ] **CA1** · `buildWeeklyReviewMetrics` soma em `plannedSessions` e, quando `completed`, em `completedSessions` os Treinos de força com data em `[weekStart, weekEnd)` da semana do Plano vigente; treino fora da janela não entra, `rest` continua fora e `noRunSessions`, volume, longão, qualidade, pace e extras continuam só de corrida. O contexto JSON de `buildWeeklyReviewContext` inclui `treinosDeForca` com data, nome, `concluido` e exercícios (nome, séries, repetições e carga em kg), e `buildWeeklyReviewInputHash` inclui esses treinos.
- [ ] **CA2** · `WeeklyReviewsService` busca os Treinos de força da janela pelo `StrengthWorkoutsService` (módulo importa `StrengthWorkoutsModule`) e os passa às métricas, ao contexto, ao hash e à visão; mudar, concluir, editar ou excluir um treino de semana aberta muda o hash e leva à atualização do `partial` na próxima leitura; revisão `final` mantém texto e propostas e recalcula as métricas na leitura.
- [ ] **CA3** · `CoachService.buildContext` inclui os treinos de `findForCoach(userId, now)` (14 dias antes a 14 dias depois da data atual, data ASC, máximo 29, só do atleta) com data, nome, conclusão e exercícios; fora da janela ou de outro atleta não aparece; sem treinos, a seção não aparece. O prompt do chat instrui o coach a comentar os Treinos de força em texto e a nunca criar, alterar ou propor Treino de força; as Propostas continuam valendo só para Sessões de corrida e o parser/validação não mudam.
- [ ] **CA4** · O prompt de `weekly_review` em `ai.service.ts` passa a explicar que as métricas de sessões incluem Treinos de força e que `treinosDeForca` é contexto para comentário em texto, sem criar, alterar ou propor Treino de força; nenhuma tarefa de IA, tier, teto de tokens, timeout ou parser muda e nenhuma escrita de plano/treino passa a ser feita pela IA.
- [ ] **CA5** · Os specs puros existentes (`weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts` e `coach.service.spec.ts`) são atualizados com mocks das novas dependências e casos de: métricas/contexto/hash com Treinos de força, janela/limite/ordem/escopo do chat, prompt e ausência de proposta/escrita de Treino de força; `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados e `npm run build` passam.
