# Roteiro manual — F08-T01

> Registro da revisão humana do CA1 e do CA4 e do roteiro manual derivado da
> [spec §8.3](../../spec.md), itens 1 e 2 (criação da Meta e Sessão de benchmark pendente).
> Ambiente: frontend e backend locais, com uma conta de atleta de 12 anos ou mais; no item 2,
> outra conta ou uma Meta anterior ativa para conferir que o Plano anterior fica oculto.

## CA1 — revisão do diff

- `veltra-backend/src/goals/entities/goal.entity.ts`: `GoalStatus` tipa `active`, `completed`,
  `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded`; `benchmarkDate` é varchar
  nullable e `benchmarkBeforePlan` é boolean default `false`, sem `CHECK` escrito à mão. Metas
  existentes mantêm o status atual e recebem `NULL`/`false` pelo `synchronize`.
- `veltra-backend/src/training-plans/entities/training-plan.entity.ts`: `kind` é varchar default
  `plan` (`plan` | `benchmark`) e `supersededAt` é timestamptz nullable; a geração legada grava
  `kind = "plan"`/`supersededAt = null` e o plano pendente grava `kind = "benchmark"`; planos
  existentes recebem `plan`/`NULL`. Sem FK, índice ou `CHECK` novo.
- `veltra-backend/src/goals/dto/create-goal.dto.ts`, `update-goal.dto.ts` e `assess-goal.dto.ts`:
  `threeKmTime` passa a ser opcional e `benchmarkDate` é string opcional validada no serviço;
  `UpdateGoalDto` remove `status`, então o atleta não grava `status` livremente (o `ValidationPipe`
  com `whitelist` + `forbidNonWhitelisted` recusa o campo).
- `veltra-backend/src/training-plans/active-plan.ts`: `findCurrentGoal` resolve a Meta corrente como
  a mais recente não `superseded`; `findActiveGoal` só devolve quando o status é `active` e devolve
  `null` em `pending_benchmark`, `benchmark_failed`, `plan_failed`, `superseded` ou `completed`.
- `veltra-frontend/src/lib/api/types.ts`: `GoalStatus`, `Goal.benchmarkDate`/`benchmarkBeforePlan`/
  `status` e `TrainingPlan.kind`/`supersededAt` tipados; `GoalSavePayload` troca `threeKmTime` por
  `benchmarkDate?` e o Benchmark legado continua no tipo `Goal`.

Resultado: aprovado.

## CA4 — revisão do diff da interface

- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: removeu os estados/inputs e o resumo do
  tempo de 3 km declarado; inclui o campo `benchmarkDate` (`type="date"`, mínimo hoje e máximo o dia
  anterior à data alvo, opcional abaixo de 12 anos quando a política de idade já foi carregada) com
  validação local em pt-BR para ausência/data inválida/passada/igual ou posterior à data alvo antes
  de avaliar ou salvar. Envia `benchmarkDate` em `assessGoal`, `createGoal` e `updateGoal`; os erros
  de regra do `createGoal`/`updateGoal` (`{ ok, goal?, code?, message? }`) aparecem na tela com a
  mensagem do servidor em pt-BR. A tela de exibição mostra a data da Sessão de benchmark, o Benchmark
  apenas quando verificado ou quando há tempo legado > 0 e o aviso de espera em `pending_benchmark`,
  sem confundir Meta legada.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: consulta a Meta corrente por
  `getGoals` + `findCurrentGoal` (primeira não `superseded`), exibe em `pending_benchmark` o aviso
  fixo "Seu Plano será gerado depois que você concluir e parear a Sessão de benchmark." e a Sessão
  de benchmark pendente pela lista existente de semanas; a sessão `benchmark` com `plannedPace = 0`
  aparece como "Sem pace prescrito"; o bloco "Semana sem plano" é ocultado na espera e os cartões de
  Calibração e Balanço semanal não renderizam sobre plano `kind = "benchmark"`. O Dashboard continua
  lendo `/training-plan` via `getTrainingPlan` (`/current`) sem alteração de arquivo.
- Nenhuma página, componente, item de sidebar ou runner de frontend novo (`LLD §17.5`, `§17.6`,
  `§18.3`); tokens `surface-*`/`on-surface*`/`primary*`/`error*` reutilizados.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 1 e 2 (criação e espera)

1. Abrir `/goal` nova e conferir o formulário até a etapa de dados da Sessão de benchmark.
   - Esperado: não há campo de tempo de 3 km declarado; o campo de dia da Sessão de benchmark aceita
     apenas hoje ou uma data futura e anterior à data alvo; tentar avaliar/salvar sem o dia, com data
     passada ou igual/posterior à meta mostra erro em pt-BR e não cria Meta, sessão ou Plano.
2. Preencher uma Meta válida com atleta de 12 anos ou mais e confirmar a Avaliação do coach e o
   salvamento.
   - Esperado: a Avaliação do coach mostra tempo-alvo/maior corrida/dias (sem Benchmark declarado);
     ao confirmar, `/training-plan` mostra a Sessão de benchmark pendente na semana escolhida, sem
     pace prescrito (6,5 km, blocos de aquecimento/3 km fortes/desaquecimento e orientação por
     esforço em pt-BR) e o aviso "Seu Plano será gerado depois que você concluir e parear a Sessão de
     benchmark."; o Plano completo não aparece; o Plano anterior (se havia) não aparece como vigente
     e não fica marcado como substituído.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA5 — verificação automática

- Backend: `npx jest src/goals/goals.service.spec.ts src/goals/goal-assessment.spec.ts
  src/training-plans/training-plans.service.spec.ts src/training-plans/active-plan.spec.ts
  src/weekly-reviews/weekly-reviews.service.spec.ts src/coach-updates/coach-updates.service.spec.ts`
  — 6 suítes/192 testes verdes; `npx eslint` nos arquivos TS alterados sem erros (avisos de dublês de
  spec); `npm run build` verde.
- Frontend: `npx tsc --noEmit` verde; `npm run build` verde em cópia em
  `/tmp/opencode/veltra-frontend-build` com `node_modules` simbólico, sem rodar `next build` no
  diretório real.
- Verificação completa: passa — backend com 40 suítes/492 testes verdes ignorando as 3 suítes de DI
  conhecidas (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`), `npx eslint` nos
  arquivos TS alterados com 0 erros (78 avisos `no-unsafe-argument` dos dublês de spec) e
  `npm run build`; frontend com `npx tsc --noEmit` e `npm run build` em cópia.

## Resultado

- Revisão humana do diff (CA1 e CA4): aprovada — colunas/estados/DTOs, leitura filtrada da espera,
  campo de dia substituindo o tempo de 3 km, validação em pt-BR, aviso de espera e Sessão de benchmark
  pendente na lista existente, sem Calibração/Balanço sobre o plano pendente.
- Revisão cruzada (Standards/Spec): corrigidos a validação e persistência de `benchmarkDate` no
  `PUT /goals/:id`, o retorno `{ ok, goal?, code?, message? }` e o helper de erro em `goals.ts`, o
  campo de dia opcional abaixo de 12 anos no formulário, a centralização de `parseLocalDate` e das
  travas Redis, a leitura filtrada com helper comum e a documentação HLD/LLD com o as-built da T01.
- Verificação completa: passa — backend com 40 suítes/492 testes verdes ignorando as 3 suítes de DI
  conhecidas, `npx eslint` com 0 erros nos arquivos alterados e `npm run build`; frontend com
  `npx tsc --noEmit` e `npm run build` em cópia em `/tmp/opencode/veltra-frontend-build`.
- Roteiro manual: registrado; execução fica para o ambiente com os servidores do usuário.
