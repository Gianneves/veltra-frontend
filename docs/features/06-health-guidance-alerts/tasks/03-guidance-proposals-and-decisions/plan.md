# Plano da F06-T03: Propostas de ajuste e decisões do atleta

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um relato em `self_care`, quando o coach responde com uma ou mais mudanças de sessão,
então cada proposta de sessão chega ao atleta com `kind = session_change`, `reportId`, uma `key` de 12
hex que se mantém enquanto aquela geração existir, o retrato `before`/`changes` e o motivo; o chat sem
relato continua validando e devolvendo as propostas sem esses campos, e uma sessão de hoje já concluída
é recusada como `PAST_OR_REST` dentro do relato.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, caso "gera `key`
estável e `reportId` para a proposta de sessão do relato"; em
`src/coach/proposal-validation.service.spec.ts`, casos "recusa sessão concluída hoje como `PAST_OR_REST`
quando a validação vem do relato" e "mantém a sessão concluída de hoje alterável sem relato"; em
`src/coach/coach.service.spec.ts`, caso "expõe a proposta do relato com `kind`, `key` e `reportId`".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um relato `self_care` com uma proposta de sessão pendente, quando o atleta aplica,
então o servidor altera a sessão no plano, anexa `applied` com o retrato da proposta e devolve o relato
atualizado; quando a edição de sessão recusa por regra (`AGE_POLICY`, `DAY_COLLISION`), a chamada
termina com a mensagem em pt-BR, o plano fica como estava e nenhuma decisão é anexada.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "aplica a
proposta de sessão, grava `applied` e devolve a decisão" e "não grava decisão quando a edição de sessão
recusa a proposta"; complemento no roteiro da spec §8.3, passo 4, que confere a mensagem em pt-BR no
cartão e o plano inalterado.

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um relato `self_care` com uma proposta pendente, quando o atleta rejeita com ou sem
motivo, então o relato recebe `rejected` com o motivo do atleta quando houver, a edição de sessão não é
chamada e o plano continua exatamente como estava.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, caso "rejeita a
proposta com motivo e mantém o plano"; complemento no roteiro da spec §8.3, passo 4.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um relato com decisões registradas e uma nova mensagem do coach com propostas novas,
quando o atleta reabre a conversa ou tenta decidir de novo, então as decisões antigas continuam na
leitura do relato e na ordem em que foram tomadas, a nova mensagem não apaga nada, a chave já decidida
devolve `PROPOSAL_DECIDED` e a chave que não está na mensagem vigente devolve `PROPOSAL_NOT_FOUND`.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "mantém as
decisões ao registrar uma nova mensagem de orientação", "recusa a chave já decidida com
`PROPOSAL_DECIDED`" e "devolve `PROPOSAL_NOT_FOUND` para chave fora da mensagem vigente"; complemento
no roteiro da spec §8.3, passo 10, que reabre a conversa e confere os cards `applied`/`rejected`.

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um relato e decisões de um atleta, quando outro atleta lista a conversa ou tenta
decidir a proposta, então a lista por conversa do dono devolve só os relatos daquele usuário, a
conversa de outro atleta devolve lista vazia e a decisão sobre relato de outro atleta termina em `404`,
sem devolver o relato nem as decisões.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "devolve só
os relatos da conversa do atleta", "devolve lista vazia para conversa de outro atleta" e "devolve `404`
para relato de outro atleta".

### CA6

**Marca:** revisão humana

**Cenário:** Dado um fio do coach com propostas geradas antes desta tarefa, sem `kind` e sem `reportId`,
quando o atleta abre a conversa e aplica ou descarta uma proposta, então o caminho local continua
funcionando como antes — `applySessionChange` no aplicar e `Descartar` local — e nenhuma chamada à rota
de decisão do relato é feita.

**Teste previsto:** roteiro manual derivado da spec §8.3, passo 10, com um fio anterior à F06; a revisão
confere o aplicar/descartar local e que o cartão não mostra rejeição persistida, além de
`npx tsc --noEmit` no frontend.

### CA7

**Marca:** teste de unidade

**Cenário:** Dado o diff da tarefa, quando a suíte roda, então os casos de aplicação, rejeição, erros e
histórico passam, a proposta de sessão do chat continua com o comportamento atual, e os comandos de
verificação do backend e do frontend terminam sem erro.

**Teste previsto:** `npx jest src/health-guidance/health-guidance.service.spec.ts
src/coach/proposal-validation.service.spec.ts src/coach/coach.service.spec.ts`; `npx eslint` nos
arquivos TS alterados; `npm run build`; `npx tsc --noEmit` no `veltra-frontend`.

## Contrato

Nenhum evento é criado, alterado ou removido. Nenhuma tabela é criada, alterada ou removida: as colunas
`decisions` e `guidanceMessageId` já nasceram na T01, e `coach_messages.proposals` continua `jsonb` — o
que muda é a forma do item persistido (abaixo).

Os donos do contrato já registram este delta como `(F06, planejado)`: a linha de Health guidance no HLD
§8 e as rotas, a proposta e as decisões no LLD §11.11. O commit de plano não reescreve os donos; a
implementação remove o marcador das seções que entregar, como a spec §9 pede.

Item persistido em `coach_messages.proposals` (jsonb) · alterado:

| Campo | O que descreve |
| --- | --- |
| `key` | 12 caracteres hexadecimais do SHA-256 canônico de `{ reportId, kind, sessionId, changes, generatedAt }`; estável enquanto a geração existir. |
| `reportId` | UUID do relato que originou a proposta. |
| `kind` | `session_change` nesta tarefa; `return_session` e `progression_freeze` chegam nas T04/T06. |
| `session`, `sessionId`, `planId`, `before`, `changes`, `reason` | Iguais à proposta do chat; o item sem `kind`/`reportId` continua sendo uma proposta antiga. |

### `GET /api/v1/health-guidance/reports` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Protegida; o usuário vem de `AuthSessionService.resolveUserId(req)` (sessão por cookie httpOnly). |
| Parâmetros de caminho e de consulta | `conversationId` (query, string UUID, obrigatório). Ausente ou fora do formato UUID → `400 INVALID_CONVERSATION`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Nenhum além do de sessão. |
| Resposta de sucesso | `200` com a lista de relatos da conversa, em ordem de `createdAt` crescente, cada um na forma abaixo; conversa inexistente ou de outro atleta → `200` com `[]`. |
| Cabeçalhos de resposta | Nenhum além dos padrões. |
| Erros | `400 INVALID_CONVERSATION` (ausente ou inválido); `401` sessão inválida ou ausente. |

Forma do relato (comum às duas rotas):

```
{
  id, conversationId, status, risk,
  returnSessionId, guidanceMessageId, followUpMessageId,
  question, decisions,
  followUpAskedAt, followUpAnsweredAt, createdAt
}
```

`decisions` é sempre lista (vazia quando a coluna é nula), com itens
`{ proposalKey, kind, decision, changes, reason: { proposal, athlete? }, decidedAt }`. `question` é
`null` até a T05 calcular o texto fixo; `risk` pode ser `null` só enquanto o relato não foi classificado.

### `POST /api/v1/health-guidance/reports/:reportId/proposals/:proposalKey/decision` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Protegida; o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `reportId` (UUID do relato) e `proposalKey` (chave da proposta), ambos obrigatórios. |
| Corpo da requisição | `{ decision: "applied" \| "rejected", reason?: string }`; `decision` obrigatório; `reason` opcional, até 500 caracteres, validado por DTO. |
| Cabeçalhos de entrada | Nenhum além do de sessão. |
| Resposta de sucesso | `200` com o relato atualizado, na mesma forma do `GET`. |
| Cabeçalhos de resposta | Nenhum além dos padrões. |
| Erros | `400` de entrada inválida do DTO; `400 PROPOSAL_NOT_FOUND` (chave fora da mensagem vigente ou sessão que não existe mais no plano); `400 PROPOSAL_DECIDED` (chave já decidida); `400 AGE_POLICY`/`DAY_COLLISION` com a mensagem em pt-BR da edição de sessão; `404` para relato inexistente, malformado ou de outro atleta, com mensagem em pt-BR e sem código novo (a spec §5 não define um); `401` sessão inválida ou ausente. |

O relato é buscado por `{ id: reportId, userId }`. A proposta é buscada na mensagem apontada por
`guidanceMessageId`, que precisa pertencer à conversa do relato. Aplicar `session_change` chama a edição
de sessão (LLD §8.8) e só depois anexa `applied`; rejeitar não chama a edição de sessão.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET` responde `200` com os relatos da conversa e as decisões na forma do LLD §5.1 | `CA4` e `CA5` |
| `GET` devolve `400 INVALID_CONVERSATION` para `conversationId` ausente ou inválido | `CA7` (caso de erro no spec do serviço) |
| `GET` devolve lista vazia para conversa inexistente ou de outro atleta | `CA5` |
| `POST` responde `200` com o relato atualizado ao aplicar e ao rejeitar | `CA2` e `CA3` |
| `POST` devolve `400 PROPOSAL_NOT_FOUND` para chave fora da mensagem vigente ou sessão removida | `CA4` |
| `POST` devolve `400 PROPOSAL_DECIDED` para chave já decidida | `CA4` |
| `POST` devolve `400 AGE_POLICY`/`DAY_COLLISION` sem alterar o plano nem gravar decisão | `CA2` |
| `POST` devolve `404` para relato de outro atleta, inexistente ou malformado | `CA5` |
| Item de proposta persistido com `kind`, `key`, `reportId`, `before`/`changes` e `reason` | `CA1` e `CA4` |
| Proposta antiga, sem `kind`/`reportId`, continua com o aplicar/descartar local | `CA6` |
| `401` nas duas rotas | Nenhum critério: a sessão é resolvida pelo `AuthSessionService` compartilhado, já coberto pelas demais rotas; a forma é conferida na revisão do controller. |
| `400` de validação do DTO no `POST` | Nenhum critério: é a validação de entrada padrão (`class-validator`), conferida na revisão do DTO. |
| Nenhuma tabela, coluna, índice ou FK nova | Documento: a conferência do fim da tarefa olha o diff da entidade `discomfort_reports` e da tabela `coach_messages` contra a T01 e o LLD §4.1. |

## Decisões

- **Contrato da proposta.** `ValidatedProposal` continua sem os campos de orientação; a decoração nasce
  em `src/health-guidance/guidance-proposal.ts` e devolve `GuidanceProposal` com `kind`, `key` e
  `reportId`, sem tocar no balanço semanal, que mantém a própria forma.
- **Chave.** `key` é 12 hex do SHA-256 de `{ reportId, kind, sessionId, changes, generatedAt }`, com as
  chaves do objeto ordenadas antes de serializar; `generatedAt` é o instante único da resposta e não é
  exposto. A proposta é persistida com a chave, então recarregar a conversa não muda a decisão.
- **Onde decorar.** O `CoachService` decora as propostas no fim, depois da validação e da retentativa, e
  antes de gravar a mensagem; só relato `self_care` com proposta validada recebe a decoração e atualiza
  `guidanceMessageId`. Chat sem relato continua devolvendo e persistindo `ValidatedProposal` como hoje.
- **Sessão concluída.** `ProposalValidationService.validateProposals` ganha um quarto parâmetro opcional
  de contexto (`{ requireOpenSession?: boolean }`); com ele, sessão `completed` é recusada como
  `PAST_OR_REST` mesmo sendo de hoje. Sem ele, a assinatura atual e o comportamento do chat sem relato e
  do balanço não mudam.
- **Mensagem da sessão concluída.** A recusa reusa o código `PAST_OR_REST` com o texto "Sessão [N] já foi
  concluída e não pode ser alterada. Posso ajustar só treinos futuros e não concluídos. Nada foi
  alterado." — mesma forma das demais rejeições do §11.7.
- **Fonte da decisão.** A proposta é resolvida em `guidanceMessageId` (a última mensagem do coach com
  propostas vigentes, como o LLD §4.1 descreve); proposta de mensagem antiga que não recebeu decisão
  devolve `PROPOSAL_NOT_FOUND`, e a decisão já registrada continua valendo mesmo depois de uma nova
  mensagem.
- **Aplicação.** Aplicar `session_change` chama `TrainingPlansService.updateSession(planId, sessionId,
  userId, changes)` e anexa `applied` só no sucesso; a sessão é sempre escopada pelo plano do usuário. A
  recusa de regra sobe como `BadRequestException` do §8.8, o plano não muda e a decisão não é anexada.
- **Rejeição.** Rejeitar não chama a edição de sessão e anexa `rejected` com `reason.athlete` só quando o
  atleta escreve; `reason.proposal` vem do retrato da proposta.
- **Append-only.** As decisões são anexadas com a trava `pessimistic_write` da linha do relato, como o
  balanço no LLD §11.9; duas decisões simultâneas em chaves diferentes não se sobrescrevem. A edição de
  sessão roda na sua própria transação, então a janela entre o plano e a decisão continua a mesma do
  §20 — a mesma chamada não é uma transação única.
- **Leitura por conversa.** `listReports` filtra `{ userId, conversationId }` e ordena por `createdAt`;
  não consulta a conversa antes, então conversa de outro atleta devolve `[]` sem revelar nada. O
  `conversationId` é validado como UUID no serviço, para o `400 INVALID_CONVERSATION` manter o código
  estável mesmo com o `ValidationPipe` global.
- **Relato de outro atleta.** `decideProposal` busca `{ id, userId }`; relato inexistente, malformado ou
  de outro atleta devolve `404` com a mensagem "Relato não encontrado." — sem código novo, porque a spec
  §5 não define um e o cliente lê `status` e `message`.
- **Resposta do relato.** A view devolve as colunas do §5.1, `decisions ?? []` e `question: null`; a T05
  preenche `question` quando o relato estiver `awaiting_follow_up`, sem mudar a forma.
- **Frontend do relato.** Proposta com `reportId` e `key` usa só `decideGuidanceProposal`: aplicar e
  rejeitar são uma chamada à rota de decisão, e a resposta atualiza o mapa de decisões da conversa.
  Proposta sem esses campos mantém `applySessionChange` e `Descartar` local.
- **Sem lote no relato.** O botão "Aplicar todas" continua só nas mensagens com propostas antigas; cada
  proposta do relato é decidida por vez, porque a rota de decisão registra uma chave por chamada e não
  há operação em lote que aplique plano e decisões juntos.
- **Reidratação.** Ao abrir o chat, a página busca `getGuidanceReports(conversationId)` depois das
  mensagens e mapeia `decision.proposalKey` para o cartão correspondente; falha da leitura não apaga as
  mensagens e o cartão continua com o estado local.
- **Módulo sem `CoachModule`.** `HealthGuidanceModule` registra `DiscomfortReport` e `CoachMessage`,
  importa `AiModule`, `TrainingPlansModule` e `SessionModule` e passa a declarar o controller. Não importa
  `CoachModule`: `CoachModule` já importa `HealthGuidanceModule` e o caminho inverso fecharia um ciclo sem
  uso, porque a decisão lê a mensagem pelo repositório e aplica pela edição de sessão. A linha descritiva
  da spec §3.1 é corrigida na implementação, junto da remoção do marcador `(F06, planejado)` daquela
  seção.
- **Balanço intocado.** `generateWeeklyReview` e `decideWeeklyReviewProposal` continuam só com
  `session_change` e com a chave do balanço; a forma `{ sessionId, changes, generatedAt }` não muda.
- **Códigos de regra.** `REST_SESSION` nasce do vínculo de atividade com sessão de descanso, não da
  edição de sessão; a prova de CA2 usa `AGE_POLICY` e `DAY_COLLISION`, que são as recusas que a rota de
  decisão pode receber do §8.8.

## Arquivos e interfaces

- `veltra-backend/src/health-guidance/guidance-proposal.ts` (novo): `GuidanceProposalKind =
  'session_change'`, `GuidanceProposal extends ValidatedProposal` com `key`, `reportId` e `kind`,
  `buildGuidanceProposalKey(reportId, kind, sessionId, changes, generatedAt): string` e
  `decorateGuidanceProposals(reportId, proposals, generatedAt): GuidanceProposal[]`.
- `veltra-backend/src/health-guidance/dto/list-guidance-reports.dto.ts` (novo):
  `ListGuidanceReportsDto { conversationId?: string }`, opcional e string, validado no serviço.
- `veltra-backend/src/health-guidance/dto/decide-guidance-proposal.dto.ts` (novo):
  `DecideGuidanceProposalDto { decision: 'applied' | 'rejected'; reason?: string }`, com `@IsIn` e
  `@MaxLength(500)`, como o DTO do balanço.
- `veltra-backend/src/health-guidance/health-guidance.controller.ts` (novo): `@Controller('health-guidance')`
  com `GET reports` e `POST reports/:reportId/proposals/:proposalKey/decision` (`@HttpCode(200)`),
  resolvendo o usuário por `AuthSessionService.resolveUserId(req)`.
- `veltra-backend/src/health-guidance/health-guidance.service.ts`: injeta o repositório de `CoachMessage`
  e `TrainingPlansService`; novos `decorateProposals(report, proposals, generatedAt)`,
  `recordGuidanceMessage(report, messageId)`, `listReports(userId, conversationId)`,
  `decideProposal(userId, reportId, proposalKey, decision, reason?)` e a view do relato.
- `veltra-backend/src/health-guidance/health-guidance.module.ts`: `TypeOrmModule.forFeature([DiscomfortReport,
  CoachMessage])`, imports `AiModule`, `TrainingPlansModule` e `SessionModule`, controller registrado.
- `veltra-backend/src/coach/coach.service.ts`: decora as propostas do relato antes de gravar a mensagem,
  grava `guidanceMessageId` quando há proposta validada e devolve as propostas decoradas na resposta e
  no SSE; passa `{ requireOpenSession: Boolean(report) }` à validação.
- `veltra-backend/src/coach/proposal-validation.service.ts`: quarto parâmetro opcional
  `{ requireOpenSession?: boolean }` e a recusa `PAST_OR_REST` para sessão `completed` quando ele vem
  ligado.
- `veltra-frontend/src/lib/api/health-guidance.ts` (novo): `getGuidanceReports(conversationId)` e
  `decideGuidanceProposal(reportId, proposalKey, decision, reason?)`, que devolve o relato atualizado ou
  `{ ok: false, status?, code?, message? }`, como `decideWeeklyReviewProposal`.
- `veltra-frontend/src/lib/api/types.ts`: `GuidanceReport`, `GuidanceProposal`, `GuidanceDecision` e os
  campos opcionais `key`, `reportId` e `kind` em `CoachProposal`.
- `veltra-frontend/src/app/(authenticated)/coach/chat/page.tsx`: hidrata as decisões por `proposalKey`
  ao carregar a conversa, aplica/rejeita propostas do relato pela rota de decisão, mostra a mensagem do
  servidor no cartão e mantém o aplicar/descartar local para propostas antigas.

## Testes existentes que mudam

- `veltra-backend/src/health-guidance/health-guidance.service.spec.ts`: o módulo de teste ganha os
  dublês de `CoachMessage` e `TrainingPlansService`, o dublê do repositório do relato ganha `find` e
  `manager.transaction`, e os casos novos cobrem decoração, leitura, aplicação, rejeição, erros,
  append-only e escopo.
- `veltra-backend/src/coach/proposal-validation.service.spec.ts`: nenhum caso existente muda; ganha os
  casos da sessão concluída com e sem o contexto do relato.
- `veltra-backend/src/coach/coach.service.spec.ts`: o dublê de `HealthGuidanceService` ganha
  `decorateProposals` e `recordGuidanceMessage`; o caso "expõe a proposta validada quando o relato é
  cuidado leve" passa a esperar `kind`, `key` e `reportId`, e o caso sem relato continua igual.

## Mudança de dados

Nenhuma. `discomfort_reports.decisions` e `guidanceMessageId` já existem desde a T01 e passam a ser
escritas; `coach_messages.proposals` continua `jsonb` e recebe os campos novos no item. Não há seed,
backfill nem migration (`LLD §20`).

## Documentos atualizados

Nenhum. O delta `(F06, planejado)` do HLD §8 e do LLD §11.11, §17.3, §17.4, §19.1 e §20 já foi commitado
com a spec; a implementação só remove o marcador das seções que entregar, como a spec §9 pede.
