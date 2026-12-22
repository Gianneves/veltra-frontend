# Plano da F05-T04: Propostas e decisões do balanço

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um plano na semana avaliada e planos nas três semanas seguintes, quando o contexto de propostas é montado, então só as sessões futuras dessas três semanas recebem número sequencial; a semana avaliada, as semanas e os dias passados ficam de fora, o descanso é numerado para ativação e o treino que vira descanso é o alvo numerado. O balanço persiste no máximo 5 propostas validadas.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-review-context.spec.ts` — "numera só as sessões futuras das três semanas seguintes, com descanso para ativação e treino para desativação"; unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "persiste no máximo cinco propostas validadas e descarta as demais".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um lote de propostas brutas com sessão passada, ativação de descanso incompleta, fora da faixa, acima da idade, vazia, repetida/malformada ou com colisão de dia, quando o balanço valida com o mapa das semanas seguintes, então cada uma volta com o código e a mensagem do chat e não aparece em `proposals`; a proposta válida é aceita e persistida.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "não persiste a proposta recusada e mantém as válidas"; unidade, `src/coach/proposal-validation.service.spec.ts` — "devolve cada código de rejeição com a mensagem do chat" (caso existente) e "aceita mudança de dia/notas em descanso como o chat" (caso novo, que prova a regra compartilhada sem filtro do balanço).

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um balanço com proposta válida, quando o atleta aplica, então o cliente chama o `PUT` da sessão alvo e, só depois do sucesso, chama a decisão `applied`, que registra o retrato da proposta; se o `PUT` recusa, a mensagem em pt-BR aparece no cartão e `decisions` não muda. No roteiro manual da spec §8.3, passo 9, a mudança aparece na semana seguinte e a recusa do servidor é legível.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "registra applied na proposta e devolve a revisão atualizada"; roteiro manual, spec §8.3 passo 9, para a ordem `PUT` → decisão e a mensagem de recusa.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um balanço com proposta, quando o atleta rejeita com motivo, então a decisão `rejected` é anexada com o motivo da proposta e, quando houver, o motivo escrito por ele, sem tocar no plano; decisão em revisão de outro atleta devolve `404`; chave inexistente ou já decidida devolve `400 PROPOSAL_NOT_FOUND` ou `400 PROPOSAL_DECIDED`.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "rejeita com o motivo da proposta e o motivo do atleta sem tocar no plano", "decisão em revisão de outro atleta devolve 404" e "chave inexistente ou já decidida devolve 400".

### CA5

**Marca:** teste de unidade

**Cenário:** Dada uma revisão parcial com decisões, quando as propostas são regeradas, então as propostas vigentes são substituídas e `decisions` continua; na revisão final, as propostas ficam congeladas e uma decisão nova continua sendo aceita.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "atualizar as propostas não apaga decisões anteriores" e "revisão final mantém as propostas congeladas e aceita decisão".

### CA6

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa abre o chat e o balanço, então o chat usa o cartão extraído com o mesmo diff, botões e mensagens de antes, e o balanço usa o mesmo cartão, mostrando o motivo da recusa do servidor.

**Teste previsto:** roteiro manual, spec §8.3 passo 12 para o chat e passo 9 para o balanço.

### CA7

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa roda `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend, então todos passam.

## Contrato

### `POST /api/v1/weekly-reviews/:reviewId/proposals/:proposalKey/decision` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário sai de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | `reviewId`: UUID da revisão, obrigatório. `proposalKey`: chave hexadecimal curta da proposta (12 caracteres), obrigatória. |
| Corpo da requisição | `decision`: obrigatório, `"applied"` ou `"rejected"`. `reason`: string opcional, até 500 caracteres, com o motivo do atleta na rejeição. |
| Cabeçalhos de entrada | `Content-Type: application/json` e o cookie de sessão. |
| Resposta de sucesso | `200` com a mesma forma do `GET /weekly-reviews?weekStart=`: `{ weekStart, state, anchor, review }`. A revisão volta com a decisão acrescentada em `decisions` e as propostas vigentes em `proposals`; nada no plano muda. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida para `decision` ausente/fora do enum ou `reason` acima de 500 (DTO, `ValidationPipe` global); `400 PROPOSAL_NOT_FOUND` para chave que não existe na revisão vigente; `400 PROPOSAL_DECIDED` para chave que já recebeu decisão; `404` para revisão inexistente, malformada ou de outro atleta; `401` sem sessão válida. |

### `GET /api/v1/weekly-reviews?weekStart=` · alterada

Só o conteúdo de `review.proposals` e `review.decisions` muda; autenticação, parâmetros, estado e o resto da resposta continuam como na `F05-T03`.

| Item | Antes | Depois |
| --- | --- | --- |
| `review.proposals` | Sempre `[]`. | Até 5 propostas validadas `{ key, sessionId, planId, weekStart, before, changes, reason }`, das sessões futuras das três semanas seguintes. A `key` é o hash hexadecimal curto de `sessionId`, `changes` e `generatedAt`. |
| `review.decisions` | Sempre `[]`. | Lista append-only de `{ proposalKey, sessionId, planId, weekStart, changes, decision, reason: { proposal, athlete? }, decidedAt }`; o retrato preserva a proposta mesmo depois de uma regeneração. |
| Efeito da geração | Não gerava propostas. | Prompt e parser passam a devolver `proposals[]`; o service valida com `ProposalValidationService`, grava as aceitas e substitui as propostas vigentes sem tocar em `decisions`. Revisão `final` mantém as propostas congeladas. |

### `POST /api/v1/weekly-reviews/generate` · alterada

A resposta passa a trazer `proposals` e `decisions` preenchidos como no `GET`; parâmetros, autenticação, estados e erros não mudam.

### `weekly_reviews` · postgres · alterada

Só o conteúdo das colunas JSONB muda; nenhuma coluna, tipo, índice, chave estrangeira ou restrição é criada ou removida.

- `proposals`: até 5 itens `{ key, sessionId, planId, weekStart, before, changes, reason }`; `key` é hexadecimal curto e `weekStart` é o ISO da semana de destino.
- `decisions`: lista append-only `{ proposalKey, sessionId, planId, weekStart, changes, decision, reason: { proposal, athlete? }, decidedAt }`; a geração nunca reescreve a lista.
- Nenhum evento é criado, alterado ou removido.

## Verificação do contrato

- `POST` `200` com decisão `applied` e `decisions` atualizado — CA3.
- `POST` `200` com decisão `rejected`, motivo da proposta e motivo do atleta — CA4.
- `POST` `404` para revisão de outro atleta, inexistente ou com id malformado — CA4.
- `POST` `400 PROPOSAL_NOT_FOUND` — CA4.
- `POST` `400 PROPOSAL_DECIDED` — CA4.
- `POST` `400` de entrada inválida (`decision` fora do enum ou `reason` acima de 500) — não precisa de teste: o DTO usa o `ValidationPipe` global (`whitelist`/`forbidNonWhitelisted`, `LLD §2`) e não tem regra de domínio própria.
- `POST` `401` — não precisa de teste: a rota usa a mesma convenção de `resolveUserId` (`LLD §5.1`), sem caminho próprio de autenticação.
- `GET` e `POST generate` `200` com até 5 propostas validadas das semanas seguintes — CA1 e CA2.
- `GET` e `POST generate` `200` com `decisions` preservado quando as propostas são regeradas — CA5.
- `GET` e `POST generate` `200` com propostas congeladas e decisão aceita na revisão `final` — CA5.
- Tabela `weekly_reviews` — sem mudança de schema; a forma das colunas JSONB é conferida no fim da tarefa, na entidade e nos tipos. A geração não reescreve `decisions`; a prova é CA5.

## Decisões

- O contexto de propostas usa só as três semanas seguintes à avaliada, na ordem de `weekStart` e `dayOrder`. A semana avaliada não entra, e sessões com data anterior a hoje não recebem número, mesmo que estejam entre as três seguintes. Motivo: spec §2.6 e CA1; uma proposta para sessão passada seria recusada pela própria validação.
- O número da proposta é o índice da sessão no contexto das semanas seguintes e é o mesmo mapa `número → sessionId` que o `ProposalValidationService` já recebe. Motivo: spec §2.6 e `LLD §11.7`; evita uma segunda regra de numeração.
- O parser limita a 5 propostas, como o chat (`MAX_COACH_PROPOSALS`), e o service também não persiste mais que 5. Motivo: spec §2.6 e CA1.
- A proposta persistida tem a forma `{ key, sessionId, planId, weekStart, before, changes, reason }`, sem o número do prompt. Motivo: spec §5.1; o número só existe no contexto da geração.
- A `key` é os 12 primeiros caracteres hexadecimais do SHA-256 de `{ sessionId, changes, generatedAt }`, sobre JSON canônico. Motivo: spec §5.1 pede hash curto, seguro para URL e estável enquanto a proposta existir; 12 caracteres cabem na rota e a colisão é desprezível para até 5 itens.
- A validação é a mesma do chat, chamada com o mapa das semanas seguintes. Proposta recusada é descartada e registrada só no log, com o código e a mensagem do serviço compartilhado; não entra em `proposals` e não ganha campo novo na resposta. Quando o parser marca o bloco como malformado, o service registra a rejeição `MALFORMED` com a mesma mensagem do chat e também não persiste. Motivo: spec §5.1 não tem `rejections` no balanço, e CA2 exige que a recusa use a regra do chat sem aparecer como aplicável.
- A decisão guarda `reason: { proposal, athlete? }`: o motivo da proposta sempre, o do atleta só quando ele escrever. Motivo: CA4 exige os dois motivos, e o campo `reason` da spec §5.1 é o único lugar para eles; a forma é definida no LLD.
- A decisão é append-only e a geração nunca escreve `decisions`: ela atualiza `content`, `proposals`, `status` e timestamps, e mantém a lista carregada. Motivo: spec §2.3 e CA5; regenerar troca as propostas vigentes, não o histórico.
- A rota de decisão devolve a mesma visão do `GET`, montada sem disparar geração. Motivo: o cartão atualiza estado, métricas e decisões numa resposta só; a decisão não muda o hash de insumo e não deve provocar uma chamada de IA.
- A ordem dos erros é: revisão não encontrada por `id` + `userId` → `404`; chave já em `decisions` → `PROPOSAL_DECIDED`; chave fora de `proposals` → `PROPOSAL_NOT_FOUND`. Motivo: CA4 separa revisão alheia, chave inexistente e chave já decidida, e uma chave antiga só no histórico continua sendo uma proposta já decidida.
- Aplicar continua sendo uma sequência do cliente: `PUT /training-plans/:planId/sessions/:sessionId` e, só no sucesso, a decisão `applied`. O servidor da decisão não altera sessão. Motivo: spec §2.6 e escopo da tarefa; o endpoint próprio de aplicação ficou de fora. A falha da segunda chamada deixa o plano alterado sem histórico, a lacuna já registrada na spec §9.
- No cartão, as ações de aplicar e rejeitar só aparecem em revisão `partial` ou `final`; em `pending` e `failed` as propostas ficam visíveis, mas sem ação. Motivo: CA5 nomeia esses dois estados, e decidir durante uma geração usaria uma proposta que está sendo substituída.
- O cartão de proposta extraído recebe só os campos de exibição (`before`, `changes`, `reason`) e callbacks; o chat mantém `Descartar` local, e o balanço usa `Rejeitar` com motivo opcional. Motivo: CA6 exige o mesmo cartão e o mesmo comportamento do chat, sem acoplar o componente aos ids de cada tela.
- O motivo da rejeição é limitado a 500 caracteres no DTO, como o teto de `notes` da edição de sessão. Motivo: `LLD §8.8` e o DTO existente; mantém o corpo limitado sem inventar uma regra de domínio.
- O `reviewId` malformado é tratado como revisão não encontrada (`404`). Motivo: a rota é escopada por `id` + `userId`; um id que não é UUID não pode identificar revisão de ninguém e não deve virar erro de banco (`22P02`).
- O descanso entra no contexto numerado para ativação; uma mudança de dia/notas que não o ative segue a validação compartilhada e pode ser aceita como no chat. A proposta que transforma um treino em descanso numera o treino; o descanso é o resultado, não a sessão alvo. Motivo: mantém a validação literalmente compartilhada, evita um filtro só do balanço e preserva a edição de dia do plano.

## Arquivos e interfaces

- `src/weekly-reviews/weekly-review-context.ts`: tipos `WeeklyReviewProposal`, `WeeklyReviewDecision`, `WeeklyReviewProposalTarget`; nascem `buildWeeklyReviewProposalTargets(nextWeeks, now)` (numeração e mapas `byNumber`/`bySessionId`) e `buildWeeklyReviewProposalKey(sessionId, changes, generatedAt)`; `buildWeeklyReviewContext` passa a receber `proposalTargets` e serializa `proximasSemanas`.
- `src/weekly-reviews/entities/weekly-review.entity.ts`: `proposals` e `decisions` passam a ser tipados com `WeeklyReviewProposal[]` e `WeeklyReviewDecision[]`; schema inalterado.
- `src/weekly-reviews/weekly-reviews.service.ts`: `WeeklyReviewView.review.proposals/decisions` tipados; a geração coleta as semanas seguintes, valida as propostas, calcula `key`/`weekStart` e persiste; nasce `decideProposal(userId, reviewId, proposalKey, decision, reason?, now?)`; privado que monta a visão sem disparar geração.
- `src/weekly-reviews/weekly-reviews.controller.ts`: `POST :reviewId/proposals/:proposalKey/decision` com `@HttpCode(200)`.
- `src/weekly-reviews/dto/decide-proposal.dto.ts` (novo): `decision` no enum `applied|rejected`, `reason?` com `@MaxLength(500)`.
- `src/weekly-reviews/weekly-reviews.module.ts`: importa `CoachModule` para injetar `ProposalValidationService`.
- `src/ai/ai.service.ts`: `generateWeeklyReview` devolve `{ content, proposals, malformedProposals } | null`; o prompt do balanço ganha o bloco `proposals[]` e as regras das semanas seguintes; `parseWeeklyReview` reusa `sanitizeChanges`/`parseProposalItem` e limita a 5.
- `src/coach/proposal-validation.service.ts`: sem mudança de regra, código ou mensagem; exporta a constante com a mensagem do bloco malformado do chat, que o `CoachService` e o balanço passam a reusar.
- `src/coach/coach.service.ts`: usa a constante da mensagem de bloco malformado em vez de repetir o texto; comportamento e contrato iguais.
- `veltra-frontend/src/lib/api/types.ts`: `WeeklyReviewProposal`, `WeeklyReviewDecision` e `WeeklyReview.proposals/decisions` tipados.
- `veltra-frontend/src/lib/api/weekly-reviews.ts`: `decideWeeklyReviewProposal(reviewId, proposalKey, decision, reason?)`, devolvendo a visão atualizada ou `{ ok, status?, code?, message? }` no erro.
- `veltra-frontend/src/components/ui/proposal-card.tsx` (novo): diff, ações, estados `applied`/`discarded`/`rejected`/`error` e motivo opcional de rejeição; recebe só `before`, `changes`, `reason` e callbacks.
- `veltra-frontend/src/app/(authenticated)/coach/chat/page.tsx`: passa a importar o cartão extraído; o fluxo, os textos e o descarte local não mudam.
- `veltra-frontend/src/components/ui/weekly-review-card.tsx`: lista `review.proposals`, aplica via `applySessionChange`, registra a decisão, rejeita com motivo opcional, mostra decisões já tomadas e a mensagem do servidor.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: sem mudança; o cartão já é renderizado na semana expandida.

## Testes existentes que mudam

- `src/ai/ai.service.spec.ts`: os casos do balanço semanal passam a esperar `{ content, proposals, malformedProposals }`; ganham casos de propostas válidas, limite de 5 e `proposals` malformadas sem derrubar o texto.
- `src/weekly-reviews/weekly-reviews.service.spec.ts`: o mock de `AiService.generateWeeklyReview` passa a devolver o resultado com `proposals`; o módulo de teste ganha `ProposalValidationService`. Os casos existentes continuam iguais no comportamento observável.
- `src/weekly-reviews/weekly-review-context.spec.ts`: `proposalTargets` é opcional em `buildWeeklyReviewContext`, então os casos existentes não mudam; os novos casos cobrem a numeração.
- `src/coach/coach.service.spec.ts`: sem mudança de expectativa; a validação compartilhada não muda.
- `src/coach/proposal-validation.service.spec.ts`: nenhum caso existente muda; nasce "aceita mudança de dia/notas em descanso como o chat", que prova a decisão aprovada sem filtro próprio do balanço.
- Frontend: sem runner, sem teste existente.

## Mudança de dados

Nenhuma. Não há seed, backfill nem migration; `proposals` e `decisions` já existem e revisões antigas com lista vazia ou nula continuam válidas.

## Documentos atualizados

- `docs/features/05-weekly-coach-review/spec.md`, seções "2.6 Propostas de sessão para as semanas seguintes, com a validação do coach" e "8.2 Cenários de unidade": o descanso entra numerado para ativação e "proposta de descanso" passa a significar ativação incompleta; uma mudança de dia/notas que não ative o descanso segue a validação do chat.
- `docs/hld.md`, seção "6.9 Balanço semanal": propostas para as três semanas seguintes, validação compartilhada, decisão `applied`/`rejected` e histórico append-only.
- `docs/hld.md`, seção "8 Superfície da API": `POST /weekly-reviews/:reviewId/proposals/:proposalKey/decision` na linha de Weekly reviews.
- `docs/lld.md`, seção "4.1 Entidades e colunas": forma de `weekly_reviews.proposals` e `weekly_reviews.decisions`.
- `docs/lld.md`, seção "4.2 Observações de modelagem": `decisions` append-only, substituição das propostas na geração e `key` derivada de `generatedAt`.
- `docs/lld.md`, seção "11.7 Validação": a mensagem do bloco malformado passa a ser uma constante compartilhada pelo chat e pelo balanço.
- `docs/lld.md`, seção "11.9 Balanço semanal": contexto e numeração das semanas seguintes, prompt/parser de propostas, validação compartilhada, `key`, persistência, rota de decisão, erros, resposta e sequência `PUT` → `applied`.
- `docs/lld.md`, seção "17.3 Client HTTP": `decideWeeklyReviewProposal` em `weekly-reviews.ts`.
- `docs/lld.md`, seção "17.4 Chat do coach": o chat usa o `proposal-card` extraído sem mudar o fluxo.
- `docs/lld.md`, seção "17.5 Design system": `proposal-card` compartilhado e `weekly-review-card` com propostas e decisões.
- `docs/lld.md`, seção "17.6 Páginas e dados": a página do Plano passa a registrar decisão pelo cartão.
- `docs/lld.md`, seção "20 Lacunas e cuidados conhecidos": aplicação não atômica (`PUT` + decisão) e proposta que envelhece entre a geração e o clique.
- `docs/design-system.md`, seção "Componentes": `proposal-card` e o papel de propostas/decisões no `weekly-review-card`.
