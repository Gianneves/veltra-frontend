# Spec — Benchmark before plan

> **Status:** pronto
> **Funcionalidade:** `F08`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Inverter a ordem de geração do **Plano** para planos novos: a criação da Meta, a edição que
regenera e a regeneração explícita iniciam um ciclo que aguarda a **Sessão de benchmark** no dia
escolhido, preservam o **Plano** anterior como histórico e só geram o **Plano** completo quando a
**Atividade** pareada tem o trecho de 3 km identificável. A **Sessão de benchmark** vive num plano
pendente de uma única sessão, visível antes do **Plano**, e o resultado verificado vira o **Benchmark
de 3 km** da Meta e dispara a geração automática do **Plano** com a metodologia da
[`F07`](../07-critical-plan-coaching/prd.md). Atleta abaixo de 12 anos recebe o **Plano** conservador
direto; entre 12 e 13 anos, a sessão usa a composição reduzida da **F07**. A **Calibração do plano**
de planos novos passa a exigir pelo menos duas sessões não-descanso concluídas na primeira semana.

O comportamento de produto está no [PRD](./prd.md) §3 e §5. O que já está no HLD/LLD não é
reaberto: a metodologia, extração, idade, pareamento base e Calibração vêm de `LLD §8.2`–`§8.7`,
`§8.9`, `§8.11`, `§8.15`, `§8.16` e `§13`; o delta desta funcionalidade está registrado em
`LLD §8.17 — Ciclo de benchmark antes do Plano`, `HLD §6.13` e nas colunas/estados de `§4.1`
delas.

---

## 2. Decisões de implementação

### 2.1 O ciclo pendente mora em estados de `goals` e em um plano pendente de `training_plans`

Para representar a espera pelo teste, o Plano pendente e o histórico sem criar entidade nova:

1. `goals` ganha `benchmarkDate` (dia escolhido, `YYYY-MM-DD` local) e os estados
   `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded`, além dos estados atuais.
   A **Meta corrente** é a mais recente que não esteja `superseded`. Enquanto ela não está `active`,
   o atleta não tem **Plano vigente** (`HLD §9 — Invariantes arquiteturais`, `LLD §9 — Goals`).
2. `training_plans` ganha `kind` (`plan` | `benchmark`, padrão `plan`) e `supersededAt` nullable.
   O plano pendente é uma linha `kind = "benchmark"` com uma única sessão `type = "benchmark"`, no
   `weekStart` da segunda-feira local do dia escolhido. A sessão usa o `planId` e os endpoints
   existentes de edição e pareamento.
3. Iniciar um **Plano** novo da mesma **Meta** com **Plano** vigente marca os planos do ciclo
   anterior com `supersededAt`, preservando-os como histórico; eles deixam de aparecer em qualquer
   leitura de **Plano** vigente. Quando o ciclo é de uma **Meta** nova, os planos da **Meta**
   anterior não são marcados: ficam ocultos apenas porque a **Meta** corrente é a pendente, e a
   **Meta** anterior continua `active` até o **Plano** novo ser gerado; se a **Meta** nova for
   excluída antes do teste, a anterior volta a ser corrente e vigente com o **Plano** preservado.
   Quando o **Plano** novo é gerado, as **Metas** `active` anteriores viram `superseded` e não
   voltam sozinhas; a regeneração explícita da mesma **Meta** nunca restaura o **Plano** anterior.
4. O `DELETE /goals/:id` existente continua removendo Meta e planos dela na mesma transação; a
   exclusão da Meta nova em espera remove só a Meta nova e o plano pendente, sem tocar os planos
   preservados de outras Metas.

Origem: PRD §3 fluxos 1, 4, 10 e 11, §5 critérios 3, 4, 9, 15 e 20; `LLD §4.1 — Entidades e
colunas`; `LLD §4.2 — Observações de modelagem`; `LLD §8.17 — Ciclo de benchmark antes do Plano`;
`LLD §9 — Goals`; `HLD §9`, itens 1, 3, 4, 7 e 10.

### 2.2 O formulário da Meta troca o Benchmark declarado pelo dia da Sessão de benchmark

1. `POST /goals`, `PUT /goals/:id`, `POST /goals/assessment` e `POST /training-plans/regenerate`
   recebem `benchmarkDate`. A data precisa ser hoje ou futura e anterior à `targetDate`, no fuso
   local do servidor; ausência, formato inválido, data passada ou data igual/posterior à meta
   devolve `400 INVALID_BENCHMARK_DATE` e nada é gerado. Abaixo de 12 anos o campo é opcional e
   ignorado (decisão confirmada).
2. O formulário de **Plano** novo não pede mais `threeKmTime` declarado. `threeKmTime` deixa de ser
   obrigatório na criação; Metas legadas preservam o valor existente como histórico no banco. A
   edição da **Meta** não oferece mais o campo de tempo de 3 km.
3. A **Avaliação do coach** mantém as verificações determinísticas de tempo-alvo
   (`RACE_TARGET_AGGRESSIVE`/`RACE_TARGET_IMPROBABLE`), maior corrida declarada
   (`LONGEST_RUN_DECLARED`) e dias de treino (`TRAINING_DAYS`); não emite mais
   `BENCHMARK_INCONSISTENT` e devolve `declaredBenchmark: null` no fluxo novo. O resumo de IA
   continua opcional com o mesmo fallback fixo e sem bloquear a Meta ou a sessão.
4. Editar uma **Meta** que já está em espera mantém a mesma sessão pendente (e o mesmo `planId`),
   sem duplicar; se `benchmarkDate` mudar, a sessão é remarcada para o novo dia, inclusive quando o
   dia anterior já passou. Editar uma **Meta** `active` ou chamar `POST /training-plans/regenerate`
   inicia um ciclo novo e exige nova sessão de benchmark; o **Plano** anterior fica `superseded`.
5. Alterar só o dia da sessão pendente pela edição da sessão (`PUT .../sessions/:sessionId`) também
   remarca `benchmarkDate` no mesmo critério de validação; alterar outros campos da sessão pendente,
   como distância ou notas, não revalida o dia já escolhido.

Origem: PRD §3 fluxos 1–4, §5 critérios 1, 2, 5, 8 e 20; `LLD §9 — Goals`; `LLD §8.1 — Endpoints`;
`LLD §8.17 — Ciclo de benchmark antes do Plano`; `LLD §19.1 — Novo endpoint autenticado`.

### 2.3 A Sessão de benchmark pendente é uma sessão única, sem pace prescrito

1. O plano pendente (`kind = "benchmark"`) tem uma sessão `type = "benchmark"`, `plannedPace = 0`,
   `day`/`dayOrder` do dia escolhido e `plannedDistance` da composição da `F07`
   (`benchmarkCompositionForAge` em `LLD §8.15 — Sessão de benchmark`): 6,5 km (2 km de aquecimento +
   3 km fortes + 1,5 km de desaquecimento) ou 4,5 km para 12–13 anos (1 km + 3 km + 0,5 km). As
   notas descrevem os blocos e a orientação por esforço em pt-BR do PRD, sem pace prescrito e sem
   faixa de bpm; a sessão não vira `rest`, pode ser editada e pareada como as demais e o volume não
   passa pelo ajuste de volume.
2. Abaixo de 12 anos nenhuma sessão nem plano pendente é criado: a **Meta** entra `active` (ou
   `plan_failed` se a geração falhar) com o **Plano** conservador gerado direto pelo fallback
   conservador do nível e a política de idade, sem usar os Melhores tempos recentes e sem
   **Benchmark de 3 km** verificado (`LLD §13.2 — Ajustes de plano`).
3. Enquanto a **Meta** corrente está em `pending_benchmark`, `benchmark_failed` ou `plan_failed`, as
   leituras `GET /training-plans`, `GET /training-plans/current` e
   `GET /training-plans/by-week` devolvem apenas o plano pendente (`kind = "benchmark"`,
   `supersededAt` nulo); planos `superseded` não aparecem. `findActiveGoal` devolve `null`, então
   Calibração, Balanço semanal, novidade do coach e revisão do plano não tratam a espera como
   **Plano** vigente (`LLD §8.1 — Endpoints`, `LLD §8.16 — Calibração do plano`).
4. A sessão pendente aparece na semana do dia escolhido da página `/training-plan` e, quando é a
   semana atual, no "Próximo treino" do `/dashboard`; a página do **Plano** mostra o aviso fixo
   "Seu Plano será gerado depois que você concluir e parear a Sessão de benchmark." em pt-BR.

Origem: PRD §3 fluxos 2, 3, 5 e 6, §5 critérios 3, 6, 7 e 18; `LLD §8.15 — Sessão de benchmark`;
`LLD §8.17 — Ciclo de benchmark antes do Plano`; `LLD §8.10 — Ajuste de volume por excesso`;
`LLD §13.2 — Ajustes de plano`; `HLD §9`, itens 3, 4 e 8.

### 2.4 O pareamento só aceita Atividade posterior à geração e a verificação dispara o Plano

1. O pareamento manual (`PUT /training-plans/:planId/sessions/:sessionId/activity`) da Sessão de
   benchmark pendente aceita qualquer **Atividade** de corrida (`Run`, `TrailRun`, `VirtualRun`) do
   atleta cujo `start_date` seja igual ou posterior ao instante de criação da sessão pendente
   (`training_plans.createdAt`), sem restringir ao dia ou à semana escolhidos. Atividade anterior é
   recusada com `400 ACTIVITY_BEFORE_BENCHMARK`, sem desvincular vínculos existentes da atividade nem
   alterar a sessão. A lista de candidatos da tela do **Plano** para a sessão pendente usa o mesmo
   critério, e não a janela da semana da sessão.
2. O pareamento automático/IA/backfill continua usando o `ActivityMatcherService` (`LLD §8.9`) e
   ignora atividades anteriores à criação da sessão pendente. Nos demais pontos, o matcher mantém as
   regras atuais.
3. A extração do trecho de 3 km é a mesma de `LLD §8.15`: 2,85–3,15 km em voltas contíguas ou
   atividade inteira sem voltas, pace 150–600 s/km, menor tempo normalizado para 3.000 m. Com
   trecho identificável, grava `goals.threeKmTime`/`threeKmVerifiedAt`, limpa `benchmarkRetryAt` e
   dispara automaticamente a geração do **Plano** completo; sem trecho, mantém o pareamento e o
   Benchmark anterior, grava `benchmarkRetryAt` e a nota fixa de repetir, não gera o **Plano** e
   permite parear uma nova **Atividade** corrigida à mesma sessão, sem criar outra Meta.
4. O disparo da geração pelo pareamento acontece para qualquer método que vincule a sessão
   (manual, automático, IA, webhook, resync, backfill); implantação deve ser idempotente quando a
   Meta já saiu de `pending_benchmark`/`plan_failed` por outra chamada.

Origem: PRD §3 fluxos 5–8, §5 critérios 10–12; `LLD §8.9 — Pareamento de atividades`;
`LLD §8.15 — Sessão de benchmark`; `LLD §8.17 — Ciclo de benchmark antes do Plano`; `HLD §9`, itens
1, 3 e 8.

### 2.5 O Plano completo nasce depois do Benchmark verificado, com a metodologia da F07

1. Com a verificação bem-sucedida, o backend aciona a geração automática do **Plano** pela
   metodologia registrada em `LLD §8.2`–`§8.7`, usando o **Benchmark de 3 km** verificado, os
   **Melhores tempos recentes** e o histórico recente quando existirem; sem forma recente, usa o
   Benchmark verificado e a base conservadora da **F07**. O **Plano** novo não cria **Sessão de
   benchmark** na semana 1 — o teste já foi feito antes.
2. A data de início segue a regra confirmada da `LLD §9 — Goals`: `startDate` do ciclo se futuro;
   senão a próxima segunda quando a semana atual tiver sessão concluída (a **Sessão de benchmark**
   concluída conta); senão a semana atual. A semana 1 do **Plano** novo não inclui a sessão de
   benchmark, então o teste feito antes do **Plano** não conta como evidência da primeira semana.
3. Em sucesso: os planos do ciclo novo são gravados, o plano pendente é removido, a **Meta** vira
   `active`, os planos `plan` do ciclo anterior da mesma **Meta** ficam com `supersededAt` e as
   **Metas** `active` anteriores do atleta viram `superseded`. Em falha: planos
   parciais do ciclo novo são removidos, o **Benchmark** verificado e o pareamento ficam
   preservados, o plano pendente continua com a sessão concluída e a **Meta** vira `plan_failed`.
   A geração é determinística, sem nova tarefa de IA; o enriquecimento de anotações em background
   continua opcional como em `LLD §8.2`.
4. A falha ao gerar a **Sessão de benchmark** persiste a **Meta** em `benchmark_failed`, sem perder
   os dados. `POST /goals/:id/retry` resolve a **Meta** corrente, autenticado e escopado por
   `id + userId`: em `benchmark_failed` refaz o plano pendente; em `plan_failed` refaz o **Plano**
   completo com o **Benchmark** verificado. Sucesso grava o estado resultante e devolve a Meta; nova
   falha mantém o estado de falha e devolve a Meta com o mesmo estado. Meta inexistente ou de outro
   atleta → `404 GOAL_NOT_FOUND`; estado sem retry → `400 GOAL_NOT_RETRYABLE`.
5. Os textos de erro em pt-BR seguem ou ajustam os textos de referência do PRD §5: falha ao gerar o
   **Plano** ("Não consegui gerar seu Plano agora. Sua Meta e seu teste estão salvos; tente
   novamente.") e falha ao gerar a **Sessão de benchmark** ("Não consegui gerar sua Sessão de
   benchmark agora. Sua Meta está salva; tente novamente."). A tela oferece "Tentar novamente".
6. Início do ciclo, geração do **Plano** após a verificação e `retry` rodam sob a trava Redis
   `plan-cycle:attempt:<goalId>` (`SET NX`, 60 s, liberada ao fim, tolerante a Redis fora, no padrão
   das travas existentes de `LLD §16`). Com a trava ocupada, a chamada concorrente não gera e
   segue/devolve o estado atual da Meta (no `retry`, `200` com a Meta no estado atual); o pareamento
   manual continua concluído e devolve a sessão, sem transformar o teste pareado em erro. Sem Redis,
   a geração segue sem a trava e a checagem de estado evita duplicação sequencial, mas não a
   concorrente.

Origem: PRD §3 fluxos 2, 8–11, §5 critérios 6, 13–18 e 21; `LLD §8.17 — Ciclo de benchmark antes do
Plano`; `LLD §8.2 — Geração do plano`; `LLD §8.3`–`§8.7`; `LLD §9 — Goals`; `LLD §16 — Redis e
processamento assíncrono`; `LLD §19.1 — Novo endpoint autenticado`; `HLD §9`, itens 1, 2, 7 e 8;
ADR-0002; ADR-0005.

### 2.6 A Calibração do plano novo exige duas sessões concluídas na primeira semana

Para um **Plano** gerado pelo fluxo da §2.5 (Meta com `benchmarkBeforePlan` verdadeiro, inclusive
abaixo de 12 anos), a evidência suficiente da **Calibração do plano** passa a ser **pelo menos duas
sessões não-descanso concluídas na semana 1**, independentemente de nível; a **Sessão de benchmark**
feita antes do **Plano** não está na semana 1 e não conta. A visão mantém o formato de
`missingEvidence` com `benchmarkCompleted = true` e o texto fixo ajustado para exigir as duas
sessões do plano; o restante do ciclo (estados `partial`/`final`, hash, finalização no domingo,
aplicação e rejeição) continua o de `LLD §8.16`. Planos legados (Meta com
`benchmarkBeforePlan` falso) mantêm a regra da **F07**.

Origem: PRD §3 fluxo 9, §5 critérios 19 e 21; `LLD §8.16 — Calibração do plano`;
`LLD §8.17 — Ciclo de benchmark antes do Plano`; `HLD §9`, item 7.

### 2.7 A interface reutiliza as páginas e os módulos existentes

Não há página, item de sidebar, Server Action, WebSocket, SSE ou runner de testes de frontend novo.
A página `/goal` troca o campo de tempo de 3 km declarado por um seletor de data
(`benchmarkDate`, mínimo hoje e máximo antes da data alvo; não exigido abaixo de 12 anos), valida em
pt-BR e envia o dia em `assessGoal`, `createGoal` e `updateGoal`. A página `/training-plan` consulta
a Meta corrente para mostrar espera, erro e retry, inclui o dia no diálogo de "Regerar plano", usa
os candidatos de pareamento pós-geração e recarrega Meta/planos após retry ou pareamento. O
`/dashboard` continua lendo `GET /training-plans/current`; o plano pendente alimenta o "Próximo
treino" quando a sessão é da semana atual. `lib/api/goals.ts`, `lib/api/training.ts` e
`lib/api/types.ts` recebem `retryGoal`, `benchmarkDate` e os tipos dos estados; erros de regra
(`INVALID_BENCHMARK_DATE`, `ACTIVITY_BEFORE_BENCHMARK`, `GOAL_NOT_RETRYABLE`) exibem a mensagem do
servidor em pt-BR.

Origem: PRD §3 fluxos 1–12, §5 critério 23; `LLD §17.3 — Client HTTP`; `LLD §17.5 — Design system`;
`LLD §17.6 — Páginas e dados`; `HLD §5.1`; `HLD §10 — Requisitos não funcionais`.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `goals/entities/goal.entity.ts` | existe | Coluna `benchmarkDate`; estados `pending_benchmark`, `benchmark_failed`, `plan_failed`, `superseded` no `status` | `§4.1`, `§4.2`, `§8.17` |
| `goals/dto/create-goal.dto.ts`, `update-goal.dto.ts`, `assess-goal.dto.ts` | existe | `benchmarkDate` validado; `threeKmTime` opcional na criação/edição nova; status não é editável livremente pelo atleta | `§9`, `§19.1` |
| `goals/goals.service.ts` | existe | `create`/`update` com validação do dia, estados e início do ciclo; `delete` restaura Meta anterior em espera; `retry` novo; `assess` sem `BENCHMARK_INCONSISTENT` | `§9`, `§8.17` |
| `goals/goals.controller.ts` | existe | Rota autenticada `POST /goals/:id/retry` | `§9`, `§19.1` |
| `goals/goal-assessment.ts` | existe | Remove verificação de Benchmark declarado e `declaredBenchmark` no fluxo novo; demais códigos preservados | `§9` |
| `goals/goals.module.ts` | existe | Mantém a dependência de `TrainingPlansModule` para o ciclo; nenhum módulo novo | `§3.2`, `§9` |
| `training-plans/entities/training-plan.entity.ts` | existe | Colunas `kind` (`plan`/`benchmark`) e `supersededAt` | `§4.1`, `§8.17` |
| `training-plans/active-plan.ts` | existe | Meta corrente exclui `superseded`; `findActiveGoal` só retorna Meta `active` vigente e não a espera | `§8.1`, `§8.17` |
| `training-plans/training-plans.service.ts` | existe | Cria/remarca plano pendente de uma sessão; filtra leituras por `kind`/`supersededAt`; gera Plano após Benchmark verificado com regra de início sob `plan-cycle:attempt:<goalId>`; marca histórico; retry; limpa planos parciais em falha | `§8.1`, `§8.2`, `§8.17`, `§9`, `§16` |
| `redis/redis.service.ts` | existe | Conserva `setNx`/`del` usados pela trava do ciclo; nenhuma operação nova no wrapper | `§16` |
| `training-plans/plan-methodology.ts` | existe | Reaproveita `benchmarkCompositionForAge` para a sessão pendente; notas por esforço sem pace e sem bpm | `§8.15`, `§8.17` |
| `training-plans/activity-matcher.service.ts` | existe | Elegibilidade por `plan.createdAt` no manual e no automático; `ACTIVITY_BEFORE_BENCHMARK`; disparo da geração no sucesso da extração | `§8.9`, `§8.15`, `§8.17` |
| `training-plans/volume-adjustment.service.ts` | existe | Ignora plano pendente `kind = "benchmark"` | `§8.10`, `§8.17` |
| `training-plans/training-plans.controller.ts` | existe | `POST /training-plans/regenerate` recebe corpo `{ benchmarkDate }` | `§8.1`, `§19.1` |
| `training-plans/plan-calibration.ts` | existe | Evidência do plano novo exige 2 sessões não-descanso concluídas na semana 1; texto fixo ajustado; legado preservado | `§8.16`, `§8.17` |
| `training-plans/training-plans.service.ts` (Calibração) | existe | Usa a regra nova quando a Meta do plano vigente tem `benchmarkBeforePlan`; ignora plano pendente | `§8.16`, `§8.17` |
| `weekly-reviews`, `coach-updates`, `coach`, `insights` | existe | Consomem a Meta/Plano vigente via `findActiveGoal`; não devem tratar a Meta em espera como Plano vigente | `§8.1`, `§8.17`, `§11.13` |
| `training-plans/training-plans.service.spec.ts`, `activity-matcher.service.spec.ts`; `goals/goals.service.spec.ts`; `goals/goal-assessment.spec.ts`; `training-plans/plan-calibration.spec.ts` | existem | Cobertura dos critérios novos e regressão de legado | `§18.2`, `§18.3` |

Os módulos `weekly-reviews`, `coach`, `insights`, `activities` e `strava-webhook` não trocam de dono
nem criam evento; o pareamento continua acontecendo pelos fluxos existentes.

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/app/(authenticated)/goal/page.tsx` | existe | Remove o campo de tempo de 3 km declarado; adiciona dia da Sessão de benchmark com validação em pt-BR; envia `benchmarkDate`; mostra Benchmark verificado/pendente e estado de espera sem confundir legado | `§17.6` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Consulta a Meta corrente; aviso de espera, erro e "Tentar novamente" (`retryGoal`); diálogo de regenerar pede `benchmarkDate`; candidatos de pareamento da sessão pendente aceitam Atividade de corrida a qualquer dia após a criação; exibe erro de regra do vínculo; recarrega Meta/planos | `§17.6` |
| `src/app/(authenticated)/dashboard/page.tsx` | existe | Continua lendo `/current`; quando a Meta aguarda o teste, o próximo treino pode ser a Sessão de benchmark sem exibir dados de outro atleta | `§17.6` |
| `src/lib/api/goals.ts` | existe | `retryGoal`; `GoalSavePayload` com `benchmarkDate`; `assessGoal/createGoal/updateGoal` propagam erros de regra | `§17.3` |
| `src/lib/api/training.ts` | existe | `regeneratePlan(benchmarkDate)`; `linkSessionActivity` devolve `{ ok, code?, message? }` para o erro `ACTIVITY_BEFORE_BENCHMARK` | `§17.3` |
| `src/lib/api/types.ts` | existe | Tipos de `Goal`/`GoalSavePayload` com `benchmarkDate`, status do ciclo e Benchmark legado; tipos de plano pendente quando expostos | `§17.3` |
| `src/lib/training-display.ts` | existe | Reutilizado para `benchmark`; nenhum tipo novo de sessão | `§17.5` |

Nenhuma página nova, item de sidebar, botão global ou runner de frontend novo.

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`; não há
entidade nova (`LLD §19.2` não é acionada). Todas as mudanças seguem sem migration versionada
(`HLD §11` e `LLD §20`; a lacuna continua).

### 4.1 `goals`

| Coluna | Tipo | Observação |
|---|---|---|
| `benchmarkDate` | varchar nullable | Dia escolhido para a Sessão de benchmark (`YYYY-MM-DD` no fuso local do servidor); nulo em Metas legadas ou abaixo de 12 anos sem dia informado. |
| `benchmarkBeforePlan` | boolean default `false` | `true` em Meta criada/editada/regenerada pelo fluxo de benchmark antes do Plano (inclusive abaixo de 12 anos); `false` em Metas legadas. Marca a regra nova da Calibração e o fluxo de geração. |
| `status` | varchar | Passa a aceitar `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded`, além dos valores atuais; validado no serviço, sem `CHECK`. |

`threeKmTime`, `threeKmVerifiedAt` e `benchmarkRetryAt` continuam como em `LLD §4.1`; o Benchmark
verificado sobrescreve o valor legado quando o teste é identificado.

### 4.2 `training_plans`

| Coluna | Tipo | Observação |
|---|---|---|
| `kind` | varchar default `plan` | `plan` ou `benchmark`; o plano pendente de uma Sessão de benchmark usa `benchmark`. Planos existentes recebem `plan` no default. |
| `supersededAt` | timestamptz nullable | Instante em que o plano deixou de ser vigente e foi preservado como histórico; nulo em plano atual/pendente. Leitura de Plano vigente filtra nulo. |

Não há FK nova. O índice/consulta de leitura de Plano vigente passa a considerar `userId`, `goalId`,
`kind` e `supersededAt` (e `weekStart` nas leituras por semana); o plano pendente usa a mesma
tabela e é removido no sucesso do Plano completo ou na exclusão da Meta.

### 4.3 Dados derivados e regras de escrita

- `training_sessions` continua sem coluna nova; a sessão pendente usa `type = "benchmark"`,
  `plannedPace = 0` e `plannedDistance` de 6,5 km ou 4,5 km. Não há `CHECK` novo.
- Planos parciais de uma geração que falhou são removidos antes de a Meta ir para `plan_failed`;
  o plano pendente e o Benchmark verificado permanecem.
- Excluir a Meta nova em espera remove só os planos dela; planos `superseded` de outra Meta não
  são alterados.

---

## 5. Interfaces

Todas as rotas são autenticadas, resolvem o usuário por `AuthSessionService.resolveUserId(req)` e
escopam por usuário (`LLD §19.1 — Novo endpoint autenticado`; `HLD §8 — Superfície da API`).

### 5.1 Goals

| Rota | Corpo/query | Resposta | Regras |
|---|---|---|---|
| `POST /goals/assessment` | Dados da Meta + `goalId?` + `benchmarkDate?` | `{ coachAvailable, summary, evidence, inconsistencies }` (sem `BENCHMARK_INCONSISTENT` no fluxo novo) | Não grava; valida o dia quando aplicável; demais verificações sem IA obrigatória |
| `POST /goals` | `CreateGoalDto` + `benchmarkDate?` + `assessmentChoices?` | Goal salvo com `status` e `benchmarkDate` | Valida o dia (exceto abaixo de 12 anos); cria ciclo em espera ou Plano conservador direto; falha de geração persiste `benchmark_failed`/`plan_failed` e devolve a Meta |
| `PUT /goals/:id` | `UpdateGoalDto` + `benchmarkDate?` + `assessmentChoices?` | Goal salvo | Mantém sessão pendente e remarca se o dia mudar; em Meta `active` inicia novo ciclo e preserva plano anterior como histórico |
| `DELETE /goals/:id` | — | `{ deleted, id }` | Remove Meta e planos dela em transação; Meta nova em espera devolve a anterior `active` |
| `POST /goals/:id/retry` (nova) | — | Goal no estado resultante | `benchmark_failed` refaz plano pendente; `plan_failed` refaz Plano completo; `404 GOAL_NOT_FOUND`; `400 GOAL_NOT_RETRYABLE` |

Códigos novos de erro seguem `BadRequestException({ code, message })` (`LLD §2 — Convenções
transversais`):

| Código | Situação |
|---|---|
| `INVALID_BENCHMARK_DATE` | Dia ausente (idade ≥ 12), formato inválido, passado ou não anterior à data alvo |
| `GOAL_NOT_FOUND` | Meta do retry inexistente, malformada ou de outro atleta (`404`) |
| `GOAL_NOT_RETRYABLE` | Retry com a Meta corrente fora de `benchmark_failed`/`plan_failed` |
| `ACTIVITY_BEFORE_BENCHMARK` | Vínculo manual de Atividade anterior ao instante de geração da Sessão de benchmark (`400`) |

### 5.2 Training plans

| Rota | Corpo/query | Resposta | Regras |
|---|---|---|---|
| `GET /training-plans/current` | — | Plano da semana atual ou plano pendente da semana atual; `null` quando não há plano vigente nem pendente na semana | Não expõe plano `superseded`; não dispara anúncio de Calibração sobre a espera |
| `GET /training-plans` | — | Planos vigentes ou o plano pendente de uma única sessão | Filtra `supersededAt`; expõe o plano pendente enquanto a Meta aguarda/falha |
| `GET /training-plans/by-week?weekStart=` | `weekStart` | Plano da semana (vigente ou pendente) | Mesmo filtro de leitura |
| `POST /training-plans/regenerate` | `{ benchmarkDate }` | `{ regenerated, weeks?, reason? }` (o cliente relê a Meta para o estado do ciclo) | Exige `benchmarkDate` válido; inicia ciclo novo, preserva Plano anterior como histórico e não gera o completo ainda |
| `PUT /training-plans/:planId/sessions/:sessionId/activity` | `{ activityId }` | Sessão vinculada | Na sessão pendente aceita corrida com início ≥ criação da sessão e recusa anterior com `ACTIVITY_BEFORE_BENCHMARK`; no sucesso da extração dispara a geração do Plano |
| `PUT /training-plans/:planId/sessions/:sessionId` | Campos parciais | Sessão atualizada | Edita a sessão pendente como as demais; mudar o dia remarca `benchmarkDate` com validação |

`POST /goals/:id/retry` é a única rota nova; `POST /training-plans/regenerate` já existe e ganha
corpo obrigatório. Não há mudança no contrato de `PATCH /users`, `GET /health/policy` nem nas rotas
de atividades.

### 5.3 Eventos, streaming e integrações

Não há evento WebSocket, Server Action, SSE ou tarefa de IA nova. O webhook e o resync do Strava
continuam usando o pareamento existente; a novidade é que o pareamento de uma sessão `benchmark`
pendente dispara a geração do Plano no mesmo fluxo pós-vínculo. O frontend continua com o client
`src/lib/api/client.ts` convertendo `snake_case` → `camelCase`.

---

## 6. Estados e regras

### 6.1 Ciclo da Meta e do Plano

```mermaid
stateDiagram-v2
  [*] --> PendingBenchmark: criar/editar/regenerar (>= 12 anos)
  [*] --> Active: abaixo de 12 anos (Plano conservador direto)
  [*] --> PlanFailed: abaixo de 12 anos com falha de geração
  PendingBenchmark --> PendingBenchmark: editar Meta ou remarcar dia (mesma sessão)
  PendingBenchmark --> BenchmarkFailed: falha ao gerar Sessão de benchmark
  BenchmarkFailed --> PendingBenchmark: retry ok
  BenchmarkFailed --> BenchmarkFailed: retry falha
  PendingBenchmark --> PlanFailed: pareamento verificado + falha ao gerar Plano
  PlanFailed --> Active: retry ok
  PlanFailed --> PlanFailed: retry falha
  PendingBenchmark --> Active: pareamento verificado + Plano gerado
  Active --> PendingBenchmark: editar/regenerar (>= 12 anos)
  Active --> Superseded: novo Plano de outra Meta gerado
  PendingBenchmark --> [*]: excluir Meta nova antes do teste
  Superseded --> [*]
```

- **Meta corrente:** mais recente não `superseded`. Só a Meta `active` tem **Plano vigente**; planos
  `superseded` nunca aparecem nas leituras do **Plano** nem contam para Calibração, Balanço semanal,
  novidade do coach ou revisão.
- **Plano pendente:** `kind = "benchmark"`, uma sessão `benchmark`, criado no `weekStart` do dia
  escolhido; reutiliza edição/pareamento existentes e é removido no sucesso do **Plano** completo ou
  na exclusão da Meta nova em espera. Não gera ajuste de volume, Calibração, Balanço semanal nem
  anúncio de novidade.
- **Sessão de benchmark:** fica pendente até ser pareada; o pareamento manual aceita qualquer
  corrida do atleta com início a partir da criação da sessão e recusa anteriores; o automático
  ignora anteriores. Com trecho de 3 km, o Benchmark verificado é gravado e o Plano é disparado;
  sem trecho, a sessão continua concluída com a nota de repetir e pode receber nova Atividade
  corrigida sem nova Meta.
- **Verificação e geração:** a geração usa o Benchmark verificado, Melhores tempos recentes e
  histórico recente; sem forma recente, usa Benchmark + fallback conservador. O **Plano** novo não
  contém Sessão de benchmark na semana 1. Falha de geração mantém o teste e o Benchmark verificado
  e deixa `plan_failed` para retry.
- **Idade:** abaixo de 12 anos não cria sessão nem plano pendente, não exige `benchmarkDate` e gera
  o **Plano** conservador direto (fallback conservador do nível + política de idade, sem Melhores
  tempos recentes). Entre 12 e 13 anos usa a composição de 4,5 km da F07 antes do **Plano**.
- **Calibração:** plano novo (Meta com `benchmarkBeforePlan` verdadeiro) exige ≥ 2 sessões não-descanso concluídas na semana 1; o teste
  pré-Plano não conta. Planos legados (`benchmarkBeforePlan` falso) mantêm a regra F07 e não recebem benchmark retroativo.

### 6.2 Invariantes do HLD §9 tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Meta, sessão pendente, pareamento, retry, leituras e plano novo filtram por `userId`; nenhuma ação altera dados de outro atleta |
| 2 — Sessão | Toda rota nova/alterada usa `AuthSessionService.resolveUserId(req)` |
| 3 — Dia único | Plano pendente tem uma única sessão no dia escolhido; edição/remarcação respeitam a regra e não criam duas sessões no mesmo dia |
| 4 — Descanso | `benchmark` não é `rest`, pode ser concluída/pareada/editada; `rest` nunca é concluída |
| 7 — IA não aplica | Geração da sessão/Plano é determinística; a IA só continua nas anotações em background e nos textos de avaliação, sem gravar mudança de plano |
| 8 — Segurança por idade | Composição 6,5/4,5 km, exceção abaixo de 12 anos e limites de distância/volume/qualidade são aplicados no servidor |
| 9 — Contrato de API | Rotas e campos em `snake_case` no banco/API, client converte para `camelCase`; rota nova entra no HLD §8 |
| 10 — IDs | Nenhuma entidade nova; Meta, plano e sessão pendentes usam UUID v7 em `@BeforeInsert` |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` são da
skill `to-tasks`; esta seção registra a decomposição criada.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`pending-benchmark-cycle`](./tasks/01-pending-benchmark-cycle/task.md) | Fatia ponta a ponta do ciclo ≥ 12 anos: `goals.benchmarkDate`/estados e `training_plans.kind`/`supersededAt`; Meta nova/edição inicial valida o dia, remove o tempo de 3 km declarado da criação/Avaliação e fica em `pending_benchmark`; plano pendente de uma sessão criado e visível; leituras filtradas e Plano anterior oculto; `/goal` com o dia e sem 3 km declarado; `/training-plan` mostrando a sessão pendente e o aviso de espera | — |
| `02` | [`pairing-and-plan-generation`](./tasks/02-pairing-and-plan-generation/task.md) | Fatia ponta a ponta do pareamento e geração: manual aceita corrida a partir da criação e recusa anterior (`ACTIVITY_BEFORE_BENCHMARK`); automático ignora anteriores; extração com trecho de 3 km grava Benchmark verificado e gera o Plano completo com a metodologia F07, início pela regra da §2.5, plano pendente removido e planos anteriores `superseded`; falha remove planos parciais, preserva teste/Benchmark, marca `plan_failed` e expõe `POST /goals/:id/retry`; `/training-plan` filtra candidatos, exibe erro e tenta de novo | `01` |
| `03` | [`reschedule-regenerate-and-restore`](./tasks/03-reschedule-regenerate-and-restore/task.md) | Fatia ponta a ponta do ciclo de vida: editar Meta em espera remarca o dia sem duplicar; editar Meta `active`/regenerar explicitamente pede novo dia e inicia ciclo preservando o Plano anterior como histórico sem restaurá-lo sozinho; excluir Meta nova em espera restaura Meta/Plano anteriores; falha ao gerar Sessão de benchmark marca `benchmark_failed` e o mesmo retry refaz a sessão; `/training-plan` pede o dia no diálogo de regenerar e exibe erro/retry da sessão | `01`, `02` |
| `04` | [`age-exception-and-calibration`](./tasks/04-age-exception-and-calibration/task.md) | Fatia ponta a ponta da idade e da Calibração: abaixo de 12 anos o dia é opcional/ignorado e o Plano conservador direto usa o fallback do nível e a política de idade sem Melhores tempos recentes; entre 12 e 13 anos a Sessão de benchmark pendente tem 4,5 km; a Calibração de Plano novo exige duas sessões não-descanso concluídas na semana 1, o teste pré-Plano não conta, o texto/visão se ajusta em pt-BR e o comportamento legado é preservado | `01`, `02` |

**Ondas.** 1: `01`. 2: `02`. 3: `03`, `04`.

**Decisões compartilhadas.** `goals.benchmarkDate`, `goals.benchmarkBeforePlan`, os estados do
ciclo, o plano pendente, a validação do dia e a chave `plan-cycle:attempt:<goalId>` nascem em `01`
e são consumidos por `02`, `03` e `04`; o contrato de `POST /goals/:id/retry`, o comportamento da
trava ocupada e a leitura/geração do Plano novo nascem em `02` e são consumidos por `03` e `04`; a
regra de composição por idade e a evidência da Calibração nascem em `04` sem reabrir as decisões
anteriores.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmados com o usuário: estender os specs de service e os helpers puros existentes, sem banco,
Redis, OpenAI ou runner de frontend novo. Não há ponto de teste novo; o nível mais alto existente é
`GoalsService` para o ciclo da Meta, `TrainingPlansService` para a geração/leitura/histórico e
`ActivityMatcherService` para o pareamento.

| Ponto | Spec | Prova |
|---|---|---|
| `GoalsService` | `src/goals/goals.service.spec.ts` (existe) | Validação de `benchmarkDate` (ausente/inválida/passada/≥ alvo; opcional <12), criação em `pending_benchmark`, `benchmark_failed`, edição que mantém/remarca sem duplicar, novo ciclo em Meta `active`, `superseded` no sucesso, retry `benchmark_failed`/`plan_failed`, exclusão de Meta nova em espera restaura anterior, Avaliação sem `BENCHMARK_INCONSISTENT`, escopo por usuário |
| `TrainingPlansService` | `src/training-plans/training-plans.service.spec.ts` (existe) | Plano pendente de uma sessão no dia/composição certos (`plannedPace = 0`, notas por esforço), remarcação para outra semana/dia, filtro de leitura (`kind`/`supersededAt`) e `findActiveGoal` nulo na espera, geração após verificação com início pela regra F08, sem Sessão de benchmark na semana 1, plano pendente removido, planos anteriores `superseded`, falha/limpeza/retry, abaixo de 12 direto conservador sem evidência recente |
| `ActivityMatcherService` | `src/training-plans/activity-matcher.service.spec.ts` (existe) | Manual aceita corrida de qualquer dia posterior à criação da sessão pendente e recusa anterior com `ACTIVITY_BEFORE_BENCHMARK` sem desvincular; automático ignora anterior; extração com sucesso dispara geração; sem trecho mantém vínculo/Benchmark, grava `benchmarkRetryAt` e nota, não gera Plano; nova atividade corrigida pareia a mesma sessão |
| `goal-assessment` (helper puro) | `src/goals/goal-assessment.spec.ts` (existe) | Fluxo novo sem `BENCHMARK_INCONSISTENT` e com `declaredBenchmark: null`; verificações de tempo-alvo, maior corrida e dias preservadas |
| `plan-calibration` (helper puro) | `src/training-plans/plan-calibration.spec.ts` (existe) | Plano novo exige ≥ 2 sessões não-descanso concluídas na semana 1; teste pré-Plano não conta; `missingEvidence`/texto; plano legado mantém a regra F07 |
| Fluxo integrado por service | specs acima com dublês | Meta criada em espera → sessão pendente → pareamento com trecho → Plano gerado e Meta `active`; falha de geração → `plan_failed` → retry; exclusão em espera → Meta anterior restaurada |

Frontend: `npx tsc --noEmit` e roteiro manual abaixo; nenhum runner novo (`LLD §18.3`). O CI não
roda Postgres/Redis nem pipeline novo (`LLD §18.4`); o que depende de banco/Strava é coberto por
dublês nos services e pelo roteiro manual.

### 8.2 Cenários de unidade obrigatórios

- `POST /goals`/`PUT /goals/:id`/`POST /training-plans/regenerate` sem `benchmarkDate` (idade ≥ 12),
  com data passada, igual ou posterior à `targetDate` devolve `INVALID_BENCHMARK_DATE` e não cria
  sessão; abaixo de 12 aceita sem data e gera Plano conservador direto sem Melhores tempos recentes.
- Criar Meta nova mantém a Meta anterior `active` e oculta o Plano anterior da leitura enquanto a
  nova está em espera; excluir a nova antes do teste devolve a anterior com o Plano preservado;
  gerar o Plano novo marca a anterior e os planos antigos como `superseded`.
- Plano pendente tem uma única sessão `benchmark` no `weekStart`/dia certos, `plannedPace = 0`,
  composição 6,5 km ou 4,5 km (12–13) e notas por esforço; editar a Meta só remarca quando o dia
  muda, sem duplicar; ler planos na espera devolve só o pendente e `findActiveGoal` é nulo; toda
  Meta do fluxo grava `benchmarkBeforePlan = true`, inclusive abaixo de 12 anos, e Meta legada
  permanece `false`.
- `GoalsService.assess` não emite `BENCHMARK_INCONSISTENT` nem `declaredBenchmark`; demais
  verificações continuam; `coachAvailable = false` não bloqueia.
- Pareamento manual da sessão pendente aceita corrida posterior em outro dia/semana e recusa
  anterior com `ACTIVITY_BEFORE_BENCHMARK` sem alterar vínculos; automático ignora anteriores.
- Pareamento com trecho de 3 km grava `threeKmTime`/`threeKmVerifiedAt`, limpa `benchmarkRetryAt`,
  dispara o Plano novo e remove o plano pendente; sem trecho mantém Benchmark, grava
  `benchmarkRetryAt`/nota, mantém pareamento e não gera Plano; nova atividade corrigida usa a mesma
  sessão.
- Geração do Plano novo: usa Benchmark verificado + Melhores tempos recentes/histórico quando
  existem; sem forma recente usa Benchmark + fallback conservador; não cria sessão `benchmark` na
  semana 1; início segue `startDate` futuro > próxima segunda com sessão concluída > semana atual;
  falha remove planos parciais, mantém Benchmark verificado e deixa `plan_failed`.
- `POST /goals/:id/retry`: `benchmark_failed` refaz sessão pendente; `plan_failed` refaz Plano;
  sucesso devolve estado resultante; nova falha mantém estado; Meta de outro atleta/inexistente
  `404 GOAL_NOT_FOUND`; estado inválido `400 GOAL_NOT_RETRYABLE`.
- Calibração de Plano novo: uma sessão concluída → `not_enough_evidence`; duas sessões não-descanso
  concluídas na semana 1 → gera `partial`; sessão `benchmark` fora do plano não conta; plano legado
  mantém a evidência F07.
- Trava do ciclo: início/geração/retry adquirem `plan-cycle:attempt:<goalId>` (`SET NX`, 60 s) e
  liberam ao fim; com a trava ocupada a chamada concorrente não gera e devolve/segue o estado atual
  (retry `200`); com Redis fora a geração segue pela checagem de estado; sucesso/falha sempre
  liberam a trava quando foi adquirida.
- Exclusão de Meta continua transacional e remove sessões/planos/calibração por cascade; plano
  pendente e planos `superseded` de outra Meta não são tocados.

### 8.3 Roteiro manual

1. Abrir `/goal` nova: não há campo de tempo de 3 km declarado; o campo de dia da Sessão de
   benchmark valida hoje/futuro e antes da data alvo, mostra erro em pt-BR quando faltar ou for
   inválido e não gera sessão.
2. Criar Meta com atleta ≥ 12 anos: a Avaliação do coach mostra tempo-alvo/maior corrida/dias (sem
   Benchmark declarado); ao confirmar, `/training-plan` mostra a Sessão de benchmark pendente na
   semana escolhida e o aviso "Seu Plano será gerado depois que você concluir e parear a Sessão de
   benchmark."; o Plano completo não aparece; o Plano anterior (se havia) não aparece como vigente.
3. Sem data ou com data inválida em regeneração explícita: o diálogo/ação mostra erro em pt-BR e
   não cria sessão; com data válida, cria nova Sessão de benchmark pendente preservando o Plano
   anterior como histórico.
4. Editar a Meta enquanto a sessão está pendente sem mudar o dia: a mesma sessão continua, sem
   duplicar. Mudar o dia para outro futuro (inclusive se o dia anterior já passou): a sessão é
   remarcada.
5. Na sessão pendente, a orientação por esforço aparece em pt-BR, sem pace prescrito; a sessão pode
   ser editada como as demais. Tentar parear uma Atividade anterior à geração mostra a recusa em
   pt-BR; parear uma corrida posterior de outro dia/semana é aceito.
6. Parear Atividade com volta de 3 km: o Goal passa a mostrar Benchmark verificado, o Plano completo
   aparece automaticamente e o aviso de espera some. Repetir com Atividade sem trecho identificável:
   o pareamento fica, o Benchmark não muda, o Plano não é gerado e aparece a orientação para repetir
   registrando a volta de 3 km; parear depois uma Atividade corrigida na mesma sessão gera o Plano.
7. Simular falha de geração (serviço/mock): a tela mostra o erro em pt-BR, o teste continua
   concluído, o botão "Tentar novamente" chama o retry e não perde Meta/Benchmark; repetir com falha
   mantém o estado e o erro.
8. Excluir a Meta nova antes do teste: a sessão pendente some e a Meta/Plano anteriores voltam a
   ser vigentes. Excluir a Meta corrente depois do teste/Plano: o Plano e os dados dela somem sem
   mexer em dados de outra Meta.
9. Atleta abaixo de 12 anos: o formulário não exige o dia; ao confirmar recebe o Plano conservador
   direto, sem Sessão de benchmark e sem Benchmark de 3 km verificado; entre 12 e 13 anos a Sessão
   de benchmark tem 4,5 km.
10. Calibração: abrir a semana 1 de um Plano novo sem duas sessões não-descanso concluídas mostra o
    que falta (duas sessões do plano); a sessão de benchmark pré-Plano não conta; com duas sessões
    concluídas a Calibração aparece; um plano legado mantém o comportamento anterior.
11. Com duas contas, confirmar que nenhuma sessão, Atividade, resultado ou Plano de outra pessoa
    aparece ou é alterado por estas ações.
12. Abrir um plano já existente antes da atualização: nenhuma sessão, Benchmark ou Calibração muda
    sozinha e não há Benchmark retroativo.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
|---|---|
| 1, 2 | `GoalsService`, `goal-assessment` e roteiros 1, 3 |
| 3, 7 | `TrainingPlansService` (plano pendente/leitura) e roteiros 2, 5 |
| 4, 8, 9, 10 | `GoalsService`, `TrainingPlansService`, `ActivityMatcherService` e roteiros 2–5, 8 |
| 5 | `goal-assessment`, `GoalsService`/`AiService` fallback e roteiro 2 |
| 6, 18 | `TrainingPlansService`/`plan-methodology`, `LLD §13.2` e roteiros 9, 12 |
| 11, 12, 13, 14, 15, 16, 17 | `ActivityMatcherService`, `TrainingPlansService`, `GoalsService` e roteiros 6–8 |
| 19 | `plan-calibration` e roteiro 10 |
| 20, 21 | `GoalsService`, `TrainingPlansService`, `plan-calibration` e roteiros 3, 10, 12 |
| 22 | Testes de escopo por `userId` nos services e roteiro 11 |
| 23 | `GoalsService`/`TrainingPlansService` textos de erro e roteiros 1, 7, 10 |

---

## 9. Riscos e questões em aberto

### Riscos

- **Elegibilidade por instante do pareamento.** A comparação de `start_date` da Atividade com o
  instante de criação da sessão pendente depende do relógio/fuso do Strava e do servidor; uma
  corrida feita imediatamente após gerar a sessão pode ser recusada se o relógio do dispositivo
  estiver atrasado. A regra é a do PRD ("a partir do momento em que a Sessão de benchmark foi
  gerada") e precisa ser observada em atividades reais.
- **Plano pendente compartilhando `training_plans`.** Leituras de Plano vigente, Calibração, Balanço
  semanal e novidade do coach precisam filtrar `kind`/`supersededAt` e tratar `findActiveGoal` como
  nulo na espera; um caminho esquecido pode exibir o plano pendente como Plano vigente ou gerar
  artefato sobre ele. Os testes de `TrainingPlansService` e o roteiro cobrem os caminhos principais.
- **Geração depois do pareamento e concorrência.** A trava `plan-cycle:attempt:<goalId>` serializa
  início do ciclo, geração e retry, mas a edição de sessão e o pareamento continuam fora dela
  (`LLD §20 — Lacunas e cuidados conhecidos`); com Redis fora a tolerância mantém a geração sem
  trava e duas chamadas concorrentes ainda podem disputar a Meta. O estado da Meta e a liberação da
  trava ao fim da tentativa reduzem a janela, sem tornar o fluxo atômico com o pareamento.
- **Falha parcial de geração.** A remoção de planos parciais antes de `plan_failed` evita semanas
  duplicadas no retry, mas a geração não é uma única transação entre perfil e planos; erro depois
  de consultar perfil pode exigir o retry explícito.

### Questões em aberto

As decisões desta spec foram confirmadas com o usuário (modelo de estados/colunas, regra de início
do Plano após a verificação, rota única de retry, trava Redis do ciclo, comportamento com a trava
ocupada, base conservadora abaixo de 12 anos, campo de dia opcional abaixo de 12 anos e pontos de
teste). Continua em aberto:

- [ ] **Metas numéricas do product brief** (métricas de adesão/aceite e metas de produto) — não
      travam a implementação; a spec só garante o registro dos estados/decisões que permitem
      calculá-las, e a questão permanece no `docs/product-brief.md §Questões em aberto`.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: `goals.benchmarkDate`, `goals.benchmarkBeforePlan`,
  `training_plans.kind` e `training_plans.supersededAt` não têm migration versionada;
  desenvolvimento depende de `synchronize`.
- **Trava só nas rotas de edição / geração concorrente** — resolve parcialmente: início do ciclo,
  geração pós-test e retry usam `plan-cycle:attempt:<goalId>` (tolerante a Redis fora); edição de
  sessão, pareamento e ajuste de volume continuam sem a mesma trava, e a geração continua sem
  transação única entre perfil e planos.
- **Fuso do atleta** — convive: validação de `benchmarkDate`, semana do plano e comparação de
  `start_date` usam o fuso local do servidor/Strava como as demais regras atuais.
- **Planos órfãos antigos** — convive: planos `superseded` e planos de Metas antigas continuam
  ocultos pela Meta corrente/leitura filtrada, sem limpeza única.
- **Benchmark e extração (F07)** — convive: a extração continua dependente de voltas ou atividade
  inteira ~3 km; sem trecho identificável o Benchmark permanece e a pessoa recebe a orientação de
  repetir. A regra abaixo de 12 anos continua sem medição.
- **Testes e lint** — convive: CI inalterado; specs novos seguem `LLD §18` e as rules de teste.

### Documentos atualizados antes da spec

O HLD e o LLD receberam o delta planejado da F08 nesta mesma alteração, marcado `(F08, planejado)`:
`HLD §5.1`, `§5.2`, `§6.3`, `§6.11`, `§6.13`, `§7`, `§8`, `§11`; `LLD §4.1`, `§4.2`, `§8.1`,
`§8.9`, `§8.10`, `§8.15`, `§8.16`, `§8.17`, `§9`, `§13.2`, `§16`, `§17.3`, `§17.6`, `§19.1` e
`§20`.
Na implementação, remover o marcador `(F08, planejado)`/`planejado` e completar o as-built. O
design system não precisa de componente novo.
