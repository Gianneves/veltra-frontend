# 03: Área de Treinos de força no frontend

**Status:** em andamento

**Objetivo:** permitir que o atleta, mesmo sem Meta ou Plano vigente, liste, crie, abra, edite, conclua/desfaça, copie e exclua os seus Treinos de força pela área **Treinos de força**, com histórico dos últimos registros por exercício e estados de carregamento, vazio e erro em pt-BR.

**Escopo:** entram o client `src/lib/api/strength-workouts.ts`, os tipos novos em `types.ts`, a preservação de `workoutId` no `ApiError` de `client.ts`, o item "Treinos de força" na sidebar, a área `/strength-workouts`, a criação `/strength-workouts/new` e o detalhe `/strength-workouts/[id]` com histórico "Últimos registros", edição, concluir/desfazer, copiar para outra data, excluir com confirmação, validação local em pt-BR, erro preservando o preenchimento e redirecionamento para o treino existente em colisão de data. Ficam de fora o backend (01), o contexto do coach/Balanço (02), a exibição no dia do Plano e o rótulo "Aderência" no `weekly-review-card` (04), componente novo em `components/ui`, token novo, runner de testes de frontend e mudanças em Dashboard/Análises/Atividades/chat.

**Bloqueada por:** 01 — Treino de força no backend.

**Decisões consumidas de outras tarefas:** 01 — Treino de força no backend: contrato das nove rotas, códigos `INVALID_STRENGTH_DATE`, `INVALID_STRENGTH_WORKOUT`, `STRENGTH_WORKOUT_DATE_TAKEN` (com `workoutId`) e `STRENGTH_WORKOUT_NOT_FOUND`, formato de `workout`/`exercises`/`history` e regras de colisão, cópia, conclusão e exclusão.

**LLD de origem:** §8.18 — Treino de força; §17.1 — App Router; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §18.3 — Testes existentes; §19.3 — Nova página no frontend.

**LLD a atualizar:** §17.1 — App Router; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §18.3 — Testes existentes; §20 — Lacunas e cuidados conhecidos (remover os marcadores `(F10, planejado)` das páginas do Treino de força e registrar o as-built); HLD §5.1 e §6.14.

## Critérios de aceite

- [ ] **CA1** · `src/lib/api/strength-workouts.ts` expõe leitura (`getStrengthWorkouts`, `getStrengthWorkoutByDate`, `getStrengthWorkout`) e mutações (`createStrengthWorkout`, `updateStrengthWorkout`, `completeStrengthWorkout`, `uncompleteStrengthWorkout`, `copyStrengthWorkout`, `deleteStrengthWorkout`) pelo `api` existente, com tipos novos em `types.ts` e `workoutId` preservado no `ApiError`; mutações devolvem `{ ok, workout?, code?, message?, workoutId? }` com a mensagem do servidor em pt-BR.
- [ ] **CA2** · A sidebar tem o item "Treinos de força" para `/strength-workouts`; a área lista os treinos por data com nome, situação (feito/planejado), quantidade de exercícios e "Ver treino", funciona sem Meta ou Plano vigente e trata carregamento, lista vazia "Você ainda não tem treinos de força." e erro com "Tentar novamente".
- [ ] **CA3** · `/strength-workouts/new` tem formulário de data (passada, hoje ou futura), nome e uma lista editável de exercícios (nome, séries, repetições, carga em kg), valida em pt-BR os mesmos critérios do backend, impede salvar sem nome/exercício ou com valores inválidos, ao escolher uma data com treino existente (via `getStrengthWorkoutByDate`) ou ao receber `STRENGTH_WORKOUT_DATE_TAKEN` leva ao treino existente sem criar outro, e em erro de salvar mantém o preenchimento e permite tentar de novo.
- [ ] **CA4** · `/strength-workouts/[id]` mostra nome, data, situação, exercícios e o histórico "Últimos registros" de cada exercício (até três, com estado vazio em pt-BR), permite editar nome/exercícios antes ou depois de concluído sem remover o último exercício, alterna "Marcar como feito"/"Desfazer conclusão", copia para outra data (sem copiar a situação de concluído e com data ocupada levando ao treino existente) e exclui com a confirmação "Excluir este treino de força? Ele sai do dia do Plano, da Aderência semanal e do histórico dos exercícios."; erros de leitura/salvar aparecem em pt-BR.
- [ ] **CA5** · As páginas novas seguem os tokens/componentes existentes do design system, tratam carregamento/vazio/erro com flag `active` em `useEffect`, não dependem de Meta/Plano, não criam componente novo em `components/ui` nem token novo e não alteram Dashboard, Análises, Atividades, Meta, Perfil ou chat; `npx tsc --noEmit` passa no frontend.
