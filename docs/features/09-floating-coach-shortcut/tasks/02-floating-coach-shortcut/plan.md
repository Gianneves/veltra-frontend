# Plano da F09-T02: Atalho flutuante e indicador de novidade

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `src/lib/api/coach-updates.ts`, `src/lib/api/types.ts` e `src/hooks/use-coach-updates.tsx`, então encontra `getCoachUpdates()` (`GET /coach/updates`) e `markCoachUpdatesSeen(items)` (`POST /coach/updates/seen`) usando o `api` existente e os tipos `CoachUpdateKind`, `CoachUpdateItem` e `CoachUpdatesStatus`, devolvendo `{ hasUnread }` e propagando erro; o `CoachUpdatesProvider` consulta a novidade na montagem, ao trocar de rota, ao recuperar foco/visibilidade da janela e após marcar visto, sem polling nem temporizador; erro na consulta mantém `hasUnread` falso; `markSeen` atualiza `hasUnread` pela resposta do `POST` sem nova consulta e erro ao marcar é capturado sem bloquear a tela.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere o `coach-shortcut` e o `(authenticated)/layout.tsx`, então encontra o componente em `src/components/ui/coach-shortcut.tsx` montado dentro do `AuthGuard` junto do `CoachUpdatesProvider`, fixo no canto inferior direito das páginas autenticadas, usando o avatar do coach, os tokens `surface*`/`on-surface*`/`primary*` e o rótulo "Falar com o coach"; ele não é renderizado em `/coach/chat`, o `/login` fica fora do layout autenticado, o `<main>` tem folga inferior para o conteúdo rolar acima do avatar e o clique é um link para `/coach/chat` que não chama a marcação de visto, com ou sem indicador.

### CA3

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual do `CA6`, quando quem revisa confere o `coach-shortcut`, então com `hasUnread` verdadeiro o avatar mostra um único ponto `primary` sem contagem nem tipo, com o texto acessível "O coach tem uma novidade para você." em pt-BR; sem novidade ou em erro de verificação o avatar continua visível e navegável, sem indicador, sem overlay que bloqueie leitura ou ações da página e com o rótulo "Falar com o coach".

### CA4

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual do `CA6`, quando quem revisa confere os pontos de marcação, então o `weekly-review-card` chama `markSeen` com `kind: "weekly_review"` quando `review.content` é renderizado na semana expandida, inclusive quando o conteúdo é gerado ou atualizado com o cartão aberto, enquanto o Dashboard e `GET /weekly-reviews/latest` não marcam; o detalhe da atividade chama `markSeen` com `kind: "insight"` quando `insight.content` é renderizado, inclusive recém-gerado, e não marca Insight pendente ou com falha sem texto; o feed de insights chama `markSeen` uma única vez com todos os itens retornados que têm conteúdo; falha na marcação não apaga o conteúdo nem bloqueia a tela, e abrir o chat pelo avatar não marca nada.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e os passos 6, 8 e 10 do roteiro manual da spec §8.3, quando quem revisa confere o indicador e as telas afetadas, então com mais de um conteúdo novo o avatar mantém um único indicador sem contagem e ele permanece enquanto o `hasUnread` do servidor for verdadeiro, inclusive após marcar um conteúdo e restar outro; ver o último apaga o indicador e conteúdo novo/atualizado depois reacende; conteúdo de outro atleta não acende nem é marcado por esta conta; os Alertas de saúde e de orientação, a conversa, o histórico e as Propostas do chat ficam inalterados.

### CA6

**Marca:** revisão humana

**Cenário:** Dado o resumo de verificação da implementação, quando quem revisa confere, então `npx tsc --noEmit` passou no frontend; o roteiro manual da spec §8.3 foi executado e registra os resultados esperados, incluindo o erro simulado da rota de novidade; os documentos do escopo estão atualizados com o as-built e sem os marcadores `(F09, planejado)` do frontend — HLD §5.1, §6.12 e §11, LLD §17.1, §17.3, §17.5, §17.6, §18 e §20, e `docs/design-system.md` §Componentes.

## Contrato

O contrato não muda. As rotas `GET /api/v1/coach/updates` e `POST /api/v1/coach/updates/seen` já foram criadas e documentadas na F09-T01 e são apenas consumidas por esta tarefa; nenhum evento ou tabela é criado, alterado ou removido.

## Verificação do contrato

Nenhum item novo de contrato a provar: a tarefa não cria, altera nem remove rota, evento ou tabela. O consumo das rotas existentes pelo client e pelo provider é conferido em `CA1`, e o efeito no indicador e na marcação de visto é conferido em `CA3`–`CA5` e no roteiro manual de `CA6`.

## Decisões

- Os tipos novos ficam em `src/lib/api/types.ts`: `CoachUpdateKind = "weekly_review" | "insight"`, `CoachUpdateItem` com `kind` e `contentId`, e `CoachUpdatesStatus` com `hasUnread`. Motivo: é onde o frontend concentra os tipos derivados do contrato real (`LLD §17.3`) e o client converte `snake_case` → `camelCase` nas respostas, enquanto o corpo do `POST` segue o DTO do backend com `items: [{ kind, contentId }]`.
- `src/lib/api/coach-updates.ts` expõe `getCoachUpdates(): Promise<CoachUpdatesStatus>` e `markCoachUpdatesSeen(items: CoachUpdateItem[]): Promise<CoachUpdatesStatus>` chamando `api.get<CoachUpdatesStatus>("/coach/updates")` e `api.post<CoachUpdatesStatus>("/coach/updates/seen", { items })`, sem capturar erro. Motivo: o spec §5.3 pede que o client propague o erro para o provider decidir ocultar o indicador sem exibir mensagem na tela.
- O `CoachUpdatesProvider` fica dentro do `AuthGuard`, envolvendo o layout autenticado, e expõe `useCoachUpdates()` com `{ hasUnread, markSeen }`. Motivo: montado só depois da autenticação, não consulta a rota de novidade na tela de login; a atualização do estado acontece nas respostas do `GET` e do `POST`, sem expor uma consulta manual que ninguém usa.
- O provider consulta `GET /coach/updates` a partir de um efeito de montagem/troca de rota com `usePathname` e de listeners de `focus` da janela e `visibilitychange` do documento (só quando `document.visibilityState === "visible"`), removendo os listeners no unmount; respostas antigas são ignoradas por flag `active`. Em qualquer falha da consulta, fixa `hasUnread` em falso. Motivo: atende `CA1`/spec §2.5 sem polling; o erro nunca deixa um indicador incorreto aceso.
- `markSeen(items)` é estável (`useCallback`), chama `markCoachUpdatesSeen(items)` e, no sucesso, aplica `hasUnread` da resposta sem um novo `GET`; na falha, captura o erro e não o relança. Motivo: `CA1` pede resposta sem segunda consulta e erro que não bloqueia a tela; os componentes podem chamar `void markSeen(...)` sem estado de erro próprio e o próximo evento de consulta recompõe o estado.
- O componente `coach-shortcut` é um link `next/link` para `/coach/chat`, com `aria-label` e `title` "Falar com o coach", avatar `/images/avatar-coach.svg`, posição fixa no canto inferior direito e oculto quando `usePathname()` é `/coach/chat`; o indicador é um único ponto `primary` com o texto acessível "O coach tem uma novidade para você." (texto para leitor de tela e `title`), sem contagem nem distinção de tipo. O layout adiciona `pb-24` ao `<main>` existente e monta o componente depois do `<main>`, dentro do provider. Motivo: atende `CA2`/`CA3`, mantém o avatar fora da área de conteúdo e cobre o login por estar fora do layout autenticado.
- O `weekly-review-card` marca `weekly_review` por um efeito que só dispara quando `view.review.content` existe e o cartão está montado (o componente só é montado na semana expandida), usando como dependências o `id` do Balanço e uma assinatura dos campos que compõem a versão visível no servidor (`status`, `content`, `metrics`, `proposals`, `lateActivities`); para re-renderizações sem mudança real não há nova chamada, e decisões/timestamps não entram na assinatura. Motivo: cobre gerar/atualizar com o cartão aberto e evita marcar por mudança que o servidor não considera nova versão; o Dashboard continua usando só a leitura de `latest`, sem montar o cartão.
- O detalhe da atividade marca `insight` por um efeito quando `insight.content` existe, com dependência no `id` e no conteúdo exibido, sem chamar para `pending`/`failed` sem texto; o feed de insights, depois de carregar, chama `markSeen` uma vez com todos os itens retornados cujo `content` não é nulo, quando a lista não está vazia. Motivo: `CA4` e spec §2.5/§6.2 definem que a marcação acontece onde o texto é renderizado e que o feed manda o lote em uma chamada; o filtro de aderência é uma visão local do mesmo feed já carregado.
- Nenhuma rota, entidade, backend, regra de IA, histórico do chat ou Alerta é alterado, e nenhum runner de teste de frontend é introduzido: a prova é `npx tsc --noEmit`, revisão do diff e o roteiro manual da spec §8.3. Motivo: escopo da tarefa, `LLD §18.3` e `.opencode/rules/tests.md`.

## Arquivos e interfaces

- `veltra-frontend/src/lib/api/types.ts` (alterado): tipos `CoachUpdateKind`, `CoachUpdateItem` e `CoachUpdatesStatus`.
- `veltra-frontend/src/lib/api/coach-updates.ts` (novo): `getCoachUpdates()` e `markCoachUpdatesSeen(items)` sobre o `api` existente.
- `veltra-frontend/src/hooks/use-coach-updates.tsx` (novo): `CoachUpdatesProvider` e `useCoachUpdates(): { hasUnread: boolean; markSeen(items: CoachUpdateItem[]): Promise<void> }`, com consulta em montagem/rota/foco/visibilidade e atualização por resposta da marcação.
- `veltra-frontend/src/components/ui/coach-shortcut.tsx` (novo): componente `CoachShortcut` sem props, com avatar, rótulo "Falar com o coach", link para `/coach/chat`, oculto em `/coach/chat` e indicador único acessível quando `hasUnread`.
- `veltra-frontend/src/app/(authenticated)/layout.tsx` (alterado): `CoachUpdatesProvider` dentro do `AuthGuard`, `CoachShortcut` montado no layout autenticado e folga inferior no `<main>`.
- `veltra-frontend/src/components/ui/weekly-review-card.tsx` (alterado): efeito de marcação `weekly_review` quando o conteúdo do Balanço é renderizado na semana expandida.
- `veltra-frontend/src/app/(authenticated)/activities/[id]/page.tsx` (alterado): efeito de marcação `insight` quando o conteúdo do Insight é renderizado.
- `veltra-frontend/src/app/(authenticated)/coach/insights/page.tsx` (alterado): marcação em lote dos Insights retornados com conteúdo ao carregar o feed.
- `docs/features/09-floating-coach-shortcut/tasks/02-floating-coach-shortcut/task.md` (alterado): status para "em andamento".

## Testes existentes que mudam

Nenhum. O frontend não tem suíte automatizada; `npx tsc --noEmit` continua sendo a verificação automática e nenhum spec de backend é tocado.

## Mudança de dados

Nenhuma. O estado de novidade e o corte do primeiro acesso já existem no backend desde a F09-T01; esta tarefa só lê e chama as rotas existentes.

## Documentos atualizados

Nenhum neste commit. O `docs/hld.md` (§5.1, §6.12, §11), o `docs/lld.md` (§17.1, §17.3, §17.5, §17.6, §18, §20) e o `docs/design-system.md` (§Componentes) já receberam o delta da F09 marcado como `(F09, planejado)` no commit da spec; a implementação desta tarefa remove os marcadores do escopo frontend e registra o as-built (`CA6`).
