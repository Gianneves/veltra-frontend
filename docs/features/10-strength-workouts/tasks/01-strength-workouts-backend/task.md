# 01: Treino de força no backend

**Status:** em andamento

**Objetivo:** persistir o Treino de força e seus exercícios por data do atleta e expor as rotas autenticadas de criar, listar, buscar por data, detalhar com histórico, editar, concluir/desfazer, copiar e excluir, com escopo por usuário e um treino por data.

**Escopo:** entram as entidades `strength_workouts` e `strength_workout_exercises`, o módulo `strength-workouts` com controller, service, DTOs e registro no `AppModule`, as nove rotas de `/strength-workouts`, a validação de data/nomes/séries/repetições/carga, o único `(userId, date)` e o tratamento de colisão com `workoutId`, a conclusão manual idempotente, a cópia independente, a exclusão em cascata, o histórico derivado de até três registros concluídos de nome exato (excluindo o treino aberto) e o spec unitário do service. Ficam de fora o contexto do Balanço semanal/chat e prompts (02), as telas do frontend (03 e 04), qualquer mudança em Sessão/Plano/Analytics/Health/Insights/Achievements e migrations versionadas.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**Decisões consumidas de outras tarefas:** Nenhuma.

**LLD de origem:** §4.1 — Entidades e colunas (`strength_workouts`, `strength_workout_exercises`); §4.2 — Observações de modelagem; §8.18 — Treino de força; §18 — Verificação, scripts e testes; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade.

**LLD a atualizar:** §3.2 — AppModule; §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §8.18 — Treino de força; §18.3 — Testes existentes; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade; §20 — Lacunas e cuidados conhecidos (remover os marcadores `(F10, planejado)` do escopo do backend e registrar o as-built); HLD §5.2, §6.14, §7, §8, §9 (item 11), §10 e §11.

## Critérios de aceite

- [ ] **CA1** · Existem `strength_workouts` (`id` UUID v7 em `@BeforeInsert`, `userId` sem FK explícita, `date` varchar `YYYY-MM-DD`, `name`, `completed` boolean default falso, auditoria, único `(userId, date)`) e `strength_workout_exercises` (`id` UUID v7, `workoutId` FK em cascata, `position`, `name`, `sets`, `reps`, `loadKg`, índices em `workoutId` e `name`); o módulo `strength-workouts` é registrado no `AppModule`, importa `SessionModule` e exporta o service.
- [ ] **CA2** · As nove rotas de `LLD §8.18` existem, autenticadas por `AuthSessionService.resolveUserId(req)` e escopadas por `userId`; `GET /strength-workouts` lista por `date DESC` com exercícios, `by-date?date=` devolve o treino do atleta ou `null`, `GET /:id` devolve o detalhe com `history[]` e treino inexistente/malformado/de outro atleta responde `404 STRENGTH_WORKOUT_NOT_FOUND`.
- [ ] **CA3** · Criar exige data de calendário válida (passada, hoje ou futura; inválida → `400 INVALID_STRENGTH_DATE`), nome e nome de exercício não vazios após trim (senão `400 INVALID_STRENGTH_WORKOUT`), pelo menos um exercício, `sets`/`reps` inteiros ≥ 1 e `loadKg` ≥ 0; a ordem do array vira `position` 0..n−1. Data já ocupada pelo atleta em criar ou copiar devolve `400 STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` do existente e não grava parcial, inclusive sob concorrência pelo único `(userId, date)`.
- [ ] **CA4** · Editar substitui nome e exercícios preservando `id`, `date` e `completed`, mantém ao menos um exercício, aceita edição antes ou depois de concluído e recusa `date`/`completed` no corpo; `complete`/`uncomplete` são idempotentes e não criam/alteram Atividade, Sessão, Plano ou Strava; copiar cria treino e exercícios novos com `completed = false`, independente do original; excluir remove o treino e os exercícios em cascata e devolve `{ deleted: true, id }`.
- [ ] **CA5** · O histórico de cada exercício do detalhe traz no máximo três registros de treinos `completed` do mesmo atleta, com o nome exato após trim, em outros treinos (o treino aberto é excluído), ordenados por `date DESC`, com `{ date, sets, reps, loadKg }` atuais; treino não concluído, de outro atleta ou excluído não entra. `findInDateRange` e `findForCoach` (janela de -14 a +14 dias, data ASC, máximo 29 pela unicidade) ficam disponíveis para os módulos de Balanço e chat sem gravar nada.
- [ ] **CA6** · O spec novo `src/strength-workouts/strength-workouts.service.spec.ts`, com repositórios, transação e relógio dublados, cobre criação/validação, datas passada/hoje/futura, unicidade e colisão com `workoutId`, listagem/by-date/detalhe, histórico (3, nome exato, concluídos, exclui o atual, valores atuais), edição, concluir/desconcluir, cópia independente, exclusão, escopo por `userId` e ausência de escrita em Sessão/Atividade; `npx jest src/strength-workouts/strength-workouts.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam.
