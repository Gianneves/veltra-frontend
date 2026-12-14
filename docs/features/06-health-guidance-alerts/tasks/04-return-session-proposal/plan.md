# Plano da F06-T04: Sessão de retorno

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta com relato em `self_care`, plano da semana atual ou da semana seguinte
com dia de descanso futuro e sessões que definem o pace de recuperação, quando o coach propõe uma
sessão de retorno declarando só `kind = return_session` e o motivo, então o servidor escolhe o
descanso mais próximo depois de hoje, monta `before` de descanso e `changes` de `recovery` com 3 km,
o pace de recuperação do plano (sessão `recovery` do mesmo plano; senão `easy + 20 s/km` limitado a
`320..540`; senão `420`) e a nota curta, e o cartão mostra dia, distância, pace e motivo antes de
aplicar.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "escolhe
o próximo descanso depois de hoje e calcula a sessão de retorno" e "calcula o pace de recuperação
com fallback para easy e 420"; em `src/ai/ai.service.spec.ts`, caso "interpreta return_session sem
sessão e mantém kind e motivo"; em `src/coach/proposal-validation.service.spec.ts`, caso "aceita
uma return_session no relato e recusa a segunda ou fora do contexto". Complemento no roteiro da spec
§8.3, passo 5, que abre o cartão e confere dia, distância, pace e motivo antes de aplicar e a sessão
`recovery` com a nota no plano.

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um relato `self_care` em que o atleta declara intenção de sessão de retorno, quando
não existe descanso futuro no plano atual ou na semana seguinte ou a idade não permite 3 km, então
a proposta é recusada respectivamente com `NO_REST_DAY` ou `AGE_CAP`, o plano não é editado e
nenhuma decisão é gravada no relato.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "recusa
return_session com `NO_REST_DAY` sem descanso futuro" e "recusa return_session com `AGE_CAP` quando
a idade não permite 3 km"; em `src/coach/proposal-validation.service.spec.ts`, caso "devolve a
rejeição do resolvedor sem chamar a edição de sessão".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um relato em `guidance` e `self_care` com proposta `return_session` pendente, quando
o atleta aplica, então a edição de sessão transforma o descanso no mesmo dia em `recovery` de 3 km
com o pace calculado e a nota, sem tocar nas outras sessões, o relato recebe `returnSessionId` da
sessão e status `awaiting_return`, e a decisão `applied` de `kind = return_session` é anexada; quando
a edição de sessão recusa, o plano, o status e as decisões ficam como estavam.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "aplica
return_session, grava `returnSessionId` e `awaiting_return`" e "não muda status nem grava decisão
quando a edição de sessão recusa"; em `src/training-plans/training-plans.service.spec.ts`, caso
"converte descanso em recovery de 3 km com nota sem tocar nas outras sessões".

### CA4

**Marca:** teste de unidade

**Cenário:** Dadas uma sessão de retorno `recovery` ativa e uma sessão de descanso no plano, quando
chega uma atividade compatível pelo pareamento no dia, então a sessão de retorno é vinculada e
concluída como qualquer sessão, enquanto a atividade em dia de descanso continua recusada e `rest`
nunca é concluída.

**Teste previsto:** unidade em `src/training-plans/activity-matcher.service.spec.ts`, caso "vincula
atividade à sessão de retorno recovery e continua ignorando rest".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um relato `awaiting_return`, quando é lido depois que a sessão de retorno foi
removida (vínculo nulo ou sessão inexistente) ou convertida em `rest`, então o relato é gravado como
`closed` e a leitura não cria pergunta nem nova cobrança.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "fecha em
`closed` o relato awaiting_return sem sessão de retorno" e "fecha em `closed` o relato
awaiting_return quando a sessão virou rest".

### CA6

**Marca:** teste de unidade

**Cenário:** Dado o diff da tarefa, quando a verificação roda, então os casos de escolha, cálculo,
idade, aplicação, fechamento e edição passam, e os comandos de verificação terminam sem erro.

**Teste previsto:** `npx jest src/health-guidance/health-guidance.service.spec.ts
src/coach/proposal-validation.service.spec.ts src/coach/coach.service.spec.ts
src/ai/ai.service.spec.ts src/training-plans/training-plans.service.spec.ts
src/training-plans/activity-matcher.service.spec.ts`; `npx eslint` nos arquivos TS alterados do
backend; `npm run build`; `npx tsc --noEmit` no `veltra-frontend`.

## Contrato

Nenhuma rota, evento ou tabela é criada, alterada ou removida. A T04 reusa
`GET /api/v1/health-guidance/reports`, `POST /api/v1/health-guidance/reports/:reportId/proposals/:proposalKey/decision`
e o `POST /api/v1/coach/chat` (bloco `<proposta>` e `rejections` no `done` do SSE), além das colunas
`discomfort_reports.status` e `discomfort_reports.returnSessionId` já criadas na T01 e da edição de
sessão do `TrainingPlansService.updateSession`. O que muda é a forma do item persistido em
`coach_messages.proposals` (jsonb) para `return_session` e o novo código de rejeição `NO_REST_DAY`
no array `rejections` do chat.

Item persistido em `coach_messages.proposals` (jsonb) · alterado:

| Campo | O que descreve |
| --- | --- |
| `kind` | `return_session` neste item; `session_change` continua como na T03. |
| `key` | 12 hex do SHA-256 canônico de `{ reportId, kind, sessionId, changes, generatedAt }`; estável enquanto aquela geração existir. |
| `reportId` | UUID do relato que originou a proposta. |
| `planId`, `sessionId` | Plano e sessão de descanso que vira `recovery`; `session` (número) não acompanha o item. |
| `before` | Descanso de origem: `{ day, type: "rest", plannedDistance: 0, plannedPace: 0 }`. |
| `changes` | `{ type: "recovery", plannedDistance: 3000, plannedPace, notes }`, com o pace calculado e a nota curta; `day` não muda. |
| `reason` | Motivo declarado pelo modelo para a sessão de retorno. |

A forma do relato e da decisão não mudam: `returnSessionId` passa a ser preenchido e `status` passa a
valer `awaiting_return` após aplicar e `closed` na leitura quando a sessão foi removida ou virou
`rest`; a decisão `applied`/`rejected` de `return_session` usa o mesmo item append-only de
`decisions`.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| Item persistido em `coach_messages.proposals` com `kind = return_session`, `key`, `reportId`, `planId`, `sessionId`, `before` de descanso, `changes` de `recovery` com nota e `reason` | `CA1` e `CA3` |
| `POST` de decisão responde `200` com o relato atualizado, status `awaiting_return`, `returnSessionId` preenchido e decisão `applied` de `kind = return_session` | `CA3` |
| Recusa da edição de sessão no `POST` de decisão não altera o plano nem grava decisão, status ou vínculo | `CA3` |
| Novo código de rejeição `NO_REST_DAY` e rejeição `AGE_CAP` no array `rejections` do chat, sem edição de sessão nem decisão | `CA2` |
| Transição de `discomfort_reports.status` de `guidance` para `awaiting_return` | `CA3` |
| Transição de `discomfort_reports.status` de `awaiting_return` para `closed` na leitura quando a sessão foi removida ou virou `rest` | `CA5` |
| `returnSessionId` aponta para a sessão de descanso transformada em `recovery`; remoção deixa o vínculo nulo e dispara o fechamento | `CA3` e `CA5` |
| Nenhuma rota, evento, tabela, coluna, índice ou FK nova ou alterada | Documento: a conferência do fim da tarefa olha o diff contra a tabela de rotas do HLD §8 e o modelo de dados do LLD §4.1; a T04 só escreve colunas e o `jsonb` já existentes. |

## Decisões

- **Resolução no serviço do relato.** `HealthGuidanceService.buildReturnSessionProposal(userId,
  reason)` resolve o descanso, o pace e a idade; `ProposalValidationService` aplica o contexto do
  relato, o limite de uma `return_session` por resposta e delega a esse método, injetado pelo
  `CoachModule` (que já importa `HealthGuidanceModule`). A spec §3.1 atribui a sessão de retorno ao
  `HealthGuidanceService` e mantém o `ProposalValidationService` como validação por contexto; o
  import de `ValidatedProposal` no serviço do relato é só de tipo, sem ciclo em runtime.
- **Busca do descanso.** Considera os planos com `weekStart` da semana atual e da semana seguinte
  (segunda a domingo, horário local do servidor), sessões `rest` com data estritamente posterior a
  hoje, escolhendo a de menor data e, no empate, a de menor `dayOrder`; toda consulta é escopada pelo
  `userId` do plano. O `before` sai da sessão escolhida.
- **Cálculo da sessão de retorno.** Distância fixa de 3000 m dentro do clamp de 2000 a 5000 m; pace é
  o `plannedPace` da primeira sessão `recovery` do mesmo plano (por `dayOrder`, com pace positivo);
  na falta dela, `clamp(easy + 20, 320, 540)` da primeira sessão `easy` do mesmo plano; na falta das
  duas, `420`. `changes` leva `type = recovery`, distância, pace e a nota `Sessão de retorno: corra
  leve para sentir como o corpo responde antes de retomar o plano.`; `day` não é enviado, então o
  `updateSession` preserva o dia do descanso.
- **Idade na proposta.** A distância de 3 km passa por `assessDistanceForAge` com a idade obtida pelo
  `AthleteProfileService.getAge`; se a idade não permitir, a proposta é recusada com `AGE_CAP` antes
  de virar item persistido, sem depender do bug conhecido de `changes` vazio. A aplicação continua
  revalidando a política no estado final da semana dentro de `updateSession`.
- **Intenção do modelo.** O parser de `<proposta>` aceita `{"kind":"return_session","reason":"..."}`
  sem `session`/`changes` e ignora dia, distância, pace ou sessão que o modelo envie junto; o bloco
  de cuidado leve do prompt e a retentativa instruem esse formato. O balanço semanal não aceita
  `return_session`; fora do relato a proposta é rejeitada como `MALFORMED`; no relato vale no máximo
  uma `return_session` por resposta (a segunda é rejeitada como `MALFORMED`), dentro do limite total
  de 5 propostas.
- **Rejeições da sessão de retorno.** `NO_REST_DAY` entra em `ProposalRejectionCode` e a idade
  reprovada reusa `AGE_CAP` com mensagem específica da sessão de retorno; as duas voltam no array
  `rejections` do chat/SSE, sem edição de sessão e sem decisão no relato, como as demais recusas de
  proposta.
- **Aplicação.** `decideProposal` aplica `return_session` chamando
  `TrainingPlansService.updateSession(planId, sessionId, userId, changes)`, como `session_change`; só
  no sucesso grava `returnSessionId = sessionId`, muda `status` de `guidance` para `awaiting_return`
  e anexa a decisão `applied` com `kind = return_session` e o retrato de `changes`. Recusa da edição
  mantém plano, status, vínculo e decisões; `rejected` não chama a edição e mantém o relato em
  `guidance`. Proposta de retorno aplicada com relato fora de `guidance` devolve
  `PROPOSAL_NOT_FOUND`.
- **Fechamento na leitura.** `listReports` reavalia relatos `awaiting_return`: se `returnSessionId` é
  nulo, a sessão não existe no plano do atleta ou virou `rest`, grava `status = closed` sem criar
  mensagem de pergunta (a pergunta é da T05). Uma sessão `recovery` mantém `awaiting_return`; a
  consulta é sempre escopada pelo `userId`.
- **Chave e decoração.** `GuidanceProposalKind` ganha `return_session`; a `key` usa o mesmo SHA-256
  canônico com `kind` e `sessionId`; `decorateGuidanceProposals` preserva o `kind` vindo da validação
  em vez de forçar `session_change`.
- **Frontend.** `CoachProposal.session` fica opcional e `GuidanceProposalKind` ganha
  `return_session`; `ProposalCard` recebe `kind` e, em `return_session`, mostra o dia do descanso
  além de tipo, distância, pace, notas e motivo. O chat passa `proposal.kind`. A página do plano não
  muda porque já renderiza `typeLabels.recovery` e `session.notes`.
- **Sem migration ou seed.** `status`, `returnSessionId` e `decisions` já existem; a T04 só passa a
  escrever o ciclo de retorno, e `coach_messages.proposals` continua jsonb.
- **Balanço semanal intocado.** `generateWeeklyReview` e o parser do balanço continuam só com
  `session_change`; `return_session` não é oferecida lá (spec §2.10).

## Arquivos e interfaces

- `veltra-backend/src/ai/ai.service.ts`: `CoachProposal` ganha `kind?: 'session_change' |
  'return_session'` e `session?: number`; `parseProposalItem` aceita `return_session` sem sessão e
  descarta campos de dia, distância, pace e sessão escolhidos pelo modelo; o parser do balanço
  semanal não aceita `return_session`.
- `veltra-backend/src/coach/coach.service.ts`: passa `allowReturnSession: Boolean(report)` à
  validação e usa a instrução de retorno só na retentativa dentro do relato; mantém a decoração
  existente.
- `veltra-backend/src/coach/proposal-validation.service.ts`: `ProposalRejectionCode` ganha
  `NO_REST_DAY`; `ProposalValidationContext` ganha `allowReturnSession?: boolean`; injeta
  `HealthGuidanceService`; trata `kind = return_session` com contexto, limite de uma por resposta e
  delegação a `buildReturnSessionProposal`; `ValidatedProposal` aceita `session?: number` e `kind`.
- `veltra-backend/src/health-guidance/health-guidance.service.ts`: injeta o repositório de
  `TrainingSession` e `AthleteProfileService`; novos `buildReturnSessionProposal(userId, reason)`,
  os helpers privados de escolha do descanso e do pace, a transição de status/`returnSessionId` em
  `decideProposal` e o fechamento de relatos `awaiting_return` na leitura (`listReports`).
- `veltra-backend/src/health-guidance/guidance-proposal.ts`: `GuidanceProposalKind = 'session_change'
  | 'return_session'`; `decorateGuidanceProposals` preserva o `kind` e `buildGuidanceProposalKey`
  aceita os dois tipos.
- `veltra-backend/src/health-guidance/health-guidance-prompt.ts`: o bloco de cuidado leve descreve o
  item `{"kind":"return_session","reason":"..."}` sem dia, distância ou pace.
- `veltra-backend/src/health-guidance/health-guidance.module.ts`: registra `TrainingSession` no
  `TypeOrmModule.forFeature`; continua importando `TrainingPlansModule`, que exporta
  `AthleteProfileService`.
- `veltra-backend/src/training-plans/training-plans.module.ts`: exporta `AthleteProfileService`.
- `veltra-frontend/src/lib/api/types.ts`: `CoachProposal.session?: number` e `kind?:
  GuidanceProposalKind`; `GuidanceProposalKind` ganha `return_session`; `GuidanceDecision.kind` usa
  o mesmo tipo.
- `veltra-frontend/src/components/ui/proposal-card.tsx`: prop opcional `kind?: GuidanceProposalKind`;
  em `return_session` exibe o dia e a cópia de descanso que vira sessão de retorno, mantendo o diff
  de tipo, distância, pace, notas e motivo e os estados/ações atuais.
- `veltra-frontend/src/app/(authenticated)/coach/chat/page.tsx`: passa `proposal.kind` ao
  `ProposalCard`.

## Testes existentes que mudam

- `veltra-backend/src/health-guidance/health-guidance.service.spec.ts`: o módulo de teste ganha os
  dublês do repositório de `TrainingSession` e de `AthleteProfileService`; os casos novos cobrem
  escolha do descanso, cálculo do pace, idade, `NO_REST_DAY`, aplicação com `returnSessionId` e
  `awaiting_return`, recusa da edição e fechamento na leitura. Os casos da T01–T03 continuam iguais.
- `veltra-backend/src/coach/proposal-validation.service.spec.ts`: o módulo ganha o dublê de
  `HealthGuidanceService`; ganha casos de permissão por contexto, limite de uma `return_session`,
  delegação e propagação da rejeição do resolvedor; os casos de `session_change` não mudam.
- `veltra-backend/src/coach/coach.service.spec.ts`: o dublê de `HealthGuidanceService` ganha
  `buildReturnSessionProposal`, e o prompt de cuidado leve passa a ser conferido também pela
  instrução de `return_session`; os casos existentes mantêm o resultado.
- `veltra-backend/src/ai/ai.service.spec.ts`: ganha o caso de `return_session` sem sessão e o caso
  do parser do balanço semanal recusando `return_session`; os casos de proposta de sessão não mudam.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: ganha o caso de `updateSession`
  convertendo descanso em `recovery` de 3 km com nota, no mesmo dia, sem tocar nas outras sessões e
  regravando `plannedWeeklyKm`; os demais casos não mudam.
- `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`: ganha o caso de pareamento
  normal em sessão de retorno `recovery`; os casos de `rest` continuam iguais.

## Mudança de dados

Nenhuma. `discomfort_reports.status`, `returnSessionId` e `decisions` já existem desde a T01; a T04
passa a escrever o ciclo de retorno. `coach_messages.proposals` continua `jsonb` e recebe os campos
novos no item quando `kind = return_session`. Não há seed, backfill nem migration (`LLD §20`).

## Documentos atualizados

Nenhum. O delta `(F06, planejado)` do LLD em §8.14, §11.11–§11.12, §13.2 e §20 (e o do HLD em
§6.10 e §8) já foi commitado com a spec; a implementação só remove o marcador das seções que
entregar, como a spec §9 pede.
