# Spec — Hybrid coach volume

> **Status:** pronto
> **Funcionalidade:** `F12`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md),
> [ADR-0007](../../adr/0007-strength-workout-is-not-a-session.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir a leitura cruzada de volume de corrida e **Volume de força** em dois eixos (quilômetros
e **Séries**, sem conversão), o **Check-in semanal** opcional, o **Alerta de excesso de treino**
determinístico recalculado na leitura e o fluxo de **Propostas** de redução/remoção de **Exercício**
em **Treino de força**, com aplicação ou **Rejeição** sempre decidida pelo **Atleta**. O
comportamento observável está no [PRD](./prd.md) §3 e §5; este documento decide o contrato, a
persistência, as integrações, os estados e os pontos de teste, registrando o delta sobre
`LLD §11.14 — Volume híbrido, Check-in semanal e Alerta de excesso (F12, planejado)` e
`HLD §6.15 — Volume híbrido, Check-in semanal e Alerta de excesso (F12, planejado)`.

O que já existe continua dono do seu comportamento: **Plano** e **Sessão** seguem
`LLD §8 — Training plans`, **Balanço semanal** segue `LLD §11.9 — Balanço semanal`, chat segue
`LLD §11.2 — Endpoints` a `§11.8 — Streaming`, **Treino de força** segue
`LLD §8.18 — Treino de força`, validação de propostas segue `LLD §11.7 — Validação`, **Alerta de
saúde** e **Política de idade** seguem `LLD §13 — Health`, **Analytics semanal** segue
`LLD §14 — Analytics`, auth segue `LLD §5 — Auth, sessão e usuários`, client segue
`LLD §17.3 — Client HTTP` e páginas seguem `LLD §17 — Frontend`. Nenhuma regra de corrida, de
idade, de saúde, de conquistas ou de Aderência muda.

---

## 2. Decisões de implementação

### 2.1 Módulo `training-volume` único para volume cruzado, alerta e Check-in

A lógica nova vive em um módulo próprio `training-volume`, com a entidade `weekly_checkins`, uma
regra determinística pura do **Alerta de excesso de treino** e a leitura semanal cruzada. O
**Alerta de excesso** não é persistido: é derivado na leitura dos dados atuais, sem botão de
dispensar, sem tabela e sem notificação fora do produto (`LLD §11.14`, `LLD §4.2`, `HLD §9`,
item 12). O módulo não depende de `AiModule` nem de Redis e exporta o serviço para o **Balanço
semanal**, o chat e a **novidade do coach**.

A leitura de volume e o alerta não alteram **Plano**, **Treino de força**, **Política de idade**,
**Alerta de saúde**, **Volume planejado**, **Analytics semanal**, **Próximo treino** nem a
**Aderência semanal** (`HLD §6.15`, item 8; `ADR-0007`). O volume de corrida e o **Volume de força**
continuam em dois eixos: o volume de corrida usa metros/quilômetros e o **Volume de força** usa a
soma de **Séries** concluídas, sem converter um no outro (`GLOSSARY.md`, `HLD §6.15`, item 1).

Origem: PRD §3 fluxos 1, 3, 4 e 9, §5 critérios 1–10, 19 e 21; `HLD §6.15`; `HLD §9`, itens 1, 2,
7 e 12; `LLD §11.14`; `LLD §19.1`; `LLD §19.2`.

### 2.2 A regra do Alerta de excesso é fixa, recalculada e usa só o realizado concluído

O alerta considera somente corrida concluída (atividades de corrida `RUN_SPORTS`, `LLD §14`) e
**Treino de força** com `completed = true` dentro da semana local `[weekStart, weekEnd)` (seg–dom,
mesma janela de `LLD §14` e `LLD §11.9`). Planejado não é gatilho, treino não concluído não entra e
semana futura nunca dispara, mesmo com dados futuros (`LLD §11.14`; PRD §3 fluxos 3, 4 e 10).

Os quatro critérios independentes, todos apurados por função pura a partir dos dados do atleta:

- **Corrida com plano da semana**: quando a semana avaliada tem plano do **Plano vigente**
  (`has_plan`), dispara se o realizado passar do planejado em pelo menos 1 km **e** mais de 15%
  (`actual - planned >= 1000 m` e `actual > planned × 1,15`). O planejado é a soma das distâncias
  das **Sessões** não-descanso daquela semana.
- **Corrida sem plano da semana**: quando a semana não tem plano do **Plano vigente**, a base é a
  média das 3 semanas completas anteriores (seg–dom, soma das distâncias de corrida dividida por 3,
  inclusive semanas zeradas), com pelo menos 2 dessas semanas tendo corrida; dispara com
  `actual - média >= 1000 m` **e** `actual > média × 1,15`. Sem base suficiente, não dispara.
- **Volume de força**: a soma de **Séries** de **Exercícios** de **Treinos de força** concluídos na
  semana dispara quando passa de 120% da média das 3 semanas completas anteriores (média dividida
  por 3), exigindo pelo menos 2 dessas semanas com **Treino de força** concluído; sem base, não
  dispara (`actual > média × 1,2`, estritamente acima).
- **Frequência**: dispara quando o **Atleta** conclui corrida ou **Treino de força** em todos os 7
  dias da semana, ou em 6 dias consecutivos dentro da semana com pelo menos um **Treino de força**
  concluído na sequência. Dia treinado é o dia local com ao menos uma corrida na janela ou um
  **Treino de força** concluído naquela data.

Existe no máximo um alerta por semana com todos os motivos atingidos (`reasons[]`); o histórico de
semanas passadas é recalculado com o mesmo critério. O **Check-in semanal** "Pesado" ou "Muito
pesado" nunca dispara o alerta sozinho, mas quando já há motivo de volume/frequência marca
`check_in_aggravating` e o alerta cita o check-in como fator agravante (`LLD §11.14`; PRD §3 fluxos
3, 4 e 6, §5 critérios 4–8, 13 e 19). Sem alerta, a leitura devolve `excess_alert = null`; o motivo
e a mensagem são determinísticos em pt-BR e a explicação em prosa do **Coach** continua no texto do
**Balanço semanal** e da resposta do chat, sem chamada de IA a cada leitura do Dashboard.

Origem: PRD §3 fluxos 3, 4 e 10, §5 critérios 4–10, 13 e 19; `HLD §6.15`, itens 2–3; `LLD §11.14`;
`LLD §11.9`; `LLD §14`; `ADR-0004`; `HLD §9`, itens 12 e 7.

### 2.3 Check-in semanal é um registro opcional por semana, congelado depois do domingo local

O **Check-in semanal** vive em `weekly_checkins` (`LLD §4.1`, `§4.2`, `§19.2`), uma linha por
`(userId, weekStart)` com `level` em `leve`/`adequado`/`pesado`/`muito_pesado` e `note` opcional
curta (trimada, vazia vira `null`, teto de 500 caracteres no DTO/serviço). A semana é a mesma de `weekly_reviews.weekStart` (segunda-feira
normalizada no calendário local do servidor); o check-in existe com ou sem **Plano vigente** e não
depende de **Meta** (`LLD §11.14`).

Só a semana local atual aceita escrita: `PUT /weekly-checkins/:weekStart` cria ou substitui o
check-in da semana (upsert preservando o `id`, `unique (userId, weekStart)`); semana
futura responde `400 CHECKIN_NOT_OPEN` e semana já encerrada responde `400 CHECKIN_FROZEN`. O
congelamento não é coluna: é derivado do relógio local (`now >= weekEnd`), de modo que o check-in
das semanas passadas fica apenas legível no histórico do Dashboard e no **Balanço semanal** da
semana (`HLD §6.15`, item 4; `LLD §11.14`; PRD §3 fluxo 5, §5 critérios 11 e 12). Os níveis de UI
seguem os textos de referência "Leve", "Adequado", "Pesado" e "Muito pesado"; o check-in não é
diagnóstico nem substitui o **Relato de desconforto** do fluxo `F06`.

Origem: PRD §3 fluxo 5, §5 critérios 11 e 12, §6; `HLD §6.15`, item 4; `LLD §4.1`; `LLD §4.2`;
`LLD §11.14`; `LLD §19.1`; `LLD §19.2`; `LLD §19.3` (molde de página não aplicável a rota nova).

### 2.4 Balanço semanal, Dashboard e chat leem a mesma fonte, sem duplicar a fórmula

`TrainingVolumeService` é o único lugar que calcula volume de corrida, **Volume de força**,
**Alerta de excesso** e leitura de **Check-in**. A rota `GET /training-volume/weekly?weekStart=`
(`LLD §11.14`, `LLD §19.1`) devolve a leitura de uma semana, inclusive com `has_plan = false`; o
Dashboard usa a semana atual e o **Balanço semanal** recebe o mesmo bloco na própria resposta de
`GET /weekly-reviews` (`LLD §11.9`), montado pelo serviço e recalculado na leitura. O chat recebe a
mesma leitura para a semana atual e as 3 semanas completas anteriores (`LLD §11.3`, `§11.14`,
`HLD §6.15`, item 5).

No **Balanço semanal**, o **Volume planejado** continua só de corrida e a **Aderência semanal**
continua contando **Sessões** e **Treinos de força** como na `F10`/`F11`, sem mudar a métrica; o
Volume de força é exposto em `metrics.strengthVolumeSets` e composto na tela lado a lado com o
volume de corrida planejado/realizado (`review.metrics.plannedKm`/`actualKm`). O hash de insumo do
Balanço passa a incluir o **Check-in semanal** da semana avaliada e o resumo das 3 semanas
completas anteriores usado pelo alerta, para uma revisão `partial` ser atualizada na próxima
leitura; a revisão `final` continua congelada e só recalcula os números derivados (`LLD §11.9`,
`LLD §11.13`, `HLD §6.9`, itens 4–5). A versão de **novidade do coach** inclui alerta e check-in
visíveis no Balanço, sem mudar o atalho nem o indicador.

No **Dashboard**, o alerta e o cartão do **Check-in semanal** aparecem com ou sem **Plano vigente**
e não bloqueiam o restante da tela (`HLD §6.15`, item 4; `HLD §5.1`; PRD §3 fluxos 2, 5 e 9, §5
critérios 2, 10–12 e 22). O alerta do Dashboard é recalculado a cada leitura e some quando o
**Atleta** corrige os dados; não há botão de dispensar nem notificação fora do produto (PRD §3
fluxo 4, §5 critério 9).

Origem: PRD §3 fluxos 1, 2, 4, 5, 9 e 10, §5 critérios 1, 2, 9, 10, 11, 12, 13, 19 e 22;
`HLD §6.9`; `HLD §6.15`; `LLD §11.9`; `LLD §11.13`; `LLD §11.14`; `LLD §17.6`.

### 2.5 Propostas de Treino de força compartilham o teto e são aplicadas atomicamente

As **Propostas** de **Treino de força** usam o mesmo mecanismo de Proposta do chat e do **Balanço
semanal**, com um tipo próprio `kind = "strength_workout_change"` (`LLD §11.5`, `§11.7`, `§11.9`,
`§11.14`): cada Proposta traz `key`, `kind`, `workoutId`, `date`, `before` (retrato do treino e dos
exercícios no momento da geração), `changes` (lista final de exercícios) e `reason`. Cada geração
continua limitada a 5 Propostas somando corrida e força, no mesmo bloco `<proposta>`/`proposals[]`
(`LLD §11.5`; PRD §3 fluxo 7, §5 critério 14).

Elegibilidade: a Proposta só mira **Treino de força** existente, do próprio **Atleta**, de hoje
ou do futuro e com `completed = false`; só reduz **Séries**, repetições ou **Carga**, ou remove um
**Exercício**, mantendo ao menos um exercício. Não cria treino novo, não aumenta valores, não
altera treino passado ou concluído e não renomeia/reordena exercícios. A lista final
`changes.exercises` é validada como subsequência ordenada de `before.exercises`, com nome exato e
campos menores ou iguais, exigindo ao menos uma redução estrita ou remoção (`LLD §11.7`,
`LLD §11.14`; PRD §3 fluxos 7–8, §5 critério 14).

No **Balanço semanal parcial**, as Propostas de força só nascem quando há **Alerta de excesso**
ativo ou **Check-in semanal** "Pesado"/"Muito pesado"; no Balanço `final` não surgem Propostas
novas de força, mas as existentes continuam aplicáveis ou rejeitáveis, e o chat continua podendo
propor sob as mesmas regras (`LLD §11.9`, `§11.14`; PRD §3 fluxo 8, §5 critério 15). No chat, os
alvos elegíveis são os treinos de hoje até +14 dias ainda não concluídos, numerados `[TFn]` no
contexto (`LLD §11.3`).

Aplicar ou rejeitar é uma decisão persistida: no Balanço, `POST /weekly-reviews/:reviewId/proposals/:proposalKey/decision`
já existente passa a aplicar atomicamente quando o `kind` é de força antes de anexar a decisão em
`weekly_reviews.decisions`; no chat, a nova rota
`POST /coach/messages/:messageId/proposals/:proposalKey/decision` aplica atomicamente e grava em
`coach_messages.decisions` (`LLD §4.1`, `§11.14`). A aplicação revalida o treino contra `before`
(existência, posse, data hoje/futura, não concluído e conteúdo igual) e só então substitui os
exercícios na mesma transação; se o treino foi editado, excluído, concluído ou a data passou,
responde erro de regra em pt-BR, nada muda e nenhuma decisão é anexada. Rejeitar aceita motivo
opcional (500 caracteres) e não toca no treino; a decisão `applied`/`rejected` é append-only e
sobrevive à regeneração das Propostas (`LLD §11.14`, `§8.18`; PRD §3 fluxo 8, §5 critérios 16–18;
`ADR-0002`; `HLD §9`, item 7). A IA nunca cria, aumenta nem aplica **Treino de força** sozinha.

Origem: PRD §3 fluxos 7–8 e 12, §5 critérios 14–18 e 21; `ADR-0002`; `ADR-0007`; `HLD §6.5`;
`HLD §6.9`; `HLD §6.15`, itens 6–7; `HLD §9`, itens 7 e 11; `LLD §8.18`; `LLD §11.3`; `LLD §11.4`;
`LLD §11.5`; `LLD §11.7`; `LLD §11.9`; `LLD §11.14`; `LLD §12`.

### 2.6 Frontend reutiliza o design system, sem página ou sidebar nova

O **Dashboard** ganha o cartão do **Check-in semanal** com a semana atual editável (quatro níveis e
nota curta) e histórico compacto das semanas congeladas, e o cartão do **Alerta de excesso de
treino** com todos os motivos e a menção ao check-in agravante; ambos usam os tokens e componentes
existentes e tratam carregamento, vazio, erro com "Tentar novamente" e sucesso em pt-BR, sem
bloquear o restante da tela (`LLD §17.5`, `§17.6`, `§19.3`; `docs/design-system.md`).

O `weekly-review-card` em `/training-plan` passa a mostrar volume de corrida planejado/realizado e
**Volume de força** lado a lado, o **Check-in semanal** da semana quando existe, o **Alerta de
excesso** e as Propostas de força; aplicar uma Proposta de força chama a decisão existente e, no
sucesso, recarrega os Treinos de força da página (`LLD §17.6`). O `proposal-card` compartilhado
ganha a rendição `strength_workout_change` com data/nome do treino e diff de exercícios; o chat do
Coach usa o mesmo card e persiste a decisão de força (`LLD §17.4`, `§17.5`; PRD §3 fluxos 7–8,
§5 critérios 14–18 e 22). Não há página, item de sidebar, Server Action, WebSocket, SSE nem runner
de frontend novo (`LLD §18.3`); as telas existentes de corrida (Analytics, Próximo treino, Volume
planejado, Atividades, Meta, Perfil) não mudam de regra.

Origem: PRD §3 fluxos 2, 5, 7, 8 e 11, §5 critérios 2, 11–18, 20 e 22; `HLD §5.1`; `LLD §17.1`;
`LLD §17.3`; `LLD §17.4`; `LLD §17.5`; `LLD §17.6`; `LLD §18.3`; `docs/design-system.md`.

### 2.7 O ponto de teste é um spec novo do service, com casos nos specs puros existentes

Confirmado com o usuário: um único ponto de teste novo no backend para o módulo `training-volume`
(`src/training-volume/training-volume.service.spec.ts`), com repositórios e relógio dublados, sem
banco, Redis, OpenAI ou runner de frontend. As integrações em **Balanço semanal**, chat, prompts e
Propostas são provadas acrescentando casos aos specs puros existentes (`weekly-review-context.spec.ts`,
`weekly-reviews.service.spec.ts`, `coach.service.spec.ts`,
`proposal-validation.service.spec.ts`, `strength-workouts.service.spec.ts`,
`ai.service.spec.ts`). A interface é provada por `npx tsc --noEmit` e roteiro manual (`§9`).

Origem: `.opencode/rules/tests.md`; `LLD §18 — Verificação, scripts e testes`; `LLD §18.3`;
PRD §5.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
| --- | --- | --- | --- |
| `src/training-volume/entities/weekly-check-in.entity.ts` | planejada | Entidade `weekly_checkins` (`§4.1`), UUID v7 no `@BeforeInsert`, único `(userId, weekStart)`. | `§4.1`, `§4.2`, `§11.14`, `§19.2` |
| `src/training-volume/training-volume-rules.ts` | planejada | Função pura do **Alerta de excesso** (4 critérios, janela local, histórico de 3 semanas, agravante de Check-in), sem I/O. | `§11.14` |
| `src/training-volume/training-volume.service.ts` | planejada | Leitura semanal cruzada, regra do alerta, Check-in (upsert, congelamento, histórico), escopo por `userId`; ponto de teste único novo. | `§11.14`, `§19.1` |
| `src/training-volume/training-volume.controller.ts` e DTOs | planejada | `GET /training-volume/weekly`, `GET /weekly-checkins`, `PUT /weekly-checkins/:weekStart`; validação de `weekStart`/`level`/`note`; erros de regra. | `§11.14`, `§19.1` |
| `src/training-volume/training-volume.module.ts` | planejada | Registra entidade e repositórios necessários; importa `SessionModule` (não `AuthModule`); exporta o service. | `§3.2`, `§11.14` |
| `src/training-volume/training-volume-prompt.ts` (ou `training-volume-context.ts`) | planejada | `TRAINING_VOLUME_RULES` e helpers de contexto do volume/Check-in. | `§11.3`, `§11.4`, `§11.14` |
| `src/training-volume/training-volume.service.spec.ts` | planejada | Único ponto de teste novo (service/rules/Check-in com dublês). | `§18.3`, `§9` |
| `src/coach/entities/coach-message.entity.ts` | existe | Nova coluna `decisions` jsonb nullable. | `§4.1`, `§11.14` |
| `src/coach/coach.service.ts` | existe | Contexto inclui volume/alertas/Check-in da semana atual + 3 anteriores e `[TFn]` elegíveis; prompt inclui `TRAINING_VOLUME_RULES`; decisão de Proposta de força do chat grava em `coach_messages.decisions`; `getMessages` devolve `decisions`. | `§11.3`, `§11.4`, `§11.14` |
| `src/coach/proposal-validation.service.ts` | existe | Aceita `kind = "strength_workout_change"` com `workout` numérico, valida redução/remoção e elegibilidade, mapa `TF → workoutId`, códigos novos. | `§11.5`, `§11.7`, `§11.14` |
| `src/coach/coach.controller.ts` | existe | Rota `POST /coach/messages/:messageId/proposals/:proposalKey/decision`. | `§11.2`, `§11.14`, `§19.1` |
| `src/strength-workouts/strength-workouts.service.ts` | existe | Operação transacional de aplicar ajuste de Proposta (`before`/`changes.exercises`), revalidando treino e reindexando `position`; não cria Atividade/Sessão. | `§8.18`, `§11.14` |
| `src/weekly-reviews/weekly-review-context.ts` | existe | Contexto ganha `volumeSemanal`, Check-in e alerta da janela; hash cobre Check-in e resumo das 3 semanas anteriores; helpers puros. | `§11.9`, `§11.14` |
| `src/weekly-reviews/weekly-reviews.service.ts` | existe | Injeta `TrainingVolumeService`; visão ganha `metrics.strengthVolumeSets`, `checkIn` e `excessAlert`; propostas de força no `partial` condicionadas a alerta/Check-in pesado; decisão de força aplica atomicamente; `final` sem novas propostas de força. | `§11.9`, `§11.14`, `§8.18` |
| `src/weekly-reviews/weekly-reviews.module.ts` | existe | Importa `TrainingVolumeModule`. | `§3.2`, `§11.14` |
| `src/coach/coach.module.ts` | existe | Importa `TrainingVolumeModule`; injeta o service no contexto/decisão. | `§3.2`, `§11.14` |
| `src/coach-updates/coach-updates.service.ts` | existe | Versão do Balanço inclui `excessAlert` e `checkIn` visíveis (omite quando ausentes para preservar hash anterior). | `§11.13`, `§11.14` |
| `src/ai/ai.service.ts` | existe | Prompts de `coach_reply` e `weekly_review` incluem `TRAINING_VOLUME_RULES`; `splitCoachReply` aceita `strength_workout_change`; sem tarefa/tier/teto/timeout novos. | `§11.4`, `§11.5`, `§12`, `§19.4` |
| `src/app.module.ts` | existe | Importa `TrainingVolumeModule`. | `§3.2` |
| `src/analytics/*`, `src/health/*`, `src/training-plans/*`, `src/insights/*`, `src/achievements/*`, `src/body-measurements/*` | existem | Sem mudança de regra: Analytics, Alerta de saúde, Política de idade, Volume planejado, Próximo treino, Aderência, medidas e conquistas não leem volume cruzado/Check-in. | `§13`, `§14`, `§11.9`, `§6.14` |

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
| --- | --- | --- | --- |
| `src/lib/api/training-volume.ts` | planejada | Client `getTrainingVolume(weekStart?)`, `getWeeklyCheckIns()`, `saveWeeklyCheckIn(weekStart, payload)`, propagando `ApiError`. | `§17.3`, `§11.14` |
| `src/lib/api/types.ts` | existe | Tipos `WeeklyVolumeView`, `WeeklyCheckIn`, `WeeklyCheckInLevel`, `ExcessAlert`, `ExcessAlertReason`, decisões de Proposta de força e união de proposta com `strength_workout_change`. | `§17.3`, `§11.14` |
| `src/lib/api/weekly-reviews.ts` | existe | Tipo da visão ganha `metrics.strengthVolumeSets`, `checkIn` e `excessAlert`; `decideWeeklyReviewProposal` segue a mesma rota e não chama `applySessionChange` para força. | `§17.3`, `§11.9` |
| `src/lib/api/coach.ts` | existe | `getConversationMessages` inclui `decisions`; `decideCoachStrengthProposal(messageId, proposalKey, decision, reason?)`. | `§17.3`, `§11.14` |
| `src/components/ui/weekly-checkin-card.tsx` | planejada | Cartão do Check-in no Dashboard: semana atual editável, congelamento após domingo, histórico compacto, carregamento/erro/vazio/sucesso pt-BR, com ou sem Plano. | `§17.5`, `§11.14` |
| `src/components/ui/excess-training-alert.tsx` | planejada | Cartão do Alerta de excesso com mensagem de referência, todos os motivos e menção ao Check-in agravante; oculto sem alerta. | `§17.5`, `§11.14` |
| `src/components/ui/weekly-review-card.tsx` | existe | Volume de corrida planejado/realizado e Volume de força lado a lado, Check-in, Alerta e Propostas de força; decisão de força chama `decideWeeklyReviewProposal` e recarrega Treinos de força no sucesso. | `§17.5`, `§17.6`, `§11.9` |
| `src/components/ui/proposal-card.tsx` | existe | Rendição de `strength_workout_change` (data/nome e diff de exercícios), motivo opcional de rejeição e estados persistidos. | `§17.5`, `§11.14` |
| `src/app/(authenticated)/dashboard/page.tsx` | existe | Monta `weekly-checkin-card` e `excess-training-alert`; busca `getTrainingVolume()` e `getWeeklyCheckIns()` em efeitos próprios com flag `active`, sem bloquear o restante e com erro/retry isolados. | `§17.1`, `§17.6` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Passa a recarregar os Treinos de força quando uma Proposta de força é aplicada no Balanço; resto do carregamento do Plano igual. | `§17.6`, `§11.9` |
| `src/app/(authenticated)/coach/chat/page.tsx` | existe | Hidrata `decisions` das mensagens; propostas `strength_workout_change` aplicam/rejeitam via `decideCoachStrengthProposal` com motivo opcional e erro do servidor em pt-BR; propostas de corrida continuam como estão. | `§17.4`, `§11.14` |
| `src/app/(authenticated)/coach/insights`, `analytics`, `activities`, `goal`, `profile`, `strength-workouts` | existem | Sem mudança de tela ou regra; `strength-workouts` apenas reflete o treino ajustado na próxima leitura. | `§17.6` |

Não há página nova, item de sidebar, componente fora de `components/ui`, token novo, Server Action,
WebSocket, SSE ou runner de frontend.

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`. A entidade
nova segue `LLD §19.2 — Nova entidade` (UUID v7 em `@BeforeInsert`, escopo por `userId`).

### 4.1 `weekly_checkins` (nova)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `weekly_reviews.userId`). |
| `weekStart` | varchar | ISO normalizado da segunda-feira local 00:00, mesmo formato de `weekly_reviews.weekStart`; validado no serviço/DTO. |
| `level` | varchar | `leve`, `adequado`, `pesado` ou `muito_pesado`; validado no serviço/DTO, sem `CHECK`. |
| `note` | varchar nullable | Nota livre curta opcional, trimada; vazia vira `null`; teto de 500 caracteres no DTO. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índice único `(userId, weekStart)` (`UQ_weekly_checkins_user_week`). O congelamento não é coluna: é
derivado do relógio local (`now >= weekEnd` daquela semana). Sem tabela de alerta, de volume ou de
histórico derivado: alerta, Séries e médias são recalculados na leitura.

### 4.2 `coach_messages.decisions` (coluna nova)

Coluna `decisions` jsonb nullable em `coach_messages`, append-only, com decisões de Propostas de
Treino de força do chat: `{ proposalKey, kind, workoutId, before, changes, decision, reason: {
proposal, athlete? }, decidedAt }`. Propostas de corrida do chat continuam com descarte local; as
decisões de força do Balanço continuam em `weekly_reviews.decisions`.

### 4.3 `weekly_reviews.proposals`/`decisions` (delta de forma JSONB, sem coluna nova)

`weekly_reviews.proposals` e `decisions` passam a aceitar união discriminada por `kind`: a proposta
de sessão existente continua sem `kind` (ou equivalente) e a proposta de força usa `kind =
"strength_workout_change"`, `workoutId`, `date`, `before`, `changes`, `reason` e a `key` canônica
de `{ kind, workoutId, changes, generatedAt }`; a decisão de força grava `{ proposalKey, kind,
workoutId, before, changes, decision, reason, decidedAt }`. O histórico de decisões é append-only e
sobrevive à regeneração das propostas (`LLD §4.1`, `§11.9`, `§11.14`).

### 4.4 Sem migration

Nenhuma tabela/coluna recebe migration versionada; desenvolvimento continua dependendo de
`synchronize` e produção da solução de migrations (`HLD §10`, `LLD §20`). A funcionalidade convive
com a lacuna e não a resolve.

---

## 5. Interfaces

Todas as rotas são autenticadas, resolvem o usuário por `AuthSessionService.resolveUserId(req)` e
filtram por `userId` (`LLD §19.1 — Novo endpoint autenticado`); estão registradas em
`HLD §8 — Superfície da API` e em `LLD §11.14`. As respostas da rota própria seguem `snake_case`
(convertidas para `camelCase` no client, `LLD §17.3`); o bloco embutido no Balanço segue o formato
já usado pela visão de `weekly-reviews`. Não há evento WebSocket, SSE, Server Action, cron ou
integração externa nova.

### 5.1 Rotas REST de volume e Check-in

| Rota | Corpo/query | Resposta | Regras principais |
| --- | --- | --- | --- |
| `GET /training-volume/weekly` | `?weekStart=` opcional (`YYYY-MM-DD` ou ISO, segunda; ausente = semana local atual) | `WeeklyVolumeView` em `snake_case` | `weekStart` inválido/não segunda → `400 INVALID_WEEK`; escopo por `userId`; semana futura com realizado 0 e sem alerta. |
| `GET /weekly-checkins` | — | `{ current_week_start, current: { editable, check_in }, history: WeeklyCheckIn[] }` | Semana local atual; `history` de semanas congeladas (`weekStart < atual`), ordenado desc; só do atleta. |
| `PUT /weekly-checkins/:weekStart` | `{ level, note? }` | `WeeklyCheckIn` (criado ou atualizado) | Semana segunda válida; semana passada/congelada → `400 CHECKIN_FROZEN`; futura → `400 CHECKIN_NOT_OPEN`; nível/nota inválidos → `400 INVALID_CHECKIN`; upsert preservando `id`. |

Forma lógica de `WeeklyVolumeView` (JSON `snake_case`):

```
{
  week_start,
  has_plan,
  run: { planned_meters: number | null, actual_meters: number },
  strength_volume_sets: number,
  check_in: { id, week_start, level, note, editable, created_at, updated_at } | null,
  excess_alert: {
    active: true,
    reasons: [{ code, message, ...resumo }],
    check_in_aggravating: boolean
  } | null
}
```

`code` de motivo: `run_above_plan`, `run_above_history`, `strength_above_history`, `frequency`;
`reasons[]` traz todos os critérios atingidos, com mensagem em pt-BR. `excess_alert` é `null` quando
nenhum critério dispara; `check_in` é `null` quando a semana não tem registro. `planned_meters` é
`null` com `has_plan = false`; `actual_meters` e `strength_volume_sets` são `0` sem dados.

Erros de regra (`BadRequestException({ code, message, ... })`, mensagens em pt-BR):

| Código/status | Quando |
| --- | --- |
| `400 INVALID_WEEK` | `weekStart` ausente quando exigido, fora de `YYYY-MM-DD`/ISO, data inexistente ou não segunda-feira. |
| `400 CHECKIN_FROZEN` | `PUT` de semana já encerrada no domingo local (`now >= weekEnd`). |
| `400 CHECKIN_NOT_OPEN` | `PUT` de semana futura. |
| `400 INVALID_CHECKIN` | `level` fora de `leve`/`adequado`/`pesado`/`muito_pesado` ou `note` inválida (além do 400 de DTO). |

### 5.2 Balanço semanal

`GET /weekly-reviews?weekStart=`, `GET /weekly-reviews/latest`, `POST /weekly-reviews/generate` e
`POST /weekly-reviews/:reviewId/proposals/:proposalKey/decision` mantêm as rotas e regras de
`LLD §11.9`, com o delta:

- `review.metrics` ganha `strengthVolumeSets` (soma de **Séries** concluídas na semana);
  `plannedKm`/`actualKm` continuam só de corrida e `plannedSessions`/`completedSessions` continuam
  a **Aderência** de **Sessões** + **Treinos de força** (`LLD §11.9`, `§8.18`);
- `review.checkIn` (ou `null`) e `review.excessAlert` (ou `null`) entram na visão recalculados na
  leitura; o bloco é o mesmo da leitura semanal (`LLD §11.14`);
- `proposals` aceita a união com `kind = "strength_workout_change"`; no `partial` com alerta ativo
  ou Check-in "Pesado"/"Muito pesado", o contexto oferece alvos `[TFn]` (hoje até o fim das 3
  semanas seguintes à avaliada, não concluídos); no `final` não nascem propostas novas de força;
- a decisão de proposta de força é uma única chamada: `applied` revalida e aplica atomicamente,
  `rejected` só anexa a decisão com motivo opcional; erros `400 STRENGTH_WORKOUT_CHANGED`,
  `400 STRENGTH_WORKOUT_COMPLETED`, `400 STRENGTH_WORKOUT_PAST` e `404 STRENGTH_WORKOUT_NOT_FOUND`
  (mensagem pt-BR) não alteram treino nem decisão; propostas de sessão mantêm o fluxo atual
  (`applySessionChange` + decisão) e os códigos existentes.

### 5.3 Chat do Coach

- `GET /coach/chat` inclui `decisions` em cada mensagem; `POST /coach/chat` e
  `POST /coach/chat/stream` entregam o contexto de volume/Check-in/alertas da semana atual + 3
  semanas completas anteriores e `[TFn]` dos Treinos de força elegíveis (hoje até +14 dias, não
  concluídos) (`LLD §11.3`, `§11.4`).
- O bloco `<proposta>` / `proposals[]` suporta o item
  `{"kind":"strength_workout_change","workout":N,"changes":{"exercises":[...]},"reason":"..."}`,
  além dos itens de sessão, no teto compartilhado de 5 (`LLD §11.5`, `§11.7`). Rejeições de
  geração usam `INVALID_WORKOUT`, `PAST_OR_COMPLETED_WORKOUT`, `OUT_OF_RANGE`, `EMPTY_CHANGES`,
  `MALFORMED` além dos códigos de sessão (`LLD §11.7`).
- Nova rota `POST /coach/messages/:messageId/proposals/:proposalKey/decision`: corpo
  `{ decision: "applied" | "rejected", reason?: string }` (motivo até 500 caracteres); escopa a
  mensagem pela conversa do atleta (`404 MESSAGE_NOT_FOUND`), valida `PROPOSAL_DECIDED` (400) e
  `PROPOSAL_NOT_FOUND` (400), aplica atomicamente no `applied` e anexa a decisão em
  `coach_messages.decisions`; resposta devolve a mensagem atualizada ou a decisão persistida em
  `snake_case` (`LLD §11.14`, `§19.1`). Propostas de corrida do chat seguem com o descarte local
  sem rota nova.

### 5.4 Client HTTP e páginas

- `src/lib/api/training-volume.ts`, `weekly-reviews.ts`, `coach.ts` e `types.ts` seguem
  `LLD §17.3`.
- Dashboard (`/dashboard`) lê `getTrainingVolume()` (sem `weekStart` = semana atual) e
  `getWeeklyCheckIns()` em efeitos próprios; `saveWeeklyCheckIn` envia o check-in da semana atual.
- `/training-plan` passa a recarregar `getStrengthWorkouts()` quando uma Proposta de força é
  aplicada no Balanço; `/coach/chat` lê `decisions` e chama `decideCoachStrengthProposal` para as
  propostas de força.
- Não há página, item de sidebar, Server Action, WebSocket ou SSE novo (`LLD §17.1`, `§17.3`–`§17.6`).

---

## 6. Estados e regras

### 6.1 Estados do Check-in semanal

O check-in só tem transição real de escrita entre a semana aberta e o congelamento no fim do
domingo local; depois de congelado, segue legível no histórico e no Balanço e nunca volta a ser
editável.

```mermaid
stateDiagram-v2
  [*] --> semana_aberta: semana atual (sem registro)
  semana_aberta --> registrado: PUT /weekly-checkins/:weekStart (criar)
  registrado --> registrado: PUT (editar na semana atual)
  registrado --> congelado: now >= domingo local (weekEnd)
  semana_aberta --> congelado: now >= domingo local (sem registro)
  congelado --> [*]: histórico/Balanço (leitura)
```

Estados do **Alerta de excesso** não formam máquina persistida: a cada leitura o alerta é
`null`/inativo ou ativo com `reasons[]`; corrigir atividade/treino/check-in recalcula o resultado
(`LLD §11.14`; PRD §3 fluxo 4, §5 critério 9).

### 6.2 Regras

- **Escopo por usuário**: `training-volume`, Check-in, decisões de Proposta no chat/Balanço e
  leituras de **Balanço semanal** filtram por `userId`; mensagem, revisão ou treino de outro
  atleta não aparecem e não podem ser decididos/editados (`HLD §9`, itens 1 e 2; `LLD §11.14`).
- **Semana local**: semana seg–dom no calendário local do servidor, mesma janela de `LLD §14`;
  `weekStart` é segunda-feira normalizada (`LLD §11.9`, `§11.14`). Data fora de segunda ou inválida
  responde `INVALID_WEEK`.
- **Volume em dois eixos**: corrida = soma de distâncias das atividades `RUN_SPORTS` na janela;
  **Volume de força** = soma de `sets` de **Treinos de força** `completed` com data local na janela;
  não há conversão km ↔ **Séries** (`LLD §11.14`; PRD §6).
- **Alerta**: somente realizado concluído; planejado e treino não feito não disparam; semana futura
  nunca dispara; critérios de corrida/força com base exigem pelo menos 2 das 3 semanas completas
  anteriores com atividade/treino; no máximo um alerta por semana com todos os motivos; sem base
  não dispara; sem dados não há volume a comparar (`§2.2`, `LLD §11.14`; PRD §3 fluxos 3, 4, 10,
  §5 critérios 4–8, 10, 13, 19).
- **Check-in**: opcional, no máximo um por atleta/semana (`unique (userId, weekStart)`), criado ou
  editado só na semana atual e congelado após domingo local; existe sem **Plano vigente**;
  "Pesado"/"Muito pesado" não dispara alerta sozinho, mas é lido pelo **Coach** e pode motivar
  **Proposta**; com excesso, o alerta cita o check-in como agravante (`§2.3`, `LLD §11.14`; PRD §3
  fluxos 5 e 6, §5 critérios 11–13).
- **Balanço semanal**: `Volume planejado` continua só de corrida; **Aderência semanal** continua
  contando **Sessões** e **Treinos de força**; volume de força e corrida aparecem lado a lado;
  hash inclui Check-in e resumo das 3 semanas anteriores; `partial` atualiza quando o insumo muda;
  `final` mantém texto, propostas e decisões congelados e só recalcula números derivados (`§2.4`,
  `LLD §11.9`; PRD §3 fluxo 2, §5 critérios 2 e 3).
- **Propostas de força**: teto 5 compartilhado com corrida; alvo existente, do atleta, hoje/futuro,
  `completed = false`; só redução de Séries/repetições/Carga ou remoção de Exercício, mantendo ao
  menos um; nunca criar treino, aumentar, alterar passado/concluído, renomear ou reordenar
  (`§2.5`, `LLD §11.7`, `§11.14`; PRD §3 fluxos 7 e 8, §5 critérios 14 e 16).
- **Decisão**: chat e Balanço registram `applied`/`rejected` append-only; `applied` é atômico com
  a aplicação no servidor e revalida contra `before`; treino editado/excluído/concluído/data
  passada devolve erro em pt-BR e nada muda; `rejected` aceita motivo opcional e mantém o treino
  intacto; decisão já tomada responde `PROPOSAL_DECIDED` e chave fora da proposta original responde
  `PROPOSAL_NOT_FOUND` (`§2.5`, `LLD §11.9`, `§11.14`; PRD §3 fluxo 8, §5 critérios 17, 18 e 21).
- **Balanço parcial vs final para força**: no `partial`, propostas de força só nascem com alerta
  ativo ou Check-in "Pesado"/"Muito pesado"; no `final` não surgem propostas novas de força, mas
  as existentes seguem aplicáveis/rejeitáveis e o chat segue podendo propor (`§2.5`, `LLD §11.9`;
  PRD §3 fluxo 8, §5 critério 15).
- **Chat/contexto**: semana atual + 3 semanas completas anteriores com volume, alerta e Check-in;
  prompt com `TRAINING_VOLUME_RULES`; nunca inventar alerta/volume; sem dados, dizer que não há o
  que comparar; falha de leitura/geração mostra erro em pt-BR, permite tentar de novo e mantém
  acesso ao Plano/Treino de força/semana/Check-in (`§2.4`, `LLD §11.3`, `§11.4`, `§11.14`; PRD §3
  fluxos 1, 10 e 11, §5 critérios 1, 19, 20 e 22).
- **Não muda**: **Política de idade**, **Alerta de saúde**, **Alerta de orientação**, **Analytics
  semanal**, **Próximo treino**, **Volume planejado**, **Aderência** e conquistas continuam como
  estão e não consideram Treino de força/Check-in; não há diagnóstico nem notificação fora do
  produto (`§2.1`, `§2.4`, `HLD §6.15`, item 8; `LLD §13`, `§14`; PRD §6).

### 6.3 Invariantes do `HLD §9` tocadas

| Invariante | Como a funcionalidade a respeita |
| --- | --- |
| 1 — Escopo por usuário | Leitura semanal, Check-in, alerta, decisões e propostas filtram por `userId`; treino/mensagem/revisão de outro atleta não aparecem nem podem ser decididos/editados. |
| 2 — Sessão | Todas as rotas novas resolvem o usuário por `AuthSessionService.resolveUserId(req)`. |
| 7 — IA não aplica | O Coach só propõe; proposta de força só vira redução/remoção após validação e decisão do atleta, numa única chamada que grava `applied`/`rejected`; nada muda sem clique (`ADR-0002`). |
| 9 — Contrato de API | Rotas novas em `HLD §8` e `LLD §11.14`; banco/API em `snake_case`, client converte para `camelCase`; Balanço mantém seu formato existente. |
| 10 — IDs | `weekly_checkins` usa UUID v7 no `@BeforeInsert`. |
| 11 — Treino de força separado da Sessão | A Proposta de força só reduz/remove em treino existente de hoje/futuro não concluído, sem criar treino nem tocar em Sessão `rest`/corrida; `ADR-0007` preservado. |
| 12 — Volume cruzado e alerta derivados | Corrida (km) e força (Séries) em dois eixos; alerta recalculado na leitura, sem tabela/dispensa, sem alterar Plano/Treino/Política/Alerta de saúde; Check-in opcional, um por semana/atleta, congelado após domingo local. |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` seguem o
molde da skill `to-tasks`; esta seção registra a decomposição proposta. Tarefas numeradas na ordem
de dependência; o número não muda depois de atribuído.

| Nº | Tarefa | Resultado entregável | Depende de |
| --- | --- | --- | --- |
| `01` | [`training-volume-backend`](./tasks/01-training-volume-backend/task.md) | Módulo `training-volume`, `weekly_checkins`, três rotas autenticadas, regra determinística do Alerta de excesso, Check-in com congelamento/histórico, leitura semanal cruzada e spec único do service. | — |
| `02` | [`volume-in-weekly-review-and-coach`](./tasks/02-volume-in-weekly-review-and-coach/task.md) | Balanço semanal com `strengthVolumeSets`, Check-in e alerta na visão/contexto/hash/prompt; chat com volume/Check-in da semana atual + 3 anteriores; `TRAINING_VOLUME_RULES` nos prompts; novidade do coach inclui o bloco visível; casos nos specs puros existentes. | `01` |
| `03` | [`strength-volume-proposals-backend`](./tasks/03-strength-volume-proposals-backend/task.md) | Proposta `strength_workout_change` no parser/validação (teto 5 compartilhado), alvos `[TFn]` elegíveis, aplicação transacional em `StrengthWorkoutsService`, decisão atômica no Balanço e no chat com persistência, gating do Balanço parcial/final e casos nos specs puros. | `01`, `02` |
| `04` | [`dashboard-checkin-and-alert-ui`](./tasks/04-dashboard-checkin-and-alert-ui/task.md) | Client/tipos `training-volume`, `weekly-checkin-card` e `excess-training-alert` no Dashboard com histórico, estados de carregamento/vazio/erro/sucesso e sem bloqueio do restante da tela. | `01` |
| `05` | [`weekly-review-and-chat-strength-proposals-ui`](./tasks/05-weekly-review-and-chat-strength-proposals-ui/task.md) | Balanço com volume cruzado, Check-in, alerta e propostas de força; `proposal-card` com diff de força; chat com decisão persistida; recarga de Treinos de força ao aplicar; `npx tsc --noEmit` e roteiro manual. | `03`, `04` |

**Ondas.** 1: `01`. 2: `02`, `04`. 3: `03`. 4: `05`.

**Decisões compartilhadas.** `01` é dona do contrato de `WeeklyVolumeView`, Check-in, códigos de erro
e regra do Alerta de excesso; `02` consome `01` e define o formato do bloco no Balanço/chat, o hash
e o prompt; `03` consome `01`/`02` e é dona do contrato de `strength_workout_change`, dos alvos
`[TFn]`, da aplicação atômica e da rota de decisão do chat; `04` consome `01` e cria o client/tipos
e componentes do Dashboard; `05` consome `03`/`04` e não muda regra de backend.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmado com o usuário: um único ponto de teste novo no backend (`TrainingVolumeService`), mais
casos nos specs puros existentes; sem Postgres, Redis, OpenAI ou runner de frontend.

| Ponto | Spec | Prova |
| --- | --- | --- |
| `TrainingVolumeService` (regra, Check-in, leitura) | `src/training-volume/training-volume.service.spec.ts` (novo) | Critérios do alerta (com/sem plano, base de 3 semanas, 1 km + 15%, 120% estrito, frequência 7 dias/6 consecutivos com força, sem base/sem dados, semana futura, só concluído, todos os motivos, agravante de Check-in), recálculo após mudança de dados, Check-in upsert/validação/congelamento/histórico/escopo, leitura semanal com/sem plano, erros. |
| `weekly-review-context` | `src/weekly-reviews/weekly-review-context.spec.ts` (existente) | Contexto inclui `volumeSemanal`/Check-in/alerta da janela de 4 semanas; hash muda com Check-in e resumo das 3 semanas anteriores e se mantém sem snapshot; `strengthVolumeSets` e métricas existentes preservadas. |
| `WeeklyReviewsService` | `src/weekly-reviews/weekly-reviews.service.spec.ts` (existente) | Injeta `TrainingVolumeService`; visão devolve `metrics.strengthVolumeSets`, `checkIn` e `excessAlert`; `partial` atualiza quando hash muda; `final` não regera e não gera propostas novas de força; proposta de força no `partial` só com alerta/Check-in pesado; decisão de força aplica atomicamente, rejeita/erros não alteram; propostas de sessão continuam. |
| `CoachService` | `src/coach/coach.service.spec.ts` (existente) | Chat recebe volume/alerta/Check-in da semana atual + 3 anteriores; `[TFn]` só de treinos de hoje a +14 dias não concluídos; prompt inclui `TRAINING_VOLUME_RULES`; decisão de força do chat aplica/rejeita e grava `coach_messages.decisions`; escopo por usuário. |
| `ProposalValidationService` | `src/coach/proposal-validation.service.spec.ts` (existente) | Aceita redução/remoção válidas; rejeita aumento, exercício novo, renomear/reordenar, remover todos, sem mudança, treino passado/concluído/de outro atleta, `workout` fora do mapa e repetição; teto/limite segue o parser. |
| `StrengthWorkoutsService` | `src/strength-workouts/strength-workouts.service.spec.ts` (existente) | Aplicar ajuste revalida `before` (existência, posse, data, conclusão, igualdade), substitui exercícios/posição em transação, preserva `id`/data/nome/conclusão, não toca Atividade/Sessão/Plano, erros não gravam. |
| `AiService` | `src/ai/ai.service.spec.ts` (existente) | Prompts de chat e `weekly_review` contêm `TRAINING_VOLUME_RULES`; parser aceita `strength_workout_change` e mantém os itens de sessão/malformados/teto de 5. |
| Frontend | sem runner (`LLD §18.3`) | `npx tsc --noEmit` e roteiro manual de `§8.3`. |

Controllers ficam finos (resolvem sessão, validam DTO e delegam) sem spec próprio; a prova de HTTP
e interface fica em `npm run build`, `npx eslint <arquivos>` e no roteiro manual. Testes de
integração/e2e com Postgres e Redis não rodam no CI padrão (`LLD §18.4`).

### 8.2 Cenários de unidade obrigatórios

- Alerta de corrida com plano: dispara só quando `actual - planned >= 1 km` **e** `actual >
  planned × 1,15`; apenas um dos critérios não dispara; `rest` não entra no planejado; planejado
  sem realizado não dispara; realizado fora da janela local não entra.
- Alerta de corrida sem plano: média das 3 semanas completas anteriores dividida por 3 (semana
  zerada conta), exige ao menos 2 semanas com corrida; abaixo disso não dispara; mesma margem de
  1 km + 15%.
- Alerta de Volume de força: soma de `sets` só de treinos `completed` da janela; dispara estritamente
  acima de `média × 1,2`; exige ao menos 2 das 3 semanas anteriores com treino concluído; treino não
  concluído e treino de outro atleta não contam; sem base não dispara.
- Frequência: 7 dias com corrida ou treino concluído dispara; 6 dias consecutivos com ao menos um
  treino de força concluído na sequência dispara; 6 dias consecutivos sem treino de força não
  dispara; dia só com treino não concluído não conta; sequência fora da semana não conta.
- Um único alerta por semana com todos os motivos combinados; semana futura nunca dispara;
  corrigir dados (desmarcar/excluir treino) remove o motivo na leitura seguinte; Check-in "Muito
  pesado" sozinho não cria alerta; "Pesado"/"Muito pesado" com excesso marca agravante; sem dados
  ou sem base, `excess_alert = null`.
- Check-in: criar na semana atual com os quatro níveis e nota trimada; editar atualiza a mesma
  linha preservando `id`; nível inválido/nota acima do teto/semana inválida é recusado; semana
  passada (`now >= weekEnd`) responde `CHECKIN_FROZEN` e não altera; semana futura responde
  `CHECKIN_NOT_OPEN`; `GET` devolve atual + histórico decrescente; um atleta não vê nem altera o
  Check-in de outro; funciona sem Meta/Plano.
- Leitura semanal: `weekStart` ausente usa semana atual; `YYYY-MM-DD`/ISO de segunda normaliza para
  o mesmo formato; data inválida/não segunda → `INVALID_WEEK`; `has_plan = false` devolve
  `planned_meters = null` e usa critério histórico; `has_plan = true` usa planejado da semana;
  `strength_volume_sets` só de concluídos; semana futura com realizado 0 e sem alerta.
- Contexto do Balanço/chat: janela de semana atual/avaliada + 3 semanas anteriores, no máximo 4,
  com alerta e Check-in de cada uma; hash muda ao mudar Check-in da semana aberta ou resumo das 3
  semanas anteriores e não muda em revisão `final`; sem bloco, hash antigo preservado; contexto
  não inclui semana de outro atleta.
- Propostas de força no parser/validação: item `strength_workout_change` com `workout` numérico e
  `changes.exercises`; validade exige subsequência ordenada de `before` com nome exato e campos ≤,
  ao menos um exercício e ao menos uma redução/remoção; rejeita aumento, Exercício novo, renomear,
  reordenar, remover todos, sem mudança, treino passado/concluído/de outro atleta/fora do mapa;
  repetição do mesmo treino no mesmo pedido só aceita a primeira; teto 5 compartilhado com sessão.
- Aplicação/decisão de força: `applied` revalida existência, posse, data hoje/futura,
  `completed = false` e igualdade com `before`; aplica exercícios finais reindexados na transação e
  anexa a decisão (`weekly_reviews.decisions` ou `coach_messages.decisions`), sem tocar Atividade,
  Sessão, Plano ou Strava; treino editado/excluído/concluído/passado devolve erro pt-BR
  (`STRENGTH_WORKOUT_CHANGED`/`NOT_FOUND`/`COMPLETED`/`PAST`) e não grava decisão nem muda treino;
  `rejected` só anexa decisão e preserva motivo opcional; `PROPOSAL_DECIDED` e `PROPOSAL_NOT_FOUND`
  nos casos de chave já decidida/fora da proposta; regenerar propostas não apaga decisões.
- Balanço parcial/final: `partial` com alerta ativo ou Check-in "Pesado"/"Muito pesado" oferece
  alvos de força e persiste proposta validada; `partial` sem esses gatilhos não persiste proposta de
  força; `final` não persiste proposta nova de força mesmo que o modelo devolva uma, mantém as
  existentes e aceita decisão; propostas de sessão continuam como na F05; métricas `plannedKm`/
  `actualKm` e `plannedSessions`/`completedSessions` (Aderência) não mudam de regra.

### 8.3 Roteiro manual (frontend e integração)

1. Sem **Meta** ou **Plano vigente**, abrir `/dashboard`: o cartão do **Check-in semanal** aparece
   com carregamento e estado vazio em pt-BR; registrar "Adequado" com nota curta, recarregar e ver o
   valor salvo; editar nível/nota na mesma semana e ver o mesmo registro atualizado; em seguida
   avance o relógio local para depois de domingo ou use uma semana passada: a edição some e o
   registro aparece no histórico compacto e no **Balanço semanal** daquela semana (quando houver
   plano). Com duas contas, o check-in de uma não aparece na outra.
2. Com **Plano vigente**, abrir o **Balanço semanal** de uma semana: volume de corrida planejado e
   realizado e **Volume de força** (total de **Séries** concluídas) aparecem lado a lado; o
   **Check-in semanal** aparece quando existe; `Volume planejado` continua só de corrida e
   `Aderência` continua contando Sessões e Treinos de força; nenhuma métrica antiga muda.
3. Criar corridas/treinos concluídos de forma a disparar cada critério individualmente (corrida
   acima do planejado em 1 km + 15%; corrida sem plano acima da média das 3 semanas; força acima de
   120% da média com 2 semanas de base; 7 dias treinados; 6 dias consecutivos com treino de força):
   o mesmo alerta aparece com todos os motivos aplicáveis; testar exatamente no limite (1 km/15% ou
   120%) e ver que não dispara; semana futura e treino não concluído não disparam; corrigir os
   dados faz o alerta sumir no Dashboard e aparecer/desaparecer no Balanço da semana.
4. Com Check-in "Muito pesado" e volumes dentro do limite, confirmar que não há alerta; com excesso
   e Check-in "Pesado"/"Muito pesado", o alerta cita o check-in como agravante; no chat, o Coach
   cita volume, alerta e check-in e pode propor redução mesmo sem excesso.
5. No chat, pedir leitura do volume da semana atual e das 3 anteriores: o Coach responde em pt-BR
   com corrida e força em eixos separados, sem converter km em Séries; com período sem dados,
   responde que não há volume a comparar e não inventa alerta/excesso.
6. No chat, receber uma Proposta de redução (Séries/repetições/Carga) ou remoção de Exercício em
   treino de hoje/futuro não concluído: o card mostra "O Coach propôs um ajuste no seu treino de
   força.", data/nome e diff; aplicar pelo card e conferir no treino que só os exercícios/valores
   reduzidos/removidos mudaram, com posições reindexadas e `completed` preservado; rejeitar com
   motivo opcional e ver a decisão registrada com o treino intacto; tentar aplicar uma proposta
   cujo treino foi editado, excluído, concluído ou com data passada e ver "Esta proposta não pode
   mais ser aplicada porque o treino mudou. Nada foi alterado." (ou motivo equivalente do servidor)
   sem alteração.
7. No **Balanço semanal parcial** com alerta ativo ou Check-in "Pesado"/"Muito pesado", confirmar
   que surgem propostas de força e de corrida dentro do teto de 5; sem alerta e sem check-in
   pesado, não surgem propostas de força; no Balanço `final`, não surgem propostas novas de força,
   mas as existentes continuam aplicáveis/rejeitáveis; o chat continua podendo propor.
8. Simular falha de leitura/gravação do Check-in, do alerta, do Balanço e de geração de propostas:
   erro em pt-BR, "Tentar novamente" repete a ação e o restante da tela (Plano, Treino de força,
   Check-in, semana) continua utilizável; falha ao aplicar proposta mostra o erro no card e nada
   muda.
9. Com duas contas, confirmar que volume, alerta, check-in, propostas e decisões de uma não
   aparecem nem podem ser acessados pela outra; conferir que **Dashboard** (fora os novos cartões),
   **Analytics semanal**, **Próximo treino**, **Volume planejado**, **Alerta de saúde**, **Alerta de
   orientação**, **Política de idade**, **Aderência** e **Perfil** não mudaram de regra.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
| --- | --- |
| 1 | `CoachService`/`AiService` (contexto/prompt) + roteiro 5 |
| 2 | `weekly-review-context`/`WeeklyReviewsService` + roteiro 2 |
| 3 | `WeeklyReviewsService` (Aderência e volume de corrida preservados) + roteiro 2 e 9 |
| 4, 5, 6, 7, 8 | `TrainingVolumeService` (critérios, base, janela, só concluído) + roteiro 3 |
| 9, 10 | `TrainingVolumeService`/`WeeklyReviewsService` (recalculo, futuro, sem plano) + roteiros 3 e 9 |
| 11, 12 | `TrainingVolumeService` (Check-in, congelamento, histórico) + roteiro 1 |
| 13 | `TrainingVolumeService` (agravante, não dispara sozinho) + roteiros 3 e 4 |
| 14, 15 | `ProposalValidationService`/`WeeklyReviewsService`/`AiService` + roteiros 6 e 7 |
| 16, 17, 18 | `StrengthWorkoutsService`/`ProposalValidationService`/`CoachService`/`WeeklyReviewsService` + roteiro 6 |
| 19 | `TrainingVolumeService` (sem dados/base) + roteiro 5 |
| 20 | Roteiro 8 + roteiro 5 (falha de IA) |
| 21 | Specs de escopo por `userId` + roteiro 9 |
| 22 | Roteiro 1, 2, 6 e 8 + `npx tsc --noEmit` |

---

## 9. Riscos e questões em aberto

### Riscos

- **Regra sensível a margem de base e arredondamento.** Critérios usam estritamente `>= 1 km` e
  `> 15%`/`> 120%`; qualquer mudança de margem é produto. A média das 3 semanas divide por 3 mesmo
  quando uma semana é zero, e exige ao menos 2 semanas com corrida/treino concluído; sem base, não
  dispara. Os limites e a semântica de "semana com corrida/treino" estão fixados em `LLD §11.14`.
- **Fuso do atleta.** Dia treinado, janela da semana, virada de domingo e congelamento do Check-in
  usam o calendário local do servidor, como o restante do produto (`LLD §20`, `§14`). Um atleta em
  fuso diferente pode ver o congelamento ou o dia do treino deslocado; resolver o fuso do atleta é
  funcionalidade própria, como já registrado no LLD.
- **Alerta sem cron e sem persistência.** Cada leitura (Dashboard, Balanço, chat, novidade)
  recalcula até 6 semanas de atividades/treinos; o custo é proporcional à janela limitada e sem
  chamada de IA no Dashboard. O alerta não aparece como notificação fora do produto; quando o
  atleta fecha o app, nada é enviado (`LLD §20`).
- **Balanço `final` e propostas de força.** A interpretação adotada é que a restrição de não
  surgirem propostas novas de força vale para o `final`; as propostas de corrida seguem a F05 e o
  texto final continua congelado. Propostas de força existentes no `partial` podem envelhecer até
  o clique e são recusadas com erro em pt-BR sem alterar nada (mesma família de "proposta que
  envelhece", LLD §20).
- **Contexto e custo de IA.** O chat ganha 4 semanas de volume/Check-in e até 15 alvos de força
  (`[TFn]`), e o Balanço até 21 alvos no parcial; sem nova tarefa, tier, timeout, teto de tokens ou
  orçamento por atleta (`HLD §10`, `LLD §12.2`, `§20`). A janela é limitada, mas o contexto cresce
  com exercícios dentro dos treinos.
- **Sem migration.** `weekly_checkins` e `coach_messages.decisions` dependem de `synchronize` em
  desenvolvimento; produção continua bloqueada pela lacuna de migrations (`LLD §20`).
- **Sem runner de frontend.** Cartões, histórico, diff de proposta e estados de erro são provados
  por `npx tsc --noEmit` e roteiro manual; nenhum teste automatizado de UI é introduzido
  (`LLD §18.3`).
- **Check-in como percepção, não diagnóstico.** "Muito pesado" influencia leitura e Proposta, mas
  não dispara alerta de excesso, não altera Política de idade/Alerta de saúde e não substitui o
  Relato de desconforto (`F06`); se o produto quiser valor clínico, será outra funcionalidade.
- **Histórico de Check-ins sem paginação.** `GET /weekly-checkins` devolve todas as semanas
  congeladas do atleta (uma linha por semana), sem `page`/`limit`, consistente com o histórico de
  Medidas corporais; o volume cresce com o tempo, mas o contexto do Coach já usa só 4 semanas.
  Decisão consciente desta entrega; se o histórico justificar paginação, vira tarefa própria.

### Questões em aberto

Nenhuma decisão de implementação em aberto nesta funcionalidade. As três pendências levantadas na
revisão foram fechadas:

- [x] **Teto da nota do Check-in**: fixado em **500 caracteres** no DTO/serviço (trim; vazio vira
      `null`), mesmo padrão do motivo de decisão de proposta (`LLD §11.1`/`§11.9`); o
      `GLOSSARY.md` não recebe número, por ser detalhe de implementação.
- [x] **Metas numéricas do product brief**: permanecem em aberto somente no
      [product brief](../../product-brief.md) e fora do escopo da F12; não bloqueiam esta entrega.
- [x] **Métrica `Segurança` do product brief**: continua medindo somente semanas acima da
      **Política de idade**; semanas com **Alerta de excesso de treino** não entram nela (medida
      separada, se o produto quiser, será definida depois).
- [x] **Histórico de Check-ins**: devolve todo o histórico congelado sem paginação nesta entrega,
      registrado como trade-off consciente acima.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: `weekly_checkins` e `coach_messages.decisions` sem migration
  versionada.
- **Fuso do atleta** — convive: semana, dia treinado e congelamento no calendário local do servidor.
- **Balanço sem cron** — convive: o Balanço continua nascendo/atualizando/finalizando na leitura;
  o alerta e o Check-in apenas entram no hash/visão; a revisão `final` não regera texto.
- **Proposta que envelhece / aplicação não atômica** — a nova Proposta de força resolve a
  aplicação atômica no servidor (revalidação + aplicação + decisão) e devolve erro em pt-BR; as
  propostas de corrida do Balanço/chat continuam com o mecanismo anterior, sem mudança nesta
  funcionalidade.
- **Sem índice único de dia (sessões)** — não muda; o Check-in usa único `(userId, weekStart)`.
- **Custo de IA / observabilidade / orçamento** — convive: sem tarefa/tier/teto/timeout novo e sem
  orçamento por atleta; o contexto ganha a janela limitada de volume/Check-in e alvos de força.
- **Testes e lint** — convive: um spec novo no `TrainingVolumeService`, casos nos specs puros
  existentes, baseline de 3 suítes de DI conhecidas inalterado e frontend por `tsc` + roteiro
  manual.

### Documentos a atualizar na implementação

O HLD, o LLD e o design system já receberam o delta desta spec marcado `(F12, planejado)`; na
implementação, trocar os marcadores por `(F12, entregue)` e completar o as-built. As seções são:

- `HLD §1`, `§2`, `§3`, `§5.1`, `§5.2`, `§6.5`, `§6.9`, `§6.12`, `§6.14`, `§6.15`, `§7`, `§8`,
  `§9` (itens 7, 11 e 12), `§10` e `§11`.
- `LLD §3.2`, `§4.1`, `§4.2`, `§8.18`, `§11.1`, `§11.2`, `§11.3`, `§11.4`, `§11.5`, `§11.7`,
  `§11.9`, `§11.13`, `§11.14`, `§12`, `§13`, `§14`, `§17.1`, `§17.3`, `§17.5`, `§17.6`, `§18.3`,
  `§19.1`, `§19.2`, `§19.4` e `§20`.
- `docs/design-system.md` (`weekly-review-card`, `proposal-card`, `weekly-checkin-card` e
  `excess-training-alert`).
- `docs/roadmap.md`: status da `F12` para `spec pronta` após a aprovação; `em andamento` no
  primeiro plano de tarefa.
