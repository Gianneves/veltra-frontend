# Plano da F14-T01: Condições de saúde no backend

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `User`, a entidade `HealthCondition`, os helpers puros, o `HealthConditionsModule` e o `AppModule`, então encontra `users.healthConditionConsentAt` timestamptz nullable; a tabela `health_conditions` com `id` UUID v7 gerado em `@BeforeInsert`, `userId` UUID sem FK explícita, `category` varchar, `detail` text nullable, auditoria `createdAt`/`updatedAt` e índice `IDX_health_conditions_user` em `userId`, sem índice único e sem `CHECK`; o `HealthConditionsModule` registra `HealthCondition` e `User` em `TypeOrmModule.forFeature`, importa `SessionModule`, declara controller, service e helpers puros e exporta `HealthConditionsService`; o `AppModule` importa `HealthConditionsModule`; não há `TrainingPlansModule` nem efeito em **Plano** nesta tarefa e não há migration versionada.

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta com e sem **Consentimento de condição de saúde**, quando consulta a visão de `GET /health-conditions`, então `categories` traz a lista fechada na ordem do PRD §5; sem consentimento devolve `consent: false`, `conditions: []` e a restrição padrão `{ volumeFactor: 1, longRunFactor: 1, maxQualitySessions: null, benchmarkDispensed: false, automatic: false }`, sem expor linhas mesmo que existam; com consentimento devolve as **Condições de saúde** do próprio atleta com a restrição fixa de cada categoria e a `restriction` combinada pelo mais conservador por alavanca (menor fator de volume, menor fator de longão e menor teto de qualidade não nulo), com `automatic` verdadeiro só quando há categoria diferente de `other` e `benchmarkDispensed` verdadeiro apenas quando o teto efetivo de qualidade é zero.

**Teste previsto:** unidade, `veltra-backend/src/health-conditions/health-conditions.service.spec.ts`, "devolve visão sem consentimento sem expor condições e com categorias na ordem do PRD", "calcula restrição fixa por condição e combinada pelo mais conservador com automatic e benchmarkDispensed" e "lista apenas as condições do atleta com consentimento".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um atleta com e sem **Consentimento de condição de saúde**, quando chama as rotas de consentimento e de mutação de condição, então `POST /health-conditions/consent` grava `healthConditionConsentAt` quando nulo, mantém o instante original ao repetir e não cria condição; `DELETE /health-conditions/consent` limpa `healthConditionConsentAt` e apaga todas as **Condições de saúde** do atleta na mesma transação, aborta sem resíduo se uma escrita falhar no meio e é idempotente inclusive sem consentimento; `POST`, `PUT` e `DELETE` de condição sem consentimento devolvem `400 CONDITION_CONSENT_REQUIRED` sem qualquer escrita.

**Teste previsto:** unidade, `veltra-backend/src/health-conditions/health-conditions.service.spec.ts`, "aceita consentimento de forma idempotente mantendo o instante original", "revoga consentimento apagando todas as condições na mesma transação", "aborta a revogação sem resíduo quando uma escrita falha no meio", "é idempotente ao revogar sem consentimento" e "recusa POST, PUT e DELETE de condição sem consentimento com CONDITION_CONSENT_REQUIRED sem escrita".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta com consentimento e registros de mais de um atleta, quando cria, edita, lê e remove **Condições de saúde**, então categoria fora da lista fechada, categoria ausente, detalhe não textual ou detalhe acima de 500 caracteres devolvem `400 INVALID_HEALTH_CONDITION` sem gravar; `detail` recebe `trim`, vazio vira `null`, `PUT` aceita campos parciais preservando os omitidos e `detail: null`/vazio limpa o detalhe; `PUT`/`DELETE` de id malformado, inexistente ou de outro atleta devolvem `404 HEALTH_CONDITION_NOT_FOUND`; remover apaga só a condição indicada; toda leitura e escrita filtra por `userId`; nenhum valor de categoria/detalhe é logado; e os consentimentos de saúde e de medidas corporais, as **Medidas corporais** e o **Plano** não mudam.

**Teste previsto:** unidade, `veltra-backend/src/health-conditions/health-conditions.service.spec.ts`, "recusa categoria fora da lista e detalhe inválido com INVALID_HEALTH_CONDITION", "responde HEALTH_CONDITION_NOT_FOUND para id malformado, inexistente ou de outro atleta", "atualiza parcialmente preservando campos omitidos e limpando detalhe com null ou vazio", "remove apenas a condição indicada", "isola leitura e escrita por userId" e "não loga categoria ou detalhe e preserva os demais consentimentos e Medidas corporais".

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e a execução da verificação, quando quem revisa confere, então `getSnapshot` é `null` sem consentimento ou sem condição e, com dados, devolve as condições (categoria, rótulo e detalhe) e a restrição efetiva; o spec unitário `health-conditions.service.spec.ts` cobre consentimento, revogação transacional, CRUD, validação, combinação, snapshot, escopo, erros e ausência de efeito em **Plano**, e testa o helper puro em todas as categorias do mapeamento do PRD §5 e nas combinações mais conservadoras por alavanca; `npx jest src/health-conditions/health-conditions.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam em `veltra-backend`; e `docs/hld.md` e `docs/lld.md` descrevem o as-built sem os marcadores `(F14-T01, planejado)` do escopo desta tarefa.

## Contrato

Rotas: seis rotas novas sob `/api/v1/health-conditions`. Eventos: nenhum é criado, alterado ou removido. Tabelas: uma tabela nova (`health_conditions`) e uma coluna nova em `users`.

Os donos do contrato recebem o delta no commit deste plano: `docs/hld.md` §8 lista as seis rotas; `docs/lld.md` §4.1/§4.2 descrevem `users.healthConditionConsentAt` e `health_conditions`; e `docs/lld.md` §5.7 registra rotas, regras, restrição, snapshot e erros como planejados para a F14-T01.

### `GET /api/v1/health-conditions` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com `HealthConditionsView`: `{ "consent": boolean, "categories": [{ "value": string, "label": string }], "conditions": [{ "id": "uuid", "category": string, "detail": string \| null, "restriction": { "volumeFactor": number, "longRunFactor": number, "maxQualitySessions": number \| null }, "createdAt": string, "updatedAt": string }], "restriction": { "volumeFactor": number, "longRunFactor": number, "maxQualitySessions": number \| null, "benchmarkDispensed": boolean, "automatic": boolean } }`. `categories` traz as seis categorias na ordem do PRD (§5); sem consentimento: `consent: false`, `conditions: []` e restrição padrão `{ "volumeFactor": 1, "longRunFactor": 1, "maxQualitySessions": null, "benchmarkDispensed": false, "automatic": false }`, sem expor linhas; com consentimento: condições do atleta ordenadas por `createdAt` crescente, cada uma com a restrição fixa da sua categoria, e `restriction` combinada pelo mais conservador por alavanca. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `POST /api/v1/health-conditions/consent` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` (`@HttpCode(200)`) com `HealthConditionsView` e `consent: true`. Grava `healthConditionConsentAt` quando nulo e mantém o instante original quando repetido (idempotente); não cria condição, não aplica restrição e não altera o **Plano**. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `DELETE /api/v1/health-conditions/consent` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` (`@HttpCode(200)`) com `HealthConditionsView` sem consentimento (`consent: false`, `conditions: []` e restrição padrão). Limpa `healthConditionConsentAt` e apaga todas as condições do atleta na mesma transação; idempotente, inclusive sem consentimento; falha em qualquer passo aborta sem resíduo. Não reescreve nem restaura o **Plano**, os demais consentimentos ou as **Medidas corporais**. Declarada antes de `DELETE /health-conditions/:id`. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna, com rollback da transação. |

### `POST /api/v1/health-conditions` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | `CreateHealthConditionDto`: `category` obrigatório (string de uma das seis categorias fechadas), `detail` opcional (string ou `null`, com `trim`, vazio vira `null`, limite de 500 caracteres). Campos extras são recusados pelo `ValidationPipe` global; a presença, o tipo e a lista fechada são validados no serviço para responder `INVALID_HEALTH_CONDITION`. |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `201` com `HealthConditionsMutationView`: o `HealthConditionsView` do atleta acrescido de `"planAdjustment": null` (nulo em todas as mutações nesta tarefa). Cria a condição com UUID v7 em `@BeforeInsert`, sem alterar o **Plano** nesta tarefa. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida do DTO (campo extra ou corpo inválido); `400 CONDITION_CONSENT_REQUIRED` sem consentimento; `400 INVALID_HEALTH_CONDITION` para categoria ausente, fora da lista fechada, ou `detail` não textual/acima de 500 caracteres (sem gravar); `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna. |

### `PUT /api/v1/health-conditions/:id` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório no caminho; UUID malformado é tratado como não encontrado. |
| Corpo da requisição | `UpdateHealthConditionDto`: `category` e `detail` opcionais; campo omitido mantém o valor atual; `category` quando presente precisa estar na lista fechada; `detail: null` ou vazio (após `trim`) limpa o detalhe; limite de 500 caracteres. Campos extras são recusados pelo `ValidationPipe` global. |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `200` com `HealthConditionsMutationView` (`HealthConditionsView` + `"planAdjustment": null` nesta tarefa) com a condição atualizada. Altera apenas a condição do próprio atleta; não reescreve nem restaura o **Plano** nesta tarefa. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida do DTO (campo extra ou corpo inválido); `400 CONDITION_CONSENT_REQUIRED` sem consentimento (antes de id/existência); `400 INVALID_HEALTH_CONDITION` para categoria/detalhe inválidos; `401` sem sessão válida; `404 HEALTH_CONDITION_NOT_FOUND` para `id` malformado, inexistente ou de outro atleta; `500` em falha de banco/indisponibilidade interna. |

### `DELETE /api/v1/health-conditions/:id` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório no caminho; UUID malformado é tratado como não encontrado. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com `HealthConditionsMutationView` (`HealthConditionsView` + `"planAdjustment": null` nesta tarefa) depois de apagar apenas a condição do próprio atleta. Não reescreve nem restaura o **Plano** nem apaga condições de outra categoria. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 CONDITION_CONSENT_REQUIRED` sem consentimento (antes de id/existência); `401` sem sessão válida; `404 HEALTH_CONDITION_NOT_FOUND` para `id` malformado, inexistente ou de outro atleta; `500` em falha de banco/indisponibilidade interna. |

### `health_conditions` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | não | — | Escopo do atleta, sem FK explícita, como `body_measurements.userId` e `goals.userId`. |
| `category` | varchar | não | — | Um dos seis valores da lista fechada (`musculoskeletal_injury`, `cardiac`, `respiratory`, `pregnancy_postpartum`, `metabolic`, `other`), validado no serviço/DTO, sem `CHECK`. |
| `detail` | text | sim | — | Detalhe livre opcional, com `trim`; vazio vira `null`; limite de 500 caracteres validado no serviço/DTO. Não altera a restrição. |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria. |

- Chave primária: `id`.
- Única: nenhuma (o atleta pode ter várias condições, inclusive mais de uma declaração da mesma categoria).
- Chave estrangeira: nenhuma; `userId` é UUID sem FK explícita.
- Índices: `IDX_health_conditions_user` em `userId` (não único).
- Restrições escritas à mão: nenhuma. Sem `CHECK`: categoria, tamanho do detalhe e presença no consentimento são validados no serviço/DTO. Colunas e detalhe são dados sensíveis de saúde e não são logados.

### `users` · postgres · alterada

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `healthConditionConsentAt` | timestamptz | sim | — | **Nova.** Instante em que o atleta aceitou o **Consentimento de condição de saúde**; nulo = não consentido. Separado de `healthConsentAt` e de `bodyMeasurementsConsentAt`. |

As demais colunas, chave primária, únicas e índices de `users` ficam inalterados. A coluna nasce
nula para usuários existentes, sem backfill.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET /health-conditions` responde `200` com `consent`, `categories` na ordem do PRD, `conditions` com restrição fixa por categoria e `restriction` combinada, oculta linhas sem consentimento e calcula `automatic`/`benchmarkDispensed` | `CA2` |
| `POST /health-conditions/consent` responde `200` com a visão, é idempotente, mantém o instante original e não cria condição | `CA3` |
| `DELETE /health-conditions/consent` responde `200` sem consentimento, limpa o instante e apaga todas as condições na mesma transação, é idempotente e aborta sem resíduo em falha | `CA3` |
| `POST /health-conditions` responde `201` com `HealthConditionsMutationView` e `planAdjustment: null`, grava a condição com UUID v7 e não altera o Plano | `CA4`, `CA5`, `CA1` (UUID v7 na entidade) |
| `POST /health-conditions` recusa `400 CONDITION_CONSENT_REQUIRED` sem consentimento e `400 INVALID_HEALTH_CONDITION` para categoria/detalhe inválidos, sem gravar | `CA3`, `CA4` |
| `PUT /health-conditions/:id` responde `200` com a visão e `planAdjustment: null`, aceita campos parciais, preserva omitidos e limpa o detalhe com `null`/vazio | `CA4` |
| `PUT /health-conditions/:id` recusa `400 CONDITION_CONSENT_REQUIRED`, `400 INVALID_HEALTH_CONDITION` e `404 HEALTH_CONDITION_NOT_FOUND` (id malformado, inexistente ou de outro atleta) sem gravar | `CA3`, `CA4` |
| `DELETE /health-conditions/:id` responde `200` com a visão e `planAdjustment: null`, apaga apenas a condição do próprio atleta e recusa `404 HEALTH_CONDITION_NOT_FOUND` para id malformado, inexistente ou de outro atleta | `CA4` |
| `DELETE /health-conditions/:id` recusa `400 CONDITION_CONSENT_REQUIRED` sem consentimento sem apagar nada | `CA3` |
| `DELETE /consent` declarado antes de `DELETE /:id`, `@HttpCode(200)` em `POST /consent` e `DELETE /consent` e resolução do usuário por `AuthSessionService.resolveUserId(req)` no controller | `CA1` (revisão do módulo/controller no diff; controller fino sem spec próprio, conferido em `CA5`) |
| `400` de entrada inválida estrutural do DTO (campo extra) | Nenhum critério dedicado: decorators/`@Allow()` e `ValidationPipe` global conferidos no diff em `CA1`/`CA5` |
| `401` nas seis rotas e `500` em falha de banco/indisponibilidade | Nenhum critério: convenção transversal do `AuthSessionService` e propagação padrão do Nest; conferidos no diff em `CA5` |
| Tabela `health_conditions` criada com colunas, UUID v7 em `@BeforeInsert`, índice `IDX_health_conditions_user`, sem único/FK/`CHECK`; `users.healthConditionConsentAt` nova | `CA1` (revisão do diff; a ausência de `CHECK` liga a validação de categoria/detalhe a `CA4`) |
| Nenhum valor de categoria/detalhe é logado | `CA4` (spy nos logs no spec) |
| Outros consentimentos, Medidas corporais e Plano não mudam com as rotas de condição | `CA4`, `CA5` (revisão do diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2/§5.7) |
| Nenhuma rota, evento ou tabela além das seis rotas e das mudanças acima | `CA5` (conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2/§5.7) |

## Decisões

- O `HealthConditionsModule` registra `HealthCondition` e `User` em `TypeOrmModule.forFeature`, importa apenas `SessionModule` (não `AuthModule`), declara controller, service e helpers, exporta `HealthConditionsService`, e o `AppModule` importa o módulo; `TrainingPlansModule`/`forwardRef` ficam para a tarefa 03, porque nesta tarefa as mutações devolvem `planAdjustment: null` e não ajustam **Plano**. Motivo: `CA1` e escopo da tarefa; evita dependência cíclica antes de existir uso do plano.
- A entidade `health_conditions` usa `@PrimaryColumn('uuid')` com `uuidv7()` no `@BeforeInsert`, `userId` UUID sem FK, `category` varchar sem `CHECK`, `detail` text nullable sem `CHECK`, auditoria `timestamptz` e índice não único `IDX_health_conditions_user` em `userId`; sem migration versionada. Motivo: `CA1`, `CA4`, spec §4.1/§4.2/§4.4 e `LLD §19.2`; categoria, detalhe e consentimento são validados no serviço/DTO e o índice não é único porque o atleta pode repetir a mesma categoria.
- O helper puro é dividido em `health-condition-restriction.ts` (lista fechada `HEALTH_CONDITION_CATEGORIES` na ordem do PRD com `value`/`label`, tipo `HealthConditionCategory`, mapeamento fixo de fatores e teto, tipo `HealthConditionRestriction`, restrição padrão, combinação mais conservadora por alavanca, `automatic` e `benchmarkDispensed`) e `health-conditions-context.ts` (tipos e builders puros da visão, da mutação e do snapshot); `HEALTH_CONDITIONS_RULES` fica para a tarefa 05. Motivo: `CA2`, `CA5`, spec §2.2/§3.1/§5.1/§5.4/§6.1; deixa o cálculo determinístico em ponto único e o snapshot pronto para o coach sem criar regra de prompt nesta tarefa.
- A restrição fixa por categoria segue o mapeamento da spec §6.1 (`musculoskeletal_injury` `0.7/0.7/0`; `cardiac` `0.6/0.6/0`; `respiratory` `0.75/0.75/0`; `pregnancy_postpartum` `0.75/0.75/0`; `metabolic` `0.8/0.8/1`; `other` `1/1/null`); a combinação usa o menor fator de volume, o menor de longão e o menor teto de qualidade não nulo, com `null` quando nenhuma condição tem teto; `automatic` é verdadeiro quando existe ao menos uma condição diferente de `other`; `benchmarkDispensed` é verdadeiro quando o teto efetivo é `0`. Motivo: `CA2`, `CA5` e spec §6.1/§8.2.
- O controller declara `DELETE /consent` antes de `DELETE /:id` e usa `@HttpCode(200)` em `POST /consent` e `DELETE /consent`; as demais rotas usam o status padrão do Nest (`200` em `GET`/`PUT`/`DELETE`, `201` em `POST /health-conditions`). Motivo: evitar que `:id` capture `consent` e manter o contrato da spec §5.1.
- O `HealthConditionsService` expõe `getView(userId)`, `acceptConsent(userId, now?)`, `revokeConsent(userId)`, `createCondition(userId, dto)`, `updateCondition(userId, id, dto)`, `deleteCondition(userId, id)` e `getSnapshot(userId)`, com `now` injetável em `acceptConsent` para o spec dublar o instante; o controller só resolve a sessão e delega. Motivo: `CA1`–`CA5` e spec §5.1/§5.4/§8.1; mantém a lógica no service e o controller fino, como em `body-measurements`.
- `CreateHealthConditionDto` e `UpdateHealthConditionDto` usam `@Allow()` do `class-validator` para `category` e `detail`, mantendo `whitelist` e `forbidNonWhitelisted` (campo extra devolve `400` estrutural); a presença, o tipo, a lista fechada, o `trim`, o vazio→`null` e o limite de 500 caracteres são validados no serviço para devolver sempre `400 INVALID_HEALTH_CONDITION` nos casos de regra, inclusive `detail` não textual ou acima de 500. Motivo: `CA4` e spec §5.1; evita que o decorator do DTO engula o código estável, seguindo o padrão de `DecideCalibrationDto`.
- Ordem no serviço: em `POST` e `PUT` de condição, consentimento (`400 CONDITION_CONSENT_REQUIRED`) antes de qualquer escrita e, no `POST`, antes de validar categoria/detalhe; em `PUT`/`DELETE`, consentimento antes da validação/existência do id, e no `PUT` a validação de categoria/detalhe depois de resolver o id do próprio atleta; `id` malformado (fora do formato UUID) ou de outro atleta devolve `404 HEALTH_CONDITION_NOT_FOUND` sem consultar condição de terceiro. Motivo: `CA3`, `CA4` e spec §5.1; sem consentimento nada é lido/alterado e outro atleta aparece como inexistente.
- A visão de `GET /health-conditions` e das rotas de consentimento é `HealthConditionsView`; as mutações de condição devolvem `HealthConditionsMutationView` com `planAdjustment: null` nesta tarefa; `conditions` é ordenada por `createdAt` crescente; sem consentimento a query de condições não é exposta no response (retorna `conditions: []` e restrição padrão); cada `conditions[i].restriction` é a restrição fixa da categoria e `restriction` é a combinada. Motivo: `CA2`, `CA3`, spec §5.1/§6.2/§6.4 e transição para a tarefa 03.
- `acceptConsent` grava `healthConditionConsentAt` somente quando nulo, mantendo o instante original em repetição; `revokeConsent` usa `manager.transaction` para limpar `healthConditionConsentAt` e apagar `HealthCondition` do `userId` na mesma transação, propagando a falha para rollback e sendo idempotente mesmo sem consentimento; `revokeConsent` não é idempotente em efeito colateral? apenas apaga as condições do atleta e não toca outros consentimentos, Medidas corporais nem Plano. Motivo: `CA3`, `CA4`, spec §2.1/§6.2.
- `getSnapshot` não é rota pública: devolve `null` sem consentimento ou sem condição; com dados devolve `{ conditions: [{ category, label, detail }], restriction: { volumeFactor, longRunFactor, maxQualitySessions, benchmarkDispensed, automatic } }`, sem `id`/auditoria; toda leitura filtra por `userId`. Motivo: `CA5`, spec §5.4; forma fechada para o consumo das tarefas seguintes.
- Erros de regra usam `BadRequestException`/`NotFoundException` com `{ code, message }` e mensagem em pt-BR; nenhum valor de categoria ou detalhe é logado e nenhum outro consentimento/Medida corporal é alterado. Motivo: `CA3`, `CA4`, `.opencode/rules/backend.md` e spec §2.10/§5.1.
- A prova é um único spec novo, `src/health-conditions/health-conditions.service.spec.ts`, com repositórios e `manager.transaction` dublados, relógio injetável e spies de `console`; controller fino sem spec próprio; nenhum teste existente muda e nenhum runner de frontend é criado (esta tarefa não toca o frontend). Motivo: `CA2`–`CA5`, spec §2.11/§8.1 e `.opencode/rules/tests.md`.
- Os documentos recebem o delta com o marcador `(F14-T01, planejado)` no commit deste plano; a implementação troca o marcador pelo as-built. Motivo: os donos do contrato descrevem a regra antes do código e `CA5` confere o as-built.
- Nenhuma decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/users/entities/user.entity.ts` (alterado): nova coluna `healthConditionConsentAt?: Date | null` (`timestamptz`, nullable), separada de `healthConsentAt` e `bodyMeasurementsConsentAt`.
- `veltra-backend/src/health-conditions/entities/health-condition.entity.ts` (novo): entidade `HealthCondition` (`health_conditions`) com `id`, `userId`, `category`, `detail`, `createdAt`, `updatedAt`, índice `IDX_health_conditions_user` em `userId` e `@BeforeInsert` com `uuidv7()`.
- `veltra-backend/src/health-conditions/health-condition-restriction.ts` (novo): `HEALTH_CONDITION_CATEGORIES` (seis `{ value, label }` na ordem do PRD), `HealthConditionCategory`, `HealthConditionRestriction`, `HealthConditionFixedRestriction`, mapeamento fixo, `DEFAULT_HEALTH_CONDITION_RESTRICTION` e combinação pura pelo mais conservador por alavanca com `automatic` e `benchmarkDispensed`.
- `veltra-backend/src/health-conditions/health-conditions-context.ts` (novo): tipos `HealthConditionView`, `HealthConditionsView`, `HealthConditionsMutationView`, `HealthConditionSnapshotRecord`, `HealthConditionsSnapshot`; builders puros `buildHealthConditionsView(rows, consent)` e `buildHealthConditionsSnapshot(rows, consent)`; sem `HEALTH_CONDITIONS_RULES` nesta tarefa.
- `veltra-backend/src/health-conditions/dto/create-health-condition.dto.ts` (novo): `CreateHealthConditionDto` com `category` e `detail` protegidos por `@Allow()` (validação de regra no serviço, extras recusados pelo `ValidationPipe`).
- `veltra-backend/src/health-conditions/dto/update-health-condition.dto.ts` (novo): `UpdateHealthConditionDto` com `category` e `detail` opcionais por `@Allow()` (validação de regra no serviço, extras recusados pelo `ValidationPipe`).
- `veltra-backend/src/health-conditions/health-conditions.service.ts` (novo): `HealthConditionsService` com `getView`, `acceptConsent`, `revokeConsent`, `createCondition`, `updateCondition`, `deleteCondition` e `getSnapshot`; validação de categoria/detalhe, consentimento, transação de revogação e escopo por `userId`.
- `veltra-backend/src/health-conditions/health-conditions.controller.ts` (novo): `GET /health-conditions`, `POST /health-conditions/consent` (`@HttpCode(200)`), `DELETE /health-conditions/consent` (`@HttpCode(200)`), `POST /health-conditions`, `PUT /health-conditions/:id` e `DELETE /health-conditions/:id`, com `AuthSessionService.resolveUserId(req)` e `DELETE /consent` antes de `DELETE /:id`.
- `veltra-backend/src/health-conditions/health-conditions.module.ts` (novo): `TypeOrmModule.forFeature([HealthCondition, User])`, `SessionModule`, controller, provider e export de `HealthConditionsService`.
- `veltra-backend/src/app.module.ts` (alterado): importa `HealthConditionsModule`.
- `veltra-backend/src/health-conditions/health-conditions.service.spec.ts` (novo): único ponto de teste novo, com repositórios/managers/relógio dublados e spies de `console`, cobrindo `CA2`–`CA5` e as combinações do helper puro.
- `docs/hld.md` e `docs/lld.md`: delta desta tarefa (ver “Documentos atualizados”), marcado como planejado até a implementação remover os marcadores no as-built.

## Testes existentes que mudam

Nenhum. A tarefa cria um spec novo; `AppModule` e `User` não têm spec existente que mude e os três specs de DI conhecidos não são tocados.

## Mudança de dados

Nenhuma seed ou backfill. `health_conditions` e `users.healthConditionConsentAt` nascem pelo `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`), sem migration versionada; usuários existentes permanecem com `healthConditionConsentAt` nulo até aceitar o consentimento, e produção continua dependente da lacuna de migrations (`LLD §20`).

## Documentos atualizados

- `docs/hld.md`, §5.2 “Backend”: nova linha do módulo `health-conditions` (F14-T01, planejado) com consentimento, CRUD, visão/restrição e snapshot interno.
- `docs/hld.md`, §7 “Modelo de dados (visão lógica)”: relação `users ||--o{ health_conditions`, consentimento de condição em `users` e nova linha da entidade `health_conditions` (F14-T01, planejado).
- `docs/hld.md`, §8 “Superfície da API”: nova linha `Health conditions (F14-T01, planejado)` com as seis rotas sob `/health-conditions`.
- `docs/hld.md`, §11 “Limitações e dívidas conhecidas”: nova linha de Condições de saúde (F14-T01, planejado) com ausência de migration, consentimento próprio, revogação transacional, validação sem `CHECK`, snapshot, ausência de log e cobertura do spec unitário, deixando as tarefas 02–07 pendentes.
- `docs/lld.md`, §3.2 “AppModule”: `HealthConditions` na lista de módulos importados pelo `AppModule` (F14-T01, planejado).
- `docs/lld.md`, §4.1 “Entidades e colunas”: coluna `users.healthConditionConsentAt` (F14-T01, planejado) e nova subseção `health_conditions` com colunas, índice `IDX_health_conditions_user` e ausência de único/FK/`CHECK`.
- `docs/lld.md`, §4.2 “Observações de modelagem”: observação de `health_conditions` (escopo sem FK, lista fechada validada no serviço/DTO, revogação transacional, snapshot derivado, ausência de log e de migration versionada).
- `docs/lld.md`, §5.7 “Condições de saúde (F14-T01, planejado)” (nova): módulo, seis rotas, consentimento, forma da visão/mutação com `planAdjustment: null`, mapeamento fixo e combinação da restrição, validação/erros, ordem de rotas/serviço e snapshot interno.
- `docs/lld.md`, §19.1 “Novo endpoint autenticado”: nota de que a F14-T01 segue a receita nas seis rotas de `/health-conditions` (`§5.7`).
- `docs/lld.md`, §19.2 “Nova entidade”: nota de que a F14-T01 segue a receita em `health_conditions` (`§4.1`, `§5.7`).
- `docs/lld.md`, §20 “Lacunas e cuidados conhecidos”: novo item de Condições de saúde (F14-T01, planejado) com ausência de migration, validação sem `CHECK`, revogação transacional, snapshot e cobertura do spec unitário, com as tarefas 02–07 pendentes.
