# Roteiro manual — F08-T03

> Registro da revisão humana do CA4 e do documento do CA5 e do roteiro manual derivado da
> [spec §8.3](../../spec.md), itens 3, 4 e 8, mais a falha/retry da Sessão de benchmark.
> Ambiente: frontend e backend locais, com uma conta de atleta de 12 anos ou mais; para a falha/retry,
> simular falha na geração do plano pendente no serviço/mock.

## CA4 — revisão do diff

- `veltra-frontend/src/lib/api/training.ts`: `regeneratePlan(benchmarkDate)` envia
  `{ benchmarkDate }` em `POST /training-plans/regenerate` e devolve `RegeneratePlanResult`
  (`{ ok, regenerated?, weeks?, reason?, code?, message? }`), propagando `code`/`message` do
  servidor em pt-BR quando a recusa de regra volta da API.
- `veltra-frontend/src/lib/format.ts`: `parseDateInput`, `formatDateInput`, `shiftDateInput` e
  `validateBenchmarkDateInput` centralizam parsing, formatação e mensagens em pt-BR para o dia da
  Sessão de benchmark, reutilizados por `/goal` e `/training-plan`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: o diálogo "Regerar plano" pede
  o dia da Sessão de benchmark (`type="date"`, mínimo hoje e máximo o dia anterior à data alvo),
  valida ausência/data inválida localmente em pt-BR antes de chamar a API (sem criar sessão), envia
  `benchmarkDate`, mantém o diálogo aberto com o erro do servidor em pt-BR e, no sucesso, fecha e
  recarrega Meta e planos (`refresh`). Em `benchmark_failed`, oculta "Semana sem plano" e exibe
  "Não consegui gerar sua Sessão de benchmark agora. Sua Meta está salva; tente novamente." com
  "Tentar novamente" chamando `retryGoal` e recarregando Meta e planos (inclusive quando o retry
  mantém `benchmark_failed`); em `plan_failed`, o texto fixo anterior e o retry são preservados. O
  retry/pareamento também recarrega Meta/planos.
- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: na edição de Meta `pending_benchmark`, o
  dia salvo não é revalidado localmente quando não mudou (mesmo se já passou), alinhado ao servidor;
  escolher outro dia continua validando; após exclusão, `handleDeleted` relê `getGoals()` e mostra a
  Meta anterior restaurada (ou o formulário vazio se não houver outra). Nenhuma página, componente,
  item de sidebar ou runner novo; tokens `surface-*`/`on-surface*`/`primary*`/`error*` reutilizados.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 3, 4 e 8, e falha/retry da Sessão de benchmark

3. Abrir o diálogo "Regerar plano" em `/training-plan` sem dia ou com data inválida (passada, igual
   ou posterior à data alvo).
   - Esperado: erro em pt-BR no diálogo, sem chamar `POST /training-plans/regenerate` e sem criar
     sessão; com dia válido, envia `benchmarkDate`, a Meta passa a `pending_benchmark` com o novo
     plano pendente de uma única sessão, os planos `plan` da mesma Meta ficam `supersededAt` e o
     Plano anterior não volta sozinho; no sucesso o diálogo fecha e Meta/planos são recarregados.
4. Editar a Meta em `pending_benchmark` sem mudar o dia e depois mudar o dia (inclusive se o dia
   anterior já passou).
   - Esperado: a mesma sessão pendente (`planId`/sessão) continua sem duplicar; mudar para dia
     válido remarca o plano/sessão para o novo dia e persiste `benchmarkDate`; data inválida
     devolve `400 INVALID_BENCHMARK_DATE` sem alterar Meta, plano ou sessão. Editar só o dia pela
     edição da sessão pendente remarca `benchmarkDate` com a mesma validação; alterar outros campos
     (ou reenviar o mesmo dia) não revalida o dia já escolhido.
8. Excluir a Meta nova em espera em `/goal` e, depois do teste/Plano, excluir a Meta corrente.
   - Esperado: excluir a Meta nova em espera remove só ela e o plano pendente e relê as Metas
     exibindo a Meta/Plano anteriores restaurados (ou formulário vazio se não houver outra);
     excluir a Meta corrente depois remove só os dados dela, sem afetar outra Meta/atleta.
- Falha/retry da Sessão de benchmark (simulação no serviço/mock).
   - Esperado: a Meta é persistida em `benchmark_failed` sem perder dados (inclusive
     `benchmarkDate`/`benchmarkBeforePlan`), sem plano pendente parcial; `/training-plan` mostra
     "Não consegui gerar sua Sessão de benchmark agora. Sua Meta está salva; tente novamente." com
     "Tentar novamente"; o retry recria o único plano pendente e devolve `pending_benchmark`
     recarregando Meta/planos, ou mantém `benchmark_failed` (e o erro) em nova falha, sem erro de
     regra.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA5 — verificação automática

- Specs tocados cobrem remarcação sem duplicar (Meta e sessão pendentes) com validação do novo dia e
  edição de outros campos sem revalidar; novo ciclo por edição de Meta `active`/`benchmark_failed`/
  `plan_failed` e por `POST /training-plans/regenerate` com histórico `superseded` (e sem marcar
  outra Meta); exclusão da Meta nova em espera preservando a Meta/Plano anteriores; falha
  transacional persistindo `benchmark_failed` sem plano parcial; retry de `benchmark_failed`
  recriando o único pendente removendo restos, mantendo `benchmark_failed` em nova falha; trava
  `plan-cycle:attempt:<goalId>` (adquire/libera inclusive em falha, tolera Redis fora, trava
  ocupada devolve estado atual sem criar plano); `404 GOAL_NOT_FOUND`, `400 GOAL_NOT_RETRYABLE` e
  escopo por usuário.
- Contrato conferido no diff: nenhuma rota, tabela, coluna, evento ou migration nova; `PUT
  /goals/:id` mantém `UpdateGoalDto` sem `status`, `POST /goals/:id/retry` mantém `@HttpCode(200)` e
  escopo por `id + userId`, `POST /training-plans/regenerate` recebe `RegeneratePlanDto` com corpo
  desconhecido recusado pelo `ValidationPipe`, e `PUT .../sessions/:sessionId` mantém
  `UpdateTrainingSessionDto`.
- Specs tocados: `npx jest src/goals/goals.service.spec.ts
  src/goals/goals.controller.spec.ts
  src/training-plans/training-plans.service.spec.ts --runInBand` — 3 suítes/161 testes
  verdes, cobrindo remarcação sem duplicar, novo ciclo/histórico `superseded`, exclusão e
  restauração, `benchmark_failed`/retry, trava `plan-cycle:attempt:<goalId>` (inclusive falha,
  ocupada e Redis fora), `404 GOAL_NOT_FOUND`, `400 GOAL_NOT_RETRYABLE` e escopo por usuário.
- Verificação completa: backend com 40 suítes/535 testes verdes ignorando as 3 suítes de DI
  conhecidas (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`); `npx eslint` nos
  7 arquivos TS alterados com 0 erros (78 avisos `no-unsafe-argument` dos dublês de spec);
  `npm run build` verde; frontend com `npx tsc --noEmit` verde e `npm run build` verde em cópia
  em `/tmp/opencode/veltra-frontend-build` com `node_modules` simbólico.
