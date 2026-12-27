# 01: Ciclo pendente da Sessão de benchmark

**Status:** em andamento

**Objetivo:** criar a Meta nova com o dia da Sessão de benchmark, sem tempo de 3 km declarado, deixá-la em espera com a Sessão de benchmark visível como treino pendente e sem gerar o Plano completo, preservando o Plano anterior fora da leitura de Plano vigente.

**Escopo:** entram `goals.benchmarkDate`, `goals.benchmarkBeforePlan` e os estados `pending_benchmark`/`benchmark_failed`/`plan_failed`/`superseded`, `training_plans.kind` e `training_plans.supersededAt`, a validação de `benchmarkDate` na criação da Meta, a remoção do tempo de 3 km declarado da criação e da Avaliação do coach, o plano pendente de uma única sessão `benchmark` com composição adulta (6,5 km), `plannedPace = 0` e notas por esforço em pt-BR, a leitura filtrada de planos na espera, a trava `plan-cycle:attempt:<goalId>` para iniciar o ciclo, o formulário `/goal` com o dia e sem 3 km e `/training-plan` mostrando a sessão pendente e o aviso de espera. Ficam de fora o pareamento/geração após o teste (02), remarcar/editar/regenerar/excluir/retry (03) e a exceção de idade/Calibração (04).

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §4.1 — Entidades e colunas (`goals`, `training_plans`); §4.2 — Observações de modelagem; §8.1 — Endpoints; §8.15 — Sessão de benchmark (composição); §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §13.2 — Ajustes de plano; §16 — Redis; §17.3 — Client HTTP; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado.

**LLD a atualizar:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §8.1 — Endpoints; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §16 — Redis; §17.3 — Client HTTP; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado; §20 — Lacunas e cuidados conhecidos (remover o marcador `(F08, planejado)` do escopo e registrar o as-built do ciclo).

## Critérios de aceite

- [ ] **CA1** · A Meta ganha `benchmarkDate` (varchar nullable) e `benchmarkBeforePlan` (boolean default falso), aceita os estados `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded`, e o plano ganha `kind` (`plan`/`benchmark`, default `plan`) e `supersededAt`; Metas e planos existentes mantêm os valores legados.
- [ ] **CA2** · `POST /goals` não exige mais `threeKmTime` e exige `benchmarkDate` para atleta de 12 anos ou mais, validando hoje ou futuro e anterior à `targetDate` no fuso local; ausência, formato inválido, data passada ou igual/posterior à meta devolve `400 INVALID_BENCHMARK_DATE` sem criar Meta, plano ou sessão. A Avaliação do coach não emite `BENCHMARK_INCONSISTENT` e devolve `declaredBenchmark: null` no fluxo novo, mantendo tempo-alvo, maior corrida declarada e dias de treino.
- [ ] **CA3** · Ao criar a Meta válida, ela nasce em `pending_benchmark` com `benchmarkBeforePlan = true`; o backend cria um plano pendente `kind = "benchmark"` com uma única sessão `type = "benchmark"` no `weekStart`/dia escolhidos, `plannedPace = 0`, distância de 6,5 km (2 km + 3 km fortes + 1,5 km) e notas com os blocos e a orientação por esforço em pt-BR, sem pace prescrito; nenhum Plano completo é gerado e o início do ciclo respeita a trava `plan-cycle:attempt:<goalId>` (`SET NX`, 60 s, liberada ao fim, tolerante a Redis fora).
- [ ] **CA4** · Enquanto a Meta corrente está em `pending_benchmark`, `GET /training-plans`, `/current` e `/by-week` devolvem apenas o plano pendente, `findActiveGoal` devolve `null` e planos `superseded` ficam ocultos; a Meta/Plano anteriores não ficam `superseded` nesse momento. Na interface, `/goal` troca o campo de 3 km pelo dia da Sessão de benchmark com validação em pt-BR e `/training-plan` exibe a sessão pendente e o aviso "Seu Plano será gerado depois que você concluir e parear a Sessão de benchmark.".
- [ ] **CA5** · Os specs de `goals.service`, `goal-assessment` e `training-plans.service` cobrem validação do dia, estados/colunas, plano pendente de uma sessão, leitura filtrada e Avaliação sem Benchmark declarado; `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` passam.
