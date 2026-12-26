# 01: Novidade do coach no backend

**Status:** em andamento

**Objetivo:** persistir no backend o corte do primeiro acesso e a última versão vista de cada Balanço semanal e Insight do atleta, calcular a versão do conteúdo visível e expor `GET /coach/updates` e `POST /coach/updates/seen` para o atalho flutuante do coach.

**Escopo:** entram a coluna `users.coachShortcutStartedAt`, a entidade `coach_update_marks`, o módulo `coach-updates` com controller, service, DTOs e helper puro de versão, o baseline do primeiro acesso, a elegibilidade de Balanço do plano vigente e Insight concluído com conteúdo, o upsert de vistos e o spec unitário do service. Ficam de fora o avatar, o provider e os pontos de marcação do frontend (02), qualquer mudança nas rotas ou no ciclo do Balanço/Insight/chat e qualquer chamada de IA.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**Decisões consumidas de outras tarefas:** Nenhuma.

**LLD de origem:** §4.1 — Entidades e colunas (`users`, `coach_update_marks`); §4.2 — Observações de modelagem; §10 — Insights e aderência; §11.9 — Balanço semanal; §11.13 — Novidade do coach e atalho flutuante; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade.

**LLD a atualizar:** §3.2 — AppModule; §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §11.13 — Novidade do coach e atalho flutuante; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade; §20 — Lacunas e cuidados conhecidos (remover marcadores `(F09, planejado)` do escopo do backend e registrar o as-built); HLD §5.2, §6.12, §7, §8 e §11.

## Critérios de aceite

- [ ] **CA1** · `users.coachShortcutStartedAt` (timestamptz nullable) e `coach_update_marks` existem: `id` UUID v7 em `@BeforeInsert`, `userId` sem FK explícita, `kind` (`weekly_review` | `insight`), `contentId` UUID, `version` varchar, auditoria, único `(userId, kind, contentId)` e índice em `userId`; o módulo `coach-updates` é registrado no `AppModule` e importa `SessionModule`.
- [ ] **CA2** · A versão do Balanço usa o SHA-256 canônico de `{ final, content, metrics, proposals, lateActivities }` para revisão do usuário com `content` não nulo ligada a plano do plano vigente (meta `active` mais recente pelo `goalId`), calculando `metrics` e `lateActivities` pelos construtores puros de `weekly-review-context` com o relógio do servidor; decisões, timestamps, `id` e a diferença entre `pending`/`partial`/`failed` com conteúdo anterior não mudam a versão; `pending`/`failed` sem conteúdo e revisão de plano órfão, de meta antiga/inativa ou de outro atleta não são elegíveis. A canonicalização é reutilizada do `weekly-review-context` sem alterar o hash de insumo existente.
- [ ] **CA3** · A versão do Insight usa o SHA-256 canônico do conteúdo parseado de Insight `status = "completed"` com conteúdo não nulo e atividade do próprio usuário; `pending`, `failed`, conteúdo vazio/inválido e Insight de outro atleta não são elegíveis; regerar o mesmo conteúdo mantém a versão e conteúdo diferente cria versão nova.
- [ ] **CA4** · `GET /coach/updates` autenticado devolve `{ hasUnread }`: no primeiro acesso bem-sucedido (`coachShortcutStartedAt` nulo) grava o instante e cria marks baseline com a versão corrente de todo conteúdo elegível existente, respondendo `false`; depois devolve `true` se e somente se existe conteúdo elegível sem mark ou com versão diferente. `POST /coach/updates/seen` recebe `{ items: [{ kind, contentId }] }` validado por DTO (`kind` no enum, `contentId` UUID, pelo menos um item), inicializa o corte se necessário, faz upsert do mark da versão atual só dos itens elegíveis do próprio usuário, ignora itens de outro atleta/inexistentes/ocultos e devolve a novidade restante; a operação é idempotente e não chama IA nem altera conteúdo, plano, propostas, decisões ou conversas.
- [ ] **CA5** · O spec novo `src/coach-updates/coach-updates.service.spec.ts`, com repositórios e relógio dublados, cobre baseline do primeiro acesso, Balanço novo/atualizado/finalizado/nota de atividade atrasada, Balanço sem mudança real que não reacende, `pending`/`failed` sem conteúdo e com conteúdo anterior, Insight concluído/pendente/falho/conteúdo igual ou diferente, plano fora do vigente e outro atleta, marcação individual/lote/idempotente, `hasUnread` restante e ausência de chamada de IA/escrita de conteúdo; o controller novo fica sem spec próprio.
- [ ] **CA6** · `npx jest src/coach-updates/coach-updates.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam no backend; os documentos do escopo (HLD/LLD) são atualizados com o as-built e sem os marcadores `(F09, planejado)` do backend.
