# 04: Contexto rico de corridas recentes

**Status:** em andamento

**Objetivo:** fazer o chat, o Balanço semanal, a revisão do plano e o Insight por corrida usarem o mesmo resumo rico das corridas recentes — frequência cardíaca, elevação, cadência, voltas, esforço relativo e Melhores tempos recentes — com postura crítica e tratando ausência de dado como falta de evidência.

**Escopo:** entram a coluna/captura de `activities.suffer_score` pelo Strava, o construtor puro do resumo rico, a injeção nos quatro contextos (incluindo o hash do Balanço), as regras críticas nos prompts e os testes correspondentes. Ficam de fora novas tarefas de IA para esses fluxos, mudanças na validação de propostas, Avaliação do coach (02), Sessão de benchmark (03) e Calibração (05–06).

**Bloqueada por:** 01 — Metodologia de plano baseada em evidência.

**Decisões consumidas de outras tarefas:** 01 — Metodologia de plano baseada em evidência: construtor dos Melhores tempos recentes (voltas/corrida inteira) e formato da evidência de desempenho.

**LLD de origem:** §4.1 — Entidades e colunas (`activities`); §6.2 — ActivitiesService; §7.3 — Webhook; §7.4 — Resync e subscriptions; §8.2 — Geração do plano (revisão do plano); §10 — Insights e aderência; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.7 — Validação; §11.9 — Balanço semanal; §12 — AI service; §19.4 — Nova regra de IA.

**LLD a atualizar:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §6.2 — ActivitiesService; §7.3 — Webhook; §7.4 — Resync e subscriptions; §8.2 — Geração do plano; §10 — Insights e aderência; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.9 — Balanço semanal; §12 — AI service; §20 — Lacunas e cuidados conhecidos (remover o marcador `(F07, planejado)` do escopo).

## Critérios de aceite

- [ ] **CA1** · `activities.suffer_score` (esforço relativo do Strava) é capturado do detalhe da atividade no create/upsert e nos fluxos de webhook/resync/login quando presente, nunca é sobrescrito por `null`/`undefined` e aparece no tipo de atividade do frontend como `sufferScore`.
- [ ] **CA2** · O construtor puro do resumo rico produz, para até 10 corridas de 90 dias, data local, nome, distância, tempo, pace, FC média/máxima, elevação, cadência, esforço relativo, resumo das voltas (quantidade/distância/tempo/pace) e a lista de Melhores tempos recentes com origem (`laps`, corrida inteira ou Benchmark verificado), tempo, pace e data; cada campo ausente aparece explicitamente como ausência, nunca como zero/leve/favorável.
- [ ] **CA3** · O mesmo bloco entra no contexto do chat (`CoachService`), no Balanço semanal (`weekly-review-context` e hash), na revisão do plano (`plan-review-context`, geração e backfill) e no Insight por corrida (`activity-insight-context`).
- [ ] **CA4** · Os quatro prompts recebem as mesmas regras críticas: usar só os dados fornecidos, questionar pedido/dado incompatível com o resumo antes de propor mudança, tratar ausência de FC/esforço relativo/voltas como falta de evidência e não propor pace/volume/longão acima do demonstrado. Chat e Balanço continuam sem aplicar mudança, passando pela validação existente.
- [ ] **CA5** · O hash de insumo do Balanço semanal inclui o resumo rico (mudança em corrida recente que altere o resumo pode atualizar uma revisão `partial`, mas não uma `final`); nenhum contexto novo depende de fornecedor de IA fora da porta existente.
- [ ] **CA6** · Os specs de `recent-activity-summary`, `CoachService`, `WeeklyReviewsService`/`weekly-review-context`, `InsightsService`/`activity-insight-context`, `AiService`, `ActivitiesService` e `strava-webhook` cobrem campos presentes/ausentes, hash e prompts; `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` passam.
