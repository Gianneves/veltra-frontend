# 06: Congelamento da progressão

**Status:** em andamento

**Objetivo:** Em um relato leve, o coach propõe congelar a progressão; aplicar limita as duas semanas seguintes ao volume da semana do relato, mantendo dias, tipos e sessões, e o plano mostra o congelamento.

**Escopo:** Tipo `progression_freeze` no contrato de proposta, com `weeks` limitado a 2 e `before`/`changes` com as semanas e os volumes. O servidor calcula a prévia a partir do plano da semana do relato e das duas semanas seguintes; se não houver semana seguinte, recusa com `NO_FUTURE_WEEK`. Aplicação pelo endpoint de decisão existente chama uma operação de plano que trava os planos na ordem plano → sessões, reduz proporcionalmente as distâncias das sessões não-descanso de cada semana acima da base, respeita os pisos do ajuste de volume (`long_run` 60% e mínimo de 3 km; qualidade até 10% de corte; demais mínimo de 3 km), mantém dia, tipo, pace e conclusão, grava `plannedWeeklyKm` do estado final e marca `frozenAt`/`frozenReason`. A operação é idempotente e não toca na semana atual nem em semanas passadas; um segundo congelamento não reduz abaixo da base. O plano mostra o selo de semana congelada com o motivo. Ficam de fora: endpoint de descongelar, regeneração automática e mudança de datas.

**Bloqueada por:** 03 — Propostas de ajuste e decisões do atleta.

**Decisões consumidas de outras tarefas:** 01 — Alerta de orientação e relato no coach: entidade e estados. 02 — Classificação de risco e orientação de segurança: proposta só em `self_care`. 03 — Propostas de ajuste e decisões do atleta: contrato (`kind`, `key`, `reportId`) e endpoint de decisão.

**LLD de origem:** §4.1 — Entidades e colunas; §8.4 — Volume e longão; §8.8 — Edição de sessão; §8.10 — Ajuste de volume por excesso; §13.2 — Ajustes de plano.

**LLD a atualizar:** §4.1 — colunas do plano; §8 — congelamento; §11 — tipo `progression_freeze`; §17.6 — selo no plano; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · Em relato `self_care`, a proposta de congelamento cobre as **duas semanas seguintes** ao relato e mostra o volume antes/depois; a semana atual e as passadas nunca entram.
- [ ] **CA2** · Aplicar limita cada semana acima da base ao volume da semana do relato, mantém dia, tipo, pace e conclusão das sessões, preserva `race` do corte proporcional (ela continua no volume da semana), não apaga nenhuma sessão e grava `plannedWeeklyKm` do estado final com `frozenAt`/`frozenReason`.
- [ ] **CA3** · Os pisos do ajuste de volume são respeitados; se os pisos impedirem chegar exatamente à base, o volume final fica o mais próximo possível e o card mostra o resultado.
- [ ] **CA4** · A operação é idempotente: aplicar de novo não reduz abaixo da base; sem semanas seguintes, devolve `NO_FUTURE_WEEK` sem mudar o plano nem gravar decisão.
- [ ] **CA5** · Planos de outro atleta não são tocados; a semana atual e as passadas permanecem iguais; o plano mostra o selo de congelado com o motivo.
- [ ] **CA6** · `training-plans.service.spec.ts` prova o cálculo, os pisos, a idempotência, o escopo e os campos; `health-guidance.service.spec.ts` prova a prévia e a aplicação; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
