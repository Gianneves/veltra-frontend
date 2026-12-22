# Plano da F05-T07: Semana fora do plano vigente não aparece nem gera balanço

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta com a meta `active` mais recente e planos de metas antigas, de metas inativas, com `goalId` nulo e de outro atleta, quando ele lista o plano em `GET /training-plans`, então só aparecem os planos com o `goalId` da meta ativa; sem meta ativa, a lista é vazia e nenhum desses planos aparece ou pode exibir cartão.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts` — "devolve em findAll só planos da meta ativa mais recente" e "devolve lista vazia em findAll quando não há meta ativa".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta com um plano da semana que pertence a meta antiga/inativa ou tem `goalId` nulo, ou atleta sem meta ativa, quando ele consulta `GET /weekly-reviews?weekStart=`, pede `POST /weekly-reviews/generate` ou consulta `GET /weekly-reviews/latest`, então o `GET` devolve `no_plan`, o `POST` devolve `400 NO_PLAN`, nenhum dos dois chama a IA; `latest` ignora revisões de planos fora do plano vigente, escolhe a mais recente entre as do plano vigente ou `null`, e `currentWeek.hasPlan` reflete o plano vigente.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "semana fora do plano vigente devolve no_plan no GET e NO_PLAN no POST sem chamar a IA", "sem meta ativa, leitura e pedido não usam plano órfão nem chamam a IA", "latest ignora revisões de planos fora do plano vigente e escolhe a mais recente do plano vigente" e "currentWeek.hasPlan reflete o plano vigente".

### CA3

**Marca:** revisão humana

**Cenário:** Dado o roteiro manual da spec §8.3, passo 14, com um plano órfão já no banco, quando quem revisa abre o Plano e o Dashboard, então o órfão não aparece na lista, não exibe cartão de balanço nem treino nos blocos “Esta Semana”/“Próximo Treino”, não gera balanço nem mostra erro; a semana atual sem plano vigente mostra o bloco vazio com os caminhos para criar a meta ou gerar o plano, e o registro órfão continua no banco, sem limpeza e sem UI nova.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta com planos em semanas passadas e futuras da meta ativa, com balanços já gerados, e outro atleta ou outra meta com planos na mesma semana, quando ele consulta a lista e o balanço de uma semana passada do plano vigente, então suas semanas passadas continuam acessíveis com o balanço, e dados de outro atleta ou de outra meta não aparecem na lista, no balanço, no `latest`, no hash nem nas propostas.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts` — "mantém semanas passadas do plano vigente e omite outra meta e outro atleta em findAll", "findCurrent e findByWeek devolvem somente plano do plano vigente"; unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "semana passada do plano vigente continua acessível com seu balanço sem vazar outro atleta ou meta" e "propostas e hash usam só planos da meta ativa nas semanas seguintes".

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `src/training-plans/training-plans.service.spec.ts` e `src/weekly-reviews/weekly-reviews.service.spec.ts` e roda `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados, `npm run build` no backend e `npx tsc --noEmit` no frontend, então os cenários de CA1 a CA4 estão cobertos e todos os comandos passam.

## Contrato

### `GET /api/v1/training-plans` · alterada

Só o filtro da resposta muda; autenticação, parâmetros, corpo, cabeçalhos e forma dos itens continuam como estão.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com todos os planos do usuário, inclusive de metas antigas, inativas ou com `goalId` nulo. | `200` com só os planos cujo `goalId` é o da meta `active` mais recente do usuário (plano vigente), incluindo semanas passadas e futuras dessa meta; lista vazia quando não há meta ativa. Planos com `goalId` nulo, de meta antiga/inativa ou de outro atleta ficam ocultos. |

`401` sem sessão continua como nas demais rotas protegidas (`resolveUserId`).

### `GET /api/v1/training-plans/current` · alterada

Só o filtro da resposta muda; autenticação, parâmetros, corpo, cabeçalhos e forma do plano continuam como estão.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com o plano da semana atual, independentemente de o `goalId` ser da meta ativa, de meta antiga/inativa ou nulo; `null` quando não existia plano na semana. | `200` com o plano da semana atual só quando o `goalId` é o da meta `active` mais recente do usuário; `null` sem meta ativa, com plano órfão/de meta antiga ou inativa, ou sem plano na semana. |

`401` sem sessão continua como nas demais rotas protegidas (`resolveUserId`).

### `GET /api/v1/training-plans/by-week?weekStart=` · alterada

Só o filtro da resposta muda; autenticação, parâmetro `weekStart`, corpo, cabeçalhos e forma do plano continuam como estão.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com o plano da semana pedida do usuário, independentemente do `goalId`; `null` quando não existia plano na semana. | `200` com o plano da semana pedida só quando o `goalId` é o da meta `active` mais recente do usuário; `null` sem meta ativa, com plano órfão/de meta antiga ou inativa, ou sem plano na semana. |

`401` sem sessão continua como nas demais rotas protegidas (`resolveUserId`).

### `GET /api/v1/weekly-reviews?weekStart=` · alterada

Só a resolução do plano e o disparo mudam; autenticação, validação de `weekStart`, corpo, cabeçalhos e forma da resposta continuam como estão.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com `state: "no_plan"` quando não houver plano na semana; com plano, derivava os estados e podia disparar a geração em background. | `200` com `state: "no_plan"` e `review: null` também quando o plano da semana pertence a meta antiga/inativa, tem `goalId` nulo ou não há meta ativa (plano fora do plano vigente), sem chamar a IA nem gerar erro; com plano do plano vigente, os estados e o disparo continuam como antes. |

`400 INVALID_WEEK` e `401` continuam como estão.

### `POST /api/v1/weekly-reviews/generate` · alterada

Só a resolução do plano e a recusa sem IA mudam; autenticação, validação do corpo, cabeçalhos e forma da resposta de sucesso continuam como estão.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com `state: "not_started"` em semana futura que tivesse plano, mesmo de meta antiga/inativa ou com `goalId` nulo. | `200` com `state: "not_started"` só em semana futura com plano do plano vigente; plano de meta antiga/inativa, com `goalId` nulo ou sem meta ativa não gera nem devolve visão, cai em `400 NO_PLAN`. |
| Erros | `400 NO_PLAN` só quando não existia plano na semana. | `400 NO_PLAN` também quando não há meta ativa ou o plano da semana está fora do plano vigente, sem chamar a IA; `400 INVALID_WEEK` e `401` continuam como estão. |

### `GET /api/v1/weekly-reviews/latest` · alterada

Só a escolha da revisão e o estado da semana atual mudam; autenticação, ausência de parâmetros/corpo, cabeçalhos e forma da resposta continuam como estão.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com a revisão da semana atual quando existia; senão a revisão persistida de maior `weekStart` do atleta; senão `null`. `currentWeek.hasPlan` era falso só sem plano na semana atual. | `200` com a revisão da semana atual quando ela existe e o plano é do plano vigente; senão a revisão persistida de maior `weekStart` entre planos do plano vigente; senão `null`. Revisões de planos fora do plano vigente são ignoradas; `currentWeek.hasPlan` reflete o plano vigente e o disparo da semana atual só ocorre quando ela tem plano do plano vigente. |

`404 REVIEW_NOT_FOUND` na guarda de integridade e `401` continuam como estão.

### Tabelas

Nenhuma tabela cria, altera ou remove coluna, tipo, índice, chave estrangeira ou restrição. `training_plans` e `weekly_reviews` continuam como estão; os planos órfãos permanecem no banco e são apenas ocultados na leitura. Nenhum evento é criado, alterado ou removido.

## Verificação do contrato

- `GET /training-plans` `200` só com planos da meta ativa mais recente; lista vazia sem meta ativa; órfãos, metas antigas/inativas e outro atleta fora — CA1 e CA4.
- `GET /training-plans/current` e `GET /training-plans/by-week?weekStart=` `200` com plano do plano vigente e `null` para plano órfão/de meta antiga/inativa ou sem meta ativa — CA3 e CA4.
- `GET /weekly-reviews?weekStart=` `200` com `state: "no_plan"` e sem IA para semana sem plano do plano vigente, inclusive com plano órfão no banco — CA2.
- `GET /weekly-reviews?weekStart=` `200` com semana passada do plano vigente e seu balanço, sem vazar outro atleta/meta — CA4.
- `POST /weekly-reviews/generate` `400 NO_PLAN` sem IA para semana sem plano do plano vigente, inclusive em semana futura com plano órfão, e para atleta sem meta ativa — CA2.
- `GET /weekly-reviews/latest` `200` ignora revisões de planos fora do plano vigente, escolhe a mais recente do plano vigente ou `null` e reflete o plano vigente em `currentWeek.hasPlan` — CA2 e CA4.
- `GET /training-plans`, `GET /training-plans/current`, `GET /training-plans/by-week?weekStart=`, `GET /weekly-reviews?weekStart=`, `POST /weekly-reviews/generate` e `GET /weekly-reviews/latest` `401`: não precisa de teste novo; usam a mesma convenção de `resolveUserId` (`LLD §5.1`), sem caminho próprio de autenticação.
- `GET /weekly-reviews?weekStart=` e `POST /weekly-reviews/generate` `400 INVALID_WEEK`: não muda; já coberto pelos casos existentes de `weekly-reviews.service.spec.ts`.
- `GET /weekly-reviews/latest` `404 REVIEW_NOT_FOUND`: não muda; é guarda de integridade inalcançável com a FK em cascata, coberta pelo caminho existente.
- Tabelas sem mudança de schema: `training_plans` e `weekly_reviews` são conferidas nas entidades e no índice `(userId, weekStart)` existentes no fim da tarefa; não há migration.
- Ocultar órfão sem limpeza, sem cartão e com bloco vazio de semana atual no Plano e no Dashboard — CA3.

## Decisões

- A regra de plano vigente reutiliza `findActiveGoal` e `planBelongsToActiveGoal` de `src/training-plans/active-plan.ts`, nascidas na tarefa `06`; a tarefa `07` não duplica a consulta nem o critério de pertencimento. Motivo: spec §2.11 e decisão compartilhada da spec §7.
- `findAll`, `findCurrent` e `findByWeek` resolvem a meta `active` mais recente antes de consultar os planos: `findAll` devolve `[]` sem meta ativa e filtra por `{ userId, goalId }`; `findCurrent` e `findByWeek` devolvem `null` quando não há meta ativa ou o plano da semana não tem aquele `goalId`, preservando semanas passadas e futuras da meta e mantendo a normalização e o backfill só sobre planos filtrados. Motivo: CA1, CA3 e CA4 e roteiro §8.3 passo 14; um plano órfão não deve aparecer na lista nem no Dashboard, nem disparar anotação ou balanço.
- `WeeklyReviewsService` resolve a meta ativa no `resolvePlan` e busca o plano por `userId` + `weekStart` + `goalId` da meta ativa; sem meta ativa ou com só plano fora do plano vigente, o `GET` devolve `no_plan` e o `POST` devolve `400 NO_PLAN` antes de qualquer verificação de semana futura ou chamada de IA. Motivo: CA2 e spec §2.11.
- `findLatestReview` considera só revisões cujos planos pertencem à meta ativa; `getLatest` continua usando `getForWeek` para a semana atual, então `currentWeek.hasPlan` passa a refletir o plano vigente. Motivo: CA2 e spec §5.2.
- O contexto do balanço (`collectInput`/`nextWeeksFor`) também restringe as semanas seguintes a planos com o `goalId` da meta ativa, para hash e propostas não usarem semanas fora do plano vigente. Motivo: CA4 e spec §2.11; evita propor mudança em plano órfão.
- `decideProposal` não muda nesta tarefa: continua escopado por `reviewId` + `userId` e a UI não expõe revisões fora do plano vigente. Motivo: escopo da tarefa enumera `GET`/`POST` por semana, `latest` e lista/cartão; a rota de decisão não é citada.
- O estado de lista vazia do Plano passa a usar o mesmo bloco vazio de semana sem plano, com os caminhos para definir a meta (`/goal`) e regerar o plano (diálogo existente), sem página, componente ou item de sidebar novo. Motivo: CA3; quando os planos órfãos ficam ocultos, a lista filtrada pode ficar vazia mesmo com meta ativa, e o estado antigo só oferecia "Definir Meta".
- `docs/roadmap.md` não muda: a `F05` já está marcada como `concluída` e o status não regride; não é o primeiro plano de tarefa da funcionalidade. Motivo: regra do roadmap e consistência com a tarefa `06`.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/training-plans/training-plans.service.ts`: `findAll(userId)` resolve a meta ativa com `findActiveGoal` e devolve só planos com aquele `goalId` (ou `[]` sem meta ativa); `findCurrent(userId)` e `findByWeek(userId, weekStart)` aplicam o mesmo `goalId` e devolvem `null` sem plano vigente na semana; normalização e backfill ficam sobre planos filtrados.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.ts`: `findPlan`/`resolvePlan` usam a meta ativa e filtram o plano por `goalId`; `getForWeek` devolve `no_plan`; `generateForWeek` devolve `400 NO_PLAN` sem IA; `findLatestReview` filtra revisões do plano vigente; `nextWeeksFor` filtra as semanas seguintes pela meta ativa; reutiliza `findActiveGoal` de `active-plan.ts`; `decideProposal` inalterado.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: cenários de CA1 e CA4 para `findAll`, `findCurrent` e `findByWeek` e ajuste dos mocks de leitura/backfill/exclusão.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: cenários de CA2 e CA4 para `no_plan`/`NO_PLAN` sem IA, `latest`, `currentWeek.hasPlan`, semana passada acessível e semanas seguintes filtradas; ajuste dos fixtures/mocks para o plano vigente.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: estado vazio da lista filtrada reaproveita o bloco de semana sem plano com "Definir meta" e "Regerar plano", usando o diálogo de regeneração existente. Sem arquivo novo no frontend.

## Testes existentes que mudam

- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: os mocks de `leitura de plano` (`readMocks`) e de `exclusão de planos da meta` (`createCascadeMocks`) passam a fornecer `goalRepository.findOne` com a meta ativa e os planos ganham `goalId` correspondente; os testes existentes de `findAll`, `findCurrent` e `findByWeek` em leitura, backfill e exclusão mantêm o comportamento, agora sob o filtro do plano vigente. O teste "não devolve plano removido em findAll nem em findByWeek" continua igual na expectativa.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: `plan`, `previousPlan` e `nextPlan` ganham `goalId` da meta ativa; `goalRepository.findOne` deixa de retornar `null` por padrão e passa a resolver a meta ativa; os mocks de `planRepository.findOne` e do repositório de revisões passam a respeitar o filtro de `goalId` e a busca da revisão mais recente entre os planos da meta; casos que simulam ausência de plano ou de meta ativa sobrescrevem o mock explicitamente.
- Frontend: não há runner nem teste existente; a prova é a revisão humana de CA3 e o `npx tsc --noEmit` de CA5.

## Mudança de dados

Nenhuma. Não há seed, backfill nem migration; planos e revisões órfãos já existentes continuam no banco, apenas ocultos pelo plano vigente.

## Documentos atualizados

- `GLOSSARY.md`, verbete "Plano vigente": vocabulário do plano associado à meta ativa mais recente.
- `docs/features/05-weekly-coach-review/prd.md`, seções 1, 3, 4, 5, 6 e 8: regra do plano vigente, semana fora dele sem balanço nem geração, exclusão da meta e decisão sobre órfãos.
- `docs/features/05-weekly-coach-review/spec.md`, seções 2.11, 3.1, 4.1, 5, 7, 8.2–8.4 e 9: plano vigente, `no_plan`/`NO_PLAN`, `latest`, exclusão transacional da meta, roteiros e lacunas.
- `docs/hld.md`, seção "6.3 Geração do plano de treino": leitura de plano só dispara backfill para plano vigente.
- `docs/hld.md`, seção "6.9 Balanço semanal": itens 1–3 e 11–12 passam a registrar o plano vigente, o `no_plan`/`NO_PLAN` sem IA, o `latest` filtrado, o `currentWeek.hasPlan` vigente, os órfãos ocultos em `GET /training-plans`, `current` e `by-week`, sem limpeza.
- `docs/lld.md`, seção "8.1 Endpoints": `GET /training-plans`, `GET /training-plans/current` e `GET /training-plans/by-week` só com planos da meta `active` mais recente; as três leituras resolvem a meta, devolvem vazio/`null` sem meta ativa e mantêm órfãos ocultos.
- `docs/lld.md`, seção "11.9 Balanço semanal": regra de plano vigente, resolução do plano no `GET`/`POST`, `no_plan`/`400 NO_PLAN` sem IA, `latest` só com revisões do plano vigente, `currentWeek.hasPlan` e semanas seguintes filtradas.
- `docs/lld.md`, seção "17.6 Páginas e dados": lista do Plano filtrada pelo plano vigente, cartão oculto em `no_plan`/`not_started`, bloco vazio da semana atual com criar meta e gerar plano inclusive com lista vazia, Dashboard com `latest`/`currentWeek.hasPlan` e `current`/`by-week` do plano vigente, sem treino órfão.
- `docs/lld.md`, seção "20 Lacunas e cuidados conhecidos": planos órfãos antigos ocultos pelo plano vigente, fora de `GET /training-plans`, do balanço e do `latest`, sem limpeza nesta entrega.
