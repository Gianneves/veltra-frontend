# 02: Medidas corporais no contexto do coach e do Balanço semanal

**Status:** em andamento

**Objetivo:** fazer o chat do coach e o **Balanço semanal** receberem o snapshot das **Medidas corporais** do atleta (atual + últimos 20 registros, só com consentimento) como contexto, com regra de prompt que impede diagnóstico/classificação por peso/IMC e com o snapshot incluído no hash do Balanço, sem criar tarefa de IA, tipo de proposta ou regra automática.

**Escopo:** entram a leitura do snapshot pelo serviço de medidas no chat e no Balanço semanal, o bloco de Medidas corporais no contexto do chat (compartilhado por `POST /coach/chat` e `POST /coach/chat/stream`), `bodyMeasurements` no contexto e no hash de insumo do Balanço semanal, a regra compartilhada de prompt nos textos de sistema de `coach_reply` e `weekly_review`, a regeração de revisão `partial` quando o snapshot muda e as asserções nos specs existentes de coach e de balanço. Ficam de fora o CRUD/consentimento/rotas (01), a interface no Perfil (03), tarefa/tier/timeout/teto/fornecedor novo de IA, novo tipo de proposta, mudanças na validação de propostas ou no `coach-updates`, e qualquer efeito em plano, política de idade, alerta de saúde, analytics, aderência, conquistas ou insights.

**Bloqueada por:** 01 — Medidas corporais no backend.

**Decisões consumidas de outras tarefas:** 01 — Medidas corporais no backend: entidade/coluna, consentimento, serviço de medidas e snapshot já calculado (atual por campo + últimos 20 registros, `null` sem consentimento/registros).

**LLD de origem:** §11.1 — Limites; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.7 — Validação; §11.9 — Balanço semanal; §11.13 — Novidade do coach e atalho flutuante; §12 — AI service; §12.1 — Roteamento de modelos; §19.4 — Nova regra de IA.

**LLD a atualizar:** §11.1 — Limites (limite de 20 registros de Medidas corporais no contexto); §11.3 — Contexto enviado à IA (bloco de Medidas corporais); §11.4 — Prompt do sistema (regra compartilhada); §11.9 — Balanço semanal (contexto e hash com Medidas corporais); §20 — Lacunas e cuidados conhecidos; HLD §6.5, §6.9 e §11.

## Critérios de aceite

- [ ] **CA1** · O chat inclui no contexto o bloco de Medidas corporais com o snapshot (último valor de cada campo e até 20 registros com data) quando há consentimento e registros, e omite o bloco sem consentimento ou sem registros; `POST /coach/chat` e `POST /coach/chat/stream` usam o mesmo contexto; o texto de sistema contém a regra compartilhada (usar só medidas informadas, sem inventar/estimar composição, sem diagnosticar ou classificar por peso/IMC, sem prescrever tratamento, cautela e acompanhamento profissional quando fizer sentido, propostas apenas pelos mecanismos existentes e ação do atleta).
- [ ] **CA2** · O Balanço semanal recebe `bodyMeasurements` no contexto e no hash de insumo; o hash cobre exatamente o snapshot enviado (atual + últimos 20), é estável para o mesmo snapshot e muda quando o snapshot muda; uma revisão `partial` é regerada na leitura quando o hash muda, sob o hash e a trava de 60 s existentes, sem bloquear na IA; uma revisão `final` continua congelada e não é regerada; sem snapshot, o comportamento e o hash dos casos existentes preservam o mesmo resultado.
- [ ] **CA3** · Nenhuma tarefa, tier, timeout, teto de tokens, fornecedor ou porta de IA é criada; `generateWeeklyReview` mantém `weekly_review` (premium, 0.2, 45 s, 2.000 tokens) e o chat mantém `coach_reply`; nenhum tipo de proposta novo ou mudança em `ProposalValidationService` é feito; Medidas corporais não alteram plano, política de idade, alertas de saúde, analytics, aderência, conquistas, insights nem `coach-updates`.
- [ ] **CA4** · `coach.service.spec.ts` prova o contexto com e sem snapshot, a presença da regra de prompt e a ausência de chamada/campo novo; `weekly-review-context.spec.ts` e `weekly-reviews.service.spec.ts` provam contexto, hash estável/sensível ao snapshot, limite dos 20 registros, regeração de `partial` e congelamento de `final`; `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados e `npm run build` passam; HLD/LLD são atualizados com o as-built.
