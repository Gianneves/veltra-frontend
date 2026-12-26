# Plano da F07-T05: Proposta da Calibração do plano

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado o metadata da entidade `PlanCalibration`, quando a entidade é inspecionada e uma nova linha é criada, então `plan_calibrations` tem `id` UUID v7 gerado no `@BeforeInsert`, `planId` único com FK para `training_plans` em `ON DELETE CASCADE`, colunas de escopo/estado/conteúdo/hash/auditoria e índice `(userId, status)`; excluir a Meta continua removendo os planos por `goalId` e a Calibração sai em cascata do plano, sem remoção manual.

**Teste previsto:** unidade, `src/training-plans/plan-calibration.spec.ts`, "define plan_calibrations com UUID v7, planId único e FK em cascata" e "gera UUID v7 no BeforeInsert"; o caso existente de exclusão em cascata em `src/goals/goals.service.spec.ts` continua provando que os planos são removidos por `goalId` e que a Calibração depende da FK em cascata (schema físico, sem migration versionada).

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta autenticado e o Plano vigente, quando a leitura da Calibração roda, então devolve `no_plan` sem Meta ativa ou sem plano da semana 1, `not_started` antes de a semana 1 começar, `not_enough_evidence` com `missingEvidence` (Benchmark não concluído e menos de 2 sessões não-descanso concluídas na semana 1) sem criar linha, e só cria a linha quando há sessão `benchmark` concluída ou pelo menos 2 sessões não-descanso concluídas na semana 1, independentemente do nível.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "devolve no_plan sem meta ativa ou sem plano da semana 1", "devolve not_started antes do início da semana 1", "devolve not_enough_evidence sem criar linha" e "cria Calibração com Benchmark concluído ou duas sessões concluídas independente do nível".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado evidência suficiente e o perfil/evidência atuais incluindo o Benchmark verificado, quando a proposta é gerada, então ela é determinística e não chama IA, cria `partial` com `content` (`summary`, `paces.before/after`, `weeks[]` com volumes/longão/sessões antes-depois) usando a metodologia atual, e só considera sessões alvo (semana estritamente depois da semana 1, não-`rest`, não concluídas, data local ≥ hoje, plano sem `frozenAt`); preserva `runDays`/`longRunDay` e dia/tipo das sessões, não altera semana 1, passado, concluídas, semanas congeladas, a Meta nem o plano em si, e reaplica idade e guarda de salto no diff.

**Teste previsto:** unidade, `src/training-plans/plan-calibration.spec.ts`, "seleciona só sessões alvo e exclui semana 1, passado, concluídas e semanas congeladas", "monta diff de paces, volume, longão e qualidade preservando dia e tipo", "aplica política de idade e guarda de salto no diff" e "gera resumo determinístico em pt-BR"; `src/training-plans/training-plans.service.spec.ts`, "gera Calibração determinística sem chamar IA usando a metodologia atual e o Benchmark verificado" e "não altera plano nem Meta ao gerar a proposta".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado uma Calibração `partial` e a semana 1 aberta, quando uma nova leitura encontra hash do insumo diferente, então atualiza a mesma linha (mesmo `id`) em `partial`; com hash igual não recalcula; a primeira leitura após o domingo da semana 1 gera o retrato final uma vez, marca `final`/`finalizedAt` e não atualiza mais. Erro de geração grava `failed` com `content` nulo; `POST /training-plans/calibration/retry` tenta de novo sob a trava `plan-calibration:attempt:<planId>` (`SET NX`, 60 s, liberada ao fim, tolerante a Redis fora) e não gera quando a trava está ocupada.

**Teste previsto:** unidade, `src/training-plans/plan-calibration.spec.ts`, "hash canônico muda com Meta, evidência, semana 1, plano futuro e política e permanece estável com o mesmo insumo"; `src/training-plans/training-plans.service.spec.ts`, "atualiza a mesma linha partial quando o hash muda e não recalcula com hash igual", "finaliza uma vez na primeira leitura após o domingo e não atualiza mais", "grava failed com content nulo quando a geração falha" e "retry rejeita trava ocupada, tolera Redis fora e libera a trava ao fim".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado uma Calibração no Plano vigente, quando o atleta envia `POST /training-plans/calibration/:calibrationId/decision` com `decision: "rejected"` e motivo opcional de até 500 caracteres, então a rota escopa por `id + userId` (`404 CALIBRATION_NOT_FOUND`), recusa decisão repetida (`CALIBRATION_DECIDED`), estado sem proposta (`CALIBRATION_NOT_READY`) e plano não vigente/sem sessão futura (`CALIBRATION_NOT_APPLICABLE`), valida `decision`/`reason` (`INVALID_CALIBRATION_DECISION`) e grava `rejected`/`decisionReason`/`decidedAt` sem tocar em nenhuma sessão, alimentando a rejeição da métrica "Aceite de proposta"; a decisão `applied` fica para a 06.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "rejeita Calibração com motivo opcional e grava rejected/decidedAt sem tocar sessões", "escopa decisão por id e userId e devolve CALIBRATION_NOT_FOUND", "recusa decisão repetida com CALIBRATION_DECIDED e estado sem proposta com CALIBRATION_NOT_READY", "recusa plano não vigente ou sem sessão futura com CALIBRATION_NOT_APPLICABLE" e "rejeita decision/reason inválidos com INVALID_CALIBRATION_DECISION".

### CA6

**Marca:** revisão humana

**Cenário:** Quem revisa o diff de `calibration-card.tsx`, `calibrations.ts`, `types.ts`, `training-plan/page.tsx` e `dashboard/page.tsx` encontra o `calibration-card` renderizado na semana 1 do Plano e no Dashboard enquanto for a Calibração mais recente do Plano vigente, oculto em `no_plan`/`not_started`, com o texto fixo de `not_enough_evidence`, o erro em pt-BR com "Tentar novamente" em `failed`, a proposta com resumo/diff e a ação "Rejeitar" com campo de motivo opcional, o estado `rejected` com a decisão registrada, carregamento/erro em pt-BR e rejeição atualizando a visão sem recarregar o plano; confere também o roteiro manual da spec §8.3 (itens 7, parte de rejeição do 8, 9, 10 e 12) sem runner de frontend.

**Teste previsto:** revisão humana do diff indicado, `npx tsc --noEmit` no frontend e roteiro manual registrado em `manual-review.md`; sem runner de frontend (`LLD §18.3`).

### CA7

**Marca:** documento

**Cenário:** Quem revisa confere os specs de `plan-calibration` (helper puro) e `TrainingPlansService` cobrindo estados/evidência, hash, atualização/finalização, `frozenAt`, semana 1/passado/concluídos fora, diff de paces/volume/longão/qualidade, idade/guarda, falha/retry, escopo/cascata e rejeição, e a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit`.

**Teste previsto:** documento e verificação pelos comandos indicados.

## Contrato

### `GET /api/v1/training-plans/calibration` · novo

| Item | O que descreve |
| --- | --- |
| Autenticação | Sessão do atleta via `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Nenhum além do cookie de sessão. |
| Resposta de sucesso | `200` com `{ state, weekStart, missingEvidence, applicable, calibration }`: `state` em `no_plan \| not_started \| not_enough_evidence \| partial \| final \| applied \| rejected \| failed`; `weekStart` em `YYYY-MM-DD` ou `null`; `missingEvidence` `{ benchmarkCompleted: boolean, completedSessions: number, requiredSessions: 2 }` ou `null`; `applicable: boolean`; `calibration` `{ id, weekStart, status, generatedAt, finalizedAt, content, decision }` ou `null`. `content` é `{ summary, changes: { paces: { before, after }, weeks: [{ weekStart, plannedKmBefore, plannedKmAfter, longRunKmBefore, longRunKmAfter, sessions: [{ sessionId, day, type, before, after, changes }] }] } }` ou `null` em `failed`; `before`/`after` têm `{ type, day, plannedDistance, plannedPace, notes }`; `changes` só tem os campos alterados; `decision` é `{ decision, reason, decidedAt }` ou `null`. |
| Cabeçalhos de resposta | Nenhum novo. |
| Erros | `401` não autenticado. `no_plan`, `not_started` e `not_enough_evidence` são sucesso (`200`), não erro. |

### `POST /api/v1/training-plans/calibration/retry` · novo

| Item | O que descreve |
| --- | --- |
| Autenticação | Sessão do atleta via `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Nenhum além do cookie de sessão. |
| Resposta de sucesso | `200` com a mesma visão de `GET /training-plans/calibration`; se a trava `plan-calibration:attempt:<planId>` estiver ocupada, devolve a visão atual sem gerar. |
| Cabeçalhos de resposta | Nenhum novo. |
| Erros | `401` não autenticado. |

### `POST /api/v1/training-plans/calibration/:calibrationId/decision` · novo

| Item | O que descreve |
| --- | --- |
| Autenticação | Sessão do atleta via `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `calibrationId`: UUID obrigatório; malformado ou inexistente responde `404 CALIBRATION_NOT_FOUND`. |
| Corpo da requisição | `{ decision: "rejected", reason?: string }`: `decision` obrigatório (nesta tarefa só `rejected`; `applied` entra na 06); `reason` opcional, string de até 500 caracteres após `trim`, vazio vira `null`. Valores/tipos inválidos respondem `400 INVALID_CALIBRATION_DECISION`; campos extras são recusados pelo `ValidationPipe`. |
| Cabeçalhos de entrada | Nenhum além do cookie de sessão. |
| Resposta de sucesso | `200` com a mesma visão de `GET /training-plans/calibration`, agora com `calibration.status = "rejected"` e `decision` preenchida (`decision`, `reason`, `decidedAt`). |
| Cabeçalhos de resposta | Nenhum novo. |
| Erros | `400 CALIBRATION_DECIDED` (já decidida), `400 CALIBRATION_NOT_READY` (`failed` ou visão sem proposta), `400 CALIBRATION_NOT_APPLICABLE` (plano não vigente ou sem sessão futura alvo), `400 INVALID_CALIBRATION_DECISION` (`decision`/`reason` inválidos), `401` não autenticado, `404 CALIBRATION_NOT_FOUND` (inexistente, malformado ou de outro atleta). |

### `plan_calibrations` · postgres · nova

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | `uuid` PK, não nulo | UUID v7 gerado no `@BeforeInsert`. |
| `userId` | `uuid`, não nulo | Escopo do atleta; sem FK explícita, como `weekly_reviews.userId`. |
| `planId` | `uuid`, não nulo, único | FK `training_plans` com `ON DELETE CASCADE`; uma Calibração por plano da semana 1. |
| `weekStart` | `varchar`, não nulo | Cópia ISO da segunda-feira da semana 1 do plano. |
| `status` | `varchar`, não nulo | `partial`, `final`, `applied`, `rejected` ou `failed`; validado no serviço, sem `CHECK`. |
| `content` | `jsonb`, nullable | Proposta congelada/atual `{ summary, changes }` com `paces.before/after` e `weeks[]` de volumes, longão e sessões antes/depois; nulo em `failed`. |
| `inputHash` | `varchar`, nullable | Hash canônico do insumo da última geração bem-sucedida. |
| `generatedAt` | `timestamptz`, nullable | Última geração bem-sucedida (parcial ou final). |
| `finalizedAt` | `timestamptz`, nullable | Instante da finalização no domingo da semana 1. |
| `decidedAt` | `timestamptz`, nullable | Instante da decisão do atleta. |
| `decisionReason` | `text`, nullable | Motivo opcional da rejeição (até 500 caracteres validados no serviço/DTO, sem constraint no banco). |
| `createdAt` | `timestamptz`, não nulo, padrão `now()` | Auditoria. |
| `updatedAt` | `timestamptz`, não nulo, padrão `now()` | Auditoria. |

- Chave primária: `id`.
- Única: `UQ_plan_calibrations_planId` em `planId`.
- FK: `planId` → `training_plans.id` com `ON DELETE CASCADE`.
- Índices: único em `planId`; `IDX_plan_calibrations_user_status` em `(userId, status)`; sem índice parcial.
- Restrições fora do schema: `status` não tem `CHECK` (validado no serviço); `decisionReason` não tem `CHECK` de tamanho (validado no serviço/DTO). Sem migration versionada (`LLD §20`): a tabela entra por `synchronize` em desenvolvimento.

## Verificação do contrato

- `GET /api/v1/training-plans/calibration` sucesso e estados `no_plan`/`not_started`/`not_enough_evidence`: `CA2`; estados `partial`/`final`/`failed` e forma da visão: `CA3` e `CA4`; consumo da visão pelo cartão: `CA6`.
- `GET /api/v1/training-plans/calibration` `401`: convenção transversal do LLD §19.1 (`AuthSessionService.resolveUserId`); não há teste HTTP dedicado na suíte backend e a rota é fina sobre o mesmo padrão das rotas autenticadas existentes.
- `POST /api/v1/training-plans/calibration/retry` sucesso e trava ocupada/Redis fora: `CA4`; `401`: mesma convenção transversal.
- `POST /api/v1/training-plans/calibration/:calibrationId/decision` sucesso `rejected` e gravação sem tocar sessões: `CA5`; `400 CALIBRATION_DECIDED`/`CALIBRATION_NOT_READY`/`CALIBRATION_NOT_APPLICABLE`/`INVALID_CALIBRATION_DECISION`: `CA5`; `404 CALIBRATION_NOT_FOUND`: `CA5`; `401`: mesma convenção transversal.
- `plan_calibrations` (colunas, UUID v7, `planId` único, FK em cascata, índices): `CA1`; persistência dos estados/conteúdo/hash e rejeição: `CA2`, `CA3`, `CA4` e `CA5`; forma física das colunas/tipos e ausência de `CHECK`/migration são conferidas no fim da tarefa conforme `formats/contract.md`.

## Decisões

- A lógica da Calibração fica em métodos do `TrainingPlansService` (sem service/controller novo), com o helper puro `src/training-plans/plan-calibration.ts` para seleção de sessões alvo, hash canônico, diff e política/guarda, reutilizando os helpers de geração (`§8.3`–`§8.7`) e a injeção de repositório/Redis já usada pelo módulo; isso preserva o ponto de teste `TrainingPlansService` previsto na spec e evita duplicar a metodologia.
- A semana 1 é o plano de menor `weekStart` do Plano vigente (meta `active` mais recente); as datas locais das sessões são calculadas a partir do `weekStart` local + `dayOrder` (Seg=0…Dom=6) no fuso local do servidor, seguindo a lacuna de fuso registrada em `§20`.
- Evidência suficiente é sessão `benchmark` concluída na semana 1 ou pelo menos 2 sessões não-`rest` concluídas na semana 1; sem evidência a resposta é `not_enough_evidence` com `missingEvidence` e nenhuma linha é criada. A geração não usa IA e o resumo da proposta é um texto fixo determinístico em pt-BR.
- Sessões alvo: semana estritamente depois da semana 1, `type !== "rest"`, `completed = false`, data local da sessão ≥ data local de hoje e plano sem `frozenAt`. A proposta preserva `runDays`/`longRunDay`, dia, `dayOrder` e tipo das sessões; `weeks[]` traz só semanas com alguma alteração e `sessions[].changes` só os campos alterados (`plannedDistance`, `plannedPace`, `notes`), mantendo `before`/`after` completos para auditoria. Idade e guarda de salto de sessão única são reaplicadas antes do diff.
- O hash canônico (`SHA-256` de JSON com chaves ordenadas) cobre Meta, perfil/evidência (forma recente, Melhores tempos, Benchmark verificado), semana 1 (sessões e atividades vinculadas), plano futuro alvo e política de idade; com o mesmo insumo não recalcula; quando o alvo muda de dia (sessão deixa de ser futura), o hash muda pelo conjunto de sessões alvo.
- Ciclo de leitura: `partial` atualiza a mesma linha quando o hash muda e a semana 1 está aberta; hash igual não recalcula; a primeira leitura após o domingo da semana 1 recalcula uma vez o retrato final, grava `final`/`finalizedAt` e congela; `failed` grava `content` e `inputHash` nulos e não é regenerado automaticamente pela leitura; `retry` (e a geração na leitura) roda sob `plan-calibration:attempt:<planId>` com `setNx`/TTL 60 s, liberado ao fim, e tolera Redis fora; trava ocupada devolve a visão atual sem gerar. `applied`/`rejected` nunca são recalculados.
- A decisão desta tarefa aceita somente `rejected`; `decision: "applied"` e a aplicação transacional ficam na 06. A rejeição roda em transação com trava `pessimistic_write` da linha da Calibração por `id + userId` para impedir decisão dupla, valida `decision`/`reason` no serviço com `INVALID_CALIBRATION_DECISION` (DTO com `@Allow()` para campos do corpo), não abre transação de sessão e grava `rejected`/`decisionReason`/`decidedAt`; `decisionReason` vazio ou só espaços vira `null`.
- Na 05 o `calibration-card` só exibe a proposta/diff e a ação "Rejeitar" com motivo opcional; a ação "Calibrar plano" e o recarregamento dos planos entram na 06. O cartão busca a visão sozinho (como o `weekly-review-card`), não renderiza em `no_plan`/`not_started`, é renderizado na semana 1 expandida de `/training-plan` e no Dashboard sempre que `getCurrentCalibration` devolver a visão do plano vigente; rejeitar substitui a visão local pela resposta de `decideCalibration` sem recarregar o plano.
- Textos fixos: `not_enough_evidence` usa o texto de referência do PRD "Ainda não dá para calibrar esta semana. Falta concluir a Sessão de benchmark ou pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui."; `failed` usa uma mensagem fixa em pt-BR com "Tentar novamente"; rejeição usa o campo "Por que você recusou a Calibração do plano? (opcional)" e a confirmação "Calibração do plano recusada. Seu plano continua como estava."; o `summary` da proposta é um texto fixo determinístico em pt-BR, sem IA.
- Sem HLD novo (as rotas, entidade e fluxo já estão registrados); o LLD é atualizado para retirar o marcador `(F07, planejado)` do escopo de 05 e registrar o as-built desta tarefa, mantendo a aplicação e `applied` marcados como T06.
- **Em aberto:** nenhuma.

## Arquivos e interfaces

- `veltra-backend/src/training-plans/entities/plan-calibration.entity.ts` (novo): classe `PlanCalibration` (`@Entity('plan_calibrations')`), `PlanCalibrationStatus`, `PlanCalibrationContent`/tipos de visão ou importação do helper, colunas do contrato, índice único `planId`, índice `(userId, status)`, `@ManyToOne(() => TrainingPlan, { onDelete: 'CASCADE' })`, `@BeforeInsert` com `v7` do `uuid`.
- `veltra-backend/src/training-plans/plan-calibration.ts` (novo): tipos puros `PlanCalibrationPaces`, `PlanCalibrationSessionSnapshot`, `PlanCalibrationSessionDiff`, `PlanCalibrationWeekDiff`, `PlanCalibrationContent`, `PlanCalibrationView`/estado; constantes de texto fixo; funções `isCalibrationTargetSession`, `hasCalibrationEvidence`, `buildCalibrationInputHash`, `buildPlanCalibrationContent` (ou equivalentes) e helpers de data local/diff; sem I/O.
- `veltra-backend/src/training-plans/dto/decide-calibration.dto.ts` (novo): `DecideCalibrationDto` com `@Allow()` em `decision` e `reason` para a validação de regra no serviço (`INVALID_CALIBRATION_DECISION`) e rejeição de campos extras pelo `ValidationPipe`.
- `veltra-backend/src/training-plans/training-plans.service.ts`: injeta repositório de `PlanCalibration` e `RedisService`; métodos `getCalibration(userId, now?)`, `retryCalibration(userId, now?)` e `decideCalibration(userId, calibrationId, decision, reason, now?)`; cálculo da proposta reaproveitando `buildPaces`/`buildVolumePlan`/`buildWeekSessions` sem persistir; hash/finalização/trava/erro; escopo por usuário.
- `veltra-backend/src/training-plans/training-plans.controller.ts`: rotas `GET calibration`, `POST calibration/retry` (`@HttpCode(200)`) e `POST calibration/:calibrationId/decision` (`@HttpCode(200)`), todas resolvendo o usuário por `sessionService.resolveUserId(req)`.
- `veltra-backend/src/training-plans/training-plans.module.ts`: registra `PlanCalibration` em `TypeOrmModule.forFeature`. `RedisService` já chega pelo módulo importado (`AuthModule` exporta `SessionModule`, que exporta `RedisModule`), mantendo o módulo sem ciclo.
- `veltra-backend/src/training-plans/plan-calibration.spec.ts` (novo): specs do helper puro (metadata da entidade, alvo/data, hash, diff, idade/guarda, resumo).
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: mocks de `planCalibrationRepository`/Redis e casos de estados, evidência, geração sem IA, atualização/finalização, `frozenAt`, falha/retry/trava, rejeição/erros e escopo.
- `veltra-backend/src/goals/goals.service.spec.ts`: instanciação de `TrainingPlansService` atualizada com os novos argumentos do construtor.
- `veltra-frontend/src/lib/api/types.ts`: tipos `CalibrationState`, `CalibrationMissingEvidence`, `CalibrationPaces`, `CalibrationSessionSnapshot`, `CalibrationSessionDiff`, `CalibrationWeekDiff`, `CalibrationContent`, `CalibrationDecision`, `CalibrationView` (em `camelCase`, derivados do contrato).
- `veltra-frontend/src/lib/api/calibrations.ts` (novo): `getCurrentCalibration()`, `retryCalibration()` e `decideCalibration(calibrationId, decision: "rejected", reason?)`, com o padrão de erro `{ ok: false, status?, code?, message? }` na decisão e mensagens pt-BR de fallback.
- `veltra-frontend/src/components/ui/calibration-card.tsx` (novo): cartão reutilizável com busca da visão, estados de carregamento/erro/`no_plan`/`not_started`/`not_enough_evidence`/`failed` (com "Tentar novamente")/`partial`/`final`/`rejected`, resumo, diff de paces/semanas/sessões, formulário de rejeição com motivo opcional e atualização da visão sem recarregar o plano; usa tokens `surface-*`/`on-surface*`/`primary*` e helpers de `format.ts`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: renderiza `CalibrationCard` na semana 1 expandida (o plano de menor `weekStart` do plano vigente).
- `veltra-frontend/src/app/(authenticated)/dashboard/page.tsx`: renderiza `CalibrationCard` enquanto a Calibração for a mais recente do Plano vigente (o próprio cartão oculta `no_plan`/`not_started`).
- `docs/features/07-critical-plan-coaching/tasks/05-plan-calibration-proposal/manual-review.md`: roteiro manual e registro da revisão humana do CA6 (criado na implementação).

## Testes existentes que mudam

- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: todas as instanciações de `TrainingPlansService` (helper `createMocks` e casos diretos) passam a receber o repositório mockado de `PlanCalibration` e o `RedisService`/fake Redis; os casos existentes que contam chamadas de repositório ou de sessão continuam válidos, e os novos casos de Calibração entram no mesmo spec.
- `veltra-backend/src/goals/goals.service.spec.ts`: a instância de `TrainingPlansService` no fixture ganha os novos argumentos do construtor (calibração e Redis); o caso de exclusão em cascata continua cobrindo a remoção dos planos por `goalId`.
- Nenhum teste de frontend existe (`LLD §18.3`); a prova de UI é a revisão humana e o roteiro manual.

## Mudança de dados

Nenhuma. A nova tabela não tem migration versionada; em desenvolvimento ela entra por `synchronize` e produção continua dependente da lacuna de migrations (`LLD §20`). Sem seed ou backfill.

## Documentos atualizados

- `docs/lld.md`, §4.1 `plan_calibrations` e §4.2 Observações de modelagem: retirar o marcador `(F07, planejado)` do escopo da T05 e registrar a entidade/conteúdo/cascata como entregues nesta tarefa, mantendo a aplicação para a T06.
- `docs/lld.md`, §8.1 Endpoints e §8.16 Calibração do plano: separar o que a T05 entrega (visão, estados, evidência, geração determinística, hash, atualização/finalização, falha/retry/trava, decisão `rejected`) do que fica na T06 (decisão `applied`, aplicação transacional, `plannedWeeklyKm` e recálculo das sessões), com os códigos de erro e a forma da visão/conteúdo.
- `docs/lld.md`, §9 Goals, §13.2 Ajustes de plano e §16 Redis: atualizar marcadores e descrições da cascata, da política de idade da aplicação (T06) e da trava `plan-calibration:attempt:<planId>` (T05).
- `docs/lld.md`, §17.3 Client HTTP, §17.5 Design system e §17.6 Páginas e dados: registrar `calibrations.ts`, o `calibration-card` (estados/reação/rejeição, sem aplicar nesta tarefa) e a renderização na semana 1 e no Dashboard.
- `docs/lld.md`, §19.1 Novo endpoint autenticado, §19.2 Nova entidade e §20 Lacunas e cuidados conhecidos: registrar as receitas e as limitações do ciclo na leitura (sem cron, hash, retry e sem migration), retirando o marcador `(F07, planejado)` do escopo da T05.
- `docs/features/07-critical-plan-coaching/tasks/05-plan-calibration-proposal/task.md`: status para `em andamento`.
