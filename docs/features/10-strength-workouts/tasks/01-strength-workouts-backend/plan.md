# Plano da F10-T01: Treino de força no backend

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `StrengthWorkout`, `StrengthWorkoutExercise`, `StrengthWorkoutsModule` e `AppModule`, então encontra `strength_workouts` com `id` UUID v7 em `@BeforeInsert`, `userId` sem FK explícita, `date` varchar `YYYY-MM-DD`, `name` varchar, `completed` boolean com padrão falso, `createdAt`/`updatedAt` timestamptz e índice único `(userId, date)`; encontra `strength_workout_exercises` com `id` UUID v7 em `@BeforeInsert`, `workoutId` FK para `strength_workouts` com `ON DELETE CASCADE`, `position`, `name`, `sets`, `reps`, `loadKg` e índices em `workoutId` e `name`; o módulo registra as duas entidades, o controller e o service, importa `SessionModule` (não `AuthModule`), não depende de `AiModule` nem Redis, exporta `StrengthWorkoutsService` e o `AppModule` importa `StrengthWorkoutsModule`.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e a execução do spec do service, quando quem revisa confere o controller e o service, então encontra as nove rotas de `/strength-workouts` declaradas com a rota `by-date` antes de `:id`, todas resolvendo o atleta por `AuthSessionService.resolveUserId(req)` e delegando ao service com `userId`; no service, toda leitura e escrita filtra por `userId`, `GET /strength-workouts` devolve os treinos do atleta com exercícios ordenados por `date DESC` e `position ASC`, `by-date` devolve o treino da data ou `null`, `GET /:id` devolve o detalhe com `history` por exercício, e id malformado, inexistente ou de outro atleta devolve `404 STRENGTH_WORKOUT_NOT_FOUND`; o spec cobre listagem, `by-date`, detalhe e os casos de `404`.

### CA3

**Marca:** teste de unidade

**Cenário:** Dado o service com repositórios, transação e relógio dublados, quando cria um treino em data passada, hoje e futura com nome e exercícios, então persiste o nome trimado, `completed = false` e `position` 0..n−1 igual à ordem do array e devolve o detalhe com histórico; quando recebe data ausente, fora de `YYYY-MM-DD` ou sem existência no calendário (como `2026-02-30`), então recusa com `400 INVALID_STRENGTH_DATE`; quando nome de treino ou de exercício fica vazio após trim, a lista fica vazia ou `sets`/`reps` não são inteiros ≥ 1 ou `loadKg` é menor que zero, então recusa com `400 INVALID_STRENGTH_WORKOUT`; quando a data já tem treino do atleta em criar ou copiar, então recusa com `400 STRENGTH_WORKOUT_DATE_TAKEN` contendo o `workoutId` existente e não grava nada; quando duas criações ou cópias concorrem e a gravação perde para o índice único `(userId, date)`, então a transação não deixa treino nem exercício parcial, relê o existente e responde o mesmo `400 STRENGTH_WORKOUT_DATE_TAKEN` com o `workoutId`.

**Teste previsto:** unidade, `src/strength-workouts/strength-workouts.service.spec.ts`, "cria treino em data passada, hoje e futura com nome trimado e ordem dos exercícios", "recusa data ausente, fora de YYYY-MM-DD ou inexistente com INVALID_STRENGTH_DATE", "recusa nome vazio, lista vazia, séries/repetições inválidas e carga negativa com INVALID_STRENGTH_WORKOUT", "recusa criar ou copiar na data ocupada com STRENGTH_WORKOUT_DATE_TAKEN e workoutId", e "em colisão concorrente pelo único (userId, date) relê o existente e não deixa parcial".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um treino do atleta, quando edita nome e exercícios, então substitui nome e lista preservando `id`, `date` e `completed`, mantém ao menos um exercício, aceita edição antes ou depois de concluído, recusa lista vazia ou nome inválido sem gravar e mantém a ordem enviada; quando conclui ou desfaz a conclusão, então grava `completed = true`/`false` de forma idempotente, sem criar nem alterar Atividade, Sessão, Plano ou Strava; quando copia para outra data, então cria treino e exercícios novos com `completed = false`, `position` preservada e independentes do original, de modo que editar, concluir ou excluir cópia ou original não afeta o outro, e devolve `400 STRENGTH_WORKOUT_DATE_TAKEN` na data ocupada e `404 STRENGTH_WORKOUT_NOT_FOUND` para origem inexistente, malformada ou de outro atleta; quando exclui um treino planejado ou concluído, então remove treino e exercícios em cascata e devolve `{ deleted: true, id }`, com `404` para treino inexistente, malformado ou de outro atleta; o DTO de edição não declara `date` nem `completed`, de modo que o `ValidationPipe` global recusa esses campos no corpo.

**Teste previsto:** unidade, `src/strength-workouts/strength-workouts.service.spec.ts`, "edita nome e exercícios preservando id, date e completed antes e depois de concluído", "recusa edição sem exercício ou com nome vazio sem gravar", "marca e desmarca a conclusão de forma idempotente sem escrever em Sessão, Atividade ou Plano", "copia treino para outra data com linhas novas, completed falso e independência entre original e cópia", "recusa cópia para data ocupada e origem inexistente, malformada ou de outro atleta", e "exclui treino planejado ou concluído com exercícios em cascata e devolve { deleted: true, id }". O `400` de `date`/`completed` no `PUT` é conferido na revisão do DTO e do `ValidationPipe` no diff, sem teste HTTP porque o controller não tem spec próprio (`spec §8.1`).

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um treino do atleta com exercícios, quando o detalhe é lido, então cada exercício recebe `history` com no máximo três registros de treinos `completed` do mesmo atleta cujo exercício tem o nome exato após trim, excluindo o próprio treino mesmo que concluído, ordenados por `date DESC` e com os valores atuais de `date`, `sets`, `reps` e `loadKg`; treino não concluído, de outro atleta, excluído ou com nome de caixa/acento diferente não entra, e editar um treino concluído muda os valores na leitura seguinte; `findInDateRange(userId, fromYmd, toYmd)` devolve os treinos do atleta com data entre os limites inclusivos, com exercícios ordenados por `position ASC`, em `date ASC`; `findForCoach(userId, now)` devolve os treinos do atleta da data local 14 dias antes a 14 dias depois de `now`, inclusive, com exercícios em `position ASC`, em `date ASC`, no máximo 29 pela unicidade das datas, e nenhuma das duas leituras escreve no banco.

**Teste previsto:** unidade, `src/strength-workouts/strength-workouts.service.spec.ts`, "monta o histórico com até três treinos concluídos, nome exato após trim, ordem por data desc e valores atuais", "ignora treino não concluído, de outro atleta, excluído e nome com caixa ou acento diferente", "exclui o próprio treino do histórico mesmo concluído", "editar treino concluído altera o histórico na próxima leitura", "lista treinos do atleta entre limites inclusivos em date ASC com exercícios por position em findInDateRange", e "busca treinos do coach de 14 dias atrás a 14 dias à frente em date ASC, sem escrever".

### CA6

**Marca:** revisão humana

**Cenário:** Dado o arquivo `src/strength-workouts/strength-workouts.service.spec.ts` e o resumo de verificação da implementação, quando quem revisa confere, então o spec usa repositórios, transação e relógio dublados, sem Postgres, Redis, OpenAI ou chamada de rede, e cobre criação/validação, datas passada/hoje/futura, unicidade e colisão com `workoutId`, listagem/by-date/detalhe, histórico (três, nome exato, concluídos, exclui o atual, valores atuais), edição, concluir/desconcluir, cópia independente, exclusão, escopo por `userId` e ausência de escrita em Sessão/Atividade; não existe spec próprio do controller; `npx jest src/strength-workouts/strength-workouts.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam no backend.

## Contrato

Rotas: nove rotas novas em `/api/v1/strength-workouts` (seis de leitura/escrita de recurso e três ações de `:id`), descritas abaixo. Eventos: nenhum é criado, alterado ou removido. Tabelas: duas tabelas novas (`strength_workouts` e `strength_workout_exercises`); nenhuma tabela existente muda.

Os donos do contrato já receberam o delta da F10 no commit da spec: `docs/hld.md` §8 lista as nove rotas e `docs/lld.md` §4.1/§4.2 descrevem as tabelas e `§8.18` registra rotas, validação e regras. Nesta tarefa, a implementação remove os marcadores `(F10, planejado)` do escopo do backend e registra o as-built (`CA6`).

Formas de resposta (JSON da API em `snake_case`; o client converte para `camelCase`):

- **Detalhe (`StrengthWorkoutView`):** `{ id, user_id, date, name, completed, created_at, updated_at, exercises: [{ id, position, name, sets, reps, load_kg, history: [{ date, sets, reps, load_kg }] }] }`. `history` é um array, vazio quando não há registros; os timestamps são ISO em UTC.
- **Resumo:** o mesmo objeto sem `history` em cada exercício.

### `GET /api/v1/strength-workouts` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com a lista de treinos do atleta no formato resumido, ordenada por `date DESC` e exercícios por `position ASC`; `[]` se não houver treino; sem `history`. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `GET /api/v1/strength-workouts/by-date` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `date` na query, obrigatório, string `YYYY-MM-DD` no calendário local; data ausente, fora do formato ou inexistente é `400 INVALID_STRENGTH_DATE`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com o treino do atleta na data no formato resumido, com exercícios por `position ASC` e sem `history`, ou `null` se não existir. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 INVALID_STRENGTH_DATE` para data ausente, fora de `YYYY-MM-DD` ou sem existência no calendário; `400` de entrada inválida do DTO de query (parâmetro desconhecido ou tipo inválido); `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `GET /api/v1/strength-workouts/:id` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório, string UUID do treino; id malformado, inexistente ou de outro atleta é `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com o treino no formato de detalhe, exercícios por `position ASC` e `history` por exercício (até três registros `{ date, sets, reps, load_kg }`). |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `404 STRENGTH_WORKOUT_NOT_FOUND` para id malformado, inexistente ou de outro atleta; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `POST /api/v1/strength-workouts` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | `{ date, name, exercises: [{ name, sets, reps, loadKg }] }` obrigatório; `date` string `YYYY-MM-DD` local (passada, hoje ou futura), `name` e nome de exercício não vazios após trim, ao menos um exercício, `sets` e `reps` inteiros ≥ 1 e `loadKg` número ≥ 0; DTO com `class-validator` e `ValidationPipe` global (`whitelist`/`forbidNonWhitelisted`), que recusa campos extras com `400`. |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `201` com o treino criado no formato de detalhe (inclui `history`); nome trimado, `completed = false`, `exercises` com `position` 0..n−1 na ordem do array; treino e exercícios gravados na mesma transação. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida do DTO (campo ausente/tipo inválido, campo extra, limites fora do DTO); `400 INVALID_STRENGTH_DATE` para data ausente, fora de `YYYY-MM-DD` ou sem existência no calendário; `400 INVALID_STRENGTH_WORKOUT` para nome vazio após trim, lista vazia ou valor fora dos limites apanhado pelo service; `400 STRENGTH_WORKOUT_DATE_TAKEN` com `{ code, message, workoutId }` do treino existente quando a data já está ocupada pelo atleta, sem gravar parcial; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `PUT /api/v1/strength-workouts/:id` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório, string UUID do treino; id malformado, inexistente ou de outro atleta é `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| Corpo da requisição | `{ name, exercises: [{ name, sets, reps, loadKg }] }` obrigatório, com as mesmas regras de nome, lista e limites da criação; `date` e `completed` não são campos do DTO e são recusados pelo `ValidationPipe` global com `400`. |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `200` com o treino atualizado no formato de detalhe (inclui `history`); substitui nome e lista de exercícios na mesma transação preservando `id`, `date`, `completed` e a ordem enviada (`position` 0..n−1); funciona antes e depois de concluído. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida do DTO (incluindo `date`/`completed` ou campo extra); `400 INVALID_STRENGTH_WORKOUT` para nome vazio após trim, lista vazia ou valor fora dos limites apanhado pelo service; `404 STRENGTH_WORKOUT_NOT_FOUND` para id malformado, inexistente ou de outro atleta; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `POST /api/v1/strength-workouts/:id/complete` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório, string UUID do treino; id malformado, inexistente ou de outro atleta é `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` (`@HttpCode(200)`) com o treino no formato de detalhe (inclui `history`) e `completed = true`; repetir a chamada é idempotente e não cria nem altera Atividade, Sessão, Plano ou Strava. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `404 STRENGTH_WORKOUT_NOT_FOUND` para id malformado, inexistente ou de outro atleta; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `POST /api/v1/strength-workouts/:id/uncomplete` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório, string UUID do treino; id malformado, inexistente ou de outro atleta é `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` (`@HttpCode(200)`) com o treino no formato de detalhe (inclui `history`) e `completed = false`; repetir a chamada é idempotente e não cria nem altera Atividade, Sessão, Plano ou Strava. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `404 STRENGTH_WORKOUT_NOT_FOUND` para id malformado, inexistente ou de outro atleta; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `POST /api/v1/strength-workouts/:id/copy` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório, string UUID do treino de origem; id malformado, inexistente ou de outro atleta é `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| Corpo da requisição | `{ date }` obrigatório; `date` string `YYYY-MM-DD` local de destino, qualquer data passada, hoje ou futura; DTO com `class-validator` e `ValidationPipe` global, que recusa campos extras com `400`. |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `201` com o treino novo no formato de detalhe (inclui `history`); copia nome e exercícios (nome, séries, repetições, carga e `position` 0..n−1) para linhas novas, com `id` novo e `completed = false`, independente do original; origem e destino na mesma transação. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida do DTO (campo ausente/tipo inválido ou campo extra); `400 INVALID_STRENGTH_DATE` para data de destino ausente, fora de `YYYY-MM-DD` ou sem existência no calendário; `400 STRENGTH_WORKOUT_DATE_TAKEN` com `{ code, message, workoutId }` do treino existente na data de destino, sem gravar parcial; `404 STRENGTH_WORKOUT_NOT_FOUND` para origem malformada, inexistente ou de outro atleta; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `DELETE /api/v1/strength-workouts/:id` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório, string UUID do treino; id malformado, inexistente ou de outro atleta é `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com `{ deleted: true, id }` (UUID do treino removido); apaga treino planejado ou concluído e os exercícios saem em cascata pela FK `workoutId`. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `404 STRENGTH_WORKOUT_NOT_FOUND` para id malformado, inexistente ou de outro atleta; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `strength_workouts` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | não | — | Escopo do atleta, sem FK explícita, como `training_plans.userId`. |
| `date` | varchar | não | — | Data local do treino em `YYYY-MM-DD`; validada no service/DTO; sem `CHECK` e sem conversão de fuso. |
| `name` | varchar | não | — | Nome livre do treino, não vazio após trim, gravado trimado. |
| `completed` | boolean | não | `false` | Conclusão manual; não depende de Strava nem de Atividade. |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria. |

- Chave primária: `id`.
- Única: `(userId, date)` — garante no máximo um treino por atleta e data, inclusive sob concorrência.
- Chaves estrangeiras: nenhuma; `userId` é escopo sem FK explícita.
- Índices: único `UQ_strength_workouts_user_date` em `(userId, date)`.
- Restrições escritas à mão: nenhuma; formato da data e trim do nome são validados no service/DTO, sem `CHECK`. Sem migration versionada (`LLD §20`); em desenvolvimento a tabela nasce por `synchronize`.

### `strength_workout_exercises` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `workoutId` | uuid | não | — | FK para `strength_workouts.id` com `ON DELETE CASCADE`. |
| `position` | int | não | — | Ordem do exercício no treino (0-based), igual à ordem do array enviado. |
| `name` | varchar | não | — | Nome livre do exercício, gravado trimado; o histórico compara o nome exato após trim. |
| `sets` | int | não | — | Número de séries, inteiro ≥ 1. |
| `reps` | int | não | — | Número de repetições por série, inteiro ≥ 1. |
| `loadKg` | double precision | não | — | Carga em kg ≥ 0; zero representa peso corporal. |

- Chave primária: `id`.
- Única: nenhuma.
- Chave estrangeira: `workoutId` → `strength_workouts(id)` com `ON DELETE CASCADE`.
- Índices: `IDX_strength_workout_exercises_workout` em `workoutId`; `IDX_strength_workout_exercises_name` em `name`.
- Restrições escritas à mão: nenhuma; limites de `sets`, `reps` e `loadKg` são validados no service/DTO, sem `CHECK`. Sem migration versionada (`LLD §20`); em desenvolvimento a tabela nasce por `synchronize`.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET /strength-workouts` responde `200` com a lista do atleta em `date DESC`, exercícios por `position ASC` e `[]` quando vazia | `CA2` (service) e revisão do controller em `CA2` para a rota e a resposta resumida |
| `GET /strength-workouts/by-date` responde `200` com o treino ou `null` | `CA2`; a rota é declarada antes de `:id` na revisão do controller em `CA2` |
| `GET /strength-workouts/by-date` com data ausente, fora de `YYYY-MM-DD` ou inexistente responde `400 INVALID_STRENGTH_DATE` | `CA3` (validação no service) e revisão do DTO/controller em `CA2` |
| `GET /strength-workouts/:id` responde `200` com exercícios e `history` até três registros | `CA2` e `CA5` |
| `GET /strength-workouts/:id` com id malformado, inexistente ou de outro atleta responde `404 STRENGTH_WORKOUT_NOT_FOUND` | `CA2`; `CA4` cobre o mesmo `404` nas demais rotas de `:id` |
| `POST /strength-workouts` responde `201` com o detalhe criado, nome trimado, `completed = false` e `position` 0..n−1 | `CA3` (service) e revisão do controller em `CA2` para o status `201` |
| `POST /strength-workouts` recusa data inválida com `400 INVALID_STRENGTH_DATE` e nome/lista/limites inválidos com `400 INVALID_STRENGTH_WORKOUT` | `CA3`; o DTO e seus `400` de tipo/campo extra são revisados em `CA6` |
| `POST /strength-workouts` e `POST /strength-workouts/:id/copy` recusam data ocupada com `400 STRENGTH_WORKOUT_DATE_TAKEN` e `workoutId`, sem parcial, inclusive sob concorrência | `CA3` e `CA4` |
| `PUT /strength-workouts/:id` responde `200` preservando `id`/`date`/`completed`, substituindo exercícios e aceitando treino concluído | `CA4` |
| `PUT /strength-workouts/:id` recusa lista vazia/nome inválido com `400 INVALID_STRENGTH_WORKOUT` e `date`/`completed` ou campo extra com `400` de DTO | `CA4` (service) e revisão do DTO/`ValidationPipe` em `CA4` e `CA6`, sem teste HTTP porque o controller não tem spec (`spec §8.1`) |
| `PUT /strength-workouts/:id` com id malformado, inexistente ou de outro atleta responde `404 STRENGTH_WORKOUT_NOT_FOUND` | `CA4` |
| `POST /strength-workouts/:id/complete` responde `200` com `completed = true` idempotente e sem escrita em Atividade/Sessão/Plano/Strava | `CA4`; o `@HttpCode(200)` é revisado no controller em `CA2` |
| `POST /strength-workouts/:id/uncomplete` responde `200` com `completed = false` idempotente e sem escrita em Atividade/Sessão/Plano/Strava | `CA4`; o `@HttpCode(200)` é revisado no controller em `CA2` |
| `POST /strength-workouts/:id/copy` responde `201` com treino novo independente, `completed = false`, `position` preservada e `history` do novo | `CA4` (service) e revisão do controller em `CA2` para o status `201` |
| `POST /strength-workouts/:id/copy` com data de destino inválida responde `400 INVALID_STRENGTH_DATE`; com origem malformada/inexistente/de outro atleta responde `404 STRENGTH_WORKOUT_NOT_FOUND` | `CA3` e `CA4` |
| `DELETE /strength-workouts/:id` responde `200` com `{ deleted: true, id }` e remove exercícios em cascata | `CA4` |
| `DELETE /strength-workouts/:id` com id malformado, inexistente ou de outro atleta responde `404 STRENGTH_WORKOUT_NOT_FOUND` | `CA4` |
| `401` nas nove rotas sem sessão e escopo por `userId` | `CA2` (revisão do controller/service; `AuthSessionService` é o compartilhado) e `CA4`/`CA5` (escopo por `userId` no service) |
| `400` de validação do DTO fora dos casos de regra (tipo inválido, campo extra) | Nenhum critério dedicado: é o `ValidationPipe` global (`LLD §3.1`), conferido na revisão dos DTOs no diff em `CA6`, sem teste HTTP porque o controller não tem spec (`spec §8.1`) |
| `500` em falha de banco/infraestrutura propagada pelo Nest | Nenhum critério: sem caminho de erro próprio; o erro do repositório/transação propaga e é conferido na revisão do service/controller em `CA6` |
| `strength_workouts` criada com colunas, UUID v7 em `@BeforeInsert`, único `(userId, date)`, sem FK e sem `CHECK` | `CA1`; o comportamento do único sob concorrência é provado em `CA3` |
| `strength_workout_exercises` criada com colunas, UUID v7, FK `workoutId` em cascata, índices em `workoutId` e `name`, sem `CHECK` | `CA1`; a remoção em cascata é provada em `CA4` |
| Nenhuma rota, evento ou tabela além das nove rotas e duas tabelas acima | Documento: a conferência do fim da tarefa compara o diff com `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2/§8.18; `CA1`/`CA2`/`CA6` revisam os itens novos |

## Decisões

- O módulo `StrengthWorkoutsModule` registra apenas `StrengthWorkout` e `StrengthWorkoutExercise` em `TypeOrmModule.forFeature`, importa `SessionModule` e exporta `StrengthWorkoutsService`; controller e service ficam no módulo sem `AiModule` ou Redis. Motivo: `CA1`, `LLD §8.18` e `§19.2`; a tarefa 02 importa o service exportado sem ciclo, e a tarefa atual não cria dependência de IA nem fila.
- As nove rotas ficam em `StrengthWorkoutsController`, com `by-date` declarado antes de `:id` e todas resolvendo o atleta por `AuthSessionService.resolveUserId(req)`; `complete` e `uncomplete` têm `@HttpCode(200)`, `copy` e `create` usam o `201` padrão e `DELETE` devolve `{ deleted: true, id }`. O controller é fino (resolve sessão, recebe DTO e delega) e não tem spec próprio, conforme `spec §2.7`/§8.1; a existência das rotas e o status são revisados no diff em `CA2`. Motivo: `CA2`, `CA4`, `LLD §8.18` e `§19.1`.
- Os DTOs ficam em `src/strength-workouts/dto/` e usam `class-validator` com o `ValidationPipe` global (`whitelist`/`forbidNonWhitelisted`). Para os campos que têm código de erro de regra próprio (data, nomes e lista de exercícios), o DTO cobre tipo/estrutura e deixa presença/formato/calendário/trim para o service emitir `INVALID_STRENGTH_DATE`/`INVALID_STRENGTH_WORKOUT` também no HTTP; `sets`/`reps`/`loadKg` são validados pelo DTO (`IsInt`/`Min`, `IsNumber`/`Min`) e revalidados no service para quem chama direto e para o spec. O DTO de edição não declara `date` nem `completed`, então o `forbidNonWhitelisted` os recusa com `400`. Motivo: `CA3`, `CA4`, a tabela de erros de `spec §5.1` e a receita de `LLD §19.1`; evita que a validação de tipo/fronteira do DTO esconda os códigos de regra definidos na spec.
- A validação de data fica no service (helper de calendário local com formato `YYYY-MM-DD` e checagem de ano/mês/dia no fuso local do servidor); aceita qualquer data passada, hoje ou futura, sem checar Meta, Plano, idade ou Strava. Ids de treino são validados como UUID antes de qualquer consulta nas seis rotas de `:id` (`GET`, `PUT`, `complete`, `uncomplete`, `copy`, `DELETE`) e id malformado cai em `404 STRENGTH_WORKOUT_NOT_FOUND`, sem erro de cast do Postgres. Motivo: `CA3`, `CA4`, `spec §2.2`/§6.2 e `LLD §8.18`; evita `500` por `invalid input syntax for type uuid` e mantém a regra de datas da spec.
- Os erros de regra saem como `BadRequestException({ code, message, ... })`/`NotFoundException({ code, message })` com `code` em `SCREAMING_SNAKE_CASE` e mensagem em pt-BR; `STRENGTH_WORKOUT_DATE_TAKEN` inclui `workoutId` (o identificador em `camelCase` exigido em `CA3`/`spec §5.1`), mesmo com o restante do JSON de sucesso em `snake_case`. Motivo: `CA3`, `CA4`, `spec §5.1` e `LLD §2`; o frontend preserva exatamente `workoutId` no `ApiError` na tarefa 03.
- A persistência de criação, cópia e edição roda em transação via `manager.transaction` do repositório de treino (`manager.getRepository(StrengthWorkout)`/`StrengthWorkoutExercise`), com o `id` das entidades novas gerado em `@BeforeInsert` (UUID v7). Antes de gravar, o service procura o treino do atleta na data (`userId + date`) e lança `STRENGTH_WORKOUT_DATE_TAKEN` com o `workoutId`; se a gravação falhar por violação do índice único `(userId, date)` (código `23505` em `err.code` ou `err.driverError.code`), a transação faz rollback, o erro é capturado fora dela, o service relê o treino existente e responde o mesmo erro com o `workoutId` (ou repropaga se não houver registro). Motivo: `CA3` e `LLD §8.18`; a leitura prévia cobre o fluxo normal com mensagem amigável e o índice único cobre a corrida sob concorrência sem deixar parcial.
- Na edição, o service carrega o treino por `id + userId` dentro da transação, grava apenas o novo `name` mantendo `id`, `date` e `completed`, apaga as linhas antigas de exercício por `workoutId` e grava as novas com `position` 0..n−1 na ordem do array; lista vazia ou nome inválido é recusada antes de qualquer escrita. Motivo: `CA4` e `spec §2.2`/§4.2; a substituição preserva o identificador do treino e a data/conclusão não são editáveis pelo corpo.
- Concluir/desconcluir valida id e existência por `id + userId`, grava somente o booleano `completed` no treino (idempotente nas duas direções) e devolve o detalhe atualizado; excluir carrega/valida o treino por `id + userId`, apaga a linha do treino e deixa a FK `workoutId` em `ON DELETE CASCADE` remover os exercícios. O service não injeta nem importa repositórios de `Activity`, `TrainingSession`, `TrainingPlan` ou Strava, então essa escrita não tem caminho. Motivo: `CA4`, `spec §2.3`/§6.1 e `LLD §8.18`; a cópia e o ciclo de conclusão ficam independentes de Atividade/Strava.
- A cópia carrega a origem com exercícios ordenados por `position`, valida a data de destino e a colisão antes de gravar, e cria novas instâncias de treino e exercício sem copiar `id`/`completed`/timestamps; a nova linha nasce `completed = false`, com o mesmo nome, exercícios, séries, repetições, cargas e posições, em transação com a mesma proteção de corrida da criação. Motivo: `CA3`, `CA4` e `spec §2.2`.
- O histórico é derivado na leitura do detalhe: para cada exercício do treino atual consulta as linhas de exercício cujo treino é do mesmo `userId`, tem `completed = true`, `id` diferente do treino atual e `name` igual ao nome já trimado (comparação exata, sensível a caixa/acento), ordenando por `workout.date DESC` e limitando a três; cada registro é `{ date, sets, reps, loadKg }` lido da linha atual do exercício. O treino atual fica fora mesmo quando `completed = true`; treino não concluído, de outro atleta ou excluído não aparece. O detalhe sempre devolve `history` como array (vazio se não houver). Motivo: `CA5`, `spec §2.3`/§2.7 e `LLD §4.2`/§8.18; não existe tabela de histórico.
- `findInDateRange(userId, fromYmd, toYmd)` e `findForCoach(userId, now = new Date())` ficam públicas no service, filtram por `userId`, incluem exercícios ordenados por `position ASC` e devolvem treinos em `date ASC`; `findInDateRange` inclui os dois limites (strings `YYYY-MM-DD`), e `findForCoach` calcula no calendário local do servidor a data `now - 14 dias` e `now + 14 dias` (inclusive) e não aplica `take` extra porque a unicidade `(userId, date)` limita a 29. As duas são só leitura e devolvem as entidades internas (não a view `snake_case`), para o Balanço e o chat as formatarem nos seus contextos na tarefa 02. Motivo: `CA5` e `LLD §8.18`; `spec §2.5`/§5.2 deixa o formato de `treinosDeForca` para a tarefa 02.
- As respostas das rotas são montadas por um mapeador interno do service para a view em `snake_case` (`user_id`, `load_kg`, `created_at`, `updated_at`); a lista e `by-date` usam a forma resumida sem `history`, e `GET /:id`, criar, editar, concluir, desconcluir e copiar usam o detalhe com `history`. Os DTOs de entrada continuam com os nomes do contrato (`date`, `name`, `exercises`, `loadKg`). Motivo: `spec §5.1`, `HLD §9` item 9 e `LLD §17.3`; o client converte `snake_case` → `camelCase`, e os campos extras do DTO continuam proibidos.
- O relógio entra em `findForCoach` como parâmetro opcional `now = new Date()`, como nos demais services do projeto; o service não usa relógio para criar, editar ou copiar porque qualquer data é aceita e os timestamps são das colunas de auditoria. Motivo: `CA5`/`CA6` permitem dublar a janela do coach sem introduzir um provider de relógio novo.
- Nenhuma seed, backfill ou migration versionada: as tabelas novas nascem de `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`), como as demais entregas sem migration (`spec §4.3`, `LLD §20`); produção continua dependendo da solução de migrations fora do escopo. Motivo: `spec §4.3` e escopo da tarefa.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/strength-workouts/entities/strength-workout.entity.ts` (novo): `StrengthWorkout` (`@Entity('strength_workouts')`), colunas do contrato, índice único `(userId, date)`, relação `OneToMany` para exercícios e `@BeforeInsert` com `v7` do `uuid`.
- `veltra-backend/src/strength-workouts/entities/strength-workout-exercise.entity.ts` (novo): `StrengthWorkoutExercise` (`@Entity('strength_workout_exercises')`), colunas do contrato, `ManyToOne` para `StrengthWorkout` com `onDelete: 'CASCADE'`, `@JoinColumn({ name: 'workoutId' })`, índices em `workoutId` e `name` e `@BeforeInsert` com `v7`.
- `veltra-backend/src/strength-workouts/dto/create-strength-workout.dto.ts` (novo): `StrengthWorkoutExerciseDto` (`name`, `sets`, `reps`, `loadKg`) e `CreateStrengthWorkoutDto` (`date`, `name`, `exercises`) com os decorators de tipo/limite e `@ValidateNested`/`@Type`.
- `veltra-backend/src/strength-workouts/dto/update-strength-workout.dto.ts` (novo): `UpdateStrengthWorkoutDto` com `name` e `exercises` (sem `date`/`completed`), usando o DTO de exercício.
- `veltra-backend/src/strength-workouts/dto/copy-strength-workout.dto.ts` (novo): `CopyStrengthWorkoutDto` com `date`.
- `veltra-backend/src/strength-workouts/dto/get-strength-workout-by-date.dto.ts` (novo): DTO de query com `date`.
- `veltra-backend/src/strength-workouts/strength-workouts.service.ts` (novo): `StrengthWorkoutsService` com `findAll(userId)`, `findByDate(userId, date)`, `findOne(userId, id)`, `create(userId, dto)`, `update(userId, id, dto)`, `complete(userId, id)`, `uncomplete(userId, id)`, `copy(userId, id, dto)`, `remove(userId, id)`, além das leituras públicas `findInDateRange(userId, fromYmd, toYmd)` e `findForCoach(userId, now?)`; tipos `StrengthWorkoutView`/exercício/histórico, helpers privados de data, validação, colisão, histórico e mapeamento `snake_case`.
- `veltra-backend/src/strength-workouts/strength-workouts.controller.ts` (novo): `StrengthWorkoutsController` com as nove rotas em `@Controller('strength-workouts')`, `by-date` antes de `:id`, `@HttpCode(200)` em `complete`/`uncomplete`, `AuthSessionService.resolveUserId(req)` em todas e delegação ao service.
- `veltra-backend/src/strength-workouts/strength-workouts.module.ts` (novo): `StrengthWorkoutsModule` com `TypeOrmModule.forFeature([StrengthWorkout, StrengthWorkoutExercise])`, `SessionModule`, controller, provider e exportação do service.
- `veltra-backend/src/app.module.ts` (alterado): importa `StrengthWorkoutsModule` na lista de imports.
- `veltra-backend/src/strength-workouts/strength-workouts.service.spec.ts` (novo): único spec novo, com repositórios, transação e relógio dublados (sem Postgres/Redis/OpenAI), cobrindo `CA3`–`CA6`; sem spec de controller.

## Testes existentes que mudam

Nenhum. O spec novo é isolado em `src/strength-workouts/strength-workouts.service.spec.ts`; os specs de corrida, Balanço, chat, coach e entidades existentes não mudam nesta tarefa. O mock de `uuid` em `src/__mocks__/uuid.ts` já existe e é usado pelo novo spec para os UUIDs v7.

## Mudança de dados

Nenhuma seed ou backfill. Duas tabelas novas (`strength_workouts` e `strength_workout_exercises`) nascem pelo `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`); não há migration versionada nesta entrega (`spec §4.3`, `LLD §20`), e produção continua dependendo da solução de migrations fora do escopo.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/hld.md` (§5.2, §6.14, §7, §8, §9 item 11, §10 e §11) e o `docs/lld.md` (§3.2, §4.1, §4.2, §8.18, §18.3, §19.1, §19.2 e §20) já receberam o delta da F10 marcado como `(F10, planejado)` no commit da spec; a implementação desta tarefa remove os marcadores `(F10, planejado)` do escopo do backend e registra o as-built conforme o "LLD a atualizar" da tarefa, sem alterar o texto dos critérios nem antecipar as tarefas 02–04.
