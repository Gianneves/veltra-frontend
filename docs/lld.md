# LLD — Veltra (Low-Level Design)

> **Última atualização:** 29/12/2026
> **Escopo:** frontend `veltra-frontend` + backend `veltra-backend`
> **Documento de contexto:** [HLD](./hld.md)
> **Fonte de verdade:** este documento descreve a implementação **as-built**. Divergências entre código e documento devem ser resolvidas na mesma tarefa.

---

## 1. Estrutura do repositório

```
Veltra/
├── AGENTS.md
├── README.md
├── GLOSSARY.md
├── docs/
│   ├── hld.md
│   ├── lld.md
│   ├── roadmap.md
│   ├── product-brief.md
│   ├── design-system.md
│   ├── adr/                     # ADRs numeradas
│   └── features/                # PRD, spec e tarefas por funcionalidade
├── .github/workflows/
│   └── frontend-ci.yml
├── .opencode/
│   ├── commands/                # prd, to-spec, to-tasks, plan-task, implement, hld, lld
│   ├── rules/                   # backend, frontend, testes
│   └── plan-task/formats/       # moldes de plano e de contrato
├── veltra-frontend/
│   ├── src/app/                 # App Router
│   ├── src/components/          # layout + design system
│   ├── src/hooks/use-auth.tsx
│   └── src/lib/                 # api, formatadores e constantes
└── veltra-backend/
    ├── .github/workflows/
    │   └── backend-ci.yml
    ├── src/<módulo>/            # controller, service, dto, entity
    └── src/utils/types.ts
```

Convenções de caminho:

- Frontend usa alias `@/*` → `src/*`.
- Backend usa imports absolutos `src/*` (mapeados no Jest por `^src/(.*)$`).
- A raiz versiona o frontend e a documentação; `veltra-backend/` tem Git próprio.

---

## 2. Convenções transversais

| Tema | Regra |
| --- | --- |
| Linguagem | TypeScript estrito. |
| UI | Textos em pt-BR; componentes client-side. |
| Banco/API | Colunas e JSON em `snake_case`; frontend consome `camelCase`. |
| IDs | UUID v7 gerado em `@BeforeInsert`. |
| Datas | `timestamptz` no banco; strings ISO na API. |
| Semana | Segunda a domingo, calculada em horário local do servidor. |
| Erros de regra | `BadRequestException({ code, message, ... })` no backend. O client lê o corpo JSON do erro uma vez e propaga `{ status, message, code }` — e, na F10-T03, também `workoutId` quando o corpo o traz; sem corpo JSON, mantém `status` e `statusText`. |
| Autenticação | `AuthSessionService.resolveUserId(req)` em toda rota autenticada. |
| Escopo | Toda query de dados do atleta filtra por `user`/`userId`. |
| Comentários | Evitar comentários supérfluos; código existente usa comentários apenas para regras não óbvias. |

---

## 3. Backend — bootstrap e configuração

### 3.1 `main.ts`

Ordem de configuração:

1. `NestFactory.create(AppModule)`.
2. `ValidationPipe` global:
   - `whitelist: true`
   - `forbidNonWhitelisted: true`
   - `transform: false`
3. CORS:
   - `origin: process.env.FRONTEND_URL ?? "http://localhost:3000"`
   - `credentials: true`
4. `cookieParser()`.
5. Swagger em `/api-doc` somente quando `NODE_ENV !== "production"`.
6. Prefixo global `api/v1`.
7. `listen(process.env.PORT ?? 3000)`.

> O `.env.example` define `PORT=3001`; o fallback do código é `3000`, então a porta efetiva depende do ambiente.

### 3.2 `AppModule`

- `ThrottlerModule`: TTL 6000 ms, limite 60, bloqueio 5000 ms.
- `ThrottlerGuard` como `APP_GUARD`.
- `ConfigModule.forRoot({ isGlobal: true })`.
- `TypeOrmModule.forRootAsync` lendo `DB_*`:
  - `autoLoadEntities` quando `DB_AUTOLOADENTITIES === "1"`.
  - `synchronize` quando `DB_SYNCHRONIZE === "1"`.
- Módulos importados: `Users`, `Redis`, `Auth`, `Strava`, `Activities`, `Insights`, `Ai`, `Goals`, `TrainingPlans`, `Coach`, `CoachUpdates`, `Analytics`, `Achievements`, `StravaWebhook`, `Health`, `WeeklyReviews`, `HealthGuidance`, `BodyMeasurements`, `ExerciseCatalog` (F11-T01, entregue), `HealthConditions` (F14-T01, entregue).

### 3.3 Variáveis de ambiente do backend

| Variável | Uso |
| --- | --- |
| `PORT` | Porta HTTP (padrão de código 3000; exemplo 3001). |
| `FRONTEND_URL` | CORS e redirect pós-login. |
| `NODE_ENV` | Cookies seguros/Swagger. |
| `DB_TYPE`, `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, `DB_SYNCHRONIZE`, `DB_AUTOLOADENTITIES` | Conexão TypeORM. |
| `REDIS_HOST`, `REDIS_PORT` | Conexão Redis. |
| `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_REDIRECT_URI` | OAuth e API Strava. |
| `STRAVA_WEBHOOK_VERIFY_TOKEN`, `STRAVA_WEBHOOK_CALLBACK_URL` | Assinatura e verificação do webhook. |
| `SECRET_KEY_JWT` | Assinatura do JWT; ausente do `.env.example`, cai em `insecure-dev-secret`. |
| `OPENCODE_GO_API_KEY` | Fornecedor principal de IA (texto e embeddings) via OpenCode Go. |
| `OPENCODE_GO_MODEL` | Modelo único de texto do OpenCode Go (padrão `deepseek-v4.1-flash`). |
| `OPENCODE_GO_EMBEDDING_MODEL` | Modelo de embedding do OpenCode Go (padrão `text-embedding-3-small`), compatível com o fallback do OpenAI. |
| `OPENAI_API_KEY` | Último fornecedor de texto (roteamento cheap/premium) e de embeddings. |
| `OPENAI_MODEL_ROUTING` | `auto` (padrão), `cheap` ou `premium`; modo de seleção de modelo. |
| `OPENAI_MODEL_CHEAP` | Modelo do tier barato (padrão `gpt-4o-mini`). |
| `OPENAI_MODEL_PREMIUM` | Modelo do tier premium (padrão `gpt-4o`). |
| `OPENAI_MODEL_ESCALATION` | `false` desliga o retry no premium quando o parsing falha (padrão ligado). |
| `DEEPSEEK_MODEL` | Modelo do segundo fornecedor de texto (padrão `deepseek-chat`). |
| `DEEPSEEK_API_KEY` | Segundo fornecedor de texto; atende quando o OpenCode Go falha ou fica sem saldo. |
| `AI_FAILOVER_COOLDOWN_SECONDS` | Segundos em que o principal fica marcado indisponível depois de uma falha (padrão `60`; valor `<= 0` desliga o cooldown). |
| `ENCRYPTION_KEY` | Existe só no `.env` local (não versionado), **ausente do `.env.example`** e **sem uso no código atual**. |

---

## 4. Modelo de dados

### 4.1 Entidades e colunas

#### `users`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `stravaId` | int unique | Identificador do atleta no Strava. |
| `name` | varchar | Nome completo. |
| `avatarUrl` | varchar nullable | Avatar do Strava. |
| `accessToken`, `refreshToken` | varchar | Tokens Strava. |
| `expiresAt` | timestamptz | Expiração do access token. |
| `birthDate` | date nullable | Usada nas políticas de idade. |
| `healthConsentAt` | timestamptz nullable | Consentimento de saúde. |
| `bodyMeasurementsConsentAt` (F13-T01) | timestamptz nullable | Instante em que o atleta aceitou o Consentimento de medidas corporais; nulo = não consentido. Separado de `healthConsentAt`. |
| `healthConditionConsentAt` (F14-T01, entregue) | timestamptz nullable | Instante em que o atleta aceitou o Consentimento de condição de saúde; nulo = não consentido. Separado de `healthConsentAt` e de `bodyMeasurementsConsentAt`. |
| `coachShortcutStartedAt` | timestamptz nullable | F09: instante do primeiro acesso bem-sucedido ao atalho do coach; nulo = ainda não inicializado. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Relação: `users 1:N activities`.

#### `body_measurements` (F13-T01)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `date` | date | Data do registro no calendário local, `YYYY-MM-DD`. |
| `weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm`, `thighCm` | double precision nullable | Peso em kg e altura, cintura, quadril, braço e coxa em cm; cada linha tem ao menos um valor preenchido, validado no service/DTO. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `(userId, date)`; sem índice separado em `userId` (o único cobre o prefixo).
Sem `CHECK`: positividade e “ao menos um valor” são validados no service/DTO. `userId` não tem FK
explícita, como `goals.userId`/`weekly_reviews.userId`. Uma linha sempre tem ao menos um dos seis
valores preenchido.

#### `health_conditions` (F14-T01, entregue)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `body_measurements.userId` e `goals.userId`). |
| `category` | varchar | Um dos seis valores da lista fechada (`musculoskeletal_injury`, `cardiac`, `respiratory`, `pregnancy_postpartum`, `metabolic`, `other`), validado no serviço/DTO. |
| `detail` | text nullable | Detalhe livre opcional, com `trim`; vazio vira `null`; limite de 500 caracteres validado no serviço/DTO. Não altera a restrição. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: `IDX_health_conditions_user` em `userId` (não único). Sem único: o atleta pode ter várias
condições, inclusive mais de uma declaração da mesma categoria. Sem `CHECK`: categoria, tamanho do
detalhe e presença no consentimento são validados no serviço/DTO. `userId` não tem FK explícita.
Colunas e detalhe são dados sensíveis de saúde e não são logados.

#### `activities`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `activityStravaId` | bigint unique | ID da atividade no Strava. |
| `elapsed_time`, `moving_time` | int | Segundos. |
| `name`, `type`, `sport_type` | varchar | Tipo original do Strava. |
| `distance` | double precision | Metros. |
| `max_speed`, `average_speed` | double precision nullable | m/s. |
| `total_elevation_gain` | double precision nullable | Metros. |
| `average_cadence` | double precision nullable | Passos/min. |
| `start_date`, `start_date_local` | timestamptz nullable | UTC/local. |
| `timezone` | varchar nullable | Fuso do Strava. |
| `laps` | simple-json nullable | Voltas. |
| `average_heartrate`, `max_heartrate` | int nullable | bpm. |
| `max_watts` | int nullable | Potência. |
| `suffer_score` | int nullable | Esforço relativo do Strava, capturado do detalhe da atividade (`create`/`upsert`, webhook, resync e login quando presente) e preservado no upsert quando ausente; ausência = falta de evidência. |
| `embedding` | vector(1563) nullable | Embedding do texto da atividade. |
| `userId` | FK users | `ON DELETE CASCADE`. |

Relação: `activities 1:N insights`; `activities 1:0..1 training_sessions`.

#### `insights`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `activityId` | uuid | Índice único (`@Index(['activityId'], { unique: true })`). |
| `content` | text | JSON serializado do insight. |
| `status` | varchar | `pending`, `completed`, `failed`. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

FK `activityId` → `activities.id` com `ON DELETE CASCADE`.

#### `goals`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `title`, `discipline` | varchar | Prova e disciplina. |
| `targetDistance` | double precision | Metros. |
| `targetDate` | varchar | Data alvo em string. |
| `startDate` | varchar nullable | Início do ciclo. |
| `currentProgress` | double precision default 0 | Progresso acumulado. |
| `status` | varchar default `active` | `active`, `completed`, etc.; na F08-T01 (entregue), também `pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded`, validados no serviço, sem `CHECK`. |
| `runDays` | simple-json nullable | Dias de treino escolhidos. |
| `longRunDay` | varchar nullable | Dia do longão. |
| `daysPerWeek` | int default 3 | Derivado de `runDays` quando informado. |
| `benchmarkDate` (F08-T01, entregue) | varchar nullable | Dia escolhido para a Sessão de benchmark, em `YYYY-MM-DD` local; `NULL` em Metas legadas ou abaixo de 12 anos sem dia informado. |
| `benchmarkBeforePlan` (F08-T01/T03, entregue) | boolean default false | `true` em Meta criada/editada/regenerada pelo fluxo de benchmark antes do Plano (inclusive abaixo de 12 anos); `false` em Metas legadas. Marca a regra nova da Calibração e o fluxo de geração. |
| `threeKmTime` | int default 0 | Benchmark em segundos; declarado ou verificado pela Sessão de benchmark. |
| `threeKmVerifiedAt` | timestamptz nullable | Instante em que `threeKmTime` veio de uma Sessão de benchmark concluída; `NULL` = Benchmark declarado ou não verificado. |
| `benchmarkRetryAt` | timestamptz nullable | Última Sessão de benchmark concluída sem trecho de 3 km identificável; limpo quando a extração tem sucesso. |
| `targetTime` | int nullable | Tempo alvo em segundos. |
| `longestRunDistance`, `longestRunTime` | double/int nullable | Histórico declarado. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Relação: `goals 1:N milestones` (cascade). `training_plans.goalId` não tem FK: excluir a meta
remove, em transação, todos os planos com aquele `goalId` (`§9`).

#### `milestones`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `goalId` | FK goals | `ON DELETE CASCADE`. |
| `description` | varchar | 25%, 50%, 75%. |
| `target` | double precision | Distância alvo do marco. |
| `achieved` | boolean default false | Conquistado. |
| `createdAt` | timestamptz | Auditoria. |

#### `training_plans`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `weekStart` | varchar | ISO da segunda-feira. |
| `goalId` | uuid nullable | Meta que originou o plano. |
| `focus` | varchar nullable | Foco preenchido pela IA. |
| `coachNotes` | text nullable | Notas do plano. |
| `plannedWeeklyKm` | double precision nullable | Volume planejado da semana, em metros (nome legado): soma das distâncias planejadas das sessões não-descanso. Recalculado em edição e no ajuste de volume; normalizado na leitura. |
| `volumeAdjusted` | boolean default false | Ajuste automático aplicado. |
| `volumeAdjustedReason` | varchar nullable | Motivo. |
| `volumeAdjustedAt` | timestamptz nullable | Quando. |
| `frozenAt` | timestamptz nullable | F06: quando o congelamento foi aplicado. |
| `frozenReason` | varchar nullable | F06: motivo do congelamento. |
| `kind` (F08-T01, entregue) | varchar default `plan` | `plan` ou `benchmark`; `benchmark` é o plano pendente de uma única Sessão de benchmark antes do Plano completo. |
| `supersededAt` (F08-T01/T02/T03, entregue) | timestamptz nullable | Instante em que o plano deixou de ser vigente e foi preservado como histórico; nulo = plano atual/pendente. A F08-T02 marca `supersededAt` nos planos `plan` da mesma Meta no sucesso da geração pós-benchmark e a F08-T03 nos planos `plan` da mesma Meta no início do ciclo por edição/regeneração, preservando-os como histórico (`§8.17`). |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Relação: `training_plans 1:N training_sessions` (cascade) e `1:0..1 weekly_reviews` (cascade); a
exclusão da meta remove os planos por `goalId` + `userId` e as sessões e revisões saem em cascata
do plano (`§9`).

#### `training_sessions`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `planId` | FK training_plans | `ON DELETE CASCADE`. |
| `day` | varchar | `Dom`…`Sáb`. |
| `dayOrder` | int default 0 | Seg=0 … Dom=6. |
| `type` | varchar | `easy`, `interval`, `tempo`, `fartlek`, `long_run`, `rest`, `recovery`, `race`, `benchmark`. |
| `plannedDistance` | double precision | Metros. |
| `plannedPace` | double precision | Segundos/km. |
| `notes` | varchar nullable | Descrição do treino. |
| `adjusted` | boolean default false | Ajuste de volume. |
| `adjustmentNote` | varchar nullable | Motivo do ajuste. |
| `completed` | boolean default false | Vínculo com atividade; nunca verdadeiro em sessão `rest`. |
| `activityId` | uuid nullable | FK activities `ON DELETE SET NULL`; nunca preenchido em sessão `rest`. |
| `actualDistance` | double precision nullable | Metros. |
| `actualPace` | double precision nullable | Segundos/km. |
| `actualMovingTime` | int nullable | Segundos. |
| `matchScore` | double precision nullable | Score do pareamento. |
| `matchMethod` | varchar nullable | `auto`, `ai`, `manual`. |
| `matchedAt` | timestamptz nullable | Quando vinculou. |

#### `coach_conversations`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta. |
| `title` | varchar nullable | Título automático. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

#### `coach_messages`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `conversationId` | FK coach_conversations | `ON DELETE CASCADE`. |
| `role` | varchar | `user` ou `coach`. |
| `content` | text | Texto da mensagem. |
| `proposals` | jsonb nullable | Propostas validadas; na F12 (planejado), também propostas de força com `kind = "strength_workout_change"`, `key`, `workoutId`, `before` e `changes`. |
| `rejections` | jsonb nullable | Rejeições de validação das propostas brutas. |
| `decisions` (F12, planejado) | jsonb nullable | Lista append-only das decisões do atleta sobre Propostas de Treino de força nesta mensagem (`{ proposalKey, kind, workoutId, before, changes, decision, reason: { proposal, athlete? }, decidedAt }`); propostas de corrida continuam sem decisão persistida no chat. |
| `createdAt` | timestamptz | Auditoria. |

#### `discomfort_reports`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `conversationId` | uuid | FK `coach_conversations` com `ON DELETE CASCADE`; o texto do relato fica nas mensagens. |
| `status` | varchar | `guidance`, `awaiting_return`, `awaiting_follow_up` ou `closed`; hoje nasce `guidance`. |
| `risk` | varchar nullable | `self_care`, `professional` ou `emergency`; guarda o maior observado. `NULL` até a classificação (T02). |
| `returnSessionId` | uuid nullable | FK `training_sessions` com `ON DELETE SET NULL`. |
| `guidanceMessageId` | uuid nullable | FK `coach_messages` com `ON DELETE SET NULL`. |
| `followUpMessageId` | uuid nullable | FK `coach_messages` com `ON DELETE SET NULL`. |
| `decisions` | jsonb nullable | Lista append-only `{ proposalKey, kind, decision, changes, reason, decidedAt }`. |
| `followUpAskedAt`, `followUpAnsweredAt` | timestamptz nullable | Controle de idempotência e de resposta. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: `(userId, status)` e `conversationId`. Sem único em `conversationId`: a conversa pode acumular
relatos ao longo do tempo. Sem `CHECK`: `status` e `risk` são `varchar` validados no serviço.

#### `weekly_reviews`

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `planId` | uuid unique | FK `training_plans` com `ON DELETE CASCADE`; uma revisão por plano. |
| `weekStart` | varchar | ISO da segunda-feira, cópia de `training_plans.weekStart`. |
| `status` | varchar | `pending`, `partial`, `final` ou `failed`. |
| `content` | jsonb nullable | `overview`, `wentWell[]`, `toImprove[]`, `goalLink` e `achievements[]` (citação determinística). |
| `proposals` | jsonb nullable | Até 5 propostas validadas `{ key, sessionId, planId, weekStart, before, changes, reason }`; `key` é o hash hexadecimal curto de `sessionId`, `changes` e `generatedAt`, e `weekStart` é o ISO da semana de destino. Na F12 (planejado), a lista também aceita propostas de força `{ key, kind: "strength_workout_change", workoutId, date, before, changes, reason }` com `key` do hash de `{ kind, workoutId, changes, generatedAt }`. |
| `decisions` | jsonb nullable | Lista append-only `{ proposalKey, sessionId, planId, weekStart, changes, decision, reason: { proposal, athlete? }, decidedAt }`; na F12 (planejado), também decisões de força `{ proposalKey, kind: "strength_workout_change", workoutId, before, changes, decision, reason: { proposal, athlete? }, decidedAt }`; o retrato preserva a proposta mesmo depois de regenerada. |
| `includedActivityIds` | jsonb nullable | IDs das atividades no retrato da finalização, para a nota de atraso. |
| `inputHash` | varchar nullable | Hash do insumo da última geração; na F12 (planejado), inclui Check-in semanal e o resumo das 3 semanas anteriores usado pelo Alerta de excesso. |
| `generatedAt` | timestamptz nullable | Última geração bem-sucedida. |
| `finalizedAt` | timestamptz nullable | Primeira finalização; depois dela, texto e propostas não mudam. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `planId`; composto em `(userId, weekStart)`.

#### `coach_update_marks` (F09)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `kind` | varchar | `weekly_review` ou `insight`. |
| `contentId` | uuid | ID do `weekly_reviews` ou `insights` marcado. |
| `version` | varchar | Hash SHA-256 canônico da versão vista (ou do baseline do primeiro acesso). |
| `createdAt`, `updatedAt` | timestamptz | Auditoria; `updatedAt` é o último instante em que a versão foi vista. |

Índices: único em `(userId, kind, contentId)`; índice em `userId`. A linha existe para conteúdo do
atleta já visto ou capturado no baseline do primeiro acesso; conteúdo ainda não visto não tem linha.

#### `weekly_checkins` (F12-T01, entregue)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `weekly_reviews.userId`). |
| `weekStart` | varchar | ISO normalizado da segunda-feira local 00:00, no mesmo formato de `weekly_reviews.weekStart`; validado no serviço/DTO. |
| `level` | varchar | `leve`, `adequado`, `pesado` ou `muito_pesado`; validado no serviço/DTO, sem `CHECK`. |
| `note` | varchar nullable | Nota livre curta opcional, trimada; vazia vira `null`. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `(userId, weekStart)`; uma linha por atleta/semana. O congelamento não é coluna:
é derivado do relógio local na leitura/escrita (`now >= weekEnd` daquela semana rejeita escrita).
Sem migration versionada (`§20`).

#### `strength_workouts` (F10-T01, entregue)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `date` | varchar | Data local do treino em `YYYY-MM-DD`; validada no serviço/DTO, sem `CHECK`. |
| `name` | varchar | Nome livre do treino, não vazio após trim. |
| `completed` | boolean default false | Conclusão manual; não depende de Strava nem de Atividade. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `(userId, date)`.

#### `strength_workout_exercises` (F10-T01, entregue)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `workoutId` | FK strength_workouts | `ON DELETE CASCADE`. |
| `position` | int | Ordem do exercício no treino (0-based). |
| `name` | varchar | Nome livre do exercício; histórico compara o nome exato após trim. |
| `sets` | int | Número de séries, positivo. |
| `reps` | int | Número de repetições por série, positivo. |
| `loadKg` | double precision | Carga em kg, maior ou igual a zero; zero = peso corporal. |

Índices: `workoutId` e `name` (busca do histórico). Sem `CHECK`: limites validados no serviço/DTO.

#### `exercise_catalog_items` (F11-T01, entregue)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7 gerado no `@BeforeInsert`. |
| `sourceId` | varchar | Identificador estável da entrada na curadoria (ex.: ID do exercício no wger); índice único; é a chave do upsert do script, então renomear ou trocar imagem preserva o `id`. |
| `name` | varchar | Nome em pt-BR exibido na busca e gravado no Exercício ao escolher; não vazio após trim, único no manifesto. |
| `attribution` | varchar | Atribuição do exercício (fonte); não vazia. |
| `author` | varchar | Crédito do autor do exercício; não vazio. |
| `license` | varchar | Licença do exercício (ex.: CC-BY-SA 3.0); não vazia. |
| `imageAttribution` | varchar | Atribuição da imagem estática; não vazia. |
| `imageAuthor` | varchar | Crédito do autor da imagem; não vazio. |
| `imageLicense` | varchar | Licença da imagem; não vazia. |
| `imageData` | bytea | Conteúdo binário da imagem estática; não nulo; `select: false` para não ser carregado na busca. |
| `imageContentType` | varchar | `image/png`, `image/jpeg` ou `image/webp`; não nulo. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único `UQ_exercise_catalog_items_source_id` em `sourceId`. Sem `userId`, sem FK para
`users`, `strength_workouts` ou `strength_workout_exercises` e sem coluna de grupo muscular,
equipamento ou categoria: o catálogo é referência global sem relação persistente com o Exercício
salvo (ADR-0009). Sem `CHECK`: campos não vazios, licenças, cobertura e imagem estática são
validados no serviço/script. Sem migration versionada (`§20`).

#### `plan_calibrations` (F07-T05)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7. |
| `userId` | uuid | Escopo do atleta (sem FK explícita). |
| `planId` | uuid unique | FK `training_plans` com `ON DELETE CASCADE`; uma calibração por plano da semana 1. |
| `weekStart` | varchar | Cópia ISO da segunda-feira do plano da semana 1. |
| `status` | varchar | `partial`, `final`, `applied`, `rejected` ou `failed`; validado no serviço, sem `CHECK`. |
| `content` | jsonb nullable | `{ summary, changes }`; `changes` traz `paces` antes/depois e `weeks[]` com volumes, longão e sessões alteradas (`before`/`after`/`changes`); nulo em `failed`. |
| `inputHash` | varchar nullable | Hash canônico do insumo da última geração bem-sucedida. |
| `generatedAt` | timestamptz nullable | Última geração bem-sucedida. |
| `finalizedAt` | timestamptz nullable | Instante da finalização no domingo da semana 1. |
| `decidedAt` | timestamptz nullable | Instante da decisão do atleta. |
| `decisionReason` | text nullable | Motivo opcional da rejeição (até 500 caracteres validados no serviço/DTO, sem constraint no banco). |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `planId`; índice em `(userId, status)`.

### 4.2 Observações de modelagem

- `goals.userId`, `training_plans.userId`, `weekly_reviews.userId`, `coach_conversations.userId`, `body_measurements.userId` e `health_conditions.userId` (F14-T01, entregue) são colunas UUID sem `@ManyToOne`; o filtro é feito na query.
- `activities.userId` e `training_sessions.activityId` usam `@JoinColumn`, então o nome físico da coluna é `userId`/`activityId`.
- A coluna `embedding` declara `length: 1563`, mas o modelo `text-embedding-3-small` gera 1536 dimensões. Tratar como dívida técnica.
- `plannedWeeklyKm` é o volume planejado da semana em **metros**, apesar do nome; é derivado das sessões não-descanso, recalculado em edição e no ajuste de volume e normalizado na leitura.
- Sessão `rest` nunca é concluída nem recebe vínculo; distância e pace planejados são zero. Planos antigos com descanso concluído ou vinculado são normalizados apenas na leitura: o banco continua com o estado antigo e não há script nem migration.
- `weekly_reviews.planId` é único e cascateia com o plano: regenerar uma semana futura remove o plano e, com ele, a revisão daquela semana. `weekStart` é copiado do plano para ordenar e responder sem juntar com `training_plans`.
- Excluir a meta remove em uma única transação a meta e todos os planos com aquele `goalId` (semanas passadas e futuras); as sessões e as revisões, com conteúdo, propostas e decisões, saem em cascata do plano (`training_sessions.planId` e `weekly_reviews.planId` em `ON DELETE CASCADE`). Não há FK em `training_plans.goalId` nem remoção manual de sessões ou revisões; falha em qualquer passo aborta a transação e propaga o erro. Planos órfãos deixados por exclusões anteriores a esta regra continuam no banco e ficam apenas ocultos pelo plano vigente (`F05-T07`), sem limpeza única.
- As métricas do balanço não são persistidas: volume, aderência, longão, qualidade, pace e atraso são recalculados na leitura a partir do banco. Só texto, propostas e decisões são artefatos.
- `weekly_reviews.decisions` guarda o retrato da proposta no momento da decisão; atualizar as propostas vigentes não apaga o que o atleta já decidiu. A geração substitui `proposals` e nunca escreve `decisions`, e a `key` muda quando a proposta é regerada porque o `generatedAt` entra no hash. `includedActivityIds` é o retrato das atividades da finalização e o único sinal disponível para a nota de atividade atrasada, porque `activities` não registra a data de chegada.
- `discomfort_reports` guarda só metadados do relato; o texto livre e a orientação continuam em `coach_messages`, escopados pela conversa. A FK em cascata da conversa apaga o relato junto com o histórico. A classificação de risco (T02), as decisões (T03), o vínculo `returnSessionId` com fechamento na leitura (T04) e o acompanhamento da sessão concluída com `followUpMessageId`, `followUpAskedAt` e `followUpAnsweredAt` (T05) usam essas colunas; a pergunta fixa é uma linha em `coach_messages`, sem coluna nova.
- `training_plans.frozenAt`/`frozenReason` (F06, entregue na T06) só são gravados pelo congelamento; nenhuma outra operação os escreve. O congelamento não apaga sessões nem muda dia, tipo, pace ou conclusão.
- `plan_calibrations` (F07-T05) é 1:0..1 com o plano da semana 1 (`planId` único) e cascateia com ele; excluir a Meta remove o plano e a calibração sem limpeza manual. `content` é a proposta registrada e não muda sessões; a aplicação transacional (`F07-T06`) recalcula o pacote no estado atual e altera somente as sessões alvo, mantendo o `content` como auditoria (`§8.16`). `weekStart` é copiado do plano; `status` é validado no serviço e não tem `CHECK`. Sem migration versionada (`§20`).
- `body_measurements` (F13-T01) guarda no máximo uma linha por `(userId, date)` (índice único). O último valor de cada campo e o histórico não são persistidos: são derivados na leitura a partir de todas as linhas do atleta (`§5.6`), então excluir uma linha ou revogar o consentimento recalcula ambos sem resíduo. A revogação limpa `users.bodyMeasurementsConsentAt` e apaga todas as linhas do atleta na mesma transação; não há FK nem `CHECK`, e os valores de medidas não são logados. Sem migration versionada (`§20`).
- `health_conditions` (F14-T01, entregue) guarda as Condições de saúde do atleta sem FK nem índice único; o índice não único `IDX_health_conditions_user` cobre o escopo por `userId`. A categoria e o detalhe (até 500 caracteres, com `trim`) são validados no serviço/DTO, sem `CHECK`; o detalhe vazio vira `null` e não altera a restrição. A revogação do consentimento limpa `users.healthConditionConsentAt` e apaga todas as linhas do atleta na mesma transação; nenhum valor de categoria/detalhe é logado. A restrição fixa por categoria e o snapshot interno são derivados no serviço/helper puro, sem coluna persistida. Sem migration versionada (`§20`).
- `coach_update_marks` (F09) guarda a última versão vista ou o baseline de cada Balanço semanal/Insight do atleta; `users.coachShortcutStartedAt` marca o primeiro acesso ao atalho. A impressão digital não é coluna do conteúdo: é recalculada a partir do que está visível no momento da consulta (`§11.13`), então métrica ou nota derivada que muda reacende o indicador sem alterar a linha do balanço. Marks de conteúdo que deixou de ser visível (plano fora do vigente, meta excluída, insight apagado) são ignorados e não contam como novidade.
- `activities.suffer_score` (F07, planejado) existe só quando o detalhe da atividade o trouxe; upsert nunca apaga o valor com `null`/`undefined`, e a ausência é tratada como falta de evidência.
- `training_sessions.type` aceita `benchmark` sem coluna nova; ao vincular a atividade, a extração do trecho de 3 km atualiza `goals.threeKmTime`, `threeKmVerifiedAt` e limpa `benchmarkRetryAt`, ou grava `benchmarkRetryAt` e a nota fixa nas notas da sessão (`§8.15`).
- `goals.threeKmVerifiedAt` distingue Benchmark verificado pela Sessão de benchmark do declarado; `benchmarkRetryAt` registra a última tentativa concluída sem trecho de 3 km identificável e é limpo no sucesso (`§8.15`). As colunas já existem na entidade `Goal` e são preenchidas/limpas pela extração da Sessão de benchmark no vínculo da atividade (`F07-T03`).
- `strength_workouts` (F10-T01, entregue) é uma entidade própria ligada a uma data local e ao atleta, sem relação com Sessão, Plano, Meta ou Atividade (ADR-0007); existe sem Plano vigente e cada data tem no máximo um treino por atleta (`unique (userId, date)`). `strength_workout_exercises` guarda os exercícios ordenados por `position` e as linhas são substituídas na edição do treino; o histórico "Últimos registros" é derivado, nunca persistido: consulta os exercícios de treinos `completed` do mesmo atleta, com o nome exato após trim, ordenados por `date DESC`, limitados a três e excluindo o próprio treino aberto; por isso editar um treino concluído atualiza o histórico e excluir remove o treino do histórico e da Aderência semanal. `loadKg` é uniforme por exercício e zero representa peso corporal. Entidades `StrengthWorkout`/`StrengthWorkoutExercise` com UUID v7 no `@BeforeInsert`, índices `UQ_strength_workouts_user_date`, `IDX_strength_workout_exercises_workout` e `IDX_strength_workout_exercises_name`, e FK `workoutId` em `ON DELETE CASCADE`; sem migration versionada (`§20`).
- `exercise_catalog_items` (F11-T01, entregue) é referência global sem `userId` e sem FK para `users`, `strength_workouts` ou `strength_workout_exercises` (ADR-0009): a única chave estável é `sourceId` (`UQ_exercise_catalog_items_source_id`), que o script de importação usa para inserir, atualizar preservando `id` e remover ausências em transação. O Exercício salvo continua guardando só o nome em `strength_workout_exercises`, sem coluna, FK ou cópia de imagem/atribuição; renomear, remover ou trocar imagem na curadoria vale só para buscas e seleções futuras. `imageData` é `bytea` com `select: false` e a busca seleciona apenas os campos de atribuição/licença, sem trafegar bytes nem `imageContentType`; a imagem é lida em rota própria. Sem `CHECK` e sem migration versionada (`§20`).
- **F08-T01/T02/T03/T04 (entregues) — ciclo pendente e histórico:** a Meta em `pending_benchmark`/`benchmark_failed`/`plan_failed` não é Plano vigente; `training_plans.kind = "benchmark"` representa o plano pendente de uma única sessão, visível como treino pendente, e `supersededAt` marca planos do ciclo anterior preservados como histórico (`§8.17`). `goals.benchmarkBeforePlan` distingue Meta do fluxo F08 (inclusive abaixo de 12 anos) da Meta legada para a regra da Calibração e da geração. Na T01, a criação da Meta grava `benchmarkBeforePlan`/`benchmarkDate` e o plano pendente sem marcar nem remover os planos anteriores; a Meta anterior continua `active` e o Plano anterior preservado, apenas ocultos porque a Meta corrente é a pendente. Na T02, a geração pós-benchmark marca os planos `plan` da mesma Meta com `supersededAt`, marca as Metas `active` anteriores como `superseded`, remove o pendente e deixa a Meta `active`; a falha remove os planos parciais e grava `plan_failed`. Na T03, editar/regenerar a Meta `active`, `benchmark_failed` ou `plan_failed` marca os planos `plan` da mesma Meta com `supersededAt`, substitui qualquer pendente e grava `pending_benchmark` (falha transacional deixa `benchmark_failed` sem parcial); editar Meta `pending_benchmark` remarca o mesmo plano/sessão; o retry de `benchmark_failed` recria o único pendente removendo restos; excluir a Meta nova em espera remove só ela e o pendente e as leituras voltam a resolver a Meta/Plano anteriores. Excluir qualquer Meta continua removendo em transação todos os planos com aquele `goalId`; `kind` e `supersededAt` saem pela cascade/delete existente, sem FK nova e sem migration versionada. Na T04 (entregue), abaixo de 12 anos `benchmarkDate` é opcional/ignorado e o ciclo conservador direto grava `benchmarkBeforePlan = true` sem plano pendente; entre 12 e 13 anos o plano pendente usa a composição de 4,5 km e a Calibração de plano novo exige duas sessões não-descanso concluídas na semana 1.

---

## 5. Auth, sessão e usuários

### 5.1 `AuthSessionService`

Arquivo: `src/auth/auth-session.service.ts`.

Constantes:

- `SESSION_TTL = 7 dias`
- `SESSION_COOKIE = "user_session"`
- `AUTH_COOKIE = "veltra_auth"`

Fluxo de `resolveUserId(req)`:

1. Lê `req.cookies.user_session`.
2. Busca `app:session:<sessionId>` no Redis. Se existir, retorna o `userId`.
3. Se não houver sessão, lê `req.cookies.veltra_auth`.
4. Verifica o JWT (`userId` no payload).
5. Regrava a sessão no Redis com TTL de 7 dias (reutiliza o `sessionId` atual ou gera um novo).
6. Se nada funcionar, lança `UnauthorizedException("Sessão inválida ou expirada")`.

### 5.2 `SessionModule`

- Importa `RedisModule` e `JwtModule.registerAsync` com `SECRET_KEY_JWT`.
- Exporta `AuthSessionService`, `JwtModule` e `RedisModule`.
- Usado por módulos que não podem importar `AuthModule` (ciclos), como `UsersModule → ActivitiesModule`.

### 5.3 `AuthService`

Arquivo: `src/auth/auth.service.ts`.

- `generateStravaAuthUrl()` monta a URL do Strava com escopo `read,activity:read_all`.
- `handleStravaCallback(code)`:
  1. Troca o código por tokens.
  2. Chama `UsersService.createOrUpdate` (cria/atualiza usuário e sincroniza todas as atividades do Strava).
  3. Cacheia o token em `strava:token:<userId>` com TTL até a expiração.
  4. Gera `sessionId` UUID v4, grava `app:session:<id>` no Redis e assina JWT de 7 dias.
- `getUser(userId)`:
  - Busca o usuário; se não houver avatar, tenta obter do Strava.
  - Usa token do Redis, token ainda válido do banco ou refresh.
- `logout(sessionId)` remove `app:session:<id>`.

### 5.4 `AuthController`

| Rota | Comportamento |
| --- | --- |
| `GET /auth/strava/connect` | Redireciona ao Strava. |
| `GET /auth/strava/callback` | Grava cookies `user_session` e `veltra_auth` e redireciona ao frontend. |
| `GET /auth/me` | Resolve o usuário e retorna dados básicos. |
| `POST /auth/logout` | Remove a sessão do Redis e limpa cookies. |

Opções de cookie:

- `httpOnly: true`
- `secure: NODE_ENV === "production"`
- `sameSite: "none"` em produção, `"lax"` fora dela
- `maxAge` = TTL da sessão

### 5.5 `UsersService` / `UsersController`

| Rota | Comportamento |
| --- | --- |
| `GET /users/me` | Retorna perfil com `healthConsent: !!healthConsentAt`. |
| `PATCH /users/me` | Atualiza `birthDate` e `healthConsent`. |

Regras de `updateProfile`:

- `birthDate` é truncada em `YYYY-MM-DD`.
- Data inválida, anterior a 1900 ou futura → `BadRequestException`.
- `birthDate: null` ou `""` limpa o campo.
- `healthConsent` grava/limpa `healthConsentAt`.

### 5.6 Medidas corporais (F13-T01)

Módulo `src/body-measurements/`: entidade `body_measurements` (`§4.1`),
`BodyMeasurementsService`, `BodyMeasurementsController`, DTO `PutBodyMeasurementDto` e helper puro
`body-measurements-context.ts`. `BodyMeasurementsModule` registra `BodyMeasurement` e `User` em
`TypeOrmModule.forFeature`, importa `SessionModule` e exporta `BodyMeasurementsService`; o
`AppModule` importa o módulo. Todas as rotas resolvem o usuário por
`AuthSessionService.resolveUserId(req)` e escopam por `userId`.

Rotas autenticadas:

| Rota | Comportamento |
| --- | --- |
| `GET /body-measurements` | Devolve `BodyMeasurementsView`. Sem consentimento devolve `consent: false`, `latest` com as seis chaves nulas e `measurements: []`, sem expor linhas mesmo que existam. Com consentimento devolve o último valor e a data de cada um dos seis campos (`latest`) e o histórico completo por `date` decrescente (`measurements`). |
| `PUT /body-measurements/:date` | Exige consentimento e data `YYYY-MM-DD` real não futura no calendário local. Grava o conjunto completo dos seis campos da data (campo omitido ou `null` é limpo), exige ao menos um valor finito e positivo e faz upsert por `(userId, date)` preservando o `id` existente. Devolve a visão recalculada. |
| `DELETE /body-measurements/:date` | Exige consentimento e data válida; remove o registro da data do próprio atleta e devolve a visão recalculada. Data sem registro do próprio atleta responde `404 BODY_MEASUREMENT_NOT_FOUND`, sem revelar registro de outro atleta. |
| `POST /body-measurements/consent` | `@HttpCode(200)`. Aceita o Consentimento de medidas corporais gravando `bodyMeasurementsConsentAt` quando nulo e mantendo o instante original ao repetir; não cria nem altera medidas e devolve a visão. |
| `DELETE /body-measurements/consent` | Revoga em transação: limpa `bodyMeasurementsConsentAt` e apaga todas as medidas do atleta na mesma transação; falha em qualquer passo aborta sem resíduo. É idempotente e devolve a visão sem consentimento. |

Forma de `BodyMeasurementsView`:

```json
{
  "consent": true,
  "latest": {
    "weightKg": { "value": 72.5, "date": "2026-12-01" },
    "heightCm": null,
    "waistCm": { "value": 80, "date": "2026-12-01" },
    "hipCm": null,
    "armCm": null,
    "thighCm": null
  },
  "measurements": [
    {
      "id": "uuid",
      "date": "2026-12-01",
      "weightKg": 72.5,
      "heightCm": null,
      "waistCm": 80,
      "hipCm": null,
      "armCm": null,
      "thighCm": null
    }
  ]
}
```

`latest` sempre traz as seis chaves, cada uma `{ value, date }` ou `null`; o último valor é o
registro mais recente de cada campo individualmente, então campos de datas diferentes compõem o
mesmo `latest`. `measurements` traz o histórico completo ordenado por `date` decrescente. Sem
consentimento ou sem registros, `latest` tem as seis chaves nulas e `measurements` é `[]`. Toda
mutação bem-sucedida devolve a visão recalculada.

Validação e erros de regra (todos com `message` em pt-BR):

- DTO `PutBodyMeasurementDto`: `weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm`, `thighCm`
  opcionais, cada um `@IsOptional()` + `@IsNumber({ allowNaN: false, allowInfinity: false })` +
  `@IsPositive()`; `null` ou omitido é limpo. Valor não numérico, não positivo ou campo extra é
  recusado pelo `ValidationPipe` global com `400` antes do serviço.
- Ordem no serviço em `PUT`/`DELETE`: consentimento (`CONSENT_REQUIRED`) antes de data
  (`INVALID_MEASUREMENT_DATE`); em `PUT`, a ausência de valores positivos
  (`EMPTY_BODY_MEASUREMENTS`) é avaliada depois da data, sem gravar nem alterar o registro anterior.

| Código | Status | Quando |
| --- | --- | --- |
| `CONSENT_REQUIRED` | 400 | `PUT` ou `DELETE` de medida sem `bodyMeasurementsConsentAt`. |
| `INVALID_MEASUREMENT_DATE` | 400 | `date` fora de `YYYY-MM-DD`, data inexistente no calendário ou futura no calendário local do servidor. |
| `EMPTY_BODY_MEASUREMENTS` | 400 | `PUT` sem nenhum valor preenchido. |
| `BODY_MEASUREMENT_NOT_FOUND` | 404 | `DELETE` de data sem registro do próprio atleta. |

O `DELETE /body-measurements/consent` é declarado antes de `DELETE /body-measurements/:date` no
controller para `:date` não capturar `consent`. O índice único `(userId, date)` impede duplicação
em concorrência; o upsert procura o registro por `userId` + `date` e atualiza a mesma entidade
quando existe, preservando o `id`, ou cria uma nova com UUID v7 no `@BeforeInsert`.

`body-measurements-context.ts` (puro) expõe as constantes `BODY_MEASUREMENT_FIELDS` e
`BODY_MEASUREMENTS_SNAPSHOT_LIMIT = 20` e os builders `buildBodyMeasurementsView(rows, consent)` e
`buildBodyMeasurementsSnapshot(rows, consent)`. O serviço expõe `getSnapshot(userId)`, usado pelo
chat e pelo Balanço semanal (`§11.3`, `§11.9`, F13-T02):

```json
{
  "current": {
    "weightKg": { "value": 72.5, "date": "2026-12-01" },
    "heightCm": null,
    "waistCm": { "value": 80, "date": "2026-12-01" },
    "hipCm": null,
    "armCm": null,
    "thighCm": null
  },
  "history": [
    {
      "date": "2026-12-01",
      "weightKg": 72.5,
      "heightCm": null,
      "waistCm": 80,
      "hipCm": null,
      "armCm": null,
      "thighCm": null
    }
  ]
}
```

`history` traz no máximo 20 registros mais recentes por `date` decrescente; `current` continua
calculado sobre o histórico inteiro. Sem consentimento ou sem registros, `getSnapshot` devolve
`null`. Nenhum valor de medida é logado, e as rotas não expõem campos novos fora da visão.

**As-built.** `BodyMeasurementsModule` importa `TypeOrmModule.forFeature([BodyMeasurement, User])` e
`SessionModule`, registra `BodyMeasurementsController` e `BodyMeasurementsService` e exporta o
serviço; o `AppModule` importa o módulo. `BodyMeasurementsService` expõe `getView(userId)`,
`saveMeasurement(userId, date, dto, now?)`, `deleteMeasurement(userId, date)`,
`acceptConsent(userId, now?)`, `revokeConsent(userId)` e `getSnapshot(userId)`. Toda leitura de
consentimento e de medidas filtra por `userId`; `acceptConsent` grava `bodyMeasurementsConsentAt`
por `update` apenas quando nulo, mantendo o instante original; `revokeConsent` usa
`manager.transaction` para limpar a coluna e apagar as medidas. `PutBodyMeasurementDto` usa
`class-validator` com mensagens em pt-BR e o serviço rejeita defensivamente valor não finito ou não
positivo sem código de erro novo. A data é validada por regex `YYYY-MM-DD`, calendário real e dia
local do servidor não futuro; os erros seguem o formato `{ code, message }`. O helper puro
`body-measurements-context.ts` calcula `latest` e o histórico da visão e o snapshot (`current` sobre
o histórico inteiro e `history` limitado a 20), sem persistir derivados. O spec unitário
`src/body-measurements/body-measurements.service.spec.ts` cobre consentimento, CRUD, validação,
substituição/limpeza, último valor/histórico, exclusão, revogação transacional, escopo por usuário,
erros e snapshot; o controller fica fino, sem spec próprio.

`createOrUpdate`:

- Busca por `stravaId`; atualiza tokens/nome/avatar ou cria.
- Sempre busca as atividades do Strava e faz upsert de cada uma.
- Esse fluxo acontece no login e pode ser custoso para históricos grandes.

### 5.7 Condições de saúde (F14-T01, entregue)

Módulo `src/health-conditions/`: entidade `health_conditions` (`§4.1`), `HealthConditionsService`,
`HealthConditionsController`, DTOs `CreateHealthConditionDto`/`UpdateHealthConditionDto` e helpers
puros `health-condition-restriction.ts` e `health-conditions-context.ts`.
`HealthConditionsModule` registra `HealthCondition` e `User` em `TypeOrmModule.forFeature`, importa
`SessionModule` (não `AuthModule`), declara controller e service (helpers puros em arquivos próprios,
sem injeção) e exporta `HealthConditionsService`; o `AppModule` importa o módulo. Nesta entrega o
módulo não importa `TrainingPlansModule` e não altera **Plano**; a injeção para o ajuste imediato e a
transição de pendente ficam na F14-T03. Todas as rotas resolvem o usuário por
`AuthSessionService.resolveUserId(req)` e escopam por `userId`.

Rotas autenticadas:

| Rota | Comportamento |
| --- | --- |
| `GET /health-conditions` | Devolve `HealthConditionsView`. Sem consentimento (`healthConditionConsentAt` nulo) devolve `consent: false`, `categories` da lista fechada na ordem do PRD, `conditions: []` e a restrição padrão `{ volumeFactor: 1, longRunFactor: 1, maxQualitySessions: null, benchmarkDispensed: false, automatic: false }`, sem expor linhas mesmo que existam. Com consentimento devolve as condições do atleta ordenadas por `createdAt` crescente, cada uma com a restrição fixa da categoria, e `restriction` combinada pelo mais conservador por alavanca. |
| `POST /health-conditions/consent` | `@HttpCode(200)`. Aceita o Consentimento de condição de saúde gravando `healthConditionConsentAt` quando nulo e mantendo o instante original ao repetir; não cria condição, não aplica restrição e não altera o Plano. Devolve a visão. |
| `DELETE /health-conditions/consent` | `@HttpCode(200)`. Revoga em transação: limpa `healthConditionConsentAt` e apaga todas as condições do atleta na mesma transação; falha em qualquer passo aborta sem resíduo. É idempotente (inclusive sem consentimento), não altera os demais consentimentos nem as Medidas corporais e não reescreve nem restaura o Plano. Devolve a visão sem consentimento. Declarada antes de `DELETE /health-conditions/:id`. |
| `POST /health-conditions` | Exige consentimento; cria a condição com `category` da lista fechada e `detail` opcional (`trim`, vazio vira `null`, até 500 caracteres) e UUID v7 em `@BeforeInsert`. Devolve `HealthConditionsMutationView` com `planAdjustment: null` nesta tarefa. |
| `PUT /health-conditions/:id` | Exige consentimento; `id` UUID malformado, inexistente ou de outro atleta responde `404 HEALTH_CONDITION_NOT_FOUND`; campos omitidos mantêm o valor atual e `detail: null`/vazio limpa o detalhe; atualiza só a condição do próprio atleta e devolve `HealthConditionsMutationView` com `planAdjustment: null` nesta tarefa. |
| `DELETE /health-conditions/:id` | Exige consentimento; apaga apenas a condição do próprio atleta ou responde `404 HEALTH_CONDITION_NOT_FOUND`; não reescreve nem restaura o Plano nem apaga outras condições; devolve `HealthConditionsMutationView` com `planAdjustment: null` nesta tarefa. |

Forma de `HealthConditionsView` (snake_case na API, camelCase no client):

```json
{
  "consent": true,
  "categories": [
    { "value": "musculoskeletal_injury", "label": "Lesão ou dor musculoesquelética em recuperação" },
    { "value": "cardiac", "label": "Condição cardíaca" },
    { "value": "respiratory", "label": "Condição respiratória" },
    { "value": "pregnancy_postpartum", "label": "Gestação ou pós-parto" },
    { "value": "metabolic", "label": "Condição metabólica" },
    { "value": "other", "label": "Outra" }
  ],
  "conditions": [
    {
      "id": "uuid",
      "category": "cardiac",
      "detail": "acompanhamento cardiológico",
      "restriction": { "volumeFactor": 0.6, "longRunFactor": 0.6, "maxQualitySessions": 0 },
      "createdAt": "2026-12-29T12:00:00.000Z",
      "updatedAt": "2026-12-29T12:00:00.000Z"
    }
  ],
  "restriction": {
    "volumeFactor": 0.6,
    "longRunFactor": 0.6,
    "maxQualitySessions": 0,
    "benchmarkDispensed": true,
    "automatic": true
  }
}
```

`categories` sempre traz a lista fechada na ordem do PRD §5; sem consentimento, `conditions` é
`[]` e `restriction` é a padrão. `conditions[i].restriction` é a restrição fixa da categoria
(`other`: `1, 1, null`) e `restriction` combina as condições ativas pelo mais conservador por
alavanca: menor `volumeFactor`, menor `longRunFactor` e menor `maxQualitySessions` não nulo; se
nenhuma condição tiver teto, `maxQualitySessions = null`. `automatic` é verdadeiro só quando ao
menos uma condição ativa tem categoria diferente de `other`; `benchmarkDispensed` é verdadeiro
quando `maxQualitySessions === 0`.

Mapeamento fixo (`health-condition-restriction.ts`):

| Categoria (`category`) | Rótulo pt-BR | Volume planejado | Longão | Qualidade |
| --- | --- | --- | --- | --- |
| `musculoskeletal_injury` | Lesão ou dor musculoesquelética em recuperação | −30% (`0.7`) | −30% (`0.7`) | `0` |
| `cardiac` | Condição cardíaca | −40% (`0.6`) | −40% (`0.6`) | `0` |
| `respiratory` | Condição respiratória | −25% (`0.75`) | −25% (`0.75`) | `0` |
| `pregnancy_postpartum` | Gestação ou pós-parto | −25% (`0.75`) | −25% (`0.75`) | `0` |
| `metabolic` | Condição metabólica | −20% (`0.8`) | −20% (`0.8`) | `1` |
| `other` | Outra | sem restrição (`1`) | sem restrição (`1`) | sem teto (`null`) |

`detail` e `other` não alteram a restrição; o mapeamento e os tetos são fixos no backend, sem grau
de severidade nem decisão de IA.

`HealthConditionsMutationView` é `HealthConditionsView` acrescido de:

```json
{
  "planAdjustment": null
}
```

Nesta tarefa `planAdjustment` é sempre `null`; o objeto preenchido (`immediate`,
`changedSessions`, `changedWeeks`, `benchmarkDispensed`, `planFailed`) e o ajuste imediato ficam na
F14-T03.

Validação e erros de regra (todos com `message` em pt-BR):

- `CreateHealthConditionDto`/`UpdateHealthConditionDto` usam `@Allow()` do `class-validator` para
  `category` e `detail`, mantendo `whitelist`/`forbidNonWhitelisted` (campo extra devolve `400`
  estrutural); a presença, o tipo, a lista fechada, o `trim`, o vazio→`null` e o limite de 500
  caracteres por `detail` são validados no serviço para devolver `400 INVALID_HEALTH_CONDITION`.
- Ordem no serviço: em `POST` de condição, consentimento (`CONDITION_CONSENT_REQUIRED`) antes da
  validação de categoria/detalhe; em `PUT`/`DELETE`, consentimento antes da validação do id/
  existência; em `PUT`, categoria/detalhe depois de resolver o id do próprio atleta. `id` fora do
  formato UUID, inexistente ou de outro atleta responde `404 HEALTH_CONDITION_NOT_FOUND`.

| Código | Status | Quando |
| --- | --- | --- |
| `CONDITION_CONSENT_REQUIRED` | 400 | `POST`/`PUT`/`DELETE` de condição sem `healthConditionConsentAt`. |
| `INVALID_HEALTH_CONDITION` | 400 | Categoria fora da lista fechada/ausente ou `detail` não textual/acima de 500 caracteres (além da validação estrutural do DTO). |
| `HEALTH_CONDITION_NOT_FOUND` | 404 | `PUT`/`DELETE` de id malformado, inexistente ou de outro atleta. |

Nenhum valor de categoria ou detalhe é logado; nenhuma rota altera os outros consentimentos, as
Medidas corporais ou o Plano nesta tarefa.

`health-conditions-context.ts` (puro) expõe os builders `buildHealthConditionsView(rows, consent)`
e `buildHealthConditionsSnapshot(rows, consent)` e os tipos da visão, mutação e snapshot. O serviço
expõe `getSnapshot(userId)` (não é rota pública), usado pelo coach e pelo Balanço nas tarefas
seguintes (`§11.3`, `§11.9`):

```json
{
  "conditions": [
    { "category": "cardiac", "label": "Condição cardíaca", "detail": "acompanhamento cardiológico" }
  ],
  "restriction": {
    "volumeFactor": 0.6,
    "longRunFactor": 0.6,
    "maxQualitySessions": 0,
    "benchmarkDispensed": true,
    "automatic": true
  }
}
```

`getSnapshot` devolve `null` sem consentimento ou sem condição declarada. A regra compartilhada
`HEALTH_CONDITIONS_RULES` de prompt fica na F14-T05. A cobertura é o spec unitário
`src/health-conditions/health-conditions.service.spec.ts` (consentimento, revogação transacional,
CRUD, validação, combinação, helper puro, snapshot, escopo, erros, ausência de log e ausência de
efeito em Plano); o controller fica fino, sem spec próprio.

---

## 6. Activities

### 6.1 Endpoints

| Rota | Serviço | Regras |
| --- | --- | --- |
| `POST /activities` | `create` | Usuário da sessão; erro se `activityStravaId` já existe. |
| `GET /activities` | `findAll` | `page` (padrão 1), `limit` (padrão 20), `period` (`week`, `month`, `year`, `all`), `year` (`YYYY`). |
| `GET /activities/years` | `findYears` | `EXTRACT(YEAR)` distinto, decrescente. |
| `GET /activities/:id` | `findOneForUser` | Aceita UUID ou ID Strava; sempre com `user.id`. |
| `GET /activities/:id/insight` | `InsightsService.getForActivity` | Exige dono da atividade. |
| `POST /activities/:id/insight` | `InsightsService.generateForActivity` | Gera/regenera. |

### 6.2 `ActivitiesService`

- `create`:
  - Verifica duplicidade por `activityStravaId` (sem escopo de usuário, porque a coluna é única) e falha se já existir.
  - Salva a atividade.
  - Em background (`.catch`), gera embedding do texto e chama `insights.generateIfMissing`.
- `findByStravaId(activityStravaId, userId)`:
  - Filtra `{ activityStravaId, user: { id: userId } }`; é a única forma de resolver uma atividade vinda do Strava.
- `upsert`:
  - Resolve a atividade pelo par `activityStravaId` + dono (`user.id`).
  - Se existir para o dono, atualiza campos básicos.
  - Campos que só vêm do detalhe (`laps`, `average_heartrate`, `max_heartrate`, `max_watts`, `suffer_score`) só são sobrescritos quando não são `null/undefined`; `suffer_score` entra na criação quando presente e o `CreateActivityDto` o aceita como número opcional.
  - Se não existir para o dono mas o `activityStravaId` pertencer a outro atleta (coluna única), não grava nada e devolve `null`; quem chama interrompe o fluxo daquela atividade.
  - Se não existir em lugar nenhum, cria sem gerar IA (`generateAI = false`).
- `findOneForUser`:
  - UUID → filtra `{ id, user: { id: userId } }`.
  - Caso contrário → `{ activityStravaId: Number(id), user: { id: userId } }`.
- `remove`: remove a atividade (cascade em insights; sessões ficam com `activityId = null`).

### 6.3 Embedding e insight

`generateInsightAndEmbedding`:

1. Monta prompt textual com nome, tipo, distância, tempos, velocidades, FC, cadência, elevação e watts.
2. `AiService.createEmbedding(prompt)` → porta `EmbeddingProvider` (OpenCode Go primeiro, OpenAI de fallback; ambos `text-embedding-3-small`).
3. Atualiza `embedding` como JSON.
4. Gera insight se ainda não houver um `completed`.

> Não há endpoint que consulte `embedding`; a busca semântica não está exposta.

---

## 7. Integração Strava

### 7.1 `StravaService`

| Método | Integração |
| --- | --- |
| `exchangeCodeForTokens(code)` | `POST https://www.strava.com/oauth/token` (`authorization_code`). |
| `refreshAccessToken(refreshToken)` | `POST /oauth/token` (`refresh_token`). |
| `fetchActivityById(id, token)` | `GET /api/v3/activities/:id`; retorna `null` em 404. |
| `fetchAthleteAvatar(token)` | `GET /api/v3/athlete`. |
| `subscribePush`, `listPushSubscriptions`, `deletePushSubscription` | Subscription de webhook. |
| `fetchAllActivities(token)` | Paginação de 200 em 200; mantém apenas `type === "Run"` ou `sport_type === "Run"`. |

### 7.2 `StravaTokenService`

- Cache: `strava:token:<userId>`.
- Considera o token do banco válido se `expiresAt > agora + 60 s`.
- Renovação com lock `strava:refresh:<userId>`:
  - `SET NX EX 30`.
  - Quem não obtém o lock aguarda até 10 tentativas de 500 ms pelo token em cache.
- Após refresh, atualiza usuário e cache.
- `invalidate(userId)` remove o cache.

### 7.3 Webhook

Arquivo: `src/strava-webhook/strava-webhook.service.ts`.

Constantes:

- `QUEUE_KEY = "strava:events"`
- `FAILED_KEY = "strava:events:failed"`
- `DEDUP_TTL_SECONDS = 3600`
- `MAX_ATTEMPTS = 3`
- `WORKER_INTERVAL_MS = 1500`
- `BATCH_SIZE = 10`

A lista de esportes de corrida não vive mais neste arquivo: `RUN_SPORTS = ["Run", "TrailRun", "VirtualRun"]` está em `src/activities/run-sports.ts` e é importada pelo webhook, pelo backfill da geração de plano (LLD §8.2) e pela análise semanal (`LLD §14`).

Fluxo:

1. `enqueue(event)` aceita apenas `object_type` `activity` ou `athlete`.
2. Deduplica por `strava:evt:<object_type>:<object_id>:<aspect_type>:<event_time>` usando `SET NX EX 3600`.
3. `LPUSH` na fila.
4. Worker `setInterval` chama `processQueue` a cada 1,5 s (não sobrepõe processamento).
5. Cada item é processado com até 3 tentativas e backoff linear (`1s × tentativa`).
6. Falha final vai para a lista de falhas.
7. `handleEvent`:
   - Resolve o atleta por `owner_id` (`users.stravaId`) e encerra se ele não existir.
   - `athlete` + `authorized=false` → limpa tokens.
   - `activity` + `delete` → resolve a atividade por `activityStravaId` + dono, desvincula apenas as sessões do plano daquele atleta, remove a atividade; evento de outro dono não desvincula nem apaga.
   - `activity` + create/update → busca detalhe, faz upsert com o dono (incluindo `laps`, FC e `suffer_score` quando vierem no detalhe; `toActivityDto` mapeia `suffer_score`), respeita vínculo manual, tenta parear e gera insight. Atividade que deixou de ser corrida só é desvinculada e removida se for do dono do evento; evento cujo dono diverge da atividade gravada não altera nada.

### 7.4 Resync e subscriptions

- `POST /strava/resync`:
  - `days` padrão 7.
  - Busca todas as atividades e filtra por `start_date >= cutoff`.
  - Para cada uma, tenta buscar detalhe somente se `has_heartrate`; caso contrário, usa o summary.
  - Faz upsert, tenta parear e gera insight se faltar; o `toActivityDto` carrega `suffer_score` quando o detalhe o trouxer.
  - Atividade cujo `upsert` devolve `null` (o `activityStravaId` pertence a outro atleta) é pulada sem parear nem gerar insight.
- O login (`UsersService.createOrUpdate`) continua usando os summaries de `fetchAllActivities`, sem chamada extra de detalhe, e o mapeamento carrega `suffer_score` quando o payload o trouxer.
- `GET/POST/DELETE /strava/subscription` exigem sessão, mas operam a subscription global da aplicação.

---

## 8. Training plans

Arquivo principal: `src/training-plans/training-plans.service.ts` (~2 mil linhas).

### 8.1 Endpoints

| Rota | Serviço |
| --- | --- |
| `GET /training-plans/current` | Plano da semana atual (segunda local) na meta `active` mais recente (plano vigente). |
| `GET /training-plans` | Planos do usuário na meta `active` mais recente (plano vigente). |
| `GET /training-plans/pattern` | Padrão de treino do atleta. |
| `GET /training-plans/by-week?weekStart=` | Plano de uma semana na meta `active` mais recente (plano vigente). |
| `POST /training-plans/regenerate` | Regenera a partir da meta ativa; na F08-T03 (entregue), recebe `{ benchmarkDate }` validado e inicia um plano novo em espera pela Sessão de benchmark (`§8.17`), marcando os planos `plan` da mesma Meta com `supersededAt` e devolvendo `{ regenerated: true }` (sem `weeks`); falha persiste `benchmark_failed` e trava ocupada devolve `{ regenerated: true }` sem marcar/criar. |
| `GET /training-plans/calibration` | F07-T05: visão da Calibração do plano da semana 1 do plano vigente; gera/atualiza/finaliza na leitura (`§8.16`). |
| `POST /training-plans/calibration/retry` | F07-T05: nova tentativa de geração quando a Calibração falhou (e recomputa em `partial`); respeita a trava de 60 s (`§8.16`). |
| `POST /training-plans/calibration/:calibrationId/decision` | F07-T05/T06: rejeita ou aplica a Calibração; `applied` roda em transação com trava plano → sessões e recalcula somente as sessões alvo (`§8.16`). |
| `PUT /training-plans/:planId/sessions/batch` | Atualização em lote (1–7 sessões). |
| `PUT /training-plans/:planId/sessions/:sessionId/activity` | Vínculo manual. |
| `PUT /training-plans/:planId/sessions/:sessionId` | Edição de uma sessão. |

Leitura: `findCurrent`, `findAll` e `findByWeek` normalizam sessão de descanso (nunca concluída,
distância/pace zero, realizados nulos) e devolvem `plannedWeeklyKm` como a soma das distâncias
planejadas das sessões não-descanso, em metros; a normalização não grava no banco.

`findAll`, `findCurrent` e `findByWeek` resolvem a meta `active` mais recente (`findActiveGoal`,
`active-plan.ts`) e devolvem só planos com aquele `goalId`: `findAll` devolve lista vazia sem meta
ativa, e `findCurrent`/`findByWeek` devolvem `null` quando não há meta ativa ou o plano da semana é
só de meta antiga/inativa ou com `goalId` nulo. Planos de outro atleta continuam fora pelo filtro de
`userId`; todos os órfãos ficam ocultos no banco, sem limpeza nem migration. A normalização e o
backfill rodam só sobre os planos filtrados.

Na F08-T01 (entregue, `§8.17`), `findCurrentGoal` resolve a Meta corrente como a mais recente não
`superseded`; se ela estiver em `pending_benchmark`, `benchmark_failed` ou `plan_failed`, as leituras
de planos filtram apenas o `goalId` da corrente, `kind = "benchmark"` e `supersededAt` nulo (o
pendente), e `findActiveGoal` devolve só a Meta `active` (ou `null` na espera) para que Calibração,
Balanço semanal, novidade do coach e leituras de Plano vigente não tratem a espera como Plano. Quando
a Meta corrente está `active`, as leituras mantêm o filtro pelo `goalId` dela e ocultam planos com
`supersededAt`; planos `superseded` não aparecem em nenhuma leitura de Plano vigente. O backfill de
anotação da IA não roda sobre o plano pendente.

Backfill da anotação: `findCurrent` e `findAll` disparam, sem `await`, a revisão da semana atual
(§8.2) quando o plano está sem `focus` e sem `coachNotes` e há fornecedor de IA configurado; a
resposta é a mesma e chega antes da revisão. `findAll` avalia só o plano cuja `weekStart` é a
segunda-feira da semana corrente, dentro da lista já carregada, e `findByWeek` não dispara. A chave
`ai:plan-review:attempt:<planId>` (§16) limita a uma tentativa por plano a cada 60 s.

`PUT /training-plans/:planId/sessions/:sessionId/activity` recusa vínculo de atividade com sessão de
descanso com `400` e `code: "REST_SESSION"`; desvincular continua permitido. Na sessão do plano
pendente (`kind = "benchmark"`, F08-T02, entregue), o vínculo manual aceita Atividade de corrida com
`start_date >= plan.createdAt` a qualquer dia/semana e recusa anterior com `400` e
`code: "ACTIVITY_BEFORE_BENCHMARK"` antes de desvincular ou alterar a sessão; no sucesso da extração
do trecho de 3 km dispara `generatePlanAfterBenchmark` (`§8.9`, `§8.15`, `§8.17`).

`PUT /training-plans/:planId/sessions/:sessionId` e `PUT /training-plans/:planId/sessions/batch`
são parciais: campo omitido do corpo mantém o valor atual. O `ValidationPipe` com `whitelist`
entrega os campos opcionais ausentes como `undefined`; o service ignora esses valores ao montar o
estado final, para não apagar dia, tipo ou distância nem corromper `plannedWeeklyKm`. Na F08-T03
(entregue), mudar o `day` da Sessão de benchmark de plano pendente (`kind = "benchmark"`) com Meta
`pending_benchmark` valida a data resultante (`weekStart` do plano + `dayOrder` do novo dia) com
`INVALID_BENCHMARK_DATE` (hoje/futuro, anterior à `targetDate`; abaixo de 12 anos não valida nesta
tarefa) e grava `goals.benchmarkDate` na mesma transação, preservando `planId`/`id`; alterar outros
campos (ou reenviar o mesmo dia) sem mudar `day` não revalida o dia já escolhido. Uma recusa não
altera Meta, plano nem sessão. Editar Meta `pending_benchmark` mantém o mesmo plano/sessão: mudar
`benchmarkDate` para data válida remarca `weekStart` do pendente e `day`/`dayOrder` da mesma sessão
sem duplicar; sem mudança (ou sem o campo) o dia já escolhido não é revalidado.

### 8.2 Geração do plano

`regenerateForUser`:

1. Busca a meta ativa mais recente (`status = "active"`, ordenada por `createdAt DESC`).
2. Sem meta → `{ regenerated: false, reason: "no_active_goal" }`.
3. Chama `regenerateFromGoal(goal)`.

`regenerateFromGoal(goal, { startDate })`:

1. `startWeek` = segunda-feira da data de início.
2. Remove planos futuros do usuário a partir de `startWeek`.
3. `AthleteProfileService.build(userId, goal, now, { recentOnly: true })` — expõe `recentForm`, `recentBestEfforts`, `verifiedBenchmark`, `recentLongest90dKm` e `referenceLongestKm`; Benchmark e maior corrida declarados não elevam nível, volume ou paces (`§8.11`).
4. Preferências de treino:
   - Tipos de qualidade ordenados por `pattern.typeMix`.
   - `primaryType`, `secondaryType`, repetições típicas e km principal típico (`max(1, typical.km - 3.5)`).
5. `totalWeeks = max(ceil((targetDate - startWeek) / 7 dias), 1)`.
6. `buildPaces` (detalhado em 8.3), delegando a `resolvePlanPaces` (`recent-evidence.ts`).
7. `buildVolumePlan` (detalhado em 8.4), delegando a `buildVolumePlanModel` (`plan-methodology.ts`).
8. Resolve `runDays`, `longRunDay`, `daysPerWeek` e quantidade de estímulos de qualidade.
9. Para cada semana:
   - `phase = resolvePhase(...)`.
   - `isDeload = isDeloadWeek(...)`.
   - Seleciona treinos de qualidade da biblioteca, ajustados ao histórico.
   - Monta layout da semana.
   - Cria as sessões.
   - Persiste plano e sessões.
10. Junta notas da primeira semana: calibração, padrão, meta e idade.
11. Dispara enriquecimento por IA em background, que grava apenas anotações (abaixo).
12. Faz backfill de atividades recentes (desde `startWeek - 1 dia`, até 50, só corrida, sem vínculo existente).

Metodologia baseada em evidência (F07-T01 — entregue): `regenerateFromGoal` usa somente os
Melhores tempos recentes dos últimos 90 dias (`recent-evidence.ts`) quando `recentForm.hasData` é
verdadeiro, ou o Benchmark de 3 km verificado quando não há forma recente; sem nenhuma das duas
evidências, cai no fallback conservador do nível. Benchmark declarado e maior corrida declarada não
alimentam nível, volume, longão nem paces. Planos existentes não são recalculados; a regeneração
explícita da Meta ou do plano aplica a metodologia atual.

A Sessão de benchmark (`type = benchmark`) na semana 1, no lugar da qualidade principal quando
`!recentForm.hasData` ou quando iniciante/novice mantém Benchmark declarado inconsistente, está em
`§8.15` (F07-T03). O resumo rico de corridas recentes (`activities/recent-activity-summary.ts`) e os
Melhores tempos recentes entram no contexto da revisão do plano pela geração e pelo backfill
(`§11.3`, F07-T04).

Geração após Benchmark verificado (F08-T02, entregue). `generatePlanAfterBenchmark(goalId, userId,
now?)` é o caminho próprio para o Plano posterior ao teste: exige a Meta em `pending_benchmark` ou
`plan_failed` (idempotente nos demais estados), roda sob a trava `plan-cycle:attempt:<goalId>` (com
a trava ocupada devolve o estado atual da Meta; Redis fora segue sem trava) e reaproveita o
construtor de semanas da geração F07 com `includeWeekOneBenchmark: false`, usando
`AthleteProfileService.build(userId, goal, now, { recentOnly: true })` (Benchmark verificado +
Melhores tempos/histórico quando existe forma recente; Benchmark verificado + base conservadora sem
forma recente). O início é `startDate` do ciclo quando cai na semana atual ou futura; senão a próxima
segunda quando há sessão concluída na semana atual (inclusive a Sessão de benchmark pendente
concluída); senão a semana atual. No sucesso, em transação, marca `supersededAt` nos planos `plan`
anteriores da mesma Meta, marca as Metas `active` anteriores do atleta como `superseded`, remove o
plano pendente e suas sessões e grava a Meta `active`; em qualquer falha, em transação, remove os
planos criados nesta tentativa e grava a Meta `plan_failed`, preservando Benchmark, pareamento e
plano pendente concluído. O enriquecimento de anotações por IA e o backfill continuam em background
como na geração legada; `regenerateFromGoal` mantém o comportamento anterior. Na F08-T04 (entregue),
abaixo de 12 anos `generatePlanAfterBenchmark` delega a `generateConservativePlanForMinor` (Plano
conservador direto sem Melhores tempos recentes/Benchmark verificado, sem pendente) e devolve a Meta
`active` ou `plan_failed`; o retry de `plan_failed` reusa esse caminho.

Enriquecimento por IA (passo 11). É anotação, não mudança de plano (ADR-0002, HLD §9.7): monta
o contexto do atleta pelo construtor puro `buildPlanReviewContext`
(`src/training-plans/plan-review-context.ts`), compartilhado com o backfill da leitura, chama
`AiService.generatePlanReview` e entrega a revisão ao construtor puro `buildPlanAnnotations`
(`src/training-plans/plan-annotations.ts`). O construtor puro também recebe `recentActivitySummary`
(`activities/recent-activity-summary.ts`), o mesmo bloco dos contextos de chat, Balanço e Insight
(`§11.3`, `§11.9`, F07-T04). O construtor devolve somente as atualizações de `focus`,
`coachNotes` (notas do plano) e `notes` (dicas do coach nas sessões), e o service apenas as aplica
pelo mesmo `applyPlanAnnotations`, sem tocar distância, pace, dia, tipo ou conclusão. Ele trunca
`focus` em 120 caracteres, `coachNotes` em 1.200 e `notes` em 500. A revisão de uma semana é casada
pelo `weekStart` do plano; dica sem texto e revisão de semana sem plano não geram atualização. Sem
nenhum fornecedor configurado, sem plano ou sem revisão, nada é gravado. Prompt, modelo e fluxo de
propostas não fazem parte deste caminho.

Backfill na leitura. Quando `findCurrent` ou `findAll` encontram o plano da semana atual sem `focus`
e sem `coachNotes`, o backfill roda em background, sem alterar a resposta: resolve a meta por
`plan.goalId` com escopo de usuário, refaz o perfil com `{ recentOnly: true }` e recalcula paces e
`assessment` para o horizonte que resta até a meta
(`max(ceil((targetDate − plan.weekStart) / 7 dias), 1)`). O contexto cobre só essa semana — o
`weekStart` do plano, volume e longão somados das sessões persistidas e as sessões com dia, tipo, km e
pace; `phase` sai nulo e `workouts` vazio porque a fase e os nomes de treino de qualidade não são
persistidos. Usa o mesmo `generatePlanReview` e o mesmo `buildPlanAnnotations`, com `weekOneNotes`
vazio, porque as notas de padrão e de meta só existem na geração. Aplica só `focus`, `coachNotes` e
`notes`, via `applyPlanAnnotations`. Sem meta encontrada, sem fornecedor ou sem revisão, nada é
gravado; falha de IA, banco ou Redis vai para o log e a leitura seguinte tenta de novo depois da
trava.

O `coachNotes` da primeira semana é montado com as notas de padrão e meta do passo anterior, o
`overview` e o `rationale` da revisão; quando a revisão chega, essa escrita sobrescreve o valor do
passo 10, e as notas de calibração e de idade permanecem apenas na geração.

### 8.3 Cálculo de paces

A metodologia é a da [ADR-0005](../adr/0005-evidence-based-plan-methodology.md). Constantes:

- `MIN_PACE = 150` s/km
- `MAX_PACE = 600` s/km
- `MIN_EASY_KM = 3`
- `MAX_QUALITY_MAIN_RATIO = 0.2`
- `EVIDENCE_WINDOW_DAYS = 90`
- `EVIDENCE_DISTANCES_KM = [3, 5, 10, 15, 21.0975, 42.195]`

**Evidência recente (Melhores tempos recentes) — F07-T01, entregue:**

1. Considera corridas dos últimos 90 dias com distância ≥ alvo e pace válido entre `MIN_PACE` e
   `MAX_PACE`.
2. Para cada distância de referência, o melhor esforço é o melhor trecho contíguo de voltas
   (`laps`) cuja soma de distância alcança o alvo; a última volta entra proporcionalmente ao que
   falta, ao pace médio da volta. Sem voltas válidas que alcancem o alvo, usa
   `pace médio da corrida inteira × distância`.
3. O Benchmark de 3 km verificado pela **Sessão de benchmark** (`goals.threeKmVerifiedAt` não nulo)
   entra como evidência; o Benchmark autodeclarado não acelera paces e não eleva nível, só sinaliza
   inconsistência na **Avaliação do coach** (`§9`).
4. O desempenho demonstrado prevalece sobre o Benchmark autodeclarado quando divergem. Sem forma
   recente (menos de 3 corridas nas 3 semanas anteriores à semana atual), os Melhores tempos
   recentes não alimentam a geração: usa-se o fallback conservador, salvo se houver Benchmark
   verificado; declarado continua sem entrar.
5. O tempo equivalente de 3 km é o tempo `t` que resolve `VO2(3000 / (t / 60)) / %VO2max(t) = VDOT`
   no desempenho de referência; Benchmark declarado mais de 5% mais rápido que esse equivalente
   (`declarado < 0,95 × equivalente`) é inconsistente.
6. Implementação (`src/training-plans/recent-evidence.ts`, puro): `buildRecentBestEfforts` e
   `buildRecentEvidence` montam a lista (uma por distância de referência nas corridas, mais o
   Benchmark verificado com origem `benchmark`), `extractBestEffortForRun` calcula o trecho de voltas
   (última volta proporcional) ou a corrida inteira, `calculateVdot` pontua cada esforço,
   `selectReferencePerformance` escolhe o maior VDOT, `derivePacesFromEvidence` deriva os paces,
   `fallbackPacesForLevel` aplica a base conservadora, `resolvePlanPaces` decide entre evidência e
   fallback e respeita `benchmarkInconsistentMaintained` (iniciante/novice com declarado
   inconsistente mantido). O `rep` do fallback é `clamp(interval - 15, 150, 400)`. Tempo e pace
   resultantes são arredondados (tempo em segundos, pace em duas casas); `assessBenchmarkConsistency`
   e `resolveThreeKmEquivalent` ficam disponíveis para a Avaliação e a Sessão de benchmark.

**Desempenho de referência (equivalente VDOT/Daniels):**

1. Para cada Melhor tempo recente `(d, t)` — distância em km e tempo em segundos —, calcula o VDOT:
   - `v = d × 1000 / (t / 60)` (m/min);
   - `VO2(v) = -4.60 + 0.182258 × v + 0.000104 × v²`;
   - `%VO2max(t) = 0.8 + 0.1894393 × e^(-0.012778 × t) + 0.2989558 × e^(-0.1932605 × t)`, com
     `t` em minutos;
   - `VDOT = VO2(v) / %VO2max(t)`.
2. O **desempenho de referência** é o maior VDOT entre os Melhores tempos recentes.
3. O pace de uma intensidade de fração `f` do VDOT é a velocidade `v` que resolve
   `VO2(v) = f × VDOT` (raiz positiva da quadrática), convertida em `60000 / v` s/km.

**Paces derivados:**

1. `easy` = pace em `65%` do VDOT; se `pattern.easyPace` demonstrado for mais lento, usa o
   demonstrado; clamp `300..520`.
2. `recovery = clamp(easy + 20, 320, 540)`.
3. `threshold` = pace em `88%` do VDOT; clamp `160..470`.
4. `interval` = pace em `98%` do VDOT; clamp `150..430`.
5. `rep` = pace em `108%` do VDOT; clamp `150..400` (usado nos tiros/retas quando a biblioteca
   distinguir R de I).
6. `goal`:
   - Sem `targetTime`: pace equivalente do VDOT para a distância da Meta, resolvendo o tempo `t` em
     que `VO2(raceKm × 1000 / (t / 60)) / %VO2max(t) = VDOT`; piso por distância (`≤ 11 km:
     threshold - 10`; `≤ 22 km: threshold + 5`; `> 22 km: threshold + 25`); clamp entre
     `interval + 5` e `threshold + 120`.
   - Com `targetTime`: `assessRaceTarget` calcula tempo previsto, melhora necessária e veredito
     (`conservadora`, `realista`, `agressiva`, `improvavel`), com ganho máximo por nível
     (beginner 8%, novice 6%, intermediate 4%, advanced 3%, escalado por `min(1, semanas/12)`);
     `goalPace = clamp(realisticPace, interval + 5, min(threshold + 120, 600))`.

**Fallback sem evidência recente (ou com Benchmark inconsistente mantido):**

- Usa a base conservadora do nível: `interval` default por nível (beginner 340, novice 320,
  intermediate 295, advanced 275), `threshold = clamp(interval × 1.06, 160, 470)`,
  `easy = clamp(max(threshold + 65, threshold + 35), 300, 520)`, `recovery = clamp(easy + 20, 320, 540)`.
- `goal` usa `clamp(max(interval × 1.08, paceFloor), MIN_PACE, MAX_PACE)`; sem tempo de prova, o pace
  de meta é conservador até a Sessão de benchmark e a Calibração do plano.
- A Sessão de benchmark e a Calibração do plano recalculam a evidência e os paces; os planos já
  existentes não são recalculados retroativamente.

### 8.4 Volume e longão

Tabelas de pico semanal (`peakWeeklyVolume`) — teto de segurança:

| Nível | 5 km | 10 km | 21,1 km | 42,2 km |
| --- | --- | --- | --- | --- |
| beginner | 18 | 25 | 35 | 45 |
| novice | 22 | 30 | 40 | 55 |
| intermediate | 25 | 35 | 50 | 65 |
| advanced | 28 | 40 | 60 | 80 |

Tetos de longão (`longRunCap`) — teto de segurança:

| Nível | 5 km | 10 km | 21,1 km | 42,2 km |
| --- | --- | --- | --- | --- |
| beginner | 8 | 12 | 15 | 25 |
| novice | 10 | 14 | 18 | 28 |
| intermediate | 12 | 16 | 21 | 32 |
| advanced | 14 | 18 | 24 | 35 |

Cálculo:

1. `longStart`:
   - Longão típico do padrão, se ≤ `longCap`.
   - Senão, maior corrida registrada recente (90 dias), limitada ao `longCap`.
   - Senão, `tablePeak × 0.2`.
   - Clamp mínimo 4 km e máximo `longCap`.
2. `weeklyForLong(long) = long / 0.62`.
3. `recentWeekly` = mediana das 3 semanas recentes quando há forma recente; senão,
   `fallbackWeekly = max(10, tablePeak × 0.5)`.
4. `demonstratedPeak` = pico semanal das 3 semanas recentes, quando há forma recente; senão 0.
5. **Teto efetivo**: `weeklyCeiling = min(tablePeak ajustado por idade, max(recentWeekly, demonstratedPeak × 1.10))`
   quando há `demonstratedPeak > 0`; senão, `weeklyCeiling = tablePeak ajustado por idade`. A tabela
   vira teto de segurança e o histórico demonstrado com margem de 10% é o teto efetivo.
6. Com ajuste de idade, o teto semanal nunca ultrapassa `tablePeak` nem o limite da política.
7. `startWeekly = min(max(recentWeekly ou fallbackWeekly × 0.7, fallbackWeekly × 0.7, weeklyForLong(longStart)), weeklyCeiling)`.
8. Semana a semana:
   - Taper nas 2 últimas semanas (penúltima 0,75; última 0,55), cortando 41–60% do volume em
     relação ao pico e mantendo a intensidade e a frequência (qualidade e dias de treino).
   - Deload quando `weekIndex % 4 === 3`, depois da primeira e antes do taper (72%).
   - Crescimento normal de no máximo 10%; 5% na reentrada após deload; 0% na primeira semana.
     A reentrada de 5% é sobre o volume anterior ao deload (o pico antes da semana reduzida), não
     sobre a semana de deload, para o volume não regredir entre ciclos.
   - Longão sempre limitado ao `longCap`.
9. **Guarda de salto de sessão única** (`singleSessionGuard`): toda sessão de treino — exceto
   `race` e a Sessão de benchmark — tem `plannedDistance ≤ 1.10 × referenceLongest`, onde
   `referenceLongest` é a maior corrida dos últimos 30 dias; se não houver corrida em 30 dias, usa a
   maior dos últimos 90 dias; se não houver nenhuma, usa o `longStart` conservador. A guarda vale na
   geração e na **Calibração do plano**; a política de idade e o limite de distância continuam
   prevalecendo quando mais restritivos.

Implementação (F07-T01 — entregue): `src/training-plans/plan-methodology.ts` concentra as tabelas
`PEAK_WEEKLY_KM_TABLE`/`LONG_RUN_CAP_KM_TABLE`, as constantes `WEEKLY_GROWTH_MAX = 1.1`,
`DELOAD_FACTOR = 0.72`, `DELOAD_REENTRY_GROWTH = 1.05`, `TAPER_*` (0,75/0,55 e 0,7/0,5) e
`SINGLE_SESSION_GUARD_RATIO = 1.1`, e as funções puras `peakWeeklyVolumeFor`, `longRunCapFor`,
`buildVolumePlanModel`, `singleSessionReferenceLongestKm`, `singleSessionGuardCapKm`,
`capSessionDistanceMeters` e `fitSessionsToWeeklyCap`. A geração usa
`profile.recentLongest90dKm` (não a maior corrida declarada) no `longStart`, arredonda as sessões em
100 m e, quando a política de idade define `maxWeeklyKm`, ajusta o encaixe final para não passar o
teto semanal; `capSessionDistanceMeters` também usa o `maxLongRunKm` da idade como teto de sessão.

### 8.5 Fases

`resolvePhase(weekIndex, totalWeeks, fastStart)`:

- Últimas 2 semanas → `taper`.
- `baseWeeks = max(1, round(totalWeeks × (fastStart ? 0.1 : 0.25)))`.
- `peakWeeks = max(2, round(totalWeeks × 0.15))`.
- Se `weekIndex >= totalWeeks - 2 - peakWeeks` → `peak`.
- Caso contrário → `build`.

`fastStart` = perfil tem dados e nível `intermediate` ou `advanced`. O taper de 2 semanas corta
41–60% do volume sem retirar intensidade nem frequência (ADR-0005).

Implementação (F07-T01 — entregue): `resolvePhase` vem de `workout-library.ts` e é reexportado por
`plan-methodology.ts`, que concentra `isDeloadWeek` (`weekIndex % 4 === 3`, fora da primeira semana e
do taper) e as constantes de progressão (`WEEKLY_GROWTH_MAX = 1.1`, `DELOAD_REENTRY_GROWTH = 1.05`,
`DELOAD_FACTOR = 0.72`, `TAPER_PENULTIMATE_FACTOR = 0.75`, `TAPER_LAST_FACTOR = 0.55` e fatores de
longão 0,7/0,5). Taper tem precedência sobre deload.

### 8.6 Quantidade de qualidade e layout

`qualitySessionsPerWeek`:

- Máximo 1 se `runDays.length <= 3`; senão 2.
- Beginner: 1.
- Outros: usa `round(pattern.qualityPerWeek)` se > 0; fallback novice 1, demais 2.
- Sempre entre 1 e o máximo; limitado por `maxQualitySessions` do ajuste por idade.

`buildWeekLayout`:

1. `trainingDays` = união de `runDays` + `longRunDay`, ordenada por `DAY_ORDER`.
2. Se exceder `daysPerWeek`, remove dias de forma determinística (seed `weekIndex × 7`), preservando o longão.
3. Escolhe o dia de qualidade preferindo maior `qualityDayRate` e espaçamento ≥ 2 dias do longão.
4. Se houver 2 qualidades, a segunda evita o dia da primeira e busca espaçamento.
5. Escolhe recuperação adjacente ao longão ou à última qualidade, com preferência histórica.
6. Demais dias de treino → `easy`; demais dias da semana → `rest`.

Implementação (F07-T01 — entregue): `qualitySessionsPerWeek` e `buildWeekLayout` continuam em
`training-plans.service.ts` e aplicam o teto de `maxQualitySessions` da política de idade;
`qualityMainScale` (`workout-library.ts`) calcula a escala que mantém o volume principal da
qualidade em até `MAX_QUALITY_MAIN_RATIO = 0.2` (`training-plans.service.ts`) do volume semanal.

### 8.7 Construção das sessões

- Dia da prova (`findRaceDay`) → `race` com distância da meta.
- Véspera da prova → `easy` de 4 km.
- Dias após a prova → `rest`.
- `rest` → distância/pace zero.
- Longão → `long_run` com notas progressivas e blocos no pace da prova conforme distância.
- Qualidade → treino selecionado com aquecimento (2 km), desaquecimento (1,5 km) e volume principal; fartlek/strides usam 1,5 km/1 km.
- Easy/recovery → distribui o volume restante; mínimo 2 km por sessão arredondado a 100 m.
- Qualidade principal limitada a 20% do volume semanal (`qualityMainScale`).
- Deload reduz qualidade para 60% quando o treino não vem do histórico.
- Toda sessão de treino (exceto `race` e a Sessão de benchmark) respeita a guarda de salto de sessão
  única de §8.4; a Sessão de benchmark (F07-T03, entregue) substitui a qualidade principal da
  semana 1, não cria sessão extra e seu volume total entra em `plannedWeeklyKm`; composição e
  política de idade em §8.15. O ajuste de volume (§8.10) não corta a Sessão de benchmark.
  `zoneForSessionType('benchmark')` devolve `Z4`; as notas recebem os três blocos, pace e zona/FC
  quando há FC máxima. `QUALITY_SESSION_TYPES` inclui `benchmark`.
- Notas recebem zona de FC (`easy/recovery/long_run` → Z2; `tempo/fartlek` → Z3; `interval/race` → Z4) e faixa de bpm quando há FC máxima.
- Notas finais são truncadas em 500 caracteres ao receber dicas da IA.

Implementação (F07-T01 — entregue): `singleSessionReferenceLongestKm` escolhe a maior corrida dos
últimos 30 dias, ou a maior dos 90 dias, ou o `longStart`; `singleSessionGuardCapKm` aplica 110% e o
`ageMaxLongRunKm`; `capSessionDistanceMeters` corta sessões acima do teto em múltiplos de 100 m,
exceto `race` e a Sessão de benchmark. `fitSessionsToWeeklyCap` faz o encaixe final no
`maxWeeklyKm` da idade, cortando `easy`/`recovery` só até 2 km, longão até `max(3 km, 60%)`,
qualidade até 10% de corte e sem cortar `race`, `rest` nem a Sessão de benchmark.

### 8.8 Edição de sessão

As duas rotas de edição rodam em uma transação que trava a linha de `training_plans`
(`pessimistic_write`) antes de ler as sessões; a ordem de aquisição é sempre plano → sessões, para
não criar deadlock. Duas edições concorrentes no mesmo plano são serializadas: a segunda enxerga o
estado da primeira. A trava é carregada sem `relations`, porque o Postgres não aplica `FOR UPDATE`
ao lado anulável de um `LEFT JOIN`; as sessões são lidas em seguida, dentro da mesma transação.

`updateSession`:

1. Trava o plano por `{ id: planId, userId }`; plano inexistente devolve `null`.
2. Lê as sessões do plano e busca a sessão por `{ id: sessionId, planId }`; sessão inexistente
   devolve `null`.
3. Simula o estado final do plano com as mudanças do corpo.
4. Valida, nesta ordem:
   - na edição de dia da Sessão de benchmark de plano pendente (`kind = "benchmark"`, Meta
     `pending_benchmark`), a data resultante daquela semana do plano contra hoje/futuro e
     `targetDate` (`INVALID_BENCHMARK_DATE`), antes de qualquer gravação; alterar outros campos sem
     mudar `day` não revalida o dia já escolhido;
   - distância por idade, quando o corpo da edição traz `plannedDistance > 0`
     (comportamento atual): `assessDistanceForAge` e `planAgeAdjustment` (teto de longão) bloqueiam com
     `{ code: "AGE_POLICY", ... }` se excederem e `acknowledgeAgePolicy` não vier;
   - dia único, quando o corpo traz `day` e o dia já tem outra sessão no estado final
     (`DAY_COLLISION`);
   - volume semanal e qualidade, sobre o estado final, por `assessWeekForAge` (§13.2): bloqueiam com
     `{ code: "AGE_POLICY", message }` mesmo com `acknowledgeAgePolicy`.
5. Aplica mudanças; se `type === "rest"`, zera distância/pace e limpa `completed`, `activityId`,
   `actualDistance`, `actualPace`, `actualMovingTime`, `matchScore`, `matchMethod` e `matchedAt`.
   Converter descanso em treino apenas repõe os campos enviados: o descanso não carrega conclusão
   nem realizados.
6. Salva as sessões, grava `goals.benchmarkDate` quando o dia da Sessão de benchmark pendente mudou
   (§8.1) e grava `plannedWeeklyKm` com a soma das distâncias planejadas das sessões não-descanso do
   estado final, em metros.

`updateSessionsBatch`:

1. Mesma transação e mesma trava do individual; plano escopado por usuário.
2. Aceita de 1 a 7 itens; valida que todas as sessões pertencem ao plano.
3. Simula o estado final com os itens.
4. Valida a distância por idade de cada item com distância, o dia único sobre o estado final inteiro
   (incluindo sessões fora do lote) e, por fim, volume e qualidade do estado final, na mesma ordem e
   com as mesmas recusas do individual.
5. Aplica tudo; se qualquer item falhar, nada é salvo. Item convertido em `rest` recebe a mesma
   limpeza do individual.
6. Grava `plannedWeeklyKm` do estado final.

A aplicação da Calibração do plano (`§8.16`, F07-T06) reusa a mesma ordem de trava plano → sessões
para cada plano alvo, depois de travar a linha da Calibração.

### 8.9 Pareamento de atividades

`ActivityMatcherService`:

Vínculo manual (`linkActivityToSession`): sessão `rest` com `activityId` não nulo é recusada com
`REST_SESSION` e nada é alterado; `activityId: null` continua permitido. `linkSession` — o ponto que
grava o vínculo — repete a guarda antes de qualquer escrita.

1. Ignora se houver vínculo manual.
2. Remove vínculos automáticos anteriores da atividade.
3. Extrai features (laps ≥ 200 m, variabilidade de pace, voltas rápidas, formato, reps no nome).
4. Carrega planos de `-7`, `0` e `+7` dias.
5. Ignora `rest`, sessões já vinculadas e dias com diferença > 2.
6. Score:
   - dia 25%, distância 20%, pace 10%, formato 30%, nome 15%.
   - Penaliza formato incompatível, distância incompatível e dia distante.
7. Auto-match se `score >= 0.6` (ou `0.55` quando formato é fortemente compatível) e margem ≥ 0,08 sobre o segundo.
8. Se `score >= 0.4`, tenta desempate por IA entre os 3 melhores.
9. Ao vincular:
   - `completed = true`
   - `actualDistance`, `actualPace`, `actualMovingTime`
   - `matchMethod` (`auto`/`ai`/`manual`)
   - `matchedAt`
   - dispara `VolumeAdjustmentService.adjustForOvershoot`.
   - se a sessão é `benchmark`, aplica a extração do trecho de 3 km e atualiza o `Goal` (§8.15).

**F08-T02 (entregue):** no vínculo manual da Sessão de benchmark pendente (`plan.kind ===
"benchmark"`), `ActivityMatcherService.linkActivityToSession` aceita qualquer Atividade de corrida
do atleta com `start_date >= plan.createdAt` a qualquer dia/semana e recusa anteriores com `400
ACTIVITY_BEFORE_BENCHMARK` antes de `unlinkSessionsForActivity` e de qualquer gravação, sem
desvincular vínculos existentes nem alterar a sessão. No `matchActivity` (automático/IA/backfill),
candidatos de plano pendente com Atividade anterior a `plan.createdAt` são ignorados; as demais
regras de pontuação, janela e vínculo continuam as atuais. No sucesso da extração em plano pendente,
`applyBenchmarkResult` chama `TrainingPlansService.generatePlanAfterBenchmark(goal.id, userId)` no
fluxo do vínculo, sem propagar erro ao pareamento; no plano legado (`kind = "plan"`), a sessão
`benchmark` não dispara geração. `ActivityMatcherService` recebe `TrainingPlansService` via
`forwardRef` e `TrainingPlansService` anota `ActivityMatcherService` também com `forwardRef`. O
plano pendente não passa pelo ajuste de volume (`§8.10`).

### 8.10 Ajuste de volume por excesso

`VolumeAdjustmentService.adjustForOvershoot`:

- Só atua no plano da semana atual.
- **F08-T02 (entregue):** ignora plano pendente (`kind = "benchmark"`) antes de qualquer checagem de semana ou excesso.
- Dispara se `actual - planned >= 1 km` e o excesso for > 15%.
- Calcula:
  - `baseline` = `plannedWeeklyKm` ou soma das sessões não-descanso.
  - `projected` = km já realizados + km restantes.
  - `ceiling = baseline × 1.05`.
- Corta o excesso nas sessões restantes, nesta prioridade:
  - `recovery` / `easy` (prioridade 0)
  - `long_run` (1)
  - `interval` / `tempo` / `fartlek` (2)
- `race` e `benchmark` ficam fora do corte e continuam no volume projetado (`§8.15`).
- Pisos:
  - longão: 60% do planejado, mínimo 3 km;
  - qualidade: até 10% de corte;
  - demais: mínimo 3 km.
- Marca sessões com `adjusted` e `adjustmentNote`; marca o plano com `volumeAdjusted`, motivo e data.
- Depois do corte, grava `plannedWeeklyKm` com a soma das distâncias planejadas das sessões
  não-descanso do plano ajustado, em metros.

### 8.11 Perfil do atleta

`AthleteProfileService.build`:

- Janela de esforço: 180 dias.
- Considera apenas `Run`/`sport_type Run`, distância ≥ 1 km e `moving_time > 0`.
- **Forma recente**: 3 semanas anteriores à semana atual.
  - `hasData` se ≥ 3 corridas.
  - `weeklyKm` = mediana dos totais semanais.
- **Base de análise**:
  - Se forma recente tem dados → usa as 3 semanas.
  - Senão → usa todo o histórico.
  - Com `recentOnly` e sem forma recente → ignora histórico não recente; o plano usa fallback
    conservador e Sessão de benchmark (`§8.3`, `§8.15`), salvo Benchmark verificado. O Benchmark
    declarado nunca entra.
- **Melhores tempos recentes (F07-T01 — entregue)**: seis distâncias de referência dos últimos 90
  dias, extraídos das voltas (`laps`) com fallback da corrida inteira (`§8.3`), com origem e data,
  expostos em `profile.recentBestEfforts`; o Benchmark verificado aparece com origem `benchmark` e
  em `profile.verifiedBenchmark`. Entram no cálculo de VDOT e paces quando há forma recente (ou o
  Benchmark verificado, sem forma recente); `profile.recentLongest90dKm` e
  `profile.referenceLongestKm` alimentam volume/longão e a guarda de salto. `suffer_score` e os
  demais campos de detalhe (`laps`, FC, elevação, cadência) alimentam o resumo rico em `§10`,
  `§11.3` e `§11.9` (`activities/recent-activity-summary.ts`, F07-T04); ausência é falta de
  evidência.
- **Nível** por volume/maior corrida:
  - advanced: ≥ 25 km de longão ou ≥ 60 km/semana
  - intermediate: ≥ 15 km ou ≥ 35 km/semana
  - novice: ≥ 8 km ou ≥ 18 km/semana
  - beginner: caso contrário
- **Nível pelo desempenho demonstrado (Benchmark de 3 km verificado pela Sessão de benchmark)**:
  - pace ≥ 420 → beginner
  - ≥ 350 → novice
  - ≥ 290 → intermediate
  - < 290 → advanced
- Benchmark autodeclarado não eleva o nível nem acelera paces; ele só sinaliza inconsistência na
  Avaliação do coach (F07, LLD §8.3). Se o Benchmark for verificado, usa o **pior** entre nível de
  volume e nível do teste (inclusive no caminho `recentOnly` sem forma recente). A maior corrida
  declarada também não entra no nível/volume; a base de volume é o histórico demonstrado recente.
  Implementação (`athlete-profile.service.ts`, F07-T01): `threeKm`/`verifiedBenchmark` só são
  preenchidos com `goal.threeKmVerifiedAt` não nulo; o declarado fica de fora de `level`,
  `longestRunKm`, `recentWeeklyKm` e `pattern`.
- Paces: desempenho de referência por VDOT/Daniels (`§8.3`), com o fallback conservador do nível
  sem evidência; os campos legados de melhor pace curto/médio/longo continuam disponíveis para
  contexto.
- FC máxima: maior valor observado; FC prevista por Tanaka.

### 8.12 Padrão de treino

`buildTrainingPattern`:

- Janela padrão de 12 semanas.
- Filtra corridas ≥ 1 km e pace entre 150 e 600 s/km.
- Longão de referência: `max(6, percentil 80 das distâncias)`.
- Classifica cada corrida por nome/formato.
- Calcula:
  - corridas/semana (mediana)
  - qualidade/semana (mediana)
  - taxa por dia da semana
  - dias preferidos de corrida (taxa ≥ 50%)
  - dia preferido de longão (≥ 2 ocorrências)
  - dias preferidos de qualidade
  - mix de tipos
  - qualidade típica (contagem, km, pace, pace de tiro, reps)
  - pace leve típico
  - longão típico
- Confiança:
  - high: ≥ 24 corridas, ≥ 8 semanas, lap coverage ≥ 50%
  - medium: ≥ 10 corridas e ≥ 4 semanas
  - low: caso contrário

### 8.13 Congelamento da progressão (F06, entregue na T06)

`TrainingPlansService.freezeProgression(userId, baselineWeeklyKm, weeks = 2, reason?)` (a janela é
limitada a 1–2 semanas; `reason` vazio usa um texto de fallback em pt-BR):

1. Resolve as **duas semanas seguintes** à semana atual (`weekStart > semana atual`), escopadas por
   usuário, cobrindo as semanas existentes na janela, de 1 a 2. A base vem da semana do relato
   (`plannedWeeklyKm` ou soma das sessões não-descanso) e é recalculada no apply; sem plano na semana
   do relato, base não positiva ou nenhuma semana na janela, devolve `NO_FUTURE_WEEK` sem alterar nada.
2. Em cada plano da janela, soma o volume das sessões não-descanso e, se passar da base, reduz as
   distâncias proporcionalmente, mantendo `day`, `type`, `plannedPace` e `completed`. A sessão `race`
   fica fora do corte proporcional, mas continua no volume da semana e na base.
3. Respeita os pisos do ajuste de volume (§8.10): `long_run` ≥ 60% do planejado e ≥ 3 km; qualidade
   com até 10% de corte; demais ≥ 3 km. Se os pisos impedirem chegar à base, o volume final fica o
   mais próximo possível.
4. Trava os planos na ordem plano → sessões, grava `plannedWeeklyKm` do estado final e marca todos os
   planos da janela com `frozenAt`/`frozenReason`, mesmo os que já estão no/abaixo da base.
5. É idempotente: aplicar de novo não reduz abaixo da base; quando os pisos impedem chegar à base, uma
   nova aplicação só pode reduzir o excedente restante, nunca abaixo dele. Sem semanas seguintes,
   devolve `NO_FUTURE_WEEK` e não altera nada.

A semana atual e as passadas não entram. O congelamento não apaga sessão, não muda data, não corta
`race` e não tem endpoint de descongelar; a progressão original volta depois da janela de 2 semanas.
O cálculo puro por semana vive em `training-plans/progression-freeze.ts`
(`computeProgressionFreezeWeek`), reutiliza `sessionDistanceFloorMeters` de
`volume-adjustment.service.ts` e é compartilhado por `previewProgressionFreeze` e `freezeProgression`.
A prévia e a aplicação devolvem `before`/`changes` com `{ weeks: [{ weekStart, plannedKm }] }` em
metros; `plannedWeeklyKm` e `changes.weeks` são a soma do estado final após arredondar as distâncias
para metros inteiros.

### 8.14 Sessão de retorno (F06)

Na validação de uma proposta `return_session`, resolvida por
`HealthGuidanceService.buildReturnSessionProposal(userId, reason)` e delegada por
`ProposalValidationService`:

1. Escolhe o próximo dia de descanso estritamente depois de hoje no plano da semana atual ou da
   semana seguinte (segunda a domingo, horário local do servidor), pelo menor dia e, no empate, pelo
   menor `dayOrder`; a consulta é escopada por `userId`.
2. Monta `before` do descanso e `changes` com `type: "recovery"`, `plannedDistance` fixo de 3 km
   (clamp de 2 a 5 km) e `plannedPace` de recuperação: pace positivo da primeira sessão `recovery`
   do mesmo plano (por `dayOrder`); senão `easy + 20 s/km` limitado a `320..540`; senão `420`. A nota
   curta é `Sessão de retorno: corra leve para sentir como o corpo responde antes de retomar o plano.`
3. Valida a distância por idade (§13.2); se não permitir, recusa com `AGE_CAP`; sem descanso futuro,
   recusa com `NO_REST_DAY`, sem editar o plano nem gravar decisão.
4. Aplica pela edição de sessão (§8.8), no mesmo dia do descanso e sem tocar nas outras sessões.
5. Grava `returnSessionId` no relato, o coloca em `awaiting_return` e anexa a decisão `applied` de
   `kind = return_session`; recusa da edição mantém plano, status, vínculo e decisões. Se a sessão
   for removida ou convertida em `rest`, a leitura fecha o relato em `closed`.

### 8.15 Sessão de benchmark (F07-T03, entregue)

- **Quando nasce:** na semana 1, no lugar da qualidade principal, quando `!profile.recentForm.hasData`
  ou quando o nível é `beginner`/`novice`, o Benchmark declarado está inconsistente com os Melhores
  tempos recentes (`declarado < 0,95 × equivalente de 3 km`, `§8.3`) e foi mantido (não verificado).
- **Composição:** `type = benchmark`, 2 km de aquecimento leve + 3 km fortes no pace de `interval` +
  1,5 km de desaquecimento leve = 6,5 km; `plannedPace` é o pace de `interval`; notas descrevem os
  três blocos, zona e FC quando há. A distância total entra em `plannedWeeklyKm` (substitui a
  qualidade, não soma uma sessão extra).
- **Idade:** quando 6,5 km não é permitido pela política (`§13.2`), encolhe aquecimento/desaquecimento
  para 1 km e 0,5 km (4,5 km, mantendo 3 km fortes); abaixo de 12 anos a sessão não é criada e o
  plano fica conservador. Conta como qualidade para limites de idade e para as métricas do Balanço
  (`§11.9`); não é cortada pelo ajuste de volume (`§8.10`).
- **Edição e pareamento:** editável como qualquer sessão (`§8.8`), pareável como qualquer treino
  (`§8.9`), nunca `rest`.
- **Resultado:** ao vincular atividade à sessão (qualquer método/webhook/resync/backfill), extrai o
  melhor trecho contíguo de voltas com soma entre 2,85 e 3,15 km (última volta proporcional ao que
  falta); se a atividade inteira tem 2,85–3,15 km e não há voltas, usa a atividade inteira; descarta
  pace fora de 150–600 s/km, escolhe o menor tempo e normaliza para 3.000 m. Sucesso grava
  `goals.threeKmTime` e `threeKmVerifiedAt = agora`, limpa `benchmarkRetryAt` e remove a nota fixa
  das sessões `benchmark` do mesmo plano; falha mantém o Benchmark, grava `benchmarkRetryAt = agora`
  e anexa a nota fixa de repetir registrando a volta de 3 km (`BENCHMARK_RETRY_NOTE`; F16-T02,
  entregue: "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o
  teste de 3 km para eu gerar seu Plano."). O vínculo em si não muda.
- **Efeito nos próximos cálculos:** Benchmark verificado entra como evidência de VDOT (`§8.3`) e a
  Calibração (`§8.16`) recalcula com ele; Benchmark declarado nunca acelera paces.
- **F08-T01/T02 (entregue) — antes do Plano:** para planos novos, a Sessão de benchmark deixa de
  nascer na semana 1 e passa a ser a sessão única do plano pendente `kind = "benchmark"`, criada na
  Meta em `pending_benchmark` com o dia escolhido, composição adulta de 6,5 km (F08-T01), `plannedPace
  = 0`, sem pace prescrito e com a orientação por esforço em pt-BR. A extração do trecho de 3 km e os
  campos do Goal são os mesmos, e a verificação bem-sucedida em plano pendente dispara a geração
  automática do Plano completo (`§8.17`, F08-T02); sem trecho, o pareamento e o Benchmark anterior
  ficam preservados, `benchmarkRetryAt` e a nota fixa são gravados, nenhum Plano é gerado e uma nova
  Atividade corrigida pode parear a mesma sessão sem criar outra Meta. A Sessão de benchmark da semana
  1 da F07 fica restrita a planos legados.
- **F08-T04 (entregue) — idade no ciclo do plano pendente:** `createPendingBenchmarkPlan` resolve a
  idade com `AthleteProfileService.getAge(goal.userId)` e usa `benchmarkCompositionForAge`: 4,5 km
  (1 km de aquecimento leve + 3 km fortes + 0,5 km de desaquecimento leve) entre 12 e 13 anos,
  6,5 km adulto e `null` abaixo de 12 anos (recusa com `400 AGE_POLICY`, sem criar sessão nem plano).
  Em ambos os casos o plano pendente mantém `plannedPace = 0`, notas por esforço em pt-BR, sem pace
  numérico nem bpm, `plannedWeeklyKm`/`plannedDistance` iguais à composição e a política de idade no
  restante do ciclo. Abaixo de 12 anos não nasce sessão nem plano pendente: a Meta recebe o Plano
  conservador direto (`§8.17`).
- **Implementação (F07-T03):** `plan-methodology.ts` expõe `benchmarkCompositionForAge` (6,5 km
  padrão; 4,5 km para 12–13 anos; `null` abaixo de 12 anos) e a geração substitui o papel
  `quality1` da semana 1 mantendo a qualidade secundária. `recent-evidence.ts` expõe
  `extractBenchmarkThreeKm` (voltas contíguas de 2,85–3,15 km com última volta proporcional ou
  atividade inteira sem voltas, descarte de pace fora de 150–600 s/km, menor tempo normalizado para
  3.000 m) e `BENCHMARK_RETRY_NOTE`. `ActivityMatcherService` resolve a Meta por `planId` + `userId`
  no vínculo (auto, IA, manual, webhook, resync ou backfill) e grava o resultado no `Goal`;
  `VolumeAdjustmentService` trata `benchmark` como `race` (fora do corte automático); no sucesso,
  a nota fixa de repetição é removida das sessões `benchmark` do mesmo plano.

### 8.16 Calibração do plano (F07-T05 e F07-T06)

Artefato: `plan_calibrations` (`§4.1`), uma linha por plano da semana 1 (`planId` único). O plano
não muda antes de decisão do atleta (ADR-0002; HLD §9, item 7).

Implementação da T05: entidade `plan-calibration.entity.ts`; helper puro
`training-plans/plan-calibration.ts` (alvo das sessões futuras, evidência, hash canônico, diff
antes/depois e preservação de idade/guarda); métodos `getCalibration`, `retryCalibration` e
`decideCalibration` no `TrainingPlansService`; rotas no `TrainingPlansController`. A geração não usa
IA: reaproveita `§8.3`–`§8.7` com o perfil/evidência atuais (incluindo o Benchmark verificado),
mesmo `startWeek` (semana 1) e `totalWeeks` até a Meta, preserva `runDays`/`longRunDay`, dias e tipos
das sessões e devolve `summary` fixo em pt-BR, `paces.before/after` e, só nas semanas com mudança,
volumes/longão antes/depois e `sessions[]` com `before`/`after`/`changes` (campos alterados).

Estados derivados da visão (`GET /training-plans/calibration`):

- `no_plan`: sem Meta `active` ou sem plano da semana 1 do Plano vigente.
- `not_started`: semana 1 do plano vigente ainda não começou.
- `not_enough_evidence`: semana 1 iniciada sem Benchmark concluído e com menos de duas sessões
  não-descanso concluídas; não cria linha e devolve `missingEvidence` (`benchmarkCompleted`,
  `completedSessions`, `requiredSessions: 2`) e o texto fixo do PRD.
- `partial`: linha criada/atualizada, semana 1 aberta (ou ainda antes do domingo), `content` com
  proposta; atualiza na leitura quando o hash do insumo muda, na mesma linha (`id` preservado).
- `final`: primeira leitura após o domingo da semana 1 gerou o retrato final; `finalizedAt` e
  `content` não mudam mais. `partial`/`final` são aplicáveis enquanto o plano for o vigente e houver
  sessão futura alvo; `applicable` reflete isso.
- `applied`/`rejected`: decisão registrada; não nasce outra Calibração para a semana 1. `applied`
  aplica o pacote e `rejected` só registra a decisão.
- `failed`: erro na geração; grava `failed` com `content` e `inputHash` nulos, mensagem fixa em
  pt-BR no cartão e `POST .../retry` tenta de novo; a leitura não regenera automaticamente.

A visão devolve `{ state, weekStart, missingEvidence, applicable, calibration }`; `calibration` é
nulo em `no_plan`/`not_started`/`not_enough_evidence`, e em `failed` tem `content` nulo. O cartão
consome a visão no Plano (semana 1) e no Dashboard.

Evidência suficiente: sessão `benchmark` concluída **ou** ≥ 2 sessões não-descanso concluídas na
semana 1, independentemente do nível. Semana 1 é o plano de menor `weekStart` do Plano vigente.

**F08-T04 (entregue):** para Plano gerado pelo fluxo da `§8.17` (Meta com `benchmarkBeforePlan`
verdadeiro, inclusive abaixo de 12 anos), `buildCalibrationMissingEvidence` e
`hasCalibrationEvidence` recebem `{ benchmarkBeforePlan?: boolean }` (padrão `false`) e a evidência
suficiente passa a exigir ≥ 2 sessões não-descanso concluídas na semana 1, independentemente do
nível, sem contar sessões `benchmark`; a Sessão de benchmark feita antes do Plano não está no plano
da semana 1 e não conta. `missingEvidence` mantém o formato com `benchmarkCompleted = true`,
`completedSessions` e `requiredSessions = 2` para a tela não pedir o benchmark; o texto fixo do
plano novo é `CALIBRATION_NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE` ("pelo menos duas sessões do plano") e o
legado mantém `CALIBRATION_NOT_ENOUGH_EVIDENCE_MESSAGE`. `getCalibration` e `retryCalibration`
passam `goal.benchmarkBeforePlan` do contexto, e `orderedActiveGoalPlans` ignora planos
`kind = "benchmark"` e `supersededAt` não nulo na leitura da Calibração. Planos legados (Meta com
`benchmarkBeforePlan` falso) mantêm a regra da F07 e o `benchmarkCompleted` calculado.

Sessões alvo: planos com `weekStart` estritamente depois da semana 1; sessões não-`rest`, não
concluídas, com data local ≥ hoje (calculada do `weekStart` local + `dayOrder`, fuso local do
servidor); planos com `frozenAt` do F06 ficam fora (preservados). A semana 1, o passado, sessões
concluídas e semanas congeladas nunca entram no diff. Idade (`§13.2`) e guarda de salto de sessão
única (`§8.4`) são reaplicadas na proposta e no diff. O hash canônico (SHA-256 de JSON com chaves
ordenadas) cobre Meta, perfil/evidência, semana 1 (sessões/atividades vinculadas), plano futuro alvo
e política.

Decisão (`POST /training-plans/calibration/:calibrationId/decision`, F07-T05/T06): escopo
`id + userId` (`404 CALIBRATION_NOT_FOUND`); aceita `applied` ou `rejected` com `reason` opcional
de até 500 caracteres após `trim` (vazio vira `null`; em `applied` o motivo não é persistido);
valor/tipo inválido → `400 INVALID_CALIBRATION_DECISION`. Chave já decidida →
`400 CALIBRATION_DECIDED`; estado sem proposta (`failed`/sem visão) →
`400 CALIBRATION_NOT_READY`; sem sessão futura ou plano não vigente →
`400 CALIBRATION_NOT_APPLICABLE`. A rejeição roda em transação com trava `pessimistic_write` da
linha da Calibração e grava `rejected`, `decisionReason` e `decidedAt` sem abrir transação de sessão
nem tocar no plano; a decisão `rejected` alimenta a rejeição da métrica "Aceite de proposta".
`DELETE /goals/:id` remove plano e calibração em cascata; nenhum job em background recria para plano
removido.

Aplicação (`F07-T06`): `decision: "applied"` roda na mesma rota, escopada por `id + userId`, em
transação que trava a linha da Calibração (`pessimistic_write`), depois cada plano do Plano vigente
(semana 1 e semanas seguintes, inclusive congelados) em ordem crescente de `weekStart`
(`pessimistic_write`, sem `relations`) e só então lê as sessões do plano (plano → sessões, `§8.8`).
O pacote é recalculado no estado atual (Meta, perfil/evidência incluindo o Benchmark verificado,
idade e guarda de salto); plano/sessão alvo da proposta que sumiu ou mudou de dono vira
`400 CALIBRATION_NOT_APPLICABLE`. A aplicação atualiza somente sessões alvo, preservando `day`,
`dayOrder`, `type`, `completed`, vínculos, campos realizados e notas fora do diff — sessões alvo
ausentes do diff (como `race` e `benchmark`) ficam intactas — e aplica
`plannedDistance`/`plannedPace`/`notes` do diff. Revalida a política de idade no estado final das
semanas com sessão alvo (`§13.2`) sem `acknowledgeAgePolicy` (recusa `400 AGE_POLICY`) e grava
`plannedWeeklyKm` de cada semana tocada como a soma das distâncias planejadas não-descanso do
estado final. Só então marca `status = "applied"` e `decidedAt`; erro de regra (`AGE_POLICY`,
`CALIBRATION_NOT_APPLICABLE` — inclusive plano/sessão alvo concorrente ou inexistente —,
`CALIBRATION_NOT_READY`) ou erro da transação aborta sem alterar sessão nem gravar decisão,
mantendo a Calibração `partial`/`final` para nova tentativa. O `content` persistido permanece o da
proposta (auditoria) e `decisionReason` fica nulo em `applied`; a decisão `applied` alimenta o
aceite da métrica "Aceite de proposta".

Geração, atualização e finalização sob a trava `plan-calibration:attempt:<planId>` (`SET NX`, 60 s,
liberada ao fim, `§16`), tolerante a Redis fora. O hash evita regerar com o mesmo insumo; a primeira
leitura após o domingo gera `final` uma vez. Sem cron.

### 8.17 Ciclo de benchmark antes do Plano (F08 — T01/T02/T03/T04 entregues)

**Implementação F08-T01 (entregue).** `goals` ganhou `benchmarkDate` e `benchmarkBeforePlan`,
`training_plans` ganhou `kind` e `supersededAt`, e `GoalStatus` tipa os estados
`pending_benchmark`, `benchmark_failed`, `plan_failed` e `superseded` além dos atuais;
`UpdateGoalDto` deixou de aceitar `status` editável pelo atleta. `POST /goals` não exige mais
`threeKmTime`, valida `benchmarkDate` para atleta de 12 anos ou mais (`YYYY-MM-DD` local, hoje ou
futuro, anterior à `targetDate` no fuso local; ausência, formato inválido, data passada, igual ou
posterior à meta devolve `400 INVALID_BENCHMARK_DATE` sem criar Meta, plano ou sessão; abaixo de 12
anos o campo é opcional) e grava a Meta em `pending_benchmark` com `benchmarkBeforePlan = true` e
`benchmarkDate`, cria os marcos e chama `TrainingPlansService.startBenchmarkCycle(goal, benchmarkDate)`.
Não chama `regenerateFromGoal` nem marca, remove ou altera planos anteriores; a Meta anterior continua
`active` e o Plano anterior preservado. Se a geração do plano pendente falhar, a Meta é persistida em
`benchmark_failed` sem perder os dados e é devolvida. `PUT /goals/:id` aceita o DTO compartilhado sem
`status` (`benchmarkDate` e `threeKmTime` opcionais); a F08-T01 validava e persistia `benchmarkDate`
quando informado sem remarcar a sessão pendente nem iniciar novo ciclo. `POST
/goals/assessment` valida o dia quando aplicável, não emite `BENCHMARK_INCONSISTENT` e devolve
`declaredBenchmark: null`, preservando tempo-alvo, maior corrida declarada, dias de treino,
`verifiedBenchmark` legado e o fallback de IA. A validação do dia usa o helper puro compartilhado
`src/utils/benchmark-date.ts` (`YYYY-MM-DD` local, hoje ou futuro, anterior à `targetDate`; mensagem
em pt-BR e `400 INVALID_BENCHMARK_DATE`; F16-T01, entregue: mensagem em linguagem de teste de 3 km,
compartilhada pelas cinco rotas que validam o dia).

**Meta corrente e leituras.** `findCurrentGoal` (`active-plan.ts`) resolve a Meta corrente como a mais
recente não `superseded`; `findActiveGoal` só a devolve quando o `status` é `active` e devolve `null`
na espera/falha. Enquanto a Meta corrente está em `pending_benchmark`, `benchmark_failed` ou
`plan_failed`, `GET /training-plans`, `/current` e `/by-week` filtram o `goalId` da corrente,
`kind = "benchmark"` e `supersededAt IS NULL`; quando está `active`, mantêm o filtro pelo `goalId` e
ocultam `supersededAt` não nulo. O backfill de anotação de IA não roda sobre o plano pendente.

**Plano pendente e trava.** `startBenchmarkCycle` adquire `plan-cycle:attempt:<goalId>` com `setNx` e
TTL de 60 s, libera em `finally` somente quando a trava foi adquirida, tolera Redis fora (segue sem
trava) e, com a trava ocupada, devolve o pendente existente sem criar outro. Na F08-T01 o plano
pendente usa a composição adulta fixa `BENCHMARK_FULL_COMPOSITION` (2 + 3 + 1,5 = 6,5 km),
`kind = "benchmark"`, `weekStart` na segunda-feira local do dia escolhido, uma única sessão
`type = "benchmark"` no dia escolhido (`day`/`dayOrder` correspondentes), `plannedPace = 0` gravado
diretamente (sem passar pelo clamp de pace), `plannedWeeklyKm = 6500` e notas com os três blocos e a
orientação por esforço em pt-BR do PRD, sem pace numérico e sem bpm. A sessão não vira `rest`, pode ser
editada e pareada como as demais e não passa pelo ajuste de volume. Na F08-T04 (entregue), o plano
pendente usa a composição por idade (`§8.15`: 4,5 km entre 12 e 13 anos, 6,5 km adulto) e abaixo de
12 anos não nasce plano pendente: a Meta recebe o Plano conservador direto.

**Implementação F08-T02 (entregue).** O pareamento manual da Sessão de benchmark pendente aceita
Atividade de corrida com `start_date >= plan.createdAt` a qualquer dia/semana e recusa anteriores com
`400 ACTIVITY_BEFORE_BENCHMARK` antes de desvincular ou gravar (`§8.9`); o pareamento
automático/IA/backfill ignora candidatos de plano pendente com Atividade anterior a `plan.createdAt`.
No sucesso da extração do trecho de 3 km, `applyBenchmarkResult` grava `goals.threeKmTime`/
`threeKmVerifiedAt`, limpa `benchmarkRetryAt` e a nota fixa e chama
`TrainingPlansService.generatePlanAfterBenchmark(goal.id, userId)` quando o plano é
`kind = "benchmark"`; a sessão `benchmark` de plano legado não dispara geração. Sem trecho, o
pareamento e o Benchmark anterior são preservados, `benchmarkRetryAt` e a nota fixa são gravados,
nada é gerado e uma nova Atividade corrigida pode parear a mesma sessão. `generatePlanAfterBenchmark`
checa o estado (`pending_benchmark`/`plan_failed`; nos demais devolve a Meta sem gerar), adquire
`plan-cycle:attempt:<goalId>` (`SET NX`, 60 s, libera em `finally` somente se adquiriu, tolera Redis
fora; com a trava ocupada devolve o estado atual), constrói o perfil com `recentOnly: true`, gera o
Plano com `includeWeekOneBenchmark: false` (sem Sessão de benchmark na semana 1), calcula o início
por `startDate` do ciclo quando cai na semana atual ou futura, senão próxima segunda quando a semana
atual tem sessão concluída (a Sessão de benchmark concluída conta), senão a semana atual; no sucesso
(transação) marca `supersededAt` nos planos `plan` anteriores da mesma Meta, marca as Metas `active`
anteriores do atleta como `superseded`, remove o plano pendente e suas sessões e deixa a Meta
`active`; em falha (transação) remove os planos criados nesta tentativa e grava `plan_failed`,
preservando Benchmark, pareamento e plano pendente concluído. `POST /goals/:id/retry` autenticado e
escopado por `id + userId` aceita somente `plan_failed` na T02: refaz a geração com o Benchmark
verificado, grava o estado resultante e devolve a Meta recarregada com `milestones` (nova falha
mantém `plan_failed` e devolve a Meta; trava ocupada devolve `200` com o estado atual); Meta
inexistente, malformada ou de outro atleta → `404 GOAL_NOT_FOUND`; estado sem retry, inclusive
`pending_benchmark` e `benchmark_failed` → `400 GOAL_NOT_RETRYABLE`. O ajuste de volume ignora o
plano pendente (`§8.10`). No frontend (`§17.6`), `/training-plan` lista candidatos da sessão pendente
por `startDate >= plan.createdAt` (sem janela de semana/dia), mostra a mensagem do servidor em pt-BR
quando o vínculo é recusado com `ACTIVITY_BEFORE_BENCHMARK` e, em `plan_failed`, exibe o texto fixo
de erro com "Tentar novamente" chamando `retryGoal`, recarregando Meta e planos após retry ou
pareamento.

**Implementação F08-T03 (entregue).** `PUT /goals/:id` trata a Meta conforme o estado corrente:
- em `pending_benchmark`, mantém a mesma Meta e o mesmo plano pendente/sessão (`planId`/`id`); quando
  `benchmarkDate` muda (inclusive depois de o dia anterior passar) e a data é válida (hoje/futuro,
  anterior à `targetDate`; abaixo de 12 anos é opcional), chama
  `TrainingPlansService.reschedulePendingBenchmark(goal, benchmarkDate)`, que atualiza o `weekStart`
  do mesmo plano pendente e `day`/`dayOrder` da mesma sessão sem duplicar; sem mudança no campo (ou
  sem o campo) o dia já escolhido não é revalidado nem remarcado. Data inválida devolve
  `400 INVALID_BENCHMARK_DATE` antes de qualquer gravação;
- em `active`, `benchmark_failed` ou `plan_failed`, exige `benchmarkDate` válido para atleta de 12
  anos ou mais (ausência/formato/data passada/igual ou posterior à meta → `400
  INVALID_BENCHMARK_DATE` sem salvar nem iniciar ciclo). Com data válida, salva os campos editados e
  chama `TrainingPlansService.startBenchmarkRegeneration(goal, benchmarkDate, now?)`: a aquisição de
  `plan-cycle:attempt:<goalId>` ocorre antes; em transação, marca os planos `kind = "plan"` não
  `superseded` da mesma Meta com `supersededAt = now`, remove planos `kind = "benchmark"` pendentes
  antigos com suas sessões, cria um novo plano pendente de uma única sessão no novo dia e persiste a
  Meta em `pending_benchmark` com `benchmarkDate` e `benchmarkBeforePlan = true`; o Plano anterior
  fica no histórico e não é restaurado sozinho. Em falha, a transação não deixa plano parcial e a
  Meta é persistida em `benchmark_failed` com `benchmarkDate`/`benchmarkBeforePlan` preservados; com
  a trava ocupada nada é marcado nem criado e a Meta atual é devolvida;
- `POST /training-plans/regenerate` recebe `RegeneratePlanDto` (`{ benchmarkDate?: string }`,
  `whitelist`/`forbidNonWhitelisted`) e `regenerateForUser(userId, benchmarkDate?)`: sem Meta
  `active` (`findActiveGoal` nulo) devolve `{ regenerated: false, reason: "no_active_goal" }`; para
  atleta de 12 anos ou mais valida `benchmarkDate` com o mesmo helper e inicia
  `startBenchmarkRegeneration`, devolvendo `{ regenerated: true }` sem `weeks` (também em falha, que
  deixa a Meta `benchmark_failed` para o cliente reler; trava ocupada também responde
  `{ regenerated: true }` sem marcar/criar). Na F08-T04 (entregue), abaixo de 12 anos
  `benchmarkDate` é opcional e ignorado (não validado nem usado para criar espera) e o mesmo
  endpoint chama `generateConservativePlanForMinor`, sem `weeks`, deixando o cliente reler a Meta;
- editar Meta em `benchmark_failed`/`plan_failed` segue o caminho de novo ciclo de `active`, com a
  mesma validação e queda para `benchmark_failed` em falha; `threeKmTime`/`threeKmVerifiedAt` e
  `benchmarkRetryAt` ficam como histórico até o novo teste sobrescrever.
- `POST /goals/:id/retry` aceita também `benchmark_failed`, chamando
  `TrainingPlansService.retryBenchmarkCycle(goalId, userId)` sob a mesma trava: em transação remove
  planos `kind = "benchmark"` existentes da mesma Meta com suas sessões e recria um único plano
  pendente a partir de `goals.benchmarkDate`, deixando a Meta `pending_benchmark`; nova falha
  mantém/regrava `benchmark_failed` e devolve a Meta; com a trava ocupada nada é criado e a Meta no
  estado atual é devolvida (`200`). `plan_failed` continua refazendo o Plano completo via
  `generatePlanAfterBenchmark`; Meta inexistente/malformada/de outro atleta → `404 GOAL_NOT_FOUND`;
  qualquer outro estado → `400 GOAL_NOT_RETRYABLE`. Falha no início de ciclo, retry ou regeneração
  sempre libera a trava quando foi adquirida e tolera Redis fora seguindo sem trava.
- `DELETE /goals/:id` não muda de regra: remove em transação somente a Meta informada e seus planos;
  ao excluir a Meta nova em espera, só ela e o plano pendente saem e as leituras da Meta corrente
  voltam a resolver a Meta/Plano anteriores (status `active` preservado, planos antigos intactos).
- No frontend (`§17.6`), o diálogo "Regerar plano" pede o dia da Sessão de benchmark e envia
  `benchmarkDate`; `benchmark_failed` mostra o erro fixo e "Tentar novamente" chamando `retryGoal`
  com recarga de Meta/planos; editar Meta `pending_benchmark` sem mudar o dia não revalida no
  formulário; excluir Meta no `/goal` relê `getGoals` para mostrar a anterior restaurada ou o
  formulário vazio.
- Testes (`GoalsService`/`TrainingPlansService`): remarcação do mesmo plano/sessão sem duplicar e
  edição de dia na sessão pendente, validação/recusa sem alterar dados, novo ciclo por
  `update`/`regenerateForUser` com histórico `superseded`, exclusão/restauração, falha
  transacional com `benchmark_failed`, retry de `benchmark_failed` com remoção de restos, trava
  ocupada, Redis fora e escopo por usuário.

**Implementação F08-T04 (entregue).** Exceção de idade e evidência da Calibração:
- abaixo de 12 anos `benchmarkDate` é opcional e ignorado em `POST /goals`, `PUT /goals/:id` e
  `POST /training-plans/regenerate` (não validado, não sobrescreve/cria dia e não devolve
  `INVALID_BENCHMARK_DATE`); a Meta nasce `active` com `benchmarkBeforePlan = true`, `benchmarkDate`
  nulo e sem plano pendente; `create`/`update` chamam `TrainingPlansService.generateConservativePlanForMinor`
  sob a trava `plan-cycle:attempt:<goalId>` e falha persistida deixa `plan_failed`;
- `generateConservativePlanForMinor` constrói o perfil com `recentOnly: true`, gera o Plano com
  `includeWeekOneBenchmark: false` e `conservativeBase: true`, que ignora Melhores tempos recentes e
  Benchmark verificado (inclusive `goal.threeKmVerifiedAt`) e usa `fallbackPacesForLevel(profile.level)`
  com a política de idade; no sucesso marca planos `plan` anteriores da mesma Meta com `supersededAt`
  e Metas `active` anteriores como `superseded`, remove plano pendente residual e deixa a Meta
  `active`; em falha remove planos parciais e grava `plan_failed`; `generatePlanAfterBenchmark`
  delega a esse caminho quando a idade é menor que 12 anos (retry de `plan_failed`);
- `createPendingBenchmarkPlan` usa `benchmarkCompositionForAge` via `getAge` (4,5 km para 12–13
  anos; 6,5 km adulto; recusa `400 AGE_POLICY` abaixo de 12 sem criar plano/sessão);
- a Calibração de plano novo (`§8.16`) exige ≥ 2 sessões não-descanso concluídas na semana 1, não
  conta o teste pré-Plano nem sessões `benchmark`, devolve `benchmarkCompleted = true` no
  `missingEvidence` e usa o texto fixo do plano novo; Meta legada mantém a regra F07;
- no frontend (`§17.6`), `/goal` não exige nem envia `benchmarkDate` abaixo de 12 anos, não valida o
  dia localmente e mostra o resumo orientado à base conservadora sem prometer a Sessão de benchmark;
  `/training-plan` deixa o dia opcional/ignorado no diálogo de regeneração abaixo de 12 anos, exibe a
  sessão pendente de 12–13 com 4,5 km e "Sem pace prescrito", e o cartão da Calibração troca o texto
  fixo para pedir apenas as duas sessões do plano novo.
**Legado:** planos já existentes (inclusive com Sessão de benchmark na semana 1), Metas com
`benchmarkBeforePlan` falso e sua Calibração seguem as regras da F07: não recebem benchmark
retroativo, não mudam sozinhos e mantêm a evidência original da Calibração.

### 8.18 Treino de força (F10 — T01–T04 entregues)

Arquivo principal: `src/strength-workouts/strength-workouts.service.ts`; controller
`src/strength-workouts/strength-workouts.controller.ts`; entidades `strength-workout.entity.ts` e
`strength-workout-exercise.entity.ts` (`§4.1`); DTOs em `src/strength-workouts/dto/`. O
`StrengthWorkoutsModule` registra as duas entidades, controller e service, importa `SessionModule`
(não `AuthModule`), exporta `StrengthWorkoutsService` para `WeeklyReviewsModule` e `CoachModule` e
não depende de `AiModule`. A F10-T02 entregou a Aderência semanal, o contexto/hash do Balanço e o
contexto do chat; a F10-T03 entregou o client, os tipos, a validação local em pt-BR e as telas de
lista, criação e detalhe (`§17.3`, `§17.6`, `§19.3`); a F10-T04 entregou o bloco compacto do
Treino de força no dia do Plano (inclusive `rest`) com "Ver treino", leitura própria com falha não
bloqueante e retry, e o rótulo "Aderência" no `weekly-review-card` (`§17.1`, `§17.5`, `§17.6`).

O Treino de força é entidade própria ligada a uma data local (`YYYY-MM-DD`) do atleta, não à Sessão
nem ao Plano (ADR-0007): pode dividir o dia com qualquer Sessão, inclusive `rest`, existe sem Meta
ou Plano vigente, não tem vínculo com Atividade nem com o Strava e é concluído manualmente. Cada
data tem no máximo um Treino de força por atleta (`unique (userId, date)`).

Endpoints (autenticados por `AuthSessionService.resolveUserId(req)`, escopo `userId` em toda leitura
e escrita; `§19.1`):

| Rota | Corpo/query | Resposta | Regras |
| --- | --- | --- | --- |
| `GET /strength-workouts` | — | Lista de treinos do atleta com exercícios, ordenada por `date DESC`; `[]` se não houver. | Só do próprio atleta. |
| `GET /strength-workouts/by-date` | `?date=YYYY-MM-DD` | Treino do atleta naquela data com exercícios, ou `null`. | Data inválida → `400 INVALID_STRENGTH_DATE`. |
| `GET /strength-workouts/:id` | — | Treino com exercícios e, em cada exercício, `history[]` (até 3 registros). | ID inexistente, malformado ou de outro atleta → `404 STRENGTH_WORKOUT_NOT_FOUND`. |
| `POST /strength-workouts` | `{ date, name, exercises: [{ name, sets, reps, loadKg }] }` | Detalhe criado (mesmo formato do `GET /:id`). | Data é qualquer dia do calendário local (passado, hoje ou futuro); data já ocupada pelo atleta → `400 STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` do treino existente; cria treino e exercícios em transação. |
| `PUT /strength-workouts/:id` | `{ name, exercises: [{ name, sets, reps, loadKg }] }` | Detalhe atualizado. | Substitui nome e exercícios em transação preservando `id`, `date` e `completed`; data e conclusão não são editáveis aqui (`forbidNonWhitelisted`); funciona antes ou depois de concluído. |
| `POST /strength-workouts/:id/complete` | — | Detalhe atualizado. | `@HttpCode(200)`; marca `completed = true` de forma idempotente; não vincula Atividade nem altera Sessão, Plano ou Strava. |
| `POST /strength-workouts/:id/uncomplete` | — | Detalhe atualizado. | `@HttpCode(200)`; marca `completed = false` de forma idempotente. |
| `POST /strength-workouts/:id/copy` | `{ date }` | Detalhe do treino novo. | Copia nome e exercícios para a data de destino em novas linhas, com `completed = false` e independente do original; data inválida → `400 INVALID_STRENGTH_DATE`; data ocupada → `400 STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId` existente; origem inexistente/de outro atleta → `404`. |
| `DELETE /strength-workouts/:id` | — | `{ deleted: true, id }`. | Apaga qualquer treino (planejado ou concluído); exercícios saem em cascata; origem de outro atleta/inexistente → `404`. |

Validação e regras comuns:

- DTO com `class-validator` e `ValidationPipe` (`whitelist`/`forbidNonWhitelisted`): `date` em
  `YYYY-MM-DD` e data de calendário válida (`INVALID_STRENGTH_DATE`), `name` e nome de exercício
  não vazios após trim (senão `400 INVALID_STRENGTH_WORKOUT`), `exercises` com pelo menos um item,
  `sets` e `reps` inteiros ≥ 1, `loadKg` número ≥ 0. O DTO cobre tipo/estrutura e os limites de
  `sets`/`reps`/`loadKg` (com `@IsOptional`/`@IsString`/`@IsArray` nos campos de regra e
  `@ValidateNested` nos exercícios); o serviço valida presença/formato/calendário da data, trim dos
  nomes, lista vazia e limites, para emitir `INVALID_STRENGTH_DATE`/`INVALID_STRENGTH_WORKOUT`
  também por HTTP. O DTO de edição não declara `date` nem `completed`, então o
  `forbidNonWhitelisted` os recusa com `400`. Mensagens de erro em pt-BR. Registros de resposta em
  `snake_case` (`user_id`, `load_kg`, `created_at`, `updated_at`), com listagem/`by-date` na forma
  resumida sem `history` e detalhe/criar/editar/concluir/desconcluir/copiar com `history` por
  exercício; timestamps ISO em UTC.
- A ordem dos exercícios é a ordem do array enviado (`position` 0..n-1), preservada na leitura e na
  cópia. Na edição, a lista inteira substitui os exercícios do treino; um treino salvo mantém pelo
  menos um exercício.
- O detalhe inclui `history` por exercício: no máximo três registros de treinos `completed` do
  mesmo atleta, com o nome exato do exercício após trim (comparação sensível a maiúsculas/acentos,
  sem normalização), em outros treinos (o próprio treino aberto é excluído), ordenados por `date
  DESC`; cada registro traz `{ date, sets, reps, loadKg }` com os valores atuais das linhas. Treino
  não concluído e treino de outro atleta não entram; treino excluído deixa de existir na consulta.
- A conclusão é só um booleano do treino: não cria Atividade, não exige Strava, não pareia Sessão e
  não altera a Sessão de descanso. Copiar não copia `completed`; editar, concluir, desconcluir,
  copiar ou excluir não toca no treino de origem nem em outro treino.
- A colisão de data é garantida também pelo índice único `(userId, date)`: se duas criações ou
  cópias concorrerem, a perdedora relê o treino existente e devolve `400
  STRENGTH_WORKOUT_DATE_TAKEN` com o `workoutId`, sem gravar parcial.
- As operações de escrita (`create`, `copy`, `update`) rodam via `manager.transaction` do
  repositório de treino, com `manager.getRepository(StrengthWorkout)`/
  `StrengthWorkoutExercise`; `copy` carrega a origem e grava o destino na mesma transação. A
  colisão prévia relê o existente e devolve `workoutId`; violação do único (`23505` em `err.code`
  ou `err.driverError.code`) também é convertida em `STRENGTH_WORKOUT_DATE_TAKEN` após reler o
  existente. Ids de treino são validados como UUID antes de qualquer consulta, e id malformado cai
  em `404 STRENGTH_WORKOUT_NOT_FOUND`. `complete`/`uncomplete` gravam apenas `completed` quando
  muda, usam o retorno do save no detalhe (incluindo `updated_at`) e não injetam repositórios de
  Atividade, Sessão, Plano ou Strava; `remove` apaga o treino por `{ id, userId }` e deixa os
  exercícios saírem em cascata pela FK. O histórico é consultado em
  `exerciseRepository.find` com `where` aninhado em `workout` (`userId`, `completed = true`,
  `id !=` treino atual, `name` exato), `relations: ['workout']`, ordenação por
  `workout.date DESC` e `take: 3`. O controller é fino, sem spec próprio (`spec §2.7`/`§8.1`).

Leituras para outros módulos:

- `findInDateRange(userId, fromYmd, toYmd)` devolve os treinos do atleta com data entre os limites
  (inclusive), com exercícios, ordenados por `date ASC`; é usado pelo Balanço semanal na janela
  `[weekStart, weekEnd)` da semana do Plano vigente, chamado com a segunda-feira e o domingo em data
  local (`F10-T02, entregue`).
- `findForCoach(userId, now)` devolve os treinos do atleta com data de 14 dias antes a 14 dias depois
  da data atual (`now` local), com exercícios, ordenados por `date ASC`; pela unicidade por data são
  no máximo 29 treinos, sem limite adicional. É usado pelo `CoachService.buildContext` (`§11.3`,
  `F10-T02, entregue`).

Integração com o Balanço semanal (`§11.9`) e o chat (`§11.3`–`§11.4`) (F10-T02, entregue):

- `buildWeeklyReviewMetrics` (`weekly-review-context.ts`) recebe `strengthWorkouts` (opcional,
  ausência tratada como lista vazia) e soma cada treino da janela local `[weekStart, weekEnd)` em
  `plannedSessions` e, quando `completed`, em `completedSessions`; `rest` continua fora e
  `noRunSessions` continua dizendo respeito só às Sessões de corrida. O contexto JSON sempre traz
  `treinosDeForca` (ordenado por data ASC), com data, nome, `concluido` e exercícios por `position`
  ASC com nome, séries, repetições e carga em kg; `buildWeeklyReviewInputHash` inclui os mesmos
  treinos da janela com `posicao` no insumo interno do hash. Mudar, concluir, editar ou excluir um
  treino da semana aberta muda o hash e dispara a atualização do balanço `partial` na próxima
  leitura. Revisão `final` não regera texto nem propostas, mas as métricas são recalculadas na
  leitura e refletem inclusão, edição, conclusão ou exclusão. `WeeklyReviewsService` injeta
  `StrengthWorkoutsService` (`WeeklyReviewsModule` importa `StrengthWorkoutsModule`) e busca a janela
  com datas locais `localDateOnly` (segunda a domingo) em `getForWeek`, `getLatest`,
  `buildViewForReview`, `generateForWeek` e `generate`.
- `CoachService.buildContext` chama `findForCoach(userId, now)` uma vez com o mesmo `now` local da
  data de hoje e inclui a seção "Treinos de força do atleta" só quando a lista não está vazia, com
  uma linha por treino (data, nome, conclusão `planejado`/`concluído` e exercícios na ordem de
  `position`: `nome: sériesxrepetições, carga kg`); sem treinos, a seção não aparece. O prompt do
  sistema instrui que o coach comenta os Treinos de força em texto e nunca cria, altera nem propõe
  Treino de força. As Propostas continuam valendo somente para Sessões de corrida e nenhuma regra de
  IA nova é criada (`§19.4`, ADR-0002, ADR-0007); o parser e a validação não mudam e nenhuma
  escrita de Treino de força é feita. `CoachModule` importa `StrengthWorkoutsModule`.
- `AiService.generateWeeklyReview` ajusta só o texto do prompt para explicar que
  `sessoesPlanejadas`/`sessoesConcluidas` incluem os Treinos de força da semana e que
  `treinosDeForca` é contexto para comentário em texto, sem criar, alterar ou propor Treino de
  força; tarefa, tier, temperatura, teto, timeout e parser não mudam.
- A exibição no dia do Plano (`§17.6`) é do frontend a partir de `GET /strength-workouts`; o backend
  de Plano não passa a ler nem gravar Treino de força.

**Ajuste de força por Proposta (F12, planejado):** `StrengthWorkoutsService` ganha uma operação
transacional de aplicação de Proposta chamada pela decisão do Balanço/chat (`§11.14`): recebe o
`userId`, o `workoutId`, o retrato `before` e a lista final `changes.exercises`, recarrega o treino
e os exercícios preservando `id`/`date`/`name`/`completed`, compara o estado atual com `before`
(nome, data, conclusão, exercícios e ordem; qualquer divergência é proposta que envelheceu) e
substitui apenas os exercícios pela lista final, reindexando `position` 0..n−1, na mesma
transação. Treino inexistente, de outro atleta, de data passada ou concluído é recusado sem gravar;
a lista final não pode aumentar valores, adicionar, renomear, reordenar nem remover todos. A
operação não cria Atividade, não altera Sessão, Plano ou Strava e não aceita aumento de Carga,
Séries ou repetições.

### 8.19 Catálogo de exercícios (F11-T01, entregue)

Arquivo principal: `src/exercise-catalog/exercise-catalog.service.ts`; controller
`src/exercise-catalog/exercise-catalog.controller.ts`; entidade
`src/exercise-catalog/entities/exercise-catalog-item.entity.ts` (`§4.1`); DTO em
`src/exercise-catalog/dto/`; módulo `src/exercise-catalog/exercise-catalog.module.ts`. O
`ExerciseCatalogModule` registra a entidade, controller e service em
`TypeOrmModule.forFeature`, importa `SessionModule` (não `AuthModule`), exporta
`ExerciseCatalogService` e é importado pelo `AppModule`; não depende de `AiModule` nem Redis. O
script `scripts/import-exercise-catalog.ts` (npm `exercise-catalog:import`) roda como ferramenta de
operação fora do runtime da API, não é rota, worker nem bootstrap.

O catálogo é uma referência global no banco (`exercise_catalog_items`) sem `userId` e sem FK para
Treino de força ou Exercício salvo (ADR-0009); a curadoria e a atualização vêm do manifesto
versionado e do script de importação, não de rota do atleta. O backend não chama wger nem outro
serviço externo em tempo de execução; a API serve o que está no banco (ADR-0008).

Endpoints (autenticados por `AuthSessionService.resolveUserId(req)` nas duas rotas; a query do
catálogo não filtra por `userId` e o código comenta que a tabela é referência global sem dado
pessoal; `§19.1`):

| Rota | Corpo/query | Resposta | Regras |
| --- | --- | --- | --- |
| `GET /exercise-catalog?q=` | `q` (string, obrigatório) | Lista de itens em `snake_case`; `[]` se não houver correspondência. | Sessão obrigatória; `q` ausente, vazio ou só espaços após trim → `400 INVALID_CATALOG_QUERY`; busca por trecho sem diferenciar caixa/acentos, ordenada por nome em pt-BR, todos os correspondentes; sem paginação nem filtros; não filtra por `userId`. |
| `GET /exercise-catalog/:id/image` | — | Binário da imagem estática com `Content-Type` (`image/png`, `image/jpeg` ou `image/webp`). | Sessão obrigatória; `id` malformado, inexistente ou entrada sem imagem → `404 EXERCISE_CATALOG_NOT_FOUND`; não filtra por `userId`. |

Forma lógica do item (`snake_case` na API, `camelCase` no client em `§17.3`):

```
ExerciseCatalogItem = {
  id,
  name,
  attribution,
  author,
  license,
  image_attribution,
  image_author,
  image_license
}
```

Validação e regras comuns:

- `SearchExerciseCatalogDto` declara `q` opcional como string; query desconhecida ou tipo inválido é
  recusada pelo `ValidationPipe` global com `400`. O service valida presença/trim de `q` e emite
  `BadRequestException({ code: 'INVALID_CATALOG_QUERY', message: pt-BR })` para ausente, vazio ou só
  espaços. A mensagem de erro é em pt-BR.
- A busca trim a o termo, normaliza caixa e acentos (`normalize("NFD")` removendo diacríticos +
  minúsculas) e compara o trecho em qualquer parte do nome; os resultados são ordenados por nome em
  pt-BR (`localeCompare("pt-BR")`) e todos os correspondentes são devolvidos (`[]` quando nenhum).
  O repositório é consultado com seleção explícita apenas dos campos de resposta — sem `imageData`
  nem `imageContentType` — e o mapeamento devolve os nove campos em `snake_case`.
- A rota de imagem valida o `id` como UUID antes da consulta (malformado não chega ao Postgres),
  seleciona explicitamente `id`, `imageData` e `imageContentType` e devolve `NotFoundException({
  code: 'EXERCISE_CATALOG_NOT_FOUND', message: pt-BR })` para id malformado, inexistente ou sem
  imagem; o controller devolve `StreamableFile` com `type` igual ao `imageContentType` do banco. Toda
  entrada importada tem imagem estática PNG/JPEG/WebP; GIF, vídeo e animação são recusados na
  importação.
- Não há rota de criar, editar, excluir, enviar imagem, listar grupos, filtrar ou paginar; o atleta
  não escreve no catálogo e não há painel administrativo. As rotas resolvem a sessão mas não
  recebem `userId` no service; a ausência de filtro por usuário é a exceção justificada à regra de
  escopo do backend (tabela de referência global sem dado pessoal).

Script de importação e manifesto:

- `veltra-backend/data/exercise-catalog/manifest.json` (curadoria real entregue na F11-T02) lista
  entradas com `sourceId`, `name`, `muscleGroup`, `attribution`, `author`, `license`, `imageFile`,
  `imageAttribution`, `imageAuthor` e `imageLicense`; a raiz do arquivo é uma lista JSON de entradas,
  as imagens ficam em `veltra-backend/data/exercise-catalog/images/` e `imageFile` é relativo ao
  diretório do manifesto. `muscleGroup` aceita `chest`, `back`, `legs`, `shoulders`, `biceps`,
  `triceps` e `core`.
- `scripts/import-exercise-catalog.ts` carrega e valida o manifesto e as imagens antes de qualquer
  escrita: todos os campos obrigatórios não vazios; `sourceId` e `name` únicos; `muscleGroup` válido;
  imagem existente e estática em PNG/JPEG/WebP reconhecida pelos bytes (sem GIF, vídeo ou animação —
  PNG com chunk `acTL`, WebP animado ou assinatura de vídeo são recusados), com
  `imageContentType` derivado do formato real; no mínimo 21 entradas e pelo menos três por grupo nos
  sete grupos. Manifesto inválido encerra o script com erro e sem alterar o banco.
- Com o manifesto válido, o script conecta em um `DataSource` TypeORM isolado usando as variáveis
  `DB_*` do `.env` (mesmo padrão do `scripts/strava-subscribe.ts`), registra apenas
  `ExerciseCatalogItem` e `synchronize: false`, e sincroniza tudo em uma transação por `sourceId`:
  insere entradas novas (UUID v7 no `@BeforeInsert`), atualiza as existentes preservando `id`
  (nome, atribuições, licenças, imagem e `imageContentType`) e remove as ausentes do banco. Erro no
  meio da transação não deixa catálogo parcial. Renomear, remover ou trocar imagem afeta só buscas e
  seleções futuras, nunca Treinos de força já salvos nem o histórico (ADR-0009).
- O script não chama serviço externo em tempo de execução da API nem no import; `exercise-catalog:import`
  é o script npm que executa o arquivo via `ts-node -r tsconfig-paths/register` e não adiciona
  biblioteca nova. A tabela nova convive com a ausência de migrations versionadas (`§20`).

---

## 9. Goals

`GoalsService`:

- `assess(userId, dto)` (F07-T02, entregue; F08-T01, entregue): recebe os dados da Meta (e `goalId`
  opcional na edição), não grava; calcula evidências e inconsistências determinísticas
  (`RACE_TARGET_AGGRESSIVE`/`IMPROBABLE`, `LONGEST_RUN_DECLARED`, `TRAINING_DAYS`) com valores
  conservadores e textos de referência do PRD §5; tenta o resumo da tarefa `goal_assessment` (`§12`)
  e, se indisponível/inválida, devolve `coachAvailable = false` com o texto fixo
  (`GOAL_ASSESSMENT_FALLBACK_SUMMARY`, redação de referência do PRD §5; F16-T01, entregue). Abaixo
  de 12 anos (`profile.age` já resolvido em `evaluateDraft`, pelo helper existente `isMinorAge`),
  devolve `GOAL_ASSESSMENT_FALLBACK_SUMMARY_UNDER_12`, que confirma as verificações e o salvamento
  normal da Meta e informa que o Plano conservador será gerado direto, sem prometer teste nem Plano
  depois do teste; 12 anos ou mais ou idade indisponível usam a redação padrão. `goalId` de outro
  atleta → `404`
  (`ASSESSMENT_GOAL_NOT_FOUND`). Na F08-T01, `BENCHMARK_INCONSISTENT` foi removido de
  `ASSESSMENT_CODES` e do cálculo, `evidence.declaredBenchmark` passa a ser sempre `null`, o contexto
  da IA não usa mais `threeKmTime` como Benchmark declarado e `verifiedBenchmark` legado é preservado
  quando há `threeKmVerifiedAt`; `assess` valida `benchmarkDate` (mesmo critério do `POST /goals`)
  quando aplicável, sem gravar. Maior corrida demonstrada (`profile.recentLongest90dRun`) e dias
  recentes saem do perfil/evidência; `TRAINING_DAYS` usa `maior(3, corridas por semana recentes + 1)`
  para beginner/novice com histórico e limite 4 sem evidência recente, com
  `sugeridos = floor(limite)`. Implementação: `goals/goal-assessment.ts` (puro) monta `evidence`,
  `inconsistencies` e o contexto JSON de `goal_assessment`, tolerante a
  `GOAL_ASSESSMENT_FALLBACK_SUMMARY`; `GoalsService` injeta `AthleteProfileService` (via export do
  `TrainingPlansModule`) e `AiService` (`GoalsModule` importa `AiModule`), reconstrói a Meta com
  `recentOnly: true` e usa o `threeKmVerifiedAt` da Meta existente apenas quando o tempo informado é
  o mesmo; editar o tempo manualmente o trata como declarado. `update` limpa o marcador de verificação
  ao mudar `threeKmTime`. `weeksToGoal` da prévia usa a mesma data de início da geração/regeneração
  (início futuro do ciclo ou, na edição sem início futuro, próxima segunda quando a semana atual tem
  sessão concluída); `TRAINING_DAYS` conta os dias escolhidos e `daysPerWeek` sem somar `longRunDay`
  fora da lista escolhida.
- `create`:
  - Normaliza `startDate`.
  - `status = "active"`.
  - Se `runDays` vier, `daysPerWeek = runDays.length`.
  - F07-T02, entregue: aplica `assessmentChoices` (`conservative`/`keep`; omissão = `conservative`;
    código/valor inválido → `400 INVALID_ASSESSMENT_CHOICE`) antes de salvar: Benchmark →
    `threeKmTime`; tempo-alvo → `targetTime` realista; maior corrida → distância/tempo demonstrados;
    dias → `daysPerWeek`/`runDays` reduzidos preservando o longão e os dias escolhidos em ordem da
    semana. `keep` mantém o informado. As verificações são recalculadas no servidor sem chamar IA, e
    `assessmentChoices` não é persistido.
  - Cria milestones de 25%, 50% e 75% com `achieved` conforme `currentProgress`.
  - Tenta gerar plano com `startDate` do ciclo.
- `update`:
  - Busca meta escopada por usuário.
  - Aplica campos (e `assessmentChoices` no mesmo critério de `create`, recomputando a avaliação
    sobre a Meta mesclada) e normaliza `startDate`. `daysPerWeek` enviado sem `runDays` também passa
    pela avaliação e é persistido; `keep` mantém o valor informado e a omissão aplica o conservador.
  - Regenera plano se possível:
    - `startDate` do ciclo, se futuro;
    - senão, próxima segunda se a semana atual tiver sessões concluídas;
    - senão, hoje.
- `delete`:
  - Em uma única transação, remove a meta por `{ id, userId }` (`404` se não existir ou for de outro atleta) e todos os planos do usuário com aquele `goalId`, passados e futuros (`deletePlansForGoal`).
  - Sessões, revisões e calibrações (F07-T05) saem em cascata do plano pelas FKs existentes (`plan_calibrations.planId`); nenhuma FK nova no Goal é criada. Nenhuma geração em background recria dado para plano removido.
  - Erro em qualquer passo aborta a transação, mantém meta, planos, sessões e revisões intactos e sobe para o chamador; a falha não é engolida.
  - Devolve `{ deleted: true, id }`.
- `findAll` / `findOne`: sempre com `userId`, incluindo milestones.

**F08-T01/T02/T03/T04 (entregues):**

- `create` (F08-T01/T03/T04, entregue): `threeKmTime` deixa de ser obrigatório e `benchmarkDate` é
  validado para 12 anos ou mais (hoje ou futuro, anterior à data alvo no fuso local; `400
  INVALID_BENCHMARK_DATE` sem criar Meta, plano ou sessão). Com dia válido, a Meta nasce em
  `pending_benchmark` com `benchmarkBeforePlan = true` e `benchmarkDate`, cria os marcos e delega o
  início do ciclo a `TrainingPlansService.startBenchmarkCycle(goal, benchmarkDate)`; falha do plano
  pendente persiste `benchmark_failed` e devolve a Meta sem perder dados. Abaixo de 12 anos (F08-T04,
  entregue), `benchmarkDate` é opcional e ignorado, a Meta nasce `active` com
  `benchmarkBeforePlan = true`, `benchmarkDate` nulo e sem plano pendente, e
  `TrainingPlansService.generateConservativePlanForMinor` gera o Plano conservador direto; falha
  persiste `plan_failed` e devolve a Meta para o retry.
- `update`: na F08-T01, o `UpdateGoalDto` compartilhado não aceita `status` editável e recebe
  `benchmarkDate`/`threeKmTime` opcionais. Na F08-T03 (entregue), em Meta `pending_benchmark` a
  edição mantém a mesma sessão pendente: `benchmarkDate` só é validado e remarcado (via
  `TrainingPlansService.reschedulePendingBenchmark`, mesmo plano/sessão) quando muda; sem mudança
  (ou sem o campo) o dia já escolhido não é revalidado. Em Meta `active`, `benchmark_failed` ou
  `plan_failed`, exige `benchmarkDate` válido para atleta de 12 anos ou mais (`400
  INVALID_BENCHMARK_DATE` ausente/inválido/passado/igual ou posterior à meta, sem criar sessão nem
  marcar planos), salva os campos editados e inicia novo ciclo via
  `startBenchmarkRegeneration` (Meta `pending_benchmark`, plano pendente de uma sessão, planos
  `plan` da mesma Meta com `supersededAt` preservando histórico, falha → `benchmark_failed`; trava
  ocupada devolve o estado atual sem marcar/criar). Na F08-T04 (entregue), abaixo de 12 anos
  `benchmarkDate` é opcional e ignorado em qualquer edição, não cria/remarca pendente e qualquer
  edição de Meta `active`/`benchmark_failed`/`plan_failed` inicia o ciclo conservador direto
  (`benchmarkBeforePlan = true`, planos anteriores preservados como histórico no sucesso, falha →
  `plan_failed`). O Plano anterior não é restaurado nem regenerado pelo caminho legado;
  `threeKmTime`/`threeKmVerifiedAt`/`benchmarkRetryAt` ficam como histórico até o novo teste
  sobrescrever.
- `regenerateForUser` (F08-T03/T04, entregue): abaixo de 12 anos ignora `benchmarkDate`, chama
  `generateConservativePlanForMinor` (sem plano pendente e sem `weeks`) e devolve
  `{ regenerated: true }`; sem Meta `active`, `{ regenerated: false, reason: "no_active_goal" }`.
- `assess` (F08-T01, entregue): mantém `RACE_TARGET_*`, `LONGEST_RUN_DECLARED` e `TRAINING_DAYS`, não
  emite `BENCHMARK_INCONSISTENT` e devolve `declaredBenchmark: null`; Metas legadas preservam o valor
  no banco sem nova verificação. O resumo de IA continua opcional e cai no texto fixo sem bloquear.
- `retry` (`POST /goals/:id/retry`, F08-T02/T03, entregue): valida `id` como UUID e busca a Meta por
  `id + userId`; inexistente, malformada ou de outro atleta → `404 GOAL_NOT_FOUND`. `plan_failed`
  delega a `TrainingPlansService.generatePlanAfterBenchmark` e refaz o Plano completo; na F08-T03
  `benchmark_failed` delega a `TrainingPlansService.retryBenchmarkCycle`, que recria um único plano
  pendente removendo restos e deixa a Meta `pending_benchmark`. Na F08-T04 (entregue), abaixo de 12
  anos `plan_failed` é refeito pelo Plano conservador direto via `generatePlanAfterBenchmark`, que
  delega a `generateConservativePlanForMinor` (sem Melhores tempos recentes/Benchmark verificado) e
  devolve a Meta `active` ou `plan_failed` em nova falha. Recarrega a Meta com `milestones` no
  estado persistido e a devolve (nova falha mantém `plan_failed`/`benchmark_failed`; trava ocupada
  devolve `200` com a Meta no estado atual). Os demais estados (`pending_benchmark`, `active`,
  `completed`, `superseded`) → `400 GOAL_NOT_RETRYABLE`.
- `delete`: a transação existente remove Meta e planos dela por `{ id, userId }`; na F08-T03
  (entregue), excluir a Meta nova em espera remove só a Meta nova e o plano pendente, preservando a
  Meta/Plano anteriores (`active`, planos intactos), que voltam a ser correntes/vigentes nas
  leituras; planos `superseded` de outras Metas não entram na exclusão.

---

## 10. Insights e aderência

`InsightsService`:

- `getForActivity(activityId, userId)`:
  - Confirma que a atividade pertence ao usuário.
  - Retorna insight da atividade ou `null`.
- `generateForActivity(activity, userId)`:
  1. Cria ou reutiliza o insight e marca `pending`.
  2. Monta contexto:
     - dados da corrida e classificação;
     - treino planejado vinculado e aderência;
     - meta ativa;
     - perfil recente;
     - idade, FC prevista, limite por idade e recomendação médica;
     - **resumo rico das corridas recentes e Melhores tempos recentes** (F07-T04), o mesmo
       construtor puro `activities/recent-activity-summary.ts` dos demais contextos (`§11.3`,
       `§11.9`), com ausência explícita de FC, esforço relativo e voltas; o service busca até 10
       corridas `RUN_SPORTS` de 90 dias e constrói o perfil com a Meta ativa para incluir o Benchmark
       verificado.
  3. Chama a IA (`generateActivityInsight`).
  4. Sucesso → `content = JSON.stringify`, `status = "completed"`.
  5. Falha → `status = "failed"`.
- `generateIfMissing`: só gera se não houver insight `completed`; falhas são logadas e não propagam.
- `getRecentForUser`:
  - Apenas `status = "completed"`, com `relations: ["activity"]`, ordenado por `createdAt DESC`, limite padrão 20.
  - Busca sessões vinculadas para calcular aderência.
  - Retorna dados da atividade + `verdict`.

`assessAdherence`:

| Distância | Pace | Veredito |
| --- | --- | --- |
| ≤ 10% | ≤ 5% | `no_plano` |
| ≤ 20% | ≤ 10% | `proximo` |
| acima | acima | `diferente` |

Qualquer campo ausente/zero → `null`.

---

## 11. Coach

Arquivo: `src/coach/coach.service.ts`.

### 11.1 Limites

- Histórico: 20 mensagens.
- Atividades recentes: 10.
- Planos futuros: 3.
- Propostas por resposta: 5.
- Notas por mudança: 300 caracteres.
- Distância: ±25% (quando já há treino).
- Pace: ±10%.
- Treinos de força no chat (F10-T02, entregue): janela de 14 dias atrás a 14 dias à frente da data atual, ordenados por data ASC; no máximo 29 pela unicidade por data.
- Medidas corporais no contexto: último valor por campo + até 20 registros mais recentes (F13-T02, entregue).
- Volume híbrido e Check-in semanal no contexto (F12, planejado): semana atual/avaliada + as 3
  semanas completas anteriores (no máximo 4 semanas), cada uma com volume de corrida, Volume de
  força em Séries, Alerta de excesso e Check-in (nível/nota); no chat, os Treinos de força elegíveis
  para Proposta (hoje até +14 dias, não concluídos) são numerados `[TFn]`, no máximo 15; no Balanço
  parcial, os elegíveis vão de hoje até o fim das 3 semanas seguintes à avaliada.
- Nota livre do Check-in semanal (F12-T01, entregue): teto de 500 caracteres após trim (mesmo
  padrão do motivo de decisão de proposta), validado no DTO/serviço; valor vazio após trim vira
  `null`.

### 11.2 Endpoints

| Rota | Comportamento |
| --- | --- |
| `GET /coach/chat` | Sem `conversationId` lista conversas; com ID retorna mensagens. |
| `POST /coach/chat` | Resposta completa (sem streaming). |
| `DELETE /coach/chat` | Apaga todas as conversas e mensagens do usuário. |
| `POST /coach/chat/stream` | SSE com `token`, `done` e `error`. |
| `POST /coach/messages/:messageId/proposals/:proposalKey/decision` (F12, planejado) | Autenticada; decide uma Proposta de Treino de força da mensagem do próprio atleta (`{ decision: "applied" | "rejected", reason? }`); aplica atomicamente quando `applied` e grava em `coach_messages.decisions`; `404` para mensagem de outro atleta/inexistente, `400 PROPOSAL_DECIDED`/`PROPOSAL_NOT_FOUND` e erros de treino envelhecido (`§11.14`). |

### 11.3 Contexto enviado à IA

1. Data de hoje em pt-BR.
2. Perfil: nível, volume recente, maior corrida, corridas/semana, melhores paces.
3. Idade, FC prevista, últimas 3 semanas e limite por idade.
4. Meta ativa: distância, data, tempo alvo, pace.
5. Plano atual e próximas semanas:
   - Cada sessão futura recebe um número `[N]`.
   - Sessões passadas aparecem como `(passado)` e não podem ser alteradas.
   - Inclui dia, tipo, distância, pace e notas.
6. Próximo longão.
7. Alertas de saúde.
8. **Resumo rico das corridas recentes e Melhores tempos recentes** (`activities/recent-activity-summary.ts`, F07-T04): até 10 corridas (`RUN_SPORTS`) dos últimos 90 dias, da mais recente para a mais antiga, com data local, nome, distância, tempo, pace médio, FC média/máxima, elevação, cadência, esforço relativo (`suffer_score`), resumo das voltas (quantidade e distância/tempo/pace por volta) e a lista de Melhores tempos recentes com origem (`laps`, `corrida_inteira` ou `benchmark`), tempo, pace e data; campos ausentes saem com o marcador `ausente`, nunca zero/leve/favorável. O mesmo objeto `{ corridas, melhoresTemposRecentes }` entra serializado neste contexto, no Insight por corrida, na revisão do plano e no Balanço semanal (`§10`, `§11.9`).
9. **Treinos de força** (F10-T02, entregue): treinos do atleta com data de 14 dias antes a 14 dias depois da data atual (`findForCoach`, máximo 29 pela unicidade por data), ordenados por data ASC, cada um com data, nome, conclusão e exercícios com nome, séries, repetições e carga em kg; lista vazia ou ausente quando não há treinos (a seção não aparece). O coach comenta esses treinos em texto; na F12 (planejado), os treinos de hoje até +14 dias ainda não concluídos ganham número `[TFn]` para Proposta de redução/remoção (`§11.14`), sem criar nem alterar Treino de força diretamente (`§11.4`).
9. **Medidas corporais (F13-T02, entregue):** com Consentimento de medidas corporais e ao menos um registro, um bloco identificado `Medidas corporais (JSON):` com o snapshot do atleta (`current`: último valor e data de cada um dos seis campos; `history`: até 20 registros mais recentes por `date` decrescente, com as seis chaves e `null` quando ausentes). Sem consentimento ou sem registros, o bloco é omitido. `buildContext` é compartilhado por `POST /coach/chat` e `POST /coach/chat/stream`, com `BodyMeasurementsService.getSnapshot(userId)` injetado no `CoachService` (`§5.6`).
10. **Volume híbrido e Check-in semanal (F12, planejado):** bloco com a leitura da semana atual e das 3 semanas completas anteriores, cada uma com `volumeCorrida` (planejado, quando houver plano, e realizado em metros), `volumeForcaSeries` (Séries concluídas), `alertaExcesso` (ativo, motivos e agravante do Check-in) e `checkIn` (nível/nota ou ausente), sempre escopados pelo atleta e calculados por `TrainingVolumeService`. O texto do prompt inclui `TRAINING_VOLUME_RULES` (`§11.14`, `§11.4`), sem tarefa, tier, timeout ou teto novos.

### 11.4 Prompt do sistema

Regras principais:

- Metodologia 80/20.
- Progressão de volume máxima de 10% por semana.
- Nunca inventar dados.
- Responder em pt-BR e markdown.
- Listar apenas sessões futuras ao apresentar o plano.
- Propostas só em bloco `<proposta>`, com até 5 itens.
- Uma sessão por item; swaps precisam incluir a contrapartida.
- Ativar descanso exige tipo, distância e pace.
- Nunca afirmar que aplicou; apenas propor.
- Treinos de força (F10-T02, entregue; ampliado na F12, planejado): quando o contexto trouxer
  treinos de força, pode comentá-los em texto (data, conclusão, exercícios, séries, repetições e
  carga). Na F12 (planejado), pode propor, em bloco `<proposta>` de `kind = "strength_workout_change"`,
  apenas redução de Séries, repetições ou Carga ou remoção de Exercício de treino existente de hoje
  ou do futuro não concluído, nunca criar/aumentar/alterar treino passado ou concluído; as Propostas
  de sessão continuam com o mesmo formato e o teto de 5 é compartilhado.
- Volume híbrido, Check-in e Alerta de excesso (F12, planejado): o texto inclui
  `TRAINING_VOLUME_RULES`, exportada pelo módulo `training-volume` (`§11.14`): ler volume de corrida
  e Volume de força em dois eixos sem converter km em Séries; usar somente os volumes, alertas e
  Check-ins do contexto; não inventar alerta nem excesso sem dados/base; o Alerta de excesso é o
  calculado pelo servidor (não recriar regra); "Pesado"/"Muito pesado" não dispara alerta sozinho,
  mas deve ser considerado e pode motivar Proposta mesmo com volumes dentro dos limites; quando
  houver excesso e o Check-in for "Pesado"/"Muito pesado", citar o Check-in como agravante; lembrar
  que a leitura não substitui avaliação clínica nem o Alerta de saúde.
- Segurança: sem diagnóstico, orientação de emergência em sintomas agudos, respeitar limite por idade.
- **Postura crítica (F07-T04):** usar somente os dados do contexto; questionar pedido ou dado
  incompatível com o resumo rico antes de propor mudança; tratar ausência de FC, esforço relativo ou
  voltas como falta de evidência (nunca esforço leve/favorável); não propor pace, volume ou longão
  acima do demonstrado. O texto compartilhado vive em `src/ai/evidence-rules.ts`
  (`CRITICAL_EVIDENCE_RULES`) e é incluído no prompt do chat e nos prompts de Insight, revisão do
  plano e Balanço semanal (`§12`, `§19.4`).
- **Medidas corporais (F13-T02, entregue):** `BODY_MEASUREMENTS_RULES`, exportada por
  `body-measurements-context.ts`, entra no prompt do chat e no prompt de `generateWeeklyReview`
  (`§12`): usar somente as medidas informadas no contexto, sem inventar valores, estimar composição
  corporal ou completar campos ausentes; não diagnosticar ou classificar por peso, IMC ou medidas
  nem inferir condição de saúde; não prescrever tratamento ou dieta, sendo cauteloso e recomendando
  acompanhamento profissional quando fizer sentido; propor apenas pelos mecanismos existentes de
  proposta, com validação no servidor e decisão do atleta, nunca afirmando que alterou o plano; as
  medidas sozinhas não alteram plano, política de idade, alerta de saúde, analytics ou aderência.

### 11.5 Parsing de propostas

`AiService.splitCoachReply`:

- Regex `<proposta>([\s\S]*?)<\/proposta>`.
- Remove o bloco do texto visível.
- Remove code fences e trailing commas.
- Aceita array ou objeto único.
- Limita a 5 itens (teto compartilhado entre propostas de sessão e, na F12, planejado, de força).
- `malformed = true` se JSON inválido, item sem `session` numérica (ou sem `workout` numérico quando
  `kind = "strength_workout_change"`) ou mais de 5 itens. Na F12 (planejado), o item de força aceita
  `{"kind":"strength_workout_change","workout":N,"changes":{"exercises":[...]},"reason":"..."}` e
  descarta qualquer `session`/`planId`/campos extras; mudança inválida é tratada na validação.

### 11.6 Retentativa silenciosa

Se nenhuma proposta foi aceita e:

- o texto contém termos como `aplicar`, `proposta`, `vou ajustar`; ou
- o modelo gerou bloco malformado; ou
- havia propostas brutas, mas todas foram rejeitadas;

o backend faz uma segunda chamada pedindo **somente** o bloco `<proposta>`, sem alterar o texto já enviado.

### 11.7 Validação

Arquivo: `src/coach/proposal-validation.service.ts` (`ProposalValidationService`), injetável e
exportado pelo `CoachModule`. O método público recebe o `userId`, as propostas brutas do modelo e o
mapa `número → sessionId` montado pelo contexto de quem chama (o chat ou o balanço semanal), e
devolve as propostas validadas e as rejeições. Os dois caminhos usam a mesma regra: o `CoachService`
só delega e não mantém cópia das validações, dos limites de §11.1 nem das mensagens abaixo.

A mensagem do bloco malformado do chat (quando o modelo descreve mudanças sem um bloco válido) é
exportada pelo `ProposalValidationService` e reusada pelo `CoachService` e pelo balanço; ela não muda
de texto.

Códigos de rejeição:

| Código | Motivo |
| --- | --- |
| `INVALID_SESSION` | Sessão não está entre as futuras listadas ou não pertence ao usuário. |
| `PAST_OR_REST` | Sessão já passou; no relato de orientação, também a sessão já concluída, mesmo de hoje. |
| `OUT_OF_RANGE` | Distância/pace fora dos limites. |
| `AGE_CAP` | Distância acima do limite por idade. |
| `EMPTY_CHANGES` | Nenhuma mudança válida; ativação sem distância/pace. |
| `MALFORMED` | Bloco inválido, sessão repetida, item sem número ou `return_session` fora do relato/duplicada. |
| `DAY_COLLISION` | Estado final teria duas sessões no mesmo dia. |
| `NO_REST_DAY` | Não há dia de descanso futuro na semana atual ou na seguinte para a sessão de retorno. |
| `INVALID_WORKOUT` (F12, planejado) | Treino de força fora dos elegíveis listados no contexto ou de outro atleta. |
| `PAST_OR_COMPLETED_WORKOUT` (F12, planejado) | Treino de força já passou ou está concluído. |

Regras adicionais:

- Ativar descanso: distância absoluta até 100 km e pace até 900 s/km; limite por idade continua valendo.
- Desativar treino: distância/pace enviados são ignorados.
- Colisão de dia é avaliada no estado final do plano, não apenas dentro do lote.
- Sessão repetida no mesmo pedido: só a primeira é considerada.
- No relato de orientação (F06), quem chama passa `{ requireOpenSession: true }`; sessão concluída
  vira `PAST_OR_REST` mesmo sendo de hoje. O chat sem relato e o balanço chamam sem o contexto e
  mantêm o comportamento atual.
- No relato, `return_session` também recebe `{ allowReturnSession: true }`; fora do relato vira
  `MALFORMED`. Vale no máximo uma por resposta (a segunda vira `MALFORMED`) e a validação delega ao
  `HealthGuidanceService.buildReturnSessionProposal`, propagando `NO_REST_DAY` e `AGE_CAP` como
  rejeições sem chamar a edição de sessão.
- Lacuna conhecida (pré-existente): quando só a distância é reprovada pela política de idade, a
  proposta hoje é aceita com `changes` vazio e `AGE_CAP` não é emitido. Corrigir a regra é tarefa
  própria; a extração preserva o comportamento atual.
- Propostas de Treino de força (F12, planejado): o mesmo `ProposalValidationService` recebe o mapa
  `número TF → workoutId` dos elegíveis do contexto (chat: hoje até +14 dias, não concluídos; Balanço
  parcial: hoje até 3 semanas seguintes, não concluídos) e aceita no máximo uma por `workoutId`
  (repetida vira `MALFORMED` na segunda). O item só é aceito se o treino existe, pertence ao atleta,
  é de hoje ou futuro e não concluído; `changes.exercises` deve ser uma subsequência ordenada de
  `before.exercises` com o mesmo nome exato e `sets`/`reps`/`loadKg` menores ou iguais, mantendo ao
  menos um Exercício e havendo ao menos uma redução estrita ou remoção. Aumento, Exercício novo,
  renomear/reordenar ou remover todos vira `OUT_OF_RANGE`; sem redução/remoção, `EMPTY_CHANGES`;
  treino já concluído/passado vira `PAST_OR_COMPLETED_WORKOUT`; fora do mapa ou de outro atleta,
  `INVALID_WORKOUT`. O `before`/`changes` validados entram na Proposta com a `key` canônica de
  `{ kind, workoutId, changes, generatedAt }` e a decisão revalida o estado atual contra `before`
  (`§11.14`). No Balanço `final`, o contexto não oferece alvos de força e o serviço não persiste
  proposta desse tipo mesmo que o modelo devolva uma.

### 11.8 Streaming

`CoachController.streamMessage`:

- Define headers `text/event-stream`, `no-cache`, `keep-alive`.
- `token` → `{ token }`.
- `done` → `{ conversationId, message, proposal, proposals, rejections }`.
- `error` → mensagem genérica.
- `res.end()` no `finally`.

No frontend, `streamCoachMessage` lê o body via `ReadableStream`, separa frames por `\n\n` e faz o parse de `event:`/`data:`.

Quando a resposta vem de um fornecedor que não o principal (DeepSeek ou OpenAI) e é a primeira de um
episódio de falha, o `CoachService` acrescenta ao final do texto a linha fixa em pt-BR de aviso de
instabilidade. A linha é gravada junto com a mensagem e chega em `message.content` no `done`; não há
campo nem evento novo. O aviso aparece uma vez por atleta por episódio, não se repete nas mensagens
seguintes e é apagado quando o principal (OpenCode Go) volta a atender um chat. Se todos os
fornecedores falharem, a mensagem de erro em pt-BR não recebe o aviso.

### 11.9 Balanço semanal

Artefato: `weekly_reviews` (§4.1), uma linha por plano (`planId` único), com `weekStart` copiado do
plano. O balanço não é mensagem do chat e não altera sessão: texto, métricas e conquista citada são
conteúdo derivado; qualquer mudança de plano continua exigindo a edição do atleta (`LLD §8.8`,
ADR-0002).

Plano vigente. É o plano da meta `active` mais recente (`createdAt DESC`): só planos cujo `goalId` é
o dessa meta resolvem balanço. Plano com `goalId` nulo, de meta antiga ou inativa, de outro atleta
ou quando não há meta ativa fica oculto: não resolve a semana, não dispara geração nem erro, não entra
em `latest` e não participa do hash nem das propostas das semanas seguintes. Os planos órfãos já
existentes permanecem no banco sem limpeza nesta entrega.

`GET /weekly-reviews?weekStart=`:

- autenticada; o usuário vem de `AuthSessionService.resolveUserId(req)` e o plano é buscado por
  `userId` + `weekStart` cujo `goalId` é o da meta ativa; semana sem plano do plano vigente devolve
  `state = "no_plan"` e `review = null`, sem chamar a IA nem erro;
- `weekStart` aceita `YYYY-MM-DD` ou ISO completo; a data é lida no calendário local do servidor,
  precisa ser segunda-feira e é normalizada para 00:00 local em `toISOString()`, o mesmo formato de
  `training_plans.weekStart`; ausente, inválida ou não segunda → `400 INVALID_WEEK`;
- a resposta é `{ weekStart, state, anchor, review }`; `state` é derivado e `review` traz `id`,
  `weekStart`, `status`, `generatedAt`, `finalizedAt`, `content`, `metrics`, `proposals`,
  `decisions` e `lateActivities` e, na F12 (planejado), `checkIn` e `excessAlert`, com `null` ou
  lista vazia enquanto a parte correspondente não existe; `metrics` inclui `strengthVolumeSets` na
  F12;
- responde sem esperar a IA; quando dispara uma geração, a revisão é gravada `pending` antes da
  chamada e as leituras seguintes devolvem o mesmo `id`.

`POST /weekly-reviews/generate`:

- autenticada; o usuário vem de `AuthSessionService.resolveUserId(req)` e o plano é buscado por
  `userId` + `weekStart` cujo `goalId` é o da meta ativa, como no `GET`;
- o corpo é `{ weekStart }`, com a mesma leitura de data do `GET`; ausente, inválida ou não segunda →
  `400 INVALID_WEEK`;
- semana sem plano do plano vigente → `400 NO_PLAN`, sem chamar a IA; semana futura do plano vigente
  → `200` com `state = "not_started"` e sem gerar; revisão `final` → `200` com a revisão final, sem
  chamar a IA;
- nos demais casos usa a mesma linha do plano (cria `pending` se não existir), grava `pending` antes
  da chamada e dispara a geração em background; a resposta é a mesma forma do `GET`, com `200`;
- o pedido explícito dispensa a âncora, mas não a semana começada, e nunca cria uma segunda revisão.

`GET /weekly-reviews/latest`:

- autenticada; o usuário vem de `AuthSessionService.resolveUserId(req)` e não há parâmetro de
  entrada;
- resolve a semana atual (segunda a domingo, horário local do servidor) e faz a mesma leitura do
  `GET` por semana para ela, inclusive o disparo em background quando elegível e ela tem plano do
  plano vigente; `currentWeek` traz `{ weekStart, hasPlan, state }`, com `state` derivado igual ao
  daquela semana e `hasPlan` verdadeiro só quando existe plano do plano vigente;
- `review` é a revisão da semana atual quando ela existe e o plano é do plano vigente; senão, a
  revisão persistida de maior `weekStart` entre planos do plano vigente; senão, `null`. Revisões de
  planos fora do plano vigente são ignoradas. `weekStart` é a semana da revisão devolvida ou `null`;
- a resposta é `{ review, weekStart, currentWeek }`, com `review` na mesma forma interna do `GET`
  por semana, e responde `200` sem esperar a IA; não tem erro de entrada além do `401` de sessão
  ausente, e a montagem da revisão mais recente mantém o `404` de integridade da visão.

Estados derivados: `no_plan`, `not_started`, `waiting_anchor`, `pending`, `partial`, `final` e
`failed`. Sem plano, `no_plan` tem precedência mesmo em semana futura; com plano e semana futura,
`not_started`; `waiting_anchor` quando a semana começou, a âncora não foi cumprida e não há revisão;
`final` quando a semana terminou e a revisão foi finalizada. `no_plan`, `not_started` e
`waiting_anchor` não chamam a IA; `no_plan` e `not_started` não são persistidos.

Âncora: a sessão `race` da semana, quando existe; senão a `long_run`. Cumprida é `completed = true`
por pareamento (`LLD §8.9`). Sem `race` nem `long_run`, a âncora não existe.

Geração na leitura: com plano, semana começada e âncora cumprida (ou semana já encerrada), o service
cria a linha `pending` quando não existe revisão e dispara `generateWeeklyReview` sem `await`. A chave
`weekly-review:attempt:<planId>` (`SET NX`, 60 s, §16) impede duas gerações simultâneas; com o Redis
fora, a geração segue sem trava. Sucesso grava `content`, `generatedAt` e `inputHash` e deixa a
revisão `partial` ou `final` (abaixo); `null` (sem fornecedor ou parsing inválido) ou exceção gravam
`failed` e a leitura segue. A mensagem em pt-BR do estado `failed` é fixa e derivada do estado na
resposta, não persistida.

Ciclo de vida. A revisão já existente é atualizada na leitura quando:

- o **hash de insumo** difere do `inputHash` gravado e a revisão ainda não é `final`. O hash é
  calculado em toda leitura pela função pura usada na geração, sobre plano, sessões, atividades de
  corrida da semana, meta, perfil, conquistas, Medidas corporais (quando há snapshot; F13-T02,
  entregue) e até **três semanas seguintes** à avaliada; duas leituras com o mesmo insumo não
  chamam a IA de novo. Atividade, pareamento, edição de sessão, ajuste de volume, meta, perfil,
  Medida corporal ou semana seguinte mudam o hash;
- a semana terminou (`now >= weekEnd`) e a revisão ainda não é `final`: a primeira leitura depois do
  domingo regenera uma vez para produzir o texto final;
- a revisão está `failed` e passaram 60 s desde a última tentativa. A chave
  `weekly-review:attempt:<planId>` arbitra a nova tentativa; dentro da janela, a leitura mantém
  `failed` sem chamar a IA.

Em uma atualização, a linha vai para `pending` antes da chamada e mantém `content`, `proposals` e
`decisions` anteriores até a geração terminar. A revisão nunca regride de `final` para `partial`:
desfazer a âncora ou editar a semana não faz uma revisão existente sumir nem voltar a
`waiting_anchor`; ela só atualiza. Os estados `no_plan`, `not_started` e `waiting_anchor` continuam
sem chamar a IA.

Finalização. Quando a geração acontece com a semana encerrada, a revisão é gravada `final`,
`finalizedAt` recebe o instante da primeira finalização e `includedActivityIds` recebe o retrato das
atividades de corrida da semana. Depois disso, texto, propostas e decisões não mudam e as leituras
seguintes não chamam a IA. As métricas continuam recalculadas a cada leitura a partir do banco;
atividade que chegou depois do retrato entra nos números e em `lateActivities` (`{ count, note }`,
com a nota em pt-BR), sem alterar `content`, `proposals` ou `decisions`. Sem `finalizedAt` ou sem
atividade fora do retrato, `lateActivities` é `null`.

Métricas. Calculadas em toda leitura por construtor puro, a partir do banco, nunca persistidas:

| Métrica | Regra |
| --- | --- |
| Planejado e realizado | Volume planejado da soma das sessões não-descanso (metros) e realizado das atividades de corrida (`RUN_SPORTS`) com `start_date` em `[weekStart, weekEnd)`; `rest` não entra. |
| Volume de força (F12, planejado) | `strengthVolumeSets`: soma de `sets` dos exercícios de Treinos de força `completed` com data local em `[weekStart, weekEnd)`; treino não concluído fica fora e não altera o volume de corrida. |
| Sessões (Aderência) | `plannedSessions` e `completedSessions` contam sessões não-descanso e, na F10-T02 (entregue), os Treinos de força com data local na semana `[weekStart, weekEnd)` do Plano vigente (`plannedSessions` soma cada treino; `completedSessions` soma cada `completed`). `rest` e Treino de força não se completam entre si; `noRunSessions` continua considerando só sessões de corrida. |
| Longão e qualidade | Sessão `long_run` e sessões `interval`/`tempo`/`fartlek`, mais `benchmark` como qualidade: `done` quando `completed` e a aderência de `assessAdherence` é `no_plano`/`proximo`, `swapped` quando `diferente`, `missed` quando não concluída com a semana encerrada e `pending` enquanto a semana está aberta. Aderência ausente ou zero em sessão concluída conta como `done`. |
| Pace | Razão entre tempo e distância das sessões pareadas, ponderada por km; `planned` usa a distância planejada e `actual` a realizada. `null` sem sessão pareada. |
| Atividades extras | Corridas da semana sem vínculo com sessão; entram no volume realizado e são contadas à parte. |
| Semana vazia / sem corrida | `noRuns` quando não há atividade de corrida na janela; `noRunSessions` quando o plano não tem sessão de corrida. |
| Conquista | `AchievementsService` filtrado por `earnedDate`/`achievedAt` dentro da janela; a lista é montada pelo servidor e não depende da prosa do modelo. |

Contexto e prompt. `weekly-review-context.ts` é puro e monta, a partir de plano, sessões,
atividades, meta, perfil (`AthleteProfileService`), política de idade, alertas de saúde
(`HealthAlertsService`), conquistas da semana, métricas, o mesmo resumo rico das corridas
recentes/Melhores tempos recentes dos demais contextos (`§11.3`,
`activities/recent-activity-summary.ts`, F07-T04) e o snapshot de Medidas corporais
(`BodyMeasurementsService.getSnapshot`, F13-T02, entregue), o JSON enviado ao modelo e o hash
determinístico do insumo (mesma entrada em qualquer ordem → mesmo hash). Na F12 (planejado), o
contexto ganha `volumeSemanal` (semana avaliada + 3 semanas completas anteriores: corrida
planejada/realizada, Volume de força em Séries, Alerta de excesso com motivos/agravante e Check-in
da semana avaliada) e o hash passa a cobrir o Check-in semanal da semana avaliada e o resumo das 3
semanas anteriores usado pelo alerta; a visão do Balanço ganha `review.metrics.strengthVolumeSets`,
`review.checkIn` e `review.excessAlert` (recalculados na leitura, nunca persistidos) e o prompt
inclui `TRAINING_VOLUME_RULES` (`§11.14`). `WeeklyReviewsService` busca
as corridas recentes (`RUN_SPORTS`, 90 dias, até 10), monta o resumo com o perfil da Meta ativa,
injeta `BodyMeasurementsService` e coleta o snapshot no `collectInput`, passando
`recentActivitySummary` ao contexto (`resumoRicoDeCorridasRecentes`) e ao hash, e
`bodyMeasurements` ao `WeeklyReviewContextInput` e ao `WeeklyReviewHashInput`. No JSON do contexto
o snapshot sai como `medidasCorporais` (snapshot ou `null`); o hash cobre exatamente o snapshot
enviado (current + últimos 20, normalizados por `date` decrescente no contexto e no hash), é
estável para o mesmo snapshot e muda quando `current` ou os últimos 20 mudam; sem snapshot a chave
`bodyMeasurements` é omitida do hash para preservar o hash dos casos existentes. Mudar uma medida
muda o hash e regera a revisão `partial` na leitura sob o hash e a trava existentes; uma revisão
`final` não é regerada (`§11.9`, F07-T04). O prompt de `generateWeeklyReview` inclui
`BODY_MEASUREMENTS_RULES` (`§11.4`, F13-T02, entregue). A tarefa
`weekly_review` (`§12`) usa tier premium (§12.1), temperatura 0.2, timeout 45 s e teto de 2.000
tokens. O parser exige `overview`, `wentWell[]`, `toImprove[]` e `goalLink`; saída inválida vira
`failed`. O prompt proíbe diagnóstico, pede para reconhecer o que foi cumprido ou superado, citar a
conquista quando o contexto trouxer, dizer que não houve corrida quando `noRuns` e que não havia o
que comparar quando `noRunSessions`.
`activities/recent-activity-summary.ts`, F07-T04), o JSON enviado ao modelo e o hash determinístico
do insumo (mesma entrada em qualquer ordem → mesmo hash). `WeeklyReviewsService` busca as corridas
recentes (`RUN_SPORTS`, 90 dias, até 10), monta o resumo com o perfil da Meta ativa e passa
`recentActivitySummary` tanto ao contexto (`resumoRicoDeCorridasRecentes`) quanto ao hash; o hash
muda quando o resumo muda, mas uma revisão `final` não é regerada (`§11.9`, F07-T04). Na F10-T02
(entregue), `WeeklyReviewsService` busca os Treinos de força da janela local `[weekStart, weekEnd)`
por `StrengthWorkoutsService.findInDateRange` (segunda a domingo) e o contexto recebe
`strengthWorkouts`, convertidos em `treinosDeForca` sempre presente (ordenado por data ASC; data,
nome, `concluido` e exercícios por `position` ASC com nome, séries, repetições e carga em kg), e
`buildWeeklyReviewInputHash` inclui esses treinos da janela com `posicao` no insumo interno; mudar,
concluir, editar (inclusive reordenar exercícios) ou excluir um treino da semana aberta muda o hash
e regenera o texto `partial` na próxima leitura, enquanto o balanço `final` mantém texto e propostas
congelados e apenas recalcula as métricas na leitura. A
tarefa `weekly_review`
(§12) usa tier premium (§12.1), temperatura 0.2, timeout 45 s e teto de 2.000 tokens. O parser exige
`overview`, `wentWell[]`, `toImprove[]` e `goalLink`; saída inválida vira `failed`. O prompt proíbe
diagnóstico, pede para reconhecer o que foi cumprido ou superado, citar a conquista quando o contexto
trouxer, dizer que não houve corrida quando `noRuns` e que não havia o que comparar quando
`noRunSessions`; na F10-T02 (entregue), explica que `sessoesPlanejadas`/`sessoesConcluidas` incluem
os Treinos de força da semana e instrui que `treinosDeForca` é contexto para comentário em texto,
sem criar, alterar ou propor treino de força, e que as Propostas continuam valendo só para Sessões
de corrida.

Propostas. O contexto inclui `proximasSemanas`, com as sessões futuras das até três semanas
seguintes à avaliada numeradas em ordem de `weekStart` e `dayOrder`. A semana avaliada, as semanas
anteriores e os dias já passados não recebem número. O descanso entra numerado para ativação; uma
mudança de dia/notas que não o ative segue a mesma validação do chat e pode ser aceita. A proposta
que transforma um treino em descanso numera o treino, não o descanso resultante. O prompt pede
`proposals[]` na mesma saída JSON do texto, com o formato do
bloco `<proposta>` (até 5 itens, uma sessão por item, `type`/`plannedDistance`/`plannedPace`/`day`/
`notes` e `reason`). O parser reusa `sanitizeChanges` e `parseProposalItem`, limita a
`MAX_COACH_PROPOSALS` e separa as propostas malformadas do texto válido. O service chama
`ProposalValidationService.validateProposals(userId, raw, mapa número → sessionId)` (§11.7); a
proposta aceita ganha `key`, `planId` e `weekStart` de destino e entra em `proposals`; a recusada é
descartada e registrada no log com o código e a mensagem do chat, sem campo de rejeição na resposta.
Se o parser marcar o bloco como malformado, o service registra a rejeição `MALFORMED` com a mensagem
compartilhada de §11.7 e não persiste proposta alguma daquele bloco.
A `key` é os 12 primeiros caracteres hexadecimais do SHA-256 canônico de `{ sessionId, changes,
generatedAt }`, segura para a URL e estável enquanto aquela geração existir. A geração substitui
`proposals`; uma revisão `final` mantém as propostas congeladas.

Na F12 (planejado), o contexto do Balanço `partial` inclui, só quando `review.excessAlert` está
ativo **ou** o Check-in da semana é `pesado`/`muito_pesado`, os Treinos de força elegíveis
(hoje até o fim das 3 semanas seguintes à avaliada, `completed = false`) numerados `[TFn]`; o
prompt pode propor `strength_workout_change` nesses alvos, no mesmo bloco de até 5 propostas
compartilhado com as de sessão. A validação passa pelo `ProposalValidationService` com o mapa
`TF → workoutId`; a proposta aceita entra em `proposals` com `kind = "strength_workout_change"`,
`workoutId`, `date`, `before`, `changes`, `reason` e `key` de `{ kind, workoutId, changes,
generatedAt }` (12 hex do SHA-256 canônico). Quando a geração acontece com a semana encerrada
(`final`) ou sem alerta ativo e sem Check-in pesado/muito pesado, o contexto não oferece alvos de
força e propostas desse tipo não são persistidas; propostas de força já persistidas no `partial`
permanecem em `proposals` no `final` e continuam aplicáveis ou rejeitáveis. As propostas de sessão
mantêm o comportamento da F05.

Decisões. `POST /weekly-reviews/:reviewId/proposals/:proposalKey/decision`:

- autenticada; revisão buscada por `id` + `userId`, com `404` para revisão inexistente, malformada ou
  de outro atleta;
- o corpo é `{ decision: "applied" | "rejected", reason?: string }`; `decision` é obrigatório e
  `reason` é limitado a 500 caracteres, validado por DTO;
- chave já presente em `decisions` → `400 PROPOSAL_DECIDED`; chave fora de `proposals` →
  `400 PROPOSAL_NOT_FOUND`;
- a decisão é anexada a `decisions` como `{ proposalKey, sessionId, planId, weekStart, changes,
  decision, reason: { proposal, athlete? }, decidedAt }`; o motivo da proposta vem do retrato e o do
  atleta só existe quando ele escreve;
- a resposta é a mesma visão do `GET` (`{ weekStart, state, anchor, review }`), montada sem disparar
  geração; `proposals` e o plano não mudam;
- na F12 (planejado), para proposta com `kind = "strength_workout_change"`, a decisão `applied`
  revalida o Treino de força contra `before` (existente, do atleta, hoje/futuro, não concluído e
  inalterado), aplica a redução/remoção e anexa a decisão à mesma transação, ou lança o erro de
  regra (`STRENGTH_WORKOUT_NOT_FOUND`, `STRENGTH_WORKOUT_CHANGED`, `STRENGTH_WORKOUT_COMPLETED`,
  `STRENGTH_WORKOUT_PAST`, com mensagem pt-BR e nada alterado); `rejected` só anexa a decisão com
  motivo opcional. Decisão de proposta de sessão continua como abaixo; a decisão de força grava
  `{ proposalKey, kind, workoutId, before, changes, decision, reason: { proposal, athlete? },
  decidedAt }`;
- a revisão `final` continua aceitando decisão; `pending` e `failed` mantêm as propostas anteriores
  visíveis, mas o cartão só oferece ação em `partial` e `final`;
- a geração nunca escreve `decisions`, então o histórico append-only sobrevive à atualização das
  propostas. Aplicar uma proposta de sessão é uma sequência do cliente:
  `PUT /training-plans/:planId/sessions/:sessionId` (§8.8) e, só no sucesso, a decisão `applied`. O
  servidor da decisão de sessão não altera sessão; a falha da segunda chamada deixa o plano
  alterado sem histórico (§20). Aplicar uma proposta de força é uma única chamada no servidor
  (`§11.14`).

Exclusão da meta. `DELETE /goals/:id` remove, na mesma transação, a meta e todos os planos com
aquele `goalId` (passados e futuros); sessões e revisões (conteúdo, propostas e decisões) saem em
cascata do plano pelas FKs existentes (`§4.1`, `§4.2`, `§9`). Depois da exclusão,
`GET /training-plans`, `GET /training-plans/by-week`, `GET /weekly-reviews?weekStart=`,
`GET /weekly-reviews/latest` e a decisão de proposta não devolvem mais dados daquelas semanas;
revisão removida responde `404` na decisão e semana sem plano responde `no_plan`. Uma geração em
background em andamento confere a revisão existente antes de gravar e não recria revisão para plano
removido.

### 11.10 Relato de desconforto e risco (F06)

- **Entregue (T01).** O relato é uma mensagem da conversa do coach; o alerta de orientação abre
  `/coach/chat?report=discomfort` com o campo pré-preenchido. Não há formulário nem rota de relato.
- **Entregue (T01).** `HealthGuidanceService` mantém **um** relato não fechado por conversa
  (`discomfort_reports`), com `userId`, `conversationId`, `status`, `risk`, vínculos de
  mensagem/sessão e decisões. O texto fica em `coach_messages`; a tabela não duplica o relato. O
  relato nasce `guidance` com `risk` nulo quando a mensagem tem sinal de saúde (o padrão
  `HEALTH_SIGNAL_PATTERN` inclui “desconforto”); a mensagem seguinte continua o relato aberto.
- **Entregue (T01).** Enquanto o relato ativo tem `risk` nulo, o `CoachService` não valida, não
  persiste e não tenta de novo propostas de plano; a resposta em texto continua. `DELETE /coach/chat`
  apaga a conversa, as mensagens e o relato em cascata; não há retenção própria.
- **Entregue (T02).** A classificação usa a tarefa `health_guidance` (§12), com `emergency`,
  `professional` e `self_care`; falha, timeout, saída inválida ou dúvida → `professional`. O enum
  `HealthRisk` (`self_care` < `professional` < `emergency`), o guard e o `maxRisk` vivem em
  `health-guidance/health-risk.ts`. Cada mensagem do relato aberto é classificada pelo
  `HealthGuidanceService.classifyReport`, antes do `coach_reply`: o contexto é montado por
  `health-risk-context.ts` (mensagem, últimas 6 mensagens da conversa e treino de referência, em
  JSON) e o risco persistido é o **maior** já observado.
- **Entregue (T02).** `professional` e `emergency` fecham o relato em `guidance` na mesma gravação do
  risco; `self_care` mantém `guidance`. `awaiting_return` e `awaiting_follow_up` não são tocados por
  esta transição (§11.12). `allowsPlanProposals` centraliza a supressão: propostas só existem para
  relato ausente ou `self_care`; relato com `risk` nulo continua bloqueando.
- **Entregue (T02).** O `coach_reply` recebe, antes do contexto, o bloco fixo de
  `health-guidance-prompt.ts`: emergência (parar, não continuar, procurar atendimento de emergência),
  avaliação (procurar ajuda profissional antes de voltar a treinar) e cuidado leve (pode propor
  ajuste, sem diagnóstico, prescrição ou tratamento). Fora de `self_care`, o `CoachService` não
  valida, não persiste, não retenta e não anexa o aviso local de “nenhuma mudança”; o texto da
  orientação continua na resposta.
- **Entregue (T03).** O leve permanece em `guidance` e recebe propostas de sessão decoradas com
  `kind`, `key` e `reportId`; as decisões persistidas entram no relato (§11.11). A sessão de retorno
  entra na T04 (§8.14 e §11.12); o follow-up entra na T05 (§11.12); o congelamento entra na T06
  (§8.13 e §11.11).

### 11.11 Propostas de orientação e decisões (F06)

- **Entregue (T03).** Cada proposta do relato nasce na mensagem do coach com `kind`, `key` e
  `reportId`, além de `session`, `sessionId`, `planId`, `before`, `changes` e `reason`. A `key` é 12
  hex do SHA-256 canônico de `{ reportId, kind, sessionId, changes, generatedAt }` (chaves do objeto
  ordenadas antes de serializar); `generatedAt` é o instante único da resposta e não é exposto. A
  decoração vive em `health-guidance/guidance-proposal.ts` e só acontece para relato `self_care` com
  proposta validada, depois da retentativa e antes de gravar a mensagem. O chat sem relato continua
  devolvendo e persistindo a proposta sem esses campos.
- **Entregue (T03).** O relato aponta para a última mensagem com propostas vigentes por
  `guidanceMessageId`; a mensagem precisa pertencer à conversa do relato. Proposta de mensagem antiga
  que não recebeu decisão devolve `PROPOSAL_NOT_FOUND`.
- **Entregue (T03).** `GET /health-guidance/reports?conversationId=` valida o UUID no serviço
  (`400 INVALID_CONVERSATION`) e lista `{ userId, conversationId }` por `createdAt` crescente;
  conversa inexistente ou de outro atleta devolve `[]`. A view devolve as colunas do §5.1 da spec,
  `decisions ?? []` e `question` fixo só em `awaiting_follow_up` (T05).
- **Entregue (T03).** `POST /health-guidance/reports/:reportId/proposals/:proposalKey/decision`
  recebe `{ decision: "applied" | "rejected", reason? }` (500 caracteres), escopa o relato por
  `{ id, userId }` e anexa a decisão com a linha travada (`pessimistic_write`), como o balanço
  (§11.9). `applied` de `session_change` chama a edição de sessão (§8.8) antes de gravar e uma recusa
  de regra (`AGE_POLICY`, `DAY_COLLISION` etc.) sobe sem alterar o plano nem anexar decisão;
  `rejected` não toca no plano. Chave já decidida → `PROPOSAL_DECIDED`; chave fora da mensagem
  vigente, sessão removida ou relato que deixou de permitir ajustes → `PROPOSAL_NOT_FOUND`; relato
  inexistente, malformado ou de outro atleta → `404` com “Relato não encontrado.”.
- **Entregue (T03).** A decisão guarda `{ proposalKey, kind, decision, changes, reason: {
  proposal, athlete? }, decidedAt }`, é append-only e sobrevive a novas mensagens de orientação; a
  T03 entrega só `session_change` com a validação do §11.7 (sessão concluída vira `PAST_OR_REST`).
- **Entregue (T04).** `return_session` (§8.14) usa a mesma forma e a mesma rota de decisão: item
  `{ kind, key, reportId, planId, sessionId, before, changes, reason }` sem `session`, com `before`
  de descanso e `changes` de `recovery`. O parser de `<proposta>` aceita
  `{"kind":"return_session","reason":"..."}` sem `session`/`changes` e descarta dia, distância e pace
  enviados pelo modelo; o balanço semanal recusa o tipo. `ProposalValidationService` aceita só no
  relato, no máximo uma por resposta, delega ao `HealthGuidanceService.buildReturnSessionProposal` e
  propaga `NO_REST_DAY`/`AGE_CAP` no array `rejections`; a decoração preserva o `kind` e usa a mesma
  chave canônica. O bloco de cuidado leve e a retentativa do relato instruem o formato.
- **Entregue (T06).** `progression_freeze` (§8.13) usa a mesma forma e a mesma rota de decisão, com
  no máximo uma por resposta, dentro do limite de 5. O item é
  `{ kind, key, reportId, before: { weeks }, changes: { weeks }, reason }`, sem `session`,
  `sessionId` nem `planId`; `before`/`changes` trazem `{ weekStart, plannedKm }` em metros, com
  `changes` já considerando os pisos. A `key` é 12 hex do SHA-256 canônico de
  `{ reportId, kind, weeks, changes, generatedAt }`, com `weeks` igual a `changes.weeks`. O parser
  de `<proposta>` aceita `{"kind":"progression_freeze","reason":"..."}` sem sessão e descarta
  semana, volume, dia, distância e pace enviados pelo modelo; o balanço semanal continua recusando
  o tipo. `ProposalValidationService` aceita só com `allowProgressionFreeze` (relato em `guidance`),
  no máximo uma por resposta, delega ao `HealthGuidanceService.buildProgressionFreezeProposal` e
  propaga `NO_FUTURE_WEEK` no array `rejections` com `session: null`. Aplicar resolve a base da
  semana do relato com `getWeekVolumeBaseline`, chama `freezeProgression` com o motivo da proposta e
  só no sucesso anexa `applied` de `kind = progression_freeze` com o retrato `changes` retornado; o
  status do relato continua `guidance`. Rejeitar não chama a operação de plano, e relato fora de
  `guidance` devolve `PROPOSAL_NOT_FOUND`.
- O balanço semanal continua só com `session_change`; `generateWeeklyReview` não oferece os tipos
  novos.

### 11.12 Sessão de retorno e acompanhamento (F06)

- **Entregue (T04).** Aplicar `return_session` chama
  `TrainingPlansService.updateSession(planId, sessionId, userId, changes)`, no mesmo dia do descanso,
  com `type = recovery`, 3 km, o pace calculado e a nota curta; só no sucesso grava
  `returnSessionId = sessionId`, muda o status de `guidance` para `awaiting_return` e anexa a decisão
  `applied` de `kind = return_session`. Recusa da edição mantém plano, status, vínculo e decisões;
  `rejected` não chama a edição e mantém o relato em `guidance`; proposta de retorno aplicada com
  relato fora de `guidance` devolve `PROPOSAL_NOT_FOUND`.
- **Entregue (T04).** `listReports` reavalia relatos `awaiting_return` escopados por `userId`: se
  `returnSessionId` é nulo, a sessão não existe no plano do atleta ou virou `rest`, grava
  `status = closed` sem criar pergunta; uma sessão `recovery` mantém `awaiting_return`.
- **Entregue (T05).** Quando a sessão é concluída pelo pareamento (§8.9), a primeira leitura da
  conversa (`GET /health-guidance/reports?conversationId=`) ou do plano
  (`GET /health-guidance/reports/active`) promove o relato `awaiting_return` para
  `awaiting_follow_up`, grava **uma** mensagem fixa do coach em pt-BR perguntando como o atleta se
  sentiu e preenche `followUpMessageId` e `followUpAskedAt`. A chave
  `health-guidance:follow-up:<reportId>` (`SET NX`, 60 s, §16) e esses campos impedem duplicidade. A
  view devolve o texto fixo em `question` só nesse estado; `GET /health-guidance/reports/active`
  devolve o relato não fechado mais recente ou `null`, sem criar relato. Sem resposta, nenhuma nova
  pergunta é criada e o plano fica como estava.
- **Entregue (T05).** A pergunta aparece na conversa e no ponto da sessão concluída pelo componente
  `return-session-card`; o link abre `/coach/chat?conversationId=<conversationId>`. Não há push. Sem
  resposta, não há repetição e o alerta de orientação continua disponível.
- **Entregue (T05).** A resposta é a próxima mensagem enquanto o relato está `awaiting_follow_up`;
  recalcula o risco (maior observado), fecha o relato em `closed` com `followUpAnsweredAt` e
  recomenda retomar o plano, ajustar de novo ou procurar ajuda conforme o relato, sem repetir a
  pergunta. Se a resposta piorar ou pedir urgência, não há proposta de novo treino; se indicar
  melhora, pode propor uma `session_change`, e `return_session` não é aceita nessa resposta
  (`allowReturnSession` só vale para relato em `guidance`).

### 11.13 Novidade do coach e atalho flutuante (F09)

Módulo `coach-updates` (`src/coach-updates`), independente de IA, com controller, service, DTOs,
helper puro de versão e a entidade `coach_update_marks` (§4.1). Não altera Balanço semanal, Insight,
plano, propostas ou chat: só lê o que está visível e grava o que o atleta viu.

Rotas (autenticadas por `AuthSessionService.resolveUserId(req)`, escopadas por usuário, `§19.1`):

| Rota | Corpo/query | Resposta | Regras |
| --- | --- | --- | --- |
| `GET /coach/updates` | — | `{ hasUnread: boolean }` | No primeiro acesso bem-sucedido (`users.coachShortcutStartedAt` nulo), grava o instante, cria mark baseline para cada conteúdo elegível com a versão atual e responde `hasUnread: false`. Depois compara as versões atuais elegíveis com os marks do usuário: há novidade se algum conteúdo não tem mark ou tem versão diferente. |
| `POST /coach/updates/seen` | `{ items: [{ kind: "weekly_review" \| "insight", contentId: uuid }] }` (`ArrayMinSize(1)`, itens validados por DTO) | `{ hasUnread: boolean }` | Inicializa o corte como no `GET` se necessário; para cada item que corresponde a conteúdo elegível do próprio usuário, faz upsert do mark `(userId, kind, contentId)` com a versão atual; item de outro atleta, inexistente, oculto ou não elegível é ignorado. Responde a novidade restante após as marcações. |

Conteúdo elegível e versão:

- **Balanço semanal**: revisão do usuário com `content` não nulo ligada a um plano do **plano
  vigente** (meta `active` mais recente do usuário, pelo `goalId` do plano), mesmo em semana passada.
  Revisões de plano órfão, de meta antiga/inativa ou de outro atleta não entram. A versão é o
  SHA-256 canônico (mesma canonicalização de `weekly-review-context`) de `{ final, content, metrics,
  proposals, lateActivities, excessAlert, checkIn }` na F12 (planejado), onde `final = status ===
  "final"` e `metrics`/`lateActivities`/`excessAlert`/`checkIn` são recalculados agora com os
  construtores de `weekly-review-context`/`training-volume` (`§11.9`, `§11.14`) e o relógio do
  servidor. Decisões do atleta, `generatedAt`, `finalizedAt`, `id` e a diferença entre `pending`,
  `partial` e `failed` com conteúdo anterior não entram na versão; `pending`/`failed` sem conteúdo
  não são elegíveis. Sem o bloco novo (casos existentes), a chave `excessAlert`/`checkIn` é omitida
  para preservar o hash dos casos anteriores.
- **Insight**: insight com `status = "completed"` e conteúdo parseado não nulo, cuja atividade
  pertence ao usuário (`activity.user.id = userId`). A versão é o SHA-256 canônico do conteúdo
  parseado; `pending`, `failed`, conteúdo vazio/ inválido e insight de outro atleta não entram.
  Regerar o mesmo conteúdo mantém a versão; conteúdo diferente cria versão nova.
- O cálculo é somente leitura para o conteúdo e não chama IA nem dispara geração. O baseline do
  primeiro acesso grava marks para todos os elegíveis existentes naquele instante; qualquer conteúdo
  criado ou cuja versão mude depois do corte fica sem mark correspondente ou com versão diferente e
  acende o indicador único.
- `GET` e `POST` não dependem de Redis nem de cron; erro de banco propaga e o frontend trata como
  indisponibilidade (indicador oculto, avatar navegável).

**As-built.** `CoachUpdatesModule` importa `SessionModule` e registra os repositórios de
`CoachUpdateMark`, `User`, `WeeklyReview`, `TrainingPlan`, `Activity`, `Goal` e `Insight`; não
importa `AiModule`. `CoachUpdatesService.getUpdates(userId, now?)` e
`markSeen(userId, items, now?)` coletam os snapshots elegíveis uma vez por chamada com o mesmo
`now`, usando `findActiveGoal`/`planBelongsToActiveGoal`/`resolveWeeklyReviewWindow`, os
construtores puros de `weekly-review-context` (com `canonicalize` exportada) em
`coach-update-version.ts` e `parseActivityInsight` apenas para ler o conteúdo salvo do Insight. Os
marks são gravados por `upsert` na chave `(userId, kind, contentId)`, e a coluna
`users.coachShortcutStartedAt` é gravada depois do baseline do primeiro acesso. O
`CoachUpdatesController` resolve o atleta por `AuthSessionService.resolveUserId(req)`, valida
`MarkCoachUpdatesSeenDto` (`items` com pelo menos um elemento, `kind` no enum e `contentId` UUID)
e responde `{ hasUnread }` nas duas rotas.

### 11.14 Volume híbrido, Check-in semanal e Alerta de excesso (F12-T01, backend entregue; demais tarefas planejadas)

Módulo `src/training-volume/` (F12-T01, entregue): entidade `WeeklyCheckIn` (`weekly_checkins`,
`§4.1`), `TrainingVolumeService`, `TrainingVolumeController`, DTOs
`GetWeeklyVolumeDto`/`PutWeeklyCheckInDto` e helpers puros de calendário local, somas e regra do
alerta em `training-volume-rules.ts` (`startOfLocalWeek`, `resolveTrainingWeekWindow`,
`windowForWeekStart`, `localDateOnly`, `runMetersInWeek`, `strengthSetsInWeek` e
`buildExcessAlert`). O `TrainingVolumeModule` registra `WeeklyCheckIn`, `Goal`, `TrainingPlan`,
`TrainingSession`, `Activity`, `StrengthWorkout`, `StrengthWorkoutExercise` e `User` em
`TypeOrmModule.forFeature`, importa `SessionModule` (não `AuthModule`), exporta
`TrainingVolumeService` e é importado pelo `AppModule`. O `TrainingVolumeService` expõe
`getWeekly(userId, rawWeekStart?, now)`, `getCheckIns(userId, now)` e
`saveCheckIn(userId, rawWeekStart, dto, now)`; o controller é fino, resolve o atleta por
`AuthSessionService.resolveUserId(req)` nas três rotas e todas as leituras/escritas filtram por
`userId` (`§19.1`). `training-volume-context.ts`, `TRAINING_VOLUME_RULES` e as integrações em
`WeeklyReviewsModule`, `CoachModule` e `CoachUpdatesModule` entram nas tarefas 02 e 03 da F12.

Rotas (todas autenticadas, `§19.1`, resposta em `snake_case`):

| Rota | Corpo/query | Resposta | Regras |
| --- | --- | --- | --- |
| `GET /training-volume/weekly` | `?weekStart=` opcional (`YYYY-MM-DD` ou ISO, segunda-feira; ausente = semana local atual) | `WeeklyVolumeView` | `weekStart` inválido/não segunda → `400 INVALID_WEEK`; só dados do atleta; futuro retorna realizado/Volume de força zerados e sem alerta. |
| `GET /weekly-checkins` | — | `{ current_week_start, current: { editable, check_in }, history: WeeklyCheckIn[] }` | Semana atual local; `history` são check-ins congelados (`weekStart < semana atual`) por `weekStart` desc, só do atleta, sem paginação (uma linha por semana). |
| `PUT /weekly-checkins/:weekStart` | `{ level, note? }` | `WeeklyCheckIn` atualizado/criado | `weekStart` precisa ser segunda-feira válida; semana passada/congelada → `400 CHECKIN_FROZEN`; semana futura → `400 CHECKIN_NOT_OPEN`; level fora de `leve`/`adequado`/`pesado`/`muito_pesado` ou nota inválida → `400 INVALID_CHECKIN`; upsert por `(userId, weekStart)` preservando `id`. |

Forma de `WeeklyVolumeView` (JSON `snake_case`; o client converte para `camelCase`):

```
{
  week_start,
  has_plan,
  run: { planned_meters: number | null, actual_meters: number },
  strength_volume_sets: number,
  check_in: { id, week_start, level, note, editable, created_at, updated_at } | null,
  excess_alert: {
    active: true,
    reasons: [{ code: 'run_above_plan' | 'run_above_history' | 'strength_above_history' | 'frequency', message, ...resumo }],
    check_in_aggravating: boolean
  } | null
}
```

Regra do alerta (função pura, recalculada na leitura, sem persistência): janela da semana
`[weekStart, weekEnd)` no calendário local do servidor (seg–dom, `LLD §14` para o mesmo critério de
`start_date` das atividades). Só entra o realizado concluído: corrida = atividades `RUN_SPORTS` com
`start_date` na janela (soma da distância em metros); força = soma de `sets` dos exercícios de
Treinos de força `completed` com `date` local na janela. Dias treinados = dias locais com ao menos
uma corrida na janela ou um Treino de força concluído na data. Semana futura nunca dispara.

- **Corrida com plano da semana**: se a semana tem plano do **plano vigente** (`has_plan`), o
  realizado dispara quando `actual - planned >= 1000` **e** `actual > planned * 1.15`; o planejado
  é a soma das distâncias das sessões não-descanso daquela semana.
- **Corrida sem plano da semana**: base = média das distâncias de corrida das 3 semanas completas
  anteriores (seg–dom, dividindo por 3 mesmo com semana zerada); exige pelo menos 2 dessas semanas
  com corrida; dispara quando `actual - media >= 1000` **e** `actual > media * 1.15`; sem base
  suficiente, não dispara.
- **Volume de força**: base = média das Séries concluídas das 3 semanas completas anteriores
  (dividindo por 3); exige pelo menos 2 dessas semanas com ao menos um Treino de força concluído;
  dispara quando `actual > media * 1.2` (estritamente acima de 120%); sem base, não dispara.
- **Frequência**: dispara quando os 7 dias da semana têm corrida ou Treino de força concluído, ou
  quando existe sequência de 6 dias consecutivos dentro da semana com ao menos uma corrida ou Treino
  de força concluído por dia **e** ao menos um Treino de força concluído na sequência.
- **Check-in**: "Pesado"/"Muito pesado" não dispara alerta sozinho; quando há ao menos um motivo de
  volume/frequência e o Check-in da semana é "Pesado"/"Muito pesado", `check_in_aggravating = true`
  e a mensagem do alerta cita o Check-in como agravante. Sem dados/base, `excess_alert = null`.
- O resultado é no máximo um alerta por semana com `reasons[]` contendo **todos** os critérios
  atingidos; não há dispensa, persistência nem notificação; corrigir atividade/treino muda o
  resultado na próxima leitura. A **Política de idade** e o **Alerta de saúde** (`§13`) não mudam e
  não participam desta regra.

Check-in semanal: no máximo um por atleta/semana (`unique (userId, weekStart)`), `level` em
`leve`/`adequado`/`pesado`/`muito_pesado`, `note` opcional trimada (vazia → `null`, teto 500
caracteres). Só a semana local atual aceita `PUT` (criar ou editar); depois de `now >= weekEnd` o
registro fica congelado e qualquer escrita responde `CHECKIN_FROZEN`, mas continua legível na
história (`GET /weekly-checkins`) e no Balanço da semana. Não depende de plano/Meta e não é
diagnóstico nem substitui o Alerta de orientação/Relato de desconforto (F06).

Integrações:

- **Balanço semanal** (`§11.9`): `WeeklyReviewsService` injeta `TrainingVolumeService` e usa a
  mesma leitura da semana avaliada; a visão ganha `review.metrics.strengthVolumeSets`,
  `review.checkIn` e `review.excessAlert`; o contexto/hash inclui Check-in e resumo das 3 semanas
  anteriores; o prompt inclui `TRAINING_VOLUME_RULES`. Propostas de força no `partial` só entram
  quando há alerta ativo ou Check-in "Pesado"/"Muito pesado"; no `final` não nascem novas propostas
  de força do Balanço.
- **Chat** (`§11.3`, `§11.4`): `CoachService.buildContext` recebe a leitura da semana atual + 3
  anteriores (`TrainingVolumeService`), incluindo alerta e Check-in; o prompt inclui
  `TRAINING_VOLUME_RULES`. O chat pode propor redução/remoção em Treino de força existente de hoje
  a +14 dias não concluído, sempre sob a validação do `ProposalValidationService`; propostas de
  força persistidas em `coach_messages.proposals` e decididas em
  `POST /coach/messages/:messageId/proposals/:proposalKey/decision` gravam em
  `coach_messages.decisions`. A rota valida a mensagem/conversa do atleta (`404`
  `MESSAGE_NOT_FOUND` ou equivalente pt-BR), chave já decidida (`400 PROPOSAL_DECIDED`), chave fora
  das propostas da mensagem (`400 PROPOSAL_NOT_FOUND`), e para `applied` chama a aplicação
  transacional de `StrengthWorkoutsService` (`§8.18`) antes de anexar a decisão; `rejected` só
  anexa decisão com motivo opcional (500 caracteres). Propostas de corrida do chat mantêm o descarte
  local existente.
- **Propostas de força**: forma lógica `{ key, kind: "strength_workout_change", workoutId, date,
  before: { date, name, exercises: [{ name, sets, reps, loadKg }] }, changes: { exercises: [...] },
  reason }`; `changes.exercises` é a lista final ordenada obtida do `before` por redução de
  `sets`/`reps`/`loadKg` ou remoção de Exercício, mantendo ao menos um. Aplicar revalida existência,
  posse, data hoje/futura, `completed = false` e igualdade com `before`; erro devolve em pt-BR
  `STRENGTH_WORKOUT_NOT_FOUND`, `STRENGTH_WORKOUT_CHANGED`, `STRENGTH_WORKOUT_COMPLETED` ou
  `STRENGTH_WORKOUT_PAST` (nada alterado, decisão não anexada). Rejeitar grava decisão com motivo
  opcional e não toca no treino. `before`/`changes` são o retrato para o diff no card; a decisão
  append-only sobrevive à regeneração das propostas. O teto de 5 propostas por geração continua sendo
  o do parser/validação, compartilhado com as de sessão.
- **Novidade do coach** (`§11.13`): quando a revisão é do plano vigente, a versão inclui o alerta e
  o Check-in visíveis; sem eles, o hash anterior se mantém.
- **Frontend** (`§17`): `weekly-checkin-card` e `excess-training-alert` entram em
  `components/ui`; Dashboard renderiza alerta + cartão com histórico, sem bloquear o restante da
  tela; `weekly-review-card` mostra volume de corrida planejado/realizado e Volume de força lado a
  lado, Check-in, alerta e propostas de força; `proposal-card` ganha a rendição do diff de
  `strength_workout_change`; chat usa o mesmo card e persiste decisão de força. O client ganha
  `training-volume.ts` com `getTrainingVolume`, `getWeeklyCheckIns` e `saveWeeklyCheckIn`, e as
  funções de decisão em `weekly-reviews.ts`/`coach.ts`; `types.ts` ganha os tipos. Nenhuma página,
  item de sidebar, Server Action, WebSocket ou SSE novo.

**As-built F12-T01 (entregue):** `getWeekly` resolve a janela local (`weekStart` ausente usa a
semana atual; `YYYY-MM-DD` e ISO de segunda normalizam para a segunda local 00:00 em ISO UTC;
inválido/não segunda → `400 INVALID_WEEK`), busca o Plano vigente por `findActiveGoal`/
`planBelongsToActiveGoal` (`sessions` com `plannedDistance`, excluindo `rest`) e lê até 4 semanas
(`weekStart - 21 dias` a `weekEnd`) de atividades `RUN_SPORTS` do atleta e Treinos de força com
exercícios; semana futura devolve `actual_meters = 0`, `strength_volume_sets = 0` e
`excess_alert = null` sem consultar atividades/treinos futuros. A regra pura `buildExcessAlert`
recebe essas atividades/Treinos, `hasPlan`/`plannedMeters`, o nível do Check-in da semana e `now`,
usa `runMetersInWeek`/`strengthSetsInWeek` (as mesmas somas exibidas na leitura) e devolve `null`
ou um único alerta com `reasons[]` na ordem `run_above_plan`/`run_above_history`,
`strength_above_history`, `frequency` e mensagens determinísticas em pt-BR; com excesso e Check-in
`pesado`/`muito_pesado`, `check_in_aggravating = true` e cada mensagem cita o Check-in como fator
agravante. `getCheckIns` devolve a semana atual (`editable` derivado do relógio e `check_in` da
semana) e o histórico congelado do atleta em `weekStart` decrescente, sem consultar Meta/Plano;
`saveCheckIn` valida `INVALID_WEEK` → `CHECKIN_NOT_OPEN` (futura) / `CHECKIN_FROZEN` (passada ou
`now >= weekEnd`) → `INVALID_CHECKIN` (nível fora dos quatro ou nota com mais de 500 caracteres
após trim), faz upsert por `(userId, weekStart)` preservando o `id` e relê a linha em violação
concorrente do índice único. O DTO deixa `level`/`note` como textos opcionais para os erros de
regra virem do service como `INVALID_CHECKIN`, enquanto o `ValidationPipe` global recusa campo
extra, tipo inválido e corpo malformado. A prova é o spec novo
`src/training-volume/training-volume.service.spec.ts` (`§18.3`); as integrações de Balanço, chat,
propostas de força e frontend seguem planejadas nas tarefas 02–05. Sem migration versionada
(`§20`).

---

## 12. AI service

Arquivos: `src/ai/ai-provider.ts` (contrato da porta de texto, `PRIMARY_AI_PROVIDER = 'opencode-go'` e erro tipado de indisponibilidade),
`src/ai/provider-runtime.ts` (timeout e tradução de falha comuns aos adaptadores),
`src/ai/opencode-go-provider.ts` (adaptador do fornecedor principal de texto e embeddings),
`src/ai/deepseek-provider.ts` (adaptador do segundo fornecedor de texto),
`src/ai/openai-provider.ts` (adaptador do último fornecedor de texto, roteamento cheap/premium e embeddings),
`src/ai/embedding-provider.ts` (porta de embeddings),
`src/ai/embedding-failover.service.ts` (cadeia de embeddings OpenCode Go → OpenAI),
`src/ai/ai-failover.service.ts` (cadeia de texto, troca, cooldown, sonda e volta),
`src/ai/ai-provider-state.service.ts` (chaves `ai:*` do estado do fornecedor),
`src/ai/ai.service.ts` (prompts, sinais, parsing, escalonamento e log) e `src/ai/model-router.ts`
(seleção de tier/modelo).

| Função | Tarefa | Tier padrão | Temperatura | Timeout | Max tokens |
| --- | --- | --- | --- | --- | --- |
| `createEmbedding` | — | `text-embedding-3-small` | — | não explícito | — |
| `generateInsight` | `generic` | cheap | 0 | não explícito | 700 |
| `generateCoachReplyStream` | `coach_reply` | auto (cheap/premium) | 0.3 | 60 s | 1.400 |
| `generateActivityInsight` | `activity_insight` | auto (cheap/premium) | 0.3 | 30 s | 900 |
| `generatePlanReview` | `plan_review` | premium | 0.2 | 45 s | 2.000 |
| `generateWeeklyReview` | `weekly_review` | premium | 0.2 | 45 s | 2.000 |
| `assessHealthRisk` (F06) | `health_guidance` | premium | 0 | 20 s | 300 |
| `generateGoalAssessment` (F07-T02, entregue) | `goal_assessment` | premium | 0.2 | 20 s | 500 |
| `classifyActivityMatch` | `activity_match` | cheap | 0 | 20 s | 300 |

Sem nenhum fornecedor configurado (`OPENAI_API_KEY` ou `DEEPSEEK_API_KEY`), as funções retornam
`null` (e o fluxo segue sem IA). Cada texto da tabela pode ser atendido pelo fornecedor alternativo,
com o mesmo prompt, temperatura, teto de tokens e timeout; o embedding é a exceção e continua só no
principal. Os prompts de `generateActivityInsight`, `generatePlanReview` e `generateWeeklyReview`
incluem as regras críticas compartilhadas de `src/ai/evidence-rules.ts` (`CRITICAL_EVIDENCE_RULES`),
as mesmas do prompt do chat em `CoachService` (`§11.4`, F07-T04); o prompt de
`generateWeeklyReview` também inclui `BODY_MEASUREMENTS_RULES` (F13-T02, entregue), a mesma regra
do chat (`§11.4`); nenhuma tarefa, tier, timeout ou fornecedor novo é criado e todo texto continua
passando pela porta `AiProvider`.
Sem nenhum fornecedor de texto configurado (`OPENCODE_GO_API_KEY`, `DEEPSEEK_API_KEY` ou
`OPENAI_API_KEY`), as funções retornam `null` (e o fluxo segue sem IA). Cada texto da tabela pode ser
atendido por qualquer fornecedor da cadeia, com o mesmo prompt, temperatura, teto de tokens e
timeout; o embedding passa pela porta própria (`EmbeddingProvider`) com OpenCode Go primeiro e
OpenAI de fallback. Os prompts de `generateActivityInsight`, `generatePlanReview` e
`generateWeeklyReview` incluem as regras críticas compartilhadas de `src/ai/evidence-rules.ts`
(`CRITICAL_EVIDENCE_RULES`), as mesmas do prompt do chat em `CoachService` (`§11.4`, F07-T04);
nenhuma tarefa, tier ou timeout novo é criado e todo texto continua passando pela porta `AiProvider`.

**Porta (`AiProvider`).** Todo texto gerado por IA é pedido pela porta `src/ai/ai-provider.ts`; o
`AiFailoverService` (`src/ai/ai-failover.service.ts`) é a implementação registrada na porta e
percorre a cadeia `OpenCodeGoProvider` (`src/ai/opencode-go-provider.ts`), principal,
`DeepSeekProvider` (`src/ai/deepseek-provider.ts`), segundo, e `OpenAiProvider`
(`src/ai/openai-provider.ts`), último. O `AiService` monta prompt e mensagens, pede o tier à porta e
delega transporte, teto e timeout ao adaptador; nenhum service de domínio importa SDK de fornecedor.

| Peça | Conteúdo |
| --- | --- |
| `AiProviderRequest` | `task`, `messages` (`{ role: 'system' \| 'user' \| 'assistant', content }`), `temperature`, `maxTokens`, `timeoutMs` e `routing` com os sinais de §12.1 |
| `AiProviderResult` | `text`, `decision` (`tier`, `model`, `reason`), `usage` e `provider` (`opencode-go`, `deepseek` ou `openai`) |
| `AiProvider` | métodos `decide(request)`, `complete(request, tier)`, `stream(request, tier)` com `onToken`, `canEscalate(provider)` e `isConfigured()` |
| `AiProviderUnavailableError` | `provider`, `reason` (`http`, `transport`, `timeout` ou `empty`), `status` e `cause` |
| `EmbeddingProvider` | porta de `embed(text)` implementada por `EmbeddingFailoverService` |

- O adaptador converte `messages` em `SystemMessage`/`HumanMessage`/`AIMessage`, aplica `maxTokens`
  ao `ChatOpenAI` e aborta a chamada em `timeoutMs`; valor `<= 0` desliga o timeout. Timeout e
  tradução de falha vivem em `provider-runtime.ts` e valem para os três adaptadores.
- Transporte, timeout e resposta HTTP não-2xx viram `AiProviderUnavailableError`. A política de
  troca de fornecedor não vive no adaptador: o `AiFailoverService` classifica a falha (§12.1).
- Resposta `2xx` vazia não vira erro no adaptador: em `complete`, o failover a trata como
  indisponibilidade (`reason: 'empty'`) e passa ao próximo fornecedor configurado; no streaming, o
  texto vazio segue o fluxo.
- `decide` emite o log de decisão (`[ai] task=... tier=... model=... reason=...`). O OpenCode Go usa o
  `AiModelRouter` apenas para o tier e devolve o seu modelo único; o DeepSeek devolve o modelo único;
  o OpenAI usa o router para escolher o modelo do tier. O failover delega `decide` ao primeiro
  fornecedor configurado e `canEscalate(provider)` ao adaptador que atendeu ou falhou.
- `isConfigured()` responde pela chave de cada adaptador e é o gate de "há IA configurada" usado
  pelo `AiService` e pelo `enrichPlanWithAi`.
- Embeddings passam pela porta `EmbeddingProvider`: o `EmbeddingFailoverService` tenta
  `OpenCodeGoProvider.createEmbedding(text)` primeiro (base URL do OpenCode Go, modelo
  `OPENCODE_GO_EMBEDDING_MODEL`, padrão `text-embedding-3-small`) e cai para
  `OpenAiProvider.createEmbedding(text)` (`text-embedding-3-small`) se o OpenCode Go falhar ou não
  estiver configurado. O DeepSeek não oferece embedding. A falha dos dois não interrompe o fluxo da
  corrida (§6.3); o erro vai para log. Trocar `OPENCODE_GO_EMBEDDING_MODEL` exige manter a dimensão
  compatível com o fallback e com os vetores existentes.
- `AiModule` registra `AiModelRouter`, `OpenCodeGoProvider`, `DeepSeekProvider`, `OpenAiProvider`,
  `AiProviderStateService`, `AiFailoverService` e `EmbeddingFailoverService`, registra as portas como
  `useExisting: AiFailoverService` e `useExisting: EmbeddingFailoverService`, importa `RedisModule` e
  exporta `AiService` e `AiProviderStateService`.

A F10-T02 (entregue) não cria tarefa, tier, teto de tokens nem timeout novos: amplia o contexto de
`coach_reply` e `weekly_review` com os Treinos de força (`§11.3`, `§11.9`), ajusta os prompts
correspondentes e mantém a IA sem gravar nem propor Treino de força (ADR-0002, ADR-0007).

A F12 (planejado) também não cria tarefa, tier, teto de tokens, timeout ou fornecedor novos: inclui
`TRAINING_VOLUME_RULES` no prompt de `coach_reply` e `weekly_review`, aceita o item
`kind = "strength_workout_change"` no parser de propostas (mesmo bloco `<proposta>`/`proposals[]`,
teto de 5 compartilhado) e segue com toda escrita dependendo de validação e decisão do atleta
(`§11.14`, `§19.4`; ADR-0002).

### 12.1 Roteamento de modelos

`AiModelRouter` (`src/ai/model-router.ts`) escolhe o tier antes da chamada, sem custo adicional de
classificação. O router é usado pelo `OpenCodeGoProvider` (só para o tier e o log; o modelo é o único
do adaptador) e pelo `OpenAiProvider`; o `AiService` não o injeta e fala com a porta.

- `OPENAI_MODEL_ROUTING=auto` (padrão): decide por tarefa/complexidade; `cheap` ou `premium` forçam o tier.
- Nomes: `OPENAI_MODEL_CHEAP` (padrão `gpt-4o-mini`) e `OPENAI_MODEL_PREMIUM` (padrão `gpt-4o`).
- Regras (`decide`):
  - `activity_match`, `generic` → cheap;
  - `plan_review` → premium;
  - `weekly_review` → premium;
  - `health_guidance` (F06) → premium;
  - `goal_assessment` (F07-T02, entregue) → premium (`goal_assessment_summary`);
  - `activity_insight` → premium se houver sinal de saúde ou contexto > 6.000 caracteres; senão cheap;
  - `coach_reply` → premium se houver sinal de saúde, intenção de mudar o plano, contexto > 8.000 caracteres ou histórico > 12 mensagens; senão cheap.
- Sinais textuais: `PLAN_CHANGE_PATTERN` (mudar, ajustar, trocar, reduzir, ativar etc.) e `HEALTH_SIGNAL_PATTERN` (dor, lesão, sintoma, saúde, alerta etc.), disponíveis como funções exportadas (`hasPlanChangeIntent`, `hasHealthSignal`) além dos métodos da classe; o `AiService` usa as funções para montar `routing`.
- O `OpenAiProvider` cria o `ChatOpenAI` do tier decidido com `createModel(tier, task, temperature, maxTokens)`; o streaming continua suportado pelo `stream` do modelo.
- Teto por tarefa: `MAX_TOKENS_BY_TASK` é exportado; o `AiService` envia o teto no pedido e o adaptador o aplica ao modelo, sem segunda tabela.
- Escalonamento: em `invokeParsed`, se o cheap devolver saída que não passa no parser, uma única nova chamada usa o premium (`OPENAI_MODEL_ESCALATION=false` desliga). No streaming, o fallback premium só ocorre se nenhum token foi emitido. O escalonamento existe só quando o OpenAI atende (`canEscalate` verdadeiro para `openai`): o OpenCode Go e o DeepSeek têm modelo único e respondem `false`.
- Fornecedor: a chamada começa no primeiro fornecedor configurado da cadeia `OpenCode Go → DeepSeek → OpenAI` e passa para o próximo quando a falha é de transporte, timeout, HTTP `401`, `402`, `403`, `429` ou `5xx`, ou resposta vazia em `complete` havendo outro fornecedor configurado. HTTP fora dessa lista e falha de parsing não trocam de fornecedor. No streaming, a troca só acontece antes do primeiro token.
- Indisponibilidade: depois da falha do principal (OpenCode Go) que troca, ele fica marcado em `ai:provider:primary:down` por `AI_FAILOVER_COOLDOWN_SECONDS` e as chamadas dentro do prazo começam pelo DeepSeek; se o DeepSeek também falhar, tentam o OpenAI. Vencido o prazo, a chamada seguinte sonda o OpenCode Go; no sucesso, a marca é apagada e ele volta a atender; na falha, a marca é renovada.
- Falha de toda a cadeia: com todos os fornecedores falhando, a chamada devolve o último erro que o fluxo já trata, a marca do principal é apagada e a chamada seguinte volta a tentar o principal primeiro. No streaming, depois do primeiro token de um fornecedor o texto parcial é mantido e o fluxo termina como hoje, sem trocar.
- Configuração: sem `OPENCODE_GO_API_KEY`, o DeepSeek atende desde a primeira chamada e nenhuma marca é gravada; sem DeepSeek, o OpenAI assume; com apenas o principal configurado, ele é tentado mesmo com a marca; com o Redis fora, a marca é ignorada e o principal é tentado a cada chamada.
- OpenCode Go (principal): modelo único configurável (`OPENCODE_GO_MODEL`, padrão `deepseek-v4.1-flash`) em `https://opencode.ai/inference/go/openai/v1`, sem tier, sem escalonamento e com `streamUsage: false` no streaming; a temperatura, o teto e o timeout são os do pedido. A chamada de texto envia `x-opencode-session` estável (um UUID por instância do adaptador) e `User-Agent` próprio (`veltra-coach/1.0`), como a OpenCode Go exige para rotear; sem esse cabeçalho o servidor responde HTTP `400` (`MissingSessionID`). Embeddings não precisam do cabeçalho. A chave é do workspace com assinatura Go e os modelos DeepSeek exigem a região Global habilitada no Console do OpenCode.
- DeepSeek (segundo): modelo único (`DEEPSEEK_MODEL`, padrão `deepseek-chat`) em `https://api.deepseek.com`, sem tier, sem escalonamento e com `streamUsage: false` no streaming.
- OpenAI (último): roteamento cheap/premium do `AiModelRouter`; só é tentado quando os anteriores não estão configurados ou falham dentro da política de troca.
- Uso: `console.info('[ai] task=... tier=... model=... provider=... usage=...')` quando o fornecedor retorna `usage_metadata`; o `provider` é `opencode-go`, `deepseek` ou `openai`.

### 12.2 Onde o custo é consumido

| Fluxo | Frequência | Chamadas |
| --- | --- | --- |
| Ingestão/resync de atividade | Por atividade nova | 1 embedding + 1 insight (se ainda não houver insight `completed`) |
| Geração/regeneração de plano | Por meta/plano | 1 análise de plano (premium) + enriquecimento das sessões |
| Balanço semanal | Por semana do plano, na primeira leitura elegível | 1 análise do balanço (premium) |
| Avaliação da Meta (F07-T02, entregue) | Por prévia de criar/editar Meta | 1 resumo `goal_assessment` (premium); falha cai no texto fixo sem bloquear |
| Relato de desconforto (F06) | Por mensagem de saúde | 1 classificação de risco (premium) + 1 resposta do coach |
| Chat do coach | Por mensagem | 1 resposta (+ eventual retry de proposta ou fallback premium) |
| Pareamento de atividade | Quando o score heurístico é ambíguo | 1 classificação cheap (às vezes premium por escalonamento) |

- O histórico do chat é limitado a 20 mensagens, mas o contexto inclui perfil, metas, 3 planos futuros e 10 atividades recentes.
- Cada chamada da tabela começa no OpenCode Go e pode ser atendida pelo DeepSeek ou, em última instância, pelo OpenAI quando os anteriores falham: o custo muda de fornecedor, não o fluxo. O embedding segue a mesma cadeia (OpenCode Go primeiro, OpenAI de fallback com o mesmo modelo), então só uma corrida sem nenhum dos dois fica sem vetor; o fluxo segue (§6.3).
- Não há orçamento por usuário nem cache de respostas do chat; insights e embeddings já são persistidos e reaproveitados.
- O resync evita regenerar insight quando o registro está `completed`.
- O balanço semanal não tem cron: o custo é pago na primeira leitura elegível de cada semana do
  plano. O hash de insumo evita repetir com a mesma entrada e a trava de 60 s limita a corrida entre
  leituras concorrentes; abrir muitas semanas antigas gera uma chamada por semana.
- O relato de desconforto (F06) paga duas chamadas por mensagem de saúde: a classificação
  premium e a resposta do coach. A classificação não tem cache; o histórico da conversa continua
  limitado a 20 mensagens.

Parsing:

- `parseActivityInsight`: extrai o primeiro `{` até o último `}`, valida `summary`, `performance` e `workoutType`; `tips` vira array de até 6 strings.
- `splitCoachReply`: descrito em 11.5.
- `generatePlanReview`: JSON com `overview` e `weeks[]`.
- `generateWeeklyReview`: JSON com `overview`, `wentWell[]`, `toImprove[]` e `goalLink`; a conquista
  entra pelo campo determinístico montado pelo servidor, não pelo texto do modelo.
- `assessHealthRisk`: JSON `{ risk }`, tolerante a texto ao redor e code fence; valor fora de
  `emergency`, `professional` ou `self_care` → `null` (o relato decide o default `professional`).
- `generateGoalAssessment` (F07-T02, entregue): JSON `{ summary }` em pt-BR, tolerante a texto ao
  redor e code fence; `summary` ausente/vazio ou exceção → `null`, e a Avaliação usa o texto fixo com
  `coachAvailable = false`. O prompt recebe as inconsistências determinísticas prontas e não pode
  criar números nem mudar valores conservadores. `parseGoalAssessment` exige `summary` string não
  vazia; `MAX_TOKENS_BY_TASK.goal_assessment = 500` e o timeout é 20 s.

---

## 13. Health

Arquivo: `src/health/age-policy.ts`.

### 13.1 Regras de distância por idade

| Faixa | Distância | Idade mínima | Liberação médica abaixo de |
| --- | --- | --- | --- |
| até 5 km | 0–5 km | 12 | 14 |
| 5–10 km | 5–10 km | 14 | 16 |
| 10–21,1 km | 10–21,1 km | 16 | 18 |
| acima de 21,1 km | > 21,1 km | 18 | 18 |

### 13.2 Ajustes de plano

| Idade | Ajuste |
| --- | --- |
| ≤ 13 | Longão ≤ 6 km, volume ≤ 20 km/semana, 1 estímulo forte. |
| 14–15 | Longão ≤ 8 km, volume ≤ 25 km/semana, 1 estímulo forte. |
| 16–17 | Longão ≤ 10 km, volume ≤ 35 km/semana, 1 estímulo forte. |
| ≥ 60 | Volume × 0,9, no máximo 2 estímulos fortes. |

Na geração, os ajustes acima valem sobre a semana planejada. Na edição (`LLD §8.8`) valem apenas os
limites **absolutos**, no estado final da semana: `maxWeeklyKm` (faixas até 17 anos) e
`maxQualitySessions` (até 17 anos e 60+). O volume é a soma das distâncias planejadas das sessões
não-descanso; a qualidade conta as sessões `interval`, `tempo`, `fartlek` e `benchmark`
(F07-T03, entregue). O `volumeFactor` de 60+ continua sendo aplicado só na geração: a edição não inventa um
teto relativo. `acknowledgeAgePolicy` cobre apenas a distância por sessão; volume e qualidade são
recusados mesmo com a ciência. Sem `birthDate`, nenhum limite de idade é aplicado. A Sessão de
benchmark reduz sua composição para caber na política e é omitida abaixo de 12 anos (`§8.15`). A
aplicação da Calibração do plano (F07-T06) revalida a política no estado final sem
`acknowledgeAgePolicy` (`§8.16`).

Na F06, a sessão de retorno (T04) valida a distância de 3 km com a mesma `assessDistanceForAge` e
recusa com `AGE_CAP` antes de virar proposta; o congelamento (T06, entregue) só reduz volume e não
cria limite novo.

### 13.3 Alertas

`GET /health/alerts` analisa até 180 dias e retorna alertas ordenados por severidade (`medical` → `attention` → `info`):

| Alerta | Regra |
| --- | --- |
| Distância por idade | Corridas nos últimos 30 dias acima do permitido para a idade (até 2 alertas). |
| Aumento brusco de volume | Semana atual ≥ 10 km e > 30% acima da média das até 4 semanas anteriores. |
| Salto no longão | Maior corrida dos últimos 7 dias ≥ 8 km e > 15% acima da maior das 3 semanas anteriores. |
| FC acima da prevista | Últimos 14 dias, FC máxima > FC prevista + 5 bpm. |
| Muita intensidade | Últimos 7 dias, ≥ 15 km e > 30% em intensidade forte. |
| Estímulos em dias seguidos | Dois treinos fortes em dias consecutivos nos últimos 14 dias. |
| Primeira distância | Primeira vez acima de 10 / 21,1 / 42,2 km nos últimos 30 dias. |
| Check-up | Recomendação por faixa de idade (35, 45, 60+). |

`isHardRun` = tipo `interval`, `tempo` ou `fartlek`, ou FC média ≥ 85% da FC máxima prevista.

`GET /health/policy?distanceKm=` retorna idade, FC prevista, ajuste de plano, regras de distância, avaliação da distância informada, recomendação de check-up e disclaimer.

O **Alerta de excesso de treino** e o **Check-in semanal** da F12 (planejado, `§11.14`) são
distintos: este módulo e a **Política de idade** não mudam e não consideram Treino de força nem
Check-in.

**F08-T04 (entregue):** abaixo de 12 anos a Sessão de benchmark não é criada e o Plano conservador é
gerado direto pelo `fallbackPacesForLevel` do nível com a política de idade, ignorando Melhores
tempos recentes e Benchmark verificado (`conservativeBase`); entre 12 e 13 anos a composição reduzida
de 4,5 km da `§8.15` vale no plano pendente antes do Plano (`§8.17`).

---

## 14. Analytics

`AnalyticsService.getWeeklyStats(userId)`:

1. `weekStart` = segunda-feira da semana atual, 00:00 no horário local do servidor.
2. `weekEnd` = segunda seguinte, 00:00 local. A janela é semiaberta: `[weekStart, weekEnd)`.
3. Busca atividades do usuário com `start_date` a partir de `weekStart` (inclusive) e antes de
   `weekEnd` (exclusive), restritas a corrida (`sport_type` em `RUN_SPORTS` — `Run`, `TrailRun` e
   `VirtualRun`, `LLD §7.3`).
4. Retorna:
   - `totalDistance` (metros)
   - `totalTime` (segundos)
   - `runCount`
   - `weekStart` (ISO)

A janela usa `start_date` (instante UTC) comparado aos limites locais do servidor; `start_date_local`
não é usado porque é o horário local do Strava e a sincronização de login não o grava de forma
confiável. Uma corrida exatamente no limite superior pertence à semana seguinte, porque o limite é
exclusivo. Não considera Treinos de força (ADR-0007; F10) nem ganha volume de força, Check-in ou
alerta; a leitura cruzada e o Alerta de excesso de treino vivem no módulo `training-volume`
(`§11.14`, F12, planejado).

---

## 15. Achievements

Arquivo: `src/achievements/achievement-rules.ts`.

`AchievementsService.getAchievements(userId)` busca corridas (`type` ou `sport_type` = `Run`) ordenadas por data e retorna:

### 15.1 Troféus

| Troféu | Critério |
| --- | --- |
| Primeiro Passo | Primeira corrida. |
| Centenário | 100 km acumulados. |
| Maratonista | Corrida ≥ 42,195 km. |
| Consistente | 12 semanas consecutivas com corrida. |
| Velocista | 5 km abaixo de 20 minutos. |

### 15.2 Melhores tempos

- Distâncias: 3, 5, 10, 15, 21,0975 e 42,195 km.
- Considera qualquer corrida com distância ≥ alvo.
- Pace válido entre 150 e 600 s/km.
- Tempo estimado = pace × distância.

### 15.3 Previsões

- Considera corridas dos últimos 90 dias com pace válido.
- Projeta cada distância com a fórmula de Riegel: `t2 = t1 × (d2/d1)^1.06`.
- Retorna a melhor projeção por distância.
- Previsão e Melhores tempos de Conquistas continuam com a regra acima (Riegel 1.06, 90 dias, média
  da corrida inteira); o plano usa o desempenho de referência de §8.3, que é regra separada.

---

## 16. Redis e processamento assíncrono

| Chave | Conteúdo | TTL |
| --- | --- | --- |
| `app:session:<sessionId>` | `userId` | 7 dias |
| `strava:token:<userId>` | access token | até expiração − 60 s |
| `strava:refresh:<userId>` | lock de refresh | 30 s |
| `strava:events` | fila de eventos | sem TTL |
| `strava:events:failed` | eventos que falharam | sem TTL |
| `strava:evt:<...>` | deduplicação de webhook | 1 h |
| `ai:provider:primary:down` | instante (ms) de expiração da indisponibilidade do fornecedor principal (OpenCode Go) | `AI_FAILOVER_COOLDOWN_SECONDS` |
| `ai:provider:notice:<userId>` | identificador do episódio (o instante de expiração de `ai:provider:primary:down`) em que o aviso único do chat já foi mostrado | 7 dias; apagada quando o principal atende |
| `ai:plan-review:attempt:<planId>` | instante da tentativa de backfill da anotação do plano | 60 s |
| `weekly-review:attempt:<planId>` | instante da tentativa de geração do balanço semanal | 60 s |
| `health-guidance:follow-up:<reportId>` | instante da tentativa de gravar a pergunta da sessão de retorno (F06) | 60 s |
| `plan-calibration:attempt:<planId>` | instante da tentativa de geração da Calibração do plano (F07-T05) | 60 s |
| `plan-cycle:attempt:<goalId>` | instante da tentativa de iniciar o ciclo (criação, edição de Meta `active`/`benchmark_failed`/`plan_failed`, `POST /training-plans/regenerate`), gerar o Plano pós-benchmark ou fazer retry do ciclo (`plan_failed` e `benchmark_failed`; F08-T01/T02/T03 entregues) | 60 s |

`RedisService` expõe `set`, `get`, `del`, `setNx`, `lpush`, `rpop` e `llen`.

`AiProviderStateService` agrupa as chaves `ai:*` do estado do fornecedor. Toda leitura e escrita tolera Redis fora: a marca é ignorada e o principal volta a ser tentado a cada chamada, porque indisponibilidade de cache não pode derrubar a IA. A chave de aviso é consumida pelo `CoachService` quando a resposta do chat vem de um fornecedor que não o principal (DeepSeek ou OpenAI) e apagada quando o principal atende; com o Redis fora, o aviso é omitido em vez de arriscar repetição. A chave de tentativa do backfill é gravada pelo `TrainingPlansService` com `setNx` antes de disparar a revisão; com o Redis fora, a tentativa é liberada, porque perder o cache no máximo repete um backfill. A chave `weekly-review:attempt` é gravada pelo `WeeklyReviewsService` com a mesma tolerância: sem Redis, duas leituras próximas podem disparar duas gerações, sem corromper a linha única do plano. A mesma chave separa as tentativas de uma revisão `failed`: o service só volta a marcar `pending` depois de 60 s, e uma nova tentativa dentro da janela é ignorada. A chave `health-guidance:follow-up` (F06) é gravada pelo `HealthGuidanceService` com `setNx` antes de gravar a pergunta; sem Redis, a corrida é possível, mas `followUpAskedAt` e `followUpMessageId` ainda impedem a duplicidade no banco. A chave `plan-calibration:attempt` (F07-T05) é gravada pelo `TrainingPlansService` com `setNx` antes de gerar/atualizar/finalizar ou do `retry` e liberada ao fim da tentativa; com a trava ocupada a leitura devolve a visão atual sem gerar; sem Redis, duas leituras próximas podem gerar em paralelo, sem corromper a linha única do plano. A chave `plan-cycle:attempt` foi entregue na F08-T01 para o início do ciclo e reutilizada na F08-T02 para a geração do Plano pós-benchmark e o `retry` de `plan_failed`: o `TrainingPlansService` grava com `setNx` (TTL 60 s), libera em `finally` somente quando a adquiriu, tolera Redis fora e, com a trava ocupada, devolve o estado atual da Meta sem gerar (no retry, `200` com a Meta no estado atual, sem erro de regra; o pareamento manual devolve a sessão concluída). A checagem de estado (Meta ainda `pending_benchmark`/`plan_failed`) evita duplicação sequencial, mas não a concorrente. Na F08-T03 (entregue), o início de ciclo por edição/regeneração e o retry de `benchmark_failed` usam a mesma chave e comportamento (com a trava ocupada, o retry devolve `200` com a Meta no estado atual; a geração por `POST /training-plans/regenerate` ainda responde `{ regenerated: true }` sem marcar/criar).

---

## 17. Frontend

### 17.1 App Router

- `src/app/layout.tsx`: metadata, `lang="pt-BR"`, `globals.css`.
- `src/app/page.tsx`: entrada (redireciona/fluxo de login).
- `src/app/login/page.tsx`: botão de login com Strava.
- `src/app/(authenticated)/layout.tsx`:
  - `AuthProvider` + `AuthGuard`.
  - Sidebar fixa + `<main>` com scroll e folga inferior (`pb-24`); o `CoachUpdatesProvider` fica
    dentro do `AuthGuard` e monta o `CoachShortcut` (F09) após o `<main>`, fora de `/coach/chat`.
- Todas as páginas autenticadas são client components com `useEffect`.
- Na F10-T03 (entregue), `(authenticated)/strength-workouts/page.tsx` (lista e estado vazio),
  `strength-workouts/new/page.tsx` (criação) e `strength-workouts/[id]/page.tsx` (detalhe, edição,
  histórico, conclusão, cópia e exclusão) seguem o `§19.3` e ficam acessíveis sem Plano vigente; o
  item "Treinos de força" entra na sidebar (`components/sidebar.tsx`) para `/strength-workouts`.
- Na F12 (planejado), o Dashboard monta `excess-training-alert` e `weekly-checkin-card` (com ou sem
  Plano vigente) sem bloquear o restante da tela; o Balanço em `weekly-review-card` ganha volume de
  corrida e Volume de força lado a lado, Check-in, alerta e propostas de força; o chat usa
  `proposal-card` para propostas de força com decisão persistida. Nenhuma rota de página ou item de
  sidebar novo.
- `(authenticated)/training-plan/page.tsx` (F10-T04, entregue) carrega `getStrengthWorkouts()` em
  `useEffect` próprio com flag `active` e cleanup (estado `strengthWorkouts`, `strengthError` e
  `strengthReloadKey`; "Tentar novamente" incrementa só a chave), indexa os treinos por `date` em um
  `Map` e exibe no dia do Plano, ao lado da Sessão (inclusive `rest`), o bloco compacto local
  `DayStrengthWorkout` com nome, situação "Feito"/"Planejado" e "Ver treino" para
  `/strength-workouts/[id]`. A data do dia é calculada por `parseWeekStart(weekStart)` +
  `session.dayOrder ?? DAY_ORDER[session.day] ?? 0` no calendário local com `formatDateInput`, sem
  `new Date("YYYY-MM-DD")` nem `toISOString`. Falha na leitura mostra aviso não bloqueante
  (`role="alert"`, pt-BR) com "Tentar novamente" sem alterar `loadError` nem impedir o Plano de
  carregar.

### 17.2 Autenticação no frontend

`use-auth.tsx`:

- Estados: `loading`, `authenticated`, `unauthenticated`.
- `getAuthUser()` chama `GET /auth/me`.
- Se falhar, usa `localStorage.veltra_user` como fallback otimista.
- `signIn` redireciona para `NEXT_PUBLIC_API_URL/auth/strava/connect`.
- `signOut` chama `POST /auth/logout`, limpa localStorage e estado.
- `refreshUser` revalida o usuário.

`AuthGuard` redireciona para `/login` quando `unauthenticated`.

### 17.3 Client HTTP

`src/lib/api/client.ts`:

- `BASE_URL = NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1"`.
- `credentials: "include"`.
- `Content-Type: application/json` somente quando há body.
- Resposta convertida recursivamente de `snake_case` para `camelCase`.
- Erro lançado como `{ status, message, code? }`: o corpo JSON do erro é lido uma única vez e `message`/`code` vêm do servidor; corpo não JSON mantém `status` e `statusText` como fallback.
- Métodos: `get`, `post`, `put`, `patch`, `del`.

Módulos por domínio:

- `activities.ts`, `training.ts`, `insights.ts`, `coach.ts`, `achievements.ts`, `analytics.ts`, `goals.ts`, `health.ts`, `health-guidance.ts`, `users.ts`, `auth.ts`, `weekly-reviews.ts`, `calibrations.ts` (F07-T05), `coach-updates.ts` (F09), `strength-workouts.ts` (F10-T03, entregue).
- Muitos métodos capturam erro e retornam `null`/`[]` para simplificar estados de página.
- `training.ts`: `updateSession`, `applySessionChange` e `applySessionsBatch` devolvem `{ ok, status?, code?, message? }`, com a mensagem do servidor quando o corpo do erro traz `code` (erro de regra); o fallback por status vale quando o corpo não é JSON ou não traz `code`. `getAllPlansResult` devolve `{ plans, error }` para a página do plano distinguir falha de lista vazia; `getAllPlans` continua devolvendo só a lista.
- `weekly-reviews.ts`: `getWeeklyReview`, `getLatestWeeklyReview`, `generateWeeklyReview` e `decideWeeklyReviewProposal`; `getLatestWeeklyReview` devolve a revisão mais recente e o estado da semana atual para o dashboard, e a decisão devolve a visão atualizada ou `{ ok, status?, code?, message? }`, com a mensagem do servidor para `PROPOSAL_NOT_FOUND`, `PROPOSAL_DECIDED` e `404`.
- `goals.ts` (F07-T02, entregue): `assessGoal` devolve `{ ok, assessment?, code?, message? }` com a prévia da Avaliação e a mensagem em pt-BR do servidor quando falha; `createGoal`/`updateGoal` aceitam o payload com `assessmentChoices`; `types.ts` tipa `GoalAssessment`, evidência, inconsistência, escolha e os campos de Benchmark do `Goal`.
- `calibrations.ts` (F07-T05/T06): `getCurrentCalibration` e `retryCalibration` devolvem a visão e propagam `ApiError` para o cartão tratar carregamento/erro; `decideCalibration(calibrationId, "applied" | "rejected", reason?)` devolve a visão atualizada ou `{ ok, status?, code?, message? }` com a mensagem do servidor para `CALIBRATION_DECIDED`, `CALIBRATION_NOT_READY`, `CALIBRATION_NOT_APPLICABLE`, `INVALID_CALIBRATION_DECISION`, `AGE_POLICY` e `404`.
- `health-guidance.ts` (F06): `getGuidanceReports(conversationId)` devolve os relatos da conversa e `decideGuidanceProposal(reportId, proposalKey, decision, reason?)` devolve o relato atualizado ou `{ ok, status?, code?, message? }`, com a mensagem do servidor para `PROPOSAL_NOT_FOUND`, `PROPOSAL_DECIDED` e `404`.
- `coach-updates.ts` (F09): `getCoachUpdates()` lê `GET /coach/updates` e `markCoachUpdatesSeen(items)` envia `items: { kind, contentId }[]` a `POST /coach/updates/seen`, devolvendo os dois `{ hasUnread }` sem capturar erro; tipos em `types.ts` (`CoachUpdateKind`, `CoachUpdateItem`, `CoachUpdatesStatus`).
- `body-measurements.ts` (F13-T03, entregue): `getBodyMeasurements` (`GET /body-measurements`), `saveBodyMeasurement(date, values)` (`PUT /body-measurements/:date` com o conjunto completo dos seis campos, vazio = `null`), `deleteBodyMeasurement(date)` (`DELETE /body-measurements/:date`), `acceptBodyMeasurementsConsent` (`POST /body-measurements/consent`) e `revokeBodyMeasurementsConsent` (`DELETE /body-measurements/consent`) chamam o `api` existente, codificam `date` no caminho, devolvem `BodyMeasurementsView` e propagam `ApiError` sem capturar erro; `types.ts` ganha os tipos da visão (`consent`, `latest`, `measurements`), do último valor (`BodyMeasurementLatestEntry`), do registro por data e do payload `PUT` (`BodyMeasurementInput`).
- `exercise-catalog.ts` (F11-T03, entregue): `searchExerciseCatalog(query)` chama `GET /exercise-catalog?q=` pelo `api` existente com `encodeURIComponent` e devolve `ExerciseCatalogItem[]`, propagando `ApiError` sem capturar; `exerciseCatalogImageUrl(id)` monta a URL absoluta `${BASE_URL}/exercise-catalog/${encodeURIComponent(id)}/image` a partir da base exportada por `client.ts`. `client.ts` passa a exportar `BASE_URL` (constante existente), sem mudar requisição, `errorFromResponse` nem a conversão `snake_case` → `camelCase`; `types.ts` ganha `ExerciseCatalogItem` (`id`, `name`, `attribution`, `author`, `license`, `imageAttribution`, `imageAuthor`, `imageLicense`).
- F08-T01 (entregue): `goals.ts` troca `threeKmTime` por `benchmarkDate?` em `GoalSavePayload`, faz `assessGoal`/`createGoal`/`updateGoal` devolverem `{ ok, goal?/assessment?, code?, message? }` com a mensagem do servidor em pt-BR, expõe `findCurrentGoal` (primeira Meta não `superseded`) e mantém o helper de erro; `types.ts` ganha `GoalStatus`, `benchmarkDate`/`benchmarkBeforePlan`/`status` em `Goal` (mantendo o Benchmark legado) e `kind`/`supersededAt` em `TrainingPlan`.
- F08-T02 (entregue): `goals.ts` ganha `retryGoal(goalId)` chamando `POST /goals/:id/retry` e propagando `{ ok, goal?, code?, message? }`; `training.ts` `linkSessionActivity` devolve `SessionLinkResult` (`{ ok, session?, status?, code?, message? }`, com a mensagem do servidor para erro de regra como `ACTIVITY_BEFORE_BENCHMARK`); `types.ts` adiciona `TrainingPlan.createdAt`.
- F08-T03 (entregue): `training.ts` `regeneratePlan(benchmarkDate)` envia `{ benchmarkDate }` no corpo de `POST /training-plans/regenerate` e devolve `RegeneratePlanResult` (`{ ok, regenerated?, weeks?, reason?, code?, message? }`) com a mensagem do servidor em pt-BR para `INVALID_BENCHMARK_DATE`/erros de regra; `retryGoal` passa a atender também `benchmark_failed`.
- F12 (planejado): `training-volume.ts` expõe `getTrainingVolume(weekStart?)` (`GET /training-volume/weekly`), `getWeeklyCheckIns()` (`GET /weekly-checkins`) e `saveWeeklyCheckIn(weekStart, payload)` (`PUT /weekly-checkins/:weekStart`), propagando `ApiError` sem capturar; `weekly-reviews.ts` estende o tipo da visão com `metrics.strengthVolumeSets`, `checkIn` e `excessAlert` e `decideWeeklyReviewProposal` continua a mesma rota para proposta de força (aplicação atômica no servidor, sem `applySessionChange`); `coach.ts` ganha `decideCoachStrengthProposal(messageId, proposalKey, decision, reason?)` (`POST /coach/messages/:messageId/proposals/:proposalKey/decision`) e `getConversationMessages` inclui `decisions`; `types.ts` ganha `WeeklyVolumeView`, `WeeklyCheckIn`, `WeeklyCheckInLevel`, `ExcessAlert`, `ExcessAlertReason` e a união de proposta com `kind = "strength_workout_change"` (`workoutId`, `date`, `before`, `changes`).
- F10-T03 (entregue): `strength-workouts.ts` expõe `getStrengthWorkouts`, `getStrengthWorkoutByDate(date)`, `getStrengthWorkout(id)`, `createStrengthWorkout(payload)`, `updateStrengthWorkout(id, payload)`, `deleteStrengthWorkout(id)`, `completeStrengthWorkout(id)`, `uncompleteStrengthWorkout(id)` e `copyStrengthWorkout(id, date)`, usando `api.get/post/put/del`. As leituras propagam `ApiError` para a página distinguir vazio/`null` de falha; as mutações devolvem `{ ok, workout?, code?, message?, workoutId? }`, com a mensagem do servidor em pt-BR quando há `code` e fallback por código/status (`400`, `404` e falha de rede). `client.ts` preserva `workoutId` do corpo JSON do erro em `ApiError` e trata resposta `200` sem corpo como `null` (caso de `GET /strength-workouts/by-date` sem treino). `types.ts` ganha `StrengthWorkout`, `StrengthWorkoutExercise`, `StrengthWorkoutHistoryEntry`, `StrengthWorkoutDetail`, `StrengthWorkoutSavePayload`, `StrengthWorkoutExercisePayload`, `StrengthWorkoutUpdatePayload` e `StrengthWorkoutMutationResult`; a validação local pt-BR e a conversão de rascunho em payload ficam em `src/lib/strength-workout-form.ts`.

### 17.4 Chat do coach

`coach.ts`:

- `getConversations`, `getConversationMessages`, `deleteAllConversations`.
- `streamCoachMessage` faz `fetch` manual e parse de SSE.
- Resultado final inclui mensagem, propostas e rejeições.

`coach/chat/page.tsx`:

- Exibe mensagens em markdown (`react-markdown` + `remark-gfm`).
- O aviso único de instabilidade chega dentro de `message.content`; a página continua renderizando o
  markdown e nenhum campo, componente ou evento muda.
- Renderiza cards de proposta com diff e botões aplicar/descartar.
- O card de proposta vive em `components/ui/proposal-card.tsx`, é reusado pelo balanço e mantém o mesmo diff, botões e mensagens; no chat, `Descartar` continua sendo local.
- Aplica uma proposta via `applySessionChange` ou todas via `applySessionsBatch`.
- Mostra rejeições e mensagens de erro.

Na F06, a página lê `?report=discomfort` para pré-preencher o relato (entregue na T01). Na T05, o
chat passa a ler `?conversationId=` para abrir o fio indicado em vez do mais recente e, ao abrir um
fio, chama `getGuidanceReports(conversationId)` antes de `getConversationMessages` para que a pergunta
do follow-up criada na primeira leitura já venha nas mensagens e para hidratar as decisões; falha
dessa leitura não apaga as mensagens. Na T03, as mensagens do relato trazem `proposal-card` com
`key`/`reportId`; aplicar e rejeitar chamam `decideGuidanceProposal` (uma chamada por proposta), a
resposta atualiza o mapa de decisões da conversa e o mapeamento é por `decision.proposalKey` para o
card. Falha da leitura não apaga as mensagens e o card fica com o estado local; `PROPOSAL_DECIDED`
relê as decisões antes de reoferecer a ação. Proposta sem `kind`/`reportId` continua com o
aplicar/descartar local e não mostra rejeição persistida. O erro de regra do servidor aparece no
card e o plano não muda.

### 17.5 Design system

`src/app/globals.css` define os tokens:

- Cores: `primary*`, `secondary*`, `tertiary*`, `surface*`, `on-surface*`, `error*`, `outline*`.
- Fontes: `--font-sora` (títulos) e `--font-geist` (corpo).
- Raios: `--radius-sm` … `--radius-full`.
- Espaçamentos: `--spacing-unit`, `--spacing-gutter`, `--spacing-card-gap`.

Componentes em `src/components/ui`:

- `button`, `performance-card`, `data-display`, `stat-item`, `metric-chip`, `progress-bar`, `alert-dialog`, `insight-sections`, `health-alerts`, `orientation-alert`, `return-session-card`, `weekly-review-card`, `proposal-card`, `calibration-card` (F07-T05), `coach-shortcut` (F09), `body-measurements-card` (F13-T03, entregue).
- `calibration-card` (F07-T05/T06): cartão da Calibração do plano na semana 1 e no dashboard, que busca a visão e trata carregamento/erro em pt-BR; estados `not_enough_evidence` (texto fixo do PRD e o que falta de `missingEvidence`), `failed` (erro em pt-BR + "Tentar novamente"), proposta (`summary`, diff de paces/semanas/sessões), ações "Calibrar plano" (com confirmação no cartão; envia `applied`, desabilita durante o envio, exibe o erro do servidor em pt-BR e chama `onApplied` no sucesso) e "Rejeitar" com campo de motivo opcional, e estados `applied`/`rejected` com a decisão registrada; não renderiza em `no_plan`/`not_started`.
- `weekly-review-card`: cartão do balanço na semana expandida do plano, com métricas, leitura, conquista, a nota de atividade atrasada, as propostas das semanas seguintes com aplicar/rejeitar e o histórico de decisões, além dos estados de carregamento, `waiting_anchor`, `pending`, `partial`, `final` e `failed`, com as ações de pedir o balanço, atualizar e tentar de novo; consulta uma semana por vez e volta a consultar enquanto o estado for `pending`. Na F10-T04 (entregue), o rótulo da métrica de aderência passou de "Sessões" para "Aderência", porque o valor `completedSessions / plannedSessions` soma Sessões e Treinos de força; só o rótulo mudou, sem alterar a resposta nem o cálculo no frontend.
- `proposal-card`: diff de uma proposta (`before` e `changes`), motivo, estados `applied`, `discarded`, `rejected` e `error`; recebe só os campos de exibição, `kind` e callbacks, e o motivo opcional de rejeição aparece quando a tela habilita. Na F06, o chat usa o card para as propostas do relato, com aplicar/rejeitar persistidos e a rejeição exibindo o motivo do atleta (ou o da proposta, quando ele não escreveu). Em `return_session` (T04), também mostra o dia do descanso, a cópia de que o descanso vira sessão de retorno, o diff de tipo/distância/pace e as notas; em `progression_freeze` (T06), mostra o título do congelamento, a cópia de que as duas semanas seguintes ficam limitadas ao volume da semana do relato sem apagar sessões, uma linha por semana com `weekStart` em pt-BR e o volume antes `→` depois já com os pisos, e o motivo, com os mesmos estados e ações.
- `orientation-alert` (F06): cartão estático do alerta de orientação, com a ação para abrir o relato no coach; usado na sessão do plano e no detalhe da atividade.
- `return-session-card` (F06): pergunta fixa no ponto da sessão de retorno concluída, com o texto recebido em `question` e o link para `/coach/chat?conversationId=<conversationId>`.
- `coach-shortcut` (F09): avatar flutuante fixo no canto inferior direito das páginas autenticadas (exceto `/coach/chat`), com o avatar do coach, link para `/coach/chat`, rótulo "Falar com o coach" (`aria-label`/`title`) e indicador único de novidade sem contagem ("O coach tem uma novidade para você.") como ponto `primary` com texto acessível e `title`; usa tokens `surface*`/`primary*` e o `<main>` ganha folga inferior (`pb-24`) para o conteúdo poder rolar acima do avatar. Erro na verificação ou ausência de novidade mantém o avatar sem indicador e sem bloquear a página.
- `body-measurements-card` (F13-T03, entregue): área **Medidas corporais** reutilizável montada em `/profile`; busca a visão em `useEffect` com flag `active`, isola carregamento/erro (com "Tentar novamente") do restante do Perfil e usa tokens `surface*`/`on-surface*`/`primary*`, `PerformanceCard`, `Button` e `alert-dialog`. Sem consentimento mostra "Você ainda não aceitou o uso das suas medidas corporais." e a ação de aceitar, sem formulário; com consentimento e sem registros mostra "Você ainda não tem medidas corporais registradas." junto do formulário por data (`type="date"`, máximo hoje, seis campos com os rótulos e unidades do PRD; escolher data registrada carrega os valores para edição e editar na linha do histórico abre a data no formulário; salvar envia o conjunto completo, vazio = `null`), do último valor de cada medida com unidade e do histórico por data decrescente com ações de editar e excluir. "Excluir registro" e "Revogar consentimento" abrem `alert-dialog` com os textos de referência do PRD e só chamam a API após confirmar; cancelar não altera nada. Sucesso gera feedback em pt-BR e falha ao salvar mantém os valores digitados e exibe a mensagem do servidor (ou fallback fixo); falha ao excluir/revogar mantém a visão atual e permite nova tentativa. Não guarda medidas em cache persistente nem em estado global.
- `weekly-checkin-card` (F12, planejado): cartão do **Check-in semanal** montado no Dashboard; busca `getWeeklyCheckIns` em `useEffect` com flag `active`, isola carregamento/erro (com "Tentar novamente") do restante da tela, mostra a semana atual editável (níveis "Leve", "Adequado", "Pesado", "Muito pesado" e nota livre curta; salvar/editar via `saveWeeklyCheckIn` enquanto a semana está aberta, sem botão depois de congelada) e o histórico compacto de semanas congeladas em ordem decrescente; exibe os textos de referência em pt-BR e erro do servidor mantendo o preenchimento. Sem Plano vigente continua visível.
- `excess-training-alert` (F12, planejado): cartão do **Alerta de excesso de treino** com a mensagem de referência, todos os motivos do `excessAlert` e a menção ao Check-in como agravante quando `checkInAggravating` é verdadeiro; oculto sem alerta, com estados de carregamento/erro em pt-BR tratados pela tela; reutilizado no Dashboard e no Balanço.
- `weekly-review-card` (F12, planejado): passa a mostrar volume de corrida planejado e realizado e Volume de força em Séries lado a lado, o Check-in semanal quando existe, o Alerta de excesso e as Propostas de força no mesmo cartão; aplicar proposta de força chama `decideWeeklyReviewProposal` diretamente e, no sucesso, dispara recarga dos Treinos de força da página; erro de proposta envelhecida aparece em pt-BR sem alterar nada. O rótulo "Aderência" e as Propostas de corrida continuam iguais.
- `proposal-card` (F12, planejado): ganha a rendição de `kind = "strength_workout_change"` com o título de referência, data/nome do Treino de força, diff de exercícios (reduzidos/removidos com valores antes → depois), motivo, estados `applied`/`rejected`/`discarded`/`error` e motivo opcional de rejeição quando a tela habilita (chat e Balanço).

Na F10-T03 (entregue), as telas de Treino de força não introduzem componente novo em `ui` nem
token novo: reutilizam `Header`, `PerformanceCard`, `DataDisplay`, `Button`, `AlertDialog`,
`StatItem`, tokens `surface*`/`on-surface*`/`primary*`/`error*` e os helpers de `lib/format.ts`
(`parseDateInput`, `formatDateInput`, `formatLocalDateLabel`). A criação e a edição do detalhe
compartilham o editor local `components/strength-workout-exercises-editor.tsx`. Na F10-T04
(entregue), o bloco compacto do treino no dia do Plano vive na própria página do Plano como o
componente local `DayStrengthWorkout` (`training-plan/page.tsx`), sem componente novo em `ui` e
usando apenas `Button` e os tokens existentes.

Na F11-T03 (entregue), o seletor do Catálogo de exercícios fica em
`components/exercise-catalog-picker.tsx`, fora de `components/ui`, ao lado do editor compartilhado
do Treino de força, e não cria componente em `ui` nem token novo: reutiliza `Button` e os demais
componentes e tokens existentes (`surface*`/`on-surface*`/`primary*`/`error*`), sem cor literal.

Constantes visuais:

- `training-display.ts`: `typeColors`, `typeLabels`, `typeIcons`, `DAY_ORDER`; inclui `benchmark` com rótulo exibido "Teste de 3 km" (F16-T02, entregue), propagado a Plano, Dashboard, Balanço e demais telas que o reutilizam.
- `achievement-display.ts`: categorias, badges, progresso.
- `format.ts`: pace, tempo, distância, datas e números em pt-BR; `formatCalendarDate` (F13-T03, entregue) formata `YYYY-MM-DD` como data de calendário local, sem deslocar o dia em fusos negativos.

### 17.6 Páginas e dados

| Página | Fontes de dados |
| --- | --- |
| Dashboard | `getActivities`, `getTrainingPlan`, `getPlanByWeek`, `getWeeklyStats`, `getHealthOverview`, `getLatestWeeklyReview`; na F12 (planejado), `getTrainingVolume()` e `getWeeklyCheckIns()`/`saveWeeklyCheckIn`. |
| Plano | `getAllPlans`, `getGoals` (F08-T01), `retryGoal` (F08-T02), `regeneratePlan`, `updateSession`, `linkSessionActivity`, `getHealthPolicy`, `getWeeklyReview`, `generateWeeklyReview`, `decideWeeklyReviewProposal`, `applySessionChange`, `getActiveGuidanceReport` (F06), `getCurrentCalibration`, `retryCalibration`, `decideCalibration` (F07-T05), `getStrengthWorkouts` (F10-T04, entregue). Na F12 (planejado), o Balanço usa `getWeeklyReview` (que já traz volume, alerta e Check-in) e a decisão de força de `decideWeeklyReviewProposal` dispara recarga de `getStrengthWorkouts`. |
| Treinos de força (F10-T03, entregue) | `getStrengthWorkouts`. |
| Novo treino de força (F10-T03, entregue) | `getStrengthWorkoutByDate`, `createStrengthWorkout`; no editor, `searchExerciseCatalog` e `exerciseCatalogImageUrl` pelo seletor do Catálogo de exercícios (F11-T03, entregue). |
| Detalhe do treino de força (F10-T03, entregue) | `getStrengthWorkout`, `updateStrengthWorkout`, `completeStrengthWorkout`, `uncompleteStrengthWorkout`, `copyStrengthWorkout`, `deleteStrengthWorkout`; na edição, `searchExerciseCatalog` e `exerciseCatalogImageUrl` pelo seletor do Catálogo de exercícios (F11-T03, entregue). |
| Atividades | `getActivitiesPaginated`, `getActivityYears`. |
| Detalhe | `getActivity`, `getActivityInsight`, `generateActivityInsight`, `getHealthOverview`. |
| Análises | `getAllActivities` (apenas elevação total); gráficos usam constantes estáticas. |
| Comparação | `getActivities`. |
| Meta | `getGoals`, `createGoal`, `updateGoal`, `deleteGoal`, `getHealthPolicy`, `getTrainingPattern`, `assessGoal` (F07-T02, entregue). |
| Conquistas | `getAchievements`. |
| Insights | `getInsightsFeed`. |
| Perfil | `getProfile`, `updateProfile`, `getHealthPolicy`, `getBodyMeasurements`, `saveBodyMeasurement`, `deleteBodyMeasurement`, `acceptBodyMeasurementsConsent`, `revokeBodyMeasurementsConsent`. |
| Coach | `getConversations`, `getConversationMessages`, `streamCoachMessage`, `applySessionChange`, `applySessionsBatch`, `getGuidanceReports`, `decideGuidanceProposal`; na F12 (planejado), `decideCoachStrengthProposal` para propostas `strength_workout_change` e leitura de `decisions` em `getConversationMessages`. |

Plano e Dashboard exibem o mesmo total planejado da semana, lido de `plannedWeeklyKm` do plano (em metros); nenhuma tela soma as sessões por conta própria. O realizado do Dashboard continua vindo de `getWeeklyStats` (`/analytics/weekly`, campo `totalDistance`) e aparece rotulado como realizado. A recusa de uma edição devolve `{ status, message, code }` e é exibida no cartão da sessão (`AGE_POLICY`, `DAY_COLLISION`, `REST_SESSION`); o cartão da proposta do coach mostra a mesma mensagem do servidor ao aplicar uma proposta.

O balanço é pedido uma vez por semana, só quando a semana está expandida (`GET /weekly-reviews?weekStart=`); nenhuma lista carrega o balanço de todas as semanas. O cartão pede o balanço sob demanda (`POST /weekly-reviews/generate`) antes da âncora, durante a semana ou depois de uma falha. Enquanto o estado for `pending`, o cartão consulta de novo a cada 3 s, por até 60 s; depois disso mostra o estado com um botão de atualizar. `no_plan` e `not_started` não renderizam cartão. As propostas aparecem no cartão em `partial` e `final`: aplicar chama `applySessionChange` e, no sucesso, registra `applied`; rejeitar registra `rejected` com motivo opcional. A decisão atualiza a mesma visão, e as decisões já tomadas aparecem no lugar dos botões.

O Dashboard consulta `getLatestWeeklyReview` uma vez: com `review`, mostra o cartão de descoberta com a semana e o estado e liga para `/training-plan?week=<weekStart>`; sem revisão e com `currentWeek.hasPlan` falso, mostra o bloco vazio com os caminhos para criar a meta (`/goal`) e gerar o plano (`/training-plan`); sem revisão e com plano, não renderiza cartão. `getLatestWeeklyReview` só escolhe revisões do plano vigente e `currentWeek.hasPlan` reflete esse plano; plano órfão não aparece no cartão de balanço, e `getTrainingPlan`/`getPlanByWeek` (que leem `current`/`by-week`) também não devolvem plano fora do plano vigente, então "Esta Semana" e "Próximo Treino" não exibem treino órfão. O Plano lê `?week=` na carga, ativa o histórico quando a semana é passada e expande a semana indicada, na página em que ela estiver; parâmetro ausente, inválido ou fora dos planos cai no comportamento atual de focar a semana atual. A comparação de semana normaliza `YYYY-MM-DD` como data local, para o parâmetro não deslocar de dia em fusos negativos. A carga da lista no Plano tem estado de carregamento em pt-BR e, quando `getAllPlansResult` sinaliza falha, um erro com "Tentar novamente"; a lista vem de `GET /training-plans` filtrada pelo plano vigente e semanas de planos fora dele não aparecem nem renderizam cartão (`no_plan` e `not_started` não renderizam). Quando a semana atual não tem plano vigente, o Plano mostra o bloco vazio com os caminhos para criar a meta e gerar o plano, inclusive quando a lista filtrada fica vazia, sem inventar balanço; nenhuma página ou componente novo é criado.

Excluir a meta no Plano remove todas as semanas e os balanços dela (inclusive semanas passadas e
suas propostas e decisões); a próxima leitura de `getGoals`, `getAllPlans` e `getLatestWeeklyReview`
não devolve os dados removidos. Não há UI nova: a lista do Plano e o atalho do Dashboard refletem a
exclusão pelas leituras existentes.

Na F06, o alerta de orientação aparece na sessão expandida do Plano e no detalhe da atividade, sem
depender de dados e sem substituir o alerta de saúde (entregue na T01). O Chat lê `?report=discomfort`,
hidrata as decisões do relato e usa `decideGuidanceProposal` para aplicar/rejeitar (entregue na T03).
O Plano consulta `getActiveGuidanceReport` uma vez para mostrar a sessão de retorno e a pergunta no
ponto da sessão concluída (entregue na T05); o Chat abre o fio de `?conversationId=` e lê os relatos
antes das mensagens para trazer a pergunta criada na primeira leitura (T05). A semana com `frozenAt`
mostra o selo "Progressão congelada" e o motivo de `frozenReason` (T06, entregue), sem nova
consulta. Nenhuma página ou item de sidebar novo.

Na F07-T02 (entregue), a página `/goal` ganha a etapa 4 de Avaliação do coach antes de salvar/criar
ou editar a Meta: chama `assessGoal` (com `goalId` na edição), mostra carregamento e erro em pt-BR,
o resumo, as evidências (Melhores tempos recentes, forma recente, benchmarks, maiores corridas,
nível e semanas até a meta) e cada inconsistência com "usar o valor conservador"/"manter meu valor";
o estado de coach indisponível aparece com "Tentar novamente" e não bloqueia o salvar, e o botão de
confirmação envia `assessmentChoices` (padrão conservador) na criação/edição. Nenhuma página,
componente, item de sidebar ou rascunho novo.

Na F07, a Sessão de benchmark (T03, entregue) usa o rótulo/cor/ícone de `training-display.ts` nas
sessões existentes; o aviso de repetição aparece nas notas da sessão e no estado do Goal, que exibe
Benchmark declarado/verificado e a data de verificação/reenvio. Na F07-T05, o Plano renderiza
`calibration-card` na semana 1 expandida e o Dashboard renderiza o mesmo cartão enquanto a
Calibração for a mais recente do Plano vigente; o cartão consulta `getCurrentCalibration`,
`retryCalibration` e `decideCalibration`, oculta `no_plan`/`not_started` e, ao rejeitar, atualiza a
visão local sem recarregar o plano. Na F07-T06, o cartão ganha a ação "Calibrar plano" e, no
sucesso, atualiza a visão para `applied` e recarrega os planos da página (lista do Plano e planos da
semana atual/seguinte no Dashboard).

Na F09, `CoachUpdatesProvider` consulta `GET /coach/updates` ao montar, ao trocar de rota e ao
recuperar foco/visibilidade da janela (só com `document.visibilityState === "visible"`), sem polling;
respostas antigas são ignoradas por uma flag `active` e pela sequência de requisições, e qualquer falha fixa `hasUnread` em falso. O
`coach-shortcut` fica oculto em `/coach/chat` e o clique abre `/coach/chat` sem marcar nada. O
`weekly-review-card` chama `markSeen` com `kind: "weekly_review"` quando `review.content` é exibido
na semana expandida, com assinatura de `status`, `content`, `metrics`, `proposals` e `lateActivities`
(o Dashboard e `/weekly-reviews/latest` não marcam); o detalhe da corrida marca `kind: "insight"`
quando `insight.content` é renderizado, sem marcar `pending`/`failed` sem texto; o feed de insights
marca em uma única chamada os itens retornados com `content` não nulo. O `markSeen` usa a resposta de
`markCoachUpdatesSeen` sem novo `GET`, é estável (`useCallback`) e captura a falha sem bloquear a
tela; falha ao consultar oculta o indicador e mantém o avatar navegável.

**F08-T01/T02/T03/T04 (entregues):** a página `/goal` removeu o campo e os estados de tempo de
3 km declarado e incluiu o dia da Sessão de benchmark (`benchmarkDate`, `type="date"`, mínimo hoje e
máximo o dia anterior à data alvo), com validação em pt-BR antes de avaliar/salvar, campo opcional
abaixo de 12 anos quando a política de idade já foi carregada, envio em `assessGoal`, `createGoal` e
`updateGoal`, propagação do `code`/`message` do servidor em pt-BR e exibição condicional do Benchmark
(só verificado ou tempo legado > 0, sem confundir Meta legada), da data da Sessão de benchmark e do
aviso de espera. Na F08-T03 (entregue), editar Meta `pending_benchmark` cujo dia salvo não mudou não
é rejeitado localmente mesmo depois de o dia passar, e excluir uma Meta no `/goal` relê `getGoals`
para mostrar a Meta anterior restaurada (ou o formulário vazio quando não houver outra). A página
`/training-plan` consulta a Meta corrente (`getGoals` + `findCurrentGoal`), mostra em
`pending_benchmark` o aviso fixo "Seu Plano será gerado depois que você concluir e parear a Sessão
de benchmark.", exibe o plano pendente de uma sessão na lista existente com "Sem pace prescrito"
para `plannedPace = 0`, oculta o bloco "Semana sem plano" na espera e não renderiza
`calibration-card` nem `weekly-review-card` sobre plano `kind = "benchmark"`; o `/dashboard` continua
lendo `getTrainingPlan` (`/current`), onde o plano pendente da semana atual alimenta o "Próximo
treino". Na F08-T02 (entregue), os candidatos da sessão pendente usam as Atividades de corrida
(`Run`/`TrailRun`/`VirtualRun`) com `startDate >= plan.createdAt`, sem a janela de semana/dia; o
cartão da sessão exibe a mensagem do servidor em pt-BR quando o vínculo é recusado com
`ACTIVITY_BEFORE_BENCHMARK`; em `plan_failed`, a tela mostra o texto fixo "Não consegui gerar seu
Plano agora. Sua Meta e seu teste estão salvos; tente novamente." com "Tentar novamente" chamando
`retryGoal`; Meta e planos são recarregados depois do retry ou do pareamento. Na F08-T03 (entregue),
o diálogo "Regerar plano" pede o dia da Sessão de benchmark (`type="date"`, mínimo hoje e máximo o
dia anterior à data alvo), valida ausência/data inválida em pt-BR antes de chamar a API sem criar
sessão, envia `{ benchmarkDate }` em `POST /training-plans/regenerate`, exibe a mensagem do servidor
em pt-BR quando a recusa volta da API e, no sucesso, fecha o diálogo e recarrega Meta e planos; em
`benchmark_failed`, `/training-plan` oculta "Semana sem plano" e exibe "Não consegui gerar sua
Sessão de benchmark agora. Sua Meta está salva; tente novamente." com "Tentar novamente" chamando
`retryGoal` e recarregando Meta e planos (inclusive quando o retry mantém `benchmark_failed`). A
validação/parse de datas de entrada fica em `lib/format.ts` (`parseDateInput`,
`formatDateInput`, `shiftDateInput`, `validateBenchmarkDateInput`), reutilizada por `/goal` e
`/training-plan`. Na F08-T04 (entregue), abaixo de 12 anos `/goal` não exige nem envia
`benchmarkDate` (validação local liberada quando a política já carregou), troca a ajuda e o resumo
pela base conservadora sem prometer a Sessão de benchmark e a Meta salva não exibe Benchmark
verificado; o diálogo "Regerar plano" de `/training-plan` também deixa o dia opcional/ignorado
abaixo de 12 anos (`regeneratePlan(undefined)`), a sessão pendente de 12–13 aparece com 4,5 km e
"Sem pace prescrito", e o cartão da Calibração usa o texto ajustado quando
`missingEvidence.benchmarkCompleted` é verdadeiro (plano novo), mantendo o texto legado quando falso.
Nenhuma página, componente ou item de sidebar novo para F08.

**F10-T03 (entregue):** a área **Treinos de força** (`/strength-workouts`) tem carregamento, vazio com
"Você ainda não tem treinos de força.", erro com tentar novamente e lista por data com nome,
situação (feito/planejado), quantidade de exercícios e "Ver treino"; funciona sem Meta ou Plano
vigente. Criar (`/strength-workouts/new`) pede data (passada, hoje ou futura), nome e pelo menos um
exercício com nome, séries, repetições e carga em kg, validando os mesmos critérios do backend em
pt-BR; escolher uma data que já tem treino (via `getStrengthWorkoutByDate` ao mudar o campo ou ao
receber `STRENGTH_WORKOUT_DATE_TAKEN` com `workoutId`) leva ao treino existente sem criar outro; o
erro preserva os campos preenchidos e permite tentar de novo. O detalhe
(`/strength-workouts/[id]`) mostra nome, data, situação e exercícios, com "Últimos registros" (até
três, vazio em pt-BR), edição de nome e exercícios antes ou depois de concluído (botão desabilitado
ou validação local impede remover todos), "Marcar como feito"/"Desfazer conclusão", diálogo
"Copiar para outra data" (data de destino ocupada leva ao treino existente), "Excluir treino de
força" com confirmação "Excluir este treino de força? Ele sai do dia do Plano, da Aderência semanal
e do histórico dos exercícios." e erro de salvar exibido em pt-BR mantendo o formulário. A validação
local pt-BR fica em `src/lib/strength-workout-form.ts` e é compartilhada pela criação e pela edição;
a lista e o detalhe formatam datas locais por `formatLocalDateLabel` de `lib/format.ts`, e criação
e edição compartilham o editor local `components/strength-workout-exercises-editor.tsx`. No Plano
(F10-T04, entregue), o dia cuja data tem Treino de força (calculada por `parseWeekStart(weekStart)`
+ `dayOrder`/`DAY_ORDER` em calendário local com `formatDateInput`, inclusive `rest`) mostra o
treino ao lado da Sessão com "Ver treino" para `/strength-workouts/[id]`; a leitura dos treinos é
um `useEffect` próprio com flag `active`, e falha nela mostra aviso não bloqueante com "Tentar
novamente" sem impedir o Plano de corrida de carregar. O Dashboard, Analytics, Próximo treino,
Volume planejado e alertas não mudam.

**F11-T03 (entregue):** o editor compartilhado por `/strength-workouts/new` e
`/strength-workouts/[id]` ganha, em cada linha de Exercício, a ação "Buscar no catálogo", que abre
na própria linha o seletor `exercise-catalog-picker` com o campo "Buscar exercício" e nenhuma busca
até o atleta digitar um termo não vazio. A busca usa `searchExerciseCatalog` após debounce de
300 ms, descarta respostas antigas e mostra "Carregando catálogo de exercícios…", cards com imagem
estática (`exerciseCatalogImageUrl`, com falha de imagem que não impede o card de mostrar nome e
atribuição nem de selecionar), nome, atribuição, crédito do autor e licença do exercício e da
imagem, "Nenhum exercício encontrado no catálogo." quando a lista vem vazia, e "Não foi possível
carregar o catálogo de exercícios. Tente novamente." com "Tentar novamente" (repete a busca do
último termo) e "Usar nome livre" disponível em todos os estados (inclusive no erro e no vazio).
Escolher um card preenche apenas o nome do
Exercício da linha via `onChange(index, "name", name)` e fecha o seletor, preservando séries,
repetições e carga; "Usar nome livre" fecha o seletor mantendo o nome livre digitado; o seletor
não altera data, nome do treino, validação nem o contrato de salvar, e a falha da busca não
bloqueia o formulário nem o salvamento. Apenas um seletor fica aberto por vez, remover a linha
fecha o seletor aberto, e a tela não importa imagem nem atribuição no treino aberto, no detalhe,
no histórico ou na cópia.

**F16-T01 (entregue) — Linguagem de teste de 3 km em `/goal` e na Avaliação:** os textos exibidos
ao atleta nessa fatia usam "teste de 3 km" no lugar de "Sessão de benchmark" e "Benchmark de 3 km";
termos canônicos permanecem em documentos, código, contrato de API e identificadores, e a exceção
de texto exibido fica registrada aqui sem mudar o `GLOSSARY.md`. Em `/goal`: label "Dia do teste de
3 km" com asterisco a partir de 12 anos e opcional abaixo disso; explicação de referência do PRD §5
(aquecimento, 3 km fortes, desaquecimento, tempo define os paces do Plano e Plano gerado depois de
concluir e enviar a corrida); abaixo de 12 anos a ajuda e o resumo mantêm a mensagem de base
conservadora direta; resumo com "Teste de 3 km" na data e "O teste de 3 km será criado antes do
Plano"; botão de criação "Salvar Meta" (edição mantém "Salvar Alterações"); as três mensagens de
`validateBenchmarkDateInput` em `lib/format.ts` e a mensagem de `INVALID_BENCHMARK_DATE` no backend
citam "teste de 3 km" sem mudar regra nem código; a Avaliação do coach mantém verificações e
escolhas e usa "Teste de 3 km verificado"/"Teste de 3 km declarado" nos rótulos de evidência (e
"Teste de 3 km verificado" na origem `benchmark` dos Melhores tempos recentes); com o coach
indisponível, o resumo de fallback e o aviso dizem que as verificações foram aplicadas, que a Meta
pode ser salva normalmente e que o Plano só será gerado depois do teste de 3 km, com variante abaixo
de 12 anos que avisa que a idade não permite o teste e que o Plano conservador será gerado direto,
mantendo "Tentar novamente" e o salvamento. `GoalsService.assess` escolhe o resumo de fallback pela
idade do perfil (`GOAL_ASSESSMENT_FALLBACK_SUMMARY` ou
`GOAL_ASSESSMENT_FALLBACK_SUMMARY_UNDER_12`). A Meta salva em `/goal` exibe "Teste de 3 km" na data
e no resultado ("verificado em <data>"/"declarado"), o aviso de espera de referência do PRD §5, a
orientação de repetição de referência do PRD §5 e, abaixo de 12 anos com `benchmarkBeforePlan`
verdadeiro e `status = active`, o aviso de base conservadora no cartão "Detalhes da Meta" lido de
`getHealthPolicy(goal.targetDistance / 1000)` (oculto enquanto carrega, em falha, com idade nula,
em Meta legada ou em `plan_failed`, sem erro novo). Nenhuma rota, contrato, regra de negócio, estado
ou componente novo.

**F16-T02 (entregue) — Linguagem de teste de 3 km em `/training-plan` e textos compartilhados:** a
nota de repetição (`BENCHMARK_RETRY_NOTE`) usa a redação de referência do PRD §5 ("Não encontrei o
trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu
Plano.") e o pareamento só grava/remove a constante, sem regra nova. Em `/training-plan`: a espera
mostra "Plano aguardando o teste de 3 km" e "Seu Plano será gerado depois que você concluir o teste
de 3 km e enviar essa corrida."; `benchmark_failed` mostra "Erro ao gerar seu teste de 3 km" e "Não
consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente."; `plan_failed` mantém
título e mensagem; o fallback do retry no cliente segue a mesma linguagem e "Tentar novamente"
continua chamando `retryGoal`. O diálogo "Regerar plano" usa o label "Dia do teste de 3 km", a
descrição do novo ciclo aguardando o teste de 3 km no dia escolhido e a mesma explicação do campo de
`/goal`; abaixo de 12 anos o dia segue opcional/ignorado, o texto fala do Plano conservador direto
e a ajuda usa a exceção de idade; a validação local reutiliza `validateBenchmarkDateInput` de
`lib/format.ts`. O texto de candidatos vazio diz "Nenhuma corrida feita depois do teste de 3 km para
vincular." e a elegibilidade de `activityCandidates` não muda. O cartão de Calibração legado mostra
"Falta concluir o teste de 3 km ou pelo menos duas sessões do plano..." e "Teste de 3 km não
concluído."; o texto do plano novo (`benchmarkCompleted` verdadeiro) permanece pedindo só as duas
sessões do plano. O rótulo do tipo `benchmark` em `training-display.ts` é "Teste de 3 km" e propaga
para Plano, Dashboard, Balanço e demais telas que o reutilizam; na sessão pendente, composição por
idade, "Sem pace prescrito" e orientação por esforço não mudam. `recent-evidence.spec.ts` e
`activity-matcher.service.spec.ts` cobrem a redação da nota, sua gravação no vínculo sem trecho e
sua remoção após o sucesso. Nenhuma rota, contrato, regra de negócio, estado ou componente novo.

Na F13-T03 (entregue), o Perfil monta `body-measurements-card` abaixo da grade existente sem
alterar os cartões de dados do atleta e política de idade; a área busca a visão em `useEffect` com
flag `active` e trata carregamento, erro com "Tentar novamente", estado sem consentimento, estado
vazio, formulário por data, último valor e histórico em pt-BR. Falha de carga fica isolada da área,
sem bloquear os dados do atleta nem a política de idade. Exclusão e revogação usam `alert-dialog` e
só chamam a API depois de confirmar; falha ao salvar mantém os valores digitados e exibe a mensagem
do servidor em pt-BR (ou fallback fixo). Nenhuma página, item de sidebar, Server Action, WebSocket,
SSE ou runner de teste novo é criado.

---

## 18. Verificação, scripts e testes

### 18.1 Frontend

| Comando | Uso |
| --- | --- |
| `npm run dev` | Dev server (o usuário mantém rodando; não iniciar/encerrar). |
| `npx tsc --noEmit` | Typecheck. |
| `npm run build` | Build de produção (nunca no diretório real com dev server ativo). |

- Não há ESLint configurado; `npm run lint` (`next lint`) é interativo e não deve ser usado.
- Para validar build sem quebrar o `.next` do usuário, copiar o projeto para `/tmp/opencode` com `node_modules` simbólico.

### 18.2 Backend

| Comando | Uso |
| --- | --- |
| `npm test` | Jest completo. |
| `npx jest <paths>` | Apenas os specs tocados. |
| `npx eslint <paths>` | Lint dos arquivos alterados. |
| `npm run build` | Build Nest. |

Configuração Jest:

- `rootDir: src`
- `testRegex: .*\.spec\.ts$`
- `moduleNameMapper`: `^src/(.*)$` e `^uuid$` → mock.

Falhas pré-existentes conhecidas (DI incompleta):

- `auth.service.spec`
- `auth.controller.spec`
- `users.service.spec`

Baseline: 3 suítes falhando. `insights.service.spec` já passa e por isso saiu da lista. Não
corrigir sem pedido explícito.

### 18.3 Testes existentes

- Backend: specs unitários por módulo, com destaque para `training-plans`, `coach`, `activity-matcher`, `health`, `achievements`, `adherence`, `activity-features`, `health-guidance`, `weekly-reviews` e `strength-workouts.service.spec.ts` (F10-T01, entregue; repositórios, transação e relógio dublados, sem Postgres/Redis/OpenAI); os casos de contexto do Balanço semanal e do chat foram entregues na F10-T02 e acrescentados aos specs puros existentes (`weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts`, `coach.service.spec.ts`, além do caso de prompt em `ai.service.spec.ts`), sem banco, Redis, OpenAI ou runner de frontend.
- Backend (F11-T01, entregue): o único spec novo é `src/exercise-catalog/exercise-catalog.service.spec.ts`, com repositório dublado e sem Postgres/Redis/OpenAI, cobrindo busca, ordenação, validação de `q`, campos sem binário, imagem por id, `404` e ausência de filtro por usuário; o controller é fino e não tem spec próprio. O script de importação e as rotas são conferidos por revisão do diff e roteiro manual; `npx jest src/exercise-catalog/exercise-catalog.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` são a verificação do backend.
- Backend (F14-T01, entregue): o único spec novo é `src/health-conditions/health-conditions.service.spec.ts`, com repositórios, transação e relógio dublados e sem Postgres/Redis/OpenAI, cobrindo consentimento idempotente, revogação transacional, CRUD, validação, restrição fixa/combinada, snapshot, escopo por `userId`, erros e ausência de log; o controller é fino e não tem spec próprio. `npx jest src/health-conditions/health-conditions.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` são a verificação do backend.
- Frontend: não há suíte de testes automatizados no repositório; a F09-T02 e a F10-T03 mantêm a prova
  de frontend por `npx tsc --noEmit` e pelo roteiro manual da spec §8.3.
- Frontend (F11-T03, entregue): sem runner novo; o seletor do Catálogo de exercícios e a integração
  no editor compartilhado são provados por `npx tsc --noEmit` e pelo roteiro manual da F11 §8.3
  (passos 1–6 e 8) com o catálogo inicial da F11-T02, sem spec de frontend nem alteração dos specs
  do backend.
- F12-T01 (entregue): o spec novo `src/training-volume/training-volume.service.spec.ts`, com
  repositórios e relógio dublados e sem banco/Redis/OpenAI, cobre a leitura semanal (semana atual,
  normalização de `weekStart`, `INVALID_WEEK`, plano/`planned_meters`, semana futura e forma
  `snake_case`), a regra do Alerta de excesso (margens de 1 km + 15%, média das 3 semanas dividida
  por 3, base mínima de 2 semanas, força estritamente acima de 120%, frequência de 7 dias/6
  consecutivos com força, ordem e mensagens pt-BR, futuro/sem dados/sem base, agravante de Check-in,
  recálculo após correção e escopo por `userId`) e o Check-in (criação nos quatro níveis, nota
  trimada/vazia `null`/teto 500, edição preservando `id`, congelamento/futuro/`INVALID_WEEK`/
  `INVALID_CHECKIN` sem alterar, histórico decrescente com ou sem Meta/Plano e isolamento por
  usuário); `npx jest src/training-volume/training-volume.service.spec.ts`, `npx eslint` nos
  arquivos TS alterados e `npm run build` passam. Os casos nos specs puros existentes
  (`weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts`, `coach.service.spec.ts`,
  `proposal-validation.service.spec.ts`, `strength-workouts.service.spec.ts`,
  `ai.service.spec.ts`) e o frontend (`npx tsc --noEmit` + roteiro manual) seguem planejados nas
  tarefas 02–05.

### 18.4 Pipelines GitHub Actions

#### Frontend — `.github/workflows/frontend-ci.yml`

- Repositório: `veltra-frontend` (raiz).
- Gatilhos: `push` e `pull_request` para `main` com mudanças em `veltra-frontend/**` ou no próprio workflow; `workflow_dispatch`.
- Runner: `ubuntu-latest`, Node 20, cache `npm` por `veltra-frontend/package-lock.json`.
- Job `quality`:
  1. `npm ci`.
  2. `npx tsc --noEmit`.
  3. `npm run build`.
- `NEXT_TELEMETRY_DISABLED=1`.
- Concorrência por ref com `cancel-in-progress: true`.

#### Backend — `.github/workflows/backend-ci.yml`

- Repositório: `veltra-backend` (repo próprio).
- Gatilhos: `push` e `pull_request` para `main` e `develop`; `workflow_dispatch`.
- Runner: `ubuntu-latest`, Node 20, cache `npm`.
- Checkout com `fetch-depth: 0` para permitir o diff de lint.
- Job `quality`:
  1. `npm ci`.
  2. Lint incremental: descobre os arquivos `src/**/*.ts` e `test/**/*.ts` alterados via `git diff` contra a base do PR (ou o commit anterior no push) e roda `npx eslint` apenas neles. Se não houver base de diff, o lint é ignorado.
  3. `npm run build`.
  4. `npx jest --runInBand` ignorando as 3 suítes de DI conhecidas (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`).
- Concorrência por ref com `cancel-in-progress: true`.

#### Regras de CI/CD

- Nenhum pipeline inicia `npm run dev`.
- Containers de Postgres/Redis, quando necessários, devem ser efêmeros (services do runner), nunca os containers locais do usuário.
- Segredos vêm de secrets/variáveis do GitHub, nunca do repositório.
- O deploy/CD automático ainda não está configurado; depende da definição do alvo de hospedagem e de migrations.

---

## 19. Receitas de extensão

### 19.1 Novo endpoint autenticado

1. Criar DTO com `class-validator` se houver body/query.
2. No controller, resolver `userId` via `AuthSessionService.resolveUserId(req)`.
3. No service, filtrar sempre por `user: { id: userId }` ou `userId`.
4. Adicionar a rota à tabela da API no HLD.
5. Documentar regras/contrato no LLD.
6. Criar/atualizar spec quando o comportamento for não trivial.

A F06 segue esta receita nas rotas de Health guidance: leitura por conversa e decisão desde a T03;
relato ativo e follow-up desde a T05. A F10-T01 (entregue) segue esta receita nas nove rotas de
`/strength-workouts` (`§8.18`), com DTOs, `AuthSessionService.resolveUserId(req)`, escopo por
`userId` e registro no HLD §8. A F11-T01 (entregue) segue a receita nas duas rotas de
`/exercise-catalog` (`§8.19`), autenticadas por `resolveUserId(req)` e com a exceção justificada de
não filtrar por `userId` porque a tabela `exercise_catalog_items` é referência global sem dado
pessoal; controller fino sem spec próprio. A F14-T01 (entregue) segue a receita nas seis rotas de
`/health-conditions` (`§5.7`), com DTOs, `AuthSessionService.resolveUserId(req)`, escopo por
`userId`, erros `{ code, message }` e controller fino sem spec próprio.

### 19.2 Nova entidade

1. Criar entity com `@PrimaryColumn("uuid")`, `@BeforeInsert` gerando `uuidv7()`.
2. Definir relações e `onDelete` coerentes.
3. Garantir que o módulo registre a entidade em `TypeOrmModule.forFeature`.
4. Atualizar o modelo de dados no HLD e LLD.
5. Se houver nova coluna sensível, não logar valores.

A F06 segue esta receita em `discomfort_reports` (entregue na T01); as colunas de risco e de retorno
são preenchidas pelas tarefas seguintes. A Calibração (F07-T05) segue a receita em
`plan_calibrations`, com `planId` único e FK em cascata para `training_plans`. A F10-T01 (entregue)
segue a receita em `strength_workouts` (UUID v7, único `(userId, date)`) e
`strength_workout_exercises` (FK em cascata para o treino). A F11-T01 (entregue) segue a receita em
`exercise_catalog_items` (UUID v7, único `sourceId`, sem `userId` nem FK, referência global sem dado
pessoal). A F14-T01 (entregue) segue a receita em `health_conditions` (UUID v7, `userId` sem FK,
índice não único `IDX_health_conditions_user`, sem `CHECK`, `§4.1` e `§5.7`).

### 19.3 Nova página no frontend

1. Criar `src/app/(authenticated)/<rota>/page.tsx` como client component.
2. Buscar dados em `useEffect` com flag `active` para evitar updates após unmount.
3. Tratar carregamento, vazio e erro.
4. Reutilizar `Header`, `PerformanceCard`, `DataDisplay`, `StatItem` e helpers de `lib/format.ts`.
5. Adicionar o item em `components/sidebar.tsx`.
6. Reutilizar `training-display.ts` em vez de duplicar cores/labels de treino.
7. Atualizar a tabela de páginas no HLD.

### 19.4 Nova regra de IA

1. Definir o contexto em um builder puro (como `activity-insight-context.ts`).
2. Adicionar prompt e parsing em `ai.service.ts`.
3. Declarar a tarefa em `AiTask`, o tier em `decide` e o teto de tokens em `MAX_TOKENS_BY_TASK`.
4. Nunca permitir que a IA grave direto no banco.
5. Se gerar proposta, validar no service de domínio antes de expor.
6. Documentar os limites, timeouts, tier e códigos de rejeição no LLD.

O balanço semanal (`weekly_review`, §11.9) segue esta receita: contexto puro em
`weekly-review-context.ts`, prompt e parser no `AiService`, tarefa declarada em `AiTask`, tier em
`decide` e teto em `MAX_TOKENS_BY_TASK`, sem nenhuma escrita de sessão.

O relato de desconforto (F06) também segue: a classificação é uma tarefa própria
(`health_guidance`, §12), o prompt e o parser ficam no `AiService`, e nenhuma proposta de sessão é
escrita pela IA — só o endpoint acionado pelo atleta aplica.

A F10-T03 (entregue) seguiu a receita de página no frontend nas rotas `/strength-workouts`,
`/strength-workouts/new` e `/strength-workouts/[id]`, com item "Treinos de força" na sidebar; não há
regra de IA nem endpoint novo nessa receita além dos de `§8.18`.

A F12 (planejado) segue as receitas: `GET /training-volume/weekly`, `GET /weekly-checkins`,
`PUT /weekly-checkins/:weekStart` e `POST /coach/messages/:messageId/proposals/:proposalKey/decision`
(`§19.1`); entidade `weekly_checkins` (`§19.2`); sem página ou item de sidebar novos, apenas
componentes reutilizáveis no Dashboard/Balanço/chat (`§19.3` para o molde, não aplicável a página);
o bloco de volume/Check-in e a regra de prompt/parsing de proposta de força seguem `§19.4` sem nova
tarefa de IA.

A F07 segue as quatro receitas: a Avaliação (T02, entregue) cria `POST /goals/assessment`
(§19.1) e usa a tarefa `goal_assessment` (§19.4) só para o resumo; a Calibração (F07-T05) cria a
entidade `plan_calibrations` (§19.2) e as rotas autenticadas `GET /training-plans/calibration`,
`POST .../retry` e `POST .../:calibrationId/decision` (§19.1), com a decisão `applied` e a
aplicação transacional (`F07-T06`); a Sessão de benchmark (F07-T03, entregue)
estende o tipo de sessão e o pareamento sem entidade nova; o `calibration-card` segue o molde de
componente reutilizável do design system sem página nova (§19.3 para o molde de página, não
aplicável aqui).

A F10-T02 (entregue) não cria regra de IA nova: amplia o contexto e o prompt de `coach_reply` e
`weekly_review` com os Treinos de força, sem nova tarefa, tier, teto, proposta ou escrita de treino
(`§8.18`, `§11.3`, `§11.9`, `§12`).

A F09 entregou no backend as rotas `GET /coach/updates` e `POST /coach/updates/seen` (§19.1) e a
entidade `coach_update_marks` (§19.2), e no frontend o `coach-shortcut` (§17.5), que segue o molde de
componente reutilizável do design system, sem página, item de sidebar ou regra de IA nova; o consumo
das rotas fica em `coach-updates.ts` (§17.3) e no `CoachUpdatesProvider` (§17.6).

A F08-T01 (entregue) estendeu `goals`/`training_plans` com colunas e estados (`§8.17`), sem entidade,
página ou regra de IA nova (a geração da Sessão de benchmark é determinística). A F08-T02 (entregue)
adicionou a rota autenticada `POST /goals/:id/retry` (`@HttpCode(200)`, escopo `id + userId`,
`404 GOAL_NOT_FOUND` e `400 GOAL_NOT_RETRYABLE`, delegando a
`TrainingPlansService.generatePlanAfterBenchmark`), o disparo da geração pós-benchmark pelo pareamento
e o `forwardRef` entre `TrainingPlansService`/`ActivityMatcherService`, sem entidade, tabela, evento,
página nova ou regra de IA (a geração do Plano é determinística; a anotação em background segue a
mesma da `§8.2`). Na F08-T03 (entregue), `POST /goals/:id/retry` também cobre `benchmark_failed` via
`TrainingPlansService.retryBenchmarkCycle`, `POST /training-plans/regenerate` recebe
`RegeneratePlanDto` (`{ benchmarkDate?: string }`, validado no service) e devolve
`{ regenerated: true }` sem `weeks` ao iniciar o ciclo pendente, `PUT /goals/:id` remarca o pendente
ou inicia novo ciclo, e `PUT /training-plans/:planId/sessions/:sessionId` remarca `goals.benchmarkDate`
ao mudar o dia da Sessão de benchmark pendente; nenhuma rota, tabela, evento, página ou regra de IA
nova é criada.

---

## 20. Lacunas e cuidados conhecidos

- **Dados estáticos em Análises**: os gráficos de distância semanal, ritmo e zonas de FC ainda usam constantes de demonstração.
- **Embedding sem busca**: o vetor é gerado apenas no `create` manual (`POST /activities`); webhook/resync usam `upsert` com `generateAI = false` e não geram embedding. Não há consulta por similaridade.
- **Dimensão do vetor**: `1563` na entidade vs `1536` do modelo.
- **Embedding com fallback de mesmo modelo**: o OpenCode Go gera o vetor primeiro (`text-embedding-3-small` por padrão) e o OpenAI é o fallback com o mesmo modelo; o DeepSeek não oferece endpoint de embedding. Se os dois falharem, a corrida não ganha embedding e o fluxo segue. Mudar o modelo de embedding exige revisar dimensão e compatibilidade dos vetores; a busca semântica continua fora de escopo.
- **Sincronização no login**: `UsersService.createOrUpdate` importa todo o histórico; em contas grandes pode demorar.
- **Worker do webhook**: roda no processo da API; não há garantia de processamento único entre múltiplas instâncias (a fila Redis evita perda, mas não coordena concorrência).
- **Eventos falhos**: ficam em `strava:events:failed` sem painel/retry automático.
- **Atividade de dono divergente**: um evento cujo `owner_id` não é o dono da atividade gravada é ignorado sem erro nem re-tentativa, porque `activities.activityStravaId` é único e o registro não pode ser reatribuído a outro atleta; o evento não aparece na lista de falhas.
- **Atividade legada sem dono**: como `findByStravaId` e `upsert` resolvem pelo par `activityStravaId` + dono, uma atividade gravada sem `userId` (legado anterior ao escopo por usuário) fica invisível para a ingestão: não é atualizada nem apagada pelo webhook, e o ID bloqueia a criação de um registro novo por causa da coluna única. Não há script nem migration para reatribuí-la.
- **Consentimento de saúde**: as políticas de idade são aplicadas mesmo sem consentimento registrado.
- **`ENCRYPTION_KEY`**: variável existente só no `.env` local (ausente do `.env.example`), sem uso no código.
- **Observabilidade**: apenas logs (`console.info`, `console.warn` e `console.error`); o log de uso de IA registra o fornecedor que atendeu (`provider=...`), mas não há métricas, tracing nem alerta de disponibilidade por fornecedor.
- **Testes do backend**: baseline com 3 suítes falhando por DI (`insights.service.spec` já passa); o CI as ignora até serem corrigidas.
- **Lint do backend**: baseline com erros pré-existentes; o CI faz lint apenas dos arquivos TS alterados.
- **Lint do frontend**: não configurado.
- **CD/deploy**: o CI existe, mas não há deploy automático nem migrations versionadas.
- **Fuso do atleta na análise**: `GET /analytics/weekly` usa o horário local do servidor e `start_date`, não o fuso do atleta; `start_date_local` não é gravado de forma confiável pela sincronização de login. Se o produto exigir o fuso do atleta, é funcionalidade própria.
- **Descanso legado**: planos já gravados com sessão de descanso concluída ou com vínculo são normalizados apenas na leitura; o banco continua com o estado antigo e não há script nem migration.
- **Unidade de `plannedWeeklyKm`**: o nome diz “Km”, mas o valor está em metros e é derivado das sessões; quem ler o campo precisa tratar a unidade.
- **Trava só nas rotas de edição**: `PUT .../sessions/:sessionId` e `PUT .../sessions/batch` travam a linha do plano; geração, pareamento e ajuste de volume não travam, então uma geração concorrente com uma edição pode sobrescrever a semana em edição. Na F08-T01/T02/T03, o início do ciclo (criação, edição de Meta `active`/`benchmark_failed`/`plan_failed`, `POST /training-plans/regenerate`), a geração pós-benchmark e o retry (`plan_failed` e `benchmark_failed`) usam a trava `plan-cycle:attempt:<goalId>`, mas a edição de sessão (inclusive a remarcação do dia pendente, transacional no plano/Meta) e o pareamento em si continuam sem a mesma trava, e a tolerância a Redis fora mantém a corrida possível.
- **Custo do backfill em leitura**: cada plano da semana atual sem `focus` e `coachNotes` pode gerar uma revisão por minuto enquanto for aberto. A trava de 60 s, o recorte da semana atual e a condição de anotação ausente limitam o gasto; se o fornecedor nunca voltar, a leitura continua rápida porque o disparo não tem `await`.
- **Balanço semanal sem cron**: o artefato nasce, é atualizado e finaliza na leitura, ou no pedido explícito, sem agendador. Abrir muitas semanas antigas elegíveis gera uma chamada premium por semana; o hash de insumo e a trava de 60 s limitam repetição com a mesma entrada, mas não há orçamento por atleta. A finalização depende de alguém abrir a semana depois do domingo; uma atividade que chega antes dessa primeira leitura entra no retrato final sem a nota de atraso.
- **Aplicação de proposta não atômica (balanço semanal)**: o `PUT` da sessão muda o plano e a decisão `applied` é registrada numa segunda chamada; se a segunda falhar, o plano mudou sem histórico. A tela permite reenviar enquanto a proposta vigente existir, e um endpoint próprio de aplicação ficou descartado. No relato de orientação (F06, entregue na T03), o endpoint aplica e grava a decisão na mesma chamada, mas a edição de sessão roda na própria transação: a janela entre o plano e a decisão continua existindo. O balanço segue com a lacuna.
- **Proposta que envelhece**: a proposta é validada na geração, mas pode apontar para uma sessão editada ou passada antes do clique. A tela só oferece semanas futuras e o `PUT` revalida dia, idade, volume e qualidade, mas não recusa sessão passada; o chat tem a mesma lacuna. A decisão do relato (T03) revalida pelo `PUT` e recusa sessão concluída como `PAST_OR_REST`, e o relato fechado por escalada de risco devolve `PROPOSAL_NOT_FOUND`.
- **Sem índice único de dia**: a garantia de dia único na edição é da validação no estado final dentro da transação; o armazenamento continua sem restrição, e a garantia de banco segue com a feature de migrations.
- **Ordem de trava no ajuste de volume**: o ajuste grava as sessões antes de atualizar o plano, ao contrário da edição (plano → sessões); uma edição concorrente com o pareamento da mesma sessão pode, em tese, ser abortada pelo Postgres por deadlock, sem deixar dado inconsistente.
- **Relato de desconforto (F06)**: a classificação de risco é feita por IA, sem revisão humana; a lista clínica dos sinais ainda será validada por profissional de saúde e a dúvida cai em `professional`. Cada mensagem de saúde paga duas chamadas (classificação premium + resposta do coach), sem orçamento por atleta.
- **Sessão de retorno (F06, entregue na T04)**: usa 3 km fixos e o pace de recuperação do plano; a idade é validada na proposta e de novo na edição de sessão. O atleta pode editar a sessão depois, e a leitura fecha o relato se ela for removida ou convertida em `rest`.
- **Acompanhamento da sessão de retorno (F06, entregue na T05)**: a pergunta só nasce na primeira leitura da conversa ou do plano, sem push nem cron; até o atleta abrir o produto e responder, o relato fica em `awaiting_follow_up` e a pergunta não se repete.
- **Congelamento (F06, entregue na T06)**: cobre até 2 semanas seguintes existentes, preserva `race` do corte (ela continua no volume da semana e na base) e os pisos do ajuste de volume podem deixar o volume final um pouco acima da base; a base é recalculada no apply e a idempotência não deixa o volume abaixo dela. Não há endpoint de descongelar: a progressão original volta depois da janela.
- **Histórico do relato (F06, entregue na T01/T03)**: o relato e as decisões são apagados junto com a conversa; não há retenção própria, exportação nem compartilhamento. É uma decisão de privacidade, não um efeito colateral.
- **Sem migration (F06)**: `discomfort_reports` e as colunas `frozenAt`/`frozenReason` não têm migration versionada; desenvolvimento depende de `synchronize` e produção continua bloqueada pela lacuna de migrations.
- **Sem migration (F07-T04)**: `activities.suffer_score` não tem migration versionada; desenvolvimento depende de `synchronize` e produção continua dependente da lacuna de migrations.
- **Medidas corporais (F13-T01, backend entregue)**: `body_measurements` e `users.bodyMeasurementsConsentAt` seguem sem migration versionada; desenvolvimento depende de `synchronize` e produção continua dependente da lacuna de migrations. O consentimento de medidas é separado do de saúde e não muda por `PATCH /users/me`; revogar apaga as medidas e o instante na mesma transação. O último valor e o histórico são derivados na leitura, sem coluna persistida; o snapshot interno para o coach limita o histórico a 20 registros e é nulo sem consentimento ou sem medidas. Positividade e “ao menos um valor” são validados no service/DTO, sem `CHECK`; valores de medidas não são logados. A cobertura desta entrega é o spec unitário do service (controller fino sem spec próprio); a integração no chat/Balanço já entrou na F13-T02 e a área no Perfil na F13-T03 (entregue).
- **Condições de saúde (F14-T01, backend entregue)**: `health_conditions` e `users.healthConditionConsentAt` seguem sem migration versionada; desenvolvimento depende de `synchronize` e produção continua dependente da lacuna de migrations. O consentimento de condição é separado do de saúde e do de medidas e não muda por `PATCH /users/me`; revogar limpa o instante e apaga todas as condições do atleta na mesma transação, sem tocar Plano, Medidas corporais ou outros consentimentos. Categoria fechada e detalhe (até 500 caracteres, `trim`, vazio→`null`) são validados no service/DTO, sem `CHECK`; nenhum valor de categoria/detalhe é logado. A restrição fixa e combinada e o snapshot interno são derivados no serviço/helper puro; as mutações devolvem `planAdjustment: null` nesta entrega. A cobertura é o spec unitário do service (controller fino sem spec próprio); ajuste imediato, geração, calibração, coach e interface seguem nas tarefas 02–07.
- **Medidas corporais no coach (F13-T02, entregue)**: o chat e o Balanço semanal consomem `BodyMeasurementsService.getSnapshot` (último valor por campo + até 20 registros recentes) só com consentimento e registros; o bloco de Medidas corporais entra no contexto do chat (compartilhado por `POST /coach/chat` e `POST /coach/chat/stream`) e `bodyMeasurements` entra no contexto (`medidasCorporais`) e no hash do Balanço. O hash cobre exatamente o snapshot enviado; mudar uma medida muda o hash e faz a revisão `partial` ser regerada na próxima leitura, sob o hash e a trava de 60 s existentes, sem bloquear na IA, enquanto a `final` permanece congelada; sem snapshot o hash existente não muda. A regra compartilhada `BODY_MEASUREMENTS_RULES` entra nos prompts de `coach_reply` e `weekly_review` sem tarefa, tier, timeout, teto, fornecedor, porta, tipo de proposta ou mudança em `ProposalValidationService`; medidas não alteram plano, política de idade, alerta de saúde, analytics, aderência, conquistas, insights nem `coach-updates`. O custo pode acionar uma regeração `partial` por mudança de snapshot e continua sem orçamento por atleta. A cobertura são asserções nos specs existentes de `CoachService`, `AiService`, `WeeklyReviewContext` e `WeeklyReviewsService`.
- **Planos órfãos antigos**: planos e revisões deixados por exclusões de meta anteriores à exclusão transacional continuam no banco; ficam apenas ocultos pelo plano vigente (`F05-T07`) — fora de `GET /training-plans`, sem resolver balanço (`no_plan`/`NO_PLAN`), fora de `latest` e sem disparar IA —, sem limpeza única nesta entrega.
- **Medidas corporais no Perfil (F13-T03, entregue)**: a área `body-measurements-card` vive em `/profile` sem página, item de sidebar, Server Action, WebSocket ou SSE novo e isola carregamento/erro do restante do Perfil; consentimento, formulário por data, último valor, histórico, edição, exclusão e revogação seguem o contrato de `§5.6` e `§17.6`. Salvar vazio ou com data futura depende da validação do servidor, exibindo a mensagem em pt-BR; falha ao salvar mantém os valores digitados. A prova é `npx tsc --noEmit` e o roteiro manual da spec §8.3, sem runner de testes de frontend; datas são formatadas como calendário local para não deslocar o dia em fusos negativos.
- **Metodologia baseada em evidência só para planos novos (F07-T01, entregue)**: paces VDOT/fallback, teto efetivo, fases, deload, taper, 80/20 e guarda de salto valem para geração e regeneração explícita; planos existentes não são recalculados nem recebem benchmark retroativo, então planos antigos e novos podem conviver com regras diferentes até a próxima regeneração.
- **Exclusão da meta apaga histórico**: por desenho do PRD, excluir a meta remove também as semanas passadas e o histórico de balanços, propostas e decisões daquele plano; não há arquivo nem retenção.
- **Benchmark e extração (F07-T03, entregue)**: a extração do trecho de 3 km depende de voltas (`laps`) ou de atividade inteira com ~3 km; sem isso, o Benchmark anterior permanece e a pessoa recebe a orientação de repetir registrando a volta de 3 km. Abaixo de 12 anos a política de idade impede a Sessão de benchmark, e o plano fica conservador sem medição. `suffer_score` só existe quando o detalhe da atividade o traz (F07-T04).
- **Calibração do plano (F07-T05/T06)**: o artefato nasce, atualiza e finaliza na leitura (sem cron), uma linha por plano da semana 1; uma semana 1 nunca aberta não produz calibração nem cobra geração. O hash do insumo evita regerar com a mesma entrada e a trava de 60 s limita tentativas; `failed` grava conteúdo nulo e só o `retry` gera de novo; a primeira leitura após o domingo gera o retrato `final` uma vez. A aplicação transacional (`F07-T06`) recalcula o pacote no estado atual, só altera sessões futuras alvo, preserva `frozenAt` do F06, `race`, Semana 1, passado e concluídas, grava `plannedWeeklyKm` das semanas tocadas e só marca `applied` depois; erro de regra aborta sem decisão e a Calibração continua disponível. Sem migration versionada, a entidade `plan_calibrations` depende de `synchronize` em desenvolvimento.
- **Avaliação do coach (F07, planejado)**: a prévia não é persistida e o resumo de IA é a única parte opcional; o timeout de 20 s pode adiar a resposta quando o fornecedor está lento, caindo no texto fixo e no plano conservador. Não há orçamento por atleta para essa chamada premium.
- **Novidade do coach (F09, backend entregue)**: o primeiro acesso bem-sucedido define o baseline, inclusive o que foi gerado enquanto a rota de novidade estava indisponível. `GET /coach/updates` recalcula métricas e versões dos balanços do plano vigente e dos insights concluídos a cada chamada, sem cache, e consulta as atividades da semana por revisão. `POST /coach/updates/seen` marca a versão vigente no servidor: uma geração concorrente entre a tela e a marcação pode marcar como visto um conteúdo que o atleta ainda não viu. A nova entidade/coluna segue sem migration versionada.
- **Atalho do coach (F09, entregue)**: o indicador só atualiza na montagem/troca de rota/foco/visibilidade e pela resposta de marcar visto, sem polling nem push; conteúdo gerado em background aparece na próxima atualização. Falha ao consultar mantém o indicador oculto e o avatar navegável; falha ao marcar não apaga o conteúdo exibido nem bloqueia a tela.
- **Treino de força (F10-T01/T02/T03, backend, contexto e telas entregues)**: o treino tem data local `YYYY-MM-DD` e um por data/atleta (`unique (userId, date)`); não é Sessão nem Atividade e não altera Analytics, Próximo treino, Dashboard, Volume planejado, alertas nem Política de idade. O nome do exercício é livre (catálogo na F11) e séries/repetições/carga são uniformes por exercício. O histórico de "Últimos registros" é derivado (até três treinos concluídos do mesmo atleta com nome exato após trim, excluindo o treino aberto) e usa os valores atuais; editar um concluído atualiza o histórico e excluir remove das consultas. A F10-T01 entregou as tabelas `strength_workouts`/`strength_workout_exercises`, o módulo `strength-workouts`, as nove rotas e o spec `strength-workouts.service.spec.ts`; a F10-T02 entregou a Aderência semanal somando Treinos de força de semanas do Plano vigente (texto `final` mantido, só métricas recalculadas), o contexto/hash do Balanço com `treinosDeForca` (janela local da semana) e o contexto do chat com os treinos de 14 dias atrás a 14 dias à frente (no máximo 29), com os prompts do chat e de `weekly_review` só para comentário em texto, sem criar, alterar ou propor Treino de força e com Propostas restritas a Sessões de corrida. A F10-T03 entregou o client (`strength-workouts.ts`), os tipos, o `workoutId` no `ApiError`, a validação local pt-BR (`strength-workout-form.ts`), o item "Treinos de força" na sidebar e as páginas `/strength-workouts`, `/strength-workouts/new` e `/strength-workouts/[id]`, com prova por `npx tsc --noEmit` e roteiro manual. O bloco no Plano e o rótulo "Aderência" do cartão seguem planejados na tarefa 04. As tabelas novas seguem sem migration versionada e não há limite de 20 porque a unicidade por data limita a janela do chat a 29. O fuso continua sendo o local do servidor e o custo de contexto cresce com os exercícios dentro da janela limitada, sem chamada ou teto novos.
- **Catálogo de exercícios (F11-T01, entregue)**: `exercise_catalog_items` é referência global sem `userId`/FK e sem migration versionada, dependendo de `synchronize` em desenvolvimento; a imagem estática fica em `bytea`, cresce o tamanho das linhas e é lida em rota separada (`imageData` fora da busca). A curadoria inicial mínima é um manifesto versionado + script transacional por `sourceId`, fora do runtime da API e sem chamada externa em tempo real; o script recusa manifesto inválido/GIF/vídeo/animação e valida cobertura (≥21, ≥3 por grupo), mas não valida a exatidão jurídica de licenças. A busca é textual por nome, sem paginação, filtros ou busca semântica; com o subconjunto inicial pequeno o custo é baixo. O atleta não escreve no catálogo e não há painel administrativo. A prova é o spec único do service com repositório dublado e o roteiro manual (controller fino sem spec próprio; frontend entregue na F11-T03).
- **Frontend do catálogo (F11-T03, entregue)**: o seletor do Catálogo de exercícios vive em `components/exercise-catalog-picker.tsx`, fora de `components/ui`, dentro do editor compartilhado do Treino de força; não há runner de teste de frontend, então a prova é `npx tsc --noEmit` e o roteiro manual da F11 §8.3. A imagem é carregada por `<img>` autenticado pelo cookie de sessão (em produção `sameSite=none`/`secure` como o restante do app); falha na imagem mantém o card com nome/atribuição e selecionável, e falha na busca não bloqueia o formulário nem o salvamento. O seletor reutiliza tokens e componentes existentes, sem token ou componente novo em `ui`, sem página, item de sidebar, Server Action, WebSocket ou SSE; o treino aberto, detalhe, histórico e cópia continuam sem imagem nem atribuição.
- **Volume híbrido e Check-in (F12-T01, backend entregue; demais tarefas planejadas)**: `weekly_checkins` e as três rotas do módulo `training-volume` foram entregues sem migration versionada (dependem de `synchronize` em desenvolvimento); `coach_messages.decisions` e as demais integrações/rotas da F12 seguem planejados nas tarefas 02–05, também sem migration. O Alerta de excesso não é persistido nem dispensável e é recalculado na leitura, com custo proporcional a até 4 semanas de atividades/Treinos de força por consulta; o fuso é o local do servidor (mesma lacuna de `§14`/`§20` para o atleta), então virada de dia/semana no fuso do servidor pode deslocar o congelamento do Check-in e o dia treinado; `strength_volume_sets` não converte km em Séries; o Check-in não é diagnóstico nem altera o Alerta de saúde. As Propostas de força do chat/Balanço têm aplicação atômica, mas a proposta pode envelhecer entre a geração e a decisão e é recusada em pt-BR sem alterar nada; a `final` do Balanço não gera propostas novas de força e mantém as existentes; o contexto cresce com 4 semanas de volume/check-in e até 15/21 alvos de força, sem teto de tokens novo nem orçamento por atleta. A cobertura da T01 é o spec novo do `TrainingVolumeService`; os casos nos specs puros existentes e o frontend sem runner seguem nas tarefas 02–05.
- **Benchmark antes do Plano (F08 — T01/T02/T03/T04 entregues)**: a F08-T01 entregou as colunas `goals.benchmarkDate`/`goals.benchmarkBeforePlan` e `training_plans.kind`/`supersededAt`, os estados do ciclo, a validação do dia (`INVALID_BENCHMARK_DATE`), a criação da Meta em `pending_benchmark`/`benchmark_failed` com o plano pendente de uma única Sessão de benchmark de 6,5 km e `plannedPace = 0`, a leitura filtrada da espera com `findActiveGoal` nulo, `update` aceitando `benchmarkDate` sem `status` e a trava `plan-cycle:attempt:<goalId>` no início do ciclo (tolerante a Redis fora). A F08-T02 entregou o pareamento manual/automático por `plan.createdAt` com `400 ACTIVITY_BEFORE_BENCHMARK`, extração do trecho de 3 km que grava o Benchmark verificado e dispara a geração automática do Plano com a metodologia F07 sem Sessão de benchmark na semana 1, início pela regra de `§8.17`, remoção do pendente, `superseded` de planos/Metas anteriores no sucesso, limpeza transacional de planos parciais e `plan_failed` na falha, retry explícito de `plan_failed` em `POST /goals/:id/retry` (sem cron nem job automático), `plan-cycle:attempt:<goalId>` na geração/retry e no frontend os candidatos por `plan.createdAt`, erro do vínculo e erro/retry de `plan_failed`. A F08-T03 entregou a remarcação do mesmo plano/sessão pendente sem duplicar (edição da Meta e da sessão, com validação do novo dia), o novo ciclo por edição de Meta `active`/`benchmark_failed`/`plan_failed` e por `POST /training-plans/regenerate` com `{ benchmarkDate }` marcando os planos `plan` da mesma Meta com `supersededAt`, a restauração da Meta/Plano anteriores ao excluir a Meta nova em espera, o retry de `benchmark_failed` recriando o único pendente removendo restos sob a mesma trava, a falha `benchmark_failed` sem parcial e o frontend com diálogo de regeneração, erro/retry da Sessão de benchmark e recarga de Meta/planos. A F08-T04 entregou a exceção abaixo de 12 anos (`benchmarkDate` opcional/ignorado, Plano conservador direto via `generateConservativePlanForMinor` sem Melhores tempos recentes nem Benchmark verificado, `plan_failed`/retry), a composição de 4,5 km entre 12 e 13 anos no plano pendente e a Calibração de plano novo exigindo duas sessões não-descanso concluídas na semana 1 (`missingEvidence.benchmarkCompleted = true`, texto ajustado, teste pré-Plano fora, legado preservado). A geração continua sem transação única entre perfil e planos e os nascimentos de ciclo são transacionais para não deixar pendente parcial; planos legados não mudam e não recebem benchmark retroativo. As novas colunas seguem sem migration versionada, dependendo de `synchronize` em desenvolvimento.

---

## 21. Referências

- [HLD — High-Level Design](./hld.md)
- [AGENTS.md](../AGENTS.md)
- [README do frontend](../veltra-frontend/README.md)
- [README do backend](../veltra-backend/README.md)
