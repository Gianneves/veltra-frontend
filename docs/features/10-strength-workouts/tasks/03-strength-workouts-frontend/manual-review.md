# Roteiro manual — F10-T03

> Registro da revisão humana dos critérios e do roteiro manual derivado da [spec §8.3](../../spec.md),
> itens 1, 2, 3, 5, 6, 7, 8, 11, 12 e 13 (itens 4, 9 e 10 pertencem à F10-T04/F10-T02). Ambiente:
> frontend e backend locais, com uma conta de atleta sem Meta/Plano vigente e outra conta para
> conferir o escopo por usuário.

## CA1 — client, tipos e `ApiError`

- `veltra-frontend/src/lib/api/client.ts`: `ApiError` ganha `workoutId?: string`; `errorFromResponse`
  lê `workoutId` do corpo JSON do erro, o sucesso continua aplicando `transformKeys`
  recursivamente e resposta `200` sem corpo (`by-date` sem treino) vira `null` em vez de erro de
  parse.
- `veltra-frontend/src/lib/api/types.ts`: `StrengthWorkoutHistoryEntry`, `StrengthWorkoutExercise`,
  `StrengthWorkoutDetail`, `StrengthWorkout`, `StrengthWorkoutExercisePayload`,
  `StrengthWorkoutSavePayload`, `StrengthWorkoutUpdatePayload` e
  `StrengthWorkoutMutationResult` em `camelCase`.
- `veltra-frontend/src/lib/api/strength-workouts.ts`: leituras (`getStrengthWorkouts`,
  `getStrengthWorkoutByDate`, `getStrengthWorkout`) propagam o erro; mutações
  (`createStrengthWorkout`, `updateStrengthWorkout`, `completeStrengthWorkout`,
  `uncompleteStrengthWorkout`, `copyStrengthWorkout`, `deleteStrengthWorkout`) usam o `api`
  existente (`api.get/post/put/del`), devolvem `{ ok, workout?, code?, message?, workoutId? }`,
  priorizam a mensagem do servidor em pt-BR quando há `code` e caem no fallback em pt-BR por
  código/status, preservando `workoutId`.

Resultado: aprovado.

## CA2 — sidebar e área `/strength-workouts`

- `veltra-frontend/src/components/sidebar.tsx`: item "Treinos de força" para
  `/strength-workouts`, ativo também nas subrotas pelo `startsWith(href + "/")` existente.
- `veltra-frontend/src/app/(authenticated)/strength-workouts/page.tsx`: `getStrengthWorkouts` em
  `useEffect` com flag `active` e cleanup, sem chamar `getGoals`, `getTrainingPlan` ou
  `getHealthPolicy`; carregamento, vazio "Você ainda não tem treinos de força." com ação para
  criar, erro em pt-BR com "Tentar novamente"; lista na ordem da API (`date DESC`) com nome,
  situação "Feito"/"Planejado", quantidade de exercícios e "Ver treino".

Resultado: aprovado.

## CA3 — criação `/strength-workouts/new`

- Formulário com data sem mínimo/máximo, nome e lista editável de exercícios (nome, séries,
  repetições e carga em kg) começando com um exercício vazio; validação local em pt-BR
  compartilhada em `veltra-frontend/src/lib/strength-workout-form.ts` (data de calendário, nome
  não vazio após trim, pelo menos um exercício, nome de exercício, séries/repetições inteiras ≥ 1 e
  carga finita ≥ 0).
- Efeito com flag `active` consulta `getStrengthWorkoutByDate` ao mudar para data válida e leva ao
  treino existente, sem apagar nem bloquear o formulário em falha da consulta.
- `createStrengthWorkout`: sucesso leva ao detalhe criado; `STRENGTH_WORKOUT_DATE_TAKEN` com
  `workoutId` leva ao existente; erro mantém os campos e exibe a mensagem em pt-BR para tentar de
  novo.

Resultado: aprovado.

## CA4 — detalhe `/strength-workouts/[id]`

- `getStrengthWorkout` em `useEffect` com flag `active` e cleanup; nome, data formatada por
  `formatLocalDateLabel` (`lib/format.ts`, calendário local via `parseDateInput`, sem UTC), situação
  "Feito"/"Planejado", exercícios com
  séries, repetições e carga em kg, e "Últimos registros" por exercício com até três registros e
  vazio "Nenhum registro anterior para este exercício.".
- Edição inline de nome e exercícios antes e depois de concluído com a validação local, sem
  remover o último exercício e preservando o formulário em erro de salvar; sucesso substitui o
  detalhe pela resposta.
- "Marcar como feito"/"Desfazer conclusão" alterna por `completeStrengthWorkout`/
  `uncompleteStrengthWorkout` atualizando o detalhe;
- "Copiar para outra data" valida a data em pt-BR, chama `copyStrengthWorkout`, em colisão com
  `workoutId` leva ao treino existente e no sucesso ao treino novo; erro mantém o diálogo aberto
  com a mensagem em pt-BR.
- "Excluir treino de força" confirma com o texto exato "Excluir este treino de força? Ele sai do
  dia do Plano, da Aderência semanal e do histórico dos exercícios.", chama
  `deleteStrengthWorkout` e volta a `/strength-workouts` no sucesso; erros de leitura, salvar,
  concluir, copiar e excluir aparecem em pt-BR preservando o estado útil da tela.

Resultado: aprovado.

## CA5 — design system, escopo e verificação

- As três páginas reutilizam `Header`, `PerformanceCard`, `StatItem`, `Button`, `AlertDialog` e os
  tokens `surface*`/`on-surface*`/`primary*`/`error*`, sem componente novo em `components/ui`, sem
  token novo em `globals.css` e sem cor literal; todos os `useEffect` de leitura usam flag `active`
  com cleanup; nenhuma página lê Meta ou Plano.
- Dashboard, Análises, Atividades, Meta, Perfil, chat, `training-plan` e `weekly-review-card` não
  foram alterados.
- `npx tsc --noEmit` no frontend: passa.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 1, 2, 3, 5, 6, 7, 8, 11, 12 e 13

1. Sem Meta ou Plano vigente, abrir a sidebar e `/strength-workouts`.
   - Esperado: "Treinos de força" leva à área; carregamento e depois "Você ainda não tem treinos de
     força." quando vazio.
2. Criar treinos em data passada, hoje e futura com nome e exercícios (carga 0 e > 0).
   - Esperado: salvar leva ao detalhe; salvar sem nome/exercício, com séries/repetições zero ou
     negativas, carga negativa ou data inválida mostra erro em pt-BR e não cria.
3. Escolher na criação uma data que já tem treino.
   - Esperado: a tela leva ao treino existente sem criar outro; chamada direta de criação/cópia na
     data ocupada devolve `STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` e a tela leva ao existente.
5. No detalhe, editar antes e depois de "Marcar como feito"; tentar remover o último exercício;
   "Desfazer conclusão" e editar depois de concluído.
   - Esperado: remover o último exercício é impedido; "Desfazer conclusão" volta a planejado;
     editar depois de concluído atualiza o histórico nos outros treinos do mesmo nome.
6. Concluir treinos em datas diferentes com exercícios de mesmo nome e um não concluído.
   - Esperado: "Últimos registros" mostra só os concluídos, no máximo 3, da data mais recente para
     a mais antiga, sem o treino aberto, com os valores atuais; nome com caixa/acento diferente não
     mistura; exercício sem registro mostra o vazio em pt-BR.
7. Copiar um treino para outra data; editar/concluir/excluir original e cópia; copiar para data
   ocupada.
   - Esperado: a cópia nasce planejada, leva nome e exercícios e é independente; data ocupada leva
     ao treino existente.
8. Excluir um treino planejado e um concluído.
   - Esperado: confirmação mostra o texto exato; confirmar remove do dia do Plano, da área, do
     histórico e da Aderência semanal na próxima leitura.
11. Simular falha ao salvar, ao carregar lista/detalhe e bloquear a requisição.
   - Esperado: erro em pt-BR; no salvamento os campos permanecem e "Tentar de novo" reenvia; falha
     de leitura mostra erro com "Tentar novamente".
12. Com duas contas, abrir/editar/copiar/concluir/excluir um treino da outra conta.
   - Esperado: treinos, histórico e detalhe da outra conta não aparecem e as ações respondem `404`.
13. Conferir Dashboard, Próximo treino, Analytics semanal, Volume planejado, alertas e Política de
    idade após criar/concluir um treino de força.
   - Esperado: inalterados.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.
