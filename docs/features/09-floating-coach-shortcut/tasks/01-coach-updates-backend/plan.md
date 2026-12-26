# Plano da F09-T01: Novidade do coach no backend

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `User.coachShortcutStartedAt`, a entidade `CoachUpdateMark` e o `CoachUpdatesModule`, então encontra a coluna `coachShortcutStartedAt` nullable em `users`, a tabela `coach_update_marks` com `id` UUID v7 em `@BeforeInsert`, `userId` sem FK explícita, `kind`, `contentId`, `version`, auditoria, único `(userId, kind, contentId)` e índice em `userId`; o módulo está registrado no `AppModule` e importa `SessionModule`.

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um atleta com meta ativa e plano do plano vigente, uma revisão com `content` não nulo, sessões e atividades, quando a versão do Balanço é comparada com o mark visto, então mudar leitura, métricas recalculadas, propostas, nota de atividade atrasada ou a marca de `final` acende a novidade; mudar só decisões, `generatedAt`, `finalizedAt`, `id` ou o rótulo entre `pending`/`partial`/`failed` com o mesmo conteúdo não muda a versão; revisão sem conteúdo, de plano órfão, de meta antiga/inativa ou de outro atleta não é elegível; a canonicalização reutilizada não altera o hash de insumo existente.

**Teste previsto:** unidade, `src/coach-updates/coach-updates.service.spec.ts` — "acende com Balanço novo, leitura, métricas, propostas, nota de atraso e finalização diferentes", "não reacende o Balanço com a mesma versão, mudança só em decisões ou timestamps, ou estados com conteúdo anterior", "ignora Balanço sem conteúdo, de plano fora do plano vigente e de outro atleta" e "reutiliza a canonicalização do Balanço sem mudar o hash de insumo".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um atleta com um Insight de atividade própria, quando a versão do Insight é comparada com o mark visto, então um Insight `completed` com conteúdo parseado novo acende; `pending`, `failed`, conteúdo vazio/inválido e Insight de outro atleta não são elegíveis; regerar o mesmo conteúdo mantém a versão e conteúdo diferente cria versão nova.

**Teste previsto:** unidade, `src/coach-updates/coach-updates.service.spec.ts` — "acende com Insight concluído novo e com conteúdo alterado" e "não acende com Insight pendente, falho, sem conteúdo válido, de outro atleta ou com o mesmo conteúdo regerado".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta sem `coachShortcutStartedAt`, quando o primeiro `GET` ou `POST` de novidade acontece, então o instante é gravado e os conteúdos elegíveis existentes recebem marks baseline com a versão corrente, sem acender novidade; depois, conteúdo novo ou com versão diferente deixa `hasUnread` verdadeiro; `POST /coach/updates/seen` valida `items` no DTO, marca em lote apenas itens elegíveis do próprio atleta, ignora itens de outro atleta/inexistentes/ocultos, é idempotente e devolve a novidade restante; consultar ou marcar não chama IA nem altera conteúdo, plano, propostas, decisões ou conversas.

**Teste previsto:** unidade, `src/coach-updates/coach-updates.service.spec.ts` — "inicializa o corte e o baseline no primeiro GET e devolve hasUnread falso", "inicializa o corte no primeiro POST e marca o item enviado", "devolve hasUnread verdadeiro após conteúdo novo ou alterado depois do baseline", "marca vistos em lote, ignora itens de outro atleta, inexistentes e ocultos e é idempotente", "mantém hasUnread enquanto restar conteúdo novo e zera ao marcar o último" e "não chama IA nem altera conteúdo, plano, propostas, decisões ou conversas".

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa abre `src/coach-updates/coach-updates.service.spec.ts`, então encontra repositórios e relógio dublados e casos cobrindo baseline, Balanço novo/atualizado/finalizado/nota de atraso, Balanço sem mudança real, `pending`/`failed` sem conteúdo e com conteúdo anterior, Insight concluído/pendente/falho/conteúdo igual ou diferente, plano fora do vigente e outro atleta, marcação individual/lote/idempotente, `hasUnread` restante e ausência de chamada de IA/escrita de conteúdo; não existe spec próprio do controller novo.

### CA6

**Marca:** revisão humana

**Cenário:** Dado o resumo de verificação da implementação, quando quem revisa confere, então `npx jest src/coach-updates/coach-updates.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passaram no backend; os documentos do escopo do backend (HLD §5.2, §6.12, §7, §8 e §11; LLD §3.2, §4.1, §4.2, §11.13, §19 e §20) estão atualizados com o as-built e sem os marcadores `(F09, planejado)` do backend, preservando os marcadores do frontend para a `02`.

## Contrato

Rotas: duas rotas novas. Eventos: nenhum é criado, alterado ou removido. Tabelas: uma tabela nova e uma coluna nova em tabela existente.

Os donos do contrato foram atualizados no commit da spec com o delta desta tarefa: `docs/hld.md` §8 já lista `GET /api/v1/coach/updates` e `POST /api/v1/coach/updates/seen`; `docs/lld.md` §4.1/§4.2 já descrevem `users.coachShortcutStartedAt` e `coach_update_marks`; `docs/lld.md` §11.13 já registra rotas, corpo, resposta e regras. Nesta tarefa, a implementação remove os marcadores `(F09, planejado)` das seções entregues (`CA6`).

### `GET /api/v1/coach/updates` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com `{ "hasUnread": boolean }`. No primeiro acesso bem-sucedido (`coachShortcutStartedAt` nulo), grava o instante atual e os marks baseline dos conteúdos elegíveis atuais, respondendo `{ "hasUnread": false }`; depois responde `true` se existe conteúdo elegível sem mark ou com versão diferente. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `POST /api/v1/coach/updates/seen` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário vem de `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | `{ "items": [{ "kind": "weekly_review" \| "insight", "contentId": "uuid" }] }` obrigatório; `items` é lista com pelo menos um elemento (DTO com `ArrayMinSize(1)`, `ValidateNested`, `IsEnum` para `kind`, `IsUUID` para `contentId`). |
| Cabeçalhos de entrada | Apenas o cookie de sessão e `Content-Type: application/json`. |
| Resposta de sucesso | `200` com `{ "hasUnread": boolean }`, a novidade restante depois de gravar o mark da versão atual de cada item elegível do próprio atleta; itens de outro atleta, inexistentes, ocultos ou não elegíveis são ignorados; repetir os mesmos itens é idempotente. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400` de entrada inválida do DTO (`items` ausente/vazio, `kind` fora do enum ou `contentId` não UUID); `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `coach_update_marks` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | não | — | Escopo do atleta, sem FK explícita, como `weekly_reviews.userId`. |
| `kind` | varchar | não | — | `weekly_review` ou `insight`, validado no service/DTO. |
| `contentId` | uuid | não | — | ID de `weekly_reviews.id` ou `insights.id`. |
| `version` | varchar | não | — | SHA-256 canônico da versão vista ou do baseline do primeiro acesso. |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria; último instante em que a versão foi vista. |

- Chave primária: `id`.
- Única: `(userId, kind, contentId)` — no máximo um mark por conteúdo do atleta.
- Chave estrangeira: nenhuma; `contentId` é UUID sem FK explícita, como `weekly_reviews.planId`/`goals.userId` não usam FK para escopo.
- Índices: único em `(userId, kind, contentId)`; índice não único em `userId`.
- Restrições escritas à mão: nenhuma. `kind` é `varchar` validado no service/DTO, como os demais enums de estado sem `CHECK`.

### `users` · postgres · alterada

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `coachShortcutStartedAt` | timestamptz | sim | — | **Nova.** Instante do primeiro acesso bem-sucedido ao atalho do coach; nulo antes de inicializar o baseline da F09. |

As demais colunas, chave primária, únicas e índices de `users` ficam inalterados. A coluna não tem
valor retroativos: usuários existentes continuam com `NULL` até o primeiro `GET`/`POST` de novidade.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET /coach/updates` responde `200` com `{ hasUnread: false }` no primeiro acesso e `true` quando há conteúdo novo/atualizado | `CA4` |
| `POST /coach/updates/seen` responde `200` com `{ hasUnread }`, marca itens elegíveis do próprio atleta, ignora os demais e é idempotente | `CA4` |
| `400` de DTO inválido em `POST /coach/updates/seen` | `CA4` declara o DTO e o `ValidationPipe` global (`LLD §3.1`); a validação é revisada no diff do controller/DTO em `CA5`, sem teste HTTP novo porque o controller não tem spec próprio |
| `401` nas duas rotas | Nenhum critério: a sessão é resolvida pelo `AuthSessionService` compartilhado, já coberto pelas demais rotas; a forma é conferida na revisão do controller em `CA5` |
| `500` propaga falha de banco sem resposta falsa | Nenhum critério: sem caminho de erro próprio; o erro do repositório propaga pelo Nest e é conferido na revisão do service/controller em `CA5` |
| `coach_update_marks` criada com colunas, UUID v7, único `(userId, kind, contentId)`, índice `userId` e sem FK; `users.coachShortcutStartedAt` nova | `CA1` |
| Nenhuma rota, evento ou tabela além das duas rotas e das mudanças acima | Documento: a conferência do fim da tarefa olha o diff contra `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2; `CA1` confere os itens novos e `CA5`/`CA6` revisam o diff |

## Decisões

- O módulo `CoachUpdatesModule` é independente de `WeeklyReviewsModule`, `InsightsModule` e `AiModule`; registra os repositórios `CoachUpdateMark`, `User`, `WeeklyReview`, `TrainingPlan`, `Activity`, `Goal` e `Insight` e importa `SessionModule`. Motivo: evita ciclo com `WeeklyReviewsModule` (que já importa `CoachModule`) e mantém a novidade sem dependência de IA; a consulta de leitura usa os helpers puros de `weekly-review-context`, `active-plan` e `parseActivityInsight` (`ai.service`), sem chamar `AiService`.
- O service expõe `getUpdates(userId, now = new Date())` e `markSeen(userId, items, now = new Date())`; cada chamada coleta os snapshots elegíveis uma vez com o mesmo `now` e usa esse mapa para baseline, comparação e resposta. Motivo: o relógio entra por parâmetro para o spec dublar e as métricas/`lateActivities` ficam consistentes entre a versão atual e a comparação.
- A versão do Balanço é calculada no helper puro `buildWeeklyReviewVersion({ review, sessions, activities, weekStart, weekEnd, now })`: chama `buildWeeklyReviewMetrics` e `buildWeeklyReviewLateActivities` do `weekly-review-context`, monta `{ final: review.status === 'final', content, metrics, proposals: review.proposals ?? [], lateActivities }` e aplica SHA-256 sobre a saída de `canonicalize`. A do Insight é `buildInsightVersion(parsedContent)`, SHA-256 sobre `canonicalize(parsedContent)`. Motivo: a versão acompanha exatamente o que o cartão exibe (`LLD §11.9`) e não regride com decisões/timestamps.
- A função `canonicalize` existente em `weekly-reviews/weekly-review-context.ts` passa a ser exportada e é importada pelo helper novo; seu corpo e o resultado de `buildWeeklyReviewInputHash` não mudam. Motivo: uma única canonicalização para os dois hashes, como pede `CA2`.
- A coleta do Balanço usa `findActiveGoal(goalRepository, userId)` e só considera planos com `userId` e `goalId = activeGoal.id`, com `relations: ['sessions']`, e revisões desse usuário com `content` não nulo; janelas inválidas são ignoradas com `resolveWeeklyReviewWindow`. Motivo: replica a regra do plano vigente de `LLD §11.9` e não acende revisão oculta que o atleta não conseguiria ver para apagar.
- A coleta do Insight busca `status = 'completed'` de atividades do usuário com `relations: ['activity']`, parseia `content` com `parseActivityInsight` e ignora conteúdo nulo/inválido. Motivo: só o texto renderizável no detalhe/feed conta como conteúdo concluído; a leitura não chama IA.
- No primeiro acesso, o service faz upsert dos marks baseline de todos os elegíveis (chave `(userId, kind, contentId)`) e só depois grava `users.coachShortcutStartedAt`; se a gravação falhar antes do fim, o corte continua nulo e a próxima chamada refaz o baseline. O índice único protege chamadas concorrentes de duplicarem marks. Motivo: evita conteúdo preexistente acender por baseline parcial sem adicionar transação a uma operação que só grava marks idempotentes.
- `POST /coach/updates/seen` usa `@HttpCode(200)` e responde `{ hasUnread }` após marcar, sem uma segunda coleta de snapshots: o service recalcula a novidade restante no mesmo mapa de snapshots já coletado com os marks atualizados em memória. Motivo: manter o contrato de resposta e evitar custo duplicado; item de outro atleta/oculto não entra no mapa e é ignorado sem revelar existência.
- O controller fica fino: `GET` chama `getUpdates(userId)`, `POST seen` chama `markSeen(userId, dto.items)`, ambos com `AuthSessionService.resolveUserId(req)`; o DTO de item usa `IsEnum`/`IsUUID` e o envelope `ArrayMinSize(1)` + `ValidateNested` + `Type`, sem códigos de erro de negócio novos. Motivo: `CA4`/spec §2.6 e `LLD §19.1`; entrada inválida fica a cargo do `ValidationPipe` global e itens válidos fora do escopo são ignorados pelo service.
- Nenhuma mudança de frontend, IA, Balanço, Insight, Plano, chat ou linha de conteúdo; a tarefa 02 consome as rotas. Motivo: escopo da tarefa e separação da spec §7.

## Arquivos e interfaces

- `src/coach-updates/entities/coach-update-mark.entity.ts` (novo): `CoachUpdateMark`, com `id`, `userId`, `kind`, `contentId`, `version`, auditoria e índices únicos/compostos do contrato; `@BeforeInsert` gera UUID v7.
- `src/users/entities/user.entity.ts` (alterado): coluna `coachShortcutStartedAt?: Date | null`.
- `src/weekly-reviews/weekly-review-context.ts` (alterado): exporta `canonicalize(value: unknown): unknown` sem mudar o comportamento.
- `src/coach-updates/coach-update-version.ts` (novo): helpers puros `buildWeeklyReviewVersion(input)` e `buildInsightVersion(content)`, com os payloads canônicos de `CA2`/`CA3`.
- `src/coach-updates/coach-updates.service.ts` (novo): `getUpdates(userId, now?)` e `markSeen(userId, items, now?)`; coleta de snapshots elegíveis, baseline, comparação de versões, upsert de marks e `hasUnread`; tipos `CoachUpdateKind`, `CoachUpdateItem`, `CoachUpdateSnapshot` e `CoachUpdatesStatus`.
- `src/coach-updates/coach-updates.controller.ts` (novo): `GET /coach/updates` e `POST /coach/updates/seen` com `@HttpCode(200)`, resolvendo o usuário por `AuthSessionService`.
- `src/coach-updates/dto/mark-coach-updates-seen.dto.ts` (novo): `MarkCoachUpdateSeenItemDto` (`kind`, `contentId`) e `MarkCoachUpdatesSeenDto` (`items` com `ArrayMinSize(1)`, `ValidateNested`, `Type`).
- `src/coach-updates/coach-updates.module.ts` (novo): `TypeOrmModule.forFeature([CoachUpdateMark, User, WeeklyReview, TrainingPlan, Activity, Goal, Insight])`, `SessionModule`, controller e service.
- `src/app.module.ts` (alterado): importa `CoachUpdatesModule`.
- `src/coach-updates/coach-updates.service.spec.ts` (novo): único spec novo, com repositórios e relógio dublados, cobrindo `CA2`–`CA5`.
- `docs/hld.md`, `docs/lld.md` (alterados): remoção dos marcadores `(F09, planejado)` do escopo backend e registro do as-built ao fim da tarefa (`CA6`).

## Testes existentes que mudam

Nenhum. `src/weekly-reviews/weekly-review-context.spec.ts` continua verde porque a exportação de `canonicalize` não altera o hash; os três specs de DI conhecidos não são tocados.

## Mudança de dados

Nenhuma seed ou backfill. A tabela e a coluna nascem pelo `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`), sem migration versionada; usuários existentes permanecem com `coachShortcutStartedAt` nulo até o primeiro acesso bem-sucedido, quando o service cria o baseline.

## Documentos atualizados

Nenhum neste commit. O `docs/hld.md` e o `docs/lld.md` já descrevem o delta da F09 no commit da spec, marcado como `(F09, planejado)`; a implementação desta tarefa remove os marcadores do escopo backend e completa o as-built (`CA6`).
