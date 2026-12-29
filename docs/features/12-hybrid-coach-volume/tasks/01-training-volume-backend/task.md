# 01: training-volume-backend

**Status:** em andamento

**Objetivo:** o atleta dispõe, no backend, da leitura semanal cruzada de corrida e força, do Check-in semanal editável até o domingo local e do Alerta de excesso de treino calculado na leitura, com todas as rotas autenticadas e escopadas por usuário.

**Escopo:** módulo `training-volume`, entidade `weekly_checkins`, rotas `GET /training-volume/weekly`, `GET /weekly-checkins` e `PUT /weekly-checkins/:weekStart`, regra determinística do alerta (com/sem plano, histórico de 3 semanas, frequência, agravante de Check-in), validação/congelamento/erro e spec unitário do service. Fica fora a integração no Balanço/chat/prompts (tarefa 02), as Propostas de força (tarefa 03) e qualquer tela (tarefa 04).

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §11.1 — Limites; §11.14 — Volume híbrido, Check-in semanal e Alerta de excesso; §18.3 — Testes existentes; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade.

**LLD a atualizar:** §3.2 — `AppModule`; §4.1 — `weekly_checkins`; §4.2 — observações de modelagem; §11.1 — limites; §11.14 — Volume híbrido, Check-in semanal e Alerta de excesso; §18.3 — testes; §20 — lacunas.

## Critérios de aceite

- [ ] **CA1** · O módulo `training-volume` registra a entidade `weekly_checkins` (UUID v7 no `@BeforeInsert`, único `(userId, weekStart)`, sem FK explícita) e as três rotas autenticadas resolvem o usuário por `AuthSessionService.resolveUserId(req)` e filtram tudo por `userId`.
- [ ] **CA2** · `GET /training-volume/weekly?weekStart=` devolve `week_start`, `has_plan`, `run.planned_meters` (`null` sem plano), `run.actual_meters`, `strength_volume_sets`, `check_in` e `excess_alert` em `snake_case`; `weekStart` ausente usa a semana local atual; `YYYY-MM-DD`/ISO de segunda normaliza para o mesmo formato de `weekly_reviews.weekStart`; data inválida ou não segunda responde `400 INVALID_WEEK`; semana futura tem realizado/força zerados e `excess_alert = null`.
- [ ] **CA3** · A regra pura do Alerta de excesso considera só corrida `RUN_SPORTS` e Treinos de força `completed` na janela local seg–dom, dispara nos quatro critérios (corrida contra planejado com 1 km + 15%, corrida contra média das 3 semanas com base mínima de 2 semanas, Volume de força estritamente acima de 120% da média com base mínima de 2 semanas, frequência de 7 dias ou 6 consecutivos com ao menos um Treino de força), devolve no máximo um alerta com todos os motivos, nunca dispara em semana futura/sem dados/sem base, não dispara só por Check-in e marca agravante quando há excesso com Check-in "Pesado"/"Muito pesado"; corrigir os dados muda o resultado na leitura seguinte.
- [ ] **CA4** · `GET /weekly-checkins` devolve a semana atual (`editable`/`check_in`) e o histórico de semanas congeladas em ordem decrescente, só do atleta, com ou sem Meta/Plano vigente; `PUT /weekly-checkins/:weekStart` cria ou edita o check-in da semana atual (upsert por `(userId, weekStart)` preservando o `id`), valida nível `leve`/`adequado`/`pesado`/`muito_pesado` e nota curta opcional trimada (vazia vira `null`, teto 500), recusa semana passada/congelada com `400 CHECKIN_FROZEN`, semana futura com `400 CHECKIN_NOT_OPEN` e valor inválido com `400 INVALID_CHECKIN`.
- [ ] **CA5** · O spec novo `src/training-volume/training-volume.service.spec.ts` (repositórios e relógio dublados, sem banco/Redis/OpenAI) cobre critérios e limites do alerta, janela local, futuro/sem base, todos os motivos, agravante, recálculo após mudança, Check-in (criação/edição/congelamento/histórico/validação/escopo), leitura semanal com/sem plano e erros; `npx jest src/training-volume/training-volume.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam.
- [ ] **CA6** · Não há migration versionada nova, nenhuma regra de corrida, idade, saúde, Analytics, Aderência ou Volume planejado muda, e nenhum treino/atividade de outro atleta é lido ou alterado.
