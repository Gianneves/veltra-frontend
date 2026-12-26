# 06: Aplicação da Calibração do plano

**Status:** a fazer

**Objetivo:** aplicar a Calibração do plano inteira de uma vez, recalculando apenas as sessões futuras do restante do plano (paces, volume, longão e qualidade), preservando semana 1, dias/semanas passados, sessões concluídas, semanas congeladas, a data da Meta e a política de idade, e registrar a decisão `applied` que conta como aceite.

**Escopo:** entram a decisão `applied` na rota existente, a transação com trava plano → sessões, o recálculo do pacote no estado atual, a atualização somente de sessões alvo preservando dia/tipo/estado/vínculos/realizados, a revalidação de idade e guarda de salto, o recálculo de `plannedWeeklyKm`, a contagem de aceite, a ação "Calibrar plano" no `calibration-card` e o recarregamento dos planos na tela com erros em pt-BR. Ficam de fora mudanças de contrato da proposta/estados (05) e qualquer alteração automática sem a decisão do atleta.

**Bloqueada por:** 05 — Proposta da Calibração do plano.

**Decisões consumidas de outras tarefas:** 05 — Proposta da Calibração do plano: entidade, estados, rotas, visão, formato de `content.changes`, hash e regra de sessões alvo (semana 1/passado/concluídos/`frozenAt` fora); 01 — Metodologia de plano baseada em evidência (metodologia de recálculo); 03 — Sessão de benchmark e resultado (Benchmark verificado na evidência).

**LLD de origem:** §8.1 — Endpoints; §8.16 — Calibração do plano; §8.8 — Edição de sessão (ordem de trava e transação); §8.4 — Volume e longão; §8.5 — Fases; §8.6 — Quantidade de qualidade e layout; §8.7 — Construção das sessões; §8.13 — Congelamento da progressão; §13.2 — Ajustes de plano; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado.

**LLD a atualizar:** §8.1 — Endpoints; §8.16 — Calibração do plano; §8.8 — Edição de sessão (reuso da trava); §13.2 — Ajustes de plano; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §20 — Lacunas e cuidados conhecidos (registrar aplicação transacional da Calibração e remover marcadores do escopo).

## Critérios de aceite

- [ ] **CA1** · `POST /training-plans/calibration/:calibrationId/decision` com `decision: "applied"` roda em transação com a mesma ordem de trava plano → sessões do LLD §8.8, escopa por `id + userId` e tipa o erro de regra; recalcula o pacote no estado atual da Meta/plano/evidência/idade, atualiza somente sessões alvo (semana > semana 1, não-`rest`, não concluídas, data local ≥ hoje, plano sem `frozenAt`), preserva dia, tipo, `completed`, vínculos, campos realizados e notas não aplicáveis, e altera distância/pace/notas (e tipo quando a proposta de qualidade mudar) conforme o diff.
- [ ] **CA2** · A aplicação recalcula paces, volume, longão e qualidade nas semanas futuras com a metodologia atual, reaplica a política de idade e a guarda de salto de sessão única, preserva `goal.targetDate`, `goal.targetDistance`, `goal.targetTime` e semanas com `frozenAt` do F06, e nunca altera a semana 1 nem dias/semanas passados ou sessões concluídas.
- [ ] **CA3** · Depois de aplicar, `plannedWeeklyKm` de cada semana tocada é recalculado como a soma das distâncias planejadas não-descanso do estado final; a Calibração fica `applied` com `decidedAt`, não pode ser aplicada/rejeitada de novo (`CALIBRATION_DECIDED`), não nasce outra para a mesma semana 1 e a decisão alimenta o aceite da métrica "Aceite de proposta" (a rejeição já registrada em 05 alimenta a rejeição).
- [ ] **CA4** · Erro de regra (`AGE_POLICY`, `CALIBRATION_NOT_APPLICABLE`, `CALIBRATION_NOT_READY`, sessão/plano inexistente ou concorrente) aborta a transação sem alterar nenhuma sessão nem gravar decisão, propaga o erro em pt-BR e mantém a Calibração disponível para nova tentativa; plano de outro atleta responde `404`, e plano removido pela exclusão da Meta não é recriado.
- [ ] **CA5** · O `calibration-card` em `partial`/`final` mostra a ação "Calibrar plano" e, ao confirmar, envia a decisão `applied`, desabilita a ação durante o envio, mostra o erro do servidor em pt-BR quando recusado e, no sucesso, atualiza o estado para `applied` e recarrega os planos da página para refletir as sessões alteradas na semana/futuras.
- [ ] **CA6** · Os specs de `TrainingPlansService`/`plan-calibration` cobrem aplicação de pacote completo, somente sessões alvo, semana 1/passado/concluídos/`frozenAt` intactos, `race` e data da Meta preservados, idade/guarda, `plannedWeeklyKm` final, transação/lock e falha sem decisão; os testes de `GoalsService`/calibração cobrem cascata/exclusão e outro atleta; `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` passam.
