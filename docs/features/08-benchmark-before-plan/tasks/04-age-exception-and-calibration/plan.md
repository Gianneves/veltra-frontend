# Plano da F08-T04: Exceção de idade e evidência da Calibração

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta abaixo de 12 anos, quando cria, edita ou regenera uma Meta com `benchmarkDate` ausente, inválido ou preenchido, então o campo é opcional e ignorado (não devolve `INVALID_BENCHMARK_DATE`, não persiste um novo dia nem cria plano pendente/sessão `benchmark`); a Meta nasce com `benchmarkBeforePlan = true` e, sem plano pendente, recebe o Plano conservador direto com paces do fallback conservador do nível (`fallbackPacesForLevel`) e política de idade, sem usar os Melhores tempos recentes nem `threeKmVerifiedAt` (mesmo quando o perfil/Meta os trazem), e fica `active`; se a geração falhar, planos parciais são removidos, a Meta fica `plan_failed` e `POST /goals/:id/retry` refaz o mesmo Plano conservador direto, devolvendo a Meta `active` ou `plan_failed` em nova falha.

**Teste previsto:** unidade, `veltra-backend/src/goals/goals.service.spec.ts`, "cria Meta abaixo de 12 anos sem exigir benchmarkDate e gera Plano conservador direto com benchmarkBeforePlan verdadeiro", "ignora benchmarkDate inválido na criação, edição e regeneração abaixo de 12 anos", "persiste plan_failed quando a geração conservadora abaixo de 12 anos falha e o retry regenera"; unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "gera Plano conservador abaixo de 12 anos sem Melhores tempos recentes nem Benchmark verificado e respeita a política de idade", "falha da geração conservadora abaixo de 12 remove planos parciais e deixa plan_failed", "retry de plan_failed abaixo de 12 refaz o Plano conservador direto".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta de 12 ou 13 anos, quando o ciclo cria o plano pendente de uma Sessão de benchmark, então o plano tem `kind = "benchmark"`, uma única sessão `type = "benchmark"` em `plannedDistance = 4500` (1 km de aquecimento leve + 3 km fortes + 0,5 km de desaquecimento) com `plannedWeeklyKm = 4500`, `plannedPace = 0`, notas em pt-BR com os três blocos e a orientação por esforço sem pace prescrito nem bpm, e a política de idade continua respeitada no restante do ciclo; para adulto a composição permanece 6,5 km e abaixo de 12 não há sessão/plano pendente.

**Teste previsto:** unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "cria plano pendente de 4,5 km para 12–13 anos mantendo plannedPace 0 e notas por esforço", "preserva a composição adulta de 6,5 km no plano pendente" e "respeita a política de idade no ciclo de 12–13 anos"; unidade, `veltra-backend/src/training-plans/plan-methodology.spec.ts`, "compõe a Sessão de benchmark por idade" (4,5 km para 12 e 13, 6,5 km adulto, `null` abaixo de 12).

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um Plano novo cuja Meta ativa tem `benchmarkBeforePlan = true` (inclusive abaixo de 12 anos), quando a Calibração é lida na semana 1 com menos de duas sessões não-descanso concluídas, então a visão fica `not_enough_evidence`, `missingEvidence` mantém o formato com `benchmarkCompleted = true`, `completedSessions` e `requiredSessions = 2`, e o texto fixo ajustado pede as duas sessões do plano; uma Sessão de benchmark feita antes do Plano não está na semana 1 e não conta; com duas sessões não-descanso concluídas na semana 1 a Calibração nasce `partial` independentemente do nível; para Meta legada (`benchmarkBeforePlan = false`) a regra da F07 continua (Benchmark concluído na semana 1 ou duas sessões) e a `missingEvidence` mantém `benchmarkCompleted = false` quando o Benchmark não foi concluído, sem benchmark retroativo.

**Teste previsto:** unidade, `veltra-backend/src/training-plans/plan-calibration.spec.ts`, "exige duas sessões não-descanso concluídas na semana 1 para plano novo", "mantém a regra F07 para plano legado", "devolve missingEvidence com benchmarkCompleted verdadeiro no plano novo"; unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "devolve not_enough_evidence com benchmarkCompleted verdadeiro para Meta benchmarkBeforePlan verdadeira com menos de duas sessões concluídas", "não conta a Sessão de benchmark pré-Plano na Calibração do Plano novo", "gera Calibração com duas sessões não-descanso concluídas na semana 1 do Plano novo" e "preserva a Calibração legada para Meta benchmarkBeforePlan falsa".

### CA4

**Marca:** revisão humana

**Cenário:** Quem revisa percorre o diff do frontend e o roteiro manual da spec §8.3 (itens 9, 10 e 12): em `/goal`, abaixo de 12 anos o campo de dia da Sessão de benchmark não é exigido nem enviado, a validação local não bloqueia data ausente/inválida, o resumo mostra o resultado conservador da faixa de idade (texto do PRD §5 "Como sua idade não permite a Sessão de benchmark, seu Plano será gerado com a base conservadora da sua faixa de idade.") em vez de prometer a Sessão de benchmark, e a Meta salva não exibe Benchmark verificado; entre 12 e 13 anos a Sessão de benchmark pendente aparece em `/training-plan` com distância de 4,5 km e "Sem pace prescrito"; o cartão da Calibração exibe o texto ajustado em pt-BR pedindo pelo menos duas sessões do plano quando faltarem as duas sessões de um Plano novo, sem mostrar "Sessão de benchmark não concluída", e mantém o texto antigo em Meta legada; `npx tsc --noEmit` passa em `veltra-frontend`.

**Teste previsto:** roteiro manual da spec §8.3 (itens 9, 10 e 12) e `npx tsc --noEmit` em `veltra-frontend`; não há runner de teste de frontend (`LLD §18.3`).

### CA5

**Marca:** teste de unidade

**Cenário:** Quem revisa confere que os specs de `plan-calibration` (helper puro), `TrainingPlansService`, `GoalsService` e `plan-methodology` cobrem a exceção abaixo de 12 anos (criação/edição/regeneração/retry e fallback conservador sem Melhores tempos recentes nem Benchmark verificado), a composição 12–13 de 4,5 km, a regra nova da Calibração, a não contagem do teste pré-Plano e a regressão do legado; confere também a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` em `veltra-backend` e `npx tsc --noEmit` em `veltra-frontend`, e que o diff não criou rota, tabela, coluna, evento nem migration além do contrato abaixo.

**Teste previsto:** unidade, `veltra-backend/src/training-plans/plan-calibration.spec.ts`, `veltra-backend/src/training-plans/plan-methodology.spec.ts`, `veltra-backend/src/training-plans/training-plans.service.spec.ts` e `veltra-backend/src/goals/goals.service.spec.ts` (casos de CA1–CA3); verificação pelos comandos `npx jest src/training-plans/plan-calibration.spec.ts src/training-plans/plan-methodology.spec.ts src/training-plans/training-plans.service.spec.ts src/goals/goals.service.spec.ts`, `npx eslint` nos arquivos TS alterados do backend, `npm run build` em `veltra-backend` e `npx tsc --noEmit` em `veltra-frontend`.

## Contrato

Rotas: quatro rotas alteradas no comportamento (`POST /api/v1/goals`, `PUT /api/v1/goals/:id`, `POST /api/v1/goals/:id/retry` e `POST /api/v1/training-plans/regenerate`) e duas rotas de leitura/decisão da Calibração alteradas (`GET /api/v1/training-plans/calibration`, `POST /api/v1/training-plans/calibration/retry`). `POST /api/v1/goals/assessment` mantém o contrato de ignorar `benchmarkDate` abaixo de 12 já entregue em T01. Eventos: nenhum é criado, alterado ou removido. Tabelas: nenhuma é criada, alterada ou removida; as colunas e estados do ciclo já foram entregues em F08-T01.

Os donos do contrato já receberam o delta da F08 no commit da spec: `docs/hld.md` §8 lista as rotas e `docs/lld.md` §8.15, §8.16, §8.17, §9, §13.2, §17.6 e §20 descrevem a exceção de idade, a composição de 4,5 km e a Calibração nova como planejados para a F08-T04. Nesta tarefa a implementação remove os marcadores `(F08-T04, planejado)`/`planejado` dos trechos entregues por T04 e registra o as-built.

### `POST /api/v1/goals` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Corpo da requisição | `CreateGoalDto` + `benchmarkDate?`; para 12 anos ou mais o dia é obrigatório e validado; abaixo de 12 o campo já era opcional/ignorado. | Mesma forma e DTO; abaixo de 12 o campo continua opcional e ignorado (não validado nem persistido), sem `benchmarkDate` no plano/ciclo; para 12 anos ou mais permanece como em T01/T03. |
| Resposta de sucesso | Abaixo de 12 anos, a Meta é salva `active` com `benchmarkBeforePlan = true` e chama a regeneração legada; falha de geração é apenas logada e a Meta continua `active`. | Abaixo de 12 anos, a Meta é salva `active` com `benchmarkBeforePlan = true`, sem plano pendente, e recebe o Plano conservador direto (fallback do nível + política de idade, sem Melhores tempos recentes/`threeKmVerifiedAt`); sucesso devolve a Meta `active` e falha remove planos parciais e devolve a Meta `plan_failed`. Para 12 anos ou mais, permanece a Meta em `pending_benchmark`/`benchmark_failed` de T01/T03. |
| Erros | `400` de validação do DTO; `400 INVALID_BENCHMARK_DATE` para dia ausente/inválido/passado/igual ou posterior à `targetDate` (12 anos ou mais); `401` sem sessão. | Mantém `400` de DTO e `401`; `400 INVALID_BENCHMARK_DATE` continua para 12 anos ou mais e deixa de ser devolvido abaixo de 12 anos (o dia é ignorado). |

### `PUT /api/v1/goals/:id` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Corpo da requisição | `UpdateGoalDto` parcial com `benchmarkDate?`; para 12 anos ou mais validado conforme o estado; abaixo de 12 opcional/ignorado. | Mesma forma; abaixo de 12 `benchmarkDate` é opcional e ignorado (não validado, não persistido) em qualquer edição; para 12 anos ou mais permanece a validação de T03 (`pending_benchmark` remarca; `active`/`benchmark_failed`/`plan_failed` inicia ciclo pendente). |
| Resposta de sucesso | Abaixo de 12 anos, editar Meta `active`/`benchmark_failed`/`plan_failed` cai no caminho legado de regeneração; falha é logada e a Meta continua `active`. | Abaixo de 12 anos, editar Meta `active`/`benchmark_failed`/`plan_failed` inicia ciclo conservador direto (sem plano pendente, `benchmarkBeforePlan = true`), preservando os planos `kind = "plan"` anteriores da mesma Meta como histórico `superseded` no sucesso; falha remove parciais e devolve a Meta `plan_failed`; `pending_benchmark` não é criado abaixo de 12. Para 12 anos ou mais, mantém T03. |
| Erros | `400` de validação do DTO; `400 INVALID_ASSESSMENT_CHOICE`; `400 INVALID_BENCHMARK_DATE` conforme estado/dia (12 anos ou mais); `401` sem sessão. | Mantém os erros atuais; `400 INVALID_BENCHMARK_DATE` deixa de ser devolvido abaixo de 12 anos e permanece para 12 anos ou mais. |

### `POST /api/v1/goals/:id/retry` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com a Meta: `plan_failed` refaz o Plano completo com o Benchmark verificado; `benchmark_failed` recria o plano pendente (T03); trava ocupada devolve a Meta atual. | Mantém `200` e os caminhos de `benchmark_failed` e de `plan_failed` com 12 anos ou mais; para `plan_failed` abaixo de 12 anos refaz o Plano conservador direto (sem Melhores tempos recentes/`threeKmVerifiedAt`), devolvendo a Meta `active` ou `plan_failed` em nova falha, sob a mesma trava `plan-cycle:attempt:<goalId>`. |
| Erros | `400 GOAL_NOT_RETRYABLE` para estado sem retry; `401` sem sessão; `404 GOAL_NOT_FOUND`. | Permanecem iguais. |

### `POST /api/v1/training-plans/regenerate` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Corpo da requisição | `{ benchmarkDate?: string }`; para 12 anos ou mais obrigatório/validado no serviço; abaixo de 12 opcional no caminho legado. | Mesma forma; para 12 anos ou mais permanece obrigatório/validado; abaixo de 12 o campo é opcional e ignorado (não validado nem usado para criar espera). |
| Resposta de sucesso | `201` com `{ regenerated: true }` (sem `weeks`) para 12 anos ou mais; abaixo de 12 o caminho legado devolvia `{ regenerated: true, weeks: <n> }`. | `201` com `{ regenerated: true }` (sem `weeks`) em todos os ciclos aceitos, inclusive abaixo de 12, onde inicia o ciclo conservador direto (sem plano pendente) e deixa o cliente reler a Meta; sem Meta `active` permanece `{ regenerated: false, reason: "no_active_goal" }`. |
| Erros | `401` sem sessão; `400` de DTO; `400 INVALID_BENCHMARK_DATE` para 12 anos ou mais. | Mantém `401` e DTO; `400 INVALID_BENCHMARK_DATE` permanece para 12 anos ou mais e não ocorre abaixo de 12. |

### `GET /api/v1/training-plans/calibration` · alterada

Demais itens (autenticação, parâmetros, cabeçalhos de entrada e de resposta e forma dos campos) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com `{ state, weekStart, missingEvidence, applicable, calibration }`; evidência suficiente = sessão `benchmark` concluída na semana 1 ou ≥ 2 sessões não-descanso concluídas; `missingEvidence.benchmarkCompleted` reflete se há benchmark concluído na semana 1. | Mesma forma; quando a Meta ativa tem `benchmarkBeforePlan = true` (inclusive abaixo de 12 anos), a evidência suficiente exige ≥ 2 sessões não-descanso concluídas na semana 1 (independentemente do nível) e `missingEvidence` mantém o formato com `benchmarkCompleted = true` e `requiredSessions = 2`; a Sessão de benchmark feita antes do Plano não está na semana 1 e não conta. Meta com `benchmarkBeforePlan` falso mantém a regra e a `missingEvidence` da F07. |

### `POST /api/v1/training-plans/calibration/retry` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com a mesma visão da Calibração; sem linha, aplica a evidência F07 e devolve `not_enough_evidence`/`missingEvidence` quando insuficiente. | Mesma forma e status; aplica a mesma regra por `benchmarkBeforePlan` da leitura (`GET /calibration`), inclusive `missingEvidence.benchmarkCompleted = true` no plano novo. |

## Verificação do contrato

- `POST /goals` abaixo de 12 aceita e ignora `benchmarkDate`, nasce com `benchmarkBeforePlan = true`, sem plano pendente, gera o Plano conservador direto e devolve `active`, ou `plan_failed` na falha, sem `INVALID_BENCHMARK_DATE`: `CA1`.
- `POST /goals` para 12 anos ou mais mantém `pending_benchmark`/`benchmark_failed` e `400 INVALID_BENCHMARK_DATE`: regressão conferida em `CA5`.
- `PUT /goals/:id` abaixo de 12 ignora `benchmarkDate`, inicia ciclo conservador direto sem pendente, preserva planos anteriores como histórico e devolve `active`/`plan_failed`: `CA1`.
- `PUT /goals/:id` para 12 anos ou mais mantém a validação e a remarcação/ciclo de T03: regressão conferida em `CA5`.
- `POST /goals/:id/retry` em `plan_failed` abaixo de 12 refaz o Plano conservador direto e devolve `active` ou `plan_failed`; `benchmark_failed` e os erros `404`/`400` permanecem: `CA1` e `CA5`.
- `POST /training-plans/regenerate` abaixo de 12 aceita/ignora `benchmarkDate`, gera o Plano conservador direto e devolve `201 { regenerated: true }`; sem Meta ativa devolve `{ regenerated: false, reason: "no_active_goal" }`; `400 INVALID_BENCHMARK_DATE` só para 12 anos ou mais: `CA1` e `CA5`.
- `GET /training-plans/calibration` e `POST /training-plans/calibration/retry` para Meta `benchmarkBeforePlan = true` devolvem `not_enough_evidence` com `missingEvidence.benchmarkCompleted = true` até duas sessões não-descanso concluídas na semana 1, não contam o teste pré-Plano e geram `partial` com duas sessões; para `benchmarkBeforePlan = false` mantêm a regra F07 e `missingEvidence.benchmarkCompleted` real: `CA3`.
- Nenhuma rota, evento, tabela, coluna ou migration além das rotas alteradas e do já entregue em T01: conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2 em `CA5`.
- `401` nas rotas autenticadas e `400` de validação de DTO seguem a convenção transversal de `AuthSessionService.resolveUserId`/`ValidationPipe`; conferência do diff de controller/DTO em `CA5`.

## Decisões

- A geração abaixo de 12 anos usa o perfil `recentOnly` existente para nível/volume/pattern, mas define uma opção `conservativeBase` em `buildAndSavePlanWeeks`/`buildPaces`/`describePlanBasis` que ignora `recentBestEfforts` e `verifiedBenchmark` (inclusive o fallback por `goal.threeKmVerifiedAt`), usa `fallbackPacesForLevel(profile.level)` e a política de idade, gera com `includeWeekOneBenchmark: false` e descreve a base conservadora da faixa de idade. Motivo: `CA1` e `LLD §8.2`/`§8.3`/`§13.2`; sem inventar evidência de paces e sem Sessão de benchmark para quem a política de idade impede.
- Criação, edição e regeneração abaixo de 12 anos convergem em `TrainingPlansService.generateConservativePlanForMinor(goal, now?)`, sob a trava `plan-cycle:attempt:<goalId>`: grava a Meta com `benchmarkBeforePlan = true`/sem pendente, gera o Plano conservador direto, marca os planos `kind = "plan"` da mesma Meta com `supersededAt` e as Metas `active` anteriores como `superseded` no sucesso, deixando o Plano novo vigente; em falha remove planos parciais e grava `plan_failed`. `generatePlanAfterBenchmark` delega a esse caminho quando a idade é menor que 12, para o retry de `plan_failed` previsto em T02. Motivo: `CA1` e `LLD §8.17`/`§9`; evita o caminho legado e mantém histórico e retry coerentes.
- Abaixo de 12 anos, `benchmarkDate` é opcional e ignorado em `POST /goals`, `PUT /goals/:id` e `POST /training-plans/regenerate`: não é validado, não sobrescreve/cria dia e não cria nem remarca plano pendente; a Meta criada nasce com `benchmarkDate = null`. Motivo: `CA1` e decisão confirmada da spec §2.2/§2.3; a política de idade impede o teste.
- `createPendingBenchmarkPlan` resolve a idade com `AthleteProfileService.getAge(goal.userId)` e usa `benchmarkCompositionForAge(age)` (6,5 km adulto; 4,5 km para 12–13 anos; `null` abaixo de 12); para 12–13 grava `plannedWeeklyKm`/`plannedDistance = 4500` (1 + 3 + 0,5), `plannedPace = 0` e as notas derivadas da composição, mantendo a política de idade no restante do ciclo. Motivo: `CA2` e `LLD §8.15`/`§13.2`; a composição já existe em `plan-methodology.ts` e deixa de ser fixa no plano pendente.
- `buildCalibrationMissingEvidence` e `hasCalibrationEvidence` recebem um parâmetro opcional `{ benchmarkBeforePlan?: boolean }` com padrão `false` (legado). Com `benchmarkBeforePlan = true`, evidência suficiente = ≥ 2 sessões não-descanso concluídas na semana 1, independentemente do nível, e `missingEvidence` devolve `benchmarkCompleted = true` mesmo sem Sessão de benchmark na semana 1 para a tela não pedir o benchmark; com `false`, mantém a regra F07 (`benchmark` concluído na semana 1 ou ≥ 2 sessões) e o `benchmarkCompleted` calculado. `TrainingPlansService.getCalibration`/`retryCalibration` passam `goal.benchmarkBeforePlan` do contexto; a Sessão de benchmark pré-Plano não está na semana 1 e não é contada. Motivo: `CA3` e `LLD §8.16`/`§8.17`; preserva o legado sem migração e sem benchmark retroativo.
- O texto fixo de `not_enough_evidence` ganha uma variante para o plano novo ("Ainda não dá para calibrar esta semana. Falta concluir pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui."), mantendo o texto atual da F07 para o legado; o backend expõe as constantes (`CALIBRATION_NOT_ENOUGH_EVIDENCE_MESSAGE` legado e nova `CALIBRATION_NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE`) e o `calibration-card.tsx` escolhe pela `missingEvidence.benchmarkCompleted` (`true` no plano novo, `false` no legado sem evidência), sem mudar o formato de `missingEvidence`. Motivo: `CA3`/`CA4` e `LLD §8.16`; a tela deixa de pedir o benchmark no plano novo e mantém o texto legado.
- Em `/goal`, abaixo de 12 anos o campo de dia permanece visível como opcional (sem asterisco e sem validação local), `buildGoalData` omite `benchmarkDate`, e o resumo troca a linha de Sessão de benchmark/promessa de criá-la pelo texto de referência do PRD §5 ("Como sua idade não permite a Sessão de benchmark, seu Plano será gerado com a base conservadora da sua faixa de idade."); a Meta salva não mostra Benchmark verificado porque não há `threeKmVerifiedAt`/tempo verificado. Em `/training-plan`, o diálogo de regeneração também deixa o dia opcional/ignorado abaixo de 12 anos, e a sessão pendente de 12–13 continua exibida pelo cartão existente com a distância de 4,5 km (4500 m) e "Sem pace prescrito". Motivo: `CA4` e `LLD §17.6`/`§2.2`; nenhuma página, item de sidebar ou componente global novo.
- `POST /training-plans/regenerate` devolve `{ regenerated: true }` (sem `weeks`) também abaixo de 12 anos, alinhado ao contrato de T03; o cliente já relê Meta e planos após a ação. Motivo: `CA1` e `LLD §8.1`/`§8.17`; mantém uma única forma de resposta para o ciclo de regeneração.
- Metas com `benchmarkBeforePlan` falso ou ausente são tratadas como legado em todos os pontos (Calibração F07, sem benchmark retroativo, `regenerateFromGoal` preservado); o fluxo novo, inclusive abaixo de 12 anos, grava `benchmarkBeforePlan = true`. Motivo: `CA3`/`CA5` e `LLD §8.16`/`§8.17`; planos existentes não mudam sozinhos.

## Arquivos e interfaces

- `veltra-backend/src/goals/goals.service.ts`: `create`, `update` e `assess` com `benchmarkDate` opcional/ignorado abaixo de 12 anos; ramo abaixo de 12 em `create`/`update` chama `TrainingPlansService.generateConservativePlanForMinor` em vez de `regenerateFromGoal`/validação de data, persiste/sinaliza `benchmarkBeforePlan = true` e trata falha como `plan_failed`; demais fluxos de 12 anos ou mais preservados.
- `veltra-backend/src/training-plans/training-plans.service.ts`: `generateConservativePlanForMinor(goal, now?)` (trava `plan-cycle:attempt:<goalId>`, Plano conservador direto, histórico `superseded`, `plan_failed`/limpeza parcial); `generatePlanAfterBenchmark` delega ao caminho conservador quando `age < 12`; `regenerateForUser` abaixo de 12 chama o caminho conservador e devolve `{ regenerated: true }`; `createPendingBenchmarkPlan` usa `benchmarkCompositionForAge(age)` via `AthleteProfileService.getAge`; `buildAndSavePlanWeeks`/`buildPaces`/`describePlanBasis` recebem `conservativeBase` para ignorar `recentBestEfforts` e `verifiedBenchmark`; `getCalibration`/`retryCalibration` passam `{ benchmarkBeforePlan: goal.benchmarkBeforePlan }` aos helpers.
- `veltra-backend/src/training-plans/plan-calibration.ts`: `buildCalibrationMissingEvidence(weekOneSessions, options?: { benchmarkBeforePlan?: boolean })` e `hasCalibrationEvidence(weekOneSessions, options?)`; nova constante `CALIBRATION_NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE` (legado mantém `CALIBRATION_NOT_ENOUGH_EVIDENCE_MESSAGE`); `missingEvidence` com `benchmarkCompleted = true` no plano novo.
- `veltra-backend/src/training-plans/plan-methodology.ts`: reutiliza `benchmarkCompositionForAge` sem alterar fórmula; specs de composição 12–13/abaixo de 12 mantidos/ampliados.
- `veltra-backend/src/goals/goals.service.spec.ts`: dublê de `TrainingPlansService` ganha `generateConservativePlanForMinor`; novos casos de CA1/CA5 (criação/edição/regeneração/retry abaixo de 12, data ignorada, `benchmarkBeforePlan`, falha `plan_failed`).
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: novos casos de CA1/CA2/CA3/CA5 (plano pendente 4,5 km 12–13, conservador direto abaixo de 12, falha/retry, Calibração nova/legado, não contagem do teste pré-Plano); regressão dos casos existentes.
- `veltra-backend/src/training-plans/plan-calibration.spec.ts`: casos do helper para a regra nova, `missingEvidence` com `benchmarkCompleted = true` e regra legada.
- `veltra-backend/src/training-plans/plan-methodology.spec.ts`: cobertura da composição 4,5 km (12–13), 6,5 km adulto e `null` abaixo de 12.
- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: abaixo de 12 anos omite `benchmarkDate` do payload, não valida o dia, mostra o resumo conservador/exceção de idade e não exibe Benchmark verificado.
- `veltra-frontend/src/components/ui/calibration-card.tsx`: mensagem fixa ajustada em pt-BR para `missingEvidence.benchmarkCompleted = true` (pelo menos duas sessões do plano) e texto legado para `false`; mantém o formato do cartão e a lista de evidências.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: diálogo de regeneração trata `benchmarkDate` como opcional/ignorado abaixo de 12 anos; exibição existente da sessão pendente reflete 4,5 km e "Sem pace prescrito".
- `docs/hld.md` (§6.13, §8, §11) e `docs/lld.md` (§8.15, §8.16, §8.17, §9, §13.2, §17.6, §20) na implementação: remover os marcadores de F08-T04 planejado e registrar o as-built, sem antecipar outras tarefas.

## Testes existentes que mudam

- `veltra-backend/src/goals/goals.service.spec.ts`: o dublê de `TrainingPlansService` ganha `generateConservativePlanForMinor`; os casos existentes de criação/edição com 12 anos ou mais continuam iguais e os novos casos exercitam o ramo abaixo de 12 anos.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: `createPendingBenchmarkPlan` passa a consultar `AthleteProfileService.getAge`; os dublês já existentes retornam 30 (composição adulta 6,5 km preservada) e os novos casos configuram 11/12/13 anos; o `calibrationHarness` mantém `benchmarkBeforePlan: false` no goal padrão (regressão F07) e os casos novos usam `true`.
- `veltra-backend/src/training-plans/plan-methodology.spec.ts`: o caso existente de composição por idade continua válido; a tarefa apenas amplia/comprova as faixas e não muda fórmula.
- `veltra-frontend`: nenhum teste automatizado existe (`LLD §18.3`); a prova é revisão humana, roteiro manual e `npx tsc --noEmit`.

## Mudança de dados

Nenhuma seed ou backfill e nenhuma coluna, tabela ou migration nova; `benchmarkDate`, `benchmarkBeforePlan`, `kind`, `supersededAt` e os estados do ciclo já existem desde F08-T01. Metas e planos legados permanecem com seus valores atuais e sem benchmark retroativo.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/hld.md` (§6.13, §8 e §11) e o `docs/lld.md` (§8.15, §8.16, §8.17, §9, §13.2, §17.6 e §20) já descrevem o delta da F08 como planejado desde o commit da spec; a implementação da T04 remove/atualiza os marcadores e registra o as-built apenas no escopo desta tarefa.
