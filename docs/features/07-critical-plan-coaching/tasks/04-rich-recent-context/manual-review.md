# Roteiro manual — F07-T04

> Registro da revisão humana do CA6 e do roteiro manual derivado da [spec §8.3](../../spec.md),
> item 6. Ambiente: frontend e backend locais, com uma conta de atleta com corridas recentes no
> Strava (com e sem FC, esforço relativo e voltas).

## CA6 — revisão do diff

- `veltra-backend/src/activities/entities/activity.entity.ts`, `dto/create-activity.dto.ts`,
  `activities.service.ts` e `utils/types.ts`: coluna `suffer_score` nullable, DTO opcional,
  `create` grava quando presente e `upsert` preserva o valor existente quando ausente/null.
- `veltra-backend/src/strava-webhook/strava-webhook.service.ts` e `users.service.ts`: o mapeamento
  do detalhe (`toActivityDto`) e do login leva `suffer_score` quando o payload o traz; resync usa o
  mesmo mapeamento.
- `veltra-backend/src/activities/recent-activity-summary.ts`: construtor puro com
  `RECENT_ACTIVITY_WINDOW_DAYS = 90`, `RECENT_ACTIVITY_LIMIT = 10`, marcador `ausente`, até 10
  corridas `RUN_SPORTS` ordenadas da mais recente para a mais antiga com data local, nome, distância,
  tempo, pace, FC média/máxima, elevação, cadência, esforço relativo, voltas válidas e Melhores
  tempos recentes com origem (`laps`, `corrida_inteira`, `benchmark`) usando
  `profile.recentBestEfforts` quando presente e `buildRecentEvidence` como fallback.
- `veltra-backend/src/ai/evidence-rules.ts`: `CRITICAL_EVIDENCE_RULES` compartilhado e incluído nos
  prompts de chat (`CoachService`), Insight por corrida, revisão do plano e Balanço semanal
  (`AiService`).
- `CoachService`, `WeeklyReviewsService`/`weekly-review-context`, `TrainingPlansService`/
  `plan-review-context` e `InsightsService`/`activity-insight-context`: todos buscam as corridas
  recentes (`RUN_SPORTS`, 90 dias, limite 10, escopadas por usuário), constroem o resumo com o
  perfil da Meta ativa e incluem `{ corridas, melhoresTemposRecentes }` no contexto (JSON em
  Balanço/revisão, texto JSON no chat/Insight); o Balanço também inclui o resumo no hash.
- `veltra-frontend/src/lib/api/types.ts`: `Activity.sufferScore?: number | null`.
- Sem rota, página, componente ou migration versionada nova.

Resultado: aprovado.

## Roteiro manual — spec §8.3, item 6

1. Abrir o chat com uma conta que tenha corridas recentes com FC, elevação, cadência, voltas e
   `suffer_score` e pedir uma análise do treino recente.
   - Esperado: a resposta cita os dados do resumo rico (FC, elevação, cadência, voltas e esforço
     relativo) em vez de inventar números.
2. Pedir no chat um aumento de volume ou pace incompatível com o histórico recente.
   - Esperado: o coach questiona o pedido antes de propor; se propuser algo fora da faixa, a
     validação existente recusa (`OUT_OF_RANGE`/mensagem em pt-BR) e nada é aplicado sem ação do
     atleta.
3. Repetir a análise no Balanço semanal e no Insight de uma corrida para uma corrida sem FC,
   sem `suffer_score` ou sem voltas.
   - Esperado: o contexto mostra `ausente` nesses campos e a resposta trata a ausência como falta
     de evidência, nunca como esforço leve ou dado favorável; o Balanço mantém propostas sujeitas à
     validação e uma revisão `final` não é regerada.
4. Alterar uma corrida recente (ex.: incluir `suffer_score` ou voltas) com o Balanço em `partial`.
   - Esperado: a próxima leitura detecta mudança no hash do resumo rico e regenera o Balanço; se ele
     já estiver `final`, o conteúdo permanece congelado.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA6 — verificação automática

- Backend: `npx jest` nos specs tocados (`activities.service`, `strava-webhook.service`,
  `strava-sync.controller`, `recent-activity-summary`, `coach.service`, `weekly-review-context`,
  `weekly-reviews.service`, `activity-insight-context`, `insights.service`,
  `training-plans.service`, `ai.service`), `npx eslint` nos arquivos TypeScript alterados e
  `npm run build`.
- Frontend: `npx tsc --noEmit` e `npm run build` em cópia em `/tmp/opencode`, fora do diretório
  com dev server ativo.

## Resultado

- Revisão humana do diff: aprovada — `suffer_score` capturado/preservado, construtor puro com
  `ausente` e Melhores tempos recentes, injeção nos quatro contextos e no hash do Balanço, regras
  críticas compartilhadas nos quatro prompts e `sufferScore` no tipo do frontend.
- Verificação completa: passa — backend com 38 suítes/432 testes verdes ignorando as 3 suítes de DI
  conhecidas (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`), `npx eslint` nos
  arquivos alterados com 0 erros (55 avisos `no-unsafe-argument` de dublês de spec) e
  `npm run build`; frontend com `npx tsc --noEmit` e `npm run build` em cópia em `/tmp/opencode`.
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
