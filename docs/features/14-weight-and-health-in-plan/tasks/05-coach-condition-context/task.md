# 05: Condições de saúde no contexto do coach

**Status:** a fazer

**Objetivo:** dar ao **Coach** o contexto das **Condições de saúde** ativas do atleta no chat, no **Balanço semanal** e na **Avaliação do coach**, com regras de prompt que impedem diagnóstico/classificação e escrita pela IA, sem criar tarefa, tier, timeout ou fornecedor novo.

**Escopo:** entram o snapshot de `HealthConditionsService` no `CoachService.buildContext` (chat e streaming), o contexto e o hash do **Balanço semanal** (`condicoesDeSaude`, regeração de `partial`, `final` congelada), o contexto da **Avaliação do coach** (`GoalsService.assess`/`goal-assessment`), a regra compartilhada `HEALTH_CONDITIONS_RULES` nos prompts de `coach_reply`, `weekly_review` e `goal_assessment`, e asserções nos specs existentes de `coach`, `weekly-reviews`, `ai` e `goal-assessment`. Ficam de fora a recepção/alteração de condição pela IA, novos tipos de proposta, novas tarefas de IA, a validação de propostas (`CONDITION_CAP` está na 03) e a interface.

**Bloqueada por:** `01 — Condições de saúde no backend`.

**Decisões consumidas de outras tarefas:** `01 — Condições de saúde no backend`: snapshot de condições, lista de categorias, restrição e regra de consentimento.

**LLD de origem:** §11.1 — Limites; §11.3 — Contexto enviado à IA; §11.4 — Prompt do sistema; §11.9 — Balanço semanal; §12 — AI service; §12.1 — Roteamento de modelos; §19.4 — Nova regra de IA.

**LLD a atualizar:** §11.3; §11.4; §11.9 (contexto/hash); §12; §12.1; §19.4; §20 — Lacunas e cuidados conhecidos (custo de IA); HLD §6.5, §6.9, §6.11, §9 (item 7) e §10 (confiabilidade/observabilidade).

## Critérios de aceite

- [ ] **CA1** · `CoachService.buildContext` (compartilhado por `POST /coach/chat` e `POST /coach/chat/stream`) inclui o bloco de **Condições de saúde** com condições e restrição quando `getSnapshot` não é nulo e o omite sem consentimento/sem condição; respostas, SSE, propostas e rejeições existentes mantêm o formato.
- [ ] **CA2** · O **Balanço semanal** recebe as condições em `healthConditions`/`condicoesDeSaude` no contexto e no hash; snapshot ausente não muda o hash existente; mudar condição que altere o snapshot muda o hash e regera `partial` na próxima leitura sob a trava existente; `final` não é regerada; a forma de resposta pública não muda.
- [ ] **CA3** · A **Avaliação do coach** inclui condições e restrição no contexto `goal_assessment`; códigos de inconsistência, evidências, fallback determinístico e contrato de resposta não mudam; sem condições o contexto permanece equivalente ao atual.
- [ ] **CA4** · `HEALTH_CONDITIONS_RULES` entra no prompt de `coach_reply`, `weekly_review` e `goal_assessment`, proibindo criação/alteração/remoção de condição, decisão da restrição, diagnóstico/prescrição, classificação/inferência por peso/IMC/medidas/atividades/conversa e escrita de plano, e orientando comentário em texto e propostas pelos mecanismos existentes; nenhuma tarefa, tier, timeout, teto, fornecedor ou porta nova é criada e nenhuma condição/plano é gravado pela IA.
- [ ] **CA5** · Asserções acrescentadas em `coach.service.spec.ts`, `weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts`, `ai.service.spec.ts` e `goal-assessment.spec.ts` provam os cenários e a regressão; `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados e `npm run build` passam; HLD/LLD são atualizados com o as-built.
