# Plano da F05-T06: Excluir meta remove o plano inteiro e os balanços

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dada uma meta do atleta com planos em semanas passadas e futuras, cada um com sessões e com revisão contendo conteúdo, propostas e decisões, quando o atleta exclui a meta, então uma única transação remove a meta, todos os planos com aquele `goalId`, suas sessões e suas revisões; nenhum plano da meta permanece no banco.

**Teste previsto:** unidade, `src/goals/goals.service.spec.ts` — "exclui a meta e todos os planos dela numa única transação"; unidade, `src/training-plans/training-plans.service.spec.ts` — "remove todos os planos da meta com sessões e revisões em cascata" (dublê em memória aplica as cascatas existentes do banco).

### CA2

**Marca:** teste de unidade

**Cenário:** Dada uma falha no meio da exclusão (por exemplo, na remoção dos planos), quando o atleta tenta excluir a meta, então a transação é abortada, a meta, os planos, as sessões e as revisões continuam intactos e o erro sobe em vez de ser engolido.

**Teste previsto:** unidade, `src/goals/goals.service.spec.ts` — "propaga o erro e aborta a transação sem remover nada quando a exclusão dos planos falha" (dublê de transação com retrato e rollback).

### CA3

**Marca:** teste de unidade

**Cenário:** Dada uma meta excluída com seus planos e revisões, quando o atleta consulta `GET /training-plans`, `GET /training-plans/by-week`, `GET /weekly-reviews?weekStart=`, `GET /weekly-reviews/latest` ou tenta decidir uma proposta, então nenhuma dessas operações devolve dados das semanas removidas; uma geração em background em andamento não recria revisão para o plano removido.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts` — "não devolve plano removido em findAll nem em findByWeek"; unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "sem plano removido, leitura devolve no_plan, latest retorna nulo e decisão devolve 404" e "geração em andamento não recria revisão de plano removido".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta com duas metas e outro atleta com planos da mesma meta, quando o primeiro exclui uma meta, então só a meta dele e os planos do próprio atleta com aquele `goalId` são removidos; planos de outra meta e de outro atleta permanecem. A regra de **Plano vigente** (meta `active` mais recente → planos com aquele `goalId`) identifica a meta ativa e os planos a ela pertencentes para a tarefa `07` consumir.

**Teste previsto:** unidade, `src/goals/goals.service.spec.ts` — "remove só a meta e os planos do atleta e daquela meta, preservando outra meta e outro atleta"; unidade, `src/training-plans/training-plans.service.spec.ts` — "remove só planos do usuário e da meta informados"; unidade, `src/training-plans/active-plan.spec.ts` — "resolve a meta ativa mais recente" e "considera do plano vigente só plano cujo goalId é o da meta ativa".

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere os specs de `goals`, `training-plans` e `weekly-reviews` e roda `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend, então os specs cobrem os cenários de `CA1` a `CA4` e `CA6`, e todos os comandos passam.

### CA6

**Marca:** revisão humana

**Cenário:** Dado o roteiro manual da spec §8.3, passo 13, quando o atleta exclui a meta e abre a tela de plano e o dashboard, então a tela de plano deixa de listar as semanas removidas e o dashboard não aponta balanço de semana removida; quem revisa confere as duas telas e que não há UI nova.

## Contrato

### `DELETE /api/v1/goals/:id` · alterada

Só o efeito e o erro de falha mudam; autenticação, parâmetro, corpo, resposta de sucesso e `404` de meta inexistente ou de outro atleta continuam como estão.

| Item | Antes | Depois |
| --- | --- | --- |
| Efeito | Removia a meta e tentava remover só os planos futuros; erro na remoção dos planos era engolido. | Remove, numa única transação, a meta e todos os planos com aquele `goalId` (passadas e futuras), com sessões e revisões em cascata do plano; falha em qualquer passo aborta tudo e propaga. |
| Erros | Falha na remoção dos planos era registrada no log e a rota respondia `200 { deleted: true, id }`. | Meta inexistente ou de outro atleta continua `404`; falha em qualquer passo da transação propaga erro interno (`500`) sem remoção parcial; sucesso continua `200 { deleted: true, id }`; `401` sem sessão continua. |

### Tabelas

Nenhuma tabela cria, altera ou remove coluna, tipo, índice, chave estrangeira ou restrição. A exclusão passa a usar as cascatas já existentes em `goals → milestones`, `training_sessions.planId` e `weekly_reviews.planId`; `training_plans.goalId` continua sem FK. Nenhum evento é criado, alterado ou removido.

## Verificação do contrato

- `DELETE /goals/:id` `200 { deleted: true, id }` com meta, planos, sessões e revisões removidos — CA1.
- `DELETE /goals/:id` `404` para meta inexistente ou de outro atleta, sem tocar nos demais dados — CA4.
- `DELETE /goals/:id` com falha no meio propaga o erro e não deixa remoção parcial — CA2.
- `GET /training-plans` e `GET /training-plans/by-week` não devolvem planos removidos — CA3.
- `GET /weekly-reviews?weekStart=` devolve `no_plan`, `GET /weekly-reviews/latest` não devolve a revisão removida e a decisão responde `404` — CA3.
- Geração em background em andamento não recria revisão de plano removido — CA3.
- `DELETE /goals/:id` `401` — não precisa de teste: a rota usa a mesma convenção de `resolveUserId` (`LLD §5.1`), sem caminho próprio de autenticação.
- Tabelas sem mudança de schema: a cascata de sessões e revisões a partir do plano é a restrição existente usada por CA1 e conferida nas entidades no fim da tarefa; não há migration.

## Decisões

- A transação abre em `GoalsService.delete` por `goalRepository.manager.transaction`, remove a meta com `manager.delete(Goal, { id, userId })` e chama `TrainingPlansService.deletePlansForGoal(userId, id, manager)` na mesma transação. Motivo: a meta e os planos precisam ser atômicos sem injetar uma nova dependência no módulo `goals`, e o manager já cobre as duas tabelas.
- `deleteFuturePlansForGoal` é removido e substituído por `deletePlansForGoal(userId, goalId, manager: EntityManager)`, que faz um único `delete({ userId, goalId })` em `training_plans` pelo manager, sem filtro de `weekStart`. Motivo: spec §3.1 e CA1; a meta remove semanas passadas e futuras, e a sessão e a revisão cascateiam do plano pelas FKs existentes.
- O `try/catch` que engolia o erro em `GoalsService.delete` sai; qualquer erro dentro da transação aborta e sobe. `NotFoundException` continua para `affected === 0` na meta, antes de apagar planos. Motivo: CA2 e CA4.
- A remoção da meta usa `manager.delete(Goal, { id, userId })`; como `milestones.goalId` já tem `ON DELETE CASCADE`, não há remoção manual de milestones, sessões nem revisões. Motivo: spec §2.11 e §4.1; não há FK nova nem migration.
- A regra de **Plano vigente** nasce em `src/training-plans/active-plan.ts` com `findActiveGoal(goalRepository, userId)` (meta `status = 'active'` mais recente por `createdAt DESC`, escopada por `userId`) e `planBelongsToActiveGoal(plan, activeGoal)` (`plan.goalId === activeGoal.id`; meta nula ou `goalId` nulo ficam fora). `getPattern` e `regenerateForUser` passam a reutilizar `findActiveGoal`; a `07` consome as duas funções nas leituras e rotas. Motivo: escopo da tarefa e spec §2.11; a regra fica num ponto só, sem filtrar leituras nesta tarefa.
- `findAll` e `findByWeek` não recebem filtro de plano vigente nesta tarefa; a exclusão da meta já remove os planos do banco, então as semanas excluídas deixam de aparecer. O filtro de vigência e os órfãos ocultos ficam para `07`. Motivo: escopo explícito da tarefa `06` e spec §2.11.
- `WeeklyReviewsService` não muda em produção: a geração existente relê a revisão por `planId` + `userId` antes de gravar e retorna sem salvar quando ela foi removida em cascata. O spec passa a provar essa guarda e que leitura, `latest` e decisão não devolvem revisão removida. Motivo: CA3; a exclusão transacional já remove a revisão antes da gravação.
- Não há mudança no frontend: a tela de plano e o dashboard já consultam o backend ao abrir, e o diálogo de exclusão já informa que a meta e o plano associado serão removidos. Motivo: CA6 e escopo sem UI nova.
- `docs/roadmap.md` não muda: a `F05` já está marcada como `concluída` e o status não regride; este não é o primeiro plano da funcionalidade. Motivo: regra do roadmap.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/goals/goals.service.ts`: `delete(id, userId)` passa a rodar em `goalRepository.manager.transaction`, remove a meta por `{ id, userId }` e chama `trainingPlansService.deletePlansForGoal(userId, id, manager)`; erro não é capturado.
- `veltra-backend/src/training-plans/training-plans.service.ts`: remove `deleteFuturePlansForGoal`; nasce `deletePlansForGoal(userId, goalId, manager)`; `getPattern` e `regenerateForUser` usam `findActiveGoal`.
- `veltra-backend/src/training-plans/active-plan.ts` (novo): `findActiveGoal(goalRepository, userId)` e `planBelongsToActiveGoal(plan, activeGoal)`.
- `veltra-backend/src/goals/goals.service.spec.ts` (novo): cenários de CA1, CA2 e CA4.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: cenários de CA1, CA3 e CA4 para `deletePlansForGoal` e leituras após a remoção.
- `veltra-backend/src/training-plans/active-plan.spec.ts` (novo): cenários da meta ativa e do plano vigente em CA4.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: cenários de CA3 para leitura, `latest`, decisão e geração em andamento.
- Frontend: sem arquivo alterado.

## Testes existentes que mudam

Nenhum teste existente tem a expectativa alterada. `training-plans.service.spec.ts` e `weekly-reviews.service.spec.ts` ganham casos novos; `goals.service.spec.ts` e `active-plan.spec.ts` nascem nesta tarefa.

## Mudança de dados

Nenhuma. Não há seed, backfill nem migration; planos órfãos já existentes ficam no banco e serão ocultos pela tarefa `07`, sem limpeza nesta entrega.

## Documentos atualizados

- `docs/hld.md`, seção "6.3 Geração do plano de treino": item 10 com a exclusão transacional da meta, a cascata até os balanços, a propagação do erro e os órfãos antigos apenas ocultos.
- `docs/hld.md`, seção "6.9 Balanço semanal": item 12 com a exclusão da meta encerrando o plano e os balanços e a garantia de que rotas e geração em background não os recriam.
- `docs/lld.md`, seção "4.1 Entidades e colunas": `goals` e `training_plans` registram a ausência de FK em `goalId`, a exclusão transacional e a cascata até revisões.
- `docs/lld.md`, seção "4.2 Observações de modelagem": observação da exclusão transacional, das cascatas existentes e dos planos órfãos antigos apenas ocultos.
- `docs/lld.md`, seção "9 Goals": `GoalsService.delete` em transação, com `deletePlansForGoal`, cascata e erro propagado.
- `docs/lld.md`, seção "11.9 Balanço semanal": exclusão da meta encerra revisões, rotas não devolvem os dados e geração em background não recria revisão.
- `docs/lld.md`, seção "17.6 Páginas e dados": Plano e Dashboard refletem a exclusão nas leituras existentes, sem UI nova.
- `docs/lld.md`, seção "20 Lacunas e cuidados conhecidos": planos órfãos antigos apenas ocultos e exclusão da meta apagando o histórico por desenho.
