# Roteiro manual — F08-T02

> Registro da revisão humana do CA6 e do documento do CA7 e do roteiro manual derivado da
> [spec §8.3](../../spec.md), itens 5–7 (pareamento da Sessão de benchmark, verificação do trecho de
> 3 km e falha/retry da geração do Plano).
> Ambiente: frontend e backend locais, com uma conta de atleta de 12 anos ou mais; para o item 7,
> simular falha de geração no serviço/mock.

## CA6 — revisão do diff

- `veltra-frontend/src/lib/api/types.ts`: `TrainingPlan` ganha `createdAt?: string | null` (campo já
  devolvido pelo backend pela entidade), sem novo tipo de sessão.
- `veltra-frontend/src/lib/api/goals.ts`: `retryGoal(goalId)` chama `POST /goals/:id/retry` e devolve
  `{ ok, goal?, code?, message? }`, propagando a mensagem do servidor em pt-BR.
- `veltra-frontend/src/lib/api/training.ts`: `linkSessionActivity` devolve `SessionLinkResult`
  (`{ ok, session?, status?, code?, message? }`), preservando a mensagem do servidor para erro de
  regra como `ACTIVITY_BEFORE_BENCHMARK`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: na sessão pendente
  (`plan.kind = "benchmark"` e `session.type = "benchmark"`), a lista de candidatos usa as Atividades
  de corrida (`Run`/`TrailRun`/`VirtualRun`) com `startDate >= plan.createdAt`, sem a janela da
  semana/dia e excluindo as já vinculadas no plano; o cartão exibe a mensagem do servidor em pt-BR
  quando o vínculo é recusado; em `plan_failed`, a tela mostra o texto fixo "Não consegui gerar seu
  Plano agora. Sua Meta e seu teste estão salvos; tente novamente." com "Tentar novamente" chamando
  `retryGoal`; Meta e planos são recarregados depois do retry ou do pareamento. Nenhuma página,
  componente, item de sidebar ou runner novo; tokens `surface-*`/`on-surface*`/`primary*`/`error*`
  reutilizados.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 5–7

5. Na sessão pendente, conferir a orientação por esforço em pt-BR sem pace prescrito e tentar
   parear uma Atividade anterior à geração.
   - Esperado: a recusa aparece em pt-BR com a mensagem de `ACTIVITY_BEFORE_BENCHMARK`, sem
     desvincular nem alterar a sessão; parear uma corrida posterior de outro dia/semana é aceito e a
     sessão fica concluída.
6. Parear uma Atividade com trecho de 3 km identificável e depois repetir com Atividade sem trecho
   identificável.
   - Esperado: no sucesso, o Goal mostra o Benchmark verificado, o Plano completo aparece
     automaticamente e o aviso de espera some; sem trecho, o pareamento fica, o Benchmark não muda,
     o Plano não é gerado e aparece a orientação para repetir registrando a volta de 3 km; parear
     depois uma Atividade corrigida na mesma sessão gera o Plano.
7. Simular falha de geração (serviço/mock).
   - Esperado: a tela mostra o erro fixo em pt-BR, o teste continua concluído, "Tentar novamente"
     chama o retry e não perde Meta/Benchmark; repetir com falha mantém `plan_failed`, o estado e o
     erro.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA7 — verificação automática

- Backend (specs tocados): `npx jest src/training-plans/training-plans.service.spec.ts
  src/training-plans/activity-matcher.service.spec.ts
  src/training-plans/volume-adjustment.service.spec.ts src/goals/goals.service.spec.ts
  src/goals/goals.controller.spec.ts --runInBand` — 5 suítes/184 testes verdes, cobrindo
  elegibilidade manual/automática/IA/backfill por `plan.createdAt`, `ACTIVITY_BEFORE_BENCHMARK`,
  extração com/sem trecho, nova Atividade corrigida, disparo da geração, semana 1 sem benchmark,
  início pela regra do §9, sucesso/histórico `superseded`/remoção do pendente, falha/limpeza/
  `plan_failed`, retry e trava.
- `npx eslint` nos arquivos TS alterados: 0 erros (87 avisos `no-unsafe-argument` dos dublês de spec).
- `npm run build` no backend: verde.
- `npx tsc --noEmit` no frontend: verde.
- Verificação completa: backend com 40 suítes/514 testes verdes ignorando as 3 suítes de DI conhecidas
  (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`), `npx eslint` nos 10 arquivos
  TS alterados com 0 erros (87 avisos), `npm run build` verde; frontend com `npx tsc --noEmit` verde e
  `npm run build` verde em cópia em `/tmp/opencode/veltra-frontend-build` com `node_modules` simbólico.

## Revisão cruzada

- Standards/Spec: atualizados `docs/hld.md`/`docs/lld.md` com o as-built da T02 e removidos os
  marcadores planejados entregues por T02 (T03/T04 preservados como planejados); extraída a ação
  comum de vínculo no cartão da sessão; `TrainingPlansService` passou a reutilizar
  `hasCompletedSessions` em vez de duplicar a busca; testes de geração reforçados para Melhores tempos
  recentes, Benchmark verificado e preservação do pendente concluído na falha; lint corrigido.
- Mantidos conforme o plano congelado e o contrato vigente: a regra de início aceita `startDate` na
  semana atual ou futura (decisão do plano, alinhada ao `cycleStartDate` existente do `GoalsService`);
  o pareamento manual não introduz novo código de erro para esporte diferente de corrida (a ingestão
  e a lista de candidatos do frontend trabalham com `Run`/`TrailRun`/`VirtualRun`).

## Resultado

- Revisão humana do diff (CA6): aprovada.
- Documento (CA7): specs, comandos e saída verde conferidos.
- Verificação completa: passa — backend com 40 suítes/514 testes verdes ignorando as 3 suítes de DI
  conhecidas, `npx eslint` nos arquivos alterados com 0 erros (87 avisos) e `npm run build`; frontend
  com `npx tsc --noEmit` e `npm run build` verde em cópia em `/tmp/opencode/veltra-frontend-build`.
- Roteiro manual: registrado; execução fica para o ambiente com os servidores do usuário.
