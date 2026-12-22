# Plano da F05-T05: Atalho do balanço no dashboard

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta com revisão na semana atual, quando o dashboard consulta `latest`, então recebe essa revisão, o estado da semana atual e `hasPlan` verdadeiro, e a semana atual é disparada quando elegível. Sem revisão na semana atual, recebe a revisão persistida de maior `weekStart` e o estado atual (`waiting_anchor`, por exemplo). Sem plano e sem revisão, recebe `review: null` e `state: "no_plan"`; nada de outro atleta é devolvido.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "devolve a revisão da semana atual e dispara a geração quando elegível", "sem revisão na semana atual devolve a mais recente e o estado da semana atual", "sem plano e sem revisão devolve review nulo e no_plan" e "a revisão mais recente respeita o escopo do atleta".

### CA2

**Marca:** revisão humana

**Cenário:** Dado o dashboard com uma revisão devolvida por `latest`, quando o atleta aciona o cartão, então o navegador vai para `/training-plan?week=<weekStart>` com a semana do balanço expandida, mesmo que ela não esteja na primeira página do plano; quando a semana é passada, a lista abre com o histórico visível e a mesma semana expandida. Quem revisa confere a URL, a semana aberta e o botão de histórico.

### CA3

**Marca:** revisão humana

**Cenário:** Dada uma semana atual sem plano, quando o atleta abre o dashboard e o plano, então vê o bloco vazio em pt-BR com o caminho para criar a meta ou gerar o plano, e nenhum cartão de balanço com conteúdo inventado; quem revisa confere que as duas telas usam `currentWeek.hasPlan`/o plano da semana e não renderizam `review`.

### CA4

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa procura páginas, rotas de frontend e itens de sidebar novos, então não encontra nenhum; o cartão do dashboard e o bloco do plano tratam carregamento, vazio e erro em pt-BR, e o parâmetro `?week=` ausente, inválido ou fora dos planos volta ao foco da semana atual.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa roda `npx jest src/weekly-reviews/weekly-reviews.service.spec.ts`, `npx eslint` nos arquivos TS alterados, `npm run build` no backend e `npx tsc --noEmit` no frontend, então todos passam; o caso de `latest` está no spec do service.

## Contrato

### `GET /api/v1/weekly-reviews/latest` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário sai de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. A semana atual é resolvida no servidor (segunda a domingo, horário local). |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | O cookie de sessão. Sem `Content-Type`, porque não há body. |
| Resposta de sucesso | `200` com `{ review, weekStart, currentWeek: { weekStart, hasPlan, state } }`. `review` é a revisão da semana atual quando existe, senão a de maior `weekStart`, senão `null`, na mesma forma interna de `GET /weekly-reviews?weekStart=`; `weekStart` é a semana da revisão devolvida ou `null`; `currentWeek.state` é o estado derivado da semana atual e `hasPlan` é falso quando não há plano. A leitura da semana atual pode disparar a geração em background, mas a resposta não espera a IA. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `404 REVIEW_NOT_FOUND` só na guarda de integridade em que uma revisão persistida não encontra o plano correspondente (a FK em cascata impede em operação normal). Não há `400`: a rota não recebe entrada. |

### `weekly_reviews` · postgres · inalterada

Nenhuma coluna, índice, chave estrangeira ou restrição muda; a revisão mais recente é lida da tabela existente por `userId` e `weekStart`.

Nenhum evento é criado, alterado ou removido.

## Verificação do contrato

- `GET latest` `200` com a revisão da semana atual, `currentWeek.state` e `hasPlan = true` — CA1.
- `GET latest` `200` com a revisão de maior `weekStart` quando a semana atual ainda não tem revisão — CA1.
- `GET latest` `200` com `review: null` e `currentWeek.state = "no_plan"` — CA1.
- `GET latest` `200` sem devolver revisão de outro atleta — CA1.
- `GET latest` dispara a geração da semana atual quando elegível — CA1.
- `GET latest` `401` — não precisa de teste: usa a mesma convenção de `resolveUserId` (`LLD §5.1`), sem caminho próprio de autenticação.
- `GET latest` `404 REVIEW_NOT_FOUND` — não precisa de teste: é guarda de integridade inalcançável com a FK em cascata de `weekly_reviews.planId`; a montagem da revisão mais recente reusa a mesma visão do `GET` por semana.
- `currentWeek` alimenta o bloco de semana sem plano no dashboard e no plano — CA3; a forma do payload é conferida no fim da tarefa.
- Tabela `weekly_reviews` — sem mudança de schema; a busca por `userId` + maior `weekStart` é conferida no fim da tarefa, contra a entidade e o índice composto existente.

## Decisões

- `latest` reusa a leitura de `getForWeek` para a semana atual, em vez de repetir a elegibilidade. Motivo: CA1 exige disparar a semana atual quando elegível, e a regra de âncora, semana começada, trava e background já vive ali.
- A revisão devolvida é a da semana atual quando ela existe; senão, a persistida com maior `weekStart`, ordenada pela string ISO. Motivo: spec §5.2; a coluna é ISO de segunda-feira, então a ordem lexicográfica é cronológica e não precisa de junção.
- `currentWeek.hasPlan` é `state !== "no_plan"` e `currentWeek.state` é o estado derivado da mesma leitura. Motivo: evita uma segunda query de plano e mantém o dashboard e o plano com o mesmo vocabulário de estados.
- O `review` devolvido é o objeto interno da revisão (o mesmo de `GET /weekly-reviews?weekStart=`), com o `weekStart` da revisão também no topo. Motivo: spec §5.2 define `review` e `weekStart` separados; o topo evita abrir o objeto para o link do dashboard.
- A revisão mais recente é montada com a mesma função de visão do balanço, sem disparar geração. Motivo: só a semana atual pode gerar; uma semana passada já tem (ou não) o seu artefato.
- A rota entra no controller antes de `@Get()` e não usa `@Get(':id')`. Motivo: não há conflito de caminho, e a rota estática fica declarada junto das demais.
- O dashboard não repete o conteúdo do balanço: o cartão de descoberta mostra a semana e o estado e leva ao plano. Motivo: PRD §1 e spec §2.8 pedem descoberta, não uma segunda cópia do balanço.
- Sem revisão e com plano na semana atual, o dashboard não renderiza cartão; o estado `waiting_anchor`/`pending` continua no cartão da semana expandida. Motivo: spec §5.2 só usa `currentWeek` para o estado vazio da semana sem plano, e duplicar os estados no dashboard criaria uma segunda versão.
- Sem revisão e sem plano, o dashboard mostra o bloco vazio com dois caminhos: definir a meta (`/goal`) e abrir o plano para gerar (`/training-plan`). Motivo: CA3 pede criar ou gerar o plano; o dashboard não executa a regeneração por conta própria.
- O plano com `plans.length > 0` e sem plano na semana atual ganha um bloco vazio com "Definir meta" (`/goal`) e "Regerar plano" (o mesmo diálogo do cabeçalho). Motivo: CA3 e PRD fluxo 12, inclusive depois da data da meta; o estado de lista vazia existente continua para quem nunca teve plano.
- A página do plano lê `?week=` com `useSearchParams` dentro de um `Suspense`, como recomenda a documentação do Next.js para renderização estática em client component. Motivo: preserva o build estático sem introduzir leitura direta de `window.location`.
- O foco por `?week=` generaliza o foco atual: compara a semana por dia local, ativa o histórico quando a semana é passada e calcula a página pelo índice na lista visível; parâmetro ausente, inválido ou fora dos planos cai no foco da semana atual. Motivo: CA2 e CA4; a comparação por dia tolera ISO e `YYYY-MM-DD`.
- O link do dashboard usa `review.weekStart` com `encodeURIComponent`. Motivo: é o mesmo valor que o plano compara e evita caracteres reservados na URL.
- Nenhum componente novo em `src/components/ui`: o cartão de descoberta e o bloco vazio são usados em uma tela só cada um. Motivo: rule de frontend; componente de uma tela só sai de `ui` quando não tem uso geral.
- O HLD §8 também é atualizado, embora a tarefa cite só o LLD. Motivo: a tabela de rotas do HLD §8 é dona do contrato e a invariante 9 exige a rota nova lá; o LLD §11.9 registra o comportamento.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/weekly-reviews/weekly-reviews.controller.ts`: `@Get('latest')` antes de `@Get()`, resolvendo o usuário por `resolveUserId(req)` e chamando `getLatest`.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.ts`: nasce `getLatest(userId, now?)` devolvendo `WeeklyReviewLatestView` e os auxiliares privados de semana atual e de busca da revisão mais recente; reusa `buildViewForReview` para montar a revisão devolvida.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: casos de `latest` e ajuste do mock de `WeeklyReview` para responder à busca por `userId` com `order` sem `planId`.
- `veltra-frontend/src/lib/api/types.ts`: `WeeklyReviewLatest` com `review`, `weekStart` e `currentWeek: { weekStart, hasPlan, state }`.
- `veltra-frontend/src/lib/api/weekly-reviews.ts`: `getLatestWeeklyReview()` chamando `GET /weekly-reviews/latest`.
- `veltra-frontend/src/app/(authenticated)/dashboard/page.tsx`: estado de `latest` (carregamento, erro, recarga), cartão de descoberta com link para `/training-plan?week=<weekStart>` e bloco vazio quando a semana atual não tem plano.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: `Suspense` + `useSearchParams`, foco generalizado por semana, histórico ligado para semana passada, bloco vazio da semana atual sem plano e reuso do diálogo de regeneração.
- `veltra-frontend/src/components/ui/weekly-review-card.tsx`: sem mudança.

## Testes existentes que mudam

- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: o mock de `WeeklyReview` repository hoje só encontra por `id` ou `planId`; passa a responder também à busca por `userId` com `order: { weekStart: "DESC" }`, usada por `latest`. Os casos existentes mantêm as expectativas.
- Frontend: sem runner e sem teste existente; a prova é a revisão humana de CA2–CA4 e o `npx tsc --noEmit` de CA5.

## Mudança de dados

Nenhuma. Não há seed, backfill nem migration; a tabela `weekly_reviews` e o índice `(userId, weekStart)` já existem.

## Documentos atualizados

- `docs/hld.md`, seção "5.1 Frontend": o dashboard passa a ter o atalho para o balanço semanal mais recente.
- `docs/hld.md`, seção "6.9 Balanço semanal": item novo para `GET /weekly-reviews/latest`, o cartão de descoberta e o foco por `?week=`.
- `docs/hld.md`, seção "8 Superfície da API": `GET /weekly-reviews/latest` na linha de Weekly reviews.
- `docs/lld.md`, seção "11.9 Balanço semanal": contrato de `latest`, escolha da revisão e `currentWeek`.
- `docs/lld.md`, seção "17.3 Client HTTP": `getLatestWeeklyReview` em `weekly-reviews.ts`.
- `docs/lld.md`, seção "17.6 Páginas e dados": dashboard com `getLatestWeeklyReview`, cartão de descoberta, bloco de semana sem plano e foco por `?week=` no plano.
