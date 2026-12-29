# 02: Restrição de condição na geração do Plano

**Status:** a fazer

**Objetivo:** fazer o **Plano** gerado ou regenerado respeitar a restrição efetiva das **Condições de saúde** — volume, longão e teto de qualidade — e dispensar a **Sessão de benchmark** quando o teto de qualidade for zero, gerando o **Plano** conservador direto com aviso e sem perder a **Meta** ou as condições em falha.

**Escopo:** entram a leitura da restrição efetiva na geração/regeneração/caminho conservador, a aplicação dos fatores de **Volume planejado** e **Longão** e do teto de **Qualidade** com pisos da `F07` e **Política de idade**, a preservação de `race`/`rest`/`Treino de força`/`Dia único`/paces, o recálculo de `plannedWeeklyKm`, a exceção da **Sessão de benchmark** com teto zero em `POST /goals`, `PUT /goals/:id`, `POST /goals/assessment`, `POST /training-plans/regenerate`, `POST /goals/:id/retry` e no caminho pós-benchmark, com `benchmarkBeforePlan`, `benchmarkDate`, estados `active`/`plan_failed`, histórico `superseded` e falha transacional, e as asserções nos specs existentes de `training-plans` e `goals`. Ficam de fora o ajuste imediato de sessões futuras, a **Calibração do plano**, o contexto do coach, a interface e a validação de propostas/edições.

**Bloqueada por:** `01 — Condições de saúde no backend`.

**Decisões consumidas de outras tarefas:** `01 — Condições de saúde no backend`: lista fechada, restrição combinada, `benchmarkDispensed` e snapshot.

**LLD de origem:** §8.2 — Geração do plano; §8.4 — Volume e longão; §8.6 — Quantidade de qualidade e layout; §8.7 — Construção das sessões; §8.10 — Ajuste de volume por excesso; §8.15 — Sessão de benchmark; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §13.2 — Ajustes de plano; §16 — Redis e processamento assíncrono; §19.1 — Novo endpoint autenticado.

**LLD a atualizar:** §8.2 — Geração do plano; §8.4; §8.6; §8.7; §8.15; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §13.2; §20 — Lacunas e cuidados conhecidos; HLD §6.3, §6.8, §6.11, §6.13 e §9 (itens tocados).

## Critérios de aceite

- [ ] **CA1** · Com condição ativa, a geração/regeneração aplica os fatores efetivos de volume e longão e o teto de qualidade por semana, combinado pelo mais conservador; os pisos da `F07` e a **Política de idade** continuam prevalecendo quando mais restritivos, nenhuma sessão aumenta, `race`/`rest`/**Treino de força**/dia/`dayOrder`/paces são preservados e `plannedWeeklyKm` é recalculado.
- [ ] **CA2** · Qualidade excedente vira `easy` no mesmo dia sem tipo de sessão novo; teto 0 elimina sessões de qualidade; teto 1 permite no máximo uma por semana; condição metabólica reduz volume/longão e limita a uma qualidade; "outra" ou sem condição não altera o **Plano** gerado.
- [ ] **CA3** · Com `benchmarkDispensed` verdadeiro, `POST /goals`, `PUT /goals/:id`, `POST /goals/assessment`, `POST /training-plans/regenerate` e `POST /goals/:id/retry` aceitam `benchmarkDate` ausente/inválido como ignorado, não criam plano pendente nem sessão `benchmark`, geram o **Plano** conservador (`conservativeBase`, sem Melhores tempos recentes/Benchmark verificado) com a restrição por cima, deixam a **Meta** `active` com `benchmarkBeforePlan = true` e `benchmarkDate = null`, marcam planos/Metas anteriores como `superseded` no sucesso e, em falha, removem parciais, gravam `plan_failed` e preservam **Meta** e condições.
- [ ] **CA4** · Sem `benchmarkDispensed` (teto 1 ou sem restrição de qualidade), o fluxo da `F08` continua exigindo/validando `benchmarkDate` para 12 anos ou mais e a **Sessão de benchmark** antes do **Plano**; o **Plano** gerado após o **Benchmark de 3 km** verificado aplica a restrição efetiva; abaixo de 12 anos o caminho conservador existente também aplica a restrição; a trava `plan-cycle:attempt:<goalId>` e o retry preservam o comportamento da `F08` e o legado não muda.
- [ ] **CA5** · Asserções acrescentadas em `src/training-plans/training-plans.service.spec.ts`, `src/training-plans/plan-methodology.spec.ts`, `src/goals/goals.service.spec.ts` e `src/goals/goal-assessment.spec.ts` provam os cenários acima e a regressão da `F08`/`F07`; `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados e `npm run build` passam; HLD/LLD são atualizados com o as-built.
