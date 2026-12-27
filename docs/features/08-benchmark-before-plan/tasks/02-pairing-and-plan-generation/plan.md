# Plano da F08-T02: Pareamento e geração automática do Plano

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um plano pendente (`kind = "benchmark"`, `createdAt` preenchido) e uma Atividade de corrida do atleta com início igual ou posterior a `training_plans.createdAt`, quando o atleta a pareia pela rota manual, então a sessão recebe o vínculo e fica concluída mesmo que a Atividade seja de outro dia ou de outra semana; dada uma Atividade com início anterior a `createdAt`, quando o atleta tenta pareá-la manualmente, então recebe `400 ACTIVITY_BEFORE_BENCHMARK` sem desvincular vínculos existentes da Atividade nem alterar a sessão; no pareamento automático/IA/backfill (`matchActivity`), a sessão do plano pendente ignora Atividade anterior à criação do plano e as demais regras de pontuação, janela e vínculo continuam valendo para os demais planos/sessões.

**Teste previsto:** unidade, `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`, "aceita vínculo manual de corrida posterior em outro dia/semana na sessão pendente", "recusa Atividade anterior à criação do plano pendente com ACTIVITY_BEFORE_BENCHMARK sem desvincular nem alterar a sessão" e "ignora Atividade anterior à criação do plano pendente no pareamento automático/IA/backfill".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado o plano pendente com a Sessão de benchmark pareada a uma Atividade que tem trecho de 3 km identificável (2,85–3,15 km em voltas contíguas ou na Atividade inteira sem voltas, pace de 150–600 s/km, menor tempo normalizado para 3.000 m), quando o vínculo acontece por qualquer método (manual, automático, IA, webhook, resync ou backfill), então o backend grava `goals.threeKmTime` e `goals.threeKmVerifiedAt`, limpa `benchmarkRetryAt` e a nota fixa de repetição, mantém o pareamento e a sessão concluída e dispara automaticamente a geração do Plano completo; sem trecho identificável, então o pareamento e o Benchmark anterior são preservados, `benchmarkRetryAt = agora` e a nota fixa de repetir são gravados, nenhum Plano é gerado e uma nova Atividade corrigida pode ser pareada à mesma sessão sem criar outra Meta; a sessão `benchmark` de plano legado (`kind = "plan"`) não dispara a geração automática.

**Teste previsto:** unidade existente, `veltra-backend/src/training-plans/recent-evidence.spec.ts`, "extrai o trecho de 3 km da Sessão de benchmark entre 2,85 e 3,15 km" (limites e descarte de pace); unidade, `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`, "dispara a geração do Plano ao extrair o trecho de 3 km no plano pendente", "sem trecho mantém o vínculo e o Benchmark anterior, grava benchmarkRetryAt e a nota sem gerar o Plano", "nova Atividade corrigida pareia a mesma sessão sem criar outra Meta" e "não dispara geração para sessão benchmark de plano legado".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado o Benchmark verificado na Meta e o plano pendente, quando a geração do Plano roda, então usa o Benchmark verificado, os Melhores tempos recentes e o histórico recente quando existem, ou o Benchmark verificado com o fallback conservador quando não há forma recente; não cria Sessão de benchmark na semana 1; calcula o início por `startDate` do ciclo quando futuro, senão a próxima segunda quando a semana atual tem sessão concluída (a Sessão de benchmark concluída conta), senão a semana atual; no sucesso, grava os planos novos, remove o plano pendente, marca os planos `kind = "plan"` do ciclo anterior da mesma Meta com `supersededAt`, marca as Metas `active` anteriores do atleta como `superseded` e deixa a Meta `active`; o ajuste de volume ignora um plano pendente `kind = "benchmark"`.

**Teste previsto:** unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "gera Plano após Benchmark verificado com Melhores tempos e histórico sem Sessão de benchmark na semana 1", "sem forma recente usa o Benchmark verificado com fallback conservador", "calcula o início por startDate futuro, próxima segunda com sessão concluída ou semana atual" e "remove o pendente, marca planos anteriores da Meta com supersededAt e Metas ativas anteriores como superseded"; unidade, `veltra-backend/src/training-plans/volume-adjustment.service.spec.ts`, "ignora plano pendente benchmark no ajuste de volume".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado que a geração falha depois da verificação, quando a falha acontece no meio da gravação dos planos ou da finalização, então os planos parciais do ciclo novo são removidos, o Benchmark verificado, o pareamento e o plano pendente com a sessão concluída são preservados e a Meta fica `plan_failed`; dado um atleta dono de uma Meta `plan_failed`, quando chama `POST /goals/:id/retry`, então a geração é refeita com o Benchmark verificado, o estado resultante é gravado e a Meta é devolvida; nova falha mantém `plan_failed` e devolve a Meta; Meta inexistente, malformada ou de outro atleta devolve `404 GOAL_NOT_FOUND`; estado sem retry — inclusive `pending_benchmark` e `benchmark_failed`, cujo retry fica na 03 — devolve `400 GOAL_NOT_RETRYABLE`; sem sessão válida, o controller responde pelo padrão autenticado (`401`).

**Teste previsto:** unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "falha da geração remove planos parciais e deixa plan_failed preservando Benchmark, pareamento e pendente"; unidade, `veltra-backend/src/goals/goals.service.spec.ts`, "retry em plan_failed refaz o Plano e devolve a Meta", "mantém plan_failed e devolve a Meta quando a nova geração falha", "devolve 404 GOAL_NOT_FOUND para Meta inexistente, malformada ou de outro atleta" e "recusa retry em estado sem retry com 400 GOAL_NOT_RETRYABLE"; unidade, `veltra-backend/src/goals/goals.controller.spec.ts`, "resolve o usuário e delega POST /goals/:id/retry".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado que uma chamada de início de ciclo, geração pós-benchmark ou retry adquire `plan-cycle:attempt:<goalId>` (`SET NX`, TTL 60 s), quando outra chamada concorrente chega com a trava ocupada, então ela não gera planos e devolve/segue o estado atual da Meta (no retry, `200` com a Meta no estado atual), enquanto o pareamento manual continua devolvendo a sessão concluída sem transformar o teste em erro; a trava é liberada em `finally` somente quando foi adquirida, inclusive em falha, e Redis fora é tolerado, seguindo sem trava e usando a checagem de estado para evitar duplicação sequencial.

**Teste previsto:** unidade, `veltra-backend/src/training-plans/training-plans.service.spec.ts`, "adquire e libera plan-cycle:attempt:<goalId> na geração e no retry, inclusive em falha", "com a trava ocupada a geração e o retry não geram e devolvem o estado atual da Meta" e "tolera Redis fora e evita duplicação sequencial pelo estado"; unidade, `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`, "com a trava ocupada o pareamento manual devolve a sessão concluída sem erro".

### CA6

**Marca:** revisão humana

**Cenário:** Quem revisa confere o diff do frontend e percorre o roteiro manual da spec §8.3, itens 5–7: na sessão pendente, a lista de candidatos de `/training-plan` usa o critério pós-geração (`startDate` da Atividade igual ou posterior a `createdAt` do plano, sem a janela da semana/dia), mostra a mensagem do servidor em pt-BR quando o vínculo é recusado com `ACTIVITY_BEFORE_BENCHMARK`; em `plan_failed`, a tela exibe o texto fixo de erro da geração do Plano com "Tentar novamente" chamando `retryGoal` e recarrega Meta/planos depois do retry ou do pareamento; e `npx tsc --noEmit` passa no `veltra-frontend`. Não há runner de teste de frontend; a prova é a revisão do diff, o roteiro manual e a tipagem.

### CA7

**Marca:** documento

**Cenário:** Quem revisa confere que os specs de `ActivityMatcherService`, `TrainingPlansService` e `GoalsService` (e o spec de `volume-adjustment`, quando citado no `CA3`) cobrem elegibilidade manual/automática/IA/backfill, extração com e sem trecho, disparo da geração, semana 1 sem benchmark, início pela regra do §9, sucesso/histórico `superseded`, falha/limpeza/`plan_failed`, retry e trava; e confere a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` em `veltra-backend` e `npx tsc --noEmit` em `veltra-frontend`.

## Contrato

Rotas: uma rota nova (`POST /api/v1/goals/:id/retry`) e uma rota alterada (`PUT /api/v1/training-plans/:planId/sessions/:sessionId/activity`). Eventos: nenhum é criado, alterado ou removido. Tabelas: nenhuma é criada, alterada ou removida; `goals` e `training_plans` já têm as colunas e os estados entregues na F08-T01.

Os donos do contrato já receberam o delta da F08 no commit da spec: `docs/hld.md` §8 lista `POST /goals/:id/retry` e `PUT /training-plans/:planId/sessions/:sessionId/activity`; `docs/lld.md` §8.9, §8.17, §9 e §19.1 descrevem o pareamento por `plan.createdAt`, o disparo da geração e o retry. Nesta tarefa a implementação remove os marcadores `(F08, planejado)`/`planejado` dos trechos entregues pelos `CA1`–`CA6` e registra o as-built.

### `POST /api/v1/goals/:id/retry` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário é resolvido por `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `id` obrigatório, string UUID da Meta; sem query. Meta malformada, inexistente ou de outro atleta é tratada como `404 GOAL_NOT_FOUND`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com a Meta (`Goal` em `snake_case`, com `milestones` e os campos atuais, inclusive `status`, `benchmarkDate`, `benchmarkBeforePlan`, `threeKmTime`, `threeKmVerifiedAt` e `benchmarkRetryAt`): em `plan_failed`, refaz a geração e devolve a Meta com o estado resultante (`active` no sucesso ou `plan_failed` em nova falha); com a trava `plan-cycle:attempt:<goalId>` ocupada, não gera e devolve a Meta no estado atual com `200`. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 GOAL_NOT_RETRYABLE` quando a Meta não está em estado com retry (na F08-T02 somente `plan_failed`; `benchmark_failed` fica para a F08-T03); `401` sem sessão válida; `404 GOAL_NOT_FOUND` para Meta inexistente, malformada ou de outro atleta; erro de banco/infraestrutura propagado pelo Nest. |

### `PUT /api/v1/training-plans/:planId/sessions/:sessionId/activity` · alterada

Demais itens (autenticação, parâmetros de caminho, cabeçalhos de entrada e de resposta) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Corpo da requisição | `{ activityId: UUID \| null }`; `null` desvincula, UUID de Atividade do atleta vincula. | Mesma forma e regra; quando a sessão pertence a plano pendente (`kind = "benchmark"`), UUID de Atividade com `start_date` anterior a `training_plans.createdAt` é recusado; Atividade de corrida com início igual ou posterior é aceita a qualquer dia/semana e `null` continua desvinculando. |
| Resposta de sucesso | Sessão atualizada com o vínculo e os campos realizados. | Mesma forma (`TrainingSession`), e a sessão continua concluída no retorno mesmo quando a geração do Plano falha ou a trava está ocupada; no sucesso da extração do trecho de 3 km em plano pendente, a geração do Plano completo é disparada automaticamente e pode remover o plano pendente após a resposta ser montada. |
| Erros | `400 REST_SESSION` para sessão de descanso; demais erros atuais. | Acrescenta `400 ACTIVITY_BEFORE_BENCHMARK` para Atividade anterior à criação do plano pendente, sem desvincular vínculos existentes da Atividade nem alterar a sessão; `400 REST_SESSION` e os demais erros atuais preservados. |

## Verificação do contrato

- `POST /goals/:id/retry` responde `200` com a Meta `active` após geração bem-sucedida em `plan_failed`: `CA4` (service) e revisão do `@HttpCode(200)`/controller no diff de `CA7`.
- `POST /goals/:id/retry` responde `200` com `plan_failed` em nova falha: `CA4`; e com a Meta no estado atual, sem gerar, quando a trava está ocupada: `CA5`.
- `400 GOAL_NOT_RETRYABLE` para estado sem retry, inclusive `pending_benchmark`/`benchmark_failed` na F08-T02: `CA4`.
- `404 GOAL_NOT_FOUND` para Meta inexistente, malformada ou de outro atleta: `CA4`.
- `401` em `POST /goals/:id/retry` sem sessão: convenção transversal do `AuthSessionService.resolveUserId` no controller, revisada no diff junto com `CA7`.
- `PUT .../activity` aceita Atividade posterior em outro dia/semana no plano pendente, mantém a sessão concluída e dispara a geração no sucesso da extração: `CA1`, `CA2` e `CA3`.
- `PUT .../activity` mantém a sessão concluída/pareada e não gera Plano quando não há trecho de 3 km, quando a geração falha ou quando a trava está ocupada: `CA2`, `CA4` e `CA5`.
- `400 ACTIVITY_BEFORE_BENCHMARK` sem desvincular nem alterar a sessão: `CA1`; `400 REST_SESSION` preservado: regressão dos specs existentes de `activity-matcher.service.spec.ts` em `CA7`.
- Nenhuma rota, evento ou tabela além das duas rotas e das colunas já existentes: conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2 em `CA7`.

## Decisões

- A elegibilidade manual só se aplica a sessão de plano pendente (`plan.kind === "benchmark"`) e compara `activity.start_date >= plan.createdAt` antes de `unlinkSessionsForActivity` e antes de qualquer gravação; a Atividade anterior recebe `400 BadRequestException({ code: "ACTIVITY_BEFORE_BENCHMARK", message: ... })` em pt-BR. Motivo: `CA1`, `LLD §8.9` e `§8.17`; planos legados (`kind = "plan"`, inclusive com sessão `benchmark` da F07) mantêm as regras atuais e não recebem bloqueio retroativo.
- O pareamento automático/IA/backfill (`ActivityMatcherService.matchActivity`) filtra apenas candidatos de plano pendente com `activity.start_date < plan.createdAt`; a janela de semanas, o limite de dias, o score, o desempate por IA e as demais regras permanecem os atuais. Motivo: `CA1` e `LLD §8.9`.
- A extração com trecho identificável continua em `applyBenchmarkResult` (reaproveitando `extractBenchmarkThreeKm`), que grava o Benchmark verificado e limpa `benchmarkRetryAt`/nota de repetição; quando o plano vinculado é pendente (`kind = "benchmark"`), chama `TrainingPlansService.generatePlanAfterBenchmark(goal.id, userId)` depois de salvar o Goal. A chamada é aguardada no fluxo do vínculo, mas falha/erro dela é convertida por `generatePlanAfterBenchmark` em `plan_failed` (e, se escapar, capturada como hoje em `linkSession`), sem propagar erro ao pareamento; a sessão legada `benchmark` em plano `kind = "plan"` não dispara geração. Motivo: `CA2`, `CA4` e `CA5`; só o enriquecimento de anotações em IA continua em background, como na geração existente.
- `ActivityMatcherService` passa a receber `TrainingPlansService` no construtor via `forwardRef`, e `TrainingPlansService` anota sua dependência já existente de `ActivityMatcherService` também com `forwardRef`, mantendo os dois providers no `TrainingPlansModule`, sem módulo novo, evento ou fila. Motivo: `TrainingPlansService` já injeta o matcher para vínculo/backfill; `forwardRef` resolve o ciclo sem mudar a arquitetura nem os callers de webhook/resync.
- A geração pós-benchmark ganha um caminho próprio no `TrainingPlansService` (`generatePlanAfterBenchmark`) que reaproveita o construtor de paces/volume/semanas da geração F07 com `includeWeekOneBenchmark: false`, em vez de chamar `regenerateFromGoal` diretamente, porque a geração atual apaga planos futuros antes de gerar e não preserva o pendente em falha. A regra de início usa `startDate` do ciclo quando cai na semana atual ou futura, senão a próxima segunda quando há sessão concluída na semana atual (considerando também a própria Sessão de benchmark pendente concluída), senão a semana atual; o perfil é construído com `recentOnly: true` para usar Benchmark verificado + Melhores tempos/histórico, ou Benchmark verificado + fallback conservador sem forma recente. Motivo: `CA3`, `CA4` e regra de `LLD §9`/`§8.2`; `regenerateFromGoal` e o comportamento legado permanecem.
- Na finalização do sucesso, somente depois de todos os planos novos gravados, o serviço marca os planos `kind = "plan"` da mesma Meta ainda não `superseded` com `supersededAt`, marca as Metas `active` anteriores do atleta como `superseded`, remove o plano pendente (e suas sessões) e grava a Meta `active`; em qualquer falha da geração remove apenas os planos criados nesta tentativa, preserva Benchmark, pareamento e plano pendente concluído e grava `plan_failed`. Motivo: `CA3` e `CA4`; evita apagar histórico ou deixar planos parciais para o retry.
- `GoalsService.retry` valida `id` como UUID e busca a Meta por `id + userId`; inexistente, malformada ou de outro atleta → `404 GOAL_NOT_FOUND`; na F08-T02 aceita somente `plan_failed`, e qualquer outro estado (inclusive `benchmark_failed`, cujo retry entra na F08-T03) → `400 GOAL_NOT_RETRYABLE`. A rota é `POST /goals/:id/retry` com `@HttpCode(200)`, delega a geração sob a mesma trava e devolve a Meta recarregada com `milestones` no estado persistido, mantendo `plan_failed` com `200` em nova falha e no caso de trava ocupada. Motivo: `CA4`/`CA5`, `§8.17` e escopo de T02/T03.
- Início de ciclo, geração pós-benchmark e retry reutilizam a trava `plan-cycle:attempt:<goalId>` com `setNx`, TTL de 60 s e liberação em `finally` somente quando adquirida; Redis fora é tratado como “sem trava” e a checagem de estado (Meta ainda em `pending_benchmark`/`plan_failed` e sem plano novo) evita duplicação sequencial. Com a trava ocupada, a geração/retry não grava planos e devolve o estado atual da Meta; o pareamento manual segue devolvendo a sessão. Motivo: `CA5` e `LLD §16`; o wrapper `RedisService` já tem `setNx`/`del`, sem operação nova.
- `VolumeAdjustmentService.adjustForOvershoot` retorna imediatamente quando o plano carregado tem `kind = "benchmark"`, antes das checagens de semana/excesso. Motivo: `CA3` e `LLD §8.10`; planos vigentes e legados mantêm o ajuste atual.
- No frontend, a lista de candidatos de sessão de plano pendente usa todas as Atividades de corrida do atleta com `startDate >= plan.createdAt` (excluindo as já vinculadas no plano), sem a janela de semana/dia; `TrainingPlan` ganha `createdAt`, `linkSessionActivity` devolve `{ ok, session?, code?, message? }` com a mensagem do servidor em pt-BR e o erro `ACTIVITY_BEFORE_BENCHMARK` é exibido no cartão/sessão; `goals.ts` ganha `retryGoal(goalId)` chamando `POST /goals/:id/retry`; `/training-plan` mostra o erro fixo de `plan_failed` com "Tentar novamente" chamando `retryGoal` e recarrega Meta/planos depois do retry ou do pareamento. Nenhuma página, item de sidebar, componente global ou runner novo. Motivo: `CA6`, `LLD §17.3` e `§17.6`; o roteiro manual da spec §8.3, itens 5–7, documenta a prova.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/goals/goals.controller.ts`: nova rota `@Post(':id/retry') @HttpCode(200) retry(id, req)` que resolve `userId` por `AuthSessionService.resolveUserId(req)` e delega a `GoalsService.retry(id, userId)`.
- `veltra-backend/src/goals/goals.service.ts`: `retry(id, userId): Promise<Goal>` com validação de UUID, `404 GOAL_NOT_FOUND`, `400 GOAL_NOT_RETRYABLE`, delegação a `TrainingPlansService.generatePlanAfterBenchmark` e devolução da Meta recarregada com `milestones`; helpers privados de erro `GOAL_NOT_FOUND`/`GOAL_NOT_RETRYABLE`.
- `veltra-backend/src/training-plans/training-plans.service.ts`: `generatePlanAfterBenchmark(goalId, userId, now?): Promise<Goal | null>` (checagem de estado, trava `plan-cycle:attempt:<goalId>`, geração com `includeWeekOneBenchmark: false`, início pela regra do §9, uso do perfil com Benchmark verificado, finalização transacional de histórico/remoção do pendente/Meta `active` e limpeza de parciais/`plan_failed` em falha); construtor de semanas/paces compartilhado com `regenerateFromGoal` parametrizado para omitir a sessão de benchmark da semana 1; helpers privados de início e de coleta do plano pendente; `regenerateFromGoal` mantém o contrato atual.
- `veltra-backend/src/training-plans/activity-matcher.service.ts`: construtor recebe `TrainingPlansService` via `@Inject(forwardRef(() => TrainingPlansService))`; `linkActivityToSession` aplica `ACTIVITY_BEFORE_BENCHMARK` antes de `unlinkSessionsForActivity`; `matchActivity` ignora candidatos de plano pendente com Atividade anterior a `plan.createdAt`; `applyBenchmarkResult` dispara `generatePlanAfterBenchmark` no sucesso quando `plan.kind === "benchmark"`.
- `veltra-backend/src/training-plans/volume-adjustment.service.ts`: `adjustForOvershoot` ignora plano `kind = "benchmark"`.
- `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`: `createService` ganha dublê de `TrainingPlansService` (`generatePlanAfterBenchmark`); novos casos de elegibilidade manual/automática, extração com/sem trecho, disparo da geração, nova Atividade corrigida, sessão legada e trava ocupada.
- `veltra-backend/src/goals/goals.service.spec.ts`: novos casos de `retry` (sucesso, nova falha, `404`, `400`, escopo) com dublê de `TrainingPlansService` ou Meta em memória.
- `veltra-backend/src/goals/goals.controller.spec.ts`: novo caso delegando `POST /goals/:id/retry` e resolvendo o usuário.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: novos casos de geração pós-Benchmark (sucesso/fallback/início/semana 1 sem benchmark/superseded/remoção do pendente), falha/limpeza/`plan_failed`, idempotência, trava e Redis fora.
- `veltra-backend/src/training-plans/volume-adjustment.service.spec.ts`: novo caso de plano pendente `kind = "benchmark"` ignorado.
- `veltra-frontend/src/lib/api/goals.ts`: `retryGoal(goalId): Promise<GoalSaveResult>` chamando `POST /goals/${goalId}/retry` e propagando `code`/`message`.
- `veltra-frontend/src/lib/api/training.ts`: `linkSessionActivity` retorna `SessionLinkResult` (`{ ok, session?, code?, message? }`) em vez de `TrainingSession | null`, preservando a mensagem de erro de regra do servidor.
- `veltra-frontend/src/lib/api/types.ts`: `TrainingPlan.createdAt?: string | null` (o campo já sai do backend pela entidade); sem novo tipo de sessão.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: filtra candidatos de sessão pendente por `activity.startDate >= plan.createdAt`, sem janela de semana/dia; exibe em pt-BR o erro `ACTIVITY_BEFORE_BENCHMARK`; mostra o erro fixo de `plan_failed` com botão "Tentar novamente" chamando `retryGoal`; recarrega Meta/planos após retry e pareamento.
- `docs/lld.md` (§8.1, §8.2, §8.9, §8.10, §8.15, §8.17, §9, §16, §17.3, §17.6, §19.1, §20) e `docs/hld.md` (§5.1, §5.2, §6.13, §7, §8, §11) na implementação: remover os marcadores `(F08, planejado)`/`planejado` dos trechos entregues por T02 e registrar o as-built, sem atualizar antecipadamente T03/T04.

## Testes existentes que mudam

- `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`: `createService` passa a passar um dublê de `TrainingPlansService` ao construtor (`generatePlanAfterBenchmark` resolvendo por padrão o Goal/estado atual); os casos existentes de Sessão de benchmark legada continuam usando plano sem `kind = "benchmark"` e não devem disparar geração, enquanto os novos casos do fluxo pendente configuram `kind`, `createdAt` e o dublê.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: os helpers que instanciam `TrainingPlansService` continuam com os mesmos argumentos; os testes existentes de `regenerateFromGoal` servem de regressão (F07/legado) e os novos casos de `generatePlanAfterBenchmark` ficam separados.
- `veltra-backend/src/goals/goals.service.spec.ts`: os casos existentes de `create`/`update`/`delete` permanecem; os novos casos de `retry` usam o dublê de `TrainingPlansService`/Meta em memória e não alteram o comportamento de criação/edição da F08-T01/T03.
- `veltra-backend/src/goals/goals.controller.spec.ts`: ganha um caso novo para `POST /goals/:id/retry`; o caso existente de `POST /goals/assessment` permanece.
- `veltra-backend/src/training-plans/volume-adjustment.service.spec.ts`: os casos existentes de plano vigente/legado (`kind` padrão `plan`) permanecem; entra o caso de plano pendente `kind = "benchmark"` ignorado.
- Nenhum teste de frontend existe (`LLD §18.3`); a prova de UI é revisão humana, roteiro manual da spec §8.3 itens 5–7 e `npx tsc --noEmit`.

## Mudança de dados

Nenhuma seed ou backfill. Nenhuma coluna, tabela ou migration versionada nova; `goals` e `training_plans` já têm as colunas entregues em F08-T01. Planos pendentes existentes e planos legados permanecem como estão até o fluxo de pareamento/geração/retry agir conforme a regra da tarefa.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/hld.md` (§5.1, §5.2, §6.13, §7, §8, §11) e o `docs/lld.md` (§4.1, §4.2, §8.1, §8.2, §8.9, §8.10, §8.15, §8.17, §9, §13.2, §16, §17.3, §17.6, §19.1 e §20) já descrevem o delta da F08 marcado como planejado no commit da spec; a implementação da T02 remove/atualiza esses marcadores e registra o as-built apenas no escopo desta tarefa, sem antecipar T03–T04.
