# Plano da F05-T02: Balanço da semana na leitura

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta com plano na semana atual e o longão concluído, quando ele abre a semana pela primeira vez, então a resposta chega como `pending` sem esperar a IA; quando a geração termina e ele lê a mesma semana de novo, então a resposta vem `partial`, com `content` em pt-BR (`overview`, `wentWell`, `toImprove`, `goalLink`) e `metrics` preenchidas, sem pedido explícito.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "grava a revisão pendente e devolve parcial na leitura seguinte com o longão concluído".

### CA2

**Marca:** teste de unidade

**Cenário:** Dada uma semana sem plano, uma semana futura com plano e uma semana começada sem âncora cumprida, quando cada uma é lida, então elas devolvem `no_plan`, `not_started` e `waiting_anchor`, respectivamente, e `AiService.generateWeeklyReview` não é chamado em nenhuma delas.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "não chama a IA sem plano, em semana futura ou sem âncora".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um plano com longão, sessões de qualidade, descanso, sessões pareadas e corridas extras, quando as métricas da semana são calculadas, então o volume planejado vem das sessões não-descanso e o realizado das corridas em `RUN_SPORTS` com `start_date` em `[weekStart, weekEnd)`; descanso não entra; longão e qualidade aparecem como cumprido, omitido, trocado ou pendente; o pace vem das sessões pareadas; as extras ficam separadas; e `noRuns`/`noRunSessions` sinalizam semana sem corrida e plano sem sessão de corrida.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-review-context.spec.ts` — "calcula volume, longão, qualidade e pace na janela da semana", "separa atividades extras e ignora descanso" e "sinaliza semana sem corrida e plano sem sessão de corrida".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta com uma revisão na semana, quando chegam leituras concorrentes ou a semana é lida por outro atleta, então o mesmo plano continua com uma única revisão e a revisão de outro atleta não é devolvida; no roteiro manual da spec §8.3, o cartão aparece só na semana atual ou passada expandida e trata carregamento, `waiting_anchor`, `pending` e `failed`.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "mantém uma revisão por plano sob leituras concorrentes" e "não devolve revisão de outro atleta"; roteiro manual, spec §8.3 passos 1, 7 e 10, para o cartão expandido.

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um fornecedor de IA que falha ou devolve JSON inválido, quando o balanço é gerado, então a revisão fica `failed`, com mensagem fixa em pt-BR derivada do estado na resposta, e a leitura da semana segue respondendo; quando duas leituras elegíveis chegam juntas, então a trava `weekly-review:attempt:<planId>` deixa só uma geração começar, e com o Redis fora a leitura continua sem erro.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "marca failed sem derrubar a leitura quando a IA falha", "a trava impede duas gerações da mesma semana" e "com Redis fora a geração segue sem trava".

### CA6

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa roda `npx jest src/weekly-reviews src/ai/ai.service.spec.ts`, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend, então todos passam, e os três specs de `weekly-reviews.service.spec.ts`, `weekly-review-context.spec.ts` e `ai.service.spec.ts` cobrem os cenários acima.

### CA7

**Marca:** teste de unidade

**Cenário:** Dado um pedido de balanço com `weekStart` ausente, com formato inválido ou com uma data que não é segunda-feira, quando a rota é chamada, então a resposta é `400 INVALID_WEEK` e `AiService.generateWeeklyReview` não é chamado.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts` — "recusa weekStart ausente, inválido ou que não é segunda-feira sem chamar a IA".

## Contrato

### `GET /api/v1/weekly-reviews?weekStart=` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário sai de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de consulta | `weekStart` obrigatório, string, ISO da segunda-feira (`YYYY-MM-DD` ou ISO completo); normalizado para 00:00 local em `toISOString()`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com o corpo abaixo. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 INVALID_WEEK` para `weekStart` ausente, inválido ou que não é segunda-feira; `401` sem sessão válida. |

```jsonc
{
  "weekStart": "2026-11-30T03:00:00.000Z",
  "state": "no_plan | not_started | waiting_anchor | pending | partial | final | failed",
  "anchor": { "type": "race | long_run | null", "completed": true },
  "review": {
    "id": "uuid",
    "weekStart": "2026-11-30T03:00:00.000Z",
    "status": "pending | partial | final | failed",
    "generatedAt": "2026-12-02T12:00:00.000Z | null",
    "finalizedAt": null,
    "content": {
      "overview": "string",
      "wentWell": ["string"],
      "toImprove": ["string"],
      "goalLink": "string",
      "achievements": [
        { "kind": "trophy | best_effort", "name": "string", "detail": "string", "date": "string" }
      ]
    },
    "metrics": {
      "plannedKm": 0,
      "actualKm": 0,
      "plannedSessions": 0,
      "completedSessions": 0,
      "longRun": { "plannedKm": 0, "actualKm": 0, "status": "done | missed | swapped | pending" },
      "quality": { "planned": 0, "completed": 0, "missed": 0, "swapped": 0 },
      "pace": { "planned": 0, "actual": 0 },
      "extraActivities": 0,
      "noRuns": false,
      "noRunSessions": false
    },
    "proposals": [],
    "decisions": [],
    "lateActivities": null
  }
}
```

`review` é `null` em `no_plan`, `not_started` e `waiting_anchor`; nos demais estados existe a
revisão persistida.
`longRun` é `null` quando o plano não tem longão e `pace` é `null` sem sessão pareada. Nesta tarefa
`proposals` e `decisions` vêm sempre vazios, `lateActivities` e `finalizedAt` sempre nulos e `status`
nunca é `final`; os campos nascem agora para `03` e `04` preencherem sem quebrar o contrato.

### `weekly_reviews` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | não | — | Escopo do atleta, sem FK, como `training_plans.userId`. |
| `planId` | uuid | não | — | FK `training_plans.id` com `ON DELETE CASCADE`. |
| `weekStart` | varchar | não | — | ISO da segunda-feira, cópia de `training_plans.weekStart`. |
| `status` | varchar | não | — | `pending`, `partial`, `final` ou `failed`, sempre escrito pelo service. |
| `content` | jsonb | sim | — | `overview`, `wentWell[]`, `toImprove[]`, `goalLink` e `achievements[]`. |
| `proposals` | jsonb | sim | — | Até 5 propostas no formato do chat, com `key` e `weekStart` de destino. |
| `decisions` | jsonb | sim | — | Lista append-only com retrato da proposta, decisão, motivo e data. |
| `includedActivityIds` | jsonb | sim | — | IDs das atividades no retrato da finalização. |
| `inputHash` | varchar | sim | — | Hash do insumo da última geração. |
| `generatedAt` | timestamptz | sim | — | Última geração bem-sucedida. |
| `finalizedAt` | timestamptz | sim | — | Primeira finalização. |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria. |

- Chave primária: `id`.
- Única: `planId` — no máximo uma revisão por plano.
- Chave estrangeira: `planId` → `training_plans(id)`, `ON DELETE CASCADE`.
- Índices: único em `planId`; composto não único em `(userId, weekStart)`.
- Restrições escritas à mão: nenhuma. `status` é validado no service, como nas demais entidades.

## Verificação do contrato

- `200` com `state: "no_plan"` — CA2.
- `200` com `state: "not_started"` — CA2.
- `200` com `state: "waiting_anchor"` — CA2.
- `200` com `state: "pending"` e `review.status: "pending"` — CA1.
- `200` com `state: "partial"`, `content` e `metrics` — CA1 e CA3.
- `200` com `state: "failed"` e mensagem em pt-BR — CA5.
- `400 INVALID_WEEK` — CA7.
- `401` — não precisa de teste: a rota não tem caminho próprio de autenticação, só a convenção de `resolveUserId` (`LLD §5.1`).
- Única em `planId` — CA4.
- FK `planId` com `ON DELETE CASCADE` e índice `(userId, weekStart)` — forma do schema, conferida na entidade no fim da tarefa; a cascata não tem critério nesta tarefa porque a remoção do plano já pertence à regeneração.

## Decisões

- A tabela nasce inteira, com `proposals`, `decisions`, `includedActivityIds` e `finalizedAt` nulos, porque a spec §4.1 define uma entidade só e `03`/`04` consomem essas colunas sem nova mudança de schema. Motivo: spec §4.1 e §7; evita três alterações do mesmo modelo.
- A rota desta tarefa é só `GET /weekly-reviews?weekStart=`; `generate`, `latest` e `decision` chegam em `03`, `04` e `05`. Motivo: escopo da tarefa.
- A forma da resposta nasce completa, com `proposals: []`, `decisions: []`, `lateActivities: null` e `finalizedAt: null`, para `03` e `04` preencherem sem quebrar o contrato. Motivo: spec §7 ("o contrato do payload nasce em `02`").
- `weekStart` aceita `YYYY-MM-DD` ou ISO completo e é normalizado para 00:00 local em `toISOString()`, o mesmo formato gravado em `training_plans.weekStart`; a checagem de segunda-feira é feita no calendário local, não em UTC. Motivo: `findByWeek` compara a string exata e a data-só em UTC muda de dia em fusos negativos.
- Sem plano, `no_plan` tem precedência mesmo em semana futura; com plano e semana futura, `not_started`. Motivo: sem plano não há semana a avaliar, e o estado vazio da semana é o caminho para criar o plano.
- `inputHash` é calculado e gravado nesta tarefa, mas só é comparado em `03`. Motivo: o hash nasce aqui (spec §7) e a atualização por mudança de insumo é o escopo da tarefa seguinte.
- O pace do balanço é a razão entre tempo e distância somados das sessões pareadas (média ponderada por km), no planejado e no realizado. Motivo: a spec pede "pace por sessão pareada" e o payload tem um par planejado/realizado; a ponderação por km é a mesma leitura de pace do resto do produto.
- A revisão de semana passada gerada nesta tarefa nasce `partial`; `final` e `finalizedAt` são da `03`. Motivo: a finalização é escopo explícito da tarefa seguinte; o cartão de `02` só precisa exibir o que já nasceu.
- A mensagem de `failed` é fixa em pt-BR e derivada do estado na resposta, sem coluna de erro. Motivo: a spec não pede causa persistida e o `failed` já é o sinal.
- A trava usa `RedisService.setNx` dentro do `WeeklyReviewsService`, com `try/catch` que libera a geração quando o Redis falha, em vez de `AiProviderStateService`. Motivo: spec §3.1 coloca a trava no módulo do balanço; a chave é própria da funcionalidade.
- A conquista da semana entra em `content.achievements[]` como `{ kind, name, detail, date }`, montada pelo servidor a partir de `AchievementsService`; o modelo não decide a lista. Motivo: spec §2.5 e §2.4 exigem a citação determinística.
- O prompt e o parser desta tarefa cobrem `overview`, `wentWell`, `toImprove` e `goalLink`; as propostas entram no prompt e no parser em `04`. Motivo: a tarefa exclui propostas, e a `01`/`04` são donas do contrato da proposta.
- O cartão busca a semana quando ela é expandida e repete a consulta a cada 3 s por até 60 s enquanto o estado for `pending`; depois mostra um botão de atualizar. Motivo: spec §2.8 e "consulta só da semana expandida, sem N+1".
- `CA7` entra na tarefa e cobre a validação de `weekStart`: ausente, inválido ou que não é segunda-feira devolve `400 INVALID_WEEK` sem disparar IA. Motivo: a rota valida a entrada e nenhum dos `CA1`–`CA6` provava esse caminho.

## Arquivos e interfaces

- `src/weekly-reviews/entities/weekly-review.entity.ts` (novo): `WeeklyReview`, com as colunas do contrato e UUID v7 no `@BeforeInsert`.
- `src/weekly-reviews/weekly-review-context.ts` (novo): funções puras `resolveWeeklyReviewWindow(weekStart)`, `resolveWeeklyReviewAnchor(sessions)`, `buildWeeklyReviewMetrics(input)`, `buildWeeklyReviewContext(input)` e `buildWeeklyReviewInputHash(input)`; tipos `WeeklyReviewMetrics`, `WeeklyReviewContent`, `WeeklyReviewAnchor`.
- `src/weekly-reviews/weekly-reviews.service.ts` (novo): `getForWeek(userId, weekStart): Promise<WeeklyReviewView>` (estado derivado, métricas ao vivo, disparo em background, trava e persistência) e o privado `generate(review, plan, inputHash)`.
- `src/weekly-reviews/weekly-reviews.controller.ts` (novo): `GET weekly-reviews`, resolve o usuário por `AuthSessionService`.
- `src/weekly-reviews/dto/get-weekly-review.dto.ts` (novo): `weekStart?: string` opcional no DTO; a validade (formato e segunda-feira) é checada no service para devolver `INVALID_WEEK`.
- `src/weekly-reviews/weekly-reviews.module.ts` (novo): registra a entidade e os repositórios de plano, sessão, atividade, meta e usuário; provê `WeeklyReviewsService` e `AthleteProfileService`; importa `AiModule`, `HealthModule`, `AchievementsModule` e `SessionModule`.
- `src/app.module.ts`: registra `WeeklyReviewsModule`.
- `src/ai/ai.service.ts`: `WeeklyReviewContent`, `generateWeeklyReview(context)` e o parser privado `parseWeeklyReview`.
- `src/ai/model-router.ts`: `weekly_review` em `AiTask`, tier `premium` em `decide` e 2.000 em `MAX_TOKENS_BY_TASK`.
- `src/weekly-reviews/weekly-reviews.service.spec.ts` (novo): cenários de CA1, CA2, CA4, CA5 e CA7.
- `src/weekly-reviews/weekly-review-context.spec.ts` (novo): cenários de CA3, a conquista da semana e o hash determinístico.
- `src/ai/ai.service.spec.ts`: casos de `generateWeeklyReview`/parser.
- `veltra-frontend/src/lib/api/types.ts`: tipos `WeeklyReviewView`, `WeeklyReviewState`, `WeeklyReview`, `WeeklyReviewMetrics`, `WeeklyReviewContent`, `WeeklyReviewAnchor`.
- `veltra-frontend/src/lib/api/weekly-reviews.ts` (novo): `getWeeklyReview(weekStart)` via `api.get`.
- `veltra-frontend/src/components/ui/weekly-review-card.tsx` (novo): cartão com métricas, leitura, conquista e os estados de carregamento, `waiting_anchor`, `pending`, `partial` e `failed`; busca a própria semana e faz o polling.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: renderiza o cartão dentro da semana expandida (`isExpanded`) e só para semana atual ou passada.

## Testes existentes que mudam

Nenhum. `src/ai/ai.service.spec.ts` só ganha casos novos.

## Mudança de dados

Nenhuma. A tabela nasce pelo `synchronize` em desenvolvimento e não há seed nem backfill.

## Documentos atualizados

- `docs/lld.md`, seção "3.2 AppModule": `WeeklyReviews` entra na lista de módulos importados.
- `docs/lld.md`, seção "4.1 Entidades e colunas": tabela `weekly_reviews`, com colunas, índices e FK em cascata.
- `docs/lld.md`, seção "4.2 Observações de modelagem": escopo por `userId` sem FK, cascata com o plano, métricas não persistidas e o papel de `decisions`/`includedActivityIds`.
- `docs/lld.md`, seção "11.9 Balanço semanal" (nova): artefato, rota, estados, âncora, geração na leitura, trava, métricas, contexto e prompt.
- `docs/lld.md`, seções "12", "12.1" e "12.2": `generateWeeklyReview` na tabela de tarefas, `weekly_review` como premium, custo por semana e parser do JSON.
- `docs/lld.md`, seção "16": chave `weekly-review:attempt:<planId>`, com 60 s e tolerância a Redis fora.
- `docs/lld.md`, seções "17.3", "17.5" e "17.6": módulo `weekly-reviews.ts` no client, componente `weekly-review-card` e a consulta por semana expandida com polling.
- `docs/lld.md`, seção "19.4": o balanço como aplicação da receita de regra de IA.
- `docs/lld.md`, seção "20": lacuna de custo do balanço sem cron.
- `docs/hld.md`, seções "5.1" e "5.2": balanço na responsabilidade do plano e módulo `weekly-reviews`.
- `docs/hld.md`, seção "6": fluxo "6.9 Balanço semanal" e `weekly_review` na lista de tarefas de IA (6.7).
- `docs/hld.md`, seções "7", "8" e "10": entidade `weekly_reviews`, rota na superfície da API, timeout e teto de tokens.
- `docs/hld.md`, seção "11": lacuna do balanço gerado na leitura, sem cron.
- `docs/design-system.md`, seção "Componentes": `weekly-review-card`.
