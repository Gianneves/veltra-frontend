# 04: Sessão de retorno

**Status:** em andamento

**Objetivo:** Em um relato leve, o coach propõe uma sessão de retorno; o servidor escolhe o próximo dia de descanso, calcula um `recovery` curto e o atleta aplica; o descanso vira a sessão de retorno e o relato passa a aguardar a conclusão dela.

**Escopo:** Tipo `return_session` no contrato de proposta, sem o modelo escolher dia, distância ou pace: o servidor resolve o próximo dia de descanso depois de hoje no plano atual ou na semana seguinte, usa `recovery` de 3 km (clamp de 2 a 5 km), pace de recuperação do próprio plano (`recovery`, senão `easy + 20 s/km` limitado a `320..540`, senão `420`) e valida a idade. O item carrega `reportId`, `planId`, `sessionId`, `before` de descanso e `changes` de `recovery`, com nota curta de sessão de retorno. Aplicação pelo endpoint de decisão existente, usando a edição de sessão; grava `returnSessionId` no relato e muda o status para `awaiting_return`. Se não houver descanso futuro, a proposta é recusada com `NO_REST_DAY`; se a idade não permitir, com `AGE_CAP`. Na leitura, relato `awaiting_return` sem sessão (removida) ou com a sessão convertida em `rest` fecha em `closed`. O plano mostra a sessão de retorno como `recovery` com a nota. Ficam de fora: pergunta de acompanhamento, resposta do atleta e próximo passo.

**Bloqueada por:** 03 — Propostas de ajuste e decisões do atleta.

**Decisões consumidas de outras tarefas:** 01 — Alerta de orientação e relato no coach: entidade e estados do relato. 02 — Classificação de risco e orientação de segurança: proposta só em `self_care`. 03 — Propostas de ajuste e decisões do atleta: contrato (`kind`, `key`, `reportId`), endpoint de decisão e aplicação por edição de sessão.

**LLD de origem:** §8.3 — Cálculo de paces; §8.7 — Construção das sessões; §8.8 — Edição de sessão; §8.9 — Pareamento de atividades; §11.7 — Validação; §13.2 — Ajustes de plano.

**LLD a atualizar:** §8 — sessão de retorno e status do relato; §11 — tipo `return_session`; §13.2 — limite de idade na ativação; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · Em relato `self_care`, a proposta de retorno escolhe o próximo dia de descanso depois de hoje, calcula um `recovery` de 3 km com o pace de recuperação do plano e mostra dia, distância, pace e motivo antes de aplicar.
- [ ] **CA2** · Sem dia de descanso futuro, a proposta é recusada com `NO_REST_DAY`; se a idade não permitir a distância, é recusada com `AGE_CAP`, sem alterar o plano nem gravar decisão.
- [ ] **CA3** · Aplicar transforma o descanso em `recovery` de 3 km no mesmo dia, sem tocar nas outras sessões, e grava `returnSessionId` com o relato em `awaiting_return`.
- [ ] **CA4** · A sessão de retorno é concluída pelo pareamento normal, como qualquer sessão; `rest` continua nunca concluída.
- [ ] **CA5** · Se a sessão de retorno for removida ou convertida em `rest`, a leitura fecha o relato em `closed` e não cobra resposta.
- [ ] **CA6** · `health-guidance.service.spec.ts` prova a escolha do descanso, o cálculo, a idade, a aplicação e o fechamento; `training-plans.service.spec.ts` prova a edição da sessão de retorno; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados e `npm run build` passam.
