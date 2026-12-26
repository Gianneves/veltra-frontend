# Plano da F07-T04: Contexto rico de corridas recentes

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado uma atividade do Strava com `suffer_score` no detalhe, quando ela é criada ou atualizada pelo `create`/`upsert` e pelos fluxos de webhook, resync e login, então o valor é gravado em `activities.suffer_score`; quando o payload não traz `suffer_score`, o valor já gravado não é sobrescrito por `null`/`undefined`, e o tipo `Activity` do frontend expõe `sufferScore`.

**Teste previsto:** unidade, `src/activities/activities.service.spec.ts`, "salva suffer_score na criação quando presente" e "preserva suffer_score no upsert quando o DTO não traz o campo"; `src/strava-webhook/strava-webhook.service.spec.ts`, "mapeia suffer_score do detalhe no toActivityDto"; `src/strava-webhook/strava-sync.controller.spec.ts`, "mantém suffer_score do detalhe no resync"; verificação do tipo do frontend com `npx tsc --noEmit` em `veltra-frontend` (`src/lib/api/types.ts`).

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um conjunto de corridas com voltas válidas e inválidas, campos ausentes e um Benchmark verificado, quando o construtor puro do resumo rico roda numa janela de 90 dias, então seleciona no máximo 10 corridas `RUN_SPORTS` da mais recente para a mais antiga com data local, nome, distância, tempo, pace, FC média/máxima, elevação, cadência, esforço relativo, voltas e Melhores tempos recentes com origem (`laps`, `corrida_inteira` ou `benchmark`), tempo, pace e data; cada campo ausente sai com o marcador `ausente`, nunca como zero/leve/favorável.

**Teste previsto:** unidade, `src/activities/recent-activity-summary.spec.ts`, "monta o resumo rico com FC, elevação, cadência, esforço relativo, voltas e Melhores tempos recentes", "marca campos ausentes como ausente sem usar zero ou favorável", "filtra corridas de 90 dias, descarta outras modalidades e limita a 10 corridas" e "mapeia origem laps, corrida_inteira e benchmark".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado o mesmo resumo rico montado a partir das corridas recentes e dos Melhores tempos, quando o chat, o Balanço semanal, a revisão do plano e o Insight por corrida montam seus contextos, então todos recebem o mesmo bloco `{ corridas, melhoresTemposRecentes }` — no JSON dos contextos de Balanço e revisão do plano e no texto do chat e do Insight.

**Teste previsto:** unidade, `src/coach/coach.service.spec.ts`, "inclui o resumo rico das corridas recentes no contexto do chat"; `src/weekly-reviews/weekly-review-context.spec.ts`, "inclui o resumo rico no contexto e no hash do Balanço"; `src/weekly-reviews/weekly-reviews.service.spec.ts`, "passa o resumo rico montado ao contexto e ao hash"; `src/training-plans/training-plans.service.spec.ts`, "inclui o resumo rico no contexto da revisão na geração e no backfill"; `src/insights/activity-insight-context.spec.ts`, "inclui o resumo rico no contexto do Insight"; `src/insights/insights.service.spec.ts`, "busca corridas recentes e passa o resumo rico ao contexto do Insight".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado o prompt de cada um dos quatro fluxos (chat, Balanço semanal, revisão do plano e Insight por corrida), quando o prompt do sistema é montado, então todos carregam as mesmas regras críticas — usar só os dados fornecidos, questionar pedido ou dado incompatível com o resumo rico antes de propor mudança, tratar ausência de FC/esforço relativo/voltas como falta de evidência e não propor pace/volume/longão acima do demonstrado — e o chat e o Balanço continuam sem aplicar mudança, passando pela validação de propostas existente.

**Teste previsto:** unidade, `src/ai/ai.service.spec.ts`, "inclui as regras críticas compartilhadas nos prompts de Insight, revisão do plano e Balanço"; `src/coach/coach.service.spec.ts`, "inclui as regras críticas no prompt do chat" e "mantém a proposta do chat sujeita à validação existente".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um Balanço semanal `partial`, quando uma corrida recente muda o resumo rico e o hash do insumo, então a próxima leitura pode atualizar a revisão; quando a revisão já está `final`, a mesma mudança não a regera. O hash inclui o resumo rico, e nenhum dos quatro contextos cria chamada de IA fora da porta `AiProvider` existente.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-review-context.spec.ts`, "muda o hash do Balanço quando o resumo rico muda"; `src/weekly-reviews/weekly-reviews.service.spec.ts`, "atualiza o Balanço partial quando o resumo rico muda e preserva o final"; `src/ai/ai.service.spec.ts`, casos existentes de failover/fornecedor continuam provando que os textos passam pela porta `AiProvider`.

### CA6

**Marca:** documento

**Cenário:** Quem revisa confere os specs de `recent-activity-summary`, `CoachService`, `WeeklyReviewsService`/`weekly-review-context`, `InsightsService`/`activity-insight-context`, `ActivitiesService`, `strava-webhook` e `AiService`, a cobertura de campos presentes/ausentes, hash e prompts, e a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit`.

**Teste previsto:** documento e verificação pelos comandos indicados.

## Contrato

Rotas e eventos: nenhum.

### `activities` · postgres · alterada

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `suffer_score` | `int` nullable, sem padrão | Esforço relativo do Strava (`suffer_score`), capturado do detalhe da atividade (`create`/`upsert`, webhook, resync e login quando presente no payload). Ausência é falta de evidência; o upsert nunca sobrescreve o valor existente com `null`/`undefined`. |

- Chave primária, chaves únicas, FKs, índices e `CHECK`: inalterados (o `activityStravaId` único e a FK `userId` com `ON DELETE CASCADE` continuam como estão). Nenhum índice novo; sem `CHECK`.
- Sem migration versionada (`LLD §20`): a coluna entra por `synchronize` em desenvolvimento e produção segue dependente da feature de migrations.

## Verificação do contrato

- `activities.suffer_score` (coluna `int` nullable, sem índice nem `CHECK`): `CA1` prova a gravação e a preservação no upsert, e o mapeamento nos fluxos Strava/frontend; `CA2` e `CA3` provam o consumo no resumo rico.

## Decisões

- O construtor puro vive em `activities/recent-activity-summary.ts` e devolve `{ corridas, melhoresTemposRecentes }`; ele filtra `RUN_SPORTS` pela data local de `start_date_local ?? start_date`, janela de 90 dias, ordena da mais recente para a mais antiga e corta em 10 corridas. A lista de Melhores tempos usa `profile.recentBestEfforts` quando recebida (incluindo Benchmark verificado) e, sem ela, `buildRecentEvidence` das corridas filtradas; `source: activity` vira origem `corrida_inteira`.
- Campos opcionais ausentes saem com o marcador literal `ausente` (constante exportada), nunca `null`, `0` ou rótulo como leve/favorável; voltas só entram quando têm distância e tempo válidos, e sem voltas válidas o campo sai como `ausente`. Datas do resumo saem em `YYYY-MM-DD`.
- O mesmo objeto é serializado em JSON nos contextos de Balanço semanal (`resumoRicoDeCorridasRecentes`) e revisão do plano (`resumoRicoDeCorridasRecentes`), e entra como bloco JSON no texto do chat e do Insight por corrida; nos quatro serviços o perfil é construído com a Meta ativa quando ela existe para que o Benchmark verificado entre nos Melhores tempos.
- Cada serviço busca as corridas recentes com filtro de usuário, `RUN_SPORTS`, janela de 90 dias e limite de 10 antes de chamar o construtor; o `CoachService` mantém as anotações de vínculo/aderência das sessões além do bloco rico.
- `WeeklyReviewContextInput` e `WeeklyReviewHashInput` ganham `recentActivitySummary`; `WeeklyReviewsService` monta o resumo no `collectInput` e passa ao contexto e ao hash. O hash muda quando o resumo muda; a revisão `final` continua sem regeneração.
- `buildPlanReviewContext` ganha o parâmetro do resumo; `enrichPlanWithAi` e `backfillPlanReview` buscam as corridas recentes pelo `activityRepository` e passam o bloco, compartilhado com o cálculo de `profile.recentBestEfforts`.
- `buildActivityInsightContext` recebe `recentActivitySummary` no input; `InsightsService.buildContext` busca as corridas recentes, constrói o perfil com a Meta ativa e passa o bloco.
- As regras críticas compartilhadas vivem em `src/ai/evidence-rules.ts` (`CRITICAL_EVIDENCE_RULES`) e são incluídas no prompt do chat (`CoachService`) e nos prompts de `generateActivityInsight`, `generatePlanReview` e `generateWeeklyReview` (`AiService`). Nenhuma tarefa nova de IA, tier, timeout ou fornecedor é criado; tudo continua pela porta `AiProvider`.
- `activities.suffer_score` é coluna `int` nullable da entidade, campo opcional do `CreateActivityDto` e do tipo `Activity` do Strava; `create` grava quando presente e `upsert` só atualiza quando o valor não é `null`/`undefined`. O login continua usando os summaries já buscados, sem chamada extra de detalhe, e mapeia `suffer_score` quando o payload o trouxer; o detalhe chega pelos fluxos de webhook/resync que já o buscam.
- `Activity` do frontend (`src/lib/api/types.ts`) ganha `sufferScore?: number | null`; nenhuma tela nova, rota ou componente é criado.
- Sem migration versionada nesta tarefa, conforme `LLD §20`; desenvolvimento depende de `synchronize`.

## Arquivos e interfaces

- `veltra-backend/src/activities/entities/activity.entity.ts`: `Activity.suffer_score?: number`.
- `veltra-backend/src/activities/dto/create-activity.dto.ts`: `CreateActivityDto.suffer_score?: number` com validação opcional.
- `veltra-backend/src/activities/activities.service.ts`: `create` persiste `suffer_score`; `upsert` preserva o valor quando o campo não vem.
- `veltra-backend/src/utils/types.ts`: `Activity.suffer_score?: number`.
- `veltra-backend/src/strava-webhook/strava-webhook.service.ts`: `toActivityDto` mapeia `suffer_score`; webhook e resync continuam usando o mesmo mapeamento.
- `veltra-backend/src/users/users.service.ts`: mapeia `suffer_score` do summary quando presente no login.
- `veltra-backend/src/activities/recent-activity-summary.ts`: constantes `RECENT_ACTIVITY_WINDOW_DAYS = 90`, `RECENT_ACTIVITY_LIMIT = 10` e marcador `ausente`; tipos `RecentActivitySummary`, `RecentActivitySummaryRun`, `RecentActivitySummaryLap`, `RecentActivitySummaryBestEffort`, `RecentActivitySummaryInput`; função `buildRecentActivitySummary`.
- `veltra-backend/src/ai/evidence-rules.ts`: constante `CRITICAL_EVIDENCE_RULES` com as regras críticas compartilhadas.
- `veltra-backend/src/ai/ai.service.ts`: prompts de Insight, revisão do plano e Balanço incluem `CRITICAL_EVIDENCE_RULES`.
- `veltra-backend/src/coach/coach.service.ts`: busca corridas recentes (`RUN_SPORTS`, 90 dias, até 10), monta o resumo e o inclui no contexto do chat; prompt do sistema inclui `CRITICAL_EVIDENCE_RULES`.
- `veltra-backend/src/insights/activity-insight-context.ts`: input ganha `recentActivitySummary`; contexto inclui o bloco rico.
- `veltra-backend/src/insights/insights.service.ts`: busca corridas recentes, constrói o perfil com a Meta ativa e passa o resumo ao contexto.
- `veltra-backend/src/weekly-reviews/weekly-review-context.ts`: `WeeklyReviewContextInput` e `WeeklyReviewHashInput` ganham `recentActivitySummary`; contexto ganha `resumoRicoDeCorridasRecentes` e o hash inclui o resumo.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.ts`: busca corridas recentes no `collectInput` e passa o resumo montado ao contexto e ao hash.
- `veltra-backend/src/training-plans/plan-review-context.ts`: `buildPlanReviewContext` recebe o resumo rico e o inclui no JSON.
- `veltra-backend/src/training-plans/training-plans.service.ts`: geração (`enrichPlanWithAi`) e backfill (`backfillPlanReview`) buscam corridas recentes e passam o resumo ao contexto da revisão.
- `veltra-backend/src/activities/activities.service.spec.ts`, `strava-webhook.service.spec.ts`, `strava-sync.controller.spec.ts`: cobertura de `suffer_score`.
- `veltra-backend/src/activities/recent-activity-summary.spec.ts`: spec novo do construtor puro.
- `veltra-backend/src/coach/coach.service.spec.ts`, `weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts`, `activity-insight-context.spec.ts`, `insights.service.spec.ts`, `training-plans.service.spec.ts`, `ai.service.spec.ts`: cobertura de contexto, hash, campos presentes/ausentes e prompts.
- `veltra-frontend/src/lib/api/types.ts`: `Activity.sufferScore?: number | null`.

## Testes existentes que mudam

- `src/activities/activities.service.spec.ts`: ganha casos de `suffer_score` na criação e preservação no upsert; o fixture `baseDto` continua cobrindo os demais campos.
- `src/strava-webhook/strava-webhook.service.spec.ts` e `src/strava-webhook/strava-sync.controller.spec.ts`: os detalhes dos fixtures passam a incluir `suffer_score` e as expectativas verificam o repasse ao `upsert`.
- `src/coach/coach.service.spec.ts`: mocks de `activityRepository.find` passam a poder devolver corridas recentes; contexto e prompt do sistema ganham casos novos e os casos existentes de proposta continuam provando a validação.
- `src/weekly-reviews/weekly-review-context.spec.ts`: casos de hash passam a conferir que `recentActivitySummary` altera o hash; contextos existentes incluem o campo sem quebrar os demais.
- `src/weekly-reviews/weekly-reviews.service.spec.ts`: `activityRepository.find` passa a atender consulta da semana e consulta de corridas recentes; os casos de geração passam a verificar o resumo no contexto e no hash.
- `src/insights/activity-insight-context.spec.ts` e `src/insights/insights.service.spec.ts`: fixtures de contexto ganham `recentActivitySummary`; `activityRepository` do service ganha `find` para a consulta recente.
- `src/training-plans/training-plans.service.spec.ts`: o helper de backfill passa a fornecer `activityRepository.find` (hoje recebe `{}`); os contextos de plano na geração e no backfill passam a afirmar o resumo rico.
- `src/ai/ai.service.spec.ts`: as expectativas de prompt continuam verificando prefixo/tarefa/temperatura/teto/timeout e ganham a verificação das regras críticas compartilhadas.
- `src/users/users.service.spec.ts` não é tocado (falha de DI pré-existente da baseline); o mapeamento de login é verificado por `npx tsc --noEmit` e pelo build.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, seções §4.1, §4.2, §6.2, §7.3, §7.4, §8.2, §8.11, §10, §11.3, §11.4, §11.9, §12 e §20: remover o marcador `(F07, planejado)` do escopo da T04 e registrar a implementação (coluna/captura de `suffer_score`, construtor `activities/recent-activity-summary.ts` com marcador `ausente`, injeção nos quatro contextos e no hash do Balanço, regras críticas compartilhadas em `ai/evidence-rules.ts` e ausência de nova tarefa/fornecedor de IA).
- `docs/features/07-critical-plan-coaching/tasks/04-rich-recent-context/task.md`: status para `em andamento`.
