# 01: Alerta de orientação e relato no coach

**Status:** em andamento

**Objetivo:** O atleta vê o alerta de orientação na sessão expandida do plano e no detalhe da atividade, abre o coach a partir dele e tem o relato de desconforto registrado na conversa, sem que o texto de saúde seja duplicado em outra tabela.

**Escopo:** Componente `orientation-alert` com o texto de parar ao sentir dor ou desconforto, avisar o coach e a ação para abrir `/coach/chat?report=discomfort`; uso na sessão expandida de `/training-plan` e no detalhe de `/activities/[id]`, sempre visível e sem bloquear a tela. No chat, modo de relato com campo pré-preenchido e texto de apoio (onde, quando, durante ou depois, se passou ou continua, o que estava fazendo), sem envio automático. Entidade `discomfort_reports` com escopo por usuário e conversa, FK em cascata para a conversa, `status`, `risk` nullable, vínculos de mensagem/sessão, decisões e timestamps; detecção de sinal de saúde no backend (incluindo “desconforto”) e criação/continuação de **um** relato não fechado por conversa. Enquanto não há classificação de risco, nenhuma proposta de plano é exposta em mensagem de relato. Ficam de fora: classificação de risco, orientação por faixa, propostas de ajuste, sessão de retorno, congelamento e pergunta de acompanhamento.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §11.2 — Endpoints; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.8 — Streaming; §17.4 — Chat do coach; §17.5 — Design system; §17.6 — Páginas e dados; §19.2 — Nova entidade.

**LLD a atualizar:** §3.2 — `AppModule`; §4.1 e §4.2 — `discomfort_reports`; §11 — entrada do relato no coach; §17.4–§17.6 — alerta, chat e páginas; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · O alerta de orientação aparece na sessão expandida do plano e no detalhe da atividade, em pt-BR, sem bloquear a tela, e aparece mesmo para quem nunca relatou desconforto.
- [ ] **CA2** · A ação do alerta abre o chat com o campo de relato pré-preenchido e o texto de apoio, sem enviar a mensagem sozinho; o atleta pode editar antes de enviar.
- [ ] **CA3** · Enviar uma mensagem com sinal de saúde cria um relato escopado pelo usuário e pela conversa; mensagens seguintes no mesmo relato não fechado são anexadas a ele, e uma mensagem depois de um relato fechado cria um novo.
- [ ] **CA4** · A tabela do relato não guarda o texto livre do relato nem da orientação; o texto continua nas mensagens da conversa, e o relato não é devolvido para outro atleta.
- [ ] **CA5** · Enquanto o relato está ativo e ainda não classificado, nenhuma proposta de plano é exibida na resposta do coach; o texto da orientação continua sendo respondido.
- [ ] **CA6** · `DELETE /coach/chat` remove as conversas, as mensagens e os relatos em cascata; o plano do atleta permanece.
- [ ] **CA7** · `health-guidance.service.spec.ts` prova criação, continuidade, escopo e cascade; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
