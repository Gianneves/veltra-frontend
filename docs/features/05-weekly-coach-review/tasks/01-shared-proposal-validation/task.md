# 01: Validação de propostas compartilhada

**Status:** em andamento

**Objetivo:** O chat e o balanço semanal validam propostas com a mesma regra, os mesmos códigos e as mesmas mensagens, sem duas cópias da validação.

**Escopo:** Extrair do `CoachService` a validação de propostas — sessão futura e do atleta, passado/descanso, faixa de distância e pace, limite por idade, mudança vazia, bloco malformado e colisão de dia — para um serviço compartilhado do módulo `coach`, e fazer o chat delegar nele. Não muda rota, DTO, payload, tela, código de rejeição nem mensagem.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §11.7 — Validação; §11.1 — Limites; §11.5 — Parsing de propostas.

**LLD a atualizar:** §11.7 — Validação (registrar o serviço compartilhado).

## Critérios de aceite

- [ ] **CA1** · O chat continua aceitando e recusando as mesmas propostas, com os mesmos códigos (`INVALID_SESSION`, `PAST_OR_REST`, `OUT_OF_RANGE`, `AGE_CAP`, `EMPTY_CHANGES`, `MALFORMED`, `DAY_COLLISION`) e as mesmas mensagens em pt-BR.
- [ ] **CA2** · A validação é um serviço injetável, usado pelo `CoachService` e exportado pelo módulo `coach`, pronto para o balanço consumir com o mapa de sessões montado pelo contexto.
- [ ] **CA3** · `src/coach/coach.service.spec.ts` passa sem mudança de expectativa; `npx jest src/coach/coach.service.spec.ts`, `npx eslint` nos arquivos tocados e `npm run build` passam.
- [ ] **CA4** · Nenhuma regra de validação permanece duplicada no `CoachService`; a regra exposta é única e os limites não mudam.
