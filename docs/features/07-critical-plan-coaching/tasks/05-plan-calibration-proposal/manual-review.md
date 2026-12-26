# Roteiro manual — F07-T05

> Registro da revisão humana do CA6 e do roteiro manual derivado da [spec §8.3](../../spec.md),
> itens 7, parte de rejeição do 8, 9, 10 e 12. Ambiente: frontend e backend locais, com uma conta
> de atleta com plano ativo e Meta de 10 km em andamento.

## CA6 — revisão do diff

- `veltra-frontend/src/lib/api/types.ts`: tipos `CalibrationState`, `CalibrationMissingEvidence`,
  `CalibrationPaces`, `CalibrationSessionSnapshot`, `CalibrationSessionChanges`,
  `CalibrationSessionDiff`, `CalibrationWeekDiff`, `CalibrationContent`, `CalibrationDecision`,
  `CalibrationRecord` e `CalibrationView` em `camelCase`, derivados do contrato da visão e do
  `content` (`summary`, `changes.paces.before/after` e `changes.weeks[]`).
- `veltra-frontend/src/lib/api/calibrations.ts`: `getCurrentCalibration`, `retryCalibration`
  (propagam `ApiError` para o cartão tratar carregamento/erro) e
  `decideCalibration(calibrationId, "rejected", reason?)`, que devolve a visão atualizada ou
  `{ ok: false, status?, code?, message? }` com mensagem do servidor/fallback em pt-BR.
- `veltra-frontend/src/components/ui/calibration-card.tsx`: cartão reutilizável que busca a visão
  sozinho; estados de carregamento e erro de leitura em pt-BR; oculto em `no_plan`/`not_started`;
  `not_enough_evidence` com o texto fixo do PRD e a lista do que falta (`missingEvidence`); `failed`
  com erro em pt-BR e "Tentar novamente"
  (chama `retryCalibration`); `partial`/`final` com resumo, diff de paces/semanas/sessões,
  "Rejeitar" com campo de motivo opcional (até 500), envio com estado de carregamento e erro de
  decisão em pt-BR; `rejected` com "Calibração do plano recusada. Seu plano continua como estava."
  e motivo/data registrados (data via `formatLongDate`); rejeitar substitui a visão local sem
  recarregar o plano. O estado `applied` e a ação "Calibrar plano" ficam para a F07-T06.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: renderiza `CalibrationCard`
  dentro da semana 1 expandida (o plano de menor `weekStart` do plano vigente).
- `veltra-frontend/src/app/(authenticated)/dashboard/page.tsx`: renderiza `CalibrationCard` no
  topo do dashboard enquanto o backend devolver a Calibração do Plano vigente (o cartão oculta
  `no_plan`/`not_started`).
- Tokens `surface-*`/`on-surface*`/`primary*`/`error*`, `Button`, `format.ts` e
  `training-display.ts` reutilizados; nenhuma página, item de sidebar ou rota nova.
- `veltra-backend/src/training-plans/entities/plan-calibration.entity.ts`: entidade
  `plan_calibrations` com UUID v7 no `@BeforeInsert`, `planId` único, FK em cascata e índice
  `(userId, status)`.
- `veltra-backend/src/training-plans/plan-calibration.ts`: helper puro com alvo de sessões
  (semana 1/passado/concluídos/`frozenAt` fora), evidência, hash canônico SHA-256, diff
  antes/depois preservando dia/tipo, política de idade/guarda e resumo determinístico em pt-BR.
- `veltra-backend/src/training-plans/training-plans.service.ts`, controller, DTO e módulo: rotas
  `GET calibration`, `POST calibration/retry` e `POST calibration/:calibrationId/decision`;
  ciclo `partial`/`final`/`failed` com hash, trava `plan-calibration:attempt:<planId>` e Redis
  fora tolerado; rejeição transacional escopada por `id + userId`, sem tocar em sessão.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 7, 8 (rejeição), 9, 10 e 12

1. Abrir a semana 1 de um plano sem Benchmark concluído nem duas sessões concluídas (item 7).
   - Esperado: o cartão da Calibração mostra o texto fixo "Ainda não dá para calibrar esta
     semana. Falta concluir a Sessão de benchmark ou pelo menos duas sessões do plano. Quando
     houver essa evidência, a Calibração do plano aparece aqui.", sem mudar o plano nem criar
     linha no banco.
2. Concluir duas sessões do plano (ou a Sessão de benchmark) e reabrir a semana 1 / o dashboard.
   - Esperado: a Calibração aparece com resumo, paces antes/depois e semanas/sessões futuras que
     mudam; a semana 1 e o passado ficam iguais; durante a semana 1 a leitura atualiza a mesma
     Calibração quando o insumo muda e não recalcula com o mesmo insumo; a primeira leitura após o
     domingo gera o retrato final e ele não muda mais.
3. Rejeitar a Calibração com um motivo opcional e confirmar (parte de rejeição do item 8).
   - Esperado: o plano fica exatamente como estava (nenhuma sessão alterada) e o cartão passa ao
     estado `rejected` com "Calibração do plano recusada. Seu plano continua como estava.", o
     motivo (quando informado) e a data; rejeitar de novo é recusado pelo servidor.
4. Simular falha de geração (ex.: erro no serviço de perfil) e abrir o cartão (item 9).
   - Esperado: a tela mostra erro em pt-BR com "Tentar novamente"; o plano e a semana 1 continuam
     acessíveis; a leitura não regenera sozinha, e o botão tenta de novo sob a trava de 60 s
     (quando ocupada, devolve a visão atual; com Redis fora, tenta mesmo assim).
5. Excluir a Meta e abrir o plano/dashboard (item 10).
   - Esperado: plano, Calibração e telas somem em cascata; não há geração órfã. Com duas contas,
     uma não vê nem altera a Calibração da outra (decisão de outro atleta devolve `404`).
6. Conferir a política de idade na proposta (item 12).
   - Esperado: para perfil menor de 12 anos o plano não cria Sessão de benchmark; para 12–13 a
     sessão tem 4,5 km; a proposta e a guarda de salto reaplicam os limites de idade e o volume
     semanal máximo.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA6 — verificação automática

- Frontend: `npx tsc --noEmit`.
- Backend: `npx jest` nos specs tocados (`plan-calibration.spec.ts`,
  `training-plans.service.spec.ts`, `goals.service.spec.ts`), `npx eslint` nos arquivos
  TypeScript alterados e `npm run build`.


## Resultado

- Revisão humana do diff: aprovada — contrato da visão consumido pelo cartão, estados e textos
  fixos, `not_enough_evidence` com o que falta, rejeição sem recarregar o plano, integração na
  semana 1 e no dashboard, helper puro e serviço com hash/trava/transação/escopo/cascata.
- Verificação completa: passa — backend com 38 suítes/450 testes verdes ignorando as 4 suítes de
  DI conhecidas (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`,
  `insights.service.spec`), `npx eslint` nos arquivos alterados com 0 erros (78 avisos
  `no-unsafe-argument` de dublês de spec) e `npm run build`; frontend com `npx tsc --noEmit` e
  `npm run build` em cópia em `/tmp/opencode/veltra-frontend-build`.
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
