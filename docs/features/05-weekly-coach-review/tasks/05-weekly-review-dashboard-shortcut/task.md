# 05: Atalho do balanço no dashboard

**Status:** em andamento

**Objetivo:** O dashboard aponta para o balanço mais recente e abre a semana dele no plano; quando a semana atual não tem plano, mostra o caminho para criar ou gerar.

**Escopo:** `GET /weekly-reviews/latest` com a revisão mais recente e o estado da semana atual; cartão de descoberta no dashboard; foco e expansão da semana por `/training-plan?week=<weekStart>`, inclusive semana passada com o histórico ligado; bloco de semana atual sem plano. Ficam de fora: página própria de histórico, item de sidebar e qualquer conteúdo duplicado do balanço.

**Bloqueada por:** 02 — Balanço da semana na leitura; 03 — Ciclo de vida do balanço.

**Decisões consumidas de outras tarefas:** 02 — Balanço da semana na leitura: contrato da revisão e estados; 03 — Ciclo de vida do balanço: parcial, final e `pending`.

**LLD de origem:** §8.1 — Endpoints; §17.6 — Páginas e dados; §19.3 — Nova página no frontend (referência para estados e navegação).

**LLD a atualizar:** §11 — subseção do balanço semanal (`latest`); §17.6 — dashboard e plano.

## Critérios de aceite

- [ ] **CA1** · `GET /weekly-reviews/latest` devolve a revisão da semana atual quando existe, senão a de maior `weekStart`, senão `null`, junto do estado da semana atual; a resposta é escopada por usuário e dispara a semana atual quando elegível.
- [ ] **CA2** · O cartão do dashboard abre `/training-plan?week=<weekStart>` já na semana do balanço, expandida; uma semana passada abre com o histórico visível.
- [ ] **CA3** · Semana atual sem plano mostra o bloco vazio com o caminho para criar ou gerar o plano, sem inventar balanço.
- [ ] **CA4** · Nenhuma página ou item de sidebar novo; carregamento, vazio e erro tratados em pt-BR.
- [ ] **CA5** · O caso de `latest` está coberto no `weekly-reviews.service.spec.ts`; `npx jest` no spec tocado, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
