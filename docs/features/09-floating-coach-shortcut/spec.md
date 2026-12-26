# Spec — Floating coach shortcut

> **Status:** pronto
> **Funcionalidade:** `F09`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir o atalho flutuante para o chat do coach em todas as páginas autenticadas — exceto a
própria tela do chat — e o indicador único de novidade quando o coach tem um **Balanço semanal**
novo ou atualizado ou um **Insight** por corrida concluído com conteúdo ainda não visto. O
comportamento de produto está no [PRD](./prd.md) §3 e §5; este documento decide onde o estado de
visto vive, como uma “mudança real” é reconhecida, o contrato das rotas novas e como o frontend
marca o conteúdo como visto sem alterar Balanço, Insight, Plano, Propostas ou chat.

O que já existe continua sendo o dono do seu comportamento: o Balanço semanal segue `LLD §11.9 —
Balanço semanal`, o Insight por corrida segue `LLD §10 — Insights e aderência`, o chat segue
`LLD §11.2 — Endpoints` a `§11.8 — Streaming`, a autenticação segue `LLD §5 — Auth, sessão e
usuários`, o client segue `LLD §17.3 — Client HTTP` e as telas seguem `LLD §17.4 — Chat do coach` e
`§17.6 — Páginas e dados`. Não há regra de IA nova, página nova, item de sidebar, Server Action,
WebSocket, SSE novo nem notificação fora das páginas do produto.

---

## 2. Decisões de implementação

### 2.1 O estado de novidade é persistido no backend por conteúdo e versão

Cada atleta tem um corte de primeiro acesso em `users.coachShortcutStartedAt` (nulo até o primeiro
acesso bem-sucedido ao atalho) e uma linha em `coach_update_marks` por conteúdo já visto ou
capturado no baseline: `kind` (`weekly_review` ou `insight`), `contentId` e `version`, com único
`(userId, kind, contentId)`. O estado é do atleta, não do navegador: funciona entre dispositivos,
mantém o escopo por usuário no servidor e pode ser provado no Jest sem runner de frontend.

O primeiro `GET /coach/updates` ou `POST /coach/updates/seen` bem-sucedido de um atleta com
`coachShortcutStartedAt` nulo grava o instante atual e cria um mark baseline com a versão corrente
de cada conteúdo elegível existente naquele momento. Por isso um Balanço antigo ou um Insight já
concluído não acende o indicador no primeiro acesso; um Balanço antigo que mude depois e um conteúdo
gerado depois do corte não têm mark correspondente (ou têm versão diferente) e acendem. O corte é
por atleta e vale para todos os dispositivos.

A novidade é derivada: `hasUnread` é verdadeiro se existir pelo menos um conteúdo elegível do
atleta sem mark ou com `version` diferente da versão atual. Não há campo “lido” no Balanço, no
Insight nem na conversa, e nenhuma linha de conteúdo é alterada para marcar visto.

Origem: PRD §3 fluxos 7, 10 e 11, §5 critérios 12, 13 e 16; `LLD §4.1 — Entidades e colunas`,
`§4.2 — Observações de modelagem`, `§11.13 — Novidade do coach e atalho flutuante`,
`§19.2 — Nova entidade`; HLD §9, itens 1, 2 e 10.

### 2.2 A versão do conteúdo é a impressão digital do que o atleta vê

A versão é um hash SHA-256 determinístico, calculado na leitura, para que a mesma tela produza o
mesmo hash e uma mudança sem efeito visível não reacenda o indicador:

- **Balanço semanal**: elegível quando a revisão pertence ao atleta, tem `content` não nulo e está
  ligada a um plano do **plano vigente** (meta `active` mais recente do usuário, pelo `goalId` do
  plano). Revisões de plano órfão, de meta antiga/inativa ou de outro atleta não entram. O hash é o
  de `{ final, content, metrics, proposals, lateActivities }`, onde `final = status === "final"` e
  `metrics` e `lateActivities` são recalculados agora pelos construtores puros de
  `weekly-review-context` (`LLD §11.9`), com o relógio do servidor, exatamente como o cartão da
  semana expandida os exibe. Decisões do atleta, `generatedAt`, `finalizedAt`, `id` e a diferença
  entre `pending`, `partial` e `failed` quando há conteúdo anterior não entram na versão;
  `pending`/`failed` sem `content` não são elegíveis. Assim, regenerar com o mesmo texto não
  reacende, mas mudar leitura, métricas, propostas, nota de atividade atrasada ou finalizar
  (`partial` → `final`) reacende.
- **Insight**: elegível só com `status = "completed"`, conteúdo parseado não nulo e atividade do
  próprio atleta. O hash é o do conteúdo parseado em forma canônica; `pending`, `failed`, conteúdo
  inválido e insight de outro atleta não entram. Regerar o mesmo conteúdo mantém a versão; conteúdo
  diferente cria versão nova.

A canonicalização é a mesma usada pelo hash do Balanço (`weekly-review-context`), extraída para
consumo comum sem mudar o hash de insumo existente.

Origem: PRD §3 fluxos 3–5 e 10, §5 critérios 4–6, 10 e 12; `LLD §10 — Insights e aderência`,
`§11.9 — Balanço semanal`; ADR-0002.

### 2.3 As rotas de novidade são dedicadas e a marcação de visto é explícita

Rotas novas, autenticadas por `AuthSessionService.resolveUserId(req)` e escopadas por usuário:

- `GET /coach/updates` devolve `{ hasUnread: boolean }` e inicializa o corte do primeiro acesso
  quando necessário.
- `POST /coach/updates/seen` recebe `{ items: [{ kind, contentId }] }` (um ou mais itens; o feed
  manda os insights exibidos em uma chamada) e devolve `{ hasUnread: boolean }` com a novidade
  restante depois de gravar o mark da versão atual de cada item elegível do próprio atleta. Item de
  outro atleta, inexistente, oculto ou não elegível é ignorado; a operação é idempotente.

As rotas atuais de `weekly-reviews` e `insights` não mudam: ficam sem efeito colateral de escrita e
o Dashboard, que consulta `GET /weekly-reviews/latest`, não apaga o indicador do Balanço por exibir
o cartão-resumo. As rotas novas não chamam IA, não disparam geração e não alteram plano, Balanço,
Insight, propostas ou decisões; falha de banco propaga e o frontend trata como indisponibilidade.

Origem: PRD §3 fluxos 2, 5, 9 e 11, §5 critérios 7–10, 14 e 16; `LLD §11.13`; `LLD §19.1 — Novo
endpoint autenticado`; HLD §8 — Superfície da API; HLD §9, itens 1, 2, 7, 9 e 10.

### 2.4 O atalho fica no layout autenticado e some só na tela do chat

O componente `coach-shortcut` (em `src/components/ui`) é montado pelo `(authenticated)/layout.tsx`,
então já não existe na tela de login. Fica fixo no canto inferior direito, usa o avatar do coach
(`/images/avatar-coach.svg`), os tokens do design system e o rótulo acessível "Falar com o coach";
ao clicar navega para `/coach/chat` sem marcar nada como visto. O `<main>` ganha folga inferior para
que o conteúdo possa rolar acima do avatar sem ficar coberto.

Em `/coach/chat` o componente não é renderizado. Com `hasUnread` verdadeiro, mostra um único ponto
`primary` sobre o avatar, sem contagem e sem distinguir o tipo, com o texto acessível "O coach tem
uma novidade para você." (`title`/rótulo em pt-BR). Sem novidade ou com a verificação indisponível,
o avatar continua visível e navegável, sem indicador e sem bloquear a página.

Origem: PRD §3 fluxos 1, 2 e 8, §5 critérios 1–3, 6, 15 e 17; `LLD §17.1 — App Router`,
`§17.5 — Design system`; `docs/design-system.md`; HLD §5.1.

### 2.5 O frontend atualiza por eventos e marca visto onde o texto aparece

`CoachUpdatesProvider` (`src/hooks/use-coach-updates.tsx`) expõe `hasUnread`, `markSeen` e a
atualização do estado. Ele consulta `GET /coach/updates` ao montar o layout autenticado, ao trocar
de rota, ao recuperar foco/visibilidade da janela e depois de uma marcação; não há polling nem
temporizador global. Em erro na consulta, mantém `hasUnread` falso (indicador não aparece de forma
incorreta) sem impedir a navegação do avatar; erro ao marcar visto não bloqueia a tela nem o chat.

Quem marca visto é o componente que realmente exibe o texto:

- o `weekly-review-card` marca `kind: "weekly_review"` quando o conteúdo do Balanço é renderizado
  na semana expandida (inclusive quando o cartão atualiza ou gera um novo conteúdo enquanto está
  aberto); o cartão-resumo do Dashboard e `GET /weekly-reviews/latest` não marcam;
- o detalhe da atividade marca `kind: "insight"` quando o conteúdo do Insight é renderizado
  (existente ou recém-gerado); Insight pendente ou com falha sem texto não marca;
- o feed de insights marca em uma chamada os itens retornados com conteúdo exibido.

Abrir o chat pelo avatar, mesmo com o indicador aceso, não chama a marcação. A resposta de
`markCoachUpdatesSeen` atualiza o indicador sem uma segunda consulta; se o marcador falhar, o
próximo evento de atualização reconsulta.

Origem: PRD §3 fluxos 2, 6, 9 e 11, §5 critérios 3, 7–10 e 16; `LLD §11.13`, `§17.3 — Client HTTP`,
`§17.4 — Chat do coach`, `§17.6 — Páginas e dados`; HLD §5.1.

### 2.6 O ponto de teste é único no service do backend

Confirmado com o usuário: a regra de novidade, o corte do primeiro acesso, a comparação de versões
e a marcação de visto ficam em `CoachUpdatesService`, coberto por um único spec unitário novo
(`coach-updates.service.spec.ts`) com repositórios e relógio dublados. O controller fica fino (só
resolve a sessão, valida DTO e delega), sem spec próprio; o frontend não tem runner e a prova de
interface é roteiro manual (`LLD §18.3 — Testes existentes`).

Origem: `.opencode/rules/tests.md`; `LLD §18 — Verificação, scripts e testes`; PRD §5.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `users/entities/user.entity.ts` | existe | Nova coluna `coachShortcutStartedAt` (timestamptz nullable); nenhum serviço de usuário altera o contrato de perfil | `§4.1`, `§4.2` |
| `coach-updates/entities/coach-update-mark.entity.ts` | planejada | Nova entidade `coach_update_marks`, UUID v7 em `@BeforeInsert`, único `(userId, kind, contentId)` | `§4.1`, `§4.2`, `§19.2` |
| `coach-updates/coach-update-version.ts` (helper puro) | planejada | Hash canônico da versão do Balanço (com `metrics`/`lateActivities` recalculados) e do conteúdo do Insight; reutiliza canonicalização do `weekly-review-context` | `§11.13`, `§11.9`, `§10` |
| `weekly-reviews/weekly-review-context.ts` | existe | Exporta a canonicalização para reuso; nenhum cálculo de hash, métrica ou prompt muda | `§11.9` |
| `coach-updates/coach-updates.service.ts` | planejada | Inicialização do corte, baseline, coleta dos conteúdos elegíveis do ativo/plano vigente, comparação de versões e upsert dos marks | `§11.13` |
| `coach-updates/coach-updates.controller.ts` e DTOs | planejada | `GET /coach/updates`, `POST /coach/updates/seen`, DTO `MarkCoachUpdatesSeenDto` com itens `kind`/`contentId` | `§11.13`, `§19.1` |
| `coach-updates/coach-updates.module.ts` | planejada | Registra entidade, controller e service; importa `SessionModule` | `§3.2`, `§19.1` |
| `coach-updates/coach-updates.service.spec.ts` | planejada | Único ponto de teste novo (service com dublês de repositórios e relógio) | `§18` |
| `app.module.ts` | existe | Importa `CoachUpdatesModule` | `§3.2` |
| `insights/insights.controller.ts`, `insights/insights.service.ts` | existe | Sem mudança de contrato; o módulo de novidade lê os insights concluídos do usuário com o conteúdo parseado existente | `§10` |
| `weekly-reviews/weekly-reviews.service.ts` | existe | Sem mudança de contrato ou de ciclo; a versão reproduz a visão já calculada pelas funções puras do contexto | `§11.9` |

Os módulos `coach`, `weekly-reviews`, `insights`, `ai` e `strava-webhook` não passam a chamar o
módulo de novidade; o fluxo é só de leitura de conteúdo já existente.

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/lib/api/coach-updates.ts` | planejada | `getCoachUpdates()` e `markCoachUpdatesSeen(items)` via client existente; devolvem `{ hasUnread }` | `§17.3` |
| `src/lib/api/types.ts` | existe | Tipos `CoachUpdateKind`, `CoachUpdateItem`, `CoachUpdatesStatus` | `§17.3` |
| `src/hooks/use-coach-updates.tsx` | planejada | `CoachUpdatesProvider` + `useCoachUpdates()`: consulta em montagem/rota/foco/visibilidade, marcação em lote, erro oculta indicador | `§11.13`, `§17.3`, `§17.6` |
| `src/components/ui/coach-shortcut.tsx` | planejada | Avatar flutuante, link para `/coach/chat`, indicador único e rótulos em pt-BR; oculto na tela do chat | `§17.5`, `design-system` |
| `src/app/(authenticated)/layout.tsx` | existe | Monta `CoachUpdatesProvider` e `coach-shortcut` dentro do `AuthGuard`; folga inferior no `<main>` | `§17.1` |
| `src/components/ui/weekly-review-card.tsx` | existe | Marca o Balanço como visto quando `review.content` é renderizado no cartão da semana expandida | `§17.6` |
| `src/app/(authenticated)/activities/[id]/page.tsx` | existe | Marca o Insight como visto quando `insight.content` é renderizado | `§17.6` |
| `src/app/(authenticated)/coach/insights/page.tsx` | existe | Marca em uma chamada os itens retornados com conteúdo | `§17.6` |
| `src/app/(authenticated)/dashboard/page.tsx` | existe | Sem mudança: o cartão-resumo continua sem marcar o Balanço como visto | `§17.6` |
| `src/app/(authenticated)/coach/chat/page.tsx` | existe | Sem mudança de comportamento; o atalho não é renderizado pelo layout nessa rota | `§17.4`, `§17.1` |

Nenhuma página nova, item de sidebar, Server Action, WebSocket ou SSE novo. O frontend continua sem
runner de testes (`LLD §18.3`).

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`; a entidade
nova segue `LLD §19.2 — Nova entidade` (UUID v7 em `@BeforeInsert`, escopo por usuário).

### 4.1 `users`

| Coluna | Tipo | Observação |
|---|---|---|
| `coachShortcutStartedAt` | timestamptz nullable | Instante do primeiro acesso bem-sucedido ao atalho; nulo antes de inicializar o baseline da F09 |

### 4.2 `coach_update_marks` (nova)

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `weekly_reviews.userId`). |
| `kind` | varchar | `weekly_review` ou `insight`, validado no serviço/DTO. |
| `contentId` | uuid | ID do Balanço (`weekly_reviews.id`) ou do Insight (`insights.id`). |
| `version` | varchar | SHA-256 canônico da versão vista (ou do baseline do primeiro acesso). |
| `createdAt`, `updatedAt` | timestamptz | Auditoria; `updatedAt` registra a última vez que a versão foi vista. |

Índices: único em `(userId, kind, contentId)` e índice em `userId`. A linha existe para conteúdo já
visto ou capturado no baseline; conteúdo ainda não visto não tem linha. Marks de conteúdo que deixou
de ser visível (plano fora do plano vigente, meta excluída, insight removido) são ignorados e não
contam como novidade; não há apagamento obrigatório nesta entrega.

### 4.3 Sem migration

Nenhuma mudança tem migration versionada nesta entrega; desenvolvimento continua dependendo de
`synchronize` e produção da feature de migrations (`HLD §10`, `LLD §20`). Esta funcionalidade não
resolve a lacuna.

---

## 5. Interfaces

Todas as rotas são autenticadas, resolvem o usuário por `AuthSessionService.resolveUserId(req)` e
escopam por usuário; entram no `HLD §8 — Superfície da API` e seguem `LLD §19.1 — Novo endpoint
autenticado`. Não há evento WebSocket, SSE, Server Action ou rota de conteúdo alterada.

### 5.1 Coach updates

| Rota | Corpo/query | Resposta | Regras |
|---|---|---|---|
| `GET /coach/updates` | — | `{ hasUnread: boolean }` | Inicializa o corte do primeiro acesso quando `coachShortcutStartedAt` é nulo, criando marks baseline de todos os conteúdos elegíveis atuais e respondendo `hasUnread: false`. Depois compara as versões atuais elegíveis com os marks do atleta. |
| `POST /coach/updates/seen` | `{ items: [{ kind: "weekly_review" \| "insight", contentId: uuid }] }` | `{ hasUnread: boolean }` | DTO com `@ArrayMinSize(1)` e itens validados (`kind` no enum, `contentId` UUID); inicializa o corte se necessário; faz upsert do mark da versão atual dos itens elegíveis do próprio usuário e ignora os demais; devolve a novidade restante. |

`POST /coach/updates/seen` é idempotente: repetir os mesmos itens mantém os marks e o resultado.
Item inválido no corpo é rejeitado pelo DTO (`400`); item válido de outro atleta, oculto, inexistente
ou não elegível é ignorado sem revelar existência. `GET` não tem entrada além da sessão. Ambos nunca
modificam `weekly_reviews`, `insights`, planos, propostas, decisões ou conversas, e não chamam IA.

### 5.2 Forma lógica das versões

As versões não são devolvidas pela API; servem só à comparação interna:

```
versão do Balanço = SHA-256(canonical({
  final: status === "final",
  content,
  metrics,        // recalculadas com o relógio atual, como no cartão
  proposals,
  lateActivities
}))

versão do Insight = SHA-256(canonical(conteúdo parseado do insight))
```

Ficam fora das versões: decisões do atleta, `generatedAt`, `finalizedAt`, `id` e o rótulo
`pending`/`partial`/`failed` quando há `content` anterior. Conteúdo sem `content` (ou Insight não
`completed`/sem conteúdo parseado) não é elegível.

### 5.3 Client HTTP

`src/lib/api/coach-updates.ts` usa `api.get`/`api.post` do client existente (`LLD §17.3`):
`getCoachUpdates()` chama `GET /coach/updates` e `markCoachUpdatesSeen(items)` chama
`POST /coach/updates/seen` com `{ items }`. Os dois devolvem `CoachUpdatesStatus` (`{ hasUnread:
boolean }`) e propagam erro do client; o provider trata o erro sem exibir mensagem na tela.

---

## 6. Estados e regras

### 6.1 Elegibilidade, baseline e transição do indicador

- **Escopo**: tudo filtra pelo usuário resolvido na sessão; Balanço só de plano do plano vigente do
  usuário e Insight só de atividade do usuário.
- **Balanço elegível**: `content` não nulo, plano com `goalId` da meta `active` mais recente do
  usuário (o mesmo critério de `LLD §11.9`), incluindo semanas passadas do plano vigente. Revisão
  oculta (meta antiga/inativa, plano órfão, plano de outro atleta) não conta nem acende.
- **Insight elegível**: `status = "completed"` com conteúdo parseado não nulo e atividade do
  usuário; `pending`, `failed` e conteúdo vazio/inválido não contam.
- **Primeiro acesso**: sem `coachShortcutStartedAt`, o primeiro `GET` ou `POST` bem-sucedido grava
  `now` e cria um mark baseline para cada conteúdo elegível atual. Não há indicador por conteúdo
  anterior; mudança posterior de versão ou criação de conteúdo depois do corte acende.
- **Indicador**: `hasUnread = true` se e somente se existe conteúdo elegível sem mark ou com versão
  diferente do mark; é um único booleano, sem contagem e sem tipo. Ao ver o último conteúdo pendente,
  `hasUnread` vira falso; ao surgir outro conteúdo novo/alterado, volta a verdadeiro.
- **Marcar visto**: o `POST` grava a versão atual de cada item elegível (upsert por
  `(userId, kind, contentId)`); não mexe em conteúdo nem em decisões. Marcar o Balanço não marca
  Insight e vice-versa; marcar um conteúdo não marca outro do mesmo tipo.
- **Leitura sem geração**: consultar/marcar novidade nunca chama IA, nunca cria/regera Balanço ou
  Insight e nunca depende de Redis; o cálculo usa os construtores puros e os dados atuais.

### 6.2 Interface e pontos de marcação

- **Atalho**: visível nas páginas autenticadas; ausente na tela de login (fora do layout autenticado)
  e em `/coach/chat`; posição fixa no canto inferior direito, sem cobrir o conteúdo (folga inferior
  no `<main>`), usando tokens `surface*`, `on-surface*` e `primary*`, com rótulo "Falar com o coach"
  e indicador único com o texto acessível "O coach tem uma novidade para você.".
- **Clique**: navega para `/coach/chat` com ou sem indicador, mantendo conversa, histórico e
  propostas como hoje; não marca conteúdo como visto.
- **Consulta**: ao montar o layout, trocar de rota, voltar foco/visibilidade da janela e depois de
  marcar visto; sem polling. Falha na consulta mantém o indicador oculto e o avatar navegável; a
  mensagem de erro fica só do próprio chat/rotas existentes.
- **Marcação**: `weekly-review-card` quando `review.content` é exibido na semana expandida (sem
  marcar pelo Dashboard/`latest`); detalhe da corrida quando `insight.content` é exibido; feed de
  insights marca em lote os itens retornados com conteúdo. Falha na marcação não bloqueia a tela nem
  altera plano/propostas.

### 6.3 Invariantes do HLD §9 tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | `GET`/`POST` filtram por `userId`; conteúdo e mark de outro atleta não aparecem, não acendem nem são marcados |
| 2 — Sessão | As duas rotas novas usam `AuthSessionService.resolveUserId(req)` |
| 7 — IA não aplica | A funcionalidade não chama IA e não altera Plano, Propostas, Balanço, Insight ou decisões |
| 9 — Contrato de API | Rotas novas entram no HLD §8 e no LLD §11.13; respostas seguem o padrão do client existente |
| 10 — IDs | `coach_update_marks` usa UUID v7 em `@BeforeInsert` |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` seguem o
molde da skill `to-tasks`; esta seção registra a decomposição aprovada.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`coach-updates-backend`](./tasks/01-coach-updates-backend/task.md) | Entidade/coluna, módulo `coach-updates`, versões canônicas do Balanço/Insight, corte do primeiro acesso, rotas `GET /coach/updates` e `POST /coach/updates/seen`, escopo por usuário e spec único do service | — |
| `02` | [`floating-coach-shortcut`](./tasks/02-floating-coach-shortcut/task.md) | Provider/hook, client e tipos, componente `coach-shortcut` no layout autenticado (exceto chat), indicador único, atualização por eventos e marcação de visto no balanço/insight/feed | `01` |

**Ondas.** 1: `01`. 2: `02`.

**Decisões compartilhadas.** O contrato das duas rotas, o formato de `items`/`{ hasUnread }` e a
semântica de baseline/versão nascem em `01` e são consumidos por `02`. Nenhuma tarefa altera o
comportamento do Balanço, do Insight, do Plano ou do chat além de acionar a marcação de visto nos
pontos descritos na spec.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmados com o usuário: um único ponto de teste novo no backend, sem banco, Redis, OpenAI ou
runner de frontend.

| Ponto | Spec | Prova |
|---|---|---|
| `CoachUpdatesService` | `src/coach-updates/coach-updates.service.spec.ts` (novo) | Corte do primeiro acesso e baseline, elegibilidade do Balanço/Insight, cálculo de versão com métricas/nota e exclusão de decisões/timestamps, estados pendente/falho, escopo por usuário/plano vigente, upsert de marcar visto, novidade restante e resposta `hasUnread` |

Controller novo: sem spec próprio (fino, apenas resolve sessão, valida DTO e delega); verificado por
`npx tsc --noEmit`/`npm run build` e pelo roteiro manual. Frontend: `npx tsc --noEmit` e roteiro
manual; nenhum runner novo (`LLD §18.3`).

### 8.2 Cenários de unidade obrigatórios

- Primeiro `GET` de atleta sem `coachShortcutStartedAt`: grava o instante, cria baseline de todos os
  Balanços do plano vigente com conteúdo e Insights concluídos com conteúdo, e devolve
  `hasUnread: false`; conteúdo antigo não acende.
- Conteúdo antigo que muda depois do baseline (leitura, métricas, propostas, `partial` → `final` ou
  nota de atividade atrasada) fica com versão diferente e acende; regenerar com o mesmo texto e só
  mudar `decisions`/`generatedAt`/`updatedAt` mantém a versão e não acende.
- Balanço `pending`/`failed` sem conteúdo não é elegível; com conteúdo anterior mantém a versão
  efetiva (parcial/final) e não gera novidade falsa; `final` muda a versão em relação a `partial`.
- Insight `pending`, `failed`, com conteúdo inválido ou de outro atleta não é elegível; Insight
  `completed` com conteúdo novo acende; mesmo conteúdo regerado não acende; conteúdo alterado acende.
- Plano de meta antiga/inativa, plano órfão ou meta excluída não expõe Balanço como novidade.
- `POST /coach/updates/seen` marca só os itens elegíveis do próprio usuário; itens de outro atleta,
  inexistentes ou ocultos são ignorados; repetir é idempotente; marcar um conteúdo mantém
  `hasUnread` verdadeiro se outro conteúdo novo continuar pendente e vira falso quando o último é
  marcado; `mark` de Insight não apaga o de Balanço.
- `GET`/`POST` não chamam IA nem alteram conteúdo; retornam `{ hasUnread }` coerente após cada
  operação; escopo por `userId` em toda leitura/escrita.

### 8.3 Roteiro manual

1. Fazer login em uma conta com histórico existente (já há Balanços/Insights concluídos) e abrir o
   produto: o avatar aparece na parte baixa, sem indicador; em `/coach/chat` e `/login` o atalho não
   aparece.
2. Rolar uma página longa e usar ações no canto inferior do conteúdo: o avatar não cobre nem
   bloqueia os botões; o clique leva ao chat com e sem indicador e o chat mantém conversa, histórico
   e propostas.
3. Gerar um Balanço semanal novo/atualizado (pedir balanço ou concluir a âncora) sem abrir a semana
   expandida: o indicador aparece no avatar; abrir o cartão-resumo do Dashboard não o apaga; expandir
   a semana do Plano e ver a leitura apaga o indicador.
4. Alterar um Balanço já visto (ex.: nova atualização com texto/métrica/nota diferente) e ver a
   semana expandida: o indicador volta enquanto não visto; reabrir sem mudança real não o reacende.
5. Concluir a geração de um Insight novo com conteúdo: o indicador aparece; abrir o detalhe da
   corrida ou o feed com o texto exibido apaga o indicador daquele Insight; Insight pendente/com
   falha não acende.
6. Ter simultaneamente um Balanço novo e Insights novos: o avatar mostra um único ponto sem
   contagem; ver um conteúdo mantém o indicador enquanto o outro não for visto; ver o último apaga;
   gerar outro conteúdo novo reacende.
7. Clicar no avatar e abrir o chat com o indicador aceso: o indicador permanece; o chat funciona como
   antes.
8. Com duas contas: conteúdo da outra conta não acende nem é marcado como visto por esta.
9. Simular falha da rota de novidade (ex.: bloquear a requisição no navegador): o avatar continua
   visível sem indicador incorreto, a página segue utilizável e o clique continua abrindo o chat; ao
   liberar a rota, o próximo foco/navegação atualiza o indicador.
10. Conferir Alertas de saúde e de orientação nos mesmos lugares e comportamento; nenhuma notificação
    fora do produto é disparada.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
|---|---|
| 1, 2, 17 | Componente `coach-shortcut` + roteiros 1, 2 e 9 |
| 3, 9, 14, 15, 18 | Roteiros 2, 7 e 10 + `CoachUpdatesService` (não altera conteúdo/plano) |
| 4, 5, 6, 10 | `CoachUpdatesService` (versões/elegibilidade/estado booleano) + roteiros 3–6 |
| 7, 8 | Marcação no `weekly-review-card`, detalhe e feed + roteiros 3 e 5 |
| 11 | `CoachUpdatesService` (sem conteúdo/plano) + roteiro 1 |
| 12 | `CoachUpdatesService` (baseline) + roteiro 4 |
| 13 | `CoachUpdatesService` (escopo por usuário) + roteiro 8 |
| 16 | Provider trata erro sem indicador + roteiro 9 |

Testes de integração/e2e com Postgres e Redis não rodam no CI padrão (`LLD §18.4`); a lógica é
coberta por mocks no spec do service e o que depende de HTTP/interface pelo roteiro manual.

---

## 9. Riscos e questões em aberto

### Riscos

- **Sem tempo real.** O indicador só atualiza na montagem/troca de rota/foco/visibilidade e depois de
  marcar visto; conteúdo gerado em background (webhook, leitura de outra tela) aparece na próxima
  atualização, sem polling nem push. É consequência da decisão do PRD de não haver notificação fora
  do produto.
- **Custo da verificação.** `GET /coach/updates` recalcula métricas e versões dos Balanços do plano
  vigente e dos Insights concluídos a cada chamada, sem cache; o custo cresce com o histórico do
  plano e da conta. O hash de conteúdo e a comparação são baratos, mas um cache futuro (Redis ou
  coluna de versão) pode ser necessário se a conta crescer.
- **Corte no primeiro acesso bem-sucedido.** Se a rota de novidade estiver indisponível no primeiro
  acesso com o atalho, o baseline é criado no próximo acesso bem-sucedido; o que tiver sido gerado
  nesse intervalo entra como conteúdo preexistente e não acende. O indicador também não aparece
  enquanto a rota estiver indisponível.
- **Corrida ao marcar visto.** `POST /seen` marca a versão vigente no servidor; se uma geração
  concorrente salvar uma versão nova entre a renderização e a marcação, o servidor pode marcar a
  versão nova como vista. A janela é pequena e não altera conteúdo; fica registrada para eventual
  token de versão no futuro.
- **Feed limitado.** O feed consulta os 20 insights mais recentes (`LLD §10`); um Insight novo mais
  antigo que o limite não aparece no feed e só é marcado quando o atleta abre o detalhe, mantendo o
  indicador enquanto não visto. É coerente com “permanece enquanto houver conteúdo novo não visto”.
- **Sem migration.** `coach_update_marks` e `users.coachShortcutStartedAt` dependem de `synchronize`
  em desenvolvimento; produção continua bloqueada pela lacuna de migrations (`LLD §20`).
- **Sem runner de frontend.** A interface e a integração dos pontos de marcação dependem do roteiro
  manual e de `npx tsc --noEmit`; nenhum teste automatizado novo de UI é introduzido.

### Questões em aberto

Nenhuma decisão de implementação em aberto: persistência no backend, rotas dedicadas, fingerprint
do conteúdo visível, atualização por eventos e ponto de teste do service foram confirmados com o
usuário. As metas numéricas do [product brief](../../product-brief.md) continuam onde estão e não
travam esta entrega.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: entidade e coluna novas sem migration versionada.
- **Testes do backend / frontend sem runner** — convive: um spec unitário novo no service; roteiro
  manual no frontend; baseline de 3 suítes de DI conhecidas permanece.
- **Balanço semanal sem cron / custo em leitura** — relacionado: a novidade depende de o conteúdo
  existir no banco; não dispara geração nem cron, só lê o que já foi gerado/atualizado. O custo de
  recalcular versões entra no risco de verificação acima.
- **Acompanhamento da sessão de retorno sem push** — convive: o atalho não substitui a pergunta nem
  o Alerta de orientação e não cria notificação nova.

### Documentos a atualizar na implementação

O HLD, o LLD e o design system já receberam o delta desta spec marcado `(F09, planejado)`; na
implementação, remover o marcador e completar o as-built. As seções são:

- `HLD §5.1` (layout/atalho), `§5.2` (módulo `coach-updates`), `§6.12` (fluxo do atalho e novidade),
  `§7` (`coach_update_marks`/`users`), `§8` (rotas novas) e `§11` (limitação da atualização por
  eventos).
- `LLD §3.2` (`AppModule`), `§4.1`/`§4.2` (`users.coachShortcutStartedAt`, `coach_update_marks`),
  `§11.13` (novo), `§17.1`, `§17.3`, `§17.5`, `§17.6`, `§19.1`/`§19.2` e `§20`.
- `docs/design-system.md` §Componentes (`coach-shortcut`).
- `docs/roadmap.md`: status da `F09` para `spec pronta` após a aprovação; `em andamento` no primeiro
  plano de tarefa.
