# Spec — Weekly coach review

> **Status:** pronto
> **Funcionalidade:** `F05`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir o **balanço semanal** do coach como um artefato persistido por **semana do plano**: os
números daquela semana (planejado contra realizado, longão e qualidade, pace), a leitura em pt-BR
com o que foi bem, o que melhorar e a relação com a meta, e as **propostas** de ajuste para as
semanas seguintes, que o atleta aplica ou rejeita. O balanço nasce na conclusão do longão — ou da
prova, quando não há longão —, acompanha a semana como parcial e fica final no fim do domingo, como
decide a [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md).

O que o atleta percebe está no [PRD](./prd.md) §3 e §5; este documento diz como construir. O
balanço complementa o **Analytics semanal**, o **insight** por corrida e o chat, sem recriar nenhum
deles (`LLD §10 — Insights e aderência`, `§11 — Coach`, `§14 — Analytics`).

---

## 2. Decisões de implementação

### 2.1 Um balanço por semana do plano, em entidade própria

O balanço é persistido em `weekly_reviews`, uma linha por plano (`planId` único), escopada por
`userId` e criada com UUID v7 no `@BeforeInsert`, seguindo o `LLD §19.2 — Nova entidade`. Ele não é
uma mensagem do chat: mora na semana do plano, é referenciado pelo dashboard e sobrevive à conversa,
como pede o PRD §1.

A revisão acompanha o ciclo do plano: `regenerateFromGoal` remove planos futuros a partir da semana
de início (`LLD §8.2 — Geração do plano`), e a FK em cascata remove as revisões dessas semanas,
porque o plano que elas avaliavam deixou de existir. Semana passada não é removida por regeneração;
logo, o histórico de balanços de semanas passadas permanece.

Origem: [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md); `LLD §4.1 — Entidades e
colunas`; `LLD §4.2 — Observações de modelagem`; `LLD §19.2 — Nova entidade`; PRD §3 fluxos 1, 2, 14
e §5 critérios 1, 2, 18.

### 2.2 Nasce e se atualiza na leitura, com hash de insumo — sem cron

Não há agendador no backend e o worker existente é o do webhook Strava (`LLD §7.3 — Webhook`). O
balanço segue o mesmo padrão já usado pelo backfill da anotação do plano (`LLD §8.1 — Endpoints`,
`LLD §8.2 — Geração do plano`): a leitura dispara a geração em background, sem `await`, e a trava
`weekly-review:attempt:<planId>` (`SET NX`, 60 s, como `ai:plan-review:attempt:<planId>` no
`LLD §16 — Redis e processamento assíncrono`) impede duas gerações simultâneas da mesma semana.

A geração é disparada quando **todas** as condições valem:

1. existe plano para a semana e a semana já começou;
2. a âncora foi cumprida (longão ou prova concluídos) **ou** a semana terminou **ou** o atleta pediu;
3. não há revisão, ou o **hash de insumo** mudou desde a última geração, ou a revisão ainda não é
   final e a semana terminou.

O hash de insumo é calculado por função pura sobre o plano, as sessões, as atividades da semana, a
meta, o perfil e as semanas seguintes usadas nas propostas. Assim, atividade nova, pareamento,
edição de sessão, ajuste de volume ou mudança nas semanas seguintes invalidam o balanço sem que
ingestão, pareamento ou edição precisem conhecer o balanço. Nenhum dos módulos de ingestão,
pareamento ou edição ganha gancho novo.

`GET /weekly-reviews` nunca espera a IA: devolve o estado atual e, quando dispara, o frontend
consulta de novo enquanto o estado for `pending` (2.3 e §6).

Origem: `LLD §8.1`; `LLD §8.2`; `LLD §16`; [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md);
PRD §3 fluxos 1–4, 15 e §5 critérios 1–3, 5, 20.

### 2.3 Ciclo de vida: âncora, parcial, final e atraso

Estados expostos pela API:

| Estado | Quando | Conteúdo | Gera IA |
|---|---|---|---|
| `no_plan` | Não há plano para a semana | Não | Não |
| `not_started` | A semana ainda não começou | Não | Não |
| `waiting_anchor` | A semana começou, o longão/prova não foi concluído, a semana não terminou e o atleta não pediu | Não | Não |
| `pending` | Geração em andamento | Pode haver o conteúdo anterior | Sim, em background |
| `partial` | Revisão gerada com a semana aberta | Sim | Só quando o hash muda |
| `final` | Semana terminada e revisão final gerada | Sim, congelado | Não |
| `failed` | A última geração falhou | Não (ou o anterior) | Só em nova tentativa |

Regras:

- **Âncora.** A sessão `race` da semana é a âncora quando existe; senão, a `long_run`. Âncora
  cumprida é `completed = true` por pareamento, como qualquer sessão (`LLD §8.9 — Pareamento de
  atividades`). Sem `race` nem `long_run` no plano, a âncora não existe e o balanço nasce no fim do
  domingo.
- **Fim da semana.** `weekEnd` é a segunda-feira seguinte, 00:00 no horário local do servidor, a
  mesma definição de semana do `LLD §2 — Convenções transversais` e do `LLD §14 — Analytics`. A
  semana é final quando `now >= weekEnd`.
- **Finalização sem cron.** A primeira leitura depois de `weekEnd` regenera o balanço uma vez para
  produzir o texto final e grava `finalizedAt`. Depois disso, texto e propostas não mudam mais.
- **Parcial é vivo.** Entre a âncora e `weekEnd`, cada mudança de hash gera uma nova leitura do
  coach; a revisão continua uma só (`partial`), com `generatedAt` atualizado.
- **Pendente é visível.** Antes de chamar a IA, a revisão é gravada em `pending`; leituras
  concorrentes veem o mesmo estado e o mesmo `id`, e a trava não é a única sinalização. Em uma
  atualização, o conteúdo anterior continua na resposta até a nova geração terminar.
- **Atividade atrasada.** Números e pace são recalculados **sempre na leitura**, a partir do banco;
  só o texto e as propostas são congelados na finalização. Atividade da semana que não estava em
  `includedActivityIds` (o retrato da finalização) entra nos números com `lateActivities` e a nota
  em pt-BR; o texto e as decisões já tomadas não são reescritos. O balanço não volta de `final` para
  `partial`.
- **Uma vez nascido, não desaparece.** Se a âncora for desfeita (desvincular a atividade), ou se o
  plano da semana for editado, a revisão existente continua e apenas atualiza; ela não regride a
  `waiting_anchor`.
- **Decisões sobrevivem à atualização.** As decisões do atleta ficam em lista append-only própria,
  separada das propostas vigentes: quando a revisão parcial é regerada e as propostas mudam, o
  histórico de aplicações e rejeições continua disponível (PRD §5 critério 18).

Origem: [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md); `LLD §2`; `LLD §8.9`;
`LLD §14`; PRD §3 fluxos 1–4, 13 e §5 critérios 1–5, 17, 18.

### 2.4 Os números do balanço vêm do que já existe

Nenhuma contagem nova é criada:

| Número | Fonte |
|---|---|
| Volume planejado | `training_plans.plannedWeeklyKm` e a soma das sessões não-descanso, em metros (`LLD §4.1 — Entidades e colunas`, `LLD §8.1`) |
| Volume realizado | Atividades de corrida da semana, mesma janela semiaberta e mesmo `RUN_SPORTS` do `LLD §14 — Analytics` |
| Aderência por sessão | `completed` + realizado da sessão, com o veredito de `assessAdherence` (`LLD §10 — Insights e aderência`) |
| Longão e qualidade | Sessões `long_run` e `interval`/`tempo`/`fartlek` da semana, classificadas como cumpridas, omitidas ou trocadas |
| Pace | Planejado da sessão contra o pace realizado da atividade pareada; atividades extras entram separadas |
| Conquista da semana | Troféus e melhores tempos de `AchievementsService` (`LLD §15 — Achievements`), filtrados pela janela da semana |

**Cumprida** é a sessão `completed` com aderência `no_plano` ou `proximo`; **trocada** é a sessão
`completed` com aderência `diferente`; **omitida** é a sessão não concluída depois de `weekEnd`.
Durante a semana, a sessão não concluída fica **pendente**, não omitida. Sessão `rest` nunca entra
como treino, nunca conta volume e nunca é “concluída” (`HLD §9 — Invariantes arquiteturais`, item 4;
`LLD §4.2`). Se não houver aderência calculável (campo ausente ou zero), a sessão concluída conta
como cumprida; o balanço não inventa veredito.

Atividade extra (corrida da semana sem vínculo) entra no volume realizado e no contexto, como o
plano já mostra em “Atividades extras”, mas não cria aderência de sessão.

A conquista citada é sempre a que a semana **produziu**, verificada pelas datas de
`earnedDate`/`achievedAt` dos troféus e melhores tempos; o balanço não cria nem recalcula conquista
(PRD §6).

Origem: `LLD §4.1`; `LLD §8.1`; `LLD §8.9`; `LLD §10`; `LLD §14`; `LLD §15`; PRD §3 fluxos 5–6 e §5
critérios 6, 7, 9, 14, 15.

### 2.5 Leitura em pt-BR por tarefa de IA própria

O texto é gerado por uma tarefa nova, `weekly_review`, na receita do `LLD §19.4 — Nova regra de IA`:

| Item | Decisão |
|---|---|
| Tier | `premium` no `AiModelRouter.decide`, como `plan_review` (`LLD §12.1 — Roteamento de modelos`) |
| Temperatura | `0.2` |
| Timeout | `45 s`, o mesmo da análise de plano (`LLD §12 — AI service`) |
| Teto de saída | `2.000` tokens, registrado em `MAX_TOKENS_BY_TASK` |
| Entrada | Contexto JSON montado por construtor puro, no molde do `activity-insight-context` citado em `LLD §19.4` |
| Saída | JSON com `overview`, `wentWell[]`, `toImprove[]`, `goalLink` e `proposals[]`; parsing no `AiService` |
| Falha | Parsing inválido, timeout ou fornecedor fora → `failed`; o fluxo segue sem IA, como no insight (`LLD §6.3 — Embedding e insight`) |

O construtor puro entrega ao modelo só dados reais do banco; o prompt carrega as instruções de
produto: sem diagnóstico; reconhecer quando o proposto foi cumprido ou superado; citar a conquista
quando o contexto a traz; dizer que não houve corrida registrada quando a semana está vazia; dizer
que não havia o que comparar quando o plano não tem sessão de corrida; e nunca propor acima da
política de idade (`LLD §13.2 — Ajustes de plano`). O contexto inclui a política de idade e os
alertas de saúde que o chat já usa (`LLD §11.3 — Contexto enviado à IA`), para a leitura não
recomendar o que a segurança recusa. A conquista também é renderizada a partir do campo
determinístico do servidor, para que a citação não dependa da prosa do modelo.

O texto gerado **não** é anotação de plano e **não** altera sessão alguma: `overview`, `wentWell`,
`toImprove` e `goalLink` são conteúdo do balanço (HLD §9, item 7; ADR-0002).

Origem: `LLD §12`; `LLD §12.1`; `LLD §13.2`; `LLD §15`; `LLD §19.4`; HLD §9, item 7;
[ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md); PRD §3 fluxos 6, 11 e §5
critérios 8, 9, 14, 15.

### 2.6 Propostas de sessão para as semanas seguintes, com a validação do coach

Cada proposta altera **uma sessão futura** de uma das até **3 semanas seguintes**, o mesmo limite de
contexto que o chat usa (`LLD §11.1 — Limites`), e tem no máximo **5 itens** por balanço. Sessão da
semana avaliada e semana passada nunca recebem número de proposta; o descanso entra numerado para
ativação, e a validação é a mesma do chat — uma mudança de dia/notas que não ative o descanso segue a
regra do chat.

A validação é **a mesma** do chat (`LLD §11.7 — Validação`), com os mesmos códigos
(`INVALID_SESSION`, `PAST_OR_REST`, `OUT_OF_RANGE`, `AGE_CAP`, `EMPTY_CHANGES`, `MALFORMED`,
`DAY_COLLISION`). Para não haver duas cópias da regra, a validação sai do `CoachService` para um
serviço compartilhado do módulo `coach`; o chat passa a delegar nele sem mudar de comportamento, e o
balanço o consome com o mapa de sessões montado pelo próprio contexto. Isso é prefactoring: os
testes atuais do chat provam que o comportamento não mudou.

Aplicar uma proposta reusa `PUT /training-plans/:planId/sessions/:sessionId`, que revalida dia único,
distância por idade, volume e qualidade no estado final (`LLD §8.8 — Edição de sessão`). Depois do
sucesso, a tela registra a decisão no balanço (`applied`). Rejeitar grava a decisão (`rejected`) com
motivo opcional; em ambos os casos o plano só muda pela edição, e uma proposta recusada deixa o plano
exatamente como estava. O registro de rejeição sempre guarda o motivo da proposta e, quando o atleta
escrever, também o motivo dele. Proposta que deixou de aplicar mostra a mensagem em pt-BR do servidor
e não gera decisão. IA continua sem aplicar (HLD §9, item 7; ADR-0002).

Origem: `LLD §8.8`; `LLD §11.1`; `LLD §11.7`; HLD §9, itens 3 e 7;
[ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md); PRD §3 fluxos 7–10 e §5 critérios
10–13.

### 2.7 Escopo por usuário e contrato

Toda rota resolve o usuário por `AuthSessionService.resolveUserId(req)` e toda consulta filtra por
`userId`/`user: { id: userId }`, como no `LLD §5.1 — AuthSessionService` e no `LLD §19.1 — Novo
endpoint autenticado`. Revisão, decisão e semana são sempre resolvidas pelo par `id` + `userId`; o
plano, pelo par `planId` + `userId`. Nenhuma rota devolve revisão de outro atleta (HLD §9, itens 1
e 2; PRD §5 critério 19).

O payload segue o contrato real do módulo de planos e do coach (`camelCase`, como
`GET /training-plans` e as propostas do chat); a conversão do client (`LLD §17.3 — Client HTTP`) é
idempotente. Propostas reusam a forma `ValidatedProposal` do chat, com `sessionId`, `planId`,
`before`, `changes` e `reason`, mais uma chave estável para a decisão.

Origem: `LLD §5.1`; `LLD §17.3`; `LLD §19.1`; HLD §9, itens 1, 2 e 9.

### 2.8 Interface: o balanço mora na semana do plano

O balanço aparece como cartão no topo da semana expandida em `/training-plan`; o dashboard ganha um
cartão de descoberta que abre `/training-plan?week=<weekStart>` já naquela semana. Não há rota nova,
item de sidebar nem página de histórico: as semanas passadas continuam acessíveis pelo próprio plano
(PRD §3 fluxos 12–14; §5 critério 21).

O cartão é reutilizável (`components/ui/weekly-review-card.tsx`) e usa `StatItem`, `DataDisplay`,
`Button` e os tokens do [design system](../../design-system.md). O cartão de proposta do chat é
extraído para `components/ui/proposal-card.tsx` e passa a ser usado pelo chat e pelo balanço, em vez
de duplicar o diff e os botões. O cartão trata carregamento, `waiting_anchor`, `pending`, `partial`,
`final`, `failed`, semana sem corrida e semana sem sessão de corrida; a semana futura não exibe
cartão, e a semana atual sem plano ganha um bloco vazio com o caminho para criar ou gerar o plano
(PRD §5 critérios 14–16, 20).

Enquanto o estado for `pending`, a página consulta de novo a cada 3 s, por até 60 s (o timeout da
tarefa); depois disso mostra o estado com um botão de atualizar. Nenhuma tela nova e nenhum padrão de
dados novo (LLD §19.3 — Nova página no frontend, usado só como referência de página existente).

Origem: `LLD §17.4 — Chat do coach`; `LLD §17.5 — Design system`; `LLD §17.6 — Páginas e dados`;
`LLD §19.3`; [design system](../../design-system.md); PRD §3 fluxos 1, 12, 15 e §5 critérios 14–16,
20, 21.

### 2.9 Schema novo, sem migration nesta entrega

A entidade nova segue o `LLD §19.2` e entra no `TypeOrmModule` do módulo novo. O projeto continua sem
migrations versionadas e produção não pode usar `DB_SYNCHRONIZE=1` (`HLD §10 — Requisitos não
funcionais`; `LLD §20 — Lacunas e cuidados conhecidos`). Esta funcionalidade **não** resolve a lacuna:
em desenvolvimento a tabela nasce pelo `synchronize`; o deploy depende da feature de migrations.

### 2.10 O que não muda

Geração do plano, edição de sessão, pareamento, ajuste de volume, Analytics semanal, insight por
corrida, chat, conquistas e política de idade continuam como estão. Nenhuma entidade existente ganha
coluna. `GET /training-plans` não passa a carregar o balanço: a revisão é uma chamada própria, para
não acoplar a leitura do plano a uma geração de IA.

### 2.11 Plano vigente, semanas fora dele e exclusão da meta

**Plano vigente.** É o plano da meta `active` mais recente (`createdAt DESC`): as semanas cujo
`training_plans.goalId` é o dessa meta. Planos com `goalId` nulo, de metas antigas ou inativas, ou
quando não há meta ativa, ficam fora do plano vigente e são **ocultos**: não aparecem em
`GET /training-plans`, não resolvem balanço (`GET /weekly-reviews?weekStart=` → `no_plan`;
`POST /weekly-reviews/generate` → `400 NO_PLAN`), não são considerados em
`GET /weekly-reviews/latest` e não disparam geração nem erro. A semana atual sem plano vigente mantém
o bloco vazio com o caminho para criar ou gerar o plano. Os planos órfãos já existentes ficam apenas
ocultos; não há limpeza única nesta entrega (PRD §8 resolvida).

**Exclusão da meta.** `DELETE /goals/:id` remove a meta e, na mesma transação, todos os planos com
aquele `goalId` — semanas passadas e futuras —, suas sessões e suas revisões (com conteúdo, propostas
e decisões), que cascateiam do plano (`§4.1`). Não há FK nova nem mudança de schema: a remoção é
explícita e transacional. Falha em qualquer passo aborta a exclusão e mantém meta, planos, sessões e
revisões intactos; o erro sobe em vez de ser engolido. Depois da exclusão, nenhuma rota devolve os
dados removidos e uma geração em background em andamento não recria revisão para plano que não
existe. A exclusão continua escopada pelo par `id` + `userId`.

Origem: PRD §1, §3 fluxos 12 e 16, §5 critérios 16 e 22, §8; `LLD §4.1`; `LLD §4.2`; `LLD §8.1`;
`LLD §9`; `LLD §11.9`; `LLD §17.6`.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `weekly-reviews/entities/weekly-review.entity.ts` | planejada | Entidade `weekly_reviews`, UUID v7, FK em cascata para o plano | `§4.1`, `§4.2`, `§19.2` |
| `weekly-reviews/weekly-review-context.ts` | planejada | Construtor puro: janela da semana, métricas, hash de insumo, conquista da semana, contexto do prompt e mapa de sessões das semanas seguintes | `§8.1`, `§8.9`, `§10`, `§14`, `§15`, `§19.4` |
| `weekly-reviews/weekly-reviews.service.ts` | planejada | Estados, elegibilidade, âncora, disparo em background, trava, persistência, finalização, atividade atrasada, decisões, escopo e filtro de plano vigente | `§8.1`, `§8.2`, `§11.7`, `§11.9`, `§16` |
| `weekly-reviews/weekly-reviews.controller.ts` | planejada | Rotas de leitura, pedido e decisão | `§19.1` |
| `weekly-reviews/dto/*.dto.ts` | planejada | `weekStart` e decisão validados por `class-validator` | `§3.1`, `§19.1` |
| `weekly-reviews/weekly-reviews.module.ts` | planejada | Registra entidade, repositórios de plano/sessão/atividade/meta, serviço, controller e `AthleteProfileService` (como o `CoachModule`); importa `AiModule`, `HealthModule`, `AchievementsModule`, `SessionModule` e `CoachModule` | `§3.2`, `§5.2` |
| `ai/ai.service.ts` | existe | Nova `generateWeeklyReview` e parser `parseWeeklyReview`; parsing de propostas reaproveita o saneamento atual | `§12`, `§19.4` |
| `ai/model-router.ts` | existe | Tarefa `weekly_review`: tier `premium` e teto de 2.000 tokens | `§12.1` |
| `coach/proposal-validation.service.ts` | planejada | Validação de propostas extraída do `CoachService`, sem mudar códigos nem mensagens | `§11.7` |
| `coach/coach.service.ts` | existe | Delega a validação ao serviço compartilhado; comportamento e contrato iguais | `§11.7` |
| `coach/coach.module.ts` | existe | Registra e exporta o serviço de validação | `§11.2` |
| `weekly-reviews/...` (trava) | planejada | Chave `weekly-review:attempt:<planId>` via `RedisService`, com tolerância a Redis fora | `§16` |
| `app.module.ts` | existe | Registra `WeeklyReviewsModule` | `§3.2` |
| `goals/goals.service.ts` | existe | Exclusão da meta remove em transação a meta, todos os planos dela (passados e futuros), sessões e revisões; erro não é engolido | `§4.1`, `§4.2`, `§9` |
| `training-plans/training-plans.service.ts` | existe | `findAll` passa a devolver só planos do plano vigente; `deleteFuturePlansForGoal` é substituído pela exclusão de todos os planos da meta; resolução da meta ativa reutilizada | `§8.1`, `§9` |
| `achievements`, `health`, `activities` | existem | Só consumo; nenhuma mudança de código prevista | `§8`, `§10`, `§13`, `§14`, `§15` |
| `strava-webhook`, `activity-matcher`, `volume-adjustment` | existem | Sem gancho novo: a atualização vem do hash na leitura | `§7.3`, `§8.9`, `§8.10` |

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/lib/api/types.ts` | existe | Tipos de revisão, estado, métricas, proposta e decisão | `§17.3` |
| `src/lib/api/weekly-reviews.ts` | planejada | Leitura por semana, mais recente, pedido explícito e decisão | `§17.3` |
| `src/components/ui/weekly-review-card.tsx` | planejada | Cartão do balanço com métricas, texto, conquista, propostas e estados | `§17.5` |
| `src/components/ui/proposal-card.tsx` | planejada | Diff e ações de proposta extraídos do chat, reusados pelos dois | `§17.4`, `§17.5` |
| `src/app/(authenticated)/coach/chat/page.tsx` | existe | Passa a usar o cartão extraído, sem mudar o fluxo do chat | `§17.4` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Cartão na semana, consulta por semana expandida, foco por `?week=`, bloco de semana atual sem plano | `§17.6` |
| `src/app/(authenticated)/dashboard/page.tsx` | existe | Cartão de descoberta para o balanço mais recente | `§17.6` |
| `src/components/sidebar.tsx` | existe | Sem item novo | `§17.1` |

Nenhuma página nova, nenhum Server Action e nenhum evento de WebSocket.

---

## 4. Dados

### 4.1 `weekly_reviews`

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid PK | UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta, sem FK explícita, como `training_plans.userId` (`LLD §4.2`). |
| `planId` | uuid | FK `training_plans` com `ON DELETE CASCADE`; **índice único**. |
| `weekStart` | varchar | ISO da segunda-feira, cópia do plano para ordenar e responder. |
| `status` | varchar | `pending`, `partial`, `final` ou `failed`. |
| `content` | jsonb nullable | `overview`, `wentWell[]`, `toImprove[]`, `goalLink` e `achievements[]` (citação determinística). |
| `proposals` | jsonb nullable | Até 5 propostas no formato do chat + `key` estável e `weekStart` de destino. |
| `decisions` | jsonb nullable | Lista append-only de decisões, com retrato da proposta, `applied`/`rejected`, motivo e data. |
| `includedActivityIds` | jsonb nullable | IDs das atividades no retrato da finalização, para a nota de atraso. |
| `inputHash` | varchar nullable | Hash do insumo da última geração. |
| `generatedAt` | timestamptz nullable | Última geração bem-sucedida. |
| `finalizedAt` | timestamptz nullable | Primeira finalização; depois disso, texto e propostas não mudam. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `planId`; composto em `(userId, weekStart)`.

Observações:

- As **métricas não são persistidas**: volume, aderência, longão, qualidade, pace e atraso são
  recalculados na leitura, para que a atividade atrasada apareça nos números (2.3 e 2.4). Só o texto,
  as propostas e as decisões são artefatos.
- `decisions` guarda o retrato da proposta; atualizar as propostas vigentes não apaga o que o atleta
  já decidiu.
- `includedActivityIds` é o único sinal de atraso disponível hoje: `activities` não tem carimbo de
  chegada (`LLD §4.1`), então “atrasada” significa “chegou depois da finalização” (§9).
- A FK em cascata é intencional: regenerar remove o plano futuro e, com ele, a revisão daquela
  semana; semanas passadas permanecem. Excluir a meta remove explicitamente, em transação, todos os
  planos daquele `goalId` (passados e futuros); as sessões e revisões saem em cascata do plano, sem
  FK nova em `training_plans.goalId` (§2.11).

Segue o `LLD §4.1 — Entidades e colunas`, o `LLD §4.2 — Observações de modelagem` e o
`LLD §19.2 — Nova entidade`. Nenhuma entidade existente muda.

### 4.2 Sem migration

A tabela nova não tem migration versionada; o projeto continua dependendo de `synchronize` em
desenvolvimento e da feature de migrations em produção (`HLD §10`; `LLD §20`). Esta entrega não cria
a migration.

---

## 5. Interfaces

Rotas novas, autenticadas, sob `/api/v1`, que entram na tabela do `HLD §8 — Superfície da API` como
linha própria de Weekly reviews:

| Rota | Corpo/query | Resposta | Regras |
|---|---|---|---|
| `GET /weekly-reviews?weekStart=` | `weekStart` ISO da segunda | Estado + revisão (§5.1) | Semana sem plano vigente → `no_plan` (não é erro, não dispara IA); semana futura → `not_started`; pode disparar geração em background só para semana do plano vigente |
| `GET /weekly-reviews/latest` | — | Revisão mais recente do plano vigente + estado da semana atual (§5.2) | Dispara a semana atual quando elegível e ela tem plano vigente; ignora revisões de planos fora do plano vigente; sem revisão → `review: null` |
| `POST /weekly-reviews/generate` | `{ weekStart }` | Mesma forma do `GET` por semana | Pedido explícito a partir do início da semana; semana futura devolve `not_started` sem gerar; semana sem plano vigente → `400 NO_PLAN`, sem chamar IA |
| `POST /weekly-reviews/:reviewId/proposals/:proposalKey/decision` | `{ decision: "applied" \| "rejected", reason?: string }` | Revisão atualizada | Escopo por usuário; chave inexistente → `400 PROPOSAL_NOT_FOUND`; já decidida → `400 PROPOSAL_DECIDED`; revisão de outro atleta → `404` |

Códigos novos de erro seguem `BadRequestException({ code, message })` (`LLD §2 — Convenções
transversais`):

| Código | Situação |
|---|---|
| `NO_PLAN` | Pedido explícito para semana sem plano vigente. |
| `INVALID_WEEK` | `weekStart` ausente, inválido ou que não é segunda-feira. |
| `PROPOSAL_NOT_FOUND` | Chave de proposta não existe na revisão vigente. |
| `PROPOSAL_DECIDED` | A proposta já recebeu decisão. |

### 5.1 Forma da revisão

```
{
  weekStart,
  state: "no_plan" | "not_started" | "waiting_anchor" | "pending" | "partial" | "final" | "failed",
  anchor: { type: "long_run" | "race" | null, completed: boolean },
  review: {
    id, weekStart, status, generatedAt, finalizedAt,
    content: { overview, wentWell[], toImprove[], goalLink, achievements[] } | null,
    metrics: {
      plannedKm, actualKm, plannedSessions, completedSessions,
      longRun: { plannedKm, actualKm, status },
      quality: { planned, completed, missed, swapped },
      pace: { planned, actual } | null,
      extraActivities: number,
      noRuns: boolean, noRunSessions: boolean
    },
    proposals: [{ key, sessionId, planId, weekStart, before, changes, reason }],
    decisions: [{ proposalKey, sessionId, planId, weekStart, changes, decision, reason, decidedAt }],
    lateActivities: { count, note } | null
  } | null
}
```

`status` é o valor persistido; `state` é o valor derivado que a tela usa. `metrics` existe mesmo sem
conteúdo (semana vazia ou revisão pendente), porque vem do banco. `noRuns` cobre a semana sem
atividade; `noRunSessions` cobre o plano sem sessão de corrida (PRD §5 critérios 14 e 15). `anchor`
existe para a tela explicar por que o balanço ainda não nasceu. `longRun.status` usa `done`,
`missed`, `swapped` ou `pending`; `quality` conta as sessões de qualidade nas mesmas categorias;
`plannedSessions` e `completedSessions` contam sessões de treino, sem descanso. A `key` da proposta é
um hash curto em hexadecimal derivado da sessão, das mudanças e da geração (`generatedAt`): é segura
para a URL e estável enquanto aquela proposta existir.

### 5.2 Forma do “mais recente”

```
{
  review: <revisão> | null,
  weekStart: <semana da revisão> | null,
  currentWeek: { weekStart, hasPlan, state }
}
```

O dashboard usa `review` para o atalho e `currentWeek` para o estado vazio quando a semana atual não
tem plano. O mais recente é a revisão da semana atual, se existir e o plano for do plano vigente;
senão, a de maior `weekStart` entre as revisões persistidas de planos do plano vigente; senão,
`null`. Revisões de planos fora do plano vigente não entram na escolha.

### 5.3 Cliente

`src/lib/api/weekly-reviews.ts` expõe as quatro chamadas, com o tratamento de erro de regra já usado
em `training.ts` (`code` + `message` do servidor) para a decisão e o pedido. Aplicar proposta continua
usando `applySessionChange` (`LLD §17.3`).

Sem evento de WebSocket, sem Server Action e sem SSE.

---

## 6. Estados e regras

```mermaid
stateDiagram-v2
  [*] --> WaitingAnchor: semana começou
  WaitingAnchor --> Pending: longão/prova concluído
  WaitingAnchor --> Pending: fim do domingo
  WaitingAnchor --> Pending: pedido explícito
  Pending --> Partial: geração ok, semana aberta
  Pending --> Final: geração ok, semana encerrada
  Pending --> Failed: falha do coach
  Partial --> Pending: hash mudou
  Partial --> Pending: fim do domingo
  Failed --> Pending: nova tentativa
  Final --> Final: leitura (texto congelado, números ao vivo, nota de atraso)
```

`no_plan` e `not_started` não são persistidos: são derivados antes de existir revisão.

### 6.1 Regras

- **Semana.** Segunda a domingo, horário local do servidor, janela `[weekStart, weekEnd)`
  (`HLD §9`, item 6; `LLD §14`). Atividade de outra semana nunca entra nos números nem no pareamento
  do balanço.
- **Âncora.** `race` se existir; senão `long_run`; concluída por pareamento. Sem âncora, o balanço
  nasce no fim do domingo. (`ADR-0004`; `LLD §8.7 — Construção das sessões`, `LLD §8.9`)
- **Escopo.** Revisão, plano e decisão sempre por `userId` (`HLD §9`, itens 1 e 2; `LLD §5.1`).
- **Descanso.** Nunca conta volume, nunca é âncora e nunca aparece como treino concluído
  (`HLD §9`, item 4; `LLD §4.2`).
- **IA.** Só lê; texto e propostas não alteram sessão. Aplicar exige o `PUT` do atleta
  (`HLD §9`, item 7; ADR-0002).
- **Propostas.** Só semanas seguintes, sessão futura, até 5 itens; mesma validação e mesmos códigos
  do chat (`LLD §11.1`, `§11.7`); dia único no estado final (`HLD §9`, item 3; `LLD §8.8`).
- **Idade.** Proposta acima da política é recusada na validação e na edição
  (`HLD §9`, item 8; `LLD §13.2`).
- **Final.** Semana encerrada; texto e propostas congelados; números ao vivo; decisões continuam
  aceitas e não reescrevem o texto (`ADR-0004`).
- **Falha.** Estado `failed`, mensagem em pt-BR, botão de tentar de novo; a trava de 60 s limita
  tentativas repetidas (`§16` do LLD).
- **Contrato.** Payload camelCase como o módulo de planos; `snake_case` continua no banco (`LLD §2`;
  HLD §9, item 9).

### 6.2 Invariantes do HLD §9 tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Revisão, plano e decisão filtrados por `userId` em toda leitura e escrita |
| 2 — Sessão | `resolveUserId(req)` é a única porta; nenhuma rota nova sem sessão |
| 3 — Dia único | Propostas e aplicação usam o estado final da semana; colisão recusada |
| 4 — Descanso | Nunca conta volume, nunca é âncora, nunca concluída |
| 6 — Semana atual | Janela seg–dom local, semiaberta, com `start_date` e `RUN_SPORTS` do Analytics |
| 7 — IA não aplica | Texto e propostas são conteúdo; a sessão só muda pelo `PUT` do atleta |
| 8 — Segurança por idade | Proposta validada contra a política antes de aparecer |
| 9 — Contrato de API | Payload camelCase como o módulo de planos; rotas novas entram no HLD §8 |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios e os arquivos `tasks/<NN>-<titulo>/task.md` são da skill
`to-tasks`; esta seção registra o resultado aprovado.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`shared-proposal-validation`](./tasks/01-shared-proposal-validation/task.md) | Validação de propostas extraída do chat para um serviço compartilhado; o chat delega sem mudar comportamento | — |
| `02` | [`weekly-review-walking-skeleton`](./tasks/02-weekly-review-walking-skeleton/task.md) | Uma semana do plano ganha balanço na leitura: entidade, contexto puro, tarefa de IA, `GET` por semana e cartão com métricas e texto | — |
| `03` | [`weekly-review-lifecycle`](./tasks/03-weekly-review-lifecycle/task.md) | Âncora e fim do domingo, parcial que atualiza por hash, final congelado, nota de atraso, falha e pedido explícito | `02` |
| `04` | [`weekly-review-proposals`](./tasks/04-weekly-review-proposals/task.md) | Propostas para as semanas seguintes, aplicação pela edição, rejeição com motivo e histórico de decisões | `01`, `02`, `03` |
| `05` | [`weekly-review-dashboard-shortcut`](./tasks/05-weekly-review-dashboard-shortcut/task.md) | `GET /latest`, cartão no dashboard, foco por `?week=` e bloco de semana atual sem plano | `02`, `03` |
| `06` | [`goal-deletion-removes-plan`](./tasks/06-goal-deletion-removes-plan/task.md) | Excluir a meta remove em transação o plano inteiro (passado e futuro), sessões e balanços, sem deixar semanas órfãs | — |
| `07` | [`week-outside-active-plan`](./tasks/07-week-outside-active-plan/task.md) | Só o plano da meta ativa mais recente aparece e gera balanço; semanas fora dele são ocultadas sem IA nem erro | `06` |

**Ondas.** 1: `01`, `02`, `06`. 2: `03`, `07`. 3: `04`, `05`. (Para as tarefas novas: `06` e depois
`07`.)

**Decisões compartilhadas.** O contrato do payload e o vocabulário de estados nascem em `02`; `03`,
`04` e `05` consomem. A janela da semana e o hash de insumo também nascem em `02` e são consumidos por
`03` e `04`. O contrato da proposta (forma, `key` e códigos de rejeição) nasce em `01` e é consumido
por `04`. O formato do link `?week=` nasce em `05` (único consumidor). A regra de plano vigente (meta
`active` mais recente → planos com aquele `goalId`) e a identificação dos planos da meta nascem em
`06`; `07` consome. Apenas ocultar os órfãos já existentes é decisão registrada em `§2.11`.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

| Ponto | Spec | Prova |
|---|---|---|
| `WeeklyReviewsService` (service, nível mais alto) | `src/weekly-reviews/weekly-reviews.service.spec.ts` | estados, âncora, hash, final, atraso, falha, trava, escopo, decisões |
| `weekly-review-context` (puro) | `src/weekly-reviews/weekly-review-context.spec.ts` | métricas, aderência de longão/qualidade, pace, hash determinístico, conquista da semana, mapa de propostas |
| `AiService` (parser da tarefa já existente) | `src/ai/ai.service.spec.ts` | JSON válido, JSON inválido, limite de 5 propostas, campos de texto |
| `CoachService` (spec existente) | `src/coach/coach.service.spec.ts` | a extração da validação não muda aceitação, recusas nem mensagens |
| `ProposalValidationService` (serviço compartilhado) | `src/coach/proposal-validation.service.spec.ts` | aceitação direta com o mapa de sessões e cada código de rejeição do chat |

Nenhum spec novo no frontend (não há runner) e nenhum teste de integração novo no CI (`LLD §18.4`).

### 8.2 Cenários de unidade

- Semana sem plano → `no_plan`, sem chamada de IA; semana futura → `not_started`.
- Semana atual, longão pendente → `waiting_anchor`; com pedido explícito → `pending` e revisão
  parcial; sem longão nem prova, no fim do domingo → `pending`.
- Longão concluído → geração; prova concluída na semana da prova → geração; `race` tem precedência
  sobre `long_run` quando as duas existem.
- Duas leituras seguidas sem mudança → uma só chamada de IA; atividade nova, pareamento, edição ou
  ajuste de volume → hash muda e nova geração.
- Semana encerrada → primeira leitura gera o final; segunda leitura não chama IA; atividade fora do
  retrato aparece em `lateActivities` e nos números sem mudar `content`, `proposals` ou `decisions`.
- Falha de IA → `failed`, mensagem, nova tentativa respeitando a trava; Redis fora → geração segue,
  sem trava (pode repetir).
- Revisão de outro atleta não é encontrada; decisão em revisão alheia devolve `404`.
- Proposta válida é aceita; passada, com ativação de descanso incompleta, fora de faixa, acima da
  idade, vazia, malformada e com colisão de dia devolvem os códigos do chat; proposta para a semana
  avaliada ou passada nunca recebe número.
- Decisão `applied`/`rejected` fica no histórico; refrescar as propostas não apaga decisão anterior.
- Métricas: volume planejado contra realizado; longão e qualidade cumpridos, omitidos, trocados e
  pendentes; pace por sessão pareada; atividade extra separada; semana sem corrida e semana sem
  sessão de corrida sinalizadas.
- Conquista: troféu/melhor tempo com data dentro da semana é citado; conquista antiga não é; nada é
  criado.
- Hash: mesma entrada em ordem diferente gera o mesmo hash; mudança de atividade, sessão, meta ou
  semana seguinte muda o hash.
- Plano vigente: só planos da meta `active` mais recente aparecem em `GET /training-plans` e resolvem
  balanço; plano com `goalId` nulo, de meta antiga ou sem meta ativa devolve `no_plan` no `GET` e
  `400 NO_PLAN` no pedido explícito, sem chamar IA; `latest` ignora revisão de plano fora do plano
  vigente; `currentWeek.hasPlan` reflete o plano vigente.
- Exclusão da meta: remove em transação a meta, todos os planos com aquele `goalId` (passados e
  futuros), sessões e revisões; falha no meio mantém tudo intacto e propaga o erro; geração em
  background não recria revisão de plano removido; dados de outra meta/atleta permanecem.

### 8.3 Roteiro manual

O frontend é verificado com `npx tsc --noEmit` e o roteiro abaixo (rules de testes):

1. Plano com longão na quarta: concluir o longão (vínculo manual ou webhook) e abrir a semana; o
   cartão sai de “aguardando longão” para parcial e mostra volume, longão, qualidade e pace.
2. Pedir o balanço na terça, antes do longão; o mesmo cartão é atualizado, parcial, sem tratar o que
   falta como perdido.
3. Criar uma atividade extra na semana; reabrir e conferir que os números mudaram e o texto foi
   atualizado, sem segunda revisão.
4. Abrir uma semana passada sem revisão; o final é gerado na primeira leitura e o texto não muda na
   segunda.
5. Vincular uma atividade com data da semana encerrada depois da finalização; os números ganham a
   atividade e a nota, e o texto/decisões continuam iguais.
6. Semana da prova: concluir a prova e ver o balanço nascer; sem longão nem prova, ver o balanço de
   domingo dizendo o que faltou.
7. Semana sem atividade e semana só com descanso: conferir os textos de “não houve corrida” e “não
   havia o que comparar”.
8. Semana sem plano: conferir o bloco vazio com o caminho para criar/gerar o plano.
9. Aplicar uma proposta válida e ver a mudança na semana seguinte; rejeitar outra com motivo e ver o
   plano intacto; aplicar uma proposta que ficou inválida e ver a mensagem do servidor.
10. Desligar/invalidar o fornecedor de IA: ver o erro em pt-BR e o botão de tentar de novo; restaurar
    e ver o balanço voltar.
11. Dashboard: o cartão abre a semana do balanço mais recente e, sem plano na semana atual, mostra o
    caminho para o plano.
12. Chat: aplicar uma proposta continua com o mesmo diff, botões e mensagens.
13. Excluir a meta: as semanas passadas e futuras do plano, com seus balanços, propostas e decisões,
    somem da tela de plano e do dashboard; nenhuma rota devolve esses dados e nenhuma geração é
    tentada para eles.
14. Plano vigente: um plano antigo/órfão (de exclusão anterior ou sem meta ativa) não aparece na
    lista nem no dashboard, não gera balanço e não mostra erro; a semana atual sem plano vigente
    mostra o bloco vazio com o caminho para criar ou gerar o plano.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
|---|---|
| 1, 2, 3, 4 | Serviço (âncora, prova, fim do domingo) + roteiros 1, 4, 6 |
| 5 | Serviço (pedido antes da âncora) + roteiro 2 |
| 6, 7 | Construtor puro (janela, volume, longão, qualidade, pace) + roteiro 1 |
| 8, 9 | Construtor puro (citação da conquista) + parser + roteiros 1, 4 e 6 para a prosa final |
| 10, 11, 12, 13 | Serviço (propostas, códigos, decisões) + `CoachService` + roteiro 9 |
| 14, 15 | Construtor puro (`noRuns`, `noRunSessions`) + roteiro 7 |
| 16 | Serviço (`no_plan` e plano vigente sem IA) + roteiro 8 e 14 |
| 17 | Serviço (atraso) + roteiro 5 |
| 18 | Serviço (decisões append-only) + roteiro 4 |
| 19 | Serviço e rotas (escopo) |
| 20 | Serviço (`failed`, trava) + roteiro 10 |
| 21 | Serviço (`latest`) + roteiro 11 |
| 22 | Serviço (exclusão transacional da meta) + roteiro 13 |

---

## 9. Riscos e questões em aberto

### Riscos

- **Custo e latência na leitura.** Cada primeira abertura de uma semana elegível dispara uma
  chamada premium. O hash evita repetir com o mesmo insumo, a trava de 60 s limita a corrida e o
  final não chama mais IA; ainda assim, abrir muitas semanas antigas gera uma chamada por semana. Não
  há orçamento por atleta (`HLD §11`; `LLD §20`).
- **Finalização depende de alguém abrir.** Sem cron, o balanço de domingo só vira artefato na
  primeira leitura depois de `weekEnd`. O produto não promete notificação fora do produto (PRD §6),
  então não há perda visível, só a garantia de que o artefato nasce na leitura.
- **“Atrasada” = depois da finalização.** `activities` não guarda a data de chegada; uma corrida que
  sincroniza entre o fim do domingo e a primeira leitura entra no balanço final sem nota. Ver a
  questão em aberto.
- **Proposta envelhece.** Ela é validada na geração, mas pode apontar para uma sessão que ficou
  passada ou foi editada antes do clique. A tela só oferece propostas de semanas futuras e o `PUT`
  revalida dia, idade, volume e qualidade, mas não recusa sessão passada; o chat tem a mesma lacuna.
- **Aplicar e registrar não são atômicos.** A sessão muda no `PUT` e a decisão é gravada numa segunda
  chamada. Se a segunda falhar, o plano mudou e o histórico não mostra a decisão; a tela pode
  reenviar a decisão enquanto a proposta vigente existir. Aplicação atômica exigiria um endpoint
  próprio, descartado em 2.6.
- **Regenerar a semana apaga a revisão.** A FK em cascata remove o balanço e o histórico de decisões
  da semana regenerada. É coerente com “o plano mudou”, mas perde o registro do que foi decidido.
- **Texto congelado contra números vivos.** É o desenho da ADR-0004: depois do final, o texto pode
  não mencionar a atividade atrasada nem uma edição retroativa do plano, por desenho.
- **Sem migration.** A tabela nova depende de `synchronize` em desenvolvimento; produção continua
  bloqueada pela lacuna de migrations (`LLD §20`).
- **Fuso do servidor.** A virada da semana é a do servidor, não a do atleta (`LLD §20`); um atleta em
  outro fuso pode ver o balanço finalizar antes ou depois do seu domingo.
- **Redis fora.** A trava é ignorada e duas leituras próximas podem gerar duas revisões; o dado não
  é corrompido, só há custo repetido.
- **`AGE_CAP` inalcançável.** A validação atual aceita a proposta cuja única mudança foi reprovada
  pela política de idade, com `changes` vazio, em vez de emitir `AGE_CAP`; a extração da tarefa `01`
  preserva esse comportamento e a correção fica para uma tarefa própria.
- **Órfãos antigos continuam no banco.** Planos deixados por exclusões de meta anteriores a esta
  correção ficam apenas ocultos; ocupam espaço e continuam no banco até uma limpeza futura, mas não
  aparecem nem geram balanço.
- **Exclusão da meta apaga histórico.** Por desenho da PRD, excluir a meta remove também as semanas
  passadas e o histórico de balanços/decisões daquele plano; não há arquivo nem retenção.

### Questões em aberto

Decididas nesta spec: o momento e a forma da geração (2.2), o grão e a aplicação das propostas
(2.6), o lugar na interface (2.8), o tratamento de atividade atrasada (2.3), a vigência do plano e a
exclusão da meta (2.11). Continuam em aberto:

- [ ] **Carimbo de chegada da atividade** — hoje `activities` não tem `createdAt`, então “atrasada”
      é “chegou depois da finalização”. Se o produto exigir a nota para toda atividade que chega
      depois do fim do domingo, a tabela precisa de uma coluna de chegada e a ingestão precisa
      preenchê-la. Trava apenas a precisão da nota do critério 17, não o balanço.
- [ ] **Guardar contra proposta que envelhece** — decidir se a edição de sessão passa a recusar
      sessão passada para todos os caminhos (muda o comportamento atual do plano) ou se o balanço
      ganha um caminho de aplicação próprio. Hoje a tela evita e o `PUT` revalida o resto; não trava
      a entrega.
- [ ] **Retenção e limpeza das revisões** — não há política de retenção; a revisão vive enquanto o
      plano viver. Se o produto quiser apagar histórico ou limitar o custo de armazenamento, é
      decisão de produto, não desta spec.
- [ ] **Metas numéricas de aderência e de aceite de proposta** — continuam no
      [product brief](../../product-brief.md) §10; o balanço mostra contagens e não depende delas.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: entidade nova sem migration; produção segue dependendo da feature.
- **Custo de IA / observabilidade** — convive: só log, sem orçamento por atleta; a tarefa nova entra
  no mesmo log de uso.
- **Fuso do atleta** — convive: janela no horário local do servidor.
- **Backfill em leitura** — convive e ganha uma segunda instância (balanço), com hash e trava.
- **Trava só nas rotas de edição** — convive: a aplicação de proposta usa a rota travada; a geração
  do balanço não escreve em plano.
- **Testes e lint** — convive: CI inalterado, suíte unitária nova só nos dois pontos de teste.

### Documentos a atualizar na implementação

- `HLD §5.1` (dashboard e plano usando o balanço), `§6.3` e `§6.9` (exclusão da meta e plano
  vigente), `§7` (entidade `weekly_reviews`), `§8` (quatro rotas novas), `§10` (timeout, teto de
  tokens e custo) e `§11` se a lacuna de retenção for registrada.
- `LLD §3.2` (módulo `WeeklyReviews`), `§4.1` e `§4.2` (entidade, observações e exclusão
  transacional), `§8.1` (filtro do plano vigente e padrão de disparo na leitura e trava), `§9`
  (`delete` da meta), `§11` (nova subseção do balanço semanal e plano vigente), `§12` e `§12.1`
  (tarefa, tier e teto), `§12.2` (custo), `§13.2` (limites usados pelas propostas), `§15` (conquista
  citada), `§16` (chave `weekly-review:attempt`), `§17.3`–`§17.6` (client, chat, design system e
  páginas), `§19.4` (receita cumprida) e `§20` (lacunas mantidas, órfãos ocultos).
- `docs/design-system.md` §Componentes: `weekly-review-card` e `proposal-card`.
- `docs/roadmap.md`: status da `F05` para `spec pronta` após a aprovação; `em andamento` no primeiro
  plano de tarefa.
