# Plano da F12-T01: Volume híbrido, Check-in semanal e Alerta de excesso no backend

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere a entidade `WeeklyCheckIn`, o `TrainingVolumeModule`, o `AppModule`, o controller e o service, então encontra a tabela `weekly_checkins` com `id` uuid PK gerado com UUID v7 no `@BeforeInsert`, `userId`, `weekStart`, `level`, `note` nullable e auditoria `createdAt`/`updatedAt`; índice único `UQ_weekly_checkins_user_week` em `(userId, weekStart)`, sem FK explícita, sem `CHECK` e sem migration versionada; o módulo registra `WeeklyCheckIn`, `Goal`, `TrainingPlan`, `TrainingSession`, `Activity`, `StrengthWorkout`, `StrengthWorkoutExercise` e `User` em `TypeOrmModule.forFeature`, importa `SessionModule` (não `AuthModule`), não depende de `AiModule` nem de Redis, exporta `TrainingVolumeService` e é importado pelo `AppModule`; o controller declara as três rotas, usa `AuthSessionService.resolveUserId(req)` como única porta de resolução do atleta e delega ao service sem regra própria, e o service filtra plano, atividades, treinos de força e Check-in por `userId`.

### CA2

**Marca:** teste de unidade

**Cenário:** Dado o `TrainingVolumeService` com repositórios e relógio dublados, quando chama `getWeekly` com e sem `weekStart`, então sem `weekStart` usa a semana local atual; um `YYYY-MM-DD` de segunda e um ISO de segunda normalizam para o mesmo `week_start` no formato de `weekly_reviews.weekStart` (segunda local 00:00 em `toISOString()`); data inválida ou que não é segunda lança `400 INVALID_WEEK`; a resposta `WeeklyVolumeView` em `snake_case` traz `week_start`, `has_plan`, `run.planned_meters` (`null` sem plano vigente e soma das sessões não-descanso com plano), `run.actual_meters`, `strength_volume_sets`, `check_in` e `excess_alert`; semana futura devolve `run.actual_meters = 0`, `strength_volume_sets = 0` e `excess_alert = null`, ainda resolvendo `has_plan`/`planned_meters` do plano vigente.

**Teste previsto:** unidade, `veltra-backend/src/training-volume/training-volume.service.spec.ts`, "usa a semana local atual quando weekStart está ausente", "normaliza YYYY-MM-DD e ISO de segunda no mesmo week_start de weekly_reviews", "recusa weekStart inválido ou que não é segunda com INVALID_WEEK", "devolve planned_meters null sem plano vigente e a soma das sessões não-descanso com plano", "zera realizado e força e devolve excess_alert null em semana futura" e "monta WeeklyVolumeView em snake_case com check_in e excess_alert anuláveis".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado o `TrainingVolumeService` com relógio e repositórios dublados, quando `getWeekly` avalia uma semana, então a regra pura considera somente atividades de corrida `RUN_SPORTS` e Treinos de força `completed` na janela local `[segunda, domingo+1)`; corrida com plano dispara apenas quando `actual - planned >= 1000` **e** `actual > planned × 1,15`, somando só sessões não-`rest`; corrida sem plano dispara apenas com base de 3 semanas completas anteriores dividida por 3, ao menos 2 semanas com corrida, e as mesmas margens; Volume de força dispara apenas quando `actual > média × 1,2`, com ao menos 2 das 3 semanas anteriores com Treino de força concluído; frequência dispara com 7 dias treinados ou 6 dias consecutivos dentro da semana com ao menos um Treino de força concluído na sequência; o resultado é no máximo um alerta com todos os motivos atingidos, em ordem determinística, com códigos `run_above_plan`, `run_above_history`, `strength_above_history` e `frequency` e mensagens determinísticas em pt-BR; semana futura, semana sem dados ou sem base, treino não concluído e treino/atividade de outro atleta não disparam; Check-in "Pesado"/"Muito pesado" sozinho não dispara, mas com excesso marca `check_in_aggravating` e a mensagem cita o Check-in como agravante; corrigir ou excluir atividade/treino muda o resultado na leitura seguinte.

**Teste previsto:** unidade, `veltra-backend/src/training-volume/training-volume.service.spec.ts`, "dispara corrida acima do plano só com 1 km e 15%, exclui rest e ignora dados fora da janela", "dispara corrida sem plano pela média das 3 semanas dividida por 3 com base mínima de 2 semanas", "dispara Volume de força estritamente acima de 120% da média com base mínima de 2 semanas", "dispara frequência com 7 dias treinados ou 6 consecutivos com Treino de força concluído", "devolve um único alerta com todos os motivos em ordem determinística e mensagens em pt-BR", "não dispara em semana futura, sem dados ou sem base e não dispara só por Check-in", "marca check_in_aggravating com Check-in Pesado/Muito pesado quando há excesso e cita o agravante" e "recalcula o alerta na leitura seguinte após corrigir ou excluir atividade ou treino, isolando outro atleta".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado o `TrainingVolumeService` com relógio e repositórios dublados, quando chama `getCheckIns` e `saveCheckIn`, então `getCheckIns` devolve `current_week_start`, `current` com `editable` e `check_in` da semana local atual e `history` com os Check-ins congelados em ordem decrescente de `weekStart`, só do atleta, sem paginação e com ou sem Meta/Plano vigente; `saveCheckIn` cria ou edita o Check-in da semana atual por upsert de `(userId, weekStart)` preservando o `id`, aceita os níveis `leve`, `adequado`, `pesado` e `muito_pesado`, trima a nota e a transforma em `null` quando vazia ou omitida, recusa nota com mais de 500 caracteres e nível inválido com `400 INVALID_CHECKIN`; semana passada ou já congelada (`now >= weekEnd`) responde `400 CHECKIN_FROZEN`, semana futura responde `400 CHECKIN_NOT_OPEN`, e `weekStart` inválido ou não segunda responde `400 INVALID_WEEK`, sem alterar o registro existente em erro.

**Teste previsto:** unidade, `veltra-backend/src/training-volume/training-volume.service.spec.ts`, "cria o Check-in da semana atual nos quatro níveis e trima a nota, vazia vira null", "edita o Check-in da semana atual preservando o id e substitui a nota", "congela semana passada com CHECKIN_FROZEN e recusa semana futura com CHECKIN_NOT_OPEN sem alterar", "recusa nível inválido, nota acima de 500 caracteres e semana não segunda com INVALID_CHECKIN ou INVALID_WEEK", "lista a semana atual editável e o histórico congelado em ordem decrescente com ou sem Meta/Plano" e "isola leitura e escrita do Check-in por userId".

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e a execução dos comandos no backend, quando quem revisa confere o spec novo `training-volume.service.spec.ts`, então encontra casos com repositórios e relógio dublados, sem Postgres, Redis, OpenAI ou runner de frontend, cobrindo critérios e limites do alerta, janela local, semana futura/sem base, todos os motivos, agravante, recálculo após mudança de dados, Check-in (criação/edição/congelamento/histórico/validação/escopo), leitura semanal com e sem plano e erros; `npx jest src/training-volume/training-volume.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam sem regressão das três suítes de DI conhecidas.

### CA6

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa procura migration nova e mudanças de regra, então não encontra migration versionada, seed ou backfill; nenhum arquivo de Analytics, Health, TrainingPlans, Insights, Achievements, BodyMeasurements, WeeklyReviews, Coach, CoachUpdates, StrengthWorkouts ou Activities muda de regra; o único arquivo existente alterado fora do módulo novo é `src/app.module.ts` para importar `TrainingVolumeModule`; nenhum treino, atividade, plano ou Check-in de outro atleta é lido ou alterado, e o spec prova o escopo por `userId` na leitura semanal e no Check-in.

## Contrato

Rotas: três rotas novas sob `/api/v1` (`GET /api/v1/training-volume/weekly`, `GET /api/v1/weekly-checkins` e `PUT /api/v1/weekly-checkins/:weekStart`), autenticadas pela sessão e escopadas por `userId`. Eventos: nenhum é criado, alterado ou removido. Tabelas: uma tabela nova, `weekly_checkins`; nenhuma tabela existente muda nesta tarefa (as colunas e integrações das tarefas 02 e 03 ficam fora deste contrato).

Os donos do contrato já receberam o delta da F12 `(F12, planejado)` no commit da spec: `docs/hld.md` §8 lista as três rotas, `docs/hld.md` §7 e `docs/lld.md` §4.1/§4.2 descrevem `weekly_checkins`, e `docs/lld.md` §11.14 registra rotas, forma da leitura, regra do alerta, Check-in e erros. A implementação troca os marcadores do escopo backend por `(F12, entregue)` e completa o as-built.

### `GET /api/v1/training-volume/weekly` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `weekStart` opcional na query, string em `YYYY-MM-DD` ou ISO de segunda-feira; ausente usa a semana local atual; `YYYY-MM-DD` e ISO de segunda normalizam para o mesmo `week_start` no formato de `weekly_reviews.weekStart` (segunda local 00:00 em ISO UTC). `weekStart` inválido, inexistente ou que não é segunda é `400 INVALID_WEEK`; query desconhecida ou de tipo inválido é recusada pelo DTO/`ValidationPipe` global com `400`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com `WeeklyVolumeView` em `snake_case`: `{ "week_start": "ISO", "has_plan": boolean, "run": { "planned_meters": number \| null, "actual_meters": number }, "strength_volume_sets": number, "check_in": { "id": "uuid", "week_start": "ISO", "level": "leve" \| "adequado" \| "pesado" \| "muito_pesado", "note": string \| null, "editable": boolean, "created_at": string \| null, "updated_at": string \| null } \| null, "excess_alert": { "active": true, "reasons": [{ "code": "run_above_plan" \| "run_above_history" \| "strength_above_history" \| "frequency", "message": string }], "check_in_aggravating": boolean } \| null }`. `planned_meters` é `null` com `has_plan = false`; `actual_meters` e `strength_volume_sets` são a soma da janela local da semana (corridas `RUN_SPORTS` e Séries de Treinos de força `completed`), zerados em semana futura; `check_in` é o registro da semana ou `null`; `excess_alert` é `null` quando nenhum critério dispara e, quando ativo, traz todos os motivos em ordem determinística; `editable` é verdadeiro só na semana local atual. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 INVALID_WEEK` para `weekStart` inválido, inexistente ou não segunda; `400` de entrada inválida do DTO (query desconhecida ou tipo inválido); `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `GET /api/v1/weekly-checkins` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com `{ "current_week_start": "ISO", "current": { "editable": boolean, "check_in": WeeklyCheckIn \| null }, "history": WeeklyCheckIn[] }`, em que `WeeklyCheckIn` é `{ "id", "week_start", "level", "note", "editable", "created_at", "updated_at" }`. `current_week_start` é a semana local atual; `current` traz o Check-in da semana atual (ou `null`) e `editable`; `history` traz somente os Check-ins congelados (`weekStart < semana atual`), do próprio atleta, ordenados por `weekStart` decrescente, com `editable = false`, sem paginação; a rota funciona com ou sem Meta/Plano vigente. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `PUT /api/v1/weekly-checkins/:weekStart` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `weekStart` obrigatório no caminho, string em `YYYY-MM-DD` ou ISO de segunda-feira normalizada para o mesmo formato de `weekly_reviews.weekStart`; data inválida, inexistente ou não segunda é `400 INVALID_WEEK`. |
| Corpo da requisição | `PutWeeklyCheckInDto`: `{ "level": "leve" \| "adequado" \| "pesado" \| "muito_pesado", "note"?: string \| null }`. `level` é obrigatório e um dos quatro níveis; `note` é opcional, string trimada, vazia/omitida/`null` vira `null`, teto de 500 caracteres após trim. O DTO valida estrutura/tipos com `class-validator` (campos opcionais de texto para os erros de regra chegarem ao service como `INVALID_CHECKIN`; campo extra, tipo inválido e corpo malformado são recusados pelo `ValidationPipe` global com `400`); o service valida defensivamente nível, nota e semana. |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `200` com o `WeeklyCheckIn` criado ou atualizado (`id`, `week_start`, `level`, `note`, `editable`, `created_at`, `updated_at`). Só a semana local atual aceita escrita; o upsert é por `(userId, weekStart)`, preserva o `id` na edição e substitui nível e nota da linha existente; a linha nova recebe UUID v7 no `@BeforeInsert` e `editable = true`. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 INVALID_WEEK` para `weekStart` inválido, inexistente ou não segunda; `400 CHECKIN_FROZEN` para semana passada ou já congelada (`now >= weekEnd`); `400 CHECKIN_NOT_OPEN` para semana futura; `400 INVALID_CHECKIN` para `level` ausente/fora dos quatro níveis ou `note` inválida/acima de 500 caracteres; `400` de entrada inválida do DTO/`ValidationPipe`; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `weekly_checkins` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | não | — | Escopo do atleta, sem FK explícita, como `weekly_reviews.userId`. |
| `weekStart` | varchar | não | — | ISO normalizado da segunda-feira local 00:00, mesmo formato de `weekly_reviews.weekStart`; validado no service/DTO. |
| `level` | varchar | não | — | `leve`, `adequado`, `pesado` ou `muito_pesado`; validado no service/DTO, sem `CHECK`. |
| `note` | varchar | sim | — | Nota livre curta opcional, trimada; vazia vira `null`; teto de 500 caracteres validado no service/DTO, sem `CHECK`. |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria. |

- Chave primária: `id`.
- Única: índice único `UQ_weekly_checkins_user_week` em `(userId, weekStart)` — no máximo um Check-in por atleta/semana.
- Chaves estrangeiras: nenhuma; `userId` é UUID sem FK explícita.
- Índices: único `UQ_weekly_checkins_user_week` em `(userId, weekStart)`; sem índice separado em `userId` porque o único cobre o prefixo.
- Restrições escritas à mão: nenhuma. Sem `CHECK`: nível e tamanho da nota são validados no service/DTO; o congelamento não é coluna e é derivado do relógio local na leitura/escrita. Sem migration versionada (`LLD §20`); em desenvolvimento a tabela nasce por `synchronize`.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET /training-volume/weekly` responde `200` com `WeeklyVolumeView` em `snake_case`, `planned_meters` `null` sem plano e valor com plano, `actual_meters`/`strength_volume_sets` da janela e `excess_alert`/`check_in` anuláveis | `CA2` (forma, janela e sem plano) e `CA3` (cálculo do realizado/força e alerta) |
| `GET /training-volume/weekly` usa a semana local atual sem `weekStart`, normaliza `YYYY-MM-DD`/ISO de segunda ao formato de `weekly_reviews.weekStart`, zera realizado/força e omite alerta em semana futura | `CA2` |
| `GET /training-volume/weekly` recusa `400 INVALID_WEEK` para data inválida ou não segunda | `CA2` |
| `GET /training-volume/weekly` rejeita query desconhecida/tipo inválido com `400` do DTO/`ValidationPipe` | `CA1` (revisão do controller/DTO); convenção global do `ValidationPipe` |
| `GET /training-volume/weekly` responde `401` sem sessão válida e `500` em falha de banco/indisponibilidade | Nenhum critério: `401` é convenção do `AuthSessionService` e `500` é propagação padrão do Nest; `CA1` confere `resolveUserId(req)` no controller |
| `GET /weekly-checkins` responde `200` com semana atual (`editable`/`check_in`) e histórico congelado decrescente, só do atleta, com ou sem Meta/Plano | `CA4` |
| `PUT /weekly-checkins/:weekStart` responde `200` com o Check-in criado/editado, valida os quatro níveis e nota trimada/vazia `null`/teto 500, faz upsert preservando o `id` e recusa erro sem alterar | `CA4` |
| `PUT /weekly-checkins/:weekStart` recusa `400 INVALID_WEEK`, `400 CHECKIN_FROZEN`, `400 CHECKIN_NOT_OPEN` e `400 INVALID_CHECKIN` | `CA4` |
| `PUT /weekly-checkins/:weekStart` rejeita campo extra, tipo inválido ou corpo malformado com `400` do DTO/`ValidationPipe` | `CA1` (revisão do DTO/controller); convenção global do `ValidationPipe` |
| `PUT /weekly-checkins/:weekStart` responde `401` sem sessão válida e `500` em falha de banco/indisponibilidade | Nenhum critério: convenções transversais do `AuthSessionService` e do Nest; `CA1` confere `resolveUserId(req)` no controller |
| Rotas da API entregues conforme `docs/hld.md` §8 e `docs/lld.md` §11.14; controller sem regra de negócio e com `AuthSessionService.resolveUserId(req)` | `CA1` |
| Tabela `weekly_checkins` criada com colunas, PK, UUID v7 no `@BeforeInsert`, único `UQ_weekly_checkins_user_week` em `(userId, weekStart)`, sem FK, sem índice `userId` separado, sem `CHECK` e sem migration versionada | `CA1` (revisão do diff/entidade) e `CA4` (upsert por `userId` e `weekStart`) |
| Nenhum evento, tabela adicional ou mudança de tabela existente nesta tarefa | `CA6` (conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2/§11.14) |

## Decisões

- O `TrainingVolumeModule` registra `WeeklyCheckIn`, `Goal`, `TrainingPlan`, `TrainingSession`, `Activity`, `StrengthWorkout`, `StrengthWorkoutExercise` e `User` em `TypeOrmModule.forFeature`, importa `SessionModule` e exporta `TrainingVolumeService`; o `AppModule` importa o módulo. Motivo: `CA1` e `LLD §11.14`/`§19.2`; `Goal` é necessário para resolver o **Plano vigente** por `findActiveGoal`/`planBelongsToActiveGoal` como o Balanço semanal faz, sem duplicar a regra de plano ativo.
- A entidade `WeeklyCheckIn` usa `@PrimaryColumn('uuid')` com `uuidv7()` no `@BeforeInsert`, colunas `userId`, `weekStart`, `level`, `note` nullable, auditoria `createdAt`/`updatedAt` e índice único `UQ_weekly_checkins_user_week` em `(userId, weekStart)`, sem FK, sem `CHECK`, sem coluna de congelamento e sem migration versionada. Motivo: `CA1`, `CA4`, `CA6` e `LLD §4.1`/`§4.2`/`§19.2`; o congelamento é derivado do relógio e a validação fica no service/DTO.
- O módulo mantém helpers puros de calendário local em `training-volume-rules.ts` (resolução da janela seg–dom, data local `YYYY-MM-DD`, início da semana local), com o mesmo comportamento de `weekly-review-context` e o `weekStart` normalizado em `toISOString()` de segunda local 00:00. Motivo: `CA2`, `CA3`, `CA4`; espelha o formato de `weekly_reviews.weekStart` sem criar dependência de `training-volume` para `weekly-reviews`, que passará a consumir `TrainingVolumeService` na tarefa 02.
- `TrainingVolumeService` expõe `getWeekly(userId, rawWeekStart?, now = new Date())`, `getCheckIns(userId, now = new Date())` e `saveCheckIn(userId, rawWeekStart, dto, now = new Date())`, com o relógio injetável para o spec; tipos de resposta (`WeeklyVolumeView`, `WeeklyCheckInView`, `WeeklyCheckInsView`, `ExcessAlert`, `ExcessAlertReason`) e a função pura `buildExcessAlert` são exportados pelo módulo/rules para as tarefas 02 e 04 consumirem o mesmo contrato. Motivo: `CA2`–`CA5` e spec §2.4/§8.1; o controller fica fino e as rotas não reimplementam regra.
- `getWeekly` resolve primeiro a janela e depois o plano vigente daquela semana por Meta ativa + `TrainingPlan` com `userId`, `weekStart` normalizado e `goalId` da Meta; `has_plan` é verdadeiro só nesse caso e `planned_meters` é `null` sem plano ou a soma das distâncias das sessões não-`rest` com plano. As atividades de corrida são lidas por `user: { id: userId }`, `RUN_SPORTS` e `start_date` na janela de 4 semanas (avaliada + 3 anteriores) e os Treinos de força por `userId` e `date` local na mesma janela com exercícios; o realizado e o Volume de força da semana futura são forçados a zero e o alerta a `null` sem consultar dados futuros. Motivo: `CA2`, `CA3`, `CA6`, `LLD §11.14` e `§8.18`; uma leitura limitada a 4 semanas cobre corrente e base do alerta e escopa tudo pelo atleta.
- A regra pura `buildExcessAlert` recebe as atividades e os Treinos de força da janela de 4 semanas, `hasPlan`/`plannedMeters`, o nível do Check-in da semana e `now`, e devolve `null` ou um único alerta com todos os motivos; corrida com plano usa `actual - planned >= 1000` e `actual > planned * 1,15`, corrida sem plano usa a média das 3 semanas anteriores dividida por 3 com ao menos 2 semanas com corrida e as mesmas margens, força usa `actual > média * 1,2` com ao menos 2 semanas com Treino de força concluído e frequência aceita 7 dias treinados ou 6 consecutivos com ao menos um Treino de força concluído na sequência. Os motivos saem em ordem fixa (`run_above_plan` ou `run_above_history`, `strength_above_history`, `frequency`), cada item traz `{ code, message }` com mensagem determinística em pt-BR, e quando há motivo e o Check-in é "Pesado"/"Muito pesado" `check_in_aggravating` é verdadeiro com a cláusula de agravante citada na mensagem; Check-in sozinho nunca cria alerta. Motivo: `CA3`, `PRD §5` critérios 4–13/19 e `LLD §11.14`; sem persistência nem arredondamento, o resultado é recalculado a cada leitura.
- Em `saveCheckIn`, a validação segue a ordem `weekStart` válido (`INVALID_WEEK`), janela da semana (`CHECKIN_NOT_OPEN` para futura, `CHECKIN_FROZEN` para passada/congelada) e depois `level`/`note` (`INVALID_CHECKIN`); a nota é trimada, vazia ou omitida vira `null`, o teto de 500 é aplicado após trim, o upsert procura por `(userId, weekStart)` e atualiza a mesma entidade preservando o `id` (criando com UUID v7 quando não existe), e violação concorrente do único relê a linha existente para manter o `id`. O DTO declara `level` e `note` como textos opcionais para que nível ausente/inválido e nota longa cheguem ao service e emitam `INVALID_CHECKIN`, enquanto o `ValidationPipe` continua recusando campos extras, tipos inválidos e corpo malformado com `400`. Motivo: `CA4`, `LLD §11.14`/`§5.1` e `.opencode/rules/backend.md`; semana congelada/futura é recusada antes de qualquer escrita e o upsert não muda o identificador.
- `getCheckIns` resolve a semana local atual e devolve `current_week_start`, `current` com `editable = now < weekEnd` e o Check-in da semana, e `history` com os registros do atleta anteriores à semana atual ordenados por `weekStart` decrescente, sem consultar Meta/Plano. O `editable` de cada `WeeklyCheckIn` é derivado da janela local daquela semana (`weekStart <= now < weekEnd`), nunca persistido. Motivo: `CA4`, `LLD §11.14`/`§4.2` e `spec §2.3`/`§6.1`; o histórico inclui semanas sem plano e o congelamento é apenas leitura.
- Nenhuma migration, seed ou backfill é criada e nenhuma entidade, regra ou módulo existente muda além da importação do `TrainingVolumeModule` no `AppModule`; as tarefas 02 e 03 cuidam de Balanço/chat/Propostas e a 04/05 do frontend. Motivo: escopo da tarefa, `CA6`, `LLD §20` e `spec §2.1`/`§7`; `weekly_checkins` nasce por `synchronize` em desenvolvimento e produção continua dependente da lacuna de migrations.
- Este commit de plano não altera `docs/hld.md`, `docs/lld.md` nem `docs/design-system.md`: o commit `8be5de2` (`docs: specify hybrid coach volume (F12)`) já registrou o delta `(F12, planejado)` nesses documentos, inclusive o contrato das três rotas, de `weekly_checkins`, da regra do alerta e dos erros; a implementação troca os marcadores do escopo backend por `(F12, entregue)` e registra o as-built nas seções `LLD a atualizar` da tarefa (`§3.2`, `§4.1`, `§4.2`, `§11.1`, `§11.14`, `§18.3`, `§20`). Motivo: evitar duplicar a fonte de verdade e cumprir a spec §9.

## Arquivos e interfaces

- `veltra-backend/src/training-volume/entities/weekly-check-in.entity.ts` (novo): entidade `WeeklyCheckIn` (`@Entity('weekly_checkins')`) com `id` uuid PK via `@PrimaryColumn`, UUID v7 no `@BeforeInsert`, `userId`, `weekStart`, `level`, `note` nullable, `createdAt`/`updatedAt` e índice único `UQ_weekly_checkins_user_week` em `(userId, weekStart)`.
- `veltra-backend/src/training-volume/training-volume-rules.ts` (novo): tipos `WeeklyCheckInLevel`, `ExcessAlertReasonCode`, `ExcessAlertReason`, `ExcessAlert`, `TrainingVolumeRunInput`, `TrainingVolumeStrengthWorkoutInput` e helpers puros de calendário local (`resolveTrainingWeekWindow`, `startOfLocalWeek`, `localDateOnly`) e `buildExcessAlert(input): ExcessAlert | null`; sem I/O.
- `veltra-backend/src/training-volume/dto/get-weekly-volume.dto.ts` (novo): `GetWeeklyVolumeDto` com `weekStart?: string` opcional validado como texto; query extra/tipo inválido barrado pelo `ValidationPipe`.
- `veltra-backend/src/training-volume/dto/put-weekly-check-in.dto.ts` (novo): `PutWeeklyCheckInDto` com `level?: string` e `note?: string | null` opcionais no DTO para os erros de regra saírem do service como `INVALID_CHECKIN`; `ValidationPipe` barra campo extra/tipo inválido.
- `veltra-backend/src/training-volume/training-volume.service.ts` (novo): `TrainingVolumeService` com `getWeekly`, `getCheckIns` e `saveCheckIn`, além dos tipos de resposta `WeeklyVolumeView`, `WeeklyCheckInView` e `WeeklyCheckInsView`; consultas escopadas por `userId`, upsert de Check-in, congelamento/futuro e leitura semanal de 4 semanas.
- `veltra-backend/src/training-volume/training-volume.controller.ts` (novo): `TrainingVolumeController` com `GET /training-volume/weekly`, `GET /weekly-checkins` e `PUT /weekly-checkins/:weekStart`; `AuthSessionService.resolveUserId(req)` em todas e delegação ao service; controller fino sem spec.
- `veltra-backend/src/training-volume/training-volume.module.ts` (novo): `TrainingVolumeModule` com `TypeOrmModule.forFeature([WeeklyCheckIn, Goal, TrainingPlan, TrainingSession, Activity, StrengthWorkout, StrengthWorkoutExercise, User])`, import de `SessionModule`, controller, provider e export de `TrainingVolumeService`.
- `veltra-backend/src/app.module.ts` (alterado): importa `TrainingVolumeModule`.
- `veltra-backend/src/training-volume/training-volume.service.spec.ts` (novo): único ponto de teste novo, com repositórios, `manager.transaction` quando aplicável e relógio dublados, sem Postgres/Redis/OpenAI; cobre `CA2`–`CA4` e a parte automatizada de `CA5`/`CA6`.
- `docs/features/12-hybrid-coach-volume/tasks/01-training-volume-backend/task.md` (alterado): status para `em andamento`.
- `docs/features/12-hybrid-coach-volume/tasks/01-training-volume-backend/plan.md` (novo): este plano.

## Testes existentes que mudam

Nenhum. A tarefa cria um spec novo isolado em `src/training-volume/training-volume.service.spec.ts`; os specs existentes de `weekly-reviews`, `coach`, `coach-updates`, `strength-workouts`, `analytics`, `health`, `training-plans`, `body-measurements` e `ai` não mudam, e o mock de `uuid` em `src/__mocks__/uuid.ts` já existe. O baseline de três suítes com falha de DI (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`) não é tocado.

## Mudança de dados

Nenhuma seed ou backfill. A tabela nova `weekly_checkins` nasce pelo `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`); não há migration versionada (`LLD §20`) e nenhum registro existente é alterado.

## Documentos atualizados

Nenhum neste commit de plano. O commit `8be5de2` (`docs: specify hybrid coach volume (F12)`) já registrou o delta `(F12, planejado)` em `docs/hld.md` e `docs/lld.md`, inclusive o contrato desta tarefa (`HLD §8`; `LLD §3.2`, `§4.1`, `§4.2`, `§11.1`, `§11.14`, `§18.3`, `§19.1`, `§19.2`, `§20`); na implementação, os marcadores do escopo backend passam a `(F12, entregue)` e o as-built é registrado nas seções listadas em `LLD a atualizar` na tarefa.
