# 04: Propostas e decisões do balanço

**Status:** em andamento

**Objetivo:** O balanço propõe mudanças de sessão para as semanas seguintes e o atleta aplica ou rejeita cada uma, com o histórico do que decidiu preservado.

**Escopo:** Contexto das até 3 semanas seguintes com sessões numeradas; prompt, parsing e persistência das propostas; validação compartilhada de 01; chave estável por proposta; `POST /weekly-reviews/:reviewId/proposals/:proposalKey/decision`; aplicação pelo `PUT` de edição e registro de `applied`; rejeição com motivo opcional e registro de `rejected`; histórico append-only que sobrevive à atualização das propostas; extração do cartão de proposta do chat para `components/ui/proposal-card.tsx`, usado pelo chat e pelo balanço. Ficam de fora: proposta de volume por semana e endpoint próprio de aplicação.

**Bloqueada por:** 01 — Validação de propostas compartilhada; 02 — Balanço da semana na leitura; 03 — Ciclo de vida do balanço.

**Decisões consumidas de outras tarefas:** 01 — Validação de propostas compartilhada: forma da proposta, códigos e mensagens de rejeição; 02 — Balanço da semana na leitura: payload e `proposals`/`decisions` na revisão; 03 — Ciclo de vida do balanço: congelamento no final.

**LLD de origem:** §8.8 — Edição de sessão; §11.1 — Limites; §11.7 — Validação; §17.3 — Client HTTP; §17.4 — Chat do coach; §17.5 — Design system; ADR-0002.

**LLD a atualizar:** §11 — subseção do balanço semanal (propostas e decisões); §17.4 e §17.5 — cartão compartilhado; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · O balanço propõe até 5 mudanças, uma por sessão futura das até 3 semanas seguintes; a semana avaliada, as semanas passadas e os dias passados nunca recebem número. O descanso entra no contexto com número para ser ativado; a proposta que transforma um treino em descanso numera o treino, não o descanso resultante. Se o modelo propuser outra edição num descanso, vale a validação compartilhada do chat.
- [ ] **CA2** · Proposta passada, com ativação de descanso incompleta (sem tipo, distância e pace), fora da faixa, acima da idade, vazia, malformada ou com colisão de dia é recusada com o código e a mensagem do chat, sem aparecer como aplicável.
- [ ] **CA3** · Aplicar uma proposta válida altera só a sessão alvo pelo `PUT`, e só depois do sucesso a decisão `applied` é registrada; recusa do servidor mostra a mensagem em pt-BR e não registra decisão.
- [ ] **CA4** · Rejeitar registra `rejected` com o motivo da proposta e, quando houver, o motivo escrito pelo atleta, mantendo o plano intacto; decisão em revisão de outro atleta devolve `404`; chave inexistente ou já decidida devolve `400`.
- [ ] **CA5** · Atualizar as propostas de uma revisão parcial não apaga decisões anteriores; a revisão final mantém propostas congeladas e continua aceitando decisão.
- [ ] **CA6** · O chat usa o cartão extraído com o mesmo diff, botões e mensagens de antes; o balanço usa o mesmo cartão e mostra o motivo da recusa do servidor.
- [ ] **CA7** · `weekly-reviews.service.spec.ts` e `src/coach/coach.service.spec.ts` passam; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
