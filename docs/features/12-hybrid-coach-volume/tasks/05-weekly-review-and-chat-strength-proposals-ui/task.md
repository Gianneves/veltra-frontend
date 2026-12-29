# 05: weekly-review-and-chat-strength-proposals-ui

**Status:** a fazer

**Objetivo:** no Balanço semanal o Atleta vê volume de corrida e Volume de força lado a lado, o Check-in semanal, o Alerta de excesso e as Propostas de força com diff e decisão; no chat ele vê e decide as Propostas de força persistindo aplicação ou Rejeição e, ao aplicar, o Treino de força reflete a redução/remoção, com erro em pt-BR e nada alterado quando a proposta não cabe mais.

**Escopo:** extensão de `weekly-review-card` (volume cruzado, Check-in, alerta, propostas de força), rendição `strength_workout_change` em `proposal-card`, decisão de força no chat com hidratação de `decisions`, client/tipos em `weekly-reviews.ts`/`coach.ts`/`types.ts`, recarga dos Treinos de força no `/training-plan` ao aplicar e roteiro manual. Fica fora backend e cartões do Dashboard (tarefas 03/04).

**Bloqueada por:** `03` — strength-volume-proposals-backend; `04` — dashboard-checkin-and-alert-ui.

**Decisões consumidas de outras tarefas:** `03` — strength-volume-proposals-backend: contrato de `strength_workout_change`, rotas de decisão do Balanço/chat, códigos de erro de proposta envelhecida e formato de decisão; `04` — dashboard-checkin-and-alert-ui: padrão de client/tipos e componentes `ui` existentes.

**LLD de origem:** §11.9 — Balanço semanal; §11.14 — Volume híbrido, Check-in semanal e Alerta de excesso; §17.3 — Client HTTP; §17.4 — Chat do coach; §17.5 — Design system; §17.6 — Páginas e dados; `docs/design-system.md`.

**LLD a atualizar:** §17.3 — client/tipos; §17.4 — chat; §17.5 — cartões; §17.6 — Balanço/Plano/chat; `docs/design-system.md`; §18.3 — prova de frontend; §20 — lacunas.

## Critérios de aceite

- [ ] **CA1** · `weekly-review-card` exibe o volume de corrida planejado/realizado e o Volume de força (total de Séries concluídas) lado a lado, o Check-in semanal da semana quando existe, o Alerta de excesso quando ativo (com todos os motivos e agravante) e o rótulo "Aderência"/Volume planejado sem mudar a regra existente; estados de carregamento, vazio, erro e retry continuam em pt-BR.
- [ ] **CA2** · `proposal-card` renderiza `kind = "strength_workout_change"` com o texto "O Coach propôs um ajuste no seu treino de força.", data/nome do Treino de força, diff dos exercícios reduzidos/removidos (antes → depois), motivo e estados `applied`/`rejected`/`discarded`/`error`; habilita motivo opcional de rejeição no chat e no Balanço.
- [ ] **CA3** · No Balanço, aplicar uma Proposta de força chama `decideWeeklyReviewProposal` diretamente (sem `applySessionChange`), atualiza a visão com a decisão persistida e dispara recarga de `getStrengthWorkouts()` no `/training-plan`; rejeitar registra `rejected` com motivo opcional; erro de proposta envelhecida exibe a mensagem do servidor em pt-BR, mantém o card e nada muda; propostas de corrida continuam com o fluxo atual.
- [ ] **CA4** · No chat, `getConversationMessages` hidrata `decisions`; propostas de força aplicam/rejeitam via `decideCoachStrengthProposal` com motivo opcional, mostram o estado persistido no lugar dos botões e repetem a leitura em `PROPOSAL_DECIDED`; erro de regra do servidor aparece no card em pt-BR sem alterar o treino; propostas de corrida mantêm aplicar/descartar local.
- [ ] **CA5** · `weekly-reviews.ts`, `coach.ts` e `types.ts` seguem `LLD §17.3` (client converte `snake_case` → `camelCase`, erros preservam `status`/`code`/`message`); nenhum componente usa cor literal fora dos tokens, nenhuma página/item de sidebar/token/Server Action/WebSocket/SSE novo é criado.
- [ ] **CA6** · `npx tsc --noEmit` passa e o roteiro manual da spec §8.3 (passos 2, 5, 6, 7, 8 e 9 na parte do Balanço/Plano/chat) confirma volume cruzado, Check-in/alerta, propostas de força no parcial/final, aplicação/rejeição/recusa por proposta envelhecida, erro/retry e isolamento entre duas contas.
