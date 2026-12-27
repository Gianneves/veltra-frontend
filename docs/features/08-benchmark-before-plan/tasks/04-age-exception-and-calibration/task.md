# 04: Exceção de idade e evidência da Calibração

**Status:** em andamento

**Objetivo:** aplicar a exceção abaixo de 12 anos e a composição reduzida de 12–13 anos no ciclo de benchmark e fazer a Calibração de um Plano novo exigir duas sessões não-descanso concluídas na primeira semana, sem contar o teste pré-Plano e sem mudar o comportamento legado.

**Escopo:** entram `benchmarkDate` opcional/ignorado e `benchmarkBeforePlan = true` abaixo de 12 anos, o Plano conservador direto pelo fallback do nível e política de idade sem Melhores tempos recentes e sem Benchmark verificado, a composição de 4,5 km da Sessão de benchmark pendente entre 12 e 13 anos, a regra da Calibração de Plano novo (`benchmarkBeforePlan` verdadeiro) exigindo ≥ 2 sessões não-descanso concluídas na semana 1, o `missingEvidence`/texto ajustados para não pedir o benchmark e a preservação da regra F07 para Metas legadas (`benchmarkBeforePlan` falso). Ficam de fora criação/pareamento/geração (01–02) e remarcação/exclusão/retry (03).

**Bloqueada por:** 01 — Ciclo pendente da Sessão de benchmark; 02 — Pareamento e geração automática do Plano.

**Decisões consumidas de outras tarefas:** 01 — Ciclo pendente da Sessão de benchmark: `benchmarkDate`, `benchmarkBeforePlan`, estados e plano pendente; 02 — Pareamento e geração automática do Plano: geração do Plano após verificação, início e retry.

**LLD de origem:** §8.15 — Sessão de benchmark; §8.16 — Calibração do plano; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §13 — Health (`§13.1`, `§13.2`); §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados.

**LLD a atualizar:** §8.15 — Sessão de benchmark; §8.16 — Calibração do plano; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §13.2 — Ajustes de plano; §17.6 — Páginas e dados; §20 — Lacunas e cuidados conhecidos.

## Critérios de aceite

- [ ] **CA1** · Abaixo de 12 anos, `benchmarkDate` é opcional e ignorado; a Meta nasce com `benchmarkBeforePlan = true` e sem plano pendente, e recebe o Plano conservador direto pelo fallback conservador do nível com a política de idade, sem usar os Melhores tempos recentes e sem `threeKmVerifiedAt`; falha de geração deixa `plan_failed` para o retry previsto em 02.
- [ ] **CA2** · Entre 12 e 13 anos, o plano pendente de uma Sessão de benchmark usa a composição reduzida de 4,5 km (1 km de aquecimento + 3 km fortes + 0,5 km de desaquecimento), mantendo `plannedPace = 0`, sem pace prescrito, e a política de idade é respeitada no restante do ciclo.
- [ ] **CA3** · Na Calibração do plano de uma Meta com `benchmarkBeforePlan = true`, a evidência suficiente passa a exigir ≥ 2 sessões não-descanso concluídas na semana 1, independentemente do nível; a Sessão de benchmark feita antes do Plano não está na semana 1 e não conta; `missingEvidence` mantém o formato com `benchmarkCompleted = true` e o texto fixo ajustado pede as duas sessões do plano. Planejamento legado (`benchmarkBeforePlan = false`) mantém a regra da F07 (Benchmark da semana 1 ou ≥ 2 sessões) e não recebe benchmark retroativo.
- [ ] **CA4** · Abaixo de 12 anos o formulário de `/goal` não exige o dia da Sessão de benchmark e mostra o resultado conservador sem Benchmark verificado; entre 12 e 13 anos a sessão pendente aparece com 4,5 km; o cartão da Calibração exibe o texto ajustado em pt-BR quando faltarem as duas sessões do plano.
- [ ] **CA5** · Os specs de `plan-calibration` (helper puro), `training-plans.service`, `goals.service` e `plan-methodology` cobrem a exceção abaixo de 12, a composição 12–13, a regra nova da Calibração, a não contagem do teste pré-Plano e a regressão do legado; `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` passam.
