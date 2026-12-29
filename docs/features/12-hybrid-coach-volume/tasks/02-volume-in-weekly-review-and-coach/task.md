# 02: volume-in-weekly-review-and-coach

**Status:** a fazer

**Objetivo:** o Balanço semanal e o chat do Coach passam a receber o volume cruzado de corrida e força, o Volume de força, o Check-in semanal e o Alerta de excesso da mesma fonte, com o Balanço e o contexto do Coach refletindo a janela de semana atual/avaliada mais 3 semanas completas anteriores e a novidade do coach considerando o bloco visível.

**Escopo:** integração de `TrainingVolumeService` no contexto, hash e visão do Balanço semanal (`strengthVolumeSets`, `checkIn`, `excessAlert`), na janela do contexto do chat, no `TRAINING_VOLUME_RULES` dos prompts de chat e `weekly_review`, na versão do `coach-updates` e casos nos specs puros existentes (`weekly-review-context`, `weekly-reviews.service`, `coach.service`, `ai.service`). Fica fora parser/validação de Propostas de força e decisão persistida (tarefa 03), rotas novas do módulo (tarefa 01) e frontend.

**Bloqueada por:** `01` — training-volume-backend.

**Decisões consumidas de outras tarefas:** `01` — training-volume-backend: contrato de `WeeklyVolumeView`, campos de Check-in/alerta, regra determinística, escopo por `userId` e códigos de erro.

**LLD de origem:** §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.9 — Balanço semanal; §11.13 — Novidade do coach e atalho flutuante; §11.14 — Volume híbrido, Check-in semanal e Alerta de excesso; §12 — AI service; §17.3 — Client HTTP (formato do Bloco no Balanço, se tocado no tipo).

**LLD a atualizar:** §11.3 — contexto; §11.4 — prompt; §11.9 — contexto/hash/visão; §11.13 — versão do Balanço; §11.14 — integrações; §12 — prompts de IA; §18.3 — testes; §20 — lacunas.

## Critérios de aceite

- [ ] **CA1** · `GET /weekly-reviews` (e `latest`/`generate`) devolve a visão com `review.metrics.strengthVolumeSets` (soma de `sets` dos Treinos de força concluídos da janela local), `review.checkIn` e `review.excessAlert` recalculados na leitura, mantendo `plannedKm`/`actualKm` só de corrida e `plannedSessions`/`completedSessions` (Aderência) com a regra existente.
- [ ] **CA2** · O contexto do Balanço inclui `volumeSemanal` com a semana avaliada e as 3 semanas completas anteriores (corrida planejada quando há plano e realizada, Volume de força em Séries, alerta com motivos/agravante e Check-in), e o hash de insumo inclui o Check-in da semana avaliada e o resumo das 3 semanas anteriores; mudar Check-in ou resumo muda o hash e atualiza uma revisão `partial` na próxima leitura, enquanto uma revisão `final` não é regerada e só recalcula os derivados.
- [ ] **CA3** · O chat (`POST /coach/chat` e `POST /coach/chat/stream`) recebe o volume, o alerta e o Check-in da semana atual e das 3 semanas completas anteriores, sempre escopados pelo atleta, e o contexto não inventa dados para semanas sem atividade/treino nem inclui dados de outro atleta.
- [ ] **CA4** · `TRAINING_VOLUME_RULES` é incluída nos prompts de `coach_reply` e `weekly_review` com as regras de dois eixos sem conversão, uso do alerta determinístico, Check-in como percepção e não diagnóstico, "Muito pesado" sem alerta automático, agravante quando há excesso, e nenhuma nova tarefa, tier, teto de tokens, timeout ou fornecedor é criado.
- [ ] **CA5** · A versão de novidade do Balanço em `coach-updates` inclui `excessAlert` e `checkIn` visíveis, omitindo as chaves quando ausentes para preservar o hash dos casos existentes; nenhum atalho ou rota de novidade muda.
- [ ] **CA6** · Casos novos em `weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts`, `coach.service.spec.ts`, `ai.service.spec.ts` e (quando a versão for afetada) nos specs de `coach-updates` cobrem os critérios acima; `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados e `npm run build` passam sem regressão das 3 suítes de DI conhecidas.
