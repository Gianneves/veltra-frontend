# 05: Pergunta após a sessão de retorno

**Status:** em andamento

**Objetivo:** Quando a sessão de retorno é concluída, o coach pergunta como o atleta se sentiu na conversa e no ponto da sessão concluída; a resposta fecha o relato e define o próximo passo, sem repetir a cobrança se o atleta não responder.

**Escopo:** `GET /health-guidance/reports/active` para a página do plano; na primeira leitura da conversa ou do plano, relato `awaiting_return` com a sessão concluída passa a `awaiting_follow_up` e grava **uma** mensagem fixa do coach em pt-BR, com `followUpMessageId`, `followUpAskedAt` e a trava `health-guidance:follow-up:<reportId>` (`SET NX`, 60 s) para não duplicar em leituras concorrentes. Componente `return-session-card` no ponto da sessão concluída, com a mesma pergunta e link para a conversa; o chat passa a aceitar `?conversationId=` para abrir o fio certo. A resposta é a próxima mensagem da conversa enquanto o relato está `awaiting_follow_up`; ela recalcula o risco, fecha o relato (`followUpAnsweredAt`) e o coach recomenda retomar o plano, ajustar de novo ou procurar ajuda profissional. Se a resposta indicar piora ou urgência, o coach encaminha e não propõe novo treino; se indicar melhora, pode propor uma `session_change` pelas regras de 03. Sem resposta, a pergunta não se repete; o plano fica como está e o alerta continua disponível. Ficam de fora: push, e-mail e qualquer notificação fora do produto.

**Bloqueada por:** 04 — Sessão de retorno.

**Decisões consumidas de outras tarefas:** 01 — Alerta de orientação e relato no coach: entidade e estados. 02 — Classificação de risco e orientação de segurança: risco máximo e supressão fora de `self_care`. 04 — Sessão de retorno: `returnSessionId`, status `awaiting_return` e conclusão pelo pareamento.

**LLD de origem:** §8.9 — Pareamento de atividades; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.7 — Validação; §16 — Redis e processamento assíncrono; §17.5 — Design system; §17.6 — Páginas e dados.

**LLD a atualizar:** §11 — pergunta e resposta do retorno; §16 — chave do follow-up; §17.5 e §17.6 — card da sessão e link da conversa; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · A primeira leitura da conversa ou do plano depois da conclusão da sessão de retorno grava **uma** pergunta fixa do coach, em pt-BR; a segunda leitura não duplica e a trava impede duas gravações concorrentes.
- [ ] **CA2** · A pergunta aparece na conversa e no ponto da sessão concluída, com link que abre o fio correto; ela não depende de push nem de notificação fora do produto.
- [ ] **CA3** · A resposta do atleta fecha o relato e o coach recomenda retomar o plano, ajustar de novo ou procurar ajuda profissional, conforme o relato.
- [ ] **CA4** · Resposta que indica piora ou urgência recebe orientação profissional e **nenhuma** proposta de novo treino; resposta de melhora pode receber uma proposta de ajuste pelas regras existentes.
- [ ] **CA5** · Sem resposta, a pergunta não se repete, o plano permanece como estava e o alerta de orientação continua disponível.
- [ ] **CA6** · `health-guidance.service.spec.ts` prova a pergunta única, a trava, a resposta, o fechamento e o risco; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
