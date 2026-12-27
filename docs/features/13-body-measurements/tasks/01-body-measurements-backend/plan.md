# Plano da F13-T01: Medidas corporais no backend

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `User`, a entidade `BodyMeasurement` e o `BodyMeasurementsModule`, então encontra `users.bodyMeasurementsConsentAt` timestamptz nullable; a tabela `body_measurements` com `id` UUID v7 gerado em `@BeforeInsert`, `userId` UUID sem FK explícita, `date` do tipo `date` em `YYYY-MM-DD`, os seis campos `weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm` e `thighCm` como `double precision` nullable, auditoria `createdAt`/`updatedAt` e índice único `(userId, date)` sem índice separado em `userId` nem `CHECK` (positividade e “ao menos um valor” ficam no service/DTO); o `BodyMeasurementsModule` registrado em `AppModule`, com `BodyMeasurement` e `User` em `TypeOrmModule.forFeature`, `SessionModule` importado e o serviço exportado.

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta com e sem consentimento, quando a visão de `GET /body-measurements` é consultada, então sem consentimento devolve `consent: false`, `latest` com as seis chaves nulas e `measurements: []`, sem expor linhas mesmo que existam; com consentimento devolve `latest` com o último valor e a data de cada campo individualmente (campos de datas diferentes compõem o mesmo `latest`) e `measurements` com o histórico completo por `date` decrescente; `PUT` na mesma data substitui o conjunto no mesmo `id` sem duplicar e `DELETE` remove a linha, e ambos devolvem a visão recalculada na resposta (excluir a data mais recente faz `latest` voltar à data anterior ou a `null`).

**Teste previsto:** unidade, `veltra-backend/src/body-measurements/body-measurements.service.spec.ts`, "devolve visão vazia sem consentimento mesmo com linhas existentes", "calcula último valor por campo e histórico em ordem decrescente", "substitui o registro da mesma data preservando o id e recalcula a visão" e "exclui o registro da data e recalcula último valor e histórico".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um atleta com consentimento, quando chama `PUT /body-measurements/:date`, então grava o conjunto completo da data (campo omitido ou `null` é limpo), exige ao menos um valor finito e positivo, valida data `YYYY-MM-DD` real e não futura no calendário local do servidor (aceita hoje e recusa inválida, inexistente ou futura), recusa a substituição que deixaria os seis campos vazios sem alterar o registro anterior e faz upsert por `(userId, date)` sem duplicar; `DELETE /body-measurements/:date` remove o registro do próprio atleta e devolve a visão recalculada; os erros `CONSENT_REQUIRED` (400), `INVALID_MEASUREMENT_DATE` (400), `EMPTY_BODY_MEASUREMENTS` (400) e `BODY_MEASUREMENT_NOT_FOUND` (404) são aplicados no servidor com mensagem em pt-BR, e o valor não numérico ou não positivo é recusado no DTO (400) e também rejeitado defensivamente no serviço.

**Teste previsto:** unidade, `veltra-backend/src/body-measurements/body-measurements.service.spec.ts`, "recusa PUT e DELETE sem consentimento sem gravar", "valida data real não futura no calendário local e aceita hoje", "exige ao menos uma medida finita e positiva e recusa valor não positivo ou não finito", "substitui o conjunto completo limpando campo omitido ou nulo e recusa esvaziar o registro" e "remove o registro da data e responde 404 para data inexistente".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta sem consentimento, quando `POST /body-measurements/consent` é chamado, então grava `bodyMeasurementsConsentAt` e devolve a visão com `consent: true` sem criar medida; repetir o `POST` mantém o instante original; `DELETE /body-measurements/consent` limpa `bodyMeasurementsConsentAt` e apaga todas as medidas do atleta na mesma transação, é idempotente (inclusive sem consentimento) e falha no meio aborta sem limpar o consentimento nem apagar parcialmente; sem consentimento, `GET` não expõe dados e `PUT`/`DELETE` de medida respondem `400 CONSENT_REQUIRED` sem escrita.

**Teste previsto:** unidade, `veltra-backend/src/body-measurements/body-measurements.service.spec.ts`, "aceita consentimento de forma idempotente sem criar medida", "revoga consentimento apagando todas as medidas e limpando o instante na mesma transação", "aborta a revogação sem resíduo quando uma escrita falha no meio" e "recusa mutações de medida sem consentimento e esconde linhas no GET".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado registros de dois atletas, quando o serviço lê, grava, exclui ou monta o snapshot para um deles, então toda query filtra por `userId`; registro de outro atleta não aparece, não é alterado nem excluído e `DELETE` de data inexistente ou de outro atleta responde `404 BODY_MEASUREMENT_NOT_FOUND`; o snapshot é `null` sem consentimento ou sem registros e, com dados, traz `current` com o último valor por campo calculado sobre o histórico inteiro e `history` com no máximo 20 registros mais recentes por `date` decrescente, sem vazar outro atleta; os valores de medidas não são logados (conferido no diff em `CA6`).

**Teste previsto:** unidade, `veltra-backend/src/body-measurements/body-measurements.service.spec.ts`, "isola leitura, escrita e exclusão por userId e responde 404 para data de outro atleta", "devolve snapshot nulo sem consentimento ou sem registros" e "limita o histórico do snapshot a 20 registros mais recentes mantendo o último valor sobre o histórico inteiro".

### CA6

**Marca:** revisão humana

**Cenário:** Quem revisa confere no diff que `body-measurements.service.spec.ts` cobre consentimento, CRUD por data, validação, substituição/limpeza, último valor/histórico, exclusão, revogação transacional, escopo por usuário, erros e snapshot; que o controller é fino (rotas, `AuthSessionService.resolveUserId(req)`, `@HttpCode(200)` no `POST /consent` e `DELETE /consent` declarado antes de `DELETE /:date`), que o DTO usa `class-validator` sem código de erro novo e que nenhum valor de medida é logado; confere a saída verde de `npx jest src/body-measurements/body-measurements.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` em `veltra-backend`; confere que HLD e LLD foram atualizados com o as-built e sem os marcadores `(F13-T01, planejado)` do escopo backend.

## Contrato

Rotas: cinco rotas novas sob `/api/v1/body-measurements`. Eventos: nenhum é criado, alterado ou removido. Tabelas: uma tabela nova (`body_measurements`) e uma coluna nova em `users`.

Os donos do contrato recebem o delta no commit deste plano: `docs/hld.md` §8 lista as cinco rotas, `docs/lld.md` §4.1/§4.2 descrevem `users.bodyMeasurementsConsentAt` e `body_measurements`, e `docs/lld.md` §5.6 registra rotas, regras, snapshot e erros como planejados para a F13-T01.

### `GET /api/v1/body-measurements` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com `BodyMeasurementsView`: `{ "consent": boolean, "latest": { "weightKg": { "value": number, "date": "YYYY-MM-DD" } \| null, "heightCm": ..., "waistCm": ..., "hipCm": ..., "armCm": ..., "thighCm": ... }, "measurements": [{ "id": "uuid", "date": "YYYY-MM-DD", "weightKg": number \| null, "heightCm": number \| null, "waistCm": number \| null, "hipCm": number \| null, "armCm": number \| null, "thighCm": number \| null }] }`. Sem consentimento: `consent: false`, `latest` com as seis chaves nulas e `measurements: []`, sem expor linhas. Com consentimento: `latest` com o último valor e data de cada campo individualmente e `measurements` com o histórico completo por `date` decrescente. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `PUT /api/v1/body-measurements/:date` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `date` obrigatório no caminho, string em `YYYY-MM-DD`, data de calendário real e não futura no calendário local do servidor; validado no serviço. |
| Corpo da requisição | `PutBodyMeasurementDto` com `weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm`, `thighCm` opcionais; cada um número finito e positivo ou `null`; campo omitido ou `null` é limpo; `@IsOptional()` + `@IsNumber({ allowNaN: false, allowInfinity: false })` + `@IsPositive()`; ao menos um valor positivo é exigido no serviço. |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `200` com a `BodyMeasurementsView` recalculada. Cria o registro da data ou substitui o conjunto completo dos seis campos no registro existente da mesma data, preservando o `id`, por upsert de `(userId, date)`; o índice único impede duplicação em concorrência. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida do DTO (valor não numérico, não positivo, tipo inválido ou campo extra); `400 CONSENT_REQUIRED` sem consentimento aceito; `400 INVALID_MEASUREMENT_DATE` para data fora de `YYYY-MM-DD`, inexistente ou futura; `400 EMPTY_BODY_MEASUREMENTS` sem nenhum valor preenchido, sem alterar registro anterior; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna. |

### `DELETE /api/v1/body-measurements/:date` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `date` obrigatório no caminho, string em `YYYY-MM-DD`, data de calendário real e não futura no calendário local do servidor; validado no serviço. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com a `BodyMeasurementsView` recalculada depois de remover o registro da data do próprio atleta. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 CONSENT_REQUIRED` sem consentimento aceito; `400 INVALID_MEASUREMENT_DATE` para data inválida ou futura; `401` sem sessão válida; `404 BODY_MEASUREMENT_NOT_FOUND` para data sem registro do próprio atleta (inclusive registro de outro atleta); `500` em falha de banco/indisponibilidade interna. |

### `POST /api/v1/body-measurements/consent` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` (`@HttpCode(200)`) com a `BodyMeasurementsView` e `consent: true`. Grava `bodyMeasurementsConsentAt` quando nulo e mantém o instante original quando repetido (idempotente); não cria nem altera medidas. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `DELETE /api/v1/body-measurements/consent` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com a `BodyMeasurementsView` sem consentimento (`consent: false`, `latest` todo nulo, `measurements: []`). Limpa `bodyMeasurementsConsentAt` e apaga todas as medidas do atleta na mesma transação; idempotente, inclusive sem consentimento. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `body_measurements` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | não | — | Escopo do atleta, sem FK explícita, como `goals.userId` e `weekly_reviews.userId`. |
| `date` | date | não | — | Data do registro no calendário local, `YYYY-MM-DD`. |
| `weightKg` | double precision | sim | — | Peso em kg. |
| `heightCm` | double precision | sim | — | Altura em cm. |
| `waistCm` | double precision | sim | — | Cintura em cm. |
| `hipCm` | double precision | sim | — | Quadril em cm. |
| `armCm` | double precision | sim | — | Braço em cm. |
| `thighCm` | double precision | sim | — | Coxa em cm. |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria. |

- Chave primária: `id`.
- Única: índice único em `(userId, date)` (`UQ_body_measurements_user_date`) — no máximo um registro por data do atleta.
- Chave estrangeira: nenhuma; `userId` é UUID sem FK explícita.
- Índices: único em `(userId, date)`; sem índice separado em `userId` porque o único cobre o prefixo.
- Restrições escritas à mão: nenhuma. Sem `CHECK`: positividade e “ao menos um valor” são validados no service/DTO; a linha sempre tem ao menos um dos seis valores preenchido na aplicação.

### `users` · postgres · alterada

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `bodyMeasurementsConsentAt` | timestamptz | sim | — | **Nova.** Instante em que o atleta aceitou o Consentimento de medidas corporais; nulo = não consentido. Separado de `healthConsentAt`. |

As demais colunas, chave primária, únicas e índices de `users` ficam inalterados. A coluna nasce
nula para usuários existentes, sem backfill.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET /body-measurements` responde `200` com a visão, oculta linhas sem consentimento e calcula `latest`/`measurements` com consentimento | `CA2` |
| `PUT /body-measurements/:date` responde `200` com a visão recalculada, grava o conjunto completo, preserva o `id` no upsert e limpa campo omitido/`null` | `CA2`, `CA3` |
| `PUT /body-measurements/:date` recusa `400 CONSENT_REQUIRED`, `400 INVALID_MEASUREMENT_DATE` e `400 EMPTY_BODY_MEASUREMENTS` sem gravar/alterar em erro | `CA3`, `CA4` |
| `PUT /body-measurements/:date` rejeita valor não numérico, não positivo, não finito ou campo extra em `400` | `CA3` (rejeição defensiva no serviço) e `CA6` (decorators do DTO e `ValidationPipe` global no diff) |
| `DELETE /body-measurements/:date` responde `200` com a visão recalculada e remove o registro do próprio atleta | `CA2`, `CA3` |
| `DELETE /body-measurements/:date` recusa `400 CONSENT_REQUIRED`, `400 INVALID_MEASUREMENT_DATE` e `404 BODY_MEASUREMENT_NOT_FOUND` (data inexistente ou de outro atleta) | `CA3`, `CA4`, `CA5` |
| `POST /body-measurements/consent` responde `200` com a visão, é idempotente, mantém o instante e não cria medida | `CA4` |
| `DELETE /body-measurements/consent` responde `200` sem consentimento, limpa o instante e apaga todas as medidas na mesma transação, é idempotente e aborta sem resíduo em falha | `CA4` |
| Ordem das rotas `DELETE /consent` antes de `DELETE /:date`, `@HttpCode(200)` no `POST /consent` e `AuthSessionService.resolveUserId(req)` no controller | `CA6` (revisão do controller, sem spec HTTP novo) |
| `401` nas cinco rotas e `500` em falha de banco/indisponibilidade | Nenhum critério: convenção transversal do `AuthSessionService` e propagação padrão do Nest; conferidos no diff em `CA6` |
| Tabela `body_measurements` criada com colunas, UUID v7 em `@BeforeInsert`, único `(userId, date)`, sem FK, sem índice `userId` separado e sem `CHECK`; `users.bodyMeasurementsConsentAt` nova | `CA1` (revisão do diff; a ausência de `CHECK` implica a validação de positividade/ao menos um em `CA3`) |
| Valores de medidas não são logados | `CA6` (revisão do diff) |
| Snapshot interno `getSnapshot` nulo sem consentimento/registros e limitado a 20 registros recentes | `CA5` |
| Nenhuma rota, evento ou tabela além das cinco rotas e das mudanças acima | `CA6` (conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2) |

## Decisões

- O módulo `BodyMeasurementsModule` registra `BodyMeasurement` e `User` em `TypeOrmModule.forFeature`, importa `SessionModule` (não `AuthModule`), tem controller fino e exporta `BodyMeasurementsService`; o `AppModule` importa o módulo. Motivo: `CA1` e `LLD §19.1`/`§19.2`; o serviço precisa ler/gravar o consentimento em `users` sem criar ciclo com `UsersModule`, e a tarefa `02` consome o serviço exportado.
- A entidade `body_measurements` usa `@PrimaryColumn('uuid')` com `uuidv7()` no `@BeforeInsert`, `date` do tipo `date` como string `YYYY-MM-DD`, seis campos `double precision` nullable, auditoria `timestamptz` e índice único `(userId, date)`; sem FK em `userId`, sem índice separado de `userId` e sem `CHECK`. Motivo: `CA1`, spec §4.2/§4.3 e `LLD §19.2`; o único cobre o prefixo de `userId` e a validação de conteúdo fica no service/DTO, sem migration versionada.
- O controller declara `DELETE /consent` antes de `DELETE /:date` e usa `@HttpCode(200)` em `POST /consent`; `GET`/`PUT`/`DELETE` usam os status padrão do Nest (`200`). Motivo: evitar que `:date` capture `consent` na mesma rota DELETE e manter respostas consistentes de operações idempotentes, como nas demais ações do projeto (`POST /weekly-reviews/generate`, `POST /coach/updates/seen`).
- O serviço expõe `getView(userId)`, `saveMeasurement(userId, date, dto, now?)`, `deleteMeasurement(userId, date)`, `acceptConsent(userId, now?)`, `revokeConsent(userId)` e `getSnapshot(userId)`, com o relógio injetável por parâmetro quando necessário para o spec dublar “hoje”. Motivo: `CA2`–`CA5` e pontos de teste da spec §8.1/§8.2; mantém a lógica no service e o controller só resolve sessão e delega.
- `body-measurements-context.ts` é puro: exporta `BODY_MEASUREMENT_FIELDS`, `BODY_MEASUREMENTS_SNAPSHOT_LIMIT = 20`, os tipos da visão/snapshot, `buildBodyMeasurementsView(rows, consent)` e `buildBodyMeasurementsSnapshot(rows, consent)`. O último valor e o histórico não são persistidos e são calculados na leitura; a visão devolve o histórico completo e o snapshot limita `history` aos 20 registros mais recentes por `date` decrescente, com `current` sobre o histórico inteiro e `null` sem consentimento ou sem registros. Motivo: `CA2`, `CA5` e spec §2.3/§2.4/§5.1/§5.2; um único ponto de cálculo evita divergência entre a visão HTTP e o contexto do coach da tarefa `02`.
- `PUT` usa o conjunto completo: cada campo ausente ou `null` vira `null` no registro; o serviço rejeita `EMPTY_BODY_MEASUREMENTS` antes de gravar ou alterar o registro anterior. O upsert busca o registro por `userId` + `date` e atualiza a mesma entidade quando existe, preservando `id`, ou cria uma nova com UUID v7 via `@BeforeInsert`; o índice único impede duplicação em concorrência. Motivo: `CA2`, `CA3` e spec §2.2/§6.2.
- Validação de `date` no serviço: `YYYY-MM-DD` exato, data de calendário real e não futura comparada ao dia local do servidor (aceita o dia local de hoje, sem deslocamento por UTC); erro `400 INVALID_MEASUREMENT_DATE`. Motivo: `CA3` e spec §2.2; evita o deslocamento de dia em fusos negativos.
- Ordem de erros em `PUT`/`DELETE`: primeiro consentimento (`400 CONSENT_REQUIRED`), depois data (`400 INVALID_MEASUREMENT_DATE`); em `PUT`, a exigência de ao menos um valor positivo (`400 EMPTY_BODY_MEASUREMENTS`) vem depois da data e antes de qualquer escrita; em `DELETE`, a ausência do registro escopado (`404 BODY_MEASUREMENT_NOT_FOUND`) vem por último. Motivo: `CA3`/`CA4`/`CA5`; sem consentimento nada é lido/alterado e outro atleta aparece como inexistente.
- O DTO `PutBodyMeasurementDto` valida cada campo opcional com `@IsOptional()`, `@IsNumber({ allowNaN: false, allowInfinity: false })` e `@IsPositive()`, aceitando `null`/omitido como limpeza e recusando tipo/valor inválido no `ValidationPipe` global (`400`); o serviço também rejeita defensivamente valor não finito/não positivo. Motivo: `CA3` e spec §2.2/§5.1; não cria código de erro novo além dos quatro do contrato.
- `POST /consent` grava `bodyMeasurementsConsentAt` apenas quando nulo, mantendo o instante original em repetição e sem criar medida; `DELETE /consent` usa `manager.transaction` para limpar a coluna e apagar as linhas do usuário, propagando a falha para rollback e sendo idempotente. A revogação não apaga conversas do coach nem balanços gerados. Motivo: `CA4` e spec §2.1/§2.7/§6.1; operação sobre duas tabelas exige transação.
- Erros de regra usam `BadRequestException`/`NotFoundException` com `{ code, message }` e mensagem em pt-BR, sem logar valores de medidas. Motivo: `CA3`, `CA5` e `.opencode/rules/backend.md`; dados corporais são sensíveis.
- Os documentos são atualizados no commit deste plano com marcadores `(F13-T01, planejado)`; a implementação remove os marcadores do escopo backend e registra o as-built. Motivo: os donos do contrato descrevem a regra antes do código e `CA6` confere o as-built.
- Cada item de `BodyMeasurementsSnapshot.history` traz `date` e as seis chaves (`weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm`, `thighCm`), com `null` quando ausente — a mesma forma de `measurements` sem `id` e o contrato JSON da spec §5.2. A omissão de campos nulos, se desejada, fica apenas na serialização textual do prompt da tarefa `02`, sem mudar o objeto do snapshot nem o hash do Balanço; a §2.4 da spec é corrigida para refletir essa forma. Motivo: `CA5` e spec §5.2; forma estável para `current`, `history`, a visão HTTP e o hash.

## Arquivos e interfaces

- `veltra-backend/src/users/entities/user.entity.ts`: nova coluna `bodyMeasurementsConsentAt?: Date | null` (`timestamptz`, nullable).
- `veltra-backend/src/body-measurements/entities/body-measurement.entity.ts` (novo): entidade `BodyMeasurement` (`body_measurements`) com `id`, `userId`, `date`, `weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm`, `thighCm`, `createdAt`, `updatedAt`, índice único `(userId, date)` e `@BeforeInsert` com `uuidv7()`.
- `veltra-backend/src/body-measurements/body-measurements-context.ts` (novo): `BODY_MEASUREMENT_FIELDS`, `BODY_MEASUREMENTS_SNAPSHOT_LIMIT = 20`, tipos `BodyMeasurementField`, `BodyMeasurementValues`, `BodyMeasurementLatestEntry`, `BodyMeasurementsLatest`, `BodyMeasurementRecord`, `BodyMeasurementsView`, `BodyMeasurementsSnapshot`, `BodyMeasurementsSnapshotResult`; funções puras `buildBodyMeasurementsView(rows, consent)` e `buildBodyMeasurementsSnapshot(rows, consent)`.
- `veltra-backend/src/body-measurements/body-measurements.service.ts` (novo): `BodyMeasurementsService` com `getView`, `saveMeasurement`, `deleteMeasurement`, `acceptConsent`, `revokeConsent` e `getSnapshot`; validação de data/valores, upsert escopado, consentimento e revogação transacional.
- `veltra-backend/src/body-measurements/dto/put-body-measurement.dto.ts` (novo): `PutBodyMeasurementDto` com os seis campos opcionais anotados por `class-validator`.
- `veltra-backend/src/body-measurements/body-measurements.controller.ts` (novo): `GET /body-measurements`, `PUT /body-measurements/:date`, `DELETE /body-measurements/:date`, `POST /body-measurements/consent` (`@HttpCode(200)`) e `DELETE /body-measurements/consent`, com usuário por `AuthSessionService.resolveUserId(req)`.
- `veltra-backend/src/body-measurements/body-measurements.module.ts` (novo): `TypeOrmModule.forFeature([BodyMeasurement, User])`, `SessionModule`, controller, provider e export de `BodyMeasurementsService`.
- `veltra-backend/src/app.module.ts`: importa `BodyMeasurementsModule`.
- `veltra-backend/src/body-measurements/body-measurements.service.spec.ts` (novo): único ponto de teste novo, com repositórios/managers e relógio dublados, cobrindo `CA2`–`CA5` promovidos como testes de unidade e a parte unitária de `CA6`; transação de revogação com falha injetada.
- `docs/hld.md` e `docs/lld.md`: delta desta tarefa (ver “Documentos atualizados”), marcado como planejado até a implementação remover os marcadores no as-built.

## Testes existentes que mudam

Nenhum. A tarefa cria um spec novo; `AppModule`, `User` e a entidade nova não têm spec existente que mude, e os três specs de DI conhecidos não são tocados.

## Mudança de dados

Nenhuma seed ou backfill. `body_measurements` e `users.bodyMeasurementsConsentAt` nascem pelo `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`), sem migration versionada; usuários existentes permanecem com `bodyMeasurementsConsentAt` nulo até aceitar o consentimento, e produção continua dependente da lacuna de migrations (`LLD §20`).

## Documentos atualizados

- `docs/features/13-body-measurements/spec.md`, §2.4: alinha o formato de `history` do snapshot ao contrato da §5.2 (data e as seis chaves, nulas quando ausentes).
- `docs/hld.md`, §5.2: nova linha do módulo `body-measurements` (F13-T01, planejado).
- `docs/hld.md`, §7: relação lógica `users ||--o{ body_measurements`, nova entidade `body_measurements` e consentimento de medidas em `users`.
- `docs/hld.md`, §8: nova linha `Body measurements` com as cinco rotas.
- `docs/hld.md`, §11: nova limitação de Medidas corporais (sem migration, sem `CHECK`, consentimento separado, revogação transacional, snapshot de 20 registros, valores não logados e cobertura unitária).
- `docs/lld.md`, §3.2: `BodyMeasurements` na lista de módulos importados pelo `AppModule`.
- `docs/lld.md`, §4.1: coluna `users.bodyMeasurementsConsentAt` e nova entidade `body_measurements` com colunas, único `(userId, date)` e ausência de FK/`CHECK`.
- `docs/lld.md`, §4.2: observação de modelagem de `body_measurements` (escopo sem FK, único por data, último valor/histórico derivados na leitura, revogação transacional, sem log de valores e sem migration versionada).
- `docs/lld.md`, §5.6 (nova): módulo `body-measurements`, rotas, consentimento, forma da visão, validações e erros, ordem de rotas, `PUT` completo/upsert e snapshot interno.
- `docs/lld.md`, §20: nova lacuna de Medidas corporais (F13-T01, planejado), com cobertura do spec unitário e pendências das tarefas 02/03.
