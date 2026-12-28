# 04: Treino de força no dia do Plano e rótulo de Aderência

**Status:** em andamento

**Objetivo:** exibir no dia do Plano o Treino de força daquela data ao lado da Sessão (inclusive no dia de descanso), com a ação "Ver treino", e renomear o rótulo da métrica de aderência do Balanço semanal para "Aderência" quando ela passa a contar Sessões e Treinos de força.

**Escopo:** entram o carregamento dos Treinos de força em `/training-plan`, o bloco compacto do treino no dia correspondente com o link "Ver treino" para `/strength-workouts/[id]`, o tratamento não bloqueante de falha dessa leitura com aviso e "Tentar novamente", e a troca do rótulo da métrica no `weekly-review-card` de "Sessões" para "Aderência". Ficam de fora backend e client/rotas do Treino de força (01 e 03), contexto do coach/Balanço (02), alteração de Sessão, Sessão de descanso, Próximo treino, Dashboard, Analytics, Volume planejado, alertas ou Política de idade.

**Bloqueada por:** 03 — Área de Treinos de força no frontend.

**Decisões consumidas de outras tarefas:** 03 — Área de Treinos de força no frontend: `getStrengthWorkouts()`/tipos do Treino de força e a rota `/strength-workouts/[id]`; 01 — Treino de força no backend: o formato do treino retornado (id, date, name, completed, exercises).

**LLD de origem:** §8.18 — Treino de força; §11.9 — Balanço semanal; §17.5 — Design system; §17.6 — Páginas e dados; §18.3 — Testes existentes.

**LLD a atualizar:** §17.5 — Design system; §17.6 — Páginas e dados; §18.3 — Testes existentes; §20 — Lacunas e cuidados conhecidos (remover os marcadores `(F10, planejado)` do Plano/cartão e registrar o as-built); HLD §5.1 e §6.14; `docs/design-system.md`.

## Critérios de aceite

- [ ] **CA1** · `/training-plan` carrega os Treinos de força uma vez e, para cada dia de cada semana exibida, mostra o Treino de força da data correspondente ao lado da Sessão com a ação "Ver treino" que abre `/strength-workouts/[id]`; a data do dia é calculada a partir de `weekStart` + `dayOrder` no calendário local, sem deslocar por UTC.
- [ ] **CA2** · O Treino de força aparece ao lado de qualquer Sessão, inclusive `rest`; o dia sem treino fica como antes; a Sessão de descanso continua não concluível e não é alterada; o treino em dia de prova/benchmark também aparece sem criar colisão ou mudar o funcionamento do plano.
- [ ] **CA3** · Falha ao carregar os Treinos de força em `/training-plan` mostra aviso não bloqueante em pt-BR com "Tentar novamente" e mantém o Plano de corrida visível e interativo; não derruba a tela nem impede carregar plano, metas ou outros dados.
- [ ] **CA4** · O `weekly-review-card` mostra o rótulo "Aderência" no lugar de "Sessões" para `completedSessions / plannedSessions`, sem mudar a forma da resposta nem o cálculo no frontend; Dashboard, Analytics, Atividades, chat e demais telas continuam sem exibir Treino de força.
- [ ] **CA5** · `npx tsc --noEmit` passa no frontend; o roteiro manual da spec §8.3 (itens 1, 4, 9 e 13) é executado e registra o resultado esperado; HLD/LLD/design system são atualizados com o as-built e sem os marcadores `(F10, planejado)` do escopo restante.
