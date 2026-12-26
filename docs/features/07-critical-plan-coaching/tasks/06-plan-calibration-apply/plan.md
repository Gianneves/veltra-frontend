# Plano da F07-T06: Aplicação da Calibração do plano

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado o atleta com uma Calibração do plano `partial` ou `final` no Plano vigente, quando ele envia `decision: "applied"` em `POST /training-plans/calibration/:calibrationId/decision`, então a rota escopa por `id + userId`, roda em transação com a ordem de trava plano → sessões do LLD §8.8, recalcula o pacote no estado atual da Meta/plano/evidência/idade e atualiza somente as sessões alvo (semana > Semana 1, não-`rest`, não concluídas, data local ≥ hoje, plano sem `frozenAt`) conforme o diff, preservando dia, tipo, `completed`, vínculos, campos realizados e as notas não alteradas.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "aplica a Calibração em transação com trava plano → sessões e só em sessões alvo", "preserva dia, tipo, conclusão, vínculo e campos realizados ao aplicar o diff" e "recalcula o pacote no estado atual antes de aplicar"; `src/training-plans/plan-calibration.spec.ts`, "aplica o diff preservando campos não alterados e mantém notas fora do diff".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um plano com sessões em Semana 1, passado, concluídas, `race`, semanas com `frozenAt` do F06 e semanas futuras alvo, quando a Calibração é aplicada com a política de idade e a metodologia atuais, então paces, volume, longão e qualidade são recalculados nas semanas futuras, a política de idade e a guarda de salto de sessão única são reaplicadas, e `goal.targetDate`, `goal.targetDistance`, `goal.targetTime`, a Semana 1, dias/semanas passados, sessões concluídas, `race` e semanas congeladas permanecem intactos.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "recalcula paces, volume, longão e qualidade nas semanas futuras com idade e guarda" e "preserva Semana 1, passado, concluídas, race, frozenAt e os campos da Meta"; `src/training-plans/plan-calibration.spec.ts`, "aplica idade e guarda de salto no estado final sem tocar em semana 1, passado, concluídas ou congeladas".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado uma Calibração aplicada com sucesso, quando a transação termina, então `plannedWeeklyKm` de cada semana tocada é a soma das distâncias planejadas não-`rest` do estado final, a Calibração fica `applied` com `decidedAt`, uma nova decisão (`applied` ou `rejected`) responde `CALIBRATION_DECIDED`, não nasce outra Calibração para a mesma semana 1, e a decisão `applied` fica persistida como aceite da métrica "Aceite de proposta" (assim como `rejected` já registra a rejeição).

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "grava o plannedWeeklyKm final das semanas tocadas e marca a Calibração como applied", "recusa nova decisão com CALIBRATION_DECIDED e não cria outra Calibração para a mesma semana 1" e "persiste applied/decidedAt como aceite da métrica e rejected como rejeição".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado uma Calibração aplicável, quando a aplicação encontra `AGE_POLICY`, `CALIBRATION_NOT_APPLICABLE`, `CALIBRATION_NOT_READY`, sessão ou plano inexistente/concorrente, então a transação é abortada sem alterar nenhuma sessão nem gravar decisão, o erro em pt-BR sobe para o chamador e a Calibração continua disponível para nova tentativa; uma Calibração ou plano de outro atleta responde `404`, e plano removido pela exclusão da Meta não é recriado.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "aborta a aplicação sem alterar sessões nem gravar decisão em erro de regra", "devolve CALIBRATION_NOT_APPLICABLE para plano ou sessão alvo concorrente/inexistente" e "responde 404 para Calibração de outro atleta"; `src/goals/goals.service.spec.ts`, "excluir a Meta remove plano e Calibração em cascata sem recriação".

### CA5

**Marca:** revisão humana

**Cenário:** Quem revisa o diff de `calibration-card.tsx`, `calibrations.ts`, `training-plan/page.tsx` e `dashboard/page.tsx` encontra, em `partial`/`final`, a ação "Calibrar plano"; ao confirmar, o cartão envia `decision: "applied"`, desabilita a ação durante o envio, exibe o erro do servidor em pt-BR quando recusado e, no sucesso, atualiza a visão para `applied` e recarrega os planos da página para refletir as sessões alteradas da semana e das futuras.

**Teste previsto:** revisão humana do diff indicado, `npx tsc --noEmit` no frontend e roteiro manual da spec §8.3 (item 8) registrado em `manual-review.md`; sem runner de frontend (`LLD §18.3`).

### CA6

**Marca:** documento

**Cenário:** Quem revisa confere os specs de `TrainingPlansService`/`plan-calibration` cobrindo aplicação do pacote completo, somente sessões alvo, Semana 1/passado/concluídas/`frozenAt` intactos, `race` e campos da Meta preservados, idade/guarda, `plannedWeeklyKm` final, transação/trava e falha sem decisão; os testes de `GoalsService`/calibração cobrindo cascata/exclusão e outro atleta; e a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit`.

**Teste previsto:** documento e verificação pelos comandos indicados.

## Contrato

Tabelas e eventos: nenhum (`plan_calibrations` já tem `status = applied`, `decidedAt` e `decisionReason` desde a T05).

### `POST /api/v1/training-plans/calibration/:calibrationId/decision` · alterado

| Item | Antes (T05) | Depois (T06) |
| --- | --- | --- |
| Corpo da requisição | `{ decision: "rejected", reason?: string }`; só `rejected` era aceito. | `{ decision: "applied" \| "rejected", reason?: string }`: `applied` também é aceito; `reason` continua opcional, string de até 500 caracteres após `trim`, vazio vira `null`; em `applied` o motivo não é persistido (`decisionReason` fica nulo). Entrada inválida continua `400 INVALID_CALIBRATION_DECISION`; campos extras recusados pelo `ValidationPipe`. |
| Resposta de sucesso | `200` com a visão e `calibration.status = "rejected"`, `decision: { decision: "rejected", reason, decidedAt }`. | `200` com a mesma visão; em `applied`, `state`/`status` ficam `applied` e `decision` fica `{ decision: "applied", reason: null, decidedAt }`; `applicable` volta `false`. |
| Erros | `400 CALIBRATION_DECIDED`, `400 CALIBRATION_NOT_READY`, `400 CALIBRATION_NOT_APPLICABLE`, `400 INVALID_CALIBRATION_DECISION`, `401`, `404 CALIBRATION_NOT_FOUND`. | Mesmos erros, acrescidos de `400 AGE_POLICY` (política de idade/volume/qualidade do estado final, com `message` em pt-BR; a aplicação não aceita `acknowledgeAgePolicy`). `CALIBRATION_NOT_APPLICABLE` também cobre plano/sessão alvo que deixou de existir ou foi alterado concorrentemente; `404 CALIBRATION_NOT_FOUND` continua para `calibrationId` malformado, inexistente ou de outro atleta. |

## Verificação do contrato

- `POST .../decision` sucesso `applied`, efeito transacional nas sessões alvo e forma da resposta (`state`/`status`/`decision`): `CA1`, `CA2` e `CA3`.
- `400 CALIBRATION_DECIDED` (nova decisão após `applied`/`rejected`): `CA3`; `400 AGE_POLICY`, `CALIBRATION_NOT_APPLICABLE` (inclusive concorrente/inexistente), `CALIBRATION_NOT_READY` e `INVALID_CALIBRATION_DECISION`: `CA4` (e `CA1` para o fluxo de decisão).
- `404 CALIBRATION_NOT_FOUND` para outro atleta/malformado: `CA4` (comportamento da T05 preservado).
- `401`: convenção transversal do LLD §19.1 (`AuthSessionService.resolveUserId`), não há teste HTTP dedicado na suíte backend.
- `plan_calibrations` sem alteração de schema; persistência de `status = applied`/`decidedAt`/`decisionReason` nulo e unicidade de `planId`: `CA3` e `CA6`.

## Decisões

- A aplicação fica em `TrainingPlansService.decideCalibration` (branch `applied`) com um método privado transacional; não há rota nem service novo. O `content` da proposta registrada permanece como auditoria e não é regravado; só `status` e `decidedAt` mudam na linha da Calibração.
- Na transação, a linha da Calibração é travada por `id + userId` (`pessimistic_write`), depois cada plano alvo em ordem crescente de `weekStart` é travado por `id + userId` (`pessimistic_write`, sem `relations`) e só então as sessões são lidas pelo `planId`; entre os planos a ordem continua plano → sessões como em `LLD §8.8`.
- A aplicação recalcula o pacote no estado atual dentro da transação reaproveitando `prepareCalibrationDraft`/`buildCalibrationContentFromProfile` (metodologia, perfil/Benchmark verificado, idade e guarda atuais) e aplica somente o diff recalculado das sessões alvo; um helper puro em `plan-calibration.ts` aplica os campos de `changes` às cópias das sessões preservando `id`, `planId`, `day`, `dayOrder`, `type`, `completed`, vínculo, campos realizados e notas não alteradas, e devolve as sessões finais e `plannedWeeklyKm = sumPlannedVolumeMeters(finalSessions)`.
- `plannedWeeklyKm` é regravado nas semanas tocadas com `savePlannedWeeklyKm` a partir do estado final; se a semana não teve sessão alterada, não é gravada. A Calibração só passa a `applied`/`decidedAt` depois de gravar sessões e planos na mesma transação; qualquer erro de regra (`AGE_POLICY`, `CALIBRATION_NOT_APPLICABLE`, `CALIBRATION_NOT_READY`, sessão/plano concorrente) lança `BadRequestException` com `code` e `message` em pt-BR e aborta tudo, mantendo a Calibração `partial`/`final` para nova tentativa. Plano/sessão alvo que sumiu ou mudou de dono vira `400 CALIBRATION_NOT_APPLICABLE`; `calibrationId` de outro atleta continua `404 CALIBRATION_NOT_FOUND`.
- A política de idade do estado final é validada com `assessDistanceForAge`/`assessWeekForAge` e tetos de `planAgeAdjustment`, sem `acknowledgeAgePolicy`; a guarda de salto de sessão única é reaplicada no recálculo e `race` e `benchmark` continuam protegidos quando a metodologia os trata como exceção.
- `reason` em `applied` é aceito e validado (tipo e limite de 500 caracteres) para manter o mesmo contrato de entrada, mas não é gravado: `decisionReason` fica nulo em `applied` e preenchido só em `rejected`.
- A decisão `applied`/`rejected` não tem endpoint de métrica: o aceite é a própria linha da Calibração com `status`/`decidedAt`; `GoalsService.delete` continua removendo planos por `goalId` e a Calibração sai pela FK em cascata, sem recriação em background.
- No frontend, `decideCalibration` passa a aceitar `decision: "applied" | "rejected"` e o `CalibrationCard` ganha a prop opcional `onApplied?: () => void`; a ação "Calibrar plano" aparece em `partial`/`final` aplicável, pede confirmação no próprio cartão, desabilita o botão durante o envio e exibe `message` do servidor em pt-BR em qualquer recusa (inclusive `AGE_POLICY`); no sucesso atualiza a visão para `applied` (com a decisão registrada) e chama `onApplied`. A página `/training-plan` passa `loadPlansData` como `onApplied`; o Dashboard atualiza os dados de plano da semana atual/seguinte.
- A validação de contrato segue o LLD como fonte das regras e da mensagem; a forma de `content` e da visão não muda nesta tarefa.
- A aplicação preserva sempre o `type` da sessão (decisão confirmada e `CA1` corrigido): a proposta da T05 só emite diff com o mesmo tipo e o recálculo de uma sessão de qualidade altera apenas `plannedDistance`, `plannedPace` e `notes` dentro do tipo existente. Sessões alvo ausentes do diff (como `race` e `benchmark`) ficam intactas, sem erro.

## Arquivos e interfaces

- `veltra-backend/src/training-plans/plan-calibration.ts`: tipos de aplicação (`CalibrationPlanApplication`/`CalibrationSessionUpdate` ou equivalentes) e função pura `applyCalibrationDiffToPlan(plan, sessions, weekDiff)` que aplica `changes` nas sessões alvo preservando os demais campos e devolve `sessions` finais e `plannedWeeklyKm`.
- `veltra-backend/src/training-plans/training-plans.service.ts`: `decideCalibration` aceita `applied` e chama a aplicação transacional; `validateCalibrationDecision` aceita `applied`/`rejected` (em `applied`, motivo não persistido); método privado de aplicação que trava Calibração → planos → sessões, recalcula o pacote no estado atual, valida idade e grava sessões, `plannedWeeklyKm` e a decisão.
- `veltra-backend/src/training-plans/plan-calibration.spec.ts`: casos puros de aplicação do diff, preservação de campos e idade/guarda.
- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: casos de aplicação transacional, lock/rollback, estado atual, `plannedWeeklyKm`, `CALIBRATION_DECIDED`, erro de regra, `404` e `applied` como aceite; mocks de manager ganham repositórios de plano/sessão para a transação.
- `veltra-backend/src/goals/goals.service.spec.ts`: cascata/exclusão e ausência de recriação de plano/Calibração.
- `veltra-frontend/src/lib/api/calibrations.ts`: `decideCalibration(calibrationId, decision: "applied" | "rejected", reason?)` e mensagens de erro em pt-BR (incluindo `AGE_POLICY`).
- `veltra-frontend/src/components/ui/calibration-card.tsx`: `CalibrationCard` com prop `onApplied?`, ação "Calibrar plano" + confirmação, estado `applied` com decisão registrada, envio desabilitado e erro do servidor em pt-BR.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: passa `onApplied={() => void loadPlansData()}` ao `CalibrationCard`.
- `veltra-frontend/src/app/(authenticated)/dashboard/page.tsx`: passa callback de atualização dos planos da semana atual/seguinte ao `CalibrationCard`.
- `docs/features/07-critical-plan-coaching/tasks/06-plan-calibration-apply/manual-review.md`: registro do roteiro manual do CA5 (criado na implementação).

## Testes existentes que mudam

- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: os casos existentes de `decideCalibration` que esperavam `INVALID_CALIBRATION_DECISION` para `decision: "applied"` passam a usá-lo como decisão válida e novo caso inválido; o harness de transação passa a fornecer repositórios mockados de `TrainingPlan`/`TrainingSession` com lock por `pessimistic_write` e os casos de rejeição continuam iguais.
- `veltra-backend/src/training-plans/plan-calibration.spec.ts`: mantém os casos de diff/hash da T05 e ganha os casos de aplicação; nenhum existente é reescrito além da adaptação de tipos.
- `veltra-backend/src/goals/goals.service.spec.ts`: o caso de exclusão em cascata é estendido/confirmado para a Calibração removida com o plano.
- Nenhum teste de frontend existe (`LLD §18.3`); a prova de UI é a revisão humana e o roteiro manual.

## Mudança de dados

Nenhuma. Sem migration versionada (`LLD §20`), sem seed ou backfill.

## Documentos atualizados

- `docs/lld.md`, §8.1 Endpoints e §8.16 Calibração do plano: registrar a decisão `applied`, a aplicação transacional com trava plano → sessões, o recálculo no estado atual, a preservação de dia/tipo/realizados/`frozenAt`/Meta, `plannedWeeklyKm` e o aceite da métrica, trocando os marcadores `F07-T06, planejado` pelo as-built.
- `docs/lld.md`, §8.8 Edição de sessão, §13.2 Ajustes de plano e §4.2 Observações de modelagem: registrar o reuso da ordem de trava plano → sessões pela aplicação da Calibração, a revalidação da política de idade no estado final e a remoção do marcador de que a aplicação transacional ficava para a T06.
- `docs/lld.md`, §17.3 Client HTTP, §17.5 Design system e §17.6 Páginas e dados: registrar `decideCalibration` com `applied`, a ação "Calibrar plano" e o estado `applied` no `calibration-card`, e o recarregamento dos planos no Plano/Dashboard.
- `docs/lld.md`, §19.1 Novo endpoint autenticado e §20 Lacunas e cuidados conhecidos: retirar o marcador `F07-T06, planejado` e descrever a aplicação transacional, a preservação de semanas congeladas e a dependência de `synchronize`.
- `docs/features/07-critical-plan-coaching/tasks/06-plan-calibration-apply/task.md`: status para `em andamento`.
