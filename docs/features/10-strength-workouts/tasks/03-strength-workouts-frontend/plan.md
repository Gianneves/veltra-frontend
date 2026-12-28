# Plano da F10-T03: Área de Treinos de força no frontend

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `src/lib/api/strength-workouts.ts`, `src/lib/api/client.ts` e `src/lib/api/types.ts`, então encontra `getStrengthWorkouts` (`GET /strength-workouts`), `getStrengthWorkoutByDate(date)` (`GET /strength-workouts/by-date?date=`), `getStrengthWorkout(id)` (`GET /strength-workouts/:id`), `createStrengthWorkout(payload)` (`POST /strength-workouts`), `updateStrengthWorkout(id, payload)` (`PUT /strength-workouts/:id`), `completeStrengthWorkout(id)` (`POST /strength-workouts/:id/complete`), `uncompleteStrengthWorkout(id)` (`POST /strength-workouts/:id/uncomplete`), `copyStrengthWorkout(id, date)` (`POST /strength-workouts/:id/copy` com `{ date }`) e `deleteStrengthWorkout(id)` (`DELETE /strength-workouts/:id`) usando o `api` existente (`api.get/post/put/del`); encontra os tipos novos em `types.ts` (`StrengthWorkout`, `StrengthWorkoutExercise`, `StrengthWorkoutHistoryEntry`, `StrengthWorkoutDetail`, `StrengthWorkoutSavePayload`, `StrengthWorkoutExercisePayload`, além do payload de edição e do resultado de mutação) com os campos em `camelCase` derivados do `snake_case` do client; as leituras propagam o erro para a página distinguir vazio/`null` de falha; as mutações capturam o erro e devolvem `{ ok: boolean, workout?, code?, message?, workoutId? }` com a mensagem do servidor em pt-BR (ou fallback em pt-BR por código/status), preservando `workoutId` quando o corpo o traz; `ApiError` e `errorFromResponse` em `client.ts` preservam `workoutId` do corpo JSON do erro e o sucesso continua convertendo chaves recursivamente.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual da spec §8.3 (itens 1, 2, 11, 12 e 13), quando quem revisa abre a sidebar e `/strength-workouts` sem Meta ou Plano vigente, então encontra o item "Treinos de força" apontando para `/strength-workouts`, ativo também nas subrotas `/new` e `/[id]`; a página busca `getStrengthWorkouts` em `useEffect` com flag `active` e cleanup, mostra carregamento enquanto busca, lista os treinos por data (ordem `date DESC` da API) com nome, situação "Feito"/"Planejado", quantidade de exercícios e "Ver treino" para `/strength-workouts/[id]`, mostra o vazio "Você ainda não tem treinos de força." com ação para criar e, em erro, mostra mensagem em pt-BR com "Tentar novamente" que refaz a leitura; a área não chama `getGoals`, `getTrainingPlan`, `getHealthPolicy` nem outra rota de Meta ou Plano e funciona sem eles.

### CA3

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual da spec §8.3 (itens 2, 3 e 11), quando quem revisa percorre `/strength-workouts/new`, então encontra formulário com data (passada, hoje ou futura, sem restrição de mínimo/máximo), nome e lista editável de exercícios (nome, séries, repetições e carga em kg) usando os componentes e tokens existentes, começando com um exercício vazio; a validação local em pt-BR bloqueia salvar com data ausente/inválida, nome vazio após trim, nenhum exercício, nome de exercício vazio, séries/repetições não inteiras menores que 1 ou carga menor que 0; ao escolher uma data válida, um efeito com flag `active` consulta `getStrengthWorkoutByDate` e, se já existir treino, leva ao `/strength-workouts/[id]` existente sem criar outro (falha nessa consulta não apaga nem bloqueia o formulário); ao receber `STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` de `createStrengthWorkout`, redireciona ao treino existente sem duplicar; em erro de salvar mantém todos os campos preenchidos, exibe a mensagem em pt-BR e permite tentar de novo; no sucesso leva ao detalhe do treino criado.

### CA4

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual da spec §8.3 (itens 5, 6, 7, 8, 11 e 12), quando quem revisa abre `/strength-workouts/[id]`, então a página busca `getStrengthWorkout(id)` em `useEffect` com flag `active` e mostra nome, data formatada sem deslocamento por UTC, situação "Feito"/"Planejado" e os exercícios com séries, repetições e carga em kg, além de "Últimos registros" por exercício com até três registros da API (data, séries, repetições e carga) e estado vazio em pt-BR quando o histórico vier vazio; oferece edição inline de nome e exercícios antes ou depois de concluído com a mesma validação local em pt-BR e sem permitir remover o último exercício, mantendo o formulário em erro de salvar; alterna "Marcar como feito"/"Desfazer conclusão" por `completeStrengthWorkout`/`uncompleteStrengthWorkout` atualizando o detalhe com a resposta; "Copiar para outra data" valida a data em pt-BR, chama `copyStrengthWorkout`, em `STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` leva ao treino existente e no sucesso leva ao treino novo sem a situação de concluído; "Excluir treino de força" exige confirmação com o texto exato "Excluir este treino de força? Ele sai do dia do Plano, da Aderência semanal e do histórico dos exercícios.", chama `deleteStrengthWorkout` e volta à área `/strength-workouts` no sucesso; erros de leitura, salvar, concluir, copiar e excluir aparecem em pt-BR preservando o estado útil da tela.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o resumo de verificação, quando quem revisa confere as três páginas novas, a sidebar e os arquivos do client, então as páginas reutilizam `Header`, `PerformanceCard`/`DataDisplay`/`StatItem`, `Button`, `AlertDialog` e os tokens `surface*`/`on-surface*`/`primary*`/`error*` sem componente novo em `components/ui`, sem token novo em `globals.css` e sem cor literal; todos os `useEffect` de leitura usam flag `active` com cleanup, tratam carregamento, vazio e erro, e as páginas não dependem de Meta ou Plano; Dashboard, Análises, Atividades, Meta, Perfil, chat, `training-plan` e `weekly-review-card` não são alterados; `npx tsc --noEmit` passa no frontend; o roteiro manual aplicável da spec §8.3 (itens 1, 2, 3, 5, 6, 7, 8, 11, 12 e 13) foi executado e registrado com o resultado esperado.

## Contrato

O contrato não muda. A tarefa não cria, altera nem remove rota de API, evento ou tabela: só consome as nove rotas de `/api/v1/strength-workouts` já entregues na F10-T01 e documentadas em `docs/hld.md` §8 e em `docs/lld.md` §4.1/§4.2/§8.18, e cria páginas de frontend com o client existente.

## Verificação do contrato

Nenhum item novo de contrato a provar: não há rota, evento ou tabela criada, alterada ou removida por esta tarefa. O consumo das rotas existentes pelo client e pelas páginas é conferido em `CA1`–`CA4` (incluindo `workoutId` no `ApiError` e a navegação ao existente em colisão), e a ausência de mudança de contrato é conferida no diff em `CA5`.

## Decisões

- `getStrengthWorkouts`, `getStrengthWorkoutByDate` e `getStrengthWorkout` propagam o erro do `api` em vez de devolver `null`/`[]`; as mutações capturam o erro e devolvem `StrengthWorkoutMutationResult` (`{ ok, workout?, code?, message?, workoutId? }`). Motivo: `CA2` e `CA3`/`CA4` precisam distinguir vazio/`null` de falha de leitura para mostrar erro com "Tentar novamente"; mutações seguem o padrão de `goals.ts`/`training.ts`/`calibrations.ts` (`LLD §17.3`).
- Os tipos novos em `types.ts` seguem os nomes já registrados em `LLD §17.3`: `StrengthWorkout` (forma resumida, com `exercises` sem `history`), `StrengthWorkoutExercise` (`history?`), `StrengthWorkoutHistoryEntry`, `StrengthWorkoutDetail` (com `history` por exercício), `StrengthWorkoutExercisePayload` e `StrengthWorkoutSavePayload`; a edição usa `StrengthWorkoutUpdatePayload = Omit<StrengthWorkoutSavePayload, "date">` e as mutações devolvem `StrengthWorkoutMutationResult`. Motivo: `CA1` e `LLD §17.3`; o client converte `snake_case` → `camelCase` (`userId`, `loadKg`, `createdAt`, `updatedAt`).
- Em `client.ts`, `ApiError` ganha `workoutId?: string` e `errorFromResponse` lê `record.workoutId` diretamente do corpo JSON do erro (o corpo de erro não passa por `transformKeys`, e o backend envia `workoutId` em camelCase conforme a F10-T01); o restante do `client.ts` não muda. Motivo: `CA1` e `spec §5.1`; sem isso a colisão de data não chega ao frontend para navegar ao treino existente.
- As mutações usam um helper interno de erro no client: quando o erro traz `code` e `message` do servidor, usa a mensagem do servidor em pt-BR; sem `code` (ou sem corpo JSON), usa fallback em pt-BR por código/status (`INVALID_STRENGTH_DATE`, `INVALID_STRENGTH_WORKOUT`, `STRENGTH_WORKOUT_DATE_TAKEN`, `STRENGTH_WORKOUT_NOT_FOUND`, `404`, `400` e falha de rede) e preserva `workoutId`. Motivo: `CA1`, `spec §5.1` e o padrão de `training.ts`/`calibrations.ts`.
- As rotas do client são chamadas pelo `api` existente com os ids/datas codificados na URL (`encodeURIComponent`); `updateStrengthWorkout` envia só `{ name, exercises }` (nunca `date`/`completed`) e `copyStrengthWorkout(id, date)` envia `{ date }`; `deleteStrengthWorkout` chama `api.del` e devolve `{ ok: true }` no sucesso. Motivo: `CA1`, `LLD §8.18` e `§17.3`; respeita os DTOs do backend.
- A validação local fica em `src/lib/strength-workout-form.ts`, compartilhada por `/new` e pela edição do detalhe: mantém o rascunho com textos para os campos numéricos (para preservar o que foi digitado), valida data de calendário em `YYYY-MM-DD` via `parseDateInput` de `lib/format.ts`, nome do treino e de cada exercício não vazios após trim, pelo menos um exercício, `sets`/`reps` inteiros ≥ 1 e `loadKg` número finito ≥ 0, e converte o rascunho em `StrengthWorkoutExercisePayload` com nomes trimados. Motivo: `CA3`/`CA4` exigem os mesmos critérios do backend em pt-BR e os dois formulários precisam da mesma regra sem duplicação.
- No formulário, cada treino começa com um exercício vazio; o botão de remover exercício fica desabilitado quando resta um exercício (tanto em `/new` quanto na edição do detalhe), e a validação também recusa lista vazia. No detalhe, "Editar" abre a edição inline de nome e exercícios com "Salvar alterações" e "Cancelar", permitida antes e depois de concluído; erro de salvar mantém o formulário e seus valores e exibe a mensagem em pt-BR; sucesso substitui o detalhe pela resposta (com histórico atualizado) e sai da edição. Motivo: `CA3`, `CA4` e `spec §6.2`.
- Na criação, ao mudar para uma data válida, um efeito com flag `active` chama `getStrengthWorkoutByDate`; se houver treino, redireciona com `router.replace` para `/strength-workouts/[id]`; falha nessa verificação não apaga nem bloqueia o formulário, e a colisão no salvamento continua coberta pelo servidor. Sucesso de `createStrengthWorkout` e colisão `STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` também levam ao detalhe (o criado ou o existente) com `router.replace`, sem criar outro. Motivo: `CA3` e `spec §5.3`/§8.3 item 3.
- No detalhe, "Copiar para outra data" abre um `AlertDialog` existente com campo de data e validação local em pt-BR; sucesso navega com `router.push` para o detalhe do treino novo, colisão com `workoutId` leva ao treino existente e erro mantém o diálogo aberto com a mensagem em pt-BR. "Excluir treino de força" usa `AlertDialog` com o título "Excluir treino de força" e a descrição exata exigida em `CA4`; sucesso chama `router.replace("/strength-workouts")` e erro mantém o treino e exibe a mensagem em pt-BR no diálogo. Motivo: `CA4`, textos de referência do PRD e design system (sem componente novo em `ui`).
- A lista `/strength-workouts` renderiza um cartão por treino na ordem `date DESC` da resposta, com data formatada a partir de `parseDateInput` em calendário local (sem `new Date("YYYY-MM-DD")` que desloca por UTC), nome, situação "Feito"/"Planejado", contagem de exercícios e o link "Ver treino"; usa "Novo treino de força" para `/strength-workouts/new`. O detalhe formata datas/histórico do mesmo modo e exibe "Últimos registros" por exercício, com o vazio em pt-BR "Nenhum registro anterior para este exercício.". Motivo: `CA2`/`CA4`, `spec §5.3` e `lib/format.ts`; evita duplicar constantes visuais ou tokens.
- O item "Treinos de força" entra em `sidebar.tsx` logo após "Plano de Treino", com ícone do `lucide-react` e `href: "/strength-workouts"`, mantendo o estado ativo para as subrotas já coberto por `pathname.startsWith(href + "/")`. Motivo: `CA2`, `HLD §5.1` e `LLD §17.1`/§19.3; sem nova navegação ou componente.
- As três páginas são client components em `(authenticated)`, toda leitura acontece em `useEffect` com flag `active` e cleanup (lista, verificação de data e detalhe), os estados de carregamento/vazio/erro são explícitos em pt-BR, e nenhum arquivo de Dashboard, Análises, Atividades, Meta, Perfil, chat, `training-plan` ou `weekly-review-card` é tocado. Nenhum runner de teste é criado: a prova é `npx tsc --noEmit` e o roteiro manual da spec §8.3, registrado em `manual-review.md` da tarefa. Motivo: `CA5`, `LLD §18.3`, `§19.3` e `.opencode/rules/tests.md`.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-frontend/src/lib/api/client.ts` (alterado): `ApiError` ganha `workoutId?: string`; `errorFromResponse` preserva `workoutId` do corpo JSON do erro.
- `veltra-frontend/src/lib/api/types.ts` (alterado): `StrengthWorkoutHistoryEntry`, `StrengthWorkoutExercise`, `StrengthWorkoutDetail`, `StrengthWorkout`, `StrengthWorkoutExercisePayload`, `StrengthWorkoutSavePayload`, `StrengthWorkoutUpdatePayload` e `StrengthWorkoutMutationResult`.
- `veltra-frontend/src/lib/api/strength-workouts.ts` (novo): `getStrengthWorkouts`, `getStrengthWorkoutByDate`, `getStrengthWorkout`, `createStrengthWorkout`, `updateStrengthWorkout`, `completeStrengthWorkout`, `uncompleteStrengthWorkout`, `copyStrengthWorkout`, `deleteStrengthWorkout`; helper interno de erro em pt-BR com `workoutId`.
- `veltra-frontend/src/lib/strength-workout-form.ts` (novo): tipos de rascunho e helpers de exercício vazio, validação local em pt-BR e conversão do rascunho em payload (`name`, `exercises`) reutilizados pelas páginas de criação e detalhe.
- `veltra-frontend/src/components/sidebar.tsx` (alterado): item "Treinos de força" para `/strength-workouts` com ícone.
- `veltra-frontend/src/app/(authenticated)/strength-workouts/page.tsx` (novo): área lista os treinos, carregamento, vazio, erro com "Tentar novamente" e ação "Novo treino de força".
- `veltra-frontend/src/app/(authenticated)/strength-workouts/new/page.tsx` (novo): formulário de criação, validação local, verificação de data ocupada e tratamento de erro/colisão.
- `veltra-frontend/src/app/(authenticated)/strength-workouts/[id]/page.tsx` (novo): detalhe, "Últimos registros", edição inline, "Marcar como feito"/"Desfazer conclusão", diálogo de cópia e exclusão com confirmação.
- `docs/features/10-strength-workouts/tasks/03-strength-workouts-frontend/task.md` (alterado): status para "em andamento".
- `docs/features/10-strength-workouts/tasks/03-strength-workouts-frontend/manual-review.md` (novo, criado na implementação): registro da execução do roteiro manual aplicável da spec §8.3.

## Testes existentes que mudam

Nenhum. O frontend não tem suíte automatizada de testes; `npx tsc --noEmit` continua sendo a verificação automática mínima e nenhum spec de backend é tocado.

## Mudança de dados

Nenhuma. Sem seed, backfill ou migration; esta tarefa só consome as rotas e tabelas entregues na F10-T01.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/hld.md` (§5.1 e §6.14) e o `docs/lld.md` (§17.1, §17.3, §17.5, §17.6, §18.3 e §20) já receberam o delta da F10 marcado como `(F10, planejado)` no commit da spec; a implementação desta tarefa remove os marcadores do escopo das páginas/client do Treino de força e registra o as-built conforme o "LLD a atualizar" da tarefa, sem antecipar o Plano e o rótulo "Aderência" da F10-T04.
