# 02: Classificação de risco e orientação de segurança

**Status:** em andamento

**Objetivo:** Um relato de desconforto é classificado em urgência, avaliação profissional ou cuidado leve; urgência e avaliação recebem a orientação de segurança em pt-BR e não podem gerar proposta de plano, enquanto o caso leve volta a permitir ajustes.

**Escopo:** Tarefa de IA `health_guidance` no `AiService` e no `AiModelRouter`, com tier `premium`, temperatura `0`, timeout de `20 s`, teto de `300` tokens e saída `{ risk }`; parser tolerante a JSON inválido. Preenchimento de `risk` no relato, com o maior risco já observado; falha, saída inválida, timeout ou ausência de fornecedor classifica como `professional`. Instruções de segurança no prompt do `coach_reply` por faixa: emergência (parar, não continuar, procurar atendimento de emergência), avaliação (procurar ajuda profissional antes de voltar a treinar) e cuidado leve (pode ajustar o plano), sempre sem diagnóstico e sem prescrição. Supressão das propostas brutas fora de `self_care`, sem expor rejeição; relato de urgência ou avaliação fecha em `closed`, relato leve permanece em `guidance`. Ficam de fora: novos tipos de proposta, sessão de retorno, congelamento, decisões persistidas e pergunta de acompanhamento.

**Bloqueada por:** 01 — Alerta de orientação e relato no coach.

**Decisões consumidas de outras tarefas:** 01 — Alerta de orientação e relato no coach: entidade, estados, escopo e privacidade do relato; detecção de sinal de saúde e vínculo com a conversa.

**LLD de origem:** §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.7 — Validação; §12 — AI service; §12.1 — Roteamento de modelos; §13.3 — Alertas; §19.4 — Nova regra de IA.

**LLD a atualizar:** §11 — classificação e supressão; §12, §12.1 e §12.2 — tarefa, tier, teto e custo; §19.4 — receita cumprida; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · Relato com sinal de urgência recebe orientação para parar, não continuar o treino e procurar atendimento de emergência, e **nenhuma** proposta de plano é exibida.
- [ ] **CA2** · Relato que pede avaliação profissional recebe orientação para procurar ajuda antes de voltar a treinar, e **nenhuma** proposta de plano é exibida.
- [ ] **CA3** · Relato de desconforto leve ou excesso de treino pode receber proposta de ajuste, com o texto em pt-BR e sem diagnóstico, prescrição ou tratamento.
- [ ] **CA4** · Falha, timeout, saída inválida ou ausência de fornecedor na classificação resulta em `professional`; a dúvida nunca vira `self_care`.
- [ ] **CA5** · O risco do relato é o maior já observado; uma mensagem que escala o risco não volta a permitir propostas no mesmo relato.
- [ ] **CA6** · Relato de urgência/avaliação fecha em `closed` e uma nova mensagem de saúde na mesma conversa cria outro relato; relato leve permanece em `guidance` e pode receber propostas depois.
- [ ] **CA7** · `ai.service.spec.ts` prova o parser e a tarefa; `health-guidance.service.spec.ts` prova a classificação, o default e a supressão; `npx jest` nos specs tocados, `npx eslint` nos arquivos alterados e `npm run build` passam.
