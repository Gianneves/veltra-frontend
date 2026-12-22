# 06: Excluir meta remove o plano inteiro e os balanços

**Status:** em andamento

**Objetivo:** Quando o atleta exclui a **Meta**, o plano associado — semanas passadas e futuras — e todos os balanços, propostas e decisões dessas semanas deixam de existir, sem deixar semanas órfãs.

**Escopo:** A exclusão da meta passa a remover, numa única transação, a meta e todos os planos com aquele `goalId` (passados e futuros), com suas sessões e revisões (conteúdo, propostas e decisões) em cascata do plano; falha em qualquer passo aborta a exclusão e propaga o erro, sem remoção parcial. A regra de **Plano vigente** (meta `active` mais recente → planos com esse `goalId`) e a identificação dos planos da meta são estabelecidas aqui para a tarefa `07` consumir. Não há FK nova, mudança de schema nem migration. Ficam de fora: ocultar planos órfãos já existentes e filtrar leituras/rotas pelo plano vigente (tarefa `07`), além de UI nova.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §4.1 — Entidades e colunas (`goals`, `training_plans`, `training_sessions`, `weekly_reviews`); §4.2 — Observações de modelagem; §9 — Goals; §11.9 — Balanço semanal.

**LLD a atualizar:** §4.1 e §4.2 — exclusão transacional e cascata até as revisões; §9 — `GoalsService.delete`; §11.9 — exclusão da meta encerra as revisões; §17.6 — Meta/Plano; §20 — órfãos antigos apenas ocultos.

## Critérios de aceite

- [ ] **CA1** · Excluir a meta remove, numa única transação, a meta, todos os planos com aquele `goalId` (passados e futuros), suas sessões e suas revisões com conteúdo, propostas e decisões; nenhum plano da meta permanece no banco.
- [ ] **CA2** · Se a remoção falhar no meio, a exclusão é abortada e meta, planos, sessões e revisões continuam intactos; o erro sobe em vez de ser engolido.
- [ ] **CA3** · Depois da exclusão, `GET /training-plans`, `GET /training-plans/by-week`, `GET /weekly-reviews?weekStart=`, `GET /weekly-reviews/latest` e a decisão de proposta não devolvem mais dados daquelas semanas; geração em background em andamento não recria revisão para plano removido.
- [ ] **CA4** · A exclusão só alcança a meta e os planos do próprio atleta; planos de outra meta ou de outro atleta permanecem.
- [ ] **CA5** · `goals.service.spec.ts` (ou spec de serviço equivalente) e `training-plans.service.spec.ts` cobrem os cenários acima; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
- [ ] **CA6** · A tela de plano deixa de listar as semanas removidas e o dashboard não aponta balanço de semana removida, conforme o roteiro manual da spec.
