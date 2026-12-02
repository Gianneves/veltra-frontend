# Plano da F05-T03: Ciclo de vida do balanço

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um balanço parcial com `inputHash` gravado, quando chega uma atividade, muda o pareamento, edita-se uma sessão, ajusta-se o volume, muda-se a meta, o perfil ou uma sessão de uma das semanas seguintes, então o hash do insumo muda e a leitura seguinte regera a mesma revisão; quando nada muda entre duas leituras, então a IA não é chamada de novo.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "regera a mesma revisão quando uma atividade nova muda o hash" e "não chama a IA de novo quando o insumo não mudou"; unidade, `src/weekly-reviews/weekly-review-context.spec.ts` — "muda o hash com sessão, meta, perfil ou semana seguinte".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta com plano na semana atual, antes do longão, quando ele pede o balanço, então a mesma revisão nasce ou é atualizada como parcial, sem tratar as sessões ainda pendentes como perdidas; quando pede uma semana futura, então recebe `not_started` sem gerar; quando pede uma semana sem plano, então recebe `400 NO_PLAN`. No roteiro manual da spec §8.3, passo 2, o cartão oferece o pedido e mostra o balanço parcial depois da geração.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "pedido explícito antes da âncora cria a mesma revisão parcial", "pedido explícito em semana futura devolve not_started sem chamar a IA" e "pedido explícito sem plano devolve NO_PLAN"; roteiro manual, spec §8.3 passo 2, para o botão do cartão.

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um balanço parcial de uma semana que terminou, quando o atleta lê a semana pela primeira vez depois de `weekEnd`, então a geração produz o `final` e grava `finalizedAt`; quando lê de novo, então não há nova chamada de IA; quando uma atividade de corrida chega depois do retrato, então ela entra nas métricas e em `lateActivities` com a nota em pt-BR, sem alterar `content`, `proposals` ou `decisions`. No roteiro manual da spec §8.3, passos 4 e 5, o texto final não muda e a nota aparece no cartão.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "finaliza na primeira leitura depois do fim da semana e não chama a IA de novo" e "atividade fora do retrato aparece em lateActivities sem reescrever o conteúdo"; roteiro manual, spec §8.3 passos 4 e 5, para o estado final e a nota no cartão.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado que a geração falhou, quando a leitura acontece antes da trava, então a revisão continua `failed` sem nova chamada; quando acontece depois dos 60 s, então a mesma revisão volta a `pending` e pode gerar de novo; com o Redis fora, então a geração segue sem trava e a linha única do plano não é duplicada. No roteiro manual da spec §8.3, passo 10, o cartão mostra a mensagem em pt-BR e o botão de nova tentativa.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "falha permite nova tentativa só depois da trava", "com Redis fora a geração segue sem trava" (caso existente) e "com Redis fora, duas leituras concorrentes mantêm uma revisão por plano"; roteiro manual, spec §8.3 passo 10, para a mensagem e o botão.

### CA5

**Marca:** teste de unidade

**Cenário:** Dada uma revisão `final` de um plano, quando a âncora é desfeita ou a semana é editada, então a leitura continua `final`, o texto não muda e nenhuma IA é chamada; uma revisão `partial` existente também não volta a `waiting_anchor`.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "não regride de final para parcial quando a âncora é desfeita ou a semana é editada".

### CA6

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa roda `npx jest src/weekly-reviews src/ai/ai.service.spec.ts`, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend, então todos passam, e `weekly-reviews.service.spec.ts` cobre os cenários de `CA1` a `CA5` e `CA7`.

### CA7

**Marca:** teste de unidade

**Cenário:** Dado um pedido explícito de balanço com `weekStart` ausente, com formato inválido ou com uma data que não é segunda-feira, quando a rota é chamada, então a resposta é `400 INVALID_WEEK` e nenhuma geração de IA começa.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "pedido explícito recusa weekStart ausente, inválido ou que não é segunda-feira sem chamar a IA".

## Contrato

### `POST /api/v1/weekly-reviews/generate` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário sai de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | `weekStart`: string obrigatória, ISO da segunda-feira (`YYYY-MM-DD` ou ISO completo), normalizada para 00:00 local em `toISOString()`. A ausência, o formato inválido ou outro dia da semana são recusados pelo service com `INVALID_WEEK`. |
| Cabeçalhos de entrada | `Content-Type: application/json` e o cookie de sessão. |
| Resposta de sucesso | `200` com a mesma forma do `GET /weekly-reviews?weekStart=` descrito abaixo: `{ weekStart, state, anchor, review }`. A resposta chega antes da IA; quando o pedido inicia uma geração, `state` é `pending` e `review` mantém o conteúdo anterior, se houver. Semana futura devolve `state: "not_started"` e `review: null`; revisão final devolve `state: "final"` sem gerar. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 INVALID_WEEK` para `weekStart` ausente, inválido ou que não é segunda-feira; `400 NO_PLAN` para semana sem plano; `401` sem sessão válida. |

### `GET /api/v1/weekly-reviews?weekStart=` · alterada

Só a resposta de sucesso muda; autenticação, parâmetros, corpo, cabeçalhos e erros continuam como na `F05-T02`.

| Item | Antes | Depois |
| --- | --- | --- |
| `state` | Nunca `final`; uma revisão gerada ficava sempre `partial`. | Pode ser `final` depois de `weekEnd`; `failed` volta a `pending` e gera de novo depois da trava de 60 s. |
| Corpo de `review.finalizedAt` | Sempre `null`. | Preenchido na primeira finalização bem-sucedida; depois disso não muda. |
| Corpo de `review.lateActivities` | Sempre `null`. | `{ count, note }` quando uma corrida da semana chega depois do retrato da finalização; `null` antes do final ou sem atraso. A `note` é em pt-BR. |
| Efeito da leitura | Só disparava a geração quando não existia revisão. | Também regera a mesma revisão quando o `inputHash` muda, quando a semana termina e a revisão ainda não é `final`, e quando uma revisão `failed` já passou da trava. Duas leituras com o mesmo insumo não chamam a IA; `partial` e `final` continuam com o mesmo `id`. |

O restante da forma (`weekStart`, `anchor`, `review.id`, `status`, `generatedAt`, `content`, `metrics`, `proposals`, `decisions`) não muda.

### Tabelas

Nenhuma tabela muda. `weekly_reviews` já nasceu na `F05-T02` com `inputHash`, `finalizedAt` e `includedActivityIds`; esta tarefa passa a usá-las com a forma existente (colunas, índices e FK em cascata continuam iguais). Nenhum evento é criado, alterado ou removido.

## Verificação do contrato

- `POST` `200` com `state: "pending"` e a mesma revisão `partial` depois da geração — CA2.
- `POST` `200` com `state: "not_started"` em semana futura, sem gerar — CA2.
- `POST` `400 NO_PLAN` em semana sem plano — CA2.
- `POST` `400 INVALID_WEEK` para `weekStart` ausente, inválido ou não segunda — CA7.
- `POST` `200` com `state: "final"` sem chamar a IA em revisão final — CA5.
- `POST` `401` — não precisa de teste: a rota usa a mesma convenção de `resolveUserId` (`LLD §5.1`), sem caminho próprio de autenticação.
- `GET` `200` com a revisão regerada quando o hash muda e sem chamada com o mesmo insumo — CA1.
- `GET` `200` com `state: "final"` e `finalizedAt` na primeira leitura depois de `weekEnd`, sem chamada na segunda — CA3.
- `GET` `200` com `lateActivities` e a nota em pt-BR quando a corrida chega depois do retrato — CA3.
- `GET` `200` com `failed` antes da trava e `pending`/`partial` depois dela — CA4.
- `GET` `200` mantendo `final` depois de desfazer a âncora ou editar a semana — CA5.
- `GET` `400 INVALID_WEEK` — já provado pelo caso existente da CA7 da `F05-T02`; a validação de data não muda nesta tarefa.
- `GET` `401` — mesma convenção da rota autenticada, sem caminho próprio.
- Tabela `weekly_reviews` — forma já conferida na `F05-T02`; nenhuma coluna, índice ou restrição muda nesta tarefa.

## Decisões

- O hash de insumo é calculado na leitura pela mesma função pura da geração e comparado com `inputHash`; ele cobre plano, sessões, atividades de corrida da semana, meta, perfil, conquistas e até três semanas seguintes. As semanas seguintes entram no hash mesmo sem alimentarem o prompt nesta tarefa porque a `F05-T04` as consome nas propostas e a CA1 exige que a mudança delas invalide o balanço. Motivo: spec §2.2 e §7 ("o hash nasce em `02` e é consumido por `03` e `04`").
- A atualização por hash só vale para revisão `partial`; `final` não é recalculado. Motivo: spec §2.3 e ADR-0004 congelam texto e propostas no final, e a CA5 impede a regressão.
- Quando a leitura atualiza uma revisão, ela grava `pending` antes do disparo e preserva `content`, `proposals` e `decisions` anteriores até a geração terminar. Motivo: spec §2.3 ("o conteúdo anterior continua na resposta").
- A primeira leitura depois de `weekEnd` dispara uma finalização mesmo com o hash inalterado; `finalizedAt` e `includedActivityIds` só são gravados quando essa geração termina com sucesso. Motivo: o texto final precisa refletir a semana inteira, e um `failed` não pode marcar a revisão como congelada.
- `lateActivities` é a diferença entre as corridas da semana lidas agora e `includedActivityIds`; só existe quando o retrato está gravado. A nota é `1 atividade chegou depois da finalização e entrou nos números.` ou `N atividades chegaram depois da finalização e entraram nos números.` Motivo: as métricas são sempre recalculadas, mas o texto e as decisões não podem ser reescritos.
- Uma revisão `failed` só volta a `pending` depois de 60 s desde a última tentativa, a mesma janela da chave `weekly-review:attempt:<planId>`; o pedido explícito respeita a mesma trava. Motivo: CA4 e spec §6.1 ("a trava de 60 s limita tentativas repetidas").
- `POST /weekly-reviews/generate` responde `200` (não `201`), porque pode devolver uma revisão já existente, uma final ou um `not_started` sem criar nada. O controller declara `@HttpCode(200)`.
- O pedido explícito procura o plano antes de checar semana futura: semana sem plano devolve `NO_PLAN` mesmo que seja futura, como o `GET` dá precedência a `no_plan`. Motivo: sem plano não há o que gerar, e a CA2 separa plano ausente de semana futura com plano.
- O pedido explícito em revisão `final` devolve a revisão congelada sem chamar a IA; em revisão `pending`, devolve o andamento sem disparar outra geração. Motivo: spec §2.3 e o final é terminal.
- O cartão mostra a ação em `waiting_anchor` ("Pedir balanço"), `partial` ("Atualizar balanço") e `failed` ("Tentar novamente"); em `pending` e `final` não há ação de geração. Motivo: PRD §3 fluxo 4 permite pedir o balanço a qualquer momento da semana, e o final não é reescrito.
- A contagem de atraso considera só corridas dentro da janela `[weekStart, weekEnd)` e usa o snapshot da finalização; atividade de outra semana nunca entra. Motivo: `LLD §14` e CA3.
- **CA7** entra na tarefa para provar o erro de entrada do `POST /weekly-reviews/generate`: `weekStart` ausente, inválido ou que não é segunda-feira devolve `400 INVALID_WEEK` e não dispara IA. Motivo: o contrato da rota nova pede o erro de entrada, e a validação de data é o mesmo caminho do `GET`, agora exercitado pela rota nova.

## Arquivos e interfaces

- `src/weekly-reviews/weekly-review-context.ts`: `WeeklyReviewHashInput` ganha `nextWeeks?: WeeklyReviewHashWeek[]`; o hash passa a serializar as semanas seguintes e a ordem das sessões delas; nasce `buildWeeklyReviewLateActivities(activities, includedActivityIds)` com `{ count, note } | null`.
- `src/weekly-reviews/weekly-reviews.service.ts`: `getForWeek(userId, weekStart, now?)` ganha a comparação de hash, a finalização depois de `weekEnd` e a nota de atraso; nasce `generateForWeek(userId, weekStart, now?)` (pedido explícito); privados `buildView`, `collectInput`, `currentInputHash`, `nextWeeksFor`, `markPending` e `isRetryAllowed`.
- `src/weekly-reviews/weekly-reviews.controller.ts`: `POST generate` com `@HttpCode(200)`, corpo validado e usuário por `AuthSessionService`.
- `src/weekly-reviews/dto/generate-weekly-review.dto.ts` (novo): `weekStart?: string` opcional no DTO; a validade fica no service para devolver `INVALID_WEEK`, como no `GET`.
- `src/weekly-reviews/weekly-reviews.service.spec.ts`: casos de CA1 a CA5 e CA7.
- `src/weekly-reviews/weekly-review-context.spec.ts`: caso de sensibilidade do hash a sessão, meta, perfil e semana seguinte.
- `veltra-frontend/src/lib/api/weekly-reviews.ts`: `generateWeeklyReview(weekStart): Promise<WeeklyReviewView>` via `api.post`.
- `veltra-frontend/src/components/ui/weekly-review-card.tsx`: ações de pedir, atualizar e tentar de novo, com erro do servidor em pt-BR; mostra `review.lateActivities.note`; reinicia o polling quando o pedido devolve `pending`.
- `veltra-frontend/src/lib/api/types.ts`: sem mudança; `WeeklyReview.lateActivities` já existe.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: sem mudança; o cartão continua sendo o ponto de pedido da semana expandida.

## Testes existentes que mudam

Nenhum cenário existente muda de expectativa. Os casos do serviço continuam válidos com o hash calculado na leitura, e `nextWeeks` é opcional no hash para não alterar o caso existente do construtor puro. O cartão passa a exibir a ação de nova tentativa no estado `failed`; não há teste de frontend.

## Mudança de dados

Nenhuma. `inputHash`, `finalizedAt` e `includedActivityIds` já existem; não há seed, backfill nem migration. Revisões parciais antigas sem `inputHash` são regeradas na primeira leitura, porque o hash atual difere de `null`.

## Documentos atualizados

- `docs/lld.md`, seção "11.9 Balanço semanal": `POST /weekly-reviews/generate`; ciclo de vida por hash, finalização, `finalizedAt`, retrato de `includedActivityIds`, `lateActivities`, nova tentativa de `failed` e proibição de regressão de `final`.
- `docs/lld.md`, seção "16 Redis e processamento assíncrono": a chave `weekly-review:attempt` também separa as tentativas de uma revisão `failed`, com a janela de 60 s.
- `docs/lld.md`, seção "20 Lacunas e cuidados conhecidos": o balanço nasce, atualiza e finaliza na leitura ou no pedido explícito; a finalização depende da primeira leitura depois do domingo e a atividade que chega antes dela entra no retrato sem nota.
- `docs/lld.md`, seção "17.6 Páginas e dados": o cartão do Plano usa `generateWeeklyReview` para pedir o balanço sob demanda.
- `docs/hld.md`, seção "6.9 Balanço semanal": hash, pedido explícito, finalização com `finalizedAt` e retrato, nota de atraso e nova tentativa de `failed`.
- `docs/hld.md`, seção "8 Superfície da API": `POST /weekly-reviews/generate` na linha de Weekly reviews.
- `docs/hld.md`, seção "11 Limitações e dívidas conhecidas": o balanço nasce, atualiza e finaliza na leitura ou no pedido explícito, e a finalização depende da primeira leitura depois do domingo.
- `docs/design-system.md`, seção "Componentes": `weekly-review-card` com `final`, a nota de atraso e as ações de pedir o balanço e tentar de novo.
