# Plano da F05-T01: Validação de propostas compartilhada

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado o chat do coach com uma proposta bruta para uma sessão futura do atleta, quando o coach a valida depois da extração, então ela continua aceita ou recusada com o mesmo código (`INVALID_SESSION`, `PAST_OR_REST`, `OUT_OF_RANGE`, `AGE_CAP`, `EMPTY_CHANGES`, `MALFORMED`, `DAY_COLLISION`) e a mesma mensagem em pt-BR do comportamento anterior.

**Teste previsto:** unidade, `src/coach/coach.service.spec.ts` — casos já existentes "accepts a cautious proposal for a future session", "drops proposals with aggressive changes", "activates future rest sessions and still blocks past ones", "rejects proposals for past sessions or other users", "allows day swaps but rejects intra-batch day collisions", "rejects moves to days already occupied in the plan" e "rejects unknown session numbers with chat-ready message"; mais `src/coach/proposal-validation.service.spec.ts`, "devolve cada código de rejeição com a mensagem do chat", que cobre os sete códigos, inclusive `AGE_CAP`, `EMPTY_CHANGES` e `MALFORMED`, que o spec do chat não exercita hoje.

### CA2

**Marca:** teste de unidade

**Cenário:** Dado o mapa `número → sessionId` montado pelo contexto de quem chama, quando o serviço de validação é injetado e recebe as propostas brutas, então devolve propostas validadas e rejeições com a mesma forma do chat, sem depender do `CoachService`; a revisão do `coach.module.ts` confirma que o módulo `coach` exporta o serviço para o balanço semanal.

**Teste previsto:** unidade, `src/coach/proposal-validation.service.spec.ts` — "valida propostas com o mapa de sessões montado pelo contexto" (aceita uma proposta de sessão futura chamando o serviço direto, fora do chat).

### CA3

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa roda `npx jest src/coach/coach.service.spec.ts`, `npx eslint` nos arquivos tocados e `npm run build`, então os três passam, e o diff do `coach.service.spec.ts` só acrescenta a injeção do novo provider ao `TestingModule`, sem alterar nenhuma expectativa.

### CA4

**Marca:** revisão humana

**Cenário:** Dado o `coach.service.ts` e o `proposal-validation.service.ts` depois da extração, quando quem revisa procura as constantes de limite, as mensagens de rejeição e os helpers de validação, então elas existem só no serviço compartilhado; o `CoachService` apenas delega, e os limites continuam ±25% de distância, ±10% de pace e 300 caracteres de nota.

## Contrato

O contrato não muda.

## Verificação do contrato

Não se aplica: a tarefa não cria, muda nem remove rota, evento ou tabela. CA1 e CA3 provam que o comportamento observável do chat e a compilação seguem iguais.

## Decisões

- A extração move `validateProposals`, `validateSingleProposal`, `rejectDayCollisions`, as constantes `MAX_DISTANCE_CHANGE`, `MAX_PACE_CHANGE` e `MAX_NOTES_LENGTH` e as dependências de `TrainingSession` e `AthleteProfileService` para o serviço novo, sem reescrever texto de código nem de mensagem. Motivo: CA4 e spec §2.6.
- O método público é `validateProposals(userId, rawProposals, proposalSessions: Map<number, string>)` e devolve `{ proposals, rejections }`; o mapa é o que o `buildContext` do chat já monta e o que o contexto do balanço montará em `02`. Motivo: CA2 e spec §2.6.
- `ValidatedProposal`, `ProposalRejection` e `ProposalRejectionCode` passam a morar em `proposal-validation.service.ts`, e o `coach.service.ts` os reexporta, para o contrato da proposta continuar saindo do módulo `coach` com uma cópia só. Motivo: spec §7 (o contrato da proposta nasce nesta tarefa e é consumido pela `04`).
- O dedupe de rejeições da retentativa (LLD §11.6) e o `MALFORMED` de bloco vazio continuam no `CoachService`; o serviço compartilhado valida só a lista recebida. Motivo: retentativa é comportamento do chat, não regra de proposta.
- O `CoachModule` registra `ProposalValidationService` em `providers` e `exports`, e o `CoachService` o injeta por construtor. Motivo: CA2 e consumo pelo `WeeklyReviewsModule` (spec §3.1).
- O status da `F05` no `docs/roadmap.md` passa a `em andamento` no commit de plano, por ser o primeiro plano da funcionalidade. Motivo: regra do roadmap.
- `src/coach/proposal-validation.service.spec.ts` nasce como quinto ponto de teste, embora a spec §8.1 liste quatro. Motivo: é o único ponto que chama o serviço direto com o mapa (prova CA2) e cobre `AGE_CAP`, `EMPTY_CHANGES` e `MALFORMED`, ausentes do spec do chat.

## Arquivos e interfaces

- `src/coach/proposal-validation.service.ts` (novo): `@Injectable() ProposalValidationService`, com `validateProposals(userId, rawProposals, proposalSessions)` público e `validateSingleProposal`/`rejectDayCollisions` privados; exporta `ValidatedProposal`, `ProposalRejection` e `ProposalRejectionCode`.
- `src/coach/coach.service.ts`: perde os métodos e constantes de validação, injeta `ProposalValidationService`, delega em `streamMessage` e `retryProposalBlock` e reexporta os três tipos.
- `src/coach/coach.module.ts`: `providers` e `exports` ganham `ProposalValidationService`.
- `src/coach/coach.service.spec.ts`: `TestingModule` ganha o provider real.
- `src/coach/proposal-validation.service.spec.ts` (novo): spec direto do serviço.
- `docs/lld.md`: §11.7.

## Testes existentes que mudam

- `src/coach/coach.service.spec.ts`: só a composição do `TestingModule` muda, com `ProposalValidationService` real usando os mocks de `TrainingSession` e `AthleteProfileService` que já estão no arquivo; nenhuma expectativa muda.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, seção "11.7 Validação": registra o `ProposalValidationService` em `src/coach/proposal-validation.service.ts`, injetável e exportado pelo `CoachModule`, o método que recebe `userId`, propostas brutas e o mapa `número → sessionId` do contexto, e que códigos, mensagens e limites não mudam para o chat e passam a valer para o balanço.
