# 02: Balanço da semana na leitura

**Status:** em andamento

**Objetivo:** Com um plano na semana atual e o longão concluído, abrir a semana em `/training-plan` e ver o balanço parcial — números, leitura em pt-BR e conquista da semana — gerado sem o atleta pedir.

**Escopo:** Entidade `weekly_reviews` (UUID v7, escopo por usuário, FK em cascata para o plano); construtor puro com janela da semana, métricas, hash de insumo, conquista da semana e contexto do prompt; tarefa `weekly_review` no `AiService` e no `AiModelRouter`; serviço com estados, âncora, disparo em background e trava de 60 s; `GET /weekly-reviews?weekStart=`; cartão no topo da semana expandida com carregamento, `waiting_anchor`, `pending`, `partial` e `failed`; consulta só da semana expandida, sem N+1. Ficam de fora: atualização por mudança de hash, finalização, atividade atrasada, pedido explícito, propostas, decisões e dashboard.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §8.1 — Endpoints; §8.9 — Pareamento de atividades; §10 — Insights e aderência; §12 — AI service; §12.1 — Roteamento de modelos; §14 — Analytics; §15 — Achievements; §17.5 — Design system; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade; §19.4 — Nova regra de IA.

**LLD a atualizar:** §3.2 — `AppModule`; §4.1 e §4.2 — `weekly_reviews`; §11 — nova subseção do balanço semanal; §12, §12.1 e §12.2 — tarefa, tier, teto e custo; §16 — trava; §17.5 e §17.6 — cartão e página; §19.4 — receita cumprida; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · Semana atual com plano e longão concluído: a primeira leitura devolve `pending` e a seguinte devolve `partial`, com `content` em pt-BR e `metrics` preenchidas, sem pedido explícito.
- [ ] **CA2** · Sem plano → `no_plan`; semana futura → `not_started`; semana começada sem âncora → `waiting_anchor`; nesses três estados nenhuma chamada de IA acontece.
- [ ] **CA3** · As métricas mostram volume planejado contra realizado, longão e qualidade (cumprido, omitido, trocado ou pendente), pace por sessão pareada, atividades extras, `noRuns` e `noRunSessions`; descanso não entra e a janela usa `RUN_SPORTS` e `start_date` em `[weekStart, weekEnd)`.
- [ ] **CA4** · O cartão aparece só em semana atual ou passada expandida, trata carregamento, vazio e erro, e existe no máximo uma revisão por plano; revisão de outro atleta não é devolvida.
- [ ] **CA5** · Falha de IA termina em `failed` com mensagem em pt-BR e sem travar a leitura; a trava impede duas gerações simultâneas da mesma semana.
- [ ] **CA6** · `weekly-reviews.service.spec.ts`, `weekly-review-context.spec.ts` e o parser em `ai.service.spec.ts` passam; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
- [ ] **CA7** · `weekStart` ausente, inválido ou que não é segunda-feira devolve `400 INVALID_WEEK` e não dispara IA.
