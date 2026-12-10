# 03: Propostas de ajuste e decisões do atleta

**Status:** em andamento

**Objetivo:** Em um relato leve, o coach propõe reduzir o volume das sessões futuras; o atleta aplica ou rejeita cada proposta, a aplicação muda o plano no servidor e a decisão fica registrada e visível ao reabrir a conversa.

**Escopo:** Contrato novo de proposta de orientação com `kind` (`session_change` por padrão), `key` estável, `reportId` e o retrato `before`/`changes`; mantém a validação e o limite de 5 propostas do chat. Redução de volume como uma ou mais `session_change` em sessões futuras, inclusive o que resta da semana atual, dentro de ±25% de distância, ±10% de pace, dia único e política de idade. Decisões append-only no relato (`applied`/`rejected`, motivo opcional e retrato da proposta); endpoint autenticado de aplicar/rejeitar que valida e executa a edição de sessão antes de gravar `applied`, e não grava decisão quando a regra recusa. Rotas de leitura dos relatos por conversa e o cliente do frontend; cards de proposta no chat com aplicar/rejeitar persistidos, mensagem de erro do servidor e histórico de decisões. Ficam de fora: `return_session`, `progression_freeze`, pergunta de acompanhamento e congelamento.

**Bloqueada por:** 02 — Classificação de risco e orientação de segurança.

**Decisões consumidas de outras tarefas:** 01 — Alerta de orientação e relato no coach: entidade, estados e privacidade do relato. 02 — Classificação de risco e orientação de segurança: enum de risco, `self_care` como única faixa que permite propostas e o default conservador.

**LLD de origem:** §8.8 — Edição de sessão; §11.1 — Limites; §11.7 — Validação; §11.9 — Balanço semanal (padrão de decisões append-only); §17.3 — Client HTTP; §17.4 — Chat do coach; §17.5 — Design system; §19.1 — Novo endpoint autenticado.

**LLD a atualizar:** §11 — propostas e decisões do relato; §17.3–§17.5 — cliente, chat e cards; §19.1 — rota nova; §20 — aplicação não atômica do balanço mantida.

## Critérios de aceite

- [ ] **CA1** · Em relato `self_care`, o coach pode propor até 5 `session_change` em sessões futuras e não concluídas, cada uma com `key`, diff de antes/depois e motivo, sem alterar o comportamento do chat sem relato; sessão já concluída é recusada como `PAST_OR_REST`.
- [ ] **CA2** · Aplicar uma proposta chama o servidor, altera a sessão no plano e grava `applied`; uma recusa de regra (`AGE_POLICY`, `DAY_COLLISION`, `REST_SESSION` etc.) mostra a mensagem em pt-BR, não muda o plano e não grava decisão.
- [ ] **CA3** · Rejeitar grava `rejected` com motivo opcional e o plano continua exatamente como estava.
- [ ] **CA4** · As decisões são append-only, aparecem no card ao reabrir a conversa e não são apagadas por uma nova mensagem; chave já decidida devolve `PROPOSAL_DECIDED` e chave inexistente devolve `PROPOSAL_NOT_FOUND`.
- [ ] **CA5** · Relato e decisões de outro atleta não são devolvidos; a lista por conversa é escopada e conversa de outro atleta devolve lista vazia.
- [ ] **CA6** · O histórico de propostas antigas do chat (sem `kind`, sem `reportId`) continua funcionando com o aplicar/descartar local.
- [ ] **CA7** · `health-guidance.service.spec.ts` prova aplicação, rejeição, erros e histórico; `proposal-validation.service.spec.ts` prova a proposta de sessão inalterada; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
