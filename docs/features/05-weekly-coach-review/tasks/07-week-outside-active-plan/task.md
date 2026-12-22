# 07: Semana fora do plano vigente não aparece nem gera balanço

**Status:** em andamento

**Objetivo:** Só as semanas do **Plano vigente** aparecem no plano e podem gerar ou exibir balanço; semanas fora dele ficam ocultas, sem chamada de IA e sem erro, e a semana atual sem plano mostra o estado vazio com o caminho para criar ou gerar o plano.

**Escopo:** Resolver o plano vigente pela meta `active` mais recente e pelos planos com aquele `goalId` (planos com `goalId` nulo, de metas antigas ou inativas, ou sem meta ativa ficam fora); filtrar `GET /training-plans`, a resolução de semana do `GET`/`POST /weekly-reviews`, o `GET /weekly-reviews/latest` e a lista/cartão do plano. Semana fora do plano vigente devolve `no_plan` no `GET`, `400 NO_PLAN` no pedido explícito, não dispara IA nem geração e não mostra cartão nem erro; `currentWeek.hasPlan` reflete o plano vigente. Os planos órfãos já existentes ficam apenas ocultos, sem limpeza. Ficam de fora: exclusão transacional da meta (tarefa `06`), limpeza de dados antigos e rotas de edição de sessão de plano órfão.

**Bloqueada por:** 06 — Excluir meta remove o plano inteiro e os balanços.

**Decisões consumidas de outras tarefas:** 06 — Excluir meta remove o plano inteiro e os balanços: regra de **Plano vigente** e identificação dos planos da meta.

**LLD de origem:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §8.1 — Endpoints; §11.9 — Balanço semanal; §17.6 — Páginas e dados.

**LLD a atualizar:** §8.1 — `GET /training-plans` só com o plano vigente; §11.9 — plano vigente, `no_plan` e `latest`; §17.6 — lista, cartão e dashboard; §20 — órfãos ocultos.

## Critérios de aceite

- [ ] **CA1** · A regra de plano vigente é a meta `active` mais recente: só planos com o `goalId` dessa meta aparecem em `GET /training-plans` e podem exibir cartão; planos com `goalId` nulo, de metas antigas/inativas ou quando não há meta ativa ficam fora.
- [ ] **CA2** · `GET /weekly-reviews?weekStart=` para semana sem plano vigente devolve `no_plan` sem chamar IA e sem erro; `POST /weekly-reviews/generate` devolve `400 NO_PLAN` sem chamar IA; `GET /weekly-reviews/latest` ignora revisões de planos fora do plano vigente e escolhe a mais recente entre as do plano vigente, ou `null`; `currentWeek.hasPlan` reflete o plano vigente.
- [ ] **CA3** · Semana atual sem plano vigente mostra o bloco vazio com o caminho para criar ou gerar o plano; semana fora do plano não aparece na lista nem exibe cartão; órfãos já existentes no banco ficam ocultos, sem limpeza e sem geração.
- [ ] **CA4** · Planos do plano vigente — inclusive semanas passadas — continuam acessíveis com seus balanços; dados de outro atleta ou de outra meta não vazam.
- [ ] **CA5** · `training-plans.service.spec.ts` e `weekly-reviews.service.spec.ts` cobrem a regra de vigência, o `latest`, o `no_plan`/`NO_PLAN` e a ausência de chamada de IA; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
