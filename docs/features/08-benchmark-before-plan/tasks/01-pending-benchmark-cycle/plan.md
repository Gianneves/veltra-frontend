# Plano da F08-T01: Ciclo pendente da Sessão de benchmark

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `Goal`, `TrainingPlan`, DTOs e a tipagem de estado, então encontra em `goals` as colunas `benchmarkDate` (varchar nullable) e `benchmarkBeforePlan` (boolean default `false`) e o estado aceitando `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded` além dos atuais, sem `CHECK`; encontra em `training_plans` as colunas `kind` (varchar default `plan`) e `supersededAt` (timestamptz nullable); Metas e planos existentes mantêm seus valores legados (`benchmarkDate` nulo, `benchmarkBeforePlan` falso, `status` atual, `kind` `plan`, `supersededAt` nulo) e o `UpdateGoalDto` não permite ao atleta gravar `status` livremente.

**Teste previsto:** revisão humana do diff das entidades e DTOs; sem teste de schema porque não há migration versionada (o schema de desenvolvimento nasce de `synchronize`, `LLD §20`).

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta de 12 anos ou mais, quando `POST /goals` recebe os dados da Meta sem `threeKmTime` e com `benchmarkDate` hoje ou futura e anterior à `targetDate` no fuso local, então a Meta é aceita; quando `benchmarkDate` falta, tem formato inválido, é passada ou é igual/posterior à data alvo, então a resposta é `400 INVALID_BENCHMARK_DATE` e nenhuma Meta, plano ou sessão é criado; na `POST /goals/assessment`, a Avaliação do coach não emite `BENCHMARK_INCONSISTENT`, devolve `declaredBenchmark: null` no fluxo novo e mantém as verificações de tempo-alvo, maior corrida declarada e dias de treino.

**Teste previsto:** unidade, `veltra-backend/src/goals/goals.service.spec.ts`, "recusa benchmarkDate ausente, inválido, passado ou não anterior à data alvo sem criar Meta" e "cria Meta sem threeKmTime e valida benchmarkDate na Avaliação"; unidade, `veltra-backend/src/goals/goal-assessment.spec.ts`, "não emite BENCHMARK_INCONSISTENT nem declaredBenchmark e mantém tempo-alvo, maior corrida e dias".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um `POST /goals` válido, quando a Meta é criada, então ela nasce em `pending_benchmark` com `benchmarkBeforePlan = true` e `benchmarkDate`; o backend cria um plano pendente `kind = "benchmark"` com uma única sessão `type = "benchmark"` no `weekStart`/dia escolhidos, `plannedPace = 0`, distância de 6,5 km (2 km + 3 km fortes + 1,5 km) e notas com os blocos e a orientação por esforço em pt-BR, sem pace prescrito; nenhum Plano completo é gerado e nenhum plano anterior é marcado ou removido; o início do ciclo adquire `plan-cycle:attempt:<goalId>` (`SET NX`, 60 s), libera ao fim, tolera Redis fora e, com a trava ocupada, não duplica o plano pendente; falha ao gerar o plano pendente persiste `benchmark_failed` sem perder a Meta.

**Teste previsto:** unidade, `veltra-backend/src/goals/goals.service.spec.ts`, "cria Meta validada em pending_benchmark e delega o plano pendente sem gerar Plano completo" e "persiste benchmark_failed ao falhar o plano pendente sem perder a Meta"; unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "cria plano pendente de uma única sessão benchmark de 6,5 km com plannedPace 0 e notas por esforço", "não marca nem remove planos anteriores ao iniciar ciclo de Meta nova" e "adquire e libera plan-cycle:attempt:<goalId> com TTL 60 s, tolera Redis fora e respeita trava ocupada".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado o atleta com Meta corrente em `pending_benchmark`, a Meta anterior ainda `active` e o Plano anterior preservado sem `supersededAt`, quando ele consulta `GET /training-plans`, `/current` e `/by-week`, então as três leituras devolvem apenas o plano pendente (`kind = "benchmark"`, `supersededAt` nulo), `findActiveGoal` devolve `null`, planos `superseded` ficam ocultos e a Meta/Plano anteriores não são alterados nesse momento; na interface, `/goal` troca o campo de tempo de 3 km pelo dia da Sessão de benchmark com validação em pt-BR e `/training-plan` exibe a sessão pendente e o aviso "Seu Plano será gerado depois que você concluir e parear a Sessão de benchmark.".

**Teste previsto:** unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "devolve só o plano pendente nas três leituras enquanto a Meta corrente aguarda o teste" e "oculta planos superseded nas leituras"; unidade, `veltra-backend/src/training-plans/active-plan.spec.ts`, "devolve null quando a Meta corrente não está ativa e ignora superseded"; roteiro manual da spec §8.3, itens 1 e 2, e `npx tsc --noEmit` no frontend para o campo de dia e o aviso de espera.

### CA5

**Marca:** documento

**Cenário:** Quem revisa confere os specs de `goals.service`, `goal-assessment` e `training-plans.service` cobrindo validação do dia, estados/colunas, plano pendente de uma sessão, leitura filtrada e Avaliação sem Benchmark declarado, e confere a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit`.

**Teste previsto:** documento e verificação pelos comandos indicados: `npx jest src/goals/goals.service.spec.ts src/goals/goal-assessment.spec.ts src/training-plans/training-plans.service.spec.ts src/training-plans/active-plan.spec.ts src/weekly-reviews/weekly-reviews.service.spec.ts src/coach-updates/coach-updates.service.spec.ts`, `npx eslint` nos arquivos TS alterados, `npm run build` no backend e `npx tsc --noEmit` no `veltra-frontend`.

## Contrato

Rotas: oito rotas alteradas (nenhuma rota nova nesta tarefa; `POST /goals/:id/retry`, o corpo de `POST /training-plans/regenerate`, a restauração no `DELETE /goals/:id` e a semântica de edição/remarcação ficam para 02/03). Eventos: nenhum é criado, alterado ou removido. Tabelas: duas tabelas existentes alteradas.

Os donos do contrato já receberam o delta da F08 no commit da spec: `docs/hld.md` §8 lista as rotas e `docs/lld.md` §4.1/§4.2, §8.17, §9, §16, §17.3/§17.6 e §19.1 descrevem o ciclo. Nesta tarefa não há regra nova fora desse delta; a implementação remove os marcadores `(F08, planejado)` do escopo T01 e registra o as-built nesses mesmos documentos.

### `POST /api/v1/goals` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); usuário resolvido por `AuthSessionService.resolveUserId(req)`. | Inalterada. |
| Parâmetros de caminho e de consulta | Nenhum. | Inalterado. |
| Corpo da requisição | `CreateGoalDto` com `threeKmTime` obrigatório (número ≥ 1) e sem `benchmarkDate`; `assessmentChoices` opcional. | `threeKmTime` passa a ser opcional (número ≥ 1, preservado como histórico em Meta legada); `benchmarkDate` novo, string opcional no DTO (`YYYY-MM-DD`), validado no serviço e exigido no fluxo novo para atleta de 12 anos ou mais (a exceção abaixo de 12 anos fica para 04); `assessmentChoices` inalterado. Campos extras continuam recusados pelo `ValidationPipe` (`whitelist` + `forbidNonWhitelisted`). |
| Cabeçalhos de entrada | Cookie de sessão e `Content-Type: application/json`. | Inalterados. |
| Resposta de sucesso | `201` com a Meta salva, criada em `status = "active"` e plano completo disparado. | `201` com a Meta salva em `status = "pending_benchmark"` (ou `"benchmark_failed"` se a geração do plano pendente falhar), `benchmarkBeforePlan = true`, `benchmarkDate` persistido e `threeKmTime` igual a `0`/valor legado; nenhum Plano completo é gerado; o plano pendente é lido pelas rotas de `training-plans`. |
| Cabeçalhos de resposta | Apenas os padrão do Nest. | Inalterados. |
| Erros | `400` de validação do DTO; `400 INVALID_ASSESSMENT_CHOICE`; `401` sem sessão. | Acrescenta `400 INVALID_BENCHMARK_DATE` para `benchmarkDate` ausente (idade ≥ 12), formato inválido, data passada ou igual/posterior à `targetDate` no fuso local, sem criar Meta, plano ou sessão; demais erros preservados. |

### `POST /api/v1/goals/assessment` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Corpo da requisição | `AssessGoalDto` com `threeKmTime` obrigatório e sem `benchmarkDate`; `goalId` opcional. | `threeKmTime` opcional (não é mais exigido); `benchmarkDate` novo, string opcional validada com a mesma regra do `POST /goals` quando aplicável ao fluxo novo; `goalId` inalterado. |
| Resposta de sucesso | `200` com `{ coachAvailable, summary, evidence, inconsistencies }`; `evidence.declaredBenchmark` podia vir preenchido e `inconsistencies` podia conter `BENCHMARK_INCONSISTENT`. | `200` com mesma forma; no fluxo novo `evidence.declaredBenchmark` é `null`, `inconsistencies` não emite mais `BENCHMARK_INCONSISTENT` e mantém tempo-alvo (`RACE_TARGET_*`), maior corrida declarada (`LONGEST_RUN_DECLARED`) e dias de treino (`TRAINING_DAYS`); `coachAvailable` e fallback fixo preservados. |
| Erros | `400` de validação do DTO; `404 ASSESSMENT_GOAL_NOT_FOUND`; `401` sem sessão. | Acrescenta `400 INVALID_BENCHMARK_DATE` para o dia ausente/inválido/passado/igual ou posterior à data alvo quando exigido; demais erros preservados e nada é gravado. |

### `GET /api/v1/goals` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com a lista de Metas do usuário (`milestones` inclusos). | Mesma lista e ordem; cada Meta passa a trazer `benchmarkDate` (string em `YYYY-MM-DD` ou `null`), `benchmarkBeforePlan` (boolean) e `status` com os estados novos `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded` além dos atuais. |

### `GET /api/v1/goals/:id` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com a Meta do usuário e `milestones`. | A Meta devolvida inclui os mesmos campos novos do `GET /goals` (`benchmarkDate`, `benchmarkBeforePlan`, `status` do ciclo); escopo por `id + userId` inalterado. |

### `PUT /api/v1/goals/:id` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Corpo da requisição | `UpdateGoalDto` (parcial de `CreateGoalDto`) aceitava `threeKmTime` opcional e `status` limitado a `pending_benchmark`, `active` ou `completed`. | `benchmarkDate` passa a ser aceito pelo mesmo DTO; `threeKmTime` deixa de ser obrigatório no contrato compartilhado; `status` deixa de ser editável pelo atleta (validado/controlado no serviço). |
| Resposta de sucesso | `200` com a Meta atualizada. | A Meta devolvida inclui `benchmarkDate`, `benchmarkBeforePlan` e `status` do ciclo. As regras de edição/remarcação nesta tarefa permanecem as atuais; a transição de ciclo na edição é da 03. |

### `GET /api/v1/training-plans` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com os planos do usuário da Meta `active` mais recente (plano vigente), com sessões. | Mesma forma, acrescida em cada plano de `kind` (`"plan"` ou `"benchmark"`) e `supersededAt` (`timestamptz` ISO ou `null`). Enquanto a Meta corrente está em `pending_benchmark`, `benchmark_failed` ou `plan_failed`, devolve apenas o plano pendente (`kind = "benchmark"`, `supersededAt` nulo); planos com `supersededAt` não aparecem. |

### `GET /api/v1/training-plans/current` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com o plano da semana atual da Meta `active` mais recente, ou `null`. | Mesma forma com `kind` e `supersededAt`; enquanto a Meta corrente está em `pending_benchmark`, `benchmark_failed` ou `plan_failed`, devolve o plano pendente apenas quando a semana atual é a semana dele (senão `null`), sem planos `superseded` e sem disparar anúncio/backfill de Calibração ou anotação sobre a espera. |

### `GET /api/v1/training-plans/by-week?weekStart=` · alterado

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com o plano da semana pedida na Meta `active` mais recente, ou `null`. | Mesma forma com `kind` e `supersededAt`; enquanto a Meta corrente está em `pending_benchmark`, `benchmark_failed` ou `plan_failed`, devolve somente o plano pendente quando `weekStart` coincide com a semana dele; planos `superseded` ficam ocultos. Parâmetro e erros inalterados. |

### `goals` · postgres · alterada

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `benchmarkDate` | varchar | sim | — | **Nova.** Dia escolhido para a Sessão de benchmark em `YYYY-MM-DD` local; `NULL` em Metas legadas ou abaixo de 12 anos sem dia informado. |
| `benchmarkBeforePlan` | boolean | não | `false` | **Nova.** `true` em Meta do fluxo de benchmark antes do Plano; `false` em Metas legadas. |
| `status` | varchar | não | `active` | Coluna existente; passa a aceitar também `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded`, além dos valores atuais. Validado no serviço, sem `CHECK` escrito à mão; linhas existentes mantêm o valor atual. |

Chave primária, únicas, índices e FKs de `goals` permanecem inalterados; `milestones` continua com `ON DELETE CASCADE`. Sem migration versionada (`LLD §20`); em desenvolvimento as colunas nascem por `synchronize`.

### `training_plans` · postgres · alterada

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `kind` | varchar | não | `plan` | **Nova.** `plan` ou `benchmark`; o plano pendente de uma única Sessão de benchmark usa `benchmark`; planos existentes recebem `plan`. Validado no serviço, sem `CHECK`. |
| `supersededAt` | timestamptz | sim | — | **Nova.** Instante em que o plano deixou de ser vigente e foi preservado como histórico; `NULL` em plano atual/pendente; planos existentes permanecem `NULL`. |

Chave primária, FKs (`training_sessions.planId` e `weekly_reviews.planId` em cascata) e índices permanecem inalterados; não há índice novo nem FK nova. Sem migration versionada (`LLD §20`); em desenvolvimento as colunas nascem por `synchronize`.

## Verificação do contrato

- `POST /goals` com `benchmarkDate` válido devolve `201` com Meta em `pending_benchmark`, `benchmarkBeforePlan = true`, `benchmarkDate` e dispara o plano pendente: `CA3` (e colunas em `CA1`); `400 INVALID_BENCHMARK_DATE` sem criar Meta/plano/sessão: `CA2`.
- `POST /goals/assessment` devolve `declaredBenchmark: null`, sem `BENCHMARK_INCONSISTENT` e mantendo tempo-alvo/maior corrida/dias: `CA2`; `400 INVALID_BENCHMARK_DATE`: `CA2`; `404 ASSESSMENT_GOAL_NOT_FOUND` preservado: `CA5` cobre a regressão no spec de `goals.service`/`goal-assessment`.
- `GET /goals` e `GET /goals/:id` devolvem `benchmarkDate`, `benchmarkBeforePlan` e os novos estados: `CA1` e `CA4` (consumo por `/training-plan` e `/goal`).
- `PUT /goals/:id` aceita o DTO compartilhado com `benchmarkDate`/`threeKmTime` opcional, recusa `status` editável e devolve os campos novos: `CA1`; a edição/remarcação não tem novo comportamento nesta tarefa e fica para 03.
- `GET /training-plans`, `/current` e `/by-week` retornam plano pendente durante `pending_benchmark`, ocultam `superseded` e expõem `kind`/`supersededAt`: `CA4` (com `CA3` para a forma do plano pendente).
- `400` de validação de DTO e `401` sem sessão nas rotas alteradas: convenção transversal do `LLD` (`ValidationPipe`/`AuthSessionService.resolveUserId`), sem teste HTTP dedicado nesta suíte de service; revisão do diff no `CA5`.
- `goals.benchmarkDate`, `goals.benchmarkBeforePlan`, os novos valores de `status`, `training_plans.kind` e `training_plans.supersededAt` (incluindo legado): `CA1` (revisão das entidades) e `CA2`/`CA3` (persistência no service); ausência de `CHECK`/FK/índice novo é conferida no diff.
- Nenhuma rota nova, evento ou tabela além das alterações acima: conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2.

## Decisões

- `findActiveGoal` passa a resolver a Meta corrente como a mais recente do atleta que não esteja `superseded` e só a devolve quando o `status` é `active`; para `pending_benchmark`, `benchmark_failed`, `plan_failed` ou `superseded` devolve `null`. Motivo: `CA4`/`LLD §8.17`; Calibração, Balanço semanal, novidade do coach e leituras de Plano vigente não podem tratar a espera como Plano vigente. A resolução da Meta corrente é um helper em `active-plan.ts` reutilizado pelas leituras de `training-plans` e pelos callers existentes.
- A validação de `benchmarkDate` fica no serviço de `goals` (helper privado): exige string `YYYY-MM-DD`, interpretada como data local do servidor, hoje ou futura e anterior à `targetDate` convertida para o fuso local; qualquer ausência/invalidade/limite violado lança `BadRequestException({ code: "INVALID_BENCHMARK_DATE", message: ... })` antes de criar Meta, plano ou sessão. Motivo: um único código e uma única mensagem em pt-BR para DTO opcional e regra condicional ao fluxo; o `ValidationPipe` não consegue expressar a comparação com `targetDate`.
- A criação de Meta no fluxo novo grava a Meta com `status = "pending_benchmark"`, `benchmarkBeforePlan = true`, `benchmarkDate`, cria os marcos e chama `TrainingPlansService.startBenchmarkCycle(goal, benchmarkDate)`; não chama `regenerateFromGoal` nem remove/marca planos anteriores. Se a geração do plano pendente falhar, a Meta é persistida em `benchmark_failed` sem perder dados e retornada; o retry fica para 03. Motivo: `CA3` e preservação do Plano/ Meta anteriores exigida por `CA4`; `startBenchmarkCycle` encapsula a trava e a criação atômica do plano pendente.
- Nesta tarefa o plano pendente usa a composição adulta fixa `BENCHMARK_FULL_COMPOSITION` (2 + 3 + 1,5 = 6,5 km), com `kind = "benchmark"`, `weekStart` na segunda-feira local do dia escolhido, uma única sessão no dia escolhido (`day`/`dayOrder` correspondentes), `plannedPace = 0` gravado diretamente (sem passar pelo clamp de pace de `createSession`), `plannedWeeklyKm = 6500` e notas com os três blocos e a frase de orientação por esforço em pt-BR do PRD, sem pace numérico e sem bpm. A composição por idade (4,5 km entre 12 e 13 anos) e a exceção abaixo de 12 anos ficam para 04. Motivo: `CA3` delimita explicitamente a fatia ≥ 12 anos com composição adulta; a sessão `benchmark` legada da semana 1 de `regenerateFromGoal` permanece com o pace de `interval` da F07.
- O início do ciclo usa a trava `plan-cycle:attempt:<goalId>` com `RedisService.setNx` e TTL de 60 s, em métodos próprios do `TrainingPlansService` reutilizáveis por 02/03; a trava é liberada em `finally` somente após ser adquirida, erro de Redis na aquisição é tolerado como “sem trava” (segue a geração), e trava ocupada não cria plano nem duplica a Meta — devolve o estado atual. Motivo: `CA3`/`LLD §16`; o mesmo `setNx`/`del` já usado pela Calibração não exige operação nova no wrapper.
- As leituras de `training-plans` resolvem primeiro a Meta corrente: quando ela está em `pending_benchmark`, `benchmark_failed` ou `plan_failed`, filtram apenas `goalId` da corrente, `kind = "benchmark"` e `supersededAt IS NULL`; quando está `active`, mantêm o filtro pelo `goalId` da Meta ativa e escondem `supersededAt` não nulo. O backfill de anotação da IA não roda sobre plano pendente. Motivo: `CA4`/`LLD §8.1`; a Meta anterior continua `active` e seu Plano preservado no banco, apenas oculto pela Meta corrente.
- `GoalAssessment` deixa de ter `BENCHMARK_INCONSISTENT` em `ASSESSMENT_CODES` e de calcular a inconsistência de Benchmark declarado; `evidence.declaredBenchmark` passa a ser sempre `null` e o contexto da IA não usa mais `threeKmTime` como Benchmark declarado, preservando `verifiedBenchmark` quando houver verificação legada. Tempo-alvo, maior corrida, dias, resumo opcional e fallback ficam iguais. Motivo: `CA2`/`LLD §9`; o formulário não coleta mais o tempo declarado e Metas legadas mantêm o valor apenas no banco, sem nova verificação.
- `GoalStatus` tipa `Goal.status` com todos os estados do ciclo e `UpdateGoalDto` deixa de aceitar `status` do atleta; as transições são decididas pelo serviço. Motivo: `CA1` e `LLD §9` (“status não é editável livremente pelo atleta”); evita que um `PUT` coloque a Meta em estado incoerente com o ciclo/Plano.
- No frontend, `/goal` remove os estados/inputs de tempo de 3 km, adiciona `benchmarkDate` (`type="date"`, mínimo hoje, máximo o dia anterior à data alvo, não exigido abaixo de 12 anos na 04) com erro em pt-BR antes de avaliar/salvar, envia o dia em `assessGoal`/`createGoal`/`updateGoal` e mostra a espera/Benchmark verificado sem confundir Meta legada; `createGoal`/`updateGoal` passam a propagar `code`/`message` de erro de regra para a tela exibir a mensagem do servidor. `/training-plan` consulta a Meta corrente por `getGoals` (primeira não `superseded`) e, em `pending_benchmark`, mostra o aviso fixo e a sessão pendente via lista existente, sem renderizar Calibração/Balanço sobre o plano pendente; o Dashboard continua lendo `/current` sem mudança de arquivo. Motivo: `CA4` e `LLD §17.6`; nenhuma página, componente, item de sidebar ou runner novo.
- A tarefa mantém os testes nos specs existentes, sem novo runner/spec de frontend; os specs de `weekly-reviews` e `coach-updates` são adaptados apenas nos dublês de `goalRepository` afetados pela nova consulta de Meta corrente. Motivo: `CA5` e regras de teste (`LLD §18.3`).

## Arquivos e interfaces

- `veltra-backend/src/goals/entities/goal.entity.ts`: `GoalStatus` com `active`, `completed`, `pending_benchmark`, `benchmark_failed`, `plan_failed`, `superseded` (e demais valores atuais); colunas `benchmarkDate?: string | null` e `benchmarkBeforePlan: boolean` (default `false`).
- `veltra-backend/src/goals/dto/create-goal.dto.ts`: `threeKmTime` opcional; `benchmarkDate?: string` opcional com validação de regra no serviço.
- `veltra-backend/src/goals/dto/update-goal.dto.ts`: herda `benchmarkDate`/`threeKmTime` opcionais; remove `status` editável.
- `veltra-backend/src/goals/goals.service.ts`: validação de `benchmarkDate` na criação/Avaliação; `create` em `pending_benchmark`/`benchmarkBeforePlan = true` chamando `TrainingPlansService.startBenchmarkCycle`; falha persiste `benchmark_failed`; `assess` valida o dia quando aplicável sem gravar; `draftFromGoal`/`toProfileGoal` carregam os campos novos e preservam `threeKmTime` legado.
- `veltra-backend/src/goals/goal-assessment.ts`: remove `BENCHMARK_INCONSISTENT` de `ASSESSMENT_CODES` e do cálculo; `GoalAssessmentEvidence.declaredBenchmark` fica sempre `null`; preserva `verifiedBenchmark`, tempo-alvo, maior corrida, dias e contexto.
- `veltra-backend/src/training-plans/entities/training-plan.entity.ts`: `kind?: 'plan' | 'benchmark'` (default `'plan'`) e `supersededAt?: Date | null`.
- `veltra-backend/src/training-plans/active-plan.ts`: resolve a Meta corrente (mais recente não `superseded`) e mantém `findActiveGoal` retornando apenas Meta `active`; exporta o helper de Meta corrente para o service.
- `veltra-backend/src/training-plans/training-plans.service.ts`: `PLAN_CYCLE_LOCK_PREFIX`/`PLAN_CYCLE_LOCK_TTL_SECONDS`; `startBenchmarkCycle(goal, benchmarkDate)` com trava, criação do plano pendente de uma sessão e notas por esforço; builders privados da sessão/plano pendente; leitura de `findCurrent`/`findAll`/`findByWeek` filtrada por Meta corrente e `kind`/`supersededAt`; indicação de `kind: 'plan'` na geração legada; sem backfill no plano pendente.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: novos casos de plano pendente, trava, leituras filtradas e adaptação dos mocks/expectativas de Meta corrente e `kind`/`supersededAt`.
- `veltra-backend/src/training-plans/active-plan.spec.ts`: adapta a expectativa da consulta e cobre `null` na Meta corrente em espera.
- `veltra-backend/src/goals/goals.service.spec.ts`: adapta dublês (`startBenchmarkCycle`), fixture de Meta com `benchmarkDate`; cobre validação do dia, criação pendente, falha `benchmark_failed` e Avaliação sem Benchmark declarado.
- `veltra-backend/src/goals/goal-assessment.spec.ts`: substitui os casos de `BENCHMARK_INCONSISTENT` pelos de ausência de `declaredBenchmark`/inconsistência preservando as demais verificações.
- `veltra-frontend/src/lib/api/types.ts`: `GoalStatus`, campos novos de `Goal` (`benchmarkDate`, `benchmarkBeforePlan`, `status`), `GoalSavePayload` com `benchmarkDate` e sem `threeKmTime` obrigatório, `TrainingPlan` com `kind`/`supersededAt`.
- `veltra-frontend/src/lib/api/goals.ts`: payload com `benchmarkDate`; `createGoal`/`updateGoal` propagam `code`/`message` de erro de regra (resultado com sucesso/dados e erro em pt-BR) para a tela.
- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: remove estados/campos/resumo de tempo de 3 km; adiciona input de dia da Sessão de benchmark com validação local em pt-BR e envio em `assessGoal`/`createGoal`/`updateGoal`; exibe o estado de espera/Benchmark sem confundir Meta legada.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: lê `getGoals`, identifica a Meta corrente não `superseded`, mostra o aviso fixo de espera e mantém o plano pendente/sessão visíveis sem renderizar Calibração/Balanço sobre ele.
- `docs/lld.md` e `docs/hld.md` (implementação): retirar os marcadores `(F08, planejado)` apenas do escopo T01 (§4.1, §4.2, §8.1, §8.17, §9, §16, §17.3, §17.6, §20 e HLD §5.1/§5.2/§6.13/§7/§8/§11) e registrar o as-built, mantendo o restante planejado para T02–T04.

## Testes existentes que mudam

- `veltra-backend/src/goals/goals.service.spec.ts`: `baseGoalDto`/Metas existentes ganham `benchmarkDate`; os casos de `create` passam a esperar `pending_benchmark`/`startBenchmarkCycle` em vez de `regenerateFromGoal` e os que dependiam de `BENCHMARK_INCONSISTENT` são reescritos para o fluxo sem Benchmark declarado; `goalSetup` dubla `startBenchmarkCycle` (e, se necessário, o `getAge`/perfil usado na validação).
- `veltra-backend/src/goals/goal-assessment.spec.ts`: saem os casos que afirmavam `BENCHMARK_INCONSISTENT` (incluindo o do avançado que mantém o Benchmark e a escolha `BENCHMARK_INCONSISTENT` no helper de escolhas); entram casos de `declaredBenchmark: null` sem inconsistência e as verificações restantes continuam.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: mocks de `goalRepository.findOne` e `matchesWhere` passam a aceitar a consulta de Meta corrente (`Not('superseded')`/filtro em memória) e os filtros `supersededAt IS NULL`/`kind`; fixtures de plano ganham `kind: 'plan'`/`supersededAt: null`; expectativas de `findCurrent`/`findAll`/backfill sobre a consulta da Meta ativa são atualizadas; os testes existentes de geração legada (sessão `benchmark` na semana 1, Calibração, exclusão) continuam verdes.
- `veltra-backend/src/training-plans/active-plan.spec.ts`: a expectativa de `findOne` deixa de ser `{ where: { userId, status: 'active' } }` e passa a refletir a Meta corrente não `superseded` + checagem de `status = active`; novo caso de Meta corrente em `pending_benchmark` devolvendo `null`.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts` e `veltra-backend/src/coach-updates/coach-updates.service.spec.ts`: somente os dublês de `Goal` adaptam-se à nova consulta de `findActiveGoal`; nenhum comportamento de negócio dessas features muda.
- Nenhum teste de frontend existe (`LLD §18.3`); a prova de UI é revisão humana + roteiro manual da spec §8.3 itens 1 e 2 + `npx tsc --noEmit`.

## Mudança de dados

Nenhuma seed ou backfill. `goals.benchmarkDate`/`benchmarkBeforePlan` e `training_plans.kind`/`supersededAt` nascem pelo `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`), sem migration versionada (`LLD §20`); linhas existentes recebem `NULL`, `false`, `plan` e `NULL`, mantendo o `status`, o `threeKmTime` legado e os demais valores atuais.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/hld.md` (§5.1, §5.2, §6.3, §6.11, §6.13, §7, §8, §11) e o `docs/lld.md` (§4.1, §4.2, §8.1, §8.17, §9, §13.2, §16, §17.3, §17.6, §19.1 e §20) já descrevem o delta da F08 marcado como `(F08, planejado)` no commit da spec; a implementação da T01 remove/atualiza os marcadores e registra o as-built apenas no escopo desta tarefa, sem antecipar T02–T04.
