# Roteiro manual — F07-T06

> Registro da revisão humana do CA5 e do roteiro manual derivado da [spec §8.3](../../spec.md),
> item 8 (aplicação da Calibração). Ambiente: frontend e backend locais, com uma conta de atleta
> com plano ativo, Calibração do plano em `partial` ou `final` aplicável e Meta em andamento.

## CA5 — revisão do diff

- `veltra-frontend/src/lib/api/calibrations.ts`: `decideCalibration(calibrationId, "applied" |
  "rejected", reason?)` envia a decisão para `POST /training-plans/calibration/:id/decision` e
  devolve a visão atualizada ou `{ ok: false, status?, code?, message? }`, preservando a mensagem
  do servidor em pt-BR e com fallback em pt-BR por código (`AGE_POLICY`,
  `CALIBRATION_NOT_APPLICABLE`, `CALIBRATION_NOT_READY`, `CALIBRATION_DECIDED`,
  `INVALID_CALIBRATION_DECISION`, `CALIBRATION_NOT_FOUND`).
- `veltra-frontend/src/components/ui/calibration-card.tsx`: em `partial`/`final` aplicável, mostra
  a ação "Calibrar plano" ao lado de "Rejeitar"; ao clicar, pede confirmação no próprio cartão;
  ao confirmar, envia `decision: "applied"` com o botão em carregamento/desabilitado durante o
  envio, exibe o erro do servidor em pt-BR quando recusado (inclusive `AGE_POLICY`) sem fechar a
  confirmação, e no sucesso atualiza a visão local para `applied` (selo "aplicada", decisão e data
  registradas) e chama `onApplied`. Em `applied`, a ação some porque `applicable` volta `false` e
  `state` deixa de ser `partial`/`final`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: passa
  `onApplied={() => void loadPlansData()}` ao `CalibrationCard` da semana 1, recarregando os
  planos e atividades da página para refletir as sessões alteradas na semana e nas futuras.
- `veltra-frontend/src/app/(authenticated)/dashboard/page.tsx`: passa `onApplied={reloadPlanData}`,
  que relê o plano da semana atual e o da semana seguinte (`getTrainingPlan` e `getPlanByWeek`),
  refletindo as sessões alteradas no Dashboard.
- Tokens `surface-*`/`on-surface*`/`primary*`/`error*`, `Button`, `format.ts` e
  `training-display.ts` reutilizados; nenhuma rota nova de página, item de sidebar ou runner de
  frontend (`LLD §17.5`, `§17.6`, `§18.3`).

Resultado: aprovado.

## Roteiro manual — spec §8.3, item 8 (aplicação)

1. Abrir a semana 1 de um plano com Calibração `partial` ou `final` aplicável (duas sessões
   concluídas ou Benchmark concluído) e conferir o diff de paces/semanas/sessões no cartão.
   - Esperado: o cartão mostra a ação "Calibrar plano" e "Rejeitar"; a semana 1, dias passados e
     sessões concluídas não aparecem como alteráveis.
2. Clicar em "Calibrar plano" e confirmar a aplicação.
   - Esperado: durante o envio a ação fica desabilitada; no sucesso o cartão passa ao estado
     `applied` com a decisão e a data registradas; as semanas futuras mudam conforme o diff, a
     semana 1, dias passados e sessões concluídas ficam iguais, a data/distância/tempo da Meta e a
     política de idade permanecem; a página do Plano e o Dashboard recarregam os planos e refletem
     as sessões alteradas (incluindo a semana atual e a seguinte).
3. Tentar aplicar/rejeitar de novo a mesma Calibração (via API ou recarregando o cartão).
   - Esperado: o servidor recusa com `CALIBRATION_DECIDED`, a linha continua `applied` e não nasce
     outra Calibração para a mesma semana 1.
4. Em outra Calibração aplicável, forçar uma recusa de regra (ex.: política de idade/volume no
   estado final ou plano/sessão alvo concorrente) e confirmar a aplicação.
   - Esperado: o cartão exibe a mensagem do servidor em pt-BR (inclusive `AGE_POLICY`), nenhuma
     sessão é alterada, a decisão não é gravada e a Calibração continua disponível para nova
     tentativa.
5. Em outra Calibração aplicável, rejeitar com motivo opcional.
   - Esperado: o plano fica exatamente como estava e o cartão passa ao estado `rejected` com o
     motivo e a data.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA6 — verificação automática

- Backend: `npx jest` ignorando as 3 suítes de DI conhecidas (`auth.service.spec`,
  `auth.controller.spec`, `users.service.spec`) — 39 suítes/469 testes verdes; `npx eslint` nos
  arquivos alterados (`plan-calibration.ts`, `plan-calibration.spec.ts`,
  `training-plans.service.ts`, `training-plans.service.spec.ts`, `goals.service.spec.ts`) com 0
  erros (78 avisos de dublês de spec); `npm run build` verde.
- Frontend: `npx tsc --noEmit` verde; `npm run build` verde em cópia em
  `/tmp/opencode/veltra-frontend-build` com `node_modules` simbólico, sem rodar `next build` no
  diretório real.

## Resultado

- Revisão humana do diff (CA5): aprovada — ação "Calibrar plano" com confirmação no cartão,
  desabilitação durante o envio, erro do servidor em pt-BR (incluindo `AGE_POLICY`), estado
  `applied` com decisão/data e recarregamento dos planos no Plano e no Dashboard; `decideCalibration`
  aceita `applied`/`rejected` e mantém fallback em pt-BR por código.
- Revisão cruzada (Standards/Spec): corrigidos o fallback de mensagem do client, a duplicação/erro
  do recarregamento no Dashboard, a checagem de plano/sessão da proposta que sumiu ou mudou de dono,
  a validação de idade nas semanas com sessão alvo e a guarda de tipo do build.
- Verificação completa: passa — backend com 39 suítes/469 testes verdes ignorando as 3 suítes de DI
  conhecidas, `npx eslint` com 0 erros nos arquivos alterados e `npm run build`; frontend com
  `npx tsc --noEmit` e `npm run build` em cópia em `/tmp/opencode/veltra-frontend-build`.
- Roteiro manual: registrado; execução fica para o ambiente com os servidores do usuário.
