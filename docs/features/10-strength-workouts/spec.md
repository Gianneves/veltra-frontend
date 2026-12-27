# Spec — Strength workouts

> **Status:** pronto
> **Funcionalidade:** `F10`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0007](../../adr/0007-strength-workout-is-not-a-session.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir o **Treino de força** como entidade própria do atleta, ligada a uma data local e não à
**Sessão** nem ao **Plano**, com exercícios de nome livre, séries, repetições e **Carga**, conclusão
manual, edição, cópia, exclusão e histórico dos três últimos registros concluídos por exercício. O
**Treino de força** existe sem **Meta** ou **Plano vigente**, aparece no dia do **Plano** ao lado da
**Sessão** quando há plano vigente, entra na **Aderência semanal** das semanas do plano vigente e
passa a alimentar o contexto do chat do coach e do **Balanço semanal** — só para comentário em
texto, sem criar, alterar ou propor treino de força. O comportamento de produto está no
[PRD](./prd.md) §3 e §5; este documento decide o contrato, a persistência, os estados e os pontos de
teste, registrando o delta sobre `LLD §8.18 — Treino de força` (F10, planejado) e `HLD §6.14 — Treino
de força` (F10, planejado).

O que já existe continua dono do seu comportamento: **Plano** e **Sessão** seguem `LLD §8 — Training
plans`, **Balanço semanal** segue `LLD §11.9 — Balanço semanal`, chat segue `LLD §11.2 — Endpoints`
a `§11.8 — Streaming`, aderência de corrida segue `LLD §10 — Insights e aderência`, **Analytics
semanal** segue `LLD §14 — Analytics`, **Próximo treino** segue `HLD §9`, item 5, auth segue
`LLD §5 — Auth, sessão e usuários`, client segue `LLD §17.3 — Client HTTP` e páginas seguem
`LLD §17 — Frontend`. Nenhuma regra de corrida, de idade, de saúde ou de conquistas muda.

---

## 2. Decisões de implementação

### 2.1 O Treino de força é entidade própria, separado de Sessão e Atividade

O **Treino de força** é uma entidade nova (`strength_workouts`), ligada a `userId` e a uma data
local, sem chave estrangeira para **Plano**, **Sessão**, **Meta** ou **Atividade** e sem relação com
o Strava (ADR-0007). Ele pode dividir a data com qualquer **Sessão**, inclusive a **Sessão de
descanso**, e não altera o **Dia único**, que continua valendo só para as Sessões de corrida. A
decisão acompanha `HLD §9`, item 11, e o detalhamento de módulo, rotas e regras fica em
`LLD §8.18 — Treino de força`.

Os exercícios ficam em `strength_workout_exercises` (1:N, ordenados por `position`, com
`ON DELETE CASCADE` do treino), seguindo `LLD §4.1 — Entidades e colunas` e `LLD §19.2 — Nova
entidade`. Cada data tem no máximo um treino por atleta, garantido pelo único `(userId, date)` e
verificado no serviço; a data é qualquer dia do calendário local (passada, hoje ou futura) no
formato `YYYY-MM-DD`, sem regra de idade ou de plano.

Origem: PRD §3 fluxos 1, 2, 3, 10 e 11, §5 critérios 2–7 e 16–18; `ADR-0007`; `HLD §9`, itens 1, 3,
4, 7, 10 e 11; `LLD §4.1`; `LLD §4.2`; `LLD §8.18`; `LLD §19.2`.

### 2.2 Um treino por data, com ações dedicadas e colisão que leva ao existente

As rotas são do módulo `strength-workouts`, autenticadas por `AuthSessionService.resolveUserId(req)` e
escopadas por `userId` (`LLD §19.1 — Novo endpoint autenticado`, `HLD §8 — Superfície da API`):

- leitura: lista por data (`GET /strength-workouts`), busca por data
  (`GET /strength-workouts/by-date?date=`), detalhe com histórico (`GET /strength-workouts/:id`);
- escrita: criar (`POST /strength-workouts`), editar (`PUT /strength-workouts/:id`), concluir
  (`POST /strength-workouts/:id/complete`), desfazer conclusão
  (`POST /strength-workouts/:id/uncomplete`), copiar (`POST /strength-workouts/:id/copy`), excluir
  (`DELETE /strength-workouts/:id`).

A edição altera nome e a lista inteira de exercícios, mas não a data nem a conclusão: escolher a
data é ato de criação ou de cópia, e a conclusão tem rotas próprias (idempotentes). Criar ou
copiar para uma data que já tem treino do mesmo atleta devolve `400 STRENGTH_WORKOUT_DATE_TAKEN`
com o `workoutId` existente; a tela leva ao treino existente em vez de criar outro. A cópia leva
nome e exercícios para a data de destino, cria linhas novas e independentes e não copia
`completed`. Excluir remove o treino e os exercícios em cascata, tanto o planejado quanto o
concluído.

Validação: nome do treino e de cada exercício não vazios após trim (`INVALID_STRENGTH_WORKOUT`),
data de calendário válida (`INVALID_STRENGTH_DATE`), pelo menos um exercício, `sets` e `reps`
inteiros ≥ 1 e `loadKg` número ≥ 0; o DTO usa `class-validator` com o `ValidationPipe` global e o
serviço valida a data e o trim. Treino inexistente, malformado ou de outro atleta responde
`404 STRENGTH_WORKOUT_NOT_FOUND`; toda leitura e escrita filtra por `userId`.

Origem: PRD §3 fluxos 3, 5, 6, 7 e 8, §5 critérios 4–6, 8, 9, 13, 17 e 19; `HLD §9`, itens 1, 2, 7,
9 e 10; `LLD §8.18`; `LLD §17.3`; `LLD §19.1`.

### 2.3 O histórico de exercício é derivado dos treinos concluídos

A página do treino mostra, para cada exercício, no máximo os três últimos registros concluídos de
outros treinos do mesmo atleta com o mesmo nome exato (após trim, sensível a maiúsculas e acentos,
sem normalização). O próprio treino aberto é excluído do histórico, mesmo concluído; treinos não
concluídos e treinos de outro atleta também não entram. Os registros trazem data, séries,
repetições e carga atuais das linhas do exercício, ordenados por data decrescente; editar um treino
concluído, concluir/desconcluir ou excluir muda o histórico na próxima leitura, sem tabela de
histórico própria (`LLD §4.2 — Observações de modelagem`, `LLD §8.18`). A progressão continua
manual: não há cálculo de 1RM, sugestão de carga nem gráfico.

Origem: PRD §3 fluxos 4, 6 e 8, §5 critérios 11, 12, 17 e 19; `LLD §4.2`; `LLD §8.18`.

### 2.4 A Aderência semanal conta Treinos de força das semanas do Plano vigente

Na **Aderência semanal** do **Balanço semanal** (`LLD §11.9 — Balanço semanal`), cada **Treino de
força** com data dentro da semana de um **Plano vigente** (`[weekStart, weekEnd)`) soma um item
planejado em `plannedSessions` e, quando `completed`, um item cumprido em `completedSessions`. A
semana é a mesma do plano vigente; treinos fora de semanas do plano vigente (sem plano, entre planos,
em plano pendente ou histórico) não entram em nenhuma contagem. `noRunSessions` e as métricas de
volume, longão, qualidade, pace e extras continuam só de corrida. O rótulo da métrica no
`weekly-review-card` passa de "Sessões" para "Aderência" para refletir que ela soma **Sessões** e
**Treinos de força** (o glossário não chama Treino de força de Sessão).

**Analytics semanal**, **Próximo treino**, **Dashboard**, **Volume planejado**, **Alerta de saúde**,
**Alerta de orientação** e **Política de idade** permanecem como estão e não leem Treino de força
(`HLD §6.14`, item 9; `LLD §14 — Analytics`).

Origem: PRD §3 fluxos 5, 6, 8 e 10, §5 critérios 10, 11, 16 e 19; `GLOSSARY.md` (Aderência, Treino
de força); `ADR-0007`; `LLD §11.9`; `LLD §14`; `HLD §6.14`; `HLD §9`, item 11.

### 2.5 O coach recebe os Treinos de força no chat e no Balanço, sem propor mudanças neles

O contexto do chat (`LLD §11.3 — Contexto enviado à IA`) ganha os Treinos de força do atleta com
data de 14 dias antes a 14 dias depois da data atual (janela inclusiva, ordenada por data
crescente, no máximo 29 pela unicidade por data), cada um com data, nome, conclusão e exercícios
(nome, séries, repetições e carga em kg). O contexto do **Balanço semanal** (`LLD §11.9`) ganha
`treinosDeForca` da semana avaliada, no mesmo formato, e o hash de insumo passa a incluir esses
treinos; mudar, concluir, editar ou excluir um treino da semana aberta muda o hash e atualiza o
balanço `partial` na próxima leitura, enquanto o balanço `final` mantém texto e propostas
congelados e só recalcula as métricas.

Os prompts do chat e do `weekly_review` recebem a instrução de comentar os Treinos de força em
texto e de nunca criar, alterar ou propor Treino de força; as **Propostas** continuam valendo
somente para **Sessões** de corrida. Não há tarefa de IA nova, tier, teto de tokens, timeout ou
parser novo (`LLD §12 — AI service`, `LLD §19.4 — Nova regra de IA`) e a IA continua sem gravar
nada (ADR-0002, ADR-0007; `HLD §9`, item 7).

Origem: PRD §3 fluxos 9 e 10, §5 critérios 14, 15 e 16; `ADR-0002`; `ADR-0007`; `LLD §11.1`;
`LLD §11.3`; `LLD §11.4`; `LLD §11.9`; `LLD §12`; `LLD §19.4`; `HLD §9`, item 7.

### 2.6 Frontend novo reutiliza o design system e não muda as telas de corrida

Entram a área **Treinos de força** (`/strength-workouts`, item na sidebar), a criação
(`/strength-workouts/new`) e o detalhe (`/strength-workouts/[id]`), todos client components com
dados em `useEffect`, flag `active`, carregamento, vazio e erro em pt-BR (`LLD §19.3 — Nova página no
frontend`, `LLD §17.6 — Páginas e dados`). O dia do **Plano** em `/training-plan` passa a mostrar o
Treino de força daquela data ao lado da **Sessão**, inclusive no dia de descanso, com a ação "Ver
treino"; se a leitura dos Treinos de força falhar, o **Plano** de corrida continua carregando com um
aviso não bloqueante e tentar novamente. O `weekly-review-card` só troca o rótulo para "Aderência".
O Dashboard, as Análises, as Atividades, o detalhe da corrida, a Meta, o Perfil e o chat não mudam de
tela.

Não há componente novo em `components/ui` nem token novo; os três novos arquivos de rota ficam na
rota autenticada e o item "Treinos de força" entra em `sidebar.tsx`. `npx tsc --noEmit` é a
verificação automática mínima, e a prova de interface fica no roteiro manual (`§8.3`).

Origem: PRD §3 fluxos 1–8 e 11, §5 critérios 1, 2, 7, 18; `LLD §17.1`; `LLD §17.3`; `LLD §17.5`;
`LLD §17.6`; `LLD §18.3`; `docs/design-system.md`; `HLD §5.1`.

### 2.7 O ponto de teste é único no service do backend, com casos nos contextos puros existentes

Confirmado com o usuário: a lógica nova do Treino de força fica em `StrengthWorkoutsService`, coberta
por um único spec novo (`strength-workouts.service.spec.ts`) com repositórios, transação e relógio
dublados, sem Postgres, Redis, OpenAI ou runner de frontend. As mudanças de contexto do Balanço
semanal e do chat são provadas acrescentando casos aos specs puros existentes
(`weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts`, `coach.service.spec.ts`). O
controller fica fino (só resolve a sessão, valida DTO e delega), sem spec próprio; a interface é
provada por `npx tsc --noEmit` e roteiro manual. O detalhe está em §8.

Origem: `.opencode/rules/tests.md`; `LLD §18 — Verificação, scripts e testes`; `LLD §18.3`; PRD §5.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
| --- | --- | --- | --- |
| `src/strength-workouts/entities/strength-workout.entity.ts` | planejada | Nova entidade `strength_workouts`, UUID v7 no `@BeforeInsert`, único `(userId, date)`. | `§4.1`, `§4.2`, `§8.18`, `§19.2` |
| `src/strength-workouts/entities/strength-workout-exercise.entity.ts` | planejada | Nova entidade `strength_workout_exercises`, UUID v7, FK `workoutId` em cascata, `position`, `name`, `sets`, `reps`, `loadKg`. | `§4.1`, `§4.2`, `§8.18`, `§19.2` |
| `src/strength-workouts/strength-workouts.service.ts` | planejada | CRUD, busca por data, validação de data/nomes, unicidade e colisão com `workoutId`, conclusão/desconclusão, cópia independente, exclusão, histórico por nome exato (3 registros, exclui o atual), escopo por `userId`, leituras `findInDateRange`/`findForCoach`. | `§8.18` |
| `src/strength-workouts/strength-workouts.controller.ts` e DTOs | planejada | Nove rotas de `§5`; DTOs de criar/editar/copiar/exercício com `class-validator`; resposta `{ code, message, workoutId? }` nos erros de regra. | `§8.18`, `§19.1` |
| `src/strength-workouts/strength-workouts.module.ts` | planejada | Registra entidades, controller e service; importa `SessionModule` (não `AuthModule`); exporta o service para Balanço e coach. | `§3.2`, `§8.18` |
| `src/strength-workouts/strength-workouts.service.spec.ts` | planejada | Único ponto de teste novo (service com dublês de repositórios, transação e relógio). | `§18.3`, §8 |
| `src/app.module.ts` | existe | Importa `StrengthWorkoutsModule`. | `§3.2` |
| `src/weekly-reviews/weekly-review-context.ts` | existe | Métricas somam Treinos de força da semana; contexto ganha `treinosDeForca`; hash inclui os treinos. | `§11.9`, `§8.18` |
| `src/weekly-reviews/weekly-reviews.service.ts` | existe | Busca os Treinos de força da janela via `StrengthWorkoutsService` e passa às métricas, ao contexto, ao hash e à visão; nenhuma geração nova por mudança de treino além do hash já existente. | `§11.9`, `§8.18` |
| `src/weekly-reviews/weekly-reviews.module.ts` | existe | Importa `StrengthWorkoutsModule`. | `§3.2`, `§8.18` |
| `src/coach/coach.service.ts` | existe | `buildContext` inclui `findForCoach` (14 dias atrás a 14 dias à frente, máximo 29, data ASC) com data, nome, conclusão e exercícios; prompt do sistema comenta Treinos de força em texto e proíbe criar/alterar/propor. | `§11.3`, `§11.4`, `§8.18` |
| `src/coach/coach.module.ts` | existe | Importa `StrengthWorkoutsModule`. | `§8.18` |
| `src/ai/ai.service.ts` | existe | Ajusta o texto do prompt de `weekly_review` para reconhecer que as métricas somam Treinos de força e que `treinosDeForca` é contexto só de comentário; tarefa, tier, teto, timeout e parser não mudam. | `§11.9`, `§12`, `§19.4` |
| `src/analytics/*`, `src/training-plans/*`, `src/health/*`, `src/insights/*`, `src/achievements/*` | existem | Sem mudança: não leem nem usam Treino de força. O backend de Plano não muda. | `§14`, `§13`, `§8` |

Módulo `strength-workouts` novo, sem dependência de `AiModule` ou Redis; o `WeeklyReviewsModule` e o
`CoachModule` passam a depender dele, sem ciclo.

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
| --- | --- | --- | --- |
| `src/lib/api/strength-workouts.ts` | planejada | Client REST do Treino de força: `getStrengthWorkouts`, `getStrengthWorkoutByDate`, `getStrengthWorkout`, `createStrengthWorkout`, `updateStrengthWorkout`, `completeStrengthWorkout`, `uncompleteStrengthWorkout`, `copyStrengthWorkout`, `deleteStrengthWorkout`. | `§17.3`, `§8.18` |
| `src/lib/api/client.ts` | existe | `ApiError` e `errorFromResponse` preservam `workoutId` do corpo JSON do erro. | `§2`, `§17.3` |
| `src/lib/api/types.ts` | existe | Tipos do Treino de força, exercício, registro de histórico e payloads. | `§17.3` |
| `src/app/(authenticated)/strength-workouts/page.tsx` | planejada | Área **Treinos de força**: lista por data, situação, quantidade de exercícios, "Ver treino", "Novo treino de força", carregamento, vazio e erro; sem depender de Meta/Plano. | `§17.1`, `§17.6`, `§19.3` |
| `src/app/(authenticated)/strength-workouts/new/page.tsx` | planejada | Formulário de data, nome e exercícios; valida em pt-BR; data com treino existente leva ao detalhe existente; erro preserva o preenchimento. | `§17.1`, `§17.6`, `§19.3` |
| `src/app/(authenticated)/strength-workouts/[id]/page.tsx` | planejada | Detalhe com nome, data, situação, exercícios, "Últimos registros", edição, "Marcar como feito"/"Desfazer conclusão", copiar, excluir com confirmação; carregamento, vazio de histórico e erro. | `§17.1`, `§17.6`, `§19.3` |
| `src/components/sidebar.tsx` | existe | Item "Treinos de força" para `/strength-workouts`. | `§17.1`, `HLD §5.1` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Carrega `getStrengthWorkouts()` e mostra no dia (pela data `weekStart` + `dayOrder`, inclusive descanso) o Treino de força ao lado da Sessão, com "Ver treino"; falha na leitura dos treinos não bloqueia o Plano. | `§17.6`, `HLD §6.14` |
| `src/components/ui/weekly-review-card.tsx` | existe | Rótulo da métrica de aderência "Sessões" → "Aderência". | `§17.5`, `design-system` |
| `src/app/(authenticated)/dashboard/page.tsx`, `analytics`, `activities`, `activities/[id]`, `goal`, `profile`, `coach/chat`, `coach/insights` | existem | Sem mudança de tela; Dashboard e Analytics continuam sem considerar Treino de força. | `§17.6`, `§14` |

Não há componente novo em `src/components/ui`, Server Action, WebSocket, SSE ou item de sidebar
além de "Treinos de força". O frontend continua sem runner de testes (`LLD §18.3`).

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`; a entidade
nova segue `LLD §19.2 — Nova entidade` (UUID v7 em `@BeforeInsert`, escopo por `userId`).

### 4.1 `strength_workouts` (nova)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `training_plans.userId`). |
| `date` | varchar | Data local do treino em `YYYY-MM-DD`; validada no serviço/DTO; sem `CHECK` e sem conversão de fuso. |
| `name` | varchar | Nome livre do treino, não vazio após trim. |
| `completed` | boolean default false | Conclusão manual; não depende de Strava nem de Atividade. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índice: único em `(userId, date)`; garante, com a validação do serviço, um treino por data por
atleta (inclusive sob concorrência).

### 4.2 `strength_workout_exercises` (nova)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `workoutId` | uuid FK | FK para `strength_workouts.id` com `ON DELETE CASCADE`. |
| `position` | int | Ordem do exercício no treino (0-based), igual à ordem do array enviado. |
| `name` | varchar | Nome livre do exercício; comparação do histórico é exata após trim. |
| `sets` | int | Número de séries, inteiro ≥ 1. |
| `reps` | int | Número de repetições por série, inteiro ≥ 1. |
| `loadKg` | double precision | Carga em kg, ≥ 0; zero representa peso corporal. |

Índices: `workoutId` e `name` (busca do histórico). Sem `CHECK`: os limites são validados no
serviço/DTO. Na edição do treino a lista é substituída (as linhas antigas saem e as novas entram
preservando a ordem); o histórico não é tabela, é consultado a partir destas linhas e do
`completed`/`date` do treino.

### 4.3 Sem migration

Nenhuma tabela ou coluna recebe migration versionada nesta entrega; desenvolvimento continua
dependendo de `synchronize` e produção da solução de migrations (`HLD §10`, `LLD §20`). A
funcionalidade convive com a lacuna e não a resolve.

---

## 5. Interfaces

Todas as rotas abaixo são autenticadas, resolvem o usuário por `AuthSessionService.resolveUserId(req)`,
filtram por `userId` e estão registradas em `HLD §8 — Superfície da API` e em `LLD §8.18 — Treino de
força` (seguindo `LLD §19.1 — Novo endpoint autenticado`). Não há evento WebSocket, SSE, Server
Action, cron ou integração externa nova.

### 5.1 Rotas REST do Treino de força

| Rota | Corpo/query | Resposta | Regras principais |
| --- | --- | --- | --- |
| `GET /strength-workouts` | — | Lista de treinos do atleta com exercícios, ordenada por `date DESC`; `[]` se não houver. | Escopo por `userId`; sem histórico. |
| `GET /strength-workouts/by-date` | `?date=YYYY-MM-DD` | Treino do atleta na data com exercícios, ou `null`. | Data inválida → `400 INVALID_STRENGTH_DATE`. |
| `GET /strength-workouts/:id` | — | Detalhe com exercícios e `history[]` por exercício (até 3 registros `{ date, sets, reps, loadKg }`). | Histórico só de treinos concluídos do mesmo atleta, nome exato após trim, outro treino (exclui o aberto), `date DESC`. `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| `POST /strength-workouts` | `{ date, name, exercises: [{ name, sets, reps, loadKg }] }` | Detalhe criado (mesmo formato do `GET /:id`), `201`. | Data passada, hoje ou futura; pelo menos um exercício; data ocupada → `400 STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId`. |
| `PUT /strength-workouts/:id` | `{ name, exercises: [{ name, sets, reps, loadKg }] }` | Detalhe atualizado. | Substitui nome e lista; mantém `id`, `date` e `completed`; não aceita `date`/`completed`; funciona antes e depois de concluído. |
| `POST /strength-workouts/:id/complete` | — | Detalhe atualizado, `200`. | `completed = true` idempotente; não vincula Atividade nem altera Sessão, Plano ou Strava. |
| `POST /strength-workouts/:id/uncomplete` | — | Detalhe atualizado, `200`. | `completed = false` idempotente. |
| `POST /strength-workouts/:id/copy` | `{ date }` | Detalhe do treino novo. | Copia nome e exercícios em linhas novas, `completed = false`, independente; data inválida → `INVALID_STRENGTH_DATE`; data ocupada → `STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId`; origem `404`. |
| `DELETE /strength-workouts/:id` | — | `{ deleted: true, id }`. | Apaga planejado ou concluído; exercícios em cascata; origem `404`. |

Forma lógica das respostas (nomes em `snake_case` na API, `camelCase` no client via
`LLD §17.3 — Client HTTP`):

```
StrengthWorkout = {
  id, user_id, date, name, completed, created_at, updated_at,
  exercises: [{
    id, position, name, sets, reps, load_kg,
    history?: [{ date, sets, reps, load_kg }]   // só no GET /:id e nas respostas de detalhe
  }]
}
```

Erros de regra (`BadRequestException({ code, message, ... })`, `NotFoundException`):

| Código/status | Quando | Campo extra |
| --- | --- | --- |
| `400 INVALID_STRENGTH_DATE` | Data ausente, fora de `YYYY-MM-DD` ou sem existência no calendário. | — |
| `400 INVALID_STRENGTH_WORKOUT` | Nome de treino/exercício vazio após trim, lista de exercícios vazia ou valor fora dos limites (além do 400 de DTO). | — |
| `400 STRENGTH_WORKOUT_DATE_TAKEN` | Criar ou copiar para data que já tem treino do atleta. | `workoutId` do treino existente |
| `404 STRENGTH_WORKOUT_NOT_FOUND` | Treino inexistente, malformado ou de outro atleta. | — |

O `ValidationPipe` global (`whitelist`/`forbidNonWhitelisted`) rejeita corpo fora do DTO com `400`;
os erros de regra carregam `code` e `message` em pt-BR. O client preserva `workoutId` no `ApiError`
(`LLD §17.3`).

### 5.2 Contexto do chat e do Balanço semanal

- **Chat** (`LLD §11.3`, `§11.4`): `CoachService.buildContext` inclui os treinos de
  `findForCoach(userId, now)` (data de 14 dias antes a 14 dias depois da data atual, máximo 29,
  ordenados por data ascendente), cada um com data, nome, conclusão e exercícios com nome, séries,
  repetições e carga em kg. O prompt do sistema passa a instruir que o coach pode comentar esses
  treinos em texto, mas não criar, alterar ou propor Treino de força; as **Propostas** continuam
  valendo só para Sessões de corrida. Sem treinos, o contexto não recebe a seção.
- **Balanço semanal** (`LLD §11.9`): `WeeklyReviewsService` busca os treinos da janela
  `[weekStart, weekEnd)` da semana do plano vigente e passa às funções puras de
  `weekly-review-context.ts`. `metrics.plannedSessions`/`metrics.completedSessions` somam os treinos
  da semana; o JSON de contexto ganha `treinosDeForca`:

```
treinosDeForca: [{
  data, nome, concluido,
  exercicios: [{ nome, series, repeticoes, cargaKg }]
}]
```

O hash de insumo passa a incluir `treinosDeForca`; em `partial`, mudar, concluir, editar ou excluir
um treino da semana muda o hash e dispara a atualização na próxima leitura. Em `final`, o texto e
as propostas ficam congelados e só as métricas são recalculadas na leitura. O prompt de
`weekly_review` em `ai.service.ts` orienta o coach a considerar os treinos em texto e não propor
treino de força. Nenhuma tarefa, tier, teto, timeout ou parser de IA muda (`LLD §12`).

### 5.3 Client HTTP e páginas do frontend

- `src/lib/api/strength-workouts.ts` usa `api.get/post/put/del` e converte `snake_case` → `camelCase`
  pelo client; mutações devolvem `{ ok, workout?, code?, message?, workoutId? }` com a mensagem do
  servidor em pt-BR, seguindo o padrão de `goals.ts`/`training.ts` (`LLD §17.3`).
- Rotas de página: `/strength-workouts`, `/strength-workouts/new`, `/strength-workouts/[id]`;
  item "Treinos de força" em `components/sidebar.tsx`. Todas as páginas tratam carregamento, vazio e
  erro em pt-BR e reutilizam os tokens e componentes existentes (`LLD §17.5`, `§17.6`,
  `docs/design-system.md`).
- `/training-plan` lê `getStrengthWorkouts()` junto do carregamento do plano e posiciona o bloco
  compacto do treino no dia de mesma data (`weekStart` + `dayOrder`, usando `parseDateInput`/
  `formatDateInput` de `lib/format.ts`), ao lado da Sessão e inclusive no dia de descanso, com a
  ação "Ver treino". Falha nessa leitura não impede o Plano de corrida de renderizar e mostra aviso
  não bloqueante com "Tentar novamente" (`LLD §17.6`).

---

## 6. Estados e regras

### 6.1 Estados do Treino de força

O treino tem apenas os estados **planejado** (`completed = false`) e **concluído**
(`completed = true`); a transição é manual, idempotente e reversível, sem Strava, sem pareamento e
sem relação com a Sessão. Editar, copiar e excluir funcionam nos dois estados; a cópia sempre nasce
**planejada**. Excluir encerra o treino; não há restauração.

```mermaid
stateDiagram-v2
  [*] --> planejado: criar / copiar
  planejado --> concluido: marcar como feito
  concluido --> planejado: desfazer conclusão
  planejado --> [*]: excluir
  concluido --> [*]: excluir
```

### 6.2 Regras

- **Escopo por usuário**: toda rota, o histórico, a cópia e a exclusão filtram por `userId`; treino
  de outro atleta responde `404` e não é alterado nem revelado (`HLD §9`, itens 1 e 2; `LLD §8.18`).
- **Data e unicidade**: qualquer data do calendário local (passada, hoje ou futura), uma por treino por
  atleta; ao escolher/criar/copiar para data ocupada, devolver `workoutId` existente e a tela leva
  ao treino existente (`§2.2`; PRD §5 critérios 5 e 6).
- **Conteúdo válido**: nome e exercício não vazios, pelo menos um exercício, séries e repetições
  positivas, carga ≥ 0; edição mantém pelo menos um exercício; ordem preservada (`§2.2`; PRD §5
  critérios 4 e 8).
- **Conclusão/desconclusão**: manual, idempotente, sem Atividade/Strava/Sessão; pode ocorrer antes
  ou depois de editado; a **Sessão de descanso** nunca é concluída e o Treino de força não a altera
  (`§2.2`; PRD §5 critérios 2 e 9; `HLD §9`, item 4).
- **Cópia**: leva nome, exercícios, séries, repetições e carga, não leva `completed`; editar,
  concluir ou excluir uma cópia não afeta o original e vice-versa (`§2.2`; PRD §5 critério 13).
- **Exclusão**: remove treino e exercícios; some do dia do Plano, da área, do histórico e das
  contagens da Aderência na próxima leitura (`§2.2`, `§2.3`, `§2.4`; PRD §5 critério 19).
- **Histórico**: até 3 registros de treinos concluídos do mesmo atleta, com o mesmo nome exato após
  trim, excluindo o treino aberto; ordenados por data desc; valores atuais dos exercícios; treino
  não concluído e de outro atleta não entram; sem 1RM, sugestão de carga ou gráfico (`§2.3`; PRD §5
  critérios 11 e 12).
- **Aderência semanal**: treino com data na semana do **Plano vigente** conta em
  `plannedSessions`/`completedSessions` do Balanço; fora de semana do Plano vigente não conta;
  métricas recalculadas na leitura, inclusive em `final`; `rest`, volume, longão, qualidade, pace,
  extras e `noRunSessions` continuam de corrida (`§2.4`; PRD §5 critérios 10, 16 e 19;
  `LLD §11.9`). O rótulo do cartão vira "Aderência" (`§2.4`; `LLD §17.5`).
- **Coach**: chat e Balanço recebem os treinos (janela de -14 a +14 dias no chat, semana no
  Balanço) apenas para comentário em texto; nunca criam, alteram ou propõem Treino de força; as
  Propostas continuam só para Sessões (`§2.5`; PRD §5 critérios 14 e 15; `ADR-0002`, `ADR-0007`).
- **Fora de escopo / não muda**: **Analytics semanal**, **Próximo treino**, **Dashboard**,
  **Volume planejado**, **Alerta de saúde**, **Alerta de orientação** e **Política de idade** não
  consideram Treino de força e não são alterados; catálogo de exercícios (F11), volume cruzado/
  excesso de treino/proposta de força (F12), medidas corporais (F13), importação de academia,
  pareamento automático e timer também ficam fora (`§2.4`, PRD §6; `ADR-0007`; `HLD §6.14`, item 9).

### 6.3 Invariantes do `HLD §9` tocadas

| Invariante | Como a funcionalidade a respeita |
| --- | --- |
| 1 — Escopo por usuário | Toda consulta e mutação do Treino de força filtra por `userId`; histórico e contagens da Aderência usam só treinos do atleta. |
| 2 — Sessão | As nove rotas novas usam `AuthSessionService.resolveUserId(req)`. |
| 3 — Dia único no plano | Continua valendo só para Sessões de corrida; o Treino de força pode dividir a data com qualquer Sessão e não participa de lote de sessões. |
| 4 — Descanso | A Sessão de descanso nunca é concluída e não é alterada pelo Treino de força; o treino só aparece ao lado dela no dia do Plano. |
| 7 — IA não aplica | O coach só lê os treinos no contexto e comenta em texto; não cria, altera nem propõe Treino de força; Propostas seguem só para Sessões (`ADR-0002`, `ADR-0007`). |
| 9 — Contrato de API | Rotas novas em `HLD §8` e `LLD §8.18`; banco/API em `snake_case`, client converte para `camelCase`. |
| 10 — IDs | `strength_workouts` e `strength_workout_exercises` usam UUID v7 no `@BeforeInsert`. |
| 11 — Treino de força separado da Sessão | Entidade própria, um por data/atleta, existe sem Plano vigente, conclusão manual e nenhuma mudança nas regras de corrida/idade/saúde/alertas. |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` seguem o
molde da skill `to-tasks`; esta seção registra a decomposição proposta. Tarefas numeradas na ordem
de dependência; o número não muda depois de atribuído.

| Nº | Tarefa | Resultado entregável | Depende de |
| --- | --- | --- | --- |
| `01` | [`strength-workouts-backend`](./tasks/01-strength-workouts-backend/task.md) | Entidades `strength_workouts`/`strength_workout_exercises`, módulo `strength-workouts`, nove rotas com escopo por usuário, validação, um treino por data (colisão devolve `workoutId`), conclusão/desconclusão, cópia independente, exclusão em cascata, histórico derivado e spec único do service. | — |
| `02` | [`strength-workout-coach-context`](./tasks/02-strength-workout-coach-context/task.md) | Aderência semanal (semana do Plano vigente) e `treinosDeForca` no contexto/hash do Balanço semanal, Treino de força no contexto do chat (-14 a +14 dias, até 29), prompts de chat e `weekly_review` sem propor/criar/alterar treino de força, casos nos specs puros existentes. | `01` |
| `03` | [`strength-workouts-frontend`](./tasks/03-strength-workouts-frontend/task.md) | Client/tipos do Treino de força, item "Treinos de força" na sidebar, área `/strength-workouts`, criação `/strength-workouts/new` e detalhe `/strength-workouts/[id]` com histórico, edição, concluir/desfazer, copiar, excluir com confirmação e estados de carregamento/vazio/erro. | `01` |
| `04` | [`strength-workout-in-plan`](./tasks/04-strength-workout-in-plan/task.md) | Treino de força do dia exibido ao lado da Sessão no `/training-plan` (inclusive descanso) com "Ver treino", falha de leitura não bloqueante e rótulo "Aderência" no `weekly-review-card`. | `03` |

**Ondas.** 1: `01`. 2: `02`, `03`. 3: `04`.

**Decisões compartilhadas.** `01` é dona do contrato das rotas, dos códigos de erro, do formato de
`workout`/`exercises`/`history` e das regras de colisão/cópia/escopo; `02` é dona do formato
`treinosDeForca`, da inclusão em métricas/hash e dos limites da janela do chat; `03` consome o
contrato de `01` (inclusive `workoutId` no erro) e não altera o backend; `04` consome o client/tipos
de `03` e o rótulo do cartão, sem regra de negócio nova.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmado com o usuário: um único ponto de teste novo no backend, mais casos nos specs puros
existentes; sem banco, Redis, OpenAI ou runner de frontend.

| Ponto | Spec | Prova |
| --- | --- | --- |
| `StrengthWorkoutsService` | `src/strength-workouts/strength-workouts.service.spec.ts` (novo) | Criação/validação, unicidade por data e colisão com `workoutId`, lista/by-date/detalhe, histórico (3, concluídos, nome exato, exclui o atual, valores atuais), edição (preserva data/conclusão, mantém ≥ 1 exercício, ordem), concluir/desconcluir idempotente, cópia independente sem `completed`, exclusão em cascata, escopo por `userId` e ausência de escrita em Sessão/Atividade. |
| `weekly-review-context` | `src/weekly-reviews/weekly-review-context.spec.ts` (existente) | `plannedSessions`/`completedSessions` somam Treinos de força da janela; contexto traz `treinosDeForca` (data, nome, conclusão, exercícios); hash muda ao incluir/editar/concluir/excluir treino; `rest`/`noRunSessions` de corrida preservados. |
| `WeeklyReviewsService` | `src/weekly-reviews/weekly-reviews.service.spec.ts` (existente) | Mocks do novo service/repositório; `GET`/`buildView` recalcula métricas com treinos inclusive em `final`; `partial` dispara atualização quando o hash muda; `final` não regera texto/propostas. |
| `CoachService` | `src/coach/coach.service.spec.ts` (existente) | `buildContext` inclui treinos de -14 a +14 dias (máximo 29, data ASC) com data/conclusão/exercícios; não inclui treino de outro atleta nem fora da janela; prompt comenta e não propõe Treino de força; Propostas continuam só de Sessão. |
| Frontend | sem runner (`LLD §18.3`) | `npx tsc --noEmit` e roteiro manual de §8.3. |

Controller de `strength-workouts`: sem spec próprio (fino, só resolve sessão, valida DTO e delega);
verificado por `npm run build`, `npx eslint <arquivos>` e pelo roteiro manual. Testes de integração/
e2e com Postgres e Redis não rodam no CI padrão (`LLD §18.4`); a lógica é coberta pelos dublês e o
que depende de HTTP/interface pelo roteiro manual.

### 8.2 Cenários de unidade obrigatórios

- Criar treino com data passada, hoje e futura, nome com espaços nas pontas e exercícios em ordem:
  persiste nome trimado, `position` 0..n−1, `completed=false`; retorna detalhe com `history`.
- Criar sem nome/sem exercício, com `sets`/`reps` ≤ 0, `loadKg` < 0 ou data inexistente (ex.:
  `2026-02-30`) é recusado; data fora de `YYYY-MM-DD` é recusada; datas válidas não são restringidas
  por plano/Meta/idade.
- Criar na data que já tem treino devolve `400 STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` do
  existente e não cria outro; colisão concorrente pelo único `(userId, date)` também relê o
  existente e responde com `workoutId`, sem parcial.
- `GET /strength-workouts` lista só treinos do atleta, por data desc, com exercícios; `by-date`
  devolve o treino do atleta ou `null`; `GET /:id` de outro atleta/inexistente/malformado → `404`.
- Histórico: até 3 treinos concluídos do mesmo atleta com nome exato (case-sensitive após trim), em
  outros treinos, ordenados por data desc; exclui o treino aberto mesmo concluído; ignora não
  concluídos e de outro atleta; valores refletem a última edição; excluir o treino retira-o do
  histórico; nome parecido com caixa diferente não entra.
- Editar mantém `id`, `date` e `completed`, substitui a lista exercício e preserva a ordem; aceita
  edição em treino concluído; recusa lista vazia, nome vazio e campos fora do DTO (`date`,
  `completed`); não altera histórico de outro treino senão pelos valores atuais.
- `complete` marca `true` (repetir é idempotente) e `uncomplete` marca `false` (repetir é
  idempotente); nenhum dos dois cria/edita `Activity`/`TrainingSession`/`TrainingPlan` nem toca em
  Sessão `rest`.
- Copiar leva nome, exercícios, séries, repetições e carga para a nova data, com `completed=false`,
  `id`/linhas novas e `position` preservada; editar, concluir ou excluir cópia/original não afeta o
  outro; copiar para data ocupada devolve `STRENGTH_WORKOUT_DATE_TAKEN` com o `workoutId` existente;
  origem de outro atleta/inexistente → `404`.
- Excluir planejado ou concluído remove treino e exercícios (cascata), devolve `{ deleted: true, id }`,
  e a leitura seguinte (lista, histórico, métricas com os dados atuais) não vê o treino; outro
  atleta → `404`.
- Todos os métodos filtram por `userId` em leitura e escrita; nenhum retorno expõe treino de outro
  atleta.
- Métricas do Balanço: treino no intervalo `[weekStart, weekEnd)` soma `plannedSessions` e, se
  concluído, `completedSessions`; treino fora da janela não soma; `rest` e `noRunSessions` não
  mudam; contexto JSON traz `treinosDeForca` com os campos do PRD; hash muda com inclusão, edição,
  conclusão/desconclusão e exclusão.
- Chat: contexto inclui treino de 14 dias atrás e 14 dias à frente, dentro do limite/ordem, e
  exclui o de 15 dias antes/depois e o de outro atleta; sem treinos, não há seção; prompt contém a
  instrução de comentar sem criar/alterar/propor Treino de força.

### 8.3 Roteiro manual (frontend e integração)

1. Sem **Meta** ou sem **Plano vigente** (após excluir plano, em espera de Sessão de benchmark ou
   `plan_failed`), abrir a sidebar: "Treinos de força" leva a `/strength-workouts`; a primeira
   abertura mostra carregamento e depois "Você ainda não tem treinos de força.".
2. Criar treino em data passada, hoje e futura, com nome "Upper 1" e pelo menos um exercício (nome
   livre, séries, repetições, carga 0 e > 0): salvar leva ao detalhe; salvar sem nome/ exercício,
   com séries/repetições zero/negativas ou carga negativa mostra erro em pt-BR e não cria.
3. Na criação, escolher uma data que já tem treino: a tela leva ao treino existente em vez de criar
   outro; tentar criar/copiar por chamada direta nessa data mostra o erro e o botão/tela leva ao
   existente.
4. Com **Plano vigente**, abrir `/training-plan`: o dia com Treino de força mostra a **Sessão** e o
   treino ao lado (inclusive quando a Sessão é de descanso), com "Ver treino" abrindo o detalhe; o
   dia sem treino fica como antes; a Sessão de descanso continua sem ação de concluir e não muda.
5. No detalhe, editar nome e exercícios antes e depois de "Marcar como feito"; remover o último
   exercício é impedido; "Desfazer conclusão" volta a situação para planejado; editar depois de
   concluído muda o histórico nos outros treinos do mesmo nome.
6. Concluir treinos em datas diferentes com exercícios de mesmo nome e um não concluído:
   "Últimos registros" mostra só os concluídos, no máximo 3, da data mais recente para a mais
   antiga, sem o treino aberto, com os valores atuais; nome com diferença de maiúscula/acento não
   mistura; exercício sem registro mostra estado vazio em pt-BR.
7. Copiar um treino para outra data: leva nome e exercícios sem copiar "feito"; editar, concluir e
   excluir original/cópia não afeta a outra; copiar para data ocupada leva ao treino existente.
8. Excluir um treino planejado e um concluído: confirmar exibe o texto "Excluir este treino de
   força? Ele sai do dia do Plano, da Aderência semanal e do histórico dos exercícios."; confirmar
   remove do dia do Plano, de `/strength-workouts`, do histórico e da **Aderência semanal** na
   próxima leitura.
9. Com Plano vigente e semana com Treino de força, abrir o **Balanço semanal** (`weekly-review`):
   "Aderência" conta o treino planejado e, após marcar feito, o cumprido; editar/excluir/concluir
   altera a conta após atualizar; `rest` não é contado como feito; o texto do balanço em semana
   aberta reflete o treino quando regenerado e o `final` não muda o texto, só as métricas.
10. No chat do coach, perguntar sobre os Treinos de força recentes e futuros (janela de 14 dias
    antes/depois) com um treino de outro atleta na mesma data: o coach cita os do atleta, com
    exercícios/séries/repetições/carga, e não cria, altera nem propõe Treino de força; propostas
    continuam só de Sessão de corrida.
11. Simular falha ao salvar (bloquear a requisição): o erro aparece em pt-BR, os dados do formulário
    permanecem e "Tentar de novo" reenvia; simular falha ao carregar a lista/detalhe mostra erro em
    pt-BR; simular falha em `/strength-workouts` no Plano mostra aviso não bloqueante e o Plano de
    corrida continua carregando.
12. Entrar com duas contas: treinos, histórico e detalhe da outra conta não aparecem e não podem
    ser abertos, editados, copiados, concluídos nem excluídos (404).
13. Conferir que **Dashboard**, **Próximo treino**, **Analytics semanal**, **Volume planejado**,
    **Alertas de saúde e de orientação** e a **Política de idade** não mudaram com o treino de força
    criado/concluído.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
| --- | --- |
| 1, 2 | Roteiro 4 + regras de coexistência e `rest` (`§6.2`; `§6.3`, invariantes 3 e 4) |
| 3 | Roteiro 1 + arquivos de página sem dependência de Meta/Plano |
| 4, 5, 6 | Service (validação, datas, unicidade/`workoutId`) + roteiros 2 e 3 |
| 7, 8, 9 | Service (CRUD, edição, conclusão/desconclusão) + roteiros 5 e 6 |
| 10 | Service de contexto/métricas + roteiro 9 |
| 11, 12 | Service (histórico) + roteiros 6 e 5 |
| 13 | Service (cópia independente) + roteiro 7 |
| 14, 15 | Specs de contexto do chat/Balanço + roteiro 10 |
| 16 | Ausência de mudança em `analytics`, `training-plans`, `health`, `insights`, `achievements` e nas telas correspondentes; roteiro 13 |
| 17 | Service (escopo por `userId`) + roteiro 12 |
| 18 | Roteiro 2 e 11 + `npx tsc --noEmit` |
| 19 | Service (exclusão/cascata/histórico) + roteiros 8 e 9 |

---

## 9. Riscos e questões em aberto

### Riscos

- **Histórico por nome exato.** Um exercício escrito com variação de maiúscula, acento ou espaço
  interno cria outro histórico; é o comportamento pedido pelo PRD ("mesmo nome exato"). Nomes
  duplicados dentro do mesmo treino são permitidos e cada linha consulta o mesmo histórico; não há
  normalização nem sugestão de catálogo (F11).
- **Dia e fuso.** `date` é uma string local `YYYY-MM-DD`; a semana do Balanço e a janela do chat
  usam o calendário local do servidor, como o restante do produto (`LLD §20`, fuso do atleta). Uma
  diferença de fuso entre atleta e servidor pode deslocar o limite da janela de semana/chat.
- **Texto `final` congelado.** Editar, concluir ou excluir um treino depois de o Balanço `final`
  ter sido gerado recalcula as métricas e o texto não é regerado; a leitura pode mencionar um
  estado antigo. É a regra existente do Balanço (`LLD §11.9`) e o PRD não pede regeração.
- **Custo de contexto.** O chat pode receber até 29 treinos com exercícios e o Balanço da semana
  até 7, sem nova chamada de IA nem teto de tokens novo; o contexto cresce com a quantidade de
  exercícios e pode aproximar o limite de tokens do modelo (mesmo teto de saída; sem orçamento por
  atleta). A janela e a unicidade por data limitam o pior caso.
- **Concorrência na data.** A validação no serviço não basta sozinha; o único `(userId, date)` é a
  garantia contra duas criações/cópias simultâneas. Se o banco não estiver com `synchronize` para
  criar o índice (produção sem migrations), a colisão depende só da leitura prévia.
- **Sem migration.** As duas tabelas novas dependem de `synchronize` em desenvolvimento; produção
  continua bloqueada pela lacuna de migrations (`LLD §20`).
- **Sem runner de frontend.** A interface, o roteiro do Plano e os estados de erro são provados por
  `npx tsc --noEmit` e roteiro manual; nenhum teste automatizado de UI é introduzido (`LLD §18.3`).
- **Carga uniforme e sem progressão automática.** Cada exercício tem uma carga/série/repetição
  única; séries com cargas diferentes, RPE/RIR, 1RM, gráficos e timer ficam para depois, como no
  PRD §6.

### Questões em aberto

- [ ] **Teto de caracteres** para nome do treino e nome do exercício: o PRD não define limite e a
      spec mantém apenas "não vazio após trim" com o tipo `varchar` do banco. Definir o teto de
      produto/validação não trava a implementação atual.
- [ ] **Metas numéricas do product brief** (Aderência semanal, semanas ativas etc.) continuam no
      [product brief](../../product-brief.md) e não travam esta entrega.

Não há decisão de implementação em aberto: persistência em duas tabelas, histórico excluindo o
treino aberto, ações dedicadas com colisão devolvendo `workoutId`, Aderência restrita a semanas do
Plano vigente, janela de -14 a +14 dias no chat e ponto de teste único no service foram confirmados
com o usuário.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: `strength_workouts` e `strength_workout_exercises` sem migration
  versionada.
- **Fuso do atleta** — convive: data local em string e semana/janela no calendário local do servidor.
- **Proposta que envelhece / aplicação não atômica / balanço sem cron** — não são alteradas: o
  Treino de força não cria propostas nem gera Balanço; só entra no contexto e nas métricas já
  recalculadas. O hash da semana aberta muda com os treinos e pode regenerar o `partial` na próxima
  leitura, como já ocorre com corridas.
- **Custo de IA / observabilidade** — convive: sem chamada nova, sem tarefa de IA nova, sem
  orçamento por atleta; o contexto cresce na janela limitada.
- **Testes e lint** — convive: um spec novo no service, casos nos specs puros existentes, roteiro
  manual no frontend e baseline de 3 suítes de DI conhecidas inalterado.
- **Sem índice único de dia (sessões)** — continua para Sessões de corrida; o Treino de força usa
  único `(userId, date)` próprio. Não há migration.

### Documentos a atualizar na implementação

O HLD, o LLD e o design system já receberam o delta desta spec marcado `(F10, planejado)`; na
implementação, remover o marcador e completar o as-built. As seções são:

- `HLD §1`, `§2`, `§3`, `§5.1`, `§5.2`, `§6.14`, `§7`, `§8`, `§9` (item 11), `§10` e `§11`.
- `LLD §2`, `§3.2`, `§4.1`, `§4.2`, `§8.18`, `§11.1`, `§11.3`, `§11.4`, `§11.9`, `§12`, `§14`,
  `§17.1`, `§17.3`, `§17.5`, `§17.6`, `§18.3`, `§19.1`, `§19.2`, `§19.3`, `§19.4` e `§20`.
- `docs/design-system.md` (rótulo "Aderência" no `weekly-review-card`).
- `docs/roadmap.md`: status da `F10` para `spec pronta` após a aprovação; `em andamento` no primeiro
  plano de tarefa.
