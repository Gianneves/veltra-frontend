# 03: Remarcar, regenerar e restaurar a Meta em espera

**Status:** em andamento

**Objetivo:** permitir remarcar a Sessão de benchmark sem duplicar, editar a Meta ativa ou regenerar explicitamente iniciando um novo ciclo com novo dia, excluir a Meta nova em espera devolvendo a Meta/Plano anteriores e expor falha/retry da geração da Sessão de benchmark.

**Escopo:** entram editar/remarcar Meta em espera mantendo a mesma sessão pendente, a validação do novo dia inclusive depois de o dia anterior passar, o novo ciclo ao editar Meta `active` ou chamar `POST /training-plans/regenerate` com `{ benchmarkDate }`, a preservação do Plano anterior como histórico `superseded` na regeneração da mesma Meta, a exclusão da Meta nova em espera com restauração da Meta/Plano anteriores, a falha de geração da Sessão de benchmark (`benchmark_failed`) e o retry dela em `POST /goals/:id/retry`, a remarcação pela edição da sessão pendente e o diálogo de "Regerar plano" com o dia no frontend. Ficam de fora a criação inicial (01), o pareamento/geração do Plano após o teste (02) e a exceção de idade/Calibração (04).

**Bloqueada por:** 01 — Ciclo pendente da Sessão de benchmark; 02 — Pareamento e geração automática do Plano.

**Decisões consumidas de outras tarefas:** 01 — Ciclo pendente da Sessão de benchmark: `benchmarkDate`, estados do ciclo, plano pendente de uma sessão e `supersededAt`; 02 — Pareamento e geração automática do Plano: contrato de `POST /goals/:id/retry`, comportamento de `plan_failed` e trava `plan-cycle:attempt:<goalId>`.

**LLD de origem:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §8.1 — Endpoints; §8.8 — Edição de sessão; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §13.2 — Ajustes de plano; §16 — Redis; §17.3 — Client HTTP; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado.

**LLD a atualizar:** §8.1 — Endpoints; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §16 — Redis; §17.3 — Client HTTP; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado; §20 — Lacunas e cuidados conhecidos.

## Critérios de aceite

- [ ] **CA1** · Editar uma Meta em `pending_benchmark` mantém a mesma sessão pendente (`planId`/sessão), sem duplicar; quando `benchmarkDate` muda para data válida (hoje/futuro, antes da `targetDate`, inclusive se o dia anterior já passou), o dia da sessão e o `benchmarkDate` são remarcados; alterar só o dia pela edição da sessão pendente também remarca `benchmarkDate` com a mesma validação, e alterar outros campos da sessão não revalida o dia já escolhido.
- [ ] **CA2** · Editar uma Meta `active` ou chamar `POST /training-plans/regenerate` exige `benchmarkDate` válido, inicia novo ciclo em `pending_benchmark`/plano pendente de uma sessão, marca os planos `plan` do ciclo anterior da mesma Meta com `supersededAt` preservando-os como histórico e não restaura o Plano anterior sozinho. Criar uma Meta nova mantém a Meta/Plano anteriores intactos; excluir a Meta nova antes do teste remove só a Meta nova e o plano pendente, e a Meta anterior volta a ser corrente/vigente.
- [ ] **CA3** · Falha ao gerar a Sessão de benchmark persiste a Meta em `benchmark_failed` sem perder os dados; o mesmo `POST /goals/:id/retry` resolve `benchmark_failed` recriando o plano pendente, devolve a Meta no estado resultante e, em nova falha, mantém `benchmark_failed` com a Meta devolvida; `GOAL_NOT_FOUND` e `GOAL_NOT_RETRYABLE` mantêm o contrato de 02. O início de ciclo/retry respeita a trava `plan-cycle:attempt:<goalId>` e o comportamento de trava ocupada.
- [ ] **CA4** · No frontend, o diálogo de "Regerar plano" pede o dia da Sessão de benchmark e envia `benchmarkDate`, exibe erro em pt-BR para dia inválido/ausente sem criar sessão, `/training-plan` mostra o erro de geração da Sessão de benchmark com "Tentar novamente" e recarrega Meta/planos após retry, regeneração ou exclusão.
- [ ] **CA5** · Os specs de `GoalsService` e `TrainingPlansService` cobrem remarcação sem duplicar, novo ciclo e histórico, exclusão/restauração, `benchmark_failed`/retry e escopo por usuário; `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` passam.
