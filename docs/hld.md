# HLD — Veltra (High-Level Design)

> **Última atualização:** 29/12/2026
> **Escopo:** frontend `veltra-frontend` + backend `veltra-backend`
> **Documento detalhado:** [LLD](./lld.md)
> **Fonte de verdade:** este documento descreve o estado **as-built** do projeto. Se o código divergir, a divergência deve ser corrigida no código ou registrada aqui e no LLD.

---

## 1. Visão geral

O Veltra é uma plataforma de treinamento de corrida que:

1. sincroniza as atividades do atleta a partir do **Strava**;
2. organiza o histórico em atividades, plano semanal, meta e conquistas;
3. usa **IA** para gerar insights por corrida e um coach conversacional;
4. permite que o coach **proponha mudanças** no plano, sempre validadas antes de aplicar;
5. aplica regras de segurança por idade, volume e intensidade;
6. registra **Treinos de força** por data, com exercícios, séries, repetições, carga e conclusão
   manual (F10);
7. lê o volume de corrida e o **Volume de força** em dois eixos, recebe o **Check-in semanal** e
   gera o **Alerta de excesso de treino** (F12, planejado).

O produto é dividido em duas aplicações:

| Aplicação | Tecnologia | Papel |
|---|---|---|
| `veltra-frontend` | Next.js 15 (App Router) + React 19 + Tailwind 4 | Interface do corredor (SPA autenticada) |
| `veltra-backend` | NestJS 11 + TypeORM + PostgreSQL/pgvector + Redis | API, persistência, integrações e IA |

> No checkout atual, a raiz versiona o frontend e a documentação; `veltra-backend/` é ignorado no Git da raiz e possui repositório próprio.

---

## 2. Escopo e limites

### Dentro do escopo

- Login via Strava OAuth e sessão httpOnly.
- Sincronização de corridas (webhook e resync manual).
- CRUD de meta, plano de treino e sessões.
- Treinos de força por data, com exercícios, séries, repetições, carga, conclusão manual, cópia,
  exclusão e histórico dos três últimos registros por exercício (F10).
- Catálogo de exercícios curado em pt-BR, com busca por nome e imagem estática, servido pelo
  próprio backend (F11-T01, entregue).
- Leitura cruzada de volume de corrida e de força, **Check-in semanal**, **Alerta de excesso de
  treino** e **Propostas** de redução ou remoção de **Exercício** em **Treino de força**
  (F12, planejado).
- Insights por atividade e feed de insights.
- Chat com o coach (streaming SSE) e negociação de mudanças no plano.
- Analytics semanal, conquistas, melhores tempos e previsões.
- Políticas de saúde por idade e alertas de segurança.

### Fora do escopo (atual)

- App mobile nativo.
- Multiusuário por conta, times, cobrança e assinaturas.
- Treinos de modalidades diferentes de corrida (bike, natação etc.).
- Converter quilômetros de corrida em **Séries** de força ou num índice único de pontos, e usar o
  **Check-in semanal** como diagnóstico clínico ou no fluxo do **Alerta de saúde** (F12 mantém a
  leitura em dois eixos).
- Treinador humano com painel administrativo.
- Busca semântica exposta por API (o embedding é gerado, mas não há endpoint de consulta).

---

## 3. Atores

| Ator | Interação |
|---|---|
| **Atleta** | Autentica com Strava, configura meta/perfil, consulta plano, atividades, análises, conquistas, registra Treinos de força (F10), registra Check-in semanal e decide Propostas de volume (F12, planejado) e conversa com o coach. |
| **Strava** | Provedor de OAuth, origem das atividades e emissor de webhooks. |
| **Coach IA (OpenCode Go, DeepSeek, OpenAI)** | Gera insights, análises de plano, respostas do chat e embeddings. Não persiste dados por conta própria. |
| **Operador/dev** | Mantém os serviços, containers e documentação. |

---

## 4. Arquitetura de alto nível

```mermaid
flowchart LR
  A[Atleta] -->|HTTPS| F[Next.js 15<br/>App Router + Client Components]
  F -->|fetch credentials: include| B[NestJS API<br/>/api/v1]
  B -->|TypeORM| P[(PostgreSQL + pgvector)]
  B -->|sessão, cache, fila| R[(Redis)]
  B -->|OAuth / REST| S[Strava]
  S -->|Webhook| B
  B -->|LangChain| O[OpenCode Go<br/>principal: DeepSeek V4.1 Flash + embeddings]
  B -->|LangChain| O2[DeepSeek<br/>segundo: texto, sem embeddings]
  B -->|LangChain| O3[OpenAI<br/>último: texto cheap/premium + embeddings]
  B -->|Swagger /api-doc| D[Documentação da API]
```

### Camadas

| Camada | Responsabilidade |
|---|---|
| **Apresentação** | Páginas Next.js, layouts, componentes de UI, design system e hooks de autenticação. |
| **Borda HTTP** | Controllers NestJS, DTOs com `class-validator`, `ValidationPipe`, CORS, cookies e rate limiting. |
| **Domínio** | Services por módulo (planos, metas, insights, coach, saúde, conquistas, analytics). |
| **Persistência** | Entidades TypeORM, repositórios e transações. |
| **Integrações** | Strava (OAuth, API, webhook), OpenCode Go/LangChain (fornecedor principal de IA e embeddings), DeepSeek (segundo fornecedor de texto), OpenAI (último fornecedor de texto e embeddings), Redis. |
| **Assíncrono** | Worker interno do webhook Strava consumindo fila Redis. |

### Princípios arquiteturais

- **API stateless**: a sessão vive no Redis e no cookie, não na memória do processo.
- **Escopo por usuário**: toda rota autenticada resolve o `userId` e filtra queries por ele.
- **IA não escreve direto no plano**: o coach apenas propõe; o backend valida e o frontend aplica.
- **Roteamento de modelos por custo**: tarefas simples usam o tier barato; análises complexas, contexto longo, saúde ou negociação de plano usam o tier premium, com escalonamento em caso de parsing inválido.
- **Regras de segurança no servidor**: idade, volume, pace, colisão de dias e estado da sessão.
- **Contrato único de API**: respostas em `snake_case`, convertidas para `camelCase` no client.
- **Datas de semana**: segunda a domingo no fuso local do servidor.

---

## 5. Componentes principais

### 5.1 Frontend

| Área | Rota | Responsabilidade |
|---|---|---|
| Login | `/login` | Entrada com Strava. |
| Dashboard | `/dashboard` | Resumo semanal, progresso, próximo treino, alertas de saúde, últimas corridas, atalho para o balanço semanal mais recente e Calibração do plano enquanto for a mais recente; na F12 (planejado), recebe o **Alerta de excesso de treino** da semana atual e o cartão do **Check-in semanal** com histórico, com ou sem **Plano vigente**. |
| Perfil | `/profile` | Data de nascimento, consentimento de saúde, política de idade e área **Medidas corporais** com consentimento próprio, registro por data, último valor, histórico, edição, exclusão e revogação (F13-T03, entregue). |
| Plano de treino | `/training-plan` | Semanas, sessões, edição, vínculo manual, regeneração, avisos de idade, balanço semanal da semana expandida, alerta de orientação com relato ao coach e Calibração do plano na semana 1; aviso fixo de espera e Sessão de benchmark pendente na lista existente (F08-T01, entregue); candidatos pós-geração por `plan.createdAt`, erro de vínculo e erro/retry do Plano em `plan_failed` (F08-T02, entregue); diálogo de regeneração com `benchmarkDate`, erro e retry da Sessão de benchmark (`benchmark_failed`) e recarga de Meta/planos (F08-T03, entregue); dia opcional/ignorado no diálogo de regeneração abaixo de 12 anos, composição 4,5 km com "Sem pace prescrito" entre 12 e 13 e texto ajustado da Calibração no plano novo (F08-T04, entregue); exibe o Treino de força da data ao lado da Sessão, inclusive em dia de descanso, com a ação "Ver treino", falha da leitura em aviso não bloqueante com "Tentar novamente" e o rótulo "Aderência" no balanço contando Sessões e Treinos de força (F10-T04, entregue); na F12 (planejado), o Balanço semanal mostra volume de corrida e Volume de força lado a lado, Check-in semanal, Alerta de excesso e Propostas de Treino de força. |
| Treinos de força (F10-T03, entregue) | `/strength-workouts` | Lista dos Treinos de força do atleta organizados por data, com criação, vazio, carregamento e erro em pt-BR; acessível sem Plano vigente. |
| Novo treino de força (F10-T03, entregue; F11-T03, entregue) | `/strength-workouts/new` | Formulário de data, nome e exercícios (nome, séries, repetições e carga); data com treino existente leva ao treino existente. Na F11-T03 (entregue), o editor compartilhado ganha, em cada Exercício, a ação "Buscar no catálogo" com o seletor na própria linha (busca, cards com imagem/atribuição/licença e "Usar nome livre"), que preenche só o nome. |
| Detalhe do treino de força (F10-T03, entregue; F11-T03, entregue) | `/strength-workouts/[id]` | Nome, data, situação, exercícios, histórico "Últimos registros" por exercício, edição, concluir/desfazer, copiar para outra data e excluir com confirmação. Na edição, o mesmo editor compartilhado oferece o seletor do Catálogo de exercícios por Exercício (F11-T03, entregue); o detalhe aberto, o histórico e a cópia continuam sem imagem nem atribuição do catálogo. |
| Atividades | `/activities` | Lista paginada, filtros por período/ano e agrupamento por mês. |
| Detalhe da atividade | `/activities/[id]` | Métricas, voltas, insight do coach, alertas de saúde e alerta de orientação. |
| Análises | `/analytics` | Cards de distância, ritmo, zonas de FC e elevação. |
| Comparação | `/comparison` | Comparação lado a lado de duas corridas. |
| Meta | `/goal` | Criação/edição de meta, Avaliação do coach antes de gerar o plano, benchmark de 3 km legado, dia da Sessão de benchmark no formulário sem o tempo de 3 km declarado (F08-T01, entregue), edição em espera sem revalidar o dia salvo e releitura de metas após exclusão para mostrar a Meta anterior restaurada (F08-T03, entregue), dia opcional/ignorado e resumo conservador abaixo de 12 anos (F08-T04, entregue), dias de treino e milestones. |
| Conquistas | `/achievements` | Troféus, melhores tempos e previsões. |
| Coach — insights | `/coach/insights` | Feed de insights com filtro de aderência. |
| Coach — chat | `/coach/chat` | Conversa com streaming, histórico e aplicação de propostas, incluindo, na F12 (planejado), Propostas de redução/remoção em Treino de força com decisão persistida. |

Componentes transversais:

- `(authenticated)/layout.tsx` protege rotas com `AuthProvider` + `AuthGuard` e monta o provedor de novidade e o atalho do coach (F09).
- `components/sidebar.tsx` e `components/header.tsx` compõem a navegação; a sidebar tem o item
  "Treinos de força" para `/strength-workouts` (F10-T03, entregue).
- `components/ui/coach-shortcut.tsx` (F09) é o avatar flutuante nas páginas autenticadas, exceto a tela do chat, com indicador único de novidade.
- `hooks/use-coach-updates.tsx` (F09) consulta a novidade do atleta, reage a navegação/foco/visibilidade e registra conteúdo visto.
- `components/ui/*` concentra o design system; na F12 (planejado), ganha `weekly-checkin-card` e `excess-training-alert`, reutilizados no Dashboard e no Balanço.
- `lib/api/*` concentra o client HTTP e os módulos por domínio.
- `lib/format.ts`, `lib/training-display.ts` e `lib/achievement-display.ts` concentram formatação e constantes visuais.

### 5.2 Backend

| Módulo | Responsabilidade | Dependências externas |
|---|---|---|
| `auth` | OAuth Strava, sessão, JWT de recuperação, logout. | Strava, Redis, Users |
| `users` | Perfil, data de nascimento, consentimento, tokens Strava. | Strava, Activities |
| `health-conditions` (F14-T01, entregue) | Consentimento de condição de saúde, CRUD das Condições de saúde (lista fechada em pt-BR) e snapshot interno para o coach com a restrição efetiva. | — (banco) |
| `body-measurements` (F13-T01) | Consentimento de medidas corporais, CRUD das Medidas corporais por data, último valor/histórico e snapshot para o coach (atual + últimos 20). | — (banco) |
| `activities` | Persistência, listagem, filtros, detalhe e upsert de corridas. | Insights, AI |
| `strava` | Cliente da API do Strava e subscriptions de webhook. | Strava |
| `strava-webhook` | Fila Redis, processamento de eventos, resync manual e rotação de token. | Redis, Strava, Activities, Training Plans, Insights |
| `training-plans` | Geração e edição de planos, pareamento de atividades, ajuste de volume, Sessão de benchmark e Calibração do plano (F07); plano pendente de benchmark, leitura filtrada da espera e trava de início do ciclo (F08-T01, entregue); pareamento por `plan.createdAt`, geração pós-benchmark sem benchmark na semana 1, histórico `superseded`, remoção do pendente, `plan_failed`/retry de `plan_failed` e trava na geração/retry (F08-T02, entregue); remarcação do pendente, edição/regeneração com novo ciclo e histórico, exclusão com restauração, retry de `benchmark_failed` e trava do ciclo (F08-T03, entregue); exceção abaixo de 12 anos com Plano conservador direto, composição por idade (4,5 km para 12–13) e evidência da Calibração de plano novo exigindo duas sessões do plano (F08-T04, entregue). | Activities, Goals, AI |
| `strength-workouts` (F10-T01, backend entregue) | CRUD do Treino de força por data, validação de data/nomes/limites, um treino por data com colisão devolvendo `workoutId`, conclusão manual idempotente, cópia independente, exclusão em cascata, histórico derivado dos três últimos registros concluídos por exercício e leituras `findInDateRange`/`findForCoach` para Balanço e chat; o consumo pelo Balanço/chat foi entregue na F10-T02 e as telas e o bloco do dia do Plano seguem nas tarefas 03–04. Na F12 (planejado), aplica em transação o ajuste de redução/remoção vindo de Proposta, revalidando o treino contra o retrato da proposta. | — (banco) |
| `training-volume` (F12-T01, backend entregue; demais tarefas planejadas) | Volume de corrida e Volume de força em dois eixos, regra determinística do Alerta de excesso de treino recalculada na leitura, Check-in semanal com congelamento no domingo local e leitura semanal cruzada; exporta a regra/leitura para Balanço, chat e novidade do coach. A F12-T01 entregou `WeeklyCheckIn`/`weekly_checkins`, o service/controller e as três rotas autenticadas, com regra pura do alerta e Check-in; as integrações nas tarefas 02–03 e as telas nas 04–05 seguem planejadas. | — (banco) |
| `exercise-catalog` (F11-T01, entregue) | Catálogo de exercícios como referência global sem dado de usuário: busca por nome em pt-BR e imagem estática em `bytea`; script de importação do manifesto curado, fora do runtime da API. | — (banco) |
| `goals` | CRUD de metas, milestones, regeneração do plano, Avaliação do coach (F07); dia da Sessão de benchmark, estados do ciclo, criação em `pending_benchmark`/`benchmark_failed` e validação do dia (F08-T01, entregue); `POST /goals/:id/retry` de `plan_failed` (F08-T02, entregue); retry de `benchmark_failed`, remarcação/novo ciclo na edição e restauração da Meta anterior ao excluir a Meta nova em espera (F08-T03, entregue); exceção abaixo de 12 anos com `benchmarkDate` opcional/ignorado e Plano conservador direto (F08-T04, entregue). | Training Plans, AI |
| `insights` | Insight por atividade, feed e aderência. | AI, Training Plans, Goals |
| `coach` | Conversas, contexto do atleta, streaming e validação de propostas; o contexto inclui Treinos de força da janela recente (F10-T02, entregue); na F12 (planejado), inclui volume/check-in das semanas atual + 3 anteriores e pode propor redução/remoção de Exercício em Treino de força elegível, com decisão persistida na mensagem. | AI, Training Plans, Strength Workouts, Training Volume, Health |
| `weekly-reviews` | Balanço semanal por semana do plano: estados, contexto, geração na leitura e métricas; planejado e cumprido incluem os Treinos de força da semana do Plano vigente (F10-T02, entregue). Na F12 (planejado), o contexto/hash e a visão incluem volume cruzado, Alerta de excesso e Check-in, e as Propostas incluem ajuste de Treino de força com aplicação atômica na decisão. | Training Plans, Strength Workouts, Training Volume, Activities, Goals, Achievements, Health, AI, Redis |
| `coach-updates` (F09) | Novidade do coach: versões vistas de Balanço semanal e Insight, corte do primeiro acesso e rotas do indicador; na F12 (planejado), a versão do Balanço inclui o volume cruzado, o alerta e o Check-in visíveis. | — (banco) |
| `analytics` | Estatísticas da semana atual. | Activities |
| `achievements` | Troféus, melhores esforços e previsões. | Activities |
| `health` | Alertas e políticas de segurança por idade. | Activities, Users |
| `health-guidance` (F06) | Relato de desconforto, classificação de risco, orientação de segurança, propostas de ajuste com decisão, congelamento da progressão, sessão de retorno e acompanhamento da sessão concluída entregues. | Coach, Training Plans, AI, Redis |
| `ai` | Prompts, porta de fornecedor, roteamento de modelos, cadeia OpenCode Go → DeepSeek → OpenAI, porta de embeddings, estado do failover, limites de tokens e parsing. | OpenCode Go, DeepSeek, OpenAI, Redis |
| `redis` | Wrapper de cache, locks e filas. | Redis |

---

## 6. Fluxos principais

### 6.1 Login com Strava

1. O frontend redireciona para `GET /api/v1/auth/strava/connect`.
2. O backend redireciona ao Strava com escopo `read,activity:read_all`.
3. O Strava chama `GET /api/v1/auth/strava/callback?code=...`.
4. O backend troca o código por tokens, cria/atualiza o usuário e importa as atividades.
5. O backend grava a sessão no Redis (`app:session:<uuid>`, TTL 7 dias) e emite:
   - cookie httpOnly `user_session` (sessão);
   - cookie httpOnly `veltra_auth` (JWT de recuperação, 7 dias).
6. O usuário é redirecionado para `/dashboard`.

### 6.2 Ingestão de atividades

**Webhook (principal):**

1. Strava envia evento para `POST /api/v1/strava/webhook`.
2. O evento é deduplicado no Redis (`strava:evt:*`, 1h) e enfileirado em `strava:events`.
3. Um worker interno consome a fila a cada 1,5 s, em lotes de 10, com até 3 tentativas.
4. Eventos de atividade: busca detalhe no Strava, faz upsert, vincula ao treino do plano e gera insight se faltar.
5. Eventos de exclusão: desvincula sessões e remove a atividade.
6. Eventos de atleta com `authorized=false`: limpa tokens do usuário.
7. Falhas persistentes vão para `strava:events:failed`.

**Resync manual:**

- `POST /api/v1/strava/resync` busca atividades dos últimos `days` (padrão 7), faz upsert, tenta parear e gera insights.

### 6.3 Geração do plano de treino

1. A meta ativa dispara `regenerateFromGoal` (criação/edição de meta ou `POST /training-plans/regenerate`).
2. O backend remove planos futuros a partir da semana de início.
3. Monta o **perfil do atleta** (histórico, volume recente, Melhores tempos recentes, nível, idade, padrão de treino).
4. Calcula o **desempenho de referência** a partir dos Melhores tempos recentes (90 dias, distâncias de 3 a 42,2 km; melhor esforço do trecho no Strava ou média da corrida inteira como fallback) no modelo equivalente de VDOT/Daniels e deriva **paces** (E, M, T, I, R); o Benchmark de 3 km verificado pela Sessão de benchmark entra como evidência, e as tabelas por nível/distância/idade são fallback e teto de segurança (ADR-0005, LLD §8.3). Avalia a meta de tempo. A geração só usa evidência demonstrada: Benchmark e maior corrida declarados não aceleram paces nem elevam nível; sem evidência recente, usa fallback conservador e a Sessão de benchmark substitui a qualidade principal da semana 1 quando falta evidência ou o Benchmark inconsistente foi mantido (iniciante/novice).
5. Calcula **volume semanal e longão** por fase (`base`, `build`, `peak`, `taper`), com o histórico recente como ponto de partida, teto efetivo `menor(tabela do nível/distância/idade, pico demonstrado + 10%)`, crescimento de no máximo 10% por semana, guarda de salto de sessão única (10% acima da maior corrida dos últimos 30 dias, exceto prova e Sessão de benchmark), deload a cada 4 semanas e taper de 2 semanas cortando 41–60% do volume sem retirar intensidade nem frequência (ADR-0005, LLD §8.4–§8.5).
6. Seleciona **treinos de qualidade** da biblioteca, ajustados ao histórico, respeitando a distribuição 80/20 com volume principal de qualidade limitado a 20% da semana.
7. Distribui as sessões na semana respeitando dias de corrida, longão, qualidade e recuperação.
8. Persiste plano + sessões e, em background, enriquece com notas da IA.
9. Faz backfill de atividades recentes para vincular ao novo plano.
10. Excluir a meta remove, em uma única transação, a meta e todas as semanas do plano dela (passadas e futuras); sessões, balanços (com propostas e decisões) e calibrações saem em cascata do plano. Falha em qualquer passo aborta a exclusão e propaga o erro. Não há FK nova nem limpeza de planos órfãos antigos, que ficam apenas ocultos pelo plano vigente.

Na leitura, `GET /training-plans/current` e `GET /training-plans` podem disparar em background a
revisão da semana atual quando ela ficou sem foco e notas e pertence ao plano vigente; a resposta não
espera a IA e a trava `ai:plan-review:attempt:<planId>` limita a uma tentativa por minuto (LLD §8.1,
§8.2 e §16).

**F08 — Sessão de benchmark antes do Plano:** a F08-T01 entregou o ciclo pendente da criação da
Meta (`>= 12` anos): `POST /goals` valida o dia da Sessão de benchmark (hoje ou futuro, anterior à
data alvo no fuso local; ausência/inválido/passado/igual ou posterior à meta devolve
`400 INVALID_BENCHMARK_DATE` sem criar Meta/plano/sessão; abaixo de 12 anos é opcional), grava a
Meta em `pending_benchmark` com `benchmarkBeforePlan = true` e `benchmarkDate`, não gera o Plano
completo e cria o plano pendente `kind = "benchmark"` com uma única Sessão de benchmark de 6,5 km,
`plannedPace = 0` e orientação por esforço em pt-BR, sob a trava `plan-cycle:attempt:<goalId>`
(falha persiste `benchmark_failed` sem perder a Meta; trava ocupada não duplica). As leituras de
Plano devolvem só o plano pendente enquanto a Meta corrente está em espera e `findActiveGoal` é nulo,
ocultando planos `superseded`; a Avaliação do coach não emite `BENCHMARK_INCONSISTENT` e devolve
`declaredBenchmark: null`. A F08-T02 entregou o pareamento por `plan.createdAt` (manual aceita
corrida a partir da criação e recusa anterior com `ACTIVITY_BEFORE_BENCHMARK`; automático/IA/backfill
ignoram anteriores), a extração do trecho de 3 km que grava o Benchmark verificado e dispara
automaticamente a geração do Plano completo sem Sessão de benchmark na semana 1, o início pela regra
de `LLD §9`, a remoção do pendente, o histórico `superseded` e o retry `POST /goals/:id/retry` para
`plan_failed` sob `plan-cycle:attempt:<goalId>` (inclusive `200` com a Meta no estado atual quando a
trava está ocupada); falha de geração remove planos parciais e persiste `plan_failed`. A F08-T03
entregou o retry de `benchmark_failed` recriando o plano pendente, a remarcação da Meta/sessão em
espera sem duplicar, o novo ciclo por edição de Meta `active`/`benchmark_failed`/`plan_failed` e por
`POST /training-plans/regenerate` com `{ benchmarkDate }` (planos `plan` da mesma Meta marcados
`supersededAt`, falha `benchmark_failed` sem parcial) e a restauração da Meta/Plano anteriores ao
excluir a Meta nova em espera; o retry e o teste verificados anteriores ficam no histórico até o novo
teste sobrescrever. A F08-T04 entregou a exceção abaixo de 12 anos (`benchmarkDate` opcional/ignorado,
Plano conservador direto sem Melhores tempos recentes nem Benchmark verificado, `plan_failed`/retry),
a composição de 4,5 km entre 12 e 13 anos no plano pendente e a Calibração de plano novo exigindo
duas sessões não-descanso concluídas na semana 1, sem contar o teste pré-Plano e com texto ajustado.
Planos já existentes não mudam (LLD §8.17).

### 6.4 Insight por corrida

1. Ao abrir a atividade, o frontend consulta `GET /activities/:id/insight`.
2. Se não existir (ou o atleta pedir), `POST /activities/:id/insight` gera.
3. O backend monta contexto com dados da corrida, treino planejado, aderência, meta, perfil e limites por idade.
4. A IA responde JSON estruturado (`summary`, `performance`, `workoutType`, `plan`, `tips`).
5. O insight é salvo com status `pending`, `completed` ou `failed`.

### 6.5 Coach conversacional e negociação

1. O frontend envia `POST /coach/chat/stream` com `content` e `conversationId` opcional.
2. O backend monta contexto real do atleta (perfil, meta, semanas futuras, alertas e, com Consentimento de medidas corporais e registros, o snapshot de Medidas corporais: último valor por campo + até 20 registros recentes) e transmite tokens via SSE; o prompt do sistema recebe a regra compartilhada de Medidas corporais, sem diagnosticar/classificar por peso/IMC e sem tarefa nova de IA (F13-T02, entregue).
3. A resposta pode conter um bloco `<proposta>[...]</proposta>` com até 5 mudanças, compartilhando o teto entre sessões de corrida e, na F12 (planejado), ajustes de Treino de força.
4. O backend valida cada proposta:
   - sessão existe e é futura;
   - distância dentro de ±25% (quando já há treino);
   - pace dentro de ±10%;
   - limite por idade;
   - mudança não vazia;
   - nenhuma colisão de dia na semana;
   - na F12 (planejado), ajuste de Treino de força mira treino existente de hoje ou do futuro, não concluído, e só reduz Séries, repetições ou Carga ou remove Exercício.
5. O frontend mostra o diff e aplica via `PUT /training-plans/:planId/sessions/batch` ou por sessão; a Proposta de Treino de força é aplicada ou rejeitada por rota de decisão única no servidor, que revalida e grava a decisão.
6. A IA nunca altera o plano nem o Treino de força diretamente; sem o clique do atleta, nada é salvo.

### 6.6 Analytics e conquistas

- **Analytics semanal**: soma distância, tempo e número de corridas da semana atual (segunda a domingo).
- **Conquistas**: troféus por marcos, distância, consistência e velocidade; melhores tempos por distância; previsões por Riegel com base nos últimos 90 dias.

### 6.7 Roteamento de modelos de IA

- Cada chamada declara uma tarefa (`activity_match`, `activity_insight`, `plan_review`, `weekly_review`, `coach_reply`, `goal_assessment`, `health_guidance`, `generic`).
- A chamada de texto começa pelo **OpenCode Go** (principal), com um modelo único configurável (`OPENCODE_GO_MODEL`, padrão `deepseek-v4.1-flash`) em `https://opencode.ai/inference/go/openai/v1`. O `AiModelRouter` continua decidindo o tier **cheap** (`gpt-4o-mini`) ou **premium** (`gpt-4o`) por heurísticas determinísticas; esse tier vale para o OpenAI e para o log, e o OpenCode Go não tem escalonamento.
- Cadeia de fallback: **OpenCode Go → DeepSeek → OpenAI**. O DeepSeek usa um modelo único (`DEEPSEEK_MODEL`, padrão `deepseek-chat`) em `https://api.deepseek.com`, sem tier e sem metadado de uso no streaming. O OpenAI usa o roteamento cheap/premium (`OPENAI_MODEL_ROUTING=auto|cheap|premium`, `OPENAI_MODEL_CHEAP`, `OPENAI_MODEL_PREMIUM`).
- Regras de roteamento do tier: pareamento de atividade e prompts genéricos → cheap; análise de plano, balanço semanal, `health_guidance` e `goal_assessment` → premium; insight de corrida → premium quando há sinal de saúde ou contexto > 6.000 caracteres; chat do coach → premium quando há sinal de saúde, intenção de mudar o plano, contexto > 8.000 caracteres ou histórico > 12 mensagens.
- Se o tier cheap devolver conteúdo que não passa no parsing, a chamada é repetida uma vez no premium (`OPENAI_MODEL_ESCALATION`, padrão ligado) — só quando o OpenAI atende e `canEscalate` responde verdadeiro; o OpenCode Go e o DeepSeek têm modelo único e não escalam.
- Fornecedor: a chamada começa no primeiro fornecedor configurado e só passa para o próximo quando a falha é de transporte, timeout, HTTP `401`, `402`, `403`, `429` ou `5xx`, ou resposta vazia em chamada sem streaming. Falha de parsing e HTTP fora dessa lista não trocam de fornecedor. Se o principal (OpenCode Go) falhar e houver alternativo configurado, ele é marcado como indisponível; o DeepSeek é tentado em seguida e o OpenAI é o último, inclusive quando o OpenCode Go ou o DeepSeek estão sem chave ou saldo.
- Indisponibilidade: depois da falha que troca, o principal fica marcado em `ai:provider:primary:down` por `AI_FAILOVER_COOLDOWN_SECONDS` (padrão 60 s) e as chamadas seguintes começam pelo DeepSeek; se o DeepSeek também falhar, tentam o OpenAI. Vencido o prazo, a chamada seguinte sonda o OpenCode Go e, se ele responder, a marca é apagada e o atendimento volta sozinho. Se todos os fornecedores falharem, a chamada devolve o erro que o fluxo já trata e a marca é apagada para a próxima tentativa começar pelo principal.
- Degradação: com o Redis fora, a marca é ignorada e o OpenCode Go é tentado a cada chamada; sem `OPENCODE_GO_API_KEY`, o DeepSeek atende desde a primeira chamada; sem DeepSeek, o OpenAI; sem nenhum dos três, o fluxo segue sem IA.
- Embeddings: há uma porta própria (`EmbeddingProvider`) com adaptadores; o OpenCode Go usa `https://opencode.ai/inference/go/openai/v1` e o modelo `OPENCODE_GO_EMBEDDING_MODEL` (padrão `text-embedding-3-small`), caindo para o OpenAI com o mesmo `text-embedding-3-small` se ele falhar. O DeepSeek não oferece embedding. Falha dos dois não interrompe o fluxo da corrida; o embedding não é gerado e o erro vai para log.
- Cada tarefa tem teto de tokens de saída; o uso retornado pelo fornecedor é registrado em log com quem atendeu (`[ai] task=... tier=... model=... provider=... usage=...`), e o aviso único do chat aparece quando a resposta vem de um fornecedor que não o principal.
- Modos: `OPENAI_MODEL_ROUTING=auto|cheap|premium` (padrão `auto`). Nomes dos modelos vêm de `OPENCODE_GO_MODEL`, `DEEPSEEK_MODEL`, `OPENAI_MODEL_CHEAP` e `OPENAI_MODEL_PREMIUM`. O `OPENCODE_GO_EMBEDDING_MODEL` deve permanecer compatível com `text-embedding-3-small` para o fallback do OpenAI não misturar espaços vetoriais.

### 6.8 Saúde e segurança

- A idade é calculada a partir de `birthDate`.
- A FC máxima prevista usa a fórmula de Tanaka (`208 - 0,7 × idade`).
- Regras de distância por idade definem mínimo recomendado e necessidade de liberação médica.
- Ajustes de plano por idade reduzem volume, longão e número de estímulos fortes.
- O texto inclui disclaimer educativo e orientação para emergências (SAMU 192).

### 6.9 Balanço semanal

1. O atleta abre uma semana do plano (`/training-plan`); só a semana expandida de um plano do
   **plano vigente** (meta `active` mais recente e planos com aquele `goalId`) consulta o balanço.
   Semana fora do plano vigente não aparece na lista do plano e não exibe cartão.
2. `GET /weekly-reviews?weekStart=` responde sem esperar a IA: deriva o estado (`no_plan`,
   `not_started`, `waiting_anchor`, `pending`, `partial`, `final` ou `failed`) e devolve a revisão
   existente. Semana sem plano do plano vigente devolve `no_plan`, sem chamar a IA nem mostrar erro.
3. Com plano do plano vigente na semana, semana começada e **longão** (ou **prova**) concluído, a
   primeira leitura grava a revisão em `pending` e dispara o coach em background; a trava
   `weekly-review:attempt:<planId>` impede duas gerações simultâneas.
   `POST /weekly-reviews/generate` faz o mesmo pedido explícito desde o início da semana, antes da
   âncora; semana fora do plano vigente devolve `400 NO_PLAN`, sem chamar a IA.
4. O hash do insumo (plano, sessões, atividades da semana, meta, perfil, semanas seguintes e, com
   Consentimento de medidas corporais e registros, o snapshot de Medidas corporais: último valor
   por campo + até 20 registros recentes) atualiza a mesma revisão quando muda; duas leituras com o
   mesmo insumo não chamam a IA. Mudar uma Medida corporal muda o hash e faz uma revisão `partial`
   ser regerada na próxima leitura, sob o hash e a trava existentes, sem bloquear na IA; uma
   revisão `final` continua congelada; sem o snapshot, o hash dos casos existentes não muda. Ao
   terminar o domingo, a primeira leitura regenera uma vez para produzir o texto final (F13-T02,
   entregue). Na F12 (planejado), o hash inclui também o Check-in semanal da semana e o resumo das
   3 semanas completas anteriores usado pelo Alerta de excesso.
5. O backend calcula as métricas da semana a partir do banco (planejado contra realizado, longão,
   qualidade, pace, atividades extras e conquista) com a janela `[weekStart, weekEnd)`; o Volume
   planejado continua só de corrida. Na F12 (planejado), a visão e o contexto ganham o Volume de
   força (Séries concluídas), o Alerta de excesso recalculado e o Check-in semanal, com o Coach
   lendo corrida e força em dois eixos.
6. O coach devolve a leitura em pt-BR; o prompt do sistema recebe a mesma regra compartilhada de
   Medidas corporais do chat, sem diagnóstico/classificação por peso/IMC e com propostas apenas
   pelos mecanismos existentes e decisão do atleta (F13-T02, entregue). A revisão fica `partial`
   enquanto a semana está aberta e `final`, com `finalizedAt` e o retrato das atividades, depois do
   domingo; nesse estado o texto, as propostas e as decisões não mudam, mas uma atividade atrasada
   entra nas métricas com a nota em pt-BR.
7. Falha do coach deixa a revisão em `failed`, com mensagem em pt-BR e nova tentativa permitida
   depois da trava de 60 s.
8. Quando os dados da semana pedem outro rumo, o balanço propõe até 5 mudanças de sessão para as
   três semanas seguintes, com as sessões futuras numeradas no contexto; a semana avaliada e as
   semanas ou dias passados nunca recebem número. As propostas passam pela mesma validação do chat e
   são recusadas com os mesmos códigos, sem aparecer como aplicáveis. Na F12 (planejado), o teto de
   5 é compartilhado com Propostas de redução/remoção de Exercício em Treino de força de hoje ou do
   futuro não concluído; no Balanço parcial essas Propostas só nascem com Alerta de excesso ativo ou
   Check-in "Pesado"/"Muito pesado", e depois do balanço `final` não surgem Propostas novas de força
   no Balanço (as existentes continuam aplicáveis ou rejeitáveis).
9. Aplicar uma proposta de sessão reusa `PUT /training-plans/:planId/sessions/:sessionId` e, só
   depois do sucesso, registra a decisão `applied`; rejeitar registra `rejected` com motivo opcional.
   Na F12 (planejado), aplicar ou rejeitar uma Proposta de Treino de força é uma única chamada no
   servidor: ela revalida o treino contra o retrato da proposta, aplica a redução/remoção e grava a
   decisão na mesma transação, ou a resposta é erro em pt-BR sem alterar nada. O histórico de
   decisões é append-only e sobrevive à atualização das propostas; regenerar troca as propostas
   vigentes, não o que o atleta já decidiu.
10. O balanço não altera o plano: o texto, os números e as propostas são conteúdo derivado
    (ADR-0002); qualquer mudança de sessão continua exigindo a edição do atleta.
11. O dashboard consulta `GET /weekly-reviews/latest`: devolve a revisão da semana atual quando ela
    existe e o plano é do plano vigente, senão a de maior semana entre as revisões do plano vigente,
    junto do estado da semana atual. Revisões de planos fora do plano vigente são ignoradas e
    `currentWeek.hasPlan` reflete o plano vigente. O cartão abre `/training-plan?week=<weekStart>`
    já naquela semana, com o histórico visível quando ela é passada; quando a semana atual não tem
    plano vigente, mostra o caminho para criar ou gerar o plano, sem inventar balanço.
12. Excluir a meta encerra o plano inteiro e os balanços, propostas e decisões daquelas semanas; as
    rotas do plano e do balanço deixam de devolver esses dados e nenhuma geração em background recria
    revisão para plano removido. `GET /training-plans`, `GET /training-plans/current` e
    `GET /training-plans/by-week` só devolvem planos do plano vigente; planos órfãos já existentes
    ficam ocultos no banco, sem limpeza nem geração.

Sem agendador nem cron: o artefato nasce, é atualizado e finaliza na leitura ou no pedido explícito, e a resposta nunca bloqueia na IA.

### 6.10 Relato de desconforto e orientação (F06)

Os passos 1–3 estão entregues nas T01–T02, a redução de volume do passo 4 na T03, o congelamento da
progressão no passo 4 e a sessão de retorno nos passos 4–5 na T04–T06, e o acompanhamento no passo 6
na T05.

1. O atleta vê o **alerta de orientação** na sessão do plano e no detalhe da atividade: ao sentir dor
   ou desconforto, pare, não force e avise o coach.
2. A ação do alerta abre o coach com o relato pré-preenchido; o atleta conta o que sentiu e o coach
   faz as perguntas necessárias na própria conversa.
3. O backend classifica o relato em `emergency`, `professional` ou `self_care`, com dúvida sempre em
   `professional`. Emergência orienta parar e procurar atendimento; avaliação orienta procurar ajuda
   profissional antes de voltar a treinar; os dois não propõem mudança no plano.
4. Em `self_care`, o coach pode propor reduzir o volume de sessões futuras, congelar a progressão das
   duas semanas seguintes ou incluir uma **sessão de retorno** no próximo descanso. Cada proposta tem
   diff, motivo e chave; o atleta aplica ou rejeita e a decisão fica registrada.
5. Aplicar valida e executa no servidor na mesma chamada; a IA nunca aplica. O congelamento mantém as
   sessões e limita as duas semanas seguintes ao volume da semana do relato; a sessão de retorno vira
   um `recovery` de 3 km.
6. Quando a sessão de retorno é concluída, a primeira leitura da conversa ou do plano grava a pergunta
   fixa do coach sobre como o atleta se sentiu. A resposta fecha o relato e o coach recomenda retomar,
   ajustar de novo ou procurar ajuda profissional. Sem push e sem repetir a pergunta.
7. O relato é visível só para o atleta, não duplica o texto de saúde fora da conversa e é apagado em
   cascata com ela. A IA continua sem gravar plano (ADR-0002; HLD §9, item 7).

### 6.11 Avaliação do coach, Sessão de benchmark e Calibração do plano (F07)

1. Ao criar ou editar a Meta, o frontend pede a **Avaliação do coach** (prévia sem persistência) com
   as evidências recentes e as inconsistências determinísticas: Benchmark declarado >5% mais rápido
   que o equivalente de 3 km dos Melhores tempos recentes, tempo-alvo agressivo/improvável, maior
   corrida declarada >25% acima da demonstrada nos últimos 90 dias e dias de treino acima do padrão.
   O resumo em pt-BR usa a IA (`goal_assessment`) e cai no texto fixo com `coachAvailable=false` sem
   bloquear; a pessoa escolhe por inconsistência entre o valor conservador e manter o seu, e só
   então a Meta é salva/regenerada.
2. A geração usa Melhores tempos recentes extraídos das voltas (ou da corrida inteira sem voltas) nos
   últimos 90 dias no modelo VDOT/Daniels; Benchmark declarado não alimenta paces nem nível. Sem
   evidência recente, ou iniciante/novice com Benchmark inconsistente mantido, a semana 1 substitui
   a qualidade principal por uma **Sessão de benchmark** (`benchmark`: 2 km + 3 km fortes + 1,5 km,
   ajustada à idade), cujo volume total entra na semana.
3. Ao vincular a atividade da Sessão de benchmark, o backend extrai o trecho de 3 km (2,85–3,15 km em
   voltas contíguas ou atividade inteira) e atualiza o Benchmark verificado da Meta; sem trecho
   identificável, preserva o Benchmark anterior e orienta repetir registrando a volta de 3 km. Para
   Planos novos da F08, essa Sessão de benchmark acontece antes do Plano e a verificação dispara a
   geração automática do Plano (HLD §6.13).
4. Chat, Balanço semanal, revisão do plano e Insight por corrida compartilham o mesmo resumo rico
   das corridas recentes (FC, elevação, cadência, voltas, esforço relativo e Melhores tempos
   recentes). Ausência de dado é falta de evidência, e o coach questiona pedidos incompatíveis antes
   de propor mudança.
5. Após a semana 1 do Plano vigente (ou o Benchmark concluído) e com evidência suficiente — Benchmark
   concluído ou duas sessões concluídas —, a **Calibração do plano** nasce na leitura como proposta
   determinística (uma por plano da semana 1), atualiza enquanto a semana 1 está aberta com base no
   hash do insumo e fica `final` no domingo. Ela mostra paces, volume, longão e qualidade que mudam
   nas semanas seguintes; aplicar recalcula todo o restante futuro em transação (sem tocar semana 1,
   dias/semanas passados, sessões concluídas ou semanas congeladas do F06), preservando a data da
   Meta e a política de idade; rejeitar só registra o motivo. Nada muda sem a decisão do atleta.

### 6.12 Atalho flutuante e novidade do coach (F09)

1. O layout autenticado monta `CoachUpdatesProvider` e um avatar flutuante na parte baixa das
   páginas, exceto na tela do chat; o clique abre o chat existente. Em erro ao verificar novidade,
   o indicador não é exibido e o avatar continua navegando ao chat.
2. `GET /coach/updates` resolve o atleta pela sessão e responde `{ hasUnread }`. No primeiro acesso
   bem-sucedido (primeiro `GET` ou `POST`), o backend grava o corte em `users.coachShortcutStartedAt`
   e marca cada conteúdo visível daquele momento com a versão atual, para conteúdo anterior não
   nascer como novidade.
3. É candidato o **Balanço semanal** de plano do plano vigente com conteúdo gerado, e o **Insight**
   concluído com conteúdo. A versão do Balanço é a impressão digital do que está visível: marca de
   final, leitura, métricas recalculadas, propostas e nota de atividade atrasada — decisões do
   atleta, timestamps e estados intermediários não mudam a versão. Na F12 (planejado), a impressão
   digital inclui também o Alerta de excesso e o Check-in semanal visíveis no balanço. A do Insight
   é a impressão digital do conteúdo concluído. Mudar a versão ou aparecer conteúdo novo acende o
   indicador único.
4. O indicador some quando o atleta vê o conteúdo: `POST /coach/updates/seen` registra a versão dos
   itens renderizados na semana expandida do Plano, no detalhe da corrida ou no feed de insights.
   Abrir o chat pelo avatar, o cartão-resumo do Dashboard ou outro conteúdo não marca nada como
   visto.
5. O frontend reconsulta a novidade ao montar o layout, ao trocar de rota e ao recuperar foco ou
   visibilidade da janela; ao marcar conteúdo como visto, atualiza o indicador pela resposta do
   `POST` sem nova consulta. Não há cron, push nem notificação fora do produto, e o atalho não
   altera plano, propostas, Balanço ou Insight.

### 6.13 Sessão de benchmark antes do Plano (F08 — T01/T02/T03/T04 entregues)

1. O formulário de Meta nova/edição informa o dia da Sessão de benchmark e não pede tempo de 3 km
   declarado (F08-T01, entregue); o diálogo de regeneração explícita também pede o dia (`benchmarkDate`)
   com validação em pt-BR e recusa a ausência/data inválida sem criar sessão (F08-T03, entregue). A
   **Avaliação do coach** mantém as verificações de tempo-alvo, maior corrida declarada e dias de
   treino, sem a verificação de Benchmark declarado (F08-T01, entregue).
2. Ao confirmar, a Meta nova (`>= 12` anos) entra em espera (`pending_benchmark`), não recebe o Plano
   completo e a Sessão de benchmark é criada num plano pendente de uma sessão; as leituras de Plano
   devolvem só o pendente e a Meta/Plano anteriores ficam ocultos sem `supersededAt` (F08-T01,
   entregue). Editar a Meta em espera com dia novo remarca a mesma Meta/sessão sem duplicar (dia
   inalterado não revalida); editar Meta `active` ou regenerar inicia novo ciclo com `benchmarkDate`
   válido, marca os planos `plan` da mesma Meta como histórico `superseded` e não restaura o Plano
   anterior sozinho; excluir a Meta nova antes do teste remove só ela e o pendente, devolvendo a
   Meta/Plano anteriores como correntes/vigentes (F08-T03, entregue).
3. A Sessão de benchmark usa a composição da F07 (6,5 km na F08-T01, entregue; 4,5 km entre 12 e 13
   anos na F08-T04, entregue), sem pace prescrito, com orientação por esforço em pt-BR, e pode ser
   editada e pareada como as demais. O pareamento manual aceita qualquer Atividade de corrida a
   partir do momento em que a sessão foi gerada e recusa as anteriores com
   `ACTIVITY_BEFORE_BENCHMARK`; o automático segue o matcher sem aceitar anteriores (F08-T02,
   entregue).
4. Quando o pareamento identifica o trecho de 3 km, o Benchmark de 3 km verificado é gravado e o
   Plano completo é gerado automaticamente com a metodologia da F07, usando o Benchmark, os Melhores
   tempos recentes e o histórico recente; sem histórico recente usa o Benchmark e a base conservadora
   da F07. O Plano novo não contém Sessão de benchmark na semana 1; no sucesso remove o pendente,
   marca planos/Metas anteriores como `superseded` e deixa a Meta `active`; se a geração falhar,
   remove planos parciais, o teste continua concluído e a Meta fica em `plan_failed` para retry em
   `POST /goals/:id/retry` (F08-T02, entregue). O retry de `benchmark_failed` recria o plano pendente
   e volta a `pending_benchmark`, mantendo `benchmark_failed` em nova falha (F08-T03, entregue).
5. Abaixo de 12 anos a Sessão de benchmark não é criada: a Meta gera direto o Plano conservador,
   sem Benchmark verificado; entre 12 e 13 anos a sessão usa a composição reduzida (F08-T04,
   entregue).
6. A **Calibração do plano** de um Plano novo exige pelo menos duas sessões não-descanso concluídas
   na primeira semana; o teste feito antes do Plano não conta (F08-T04, entregue). Planos já
   existentes não mudam e não recebem benchmark retroativo.

### 6.14 Treino de força (F10 — T01–T04 entregues)

A F10-T01 entregou o backend do Treino de força: as tabelas `strength_workouts` e
`strength_workout_exercises`, o módulo `strength-workouts` e as nove rotas autenticadas de
`/strength-workouts` com validação, unique `(userId, date)`, colisão com `workoutId`, conclusão
manual, cópia independente, exclusão em cascata, histórico derivado e leituras
`findInDateRange`/`findForCoach`. A F10-T02 entregou a Aderência semanal contando os Treinos de
força da semana do Plano vigente, o contexto e o hash do Balanço semanal com `treinosDeForca`, o
contexto do chat com os treinos de 14 dias atrás a 14 dias à frente e os prompts do chat e de
`weekly_review` restritos a comentário em texto. A F10-T03 entregou o client HTTP, os tipos, a
preservação de `workoutId` no `ApiError`, a validação local em pt-BR, o item "Treinos de força" na
sidebar e as telas de lista, criação e detalhe com histórico, edição, conclusão, cópia e exclusão,
acessíveis sem Meta ou Plano vigente. A F10-T04 entregou o bloco compacto do Treino de força ao lado
da Sessão no dia do Plano (inclusive descanso), com "Ver treino" e leitura própria que falha sem
bloquear o Plano (aviso com "Tentar novamente"), e o rótulo "Aderência" no cartão do Balanço
semanal; os itens abaixo descrevem o comportamento completo da funcionalidade.

1. O **Treino de força** é uma entidade própria ligada a uma data do atleta (`YYYY-MM-DD` local),
   não à Sessão nem ao Plano (ADR-0007); existe sem Meta ou Plano vigente e cada data tem no máximo
   um Treino de força por atleta.
2. Sem Plano vigente — sem Meta, entre planos, aguardando Sessão de benchmark ou com plano
   pendente —, a área **Treinos de força** lista os treinos por data e permite criar, abrir, editar,
   copiar e excluir sem precisar de Meta.
3. A criação pede data (passada, hoje ou futura), nome e pelo menos um Exercício com nome livre,
   séries e repetições positivas e carga em kg maior ou igual a zero; escolher uma data que já tem
   treino leva ao treino existente, e criar ou copiar para data ocupada é recusado com o treino
   existente indicado.
4. A página do treino mostra nome, data, situação e exercícios; para cada exercício mostra até três
   últimos registros concluídos de outros treinos do atleta com o mesmo nome exato (data, séries,
   repetições, carga), usando os valores atuais dos treinos concluídos e excluindo o treino aberto.
5. O atleta conclui e desfaz a conclusão manualmente, sem Strava e sem pareamento com Atividade,
   edita exercícios antes ou depois de concluído (mantendo pelo menos um), copia um treino para
   outra data sem a situação de concluído e exclui qualquer treino com confirmação; as cópias são
   independentes.
6. Com Plano vigente, cada dia do Plano exibe a Sessão e, quando existe Treino de força naquela
   data, o treino ao lado, com a ação "Ver treino"; o Treino de força pode dividir o dia com
   qualquer Sessão, inclusive `rest`. Falha ao carregar os Treinos de força mostra aviso não
   bloqueante com "Tentar novamente" e mantém o Plano de corrida carregando e interativo.
7. Em semana do Plano vigente, o Treino de força conta na **Aderência semanal** do Balanço semanal
   (`plannedSessions`/`completedSessions`) como planejado e, quando concluído, como cumprido; a
   métrica é recalculada na leitura e a exclusão ou edição muda a conta sem treino. O texto do
   balanço `final` não é regerado, mas as métricas são recalculadas.
8. O chat do coach e o Balanço semanal recebem os Treinos de força do atleta — data, conclusão,
   nome, exercícios, séries, repetições e carga — no contexto: no chat, janela de 14 dias atrás a
   14 dias à frente da data atual; no Balanço semanal, os treinos da semana avaliada. O coach só
   comenta em texto e continua sem criar nem alterar Treino de força; Propostas de Treino de força
   só passam a existir na F12 (planejado), restritas a redução/remoção em treino existente de hoje
   ou do futuro não concluído e sempre aplicadas pelo atleta (ADR-0002 e ADR-0007).
9. **Analytics semanal**, **Próximo treino**, **Volume planejado**, **Alerta de saúde**, **Alerta
   de orientação** e **Política de idade** não mudam e não consideram Treino de força; o Dashboard
   só ganha o Alerta de excesso de treino e o cartão do Check-in semanal na F12 (planejado).

**Catálogo de exercícios no editor (F11-T03, entregue):** o editor compartilhado por criar
(`/strength-workouts/new`) e editar (`/strength-workouts/[id]`) passa a ter, em cada Exercício, a
ação "Buscar no catálogo" com o seletor na própria linha: campo "Buscar exercício", busca pelo
nome em pt-BR com debounce de 300 ms e descarte de resposta antiga, cards com imagem estática,
nome, atribuição, crédito do autor e licença do exercício e da imagem, estados de carregamento,
vazio e erro com "Tentar novamente", e "Usar nome livre". Escolher um card preenche apenas o nome
do Exercício e fecha o seletor, preservando séries, repetições, carga e o nome editável; o treino
salvo continua guardando só o nome, sem imagem ou atribuição no treino aberto, no detalhe, no
histórico ou na cópia, e falha do catálogo não bloqueia o formulário nem o salvamento. Não há
página de catálogo, item de sidebar, componente novo em `components/ui`, token novo, Server
Action, WebSocket ou SSE, e nenhuma regra do Treino de força ou das demais áreas muda.

### 6.15 Volume híbrido, Check-in semanal e Alerta de excesso (F12-T01, backend entregue; demais tarefas planejadas)

1. O volume de corrida e o **Volume de força** são lidos em **dois eixos** — quilômetros e
   **Séries** — sem conversão nem índice comum; o **Volume planejado** continua só de corrida e a
   **Aderência semanal** continua contando **Sessões** e **Treinos de força**.
2. O **Alerta de excesso de treino** é uma regra fixa e determinística recalculada na leitura, sem
   tabela própria, sem botão de dispensar e sem notificação fora do produto. Considera só o
   realizado concluído (Atividades de corrida e Treinos de força marcados como feitos); semana
   futura, treino não feito e planejado não disparam. Os critérios independentes são:
   - corrida com plano da semana do plano vigente: realizado passa do planejado em pelo menos 1 km
     **e** mais de 15%;
   - corrida sem plano vigente na semana: realizado passa da média das 3 semanas completas
     anteriores em pelo menos 1 km **e** mais de 15%, exigindo pelo menos 2 dessas semanas com
     corrida; sem base, não dispara;
   - Volume de força: Séries concluídas na semana passam de 120% da média das 3 semanas completas
     anteriores, exigindo pelo menos 2 dessas semanas com Treino de força concluído; sem base, não
     dispara;
   - frequência: corrida ou Treino de força concluído nos 7 dias da semana, ou em 6 dias
     consecutivos com pelo menos um Treino de força concluído na sequência.
3. Existe no máximo um alerta por semana, com todos os motivos; o Dashboard mostra o da semana
   atual só enquanto a condição valer, o **Balanço semanal** mostra o estado de cada semana do plano
   vigente, inclusive passadas, e o chat recebe o mesmo cálculo. Corrigir os dados (desmarcar ou
   excluir treino, por exemplo) faz o alerta sumir na próxima leitura.
4. O **Check-in semanal** é opcional, no máximo um por atleta e semana, com nível `leve`,
   `adequado`, `pesado` ou `muito_pesado` e nota livre curta; existe sem **Plano vigente**, aparece
   no Dashboard com histórico compacto das semanas congeladas e no **Balanço semanal** quando
   existe. Pode ser criado/editado até o fim do domingo local; depois fica congelado e legível.
   "Pesado"/"Muito pesado" não dispara alerta sozinho, mas entra na leitura do Coach e pode motivar
   Proposta; com excesso de volume, o alerta cita o check-in como fator agravante.
5. O chat recebe volume, alerta e Check-in da semana atual e das 3 semanas completas anteriores;
   o Balanço recebe a mesma janela terminando na semana avaliada. A regra compartilhada de prompt
   orienta o Coach a ler os dois eixos, nunca converter, usar o alerta determinístico e propor só
   pelos mecanismos existentes.
6. Na F12 (planejado), o Coach pode propor redução de Séries, repetições ou Carga ou remoção de
   Exercício em Treino de força existente de hoje ou do futuro ainda não concluído, no chat e no
   Balanço semanal, dividindo o teto de 5 Propostas com as de corrida. Aplicar ou rejeitar é uma
   decisão única no servidor; aplicar revalida o treino contra o retrato da proposta, aplica e
   registra a decisão na mesma transação. Se o treino foi editado, excluído, concluído ou a data
   passou, o Atleta vê o motivo em pt-BR e nada muda.
7. No Balanço semanal parcial, Propostas de Treino de força só nascem com Alerta de excesso ativo
   ou Check-in "Pesado"/"Muito pesado"; no `final` não surgem Propostas novas de força no Balanço,
   mas as existentes continuam aplicáveis ou rejeitáveis, e o chat segue podendo propor. O texto e
   as decisões existentes do Balanço `final` continuam congelados e append-only.
8. A **Política de idade**, o **Alerta de saúde**, o **Alerta de orientação**, o **Analytics
   semanal**, o **Próximo treino** e o **Volume planejado** não mudam e não consideram Treino de
   força; não há inferência clínica nem diagnóstico pelo Check-in semanal.

---

## 7. Modelo de dados (visão lógica)

```mermaid
erDiagram
  users ||--o{ activities : possui
  activities ||--o| insights : gera
  users ||--o{ goals : define
  goals ||--o{ milestones : contem
  users ||--o{ training_plans : possui
  goals ||--o{ training_plans : orienta
  training_plans ||--o{ training_sessions : contem
  training_plans ||--o| weekly_reviews : avalia
  training_plans ||--o| plan_calibrations : calibra
  activities ||--o| training_sessions : vincula
  users ||--o{ coach_conversations : conversa
  coach_conversations ||--o{ coach_messages : contem
  users ||--o{ discomfort_reports : registra
  coach_conversations ||--o{ discomfort_reports : contem
  training_sessions ||--o| discomfort_reports : retorno
  users ||--o{ coach_update_marks : marca
  users ||--o{ body_measurements : registra
  users ||--o{ health_conditions : declara
```

| Entidade | Papel | Chave |
|---|---|---|
| `users` | Atleta, tokens Strava, nascimento, consentimento de saúde e de medidas corporais, consentimento de condição de saúde (F14-T01, entregue) e corte do primeiro acesso ao atalho do coach (F09). | `id` UUID v7; `stravaId` único |
| `activities` | Corrida importada do Strava, incluindo voltas e embedding. | `id` UUID v7; `activityStravaId` único |
| `insights` | Insight da IA por atividade (1:1). | `activityId` único |
| `goals` | Meta ativa com distância, data, benchmark, preferências e, na F08-T01/T02/T03/T04 (entregues), dia da Sessão de benchmark (`benchmarkDate`), `benchmarkBeforePlan`, estado do ciclo e retry de `plan_failed`/`benchmark_failed`. | `id` UUID v7 |
| `milestones` | Marcos de 25%, 50% e 75% da meta. | `id` UUID v7 |
| `training_plans` | Plano de uma semana; na F08-T01/T02/T03/T04 (entregues), também o plano pendente de uma Sessão de benchmark (`kind = "benchmark"`) e a coluna `supersededAt` marcada no histórico no sucesso da geração/regeneração. | `id` UUID v7; `userId`, `goalId` |
| `training_sessions` | Sessão de um dia do plano. | `id` UUID v7; `planId`, `activityId` |
| `weekly_reviews` | Balanço semanal do coach para uma semana do plano. | `id` UUID v7; `planId` único; `userId`, `weekStart` |
| `plan_calibrations` | Calibração do plano proposta após a semana 1 (F07). | `id` UUID v7; `planId` único; `userId`, `weekStart` |
| `coach_conversations` | Conversa do coach. | `id` UUID v7 |
| `coach_messages` | Mensagens e propostas/rejeições da conversa; na F12 (planejado), guarda também as decisões de Propostas de Treino de força. | `id` UUID v7 |
| `discomfort_reports` | Relato de desconforto, risco, sessão de retorno e decisões; o texto fica nas mensagens. | `id` UUID v7; `userId`, `conversationId` |
| `coach_update_marks` (F09) | Última versão vista/baseline de cada Balanço semanal ou Insight do atleta. | `id` UUID v7; único `(userId, kind, contentId)` |
| `body_measurements` (F13-T01) | Medidas corporais do atleta por data (peso, altura e circunferências). | `id` UUID v7; único `(userId, date)` |
| `health_conditions` (F14-T01, entregue) | Condições de saúde declaradas pelo atleta (categoria da lista fechada e detalhe livre opcional), com índice por atleta e sem restrição única por categoria. | `id` UUID v7; `userId` |
| `exercise_catalog_items` (F11-T01, entregue) | Catálogo de exercícios como referência global sem dono: nome em pt-BR, atribuição/autor/licença do exercício e da imagem, imagem estática em `bytea`; não há vínculo persistente com Treino de força ou Exercício salvo. | `id` UUID v7; `sourceId` único |

Detalhes de colunas, índices e relações físicas estão no [LLD](./lld.md#4-modelo-de-dados).

---

## 8. Superfície da API

Prefixo global: `/api/v1`. Swagger em `/api-doc` fora de produção. Rate limit global: 60 requisições por 6 s (bloqueio de 5 s).

| Domínio | Endpoints |
|---|---|
| Auth | `GET /auth/strava/connect`, `GET /auth/strava/callback`, `GET /auth/me`, `POST /auth/logout` |
| Users | `GET /users/me`, `PATCH /users/me` |
| Body measurements (F13-T01) | `GET /body-measurements`, `PUT /body-measurements/:date`, `DELETE /body-measurements/:date`, `POST /body-measurements/consent`, `DELETE /body-measurements/consent` |
| Health conditions (F14-T01, entregue) | `GET /health-conditions`, `POST /health-conditions/consent`, `DELETE /health-conditions/consent`, `POST /health-conditions`, `PUT /health-conditions/:id`, `DELETE /health-conditions/:id` |
| Activities | `POST /activities`, `GET /activities`, `GET /activities/years`, `GET /activities/:id`, `GET /activities/:id/insight`, `POST /activities/:id/insight` |
| Training plans | `GET /training-plans/current`, `GET /training-plans`, `GET /training-plans/pattern`, `GET /training-plans/by-week`, `POST /training-plans/regenerate` (F08-T03/T04, entregue: recebe `benchmarkDate` para iniciar plano novo em espera e ignora o dia abaixo de 12 anos), `PUT /training-plans/:planId/sessions/batch`, `PUT /training-plans/:planId/sessions/:sessionId/activity`, `PUT /training-plans/:planId/sessions/:sessionId` |
| Goals | `GET /goals`, `GET /goals/:id`, `POST /goals`, `PUT /goals/:id`, `DELETE /goals/:id`, `POST /goals/assessment`, `POST /goals/:id/retry` (F08-T02/T03/T04, entregue para `plan_failed` e `benchmark_failed`, inclusive Plano conservador abaixo de 12 anos) |
| Insights | `GET /insights?limit=` |
| Analytics | `GET /analytics/weekly` |
| Achievements | `GET /achievements` |
| Health | `GET /health/alerts`, `GET /health/policy?distanceKm=` |
| Strength workouts (F10-T01, entregue) | `GET /strength-workouts`, `GET /strength-workouts/by-date?date=`, `GET /strength-workouts/:id`, `POST /strength-workouts`, `PUT /strength-workouts/:id`, `POST /strength-workouts/:id/complete`, `POST /strength-workouts/:id/uncomplete`, `POST /strength-workouts/:id/copy`, `DELETE /strength-workouts/:id` |
| Exercise catalog (F11-T01, entregue) | `GET /exercise-catalog?q=`, `GET /exercise-catalog/:id/image` |
| Health guidance (F06) | `GET /health-guidance/reports?conversationId=`, `POST /health-guidance/reports/:reportId/proposals/:proposalKey/decision` (entregues na T03); `GET /health-guidance/reports/active` (entregue na T05) |
| Weekly reviews | `GET /weekly-reviews?weekStart=`, `GET /weekly-reviews/latest`, `POST /weekly-reviews/generate`, `POST /weekly-reviews/:reviewId/proposals/:proposalKey/decision` |
| Plan calibration (F07) | `GET /training-plans/calibration`, `POST /training-plans/calibration/retry`, `POST /training-plans/calibration/:calibrationId/decision` |
| Training volume (F12-T01, entregue) | `GET /training-volume/weekly?weekStart=`, `GET /weekly-checkins`, `PUT /weekly-checkins/:weekStart` |
| Coach | `GET /coach/chat`, `POST /coach/chat`, `DELETE /coach/chat`, `POST /coach/chat/stream`, `POST /coach/messages/:messageId/proposals/:proposalKey/decision` (F12, planejado) |
| Coach updates (F09) | `GET /coach/updates`, `POST /coach/updates/seen` |
| Strava | `POST /strava/resync`, `GET /strava/webhook`, `POST /strava/webhook`, `GET /strava/subscription`, `POST /strava/subscription`, `DELETE /strava/subscription` |

> Rotas de webhook são públicas por natureza, mas validadas por token. As demais rotas autenticadas usam a sessão e escopam por usuário; exceção justificada é a consulta ao catálogo global `exercise_catalog_items` (F11-T01, entregue), autenticada e sem filtro por `userId` porque a tabela não tem dado pessoal.

---

## 9. Invariantes arquiteturais

Estas regras não podem ser violadas sem atualização explícita deste HLD e do LLD:

1. **Escopo por usuário**: nenhum endpoint autenticado pode retornar ou alterar dados de outro usuário.
2. **Sessão**: `AuthSessionService.resolveUserId(req)` é a única porta de resolução do usuário autenticado.
3. **Dia único no plano**: cada semana tem no máximo uma sessão por dia; mudanças em lote são transacionais e rejeitam colisões.
4. **Descanso**: sessões `rest` nunca são marcadas como concluídas e têm distância/pace zerados.
5. **Próximo treino**: ignora `rest`, usa `dayOrder` (Seg=0 … Dom=6) e busca a semana seguinte se necessário.
6. **Semana atual**: `analytics/weekly` considera segunda a domingo no horário local.
7. **IA não aplica mudanças**: propostas só viram alteração após validação e ação do atleta. "Mudança de plano" é alterar distância, pace, dia, tipo ou conclusão de uma sessão; anotação gerada por IA (foco do plano, notas e dicas do coach) é conteúdo derivado e não conta como mudança — ver [ADR-0002](./adr/0002-ai-annotations-are-not-plan-changes.md). A Calibração do plano também só altera sessões depois de aplicada pelo atleta (F07).
8. **Segurança por idade**: limites de distância, volume e qualidade são aplicados no servidor.
9. **Contrato de API**: banco/API em `snake_case`; frontend tipado em `camelCase`.
10. **IDs**: novas entidades usam UUID v7 gerado no `@BeforeInsert`.
11. **Treino de força separado da Sessão** (F10-T01, backend entregue): cada data tem no máximo um Treino de
    força por atleta; ele não é Sessão nem Atividade, pode dividir o dia com qualquer Sessão
    inclusive `rest`, é concluído manualmente e não altera Analytics semanal, Próximo treino,
    Volume planejado, alertas de saúde/orientação nem Política de idade. Na F12 (planejado), a IA
    pode propor redução/remoção em Treino de força existente de hoje ou futuro não concluído, sem
    criar, aumentar nem aplicar sozinha.
12. **Volume cruzado e alerta derivados** (F12, planejado): corrida e força são lidos em dois eixos
    sem conversão; o Alerta de excesso de treino é recalculado na leitura, não persiste, não tem
    dispensa e não altera Plano, Treino de força, Política de idade nem Alerta de saúde; o
    Check-in semanal é opcional, um por semana/atleta e congelado depois do domingo local.

---

## 10. Requisitos não funcionais

### Segurança

- Cookies `httpOnly`, `secure` em produção e `sameSite` adequado.
- CORS com `credentials: true` limitado a `FRONTEND_URL`.
- Rate limiting global com `@nestjs/throttler`.
- Validação de entrada com `whitelist` e `forbidNonWhitelisted`.
- Nenhum endpoint autenticado sem filtro de usuário, exceto a referência global sem dado pessoal `exercise_catalog_items`, autenticada e sem `userId` (F11-T01, entregue).
- Token Strava cacheado no Redis e renovado com lock para evitar corrida.

### Desempenho

- Paginação de atividades.
- Limites de contexto: 20 mensagens de histórico, 10 atividades recentes, 3 planos futuros, 5 propostas e, no chat, Treinos de força de 14 dias atrás a 14 dias à frente da data atual (F10-T02, entregue; no máximo 29 pela unicidade por data). O Balanço semanal usa só os Treinos de força da semana avaliada (no máximo 7). Na F12 (planejado), o contexto de volume e Check-in cobre a semana atual/avaliada e as 3 semanas completas anteriores (no máximo 4 semanas) e as propostas de força do chat se limitam aos treinos de hoje até +14 dias (no máximo 15), compartilhando o teto de 5 propostas com as de corrida.
- Timeouts de IA: 45 s (plano e balanço semanal), 30 s (insight), 60 s (coach), 20 s (pareamento), 20 s (classificação do relato de desconforto, F06) e 20 s (resumo da Avaliação do coach, F07).
- A primeira chamada com o fornecedor principal fora paga o timeout antes da troca; dentro do cooldown, as chamadas começam no segundo fornecedor (DeepSeek) e seguem para o OpenAI se ele falhar.
- Teto de tokens de saída por tarefa: 300 (pareamento e classificação do relato de desconforto, F06), 500 (resumo da Avaliação do coach, F07), 700 (genérico), 900 (insight), 1.400 (coach), 2.000 (análise de plano e balanço semanal).
- O relato de desconforto (F06) faz duas chamadas por mensagem de saúde: a classificação de risco (`premium`, 300 tokens) e a resposta do coach; não há orçamento por atleta.
- Índices únicos em `activities.activityStravaId`, `users.stravaId`, `insights.activityId`, `(userId, date)` em `strength_workouts` (F10-T01, entregue), `sourceId` em `exercise_catalog_items` (F11-T01, entregue) e `(userId, weekStart)` em `weekly_checkins` (F12, planejado). A busca do catálogo não carrega `imageData`; a imagem é lida em rota separada.

### Confiabilidade

- Fila Redis com deduplicação, retentativas e lista de falhas.
- Worker interno do webhook com lock de processamento por instância.
- Operações em lote de sessões usando transação.
- IA com cadeia de fornecedores automática (OpenCode Go → DeepSeek → OpenAI) e volta ao principal depois do cooldown; o estado vive no Redis e a leitura/escrita dele degrada sem derrubar a IA. Embeddings seguem a mesma ideia em porta própria: OpenCode Go primeiro, OpenAI de fallback.

### Observabilidade

- Logs via `console.error`/`console.warn` em falhas de IA, fila e Strava.
- Uso de tokens das chamadas de IA é registrado em `console.info` (`[ai] task=... tier=... model=... provider=... usage=...`), com o fornecedor que atendeu.
- **Lacuna:** não há métricas, tracing ou logging estruturado, nem orçamento/limite de gasto por usuário.

### CI/CD

- GitHub Actions por repositório:
  - `veltra-frontend`: `.github/workflows/frontend-ci.yml` executa `npm ci`, `npx tsc --noEmit` e `npm run build` em Node 20.
  - `veltra-backend`: `.github/workflows/backend-ci.yml` executa `npm ci`, lint incremental dos arquivos TS alterados, `npm run build` e Jest (ignorando as 3 suítes de DI conhecidas) em Node 20.
- Pipelines rodam em runner efêmero, sem `npm run dev` e sem os containers locais do usuário.
- O deploy/CD automático ainda depende da definição do alvo de hospedagem e de migrations; produção não pode usar `DB_SYNCHRONIZE=1`.

### UX

- Páginas client-side com estados de carregamento, vazio e erro.
- Textos em pt-BR.
- Design system com tokens semânticos.

---

## 11. Limitações e dívidas conhecidas

| Item | Situação atual |
|---|---|
| Gráficos de Análises | Distância semanal, evolução de ritmo e zonas de FC usam dados estáticos de demonstração; apenas a elevação total é calculada das atividades. |
| Busca semântica | O embedding só é gerado no cadastro manual da atividade (`POST /activities`); importações via webhook/resync usam `upsert` e não geram embedding. Não há endpoint de busca por similaridade. |
| Dimensão do embedding | O modelo `text-embedding-3-small` gera 1536 dimensões; a entidade declara `vector` com `length: 1563` (inconsistência a revisar). |
| Fornecedor alternativo de IA | O OpenCode Go atende texto e embeddings como principal; o DeepSeek atende texto como segundo quando o OpenCode Go está fora ou sem saldo, e o OpenAI é o último fornecedor de texto (com roteamento cheap/premium) e de embeddings (mesmo `text-embedding-3-small`); a volta ao principal é automática depois do cooldown. A qualidade dos fornecedores alternativos é melhor-esforço, sem métrica. |
| Testes do backend | Três suítes têm falha pré-existente de DI: `auth.service.spec`, `auth.controller.spec`, `users.service.spec`. `insights.service.spec` já passa. |
| Lint do frontend | Não há configuração de ESLint; `npm run lint` (`next lint`) fica interativo. |
| Lint do backend | O baseline tem erros pré-existentes; o CI faz lint apenas dos arquivos TS alterados. |
| CD/deploy | CI existe, mas o deploy automático ainda depende do alvo de hospedagem e de migrations. |
| Migrations | O projeto não possui migrations versionadas; produção não deve usar `DB_SYNCHRONIZE=1`. |
| Multiusuário/equipe | Não suportado. |
| Outros esportes | Apenas `Run`/`TrailRun`/`VirtualRun` são considerados em fluxos de corrida; o restante é ignorado/removido. |
| Consentimento de saúde | É armazenado e exibido, mas as políticas de idade são aplicadas independentemente do consentimento. |
| Medidas corporais (F13-T01, backend entregue) | `body_measurements` e `users.bodyMeasurementsConsentAt` não têm migration versionada; desenvolvimento depende do `synchronize` e produção continua dependente da lacuna de migrations. O consentimento de medidas é separado do de saúde e não muda por `PATCH /users/me`; revogar apaga as medidas e o instante na mesma transação. Positividade e “ao menos um valor” são validados no service/DTO, sem `CHECK`; valores de medidas não são logados. O snapshot interno para o coach traz o último valor por campo e até 20 registros recentes. O backend tem spec unitário do service (controller fino sem spec próprio); a integração no chat/Balanço entrou na F13-T02 e a área no Perfil na F13-T03 (entregue). |
| Condições de saúde (F14-T01, backend entregue) | `health_conditions` e `users.healthConditionConsentAt` nascem sem migration versionada (desenvolvimento depende do `synchronize`; produção continua dependente da lacuna de migrations). O consentimento de condição é próprio, separado do de saúde e do de medidas, e não muda por `PATCH /users/me`; revogar limpa o instante e apaga todas as condições do atleta na mesma transação. Categoria fechada e detalhe (até 500 caracteres, `trim`) são validados no service/DTO, sem `CHECK`; valores de categoria/detalhe não são logados. O snapshot interno traz condições (categoria, rótulo, detalhe) e restrição efetiva; a lista fechada, a restrição combinada e o snapshot são cobertos pelo spec unitário do service (controller fino sem spec próprio), e as mutações respondem `planAdjustment: null` nesta entrega. O ajuste do Plano, a interface e o contexto do coach seguem nas tarefas 02–07. |
| Medidas corporais no coach (F13-T02, entregue) | O chat (`POST /coach/chat` e `POST /coach/chat/stream`) e o Balanço semanal recebem o snapshot de Medidas corporais (último valor por campo + até 20 registros recentes) somente com consentimento e registros; o bloco entra no contexto do chat e `bodyMeasurements` no contexto e no hash de insumo do Balanço, cobrindo exatamente o snapshot enviado. Sem snapshot, o bloco é omitido e o hash existente não muda. A regra compartilhada `BODY_MEASUREMENTS_RULES` entra nos prompts de `coach_reply` e `weekly_review` (sem inventar/estimar composição, sem diagnóstico/classificação por peso/IMC, sem prescrever tratamento, propostas só pelos mecanismos existentes e ação do atleta). Nenhuma tarefa, tier, timeout, teto de tokens, fornecedor, porta de IA, tipo de proposta ou mudança em `ProposalValidationService` é criada; medidas não alteram plano, política de idade, alertas de saúde, analytics, aderência, conquistas, insights nem `coach-updates`. Mudar uma medida pode acionar uma regeração `partial` do Balanço uma vez por insumo, sem orçamento por atleta. |
| Medidas corporais no Perfil (F13-T03, entregue) | A área **Medidas corporais** vive em `components/ui/body-measurements-card.tsx` e é montada em `/profile`, sem página, item de sidebar, Server Action, WebSocket ou SSE novo; ela busca a visão em `useEffect` com flag `active` e isola carregamento e erro do restante do Perfil, que continua utilizável. Sem consentimento mostra o texto de referência e a ação de aceitar; com consentimento mostra o formulário por data (máximo hoje, seis campos em kg/cm e escolher data registrada carrega os valores), o último valor de cada medida e o histórico por data decrescente, com edição e exclusão confirmadas em `alert-dialog` e revogação confirmada que volta ao estado sem consentimento. Erro ao salvar mantém os valores digitados e exibe a mensagem do servidor em pt-BR (ou fallback fixo); a interface lê somente a visão da sessão atual e não guarda medidas em cache persistente. Datas e números usam `lib/format.ts`, com data de calendário local. A prova é `npx tsc --noEmit` e o roteiro manual da spec §8.3, sem runner de frontend novo. |
| Balanço semanal | Nasce, atualiza e finaliza na leitura ou no pedido explícito, sem cron; abrir várias semanas elegíveis paga uma chamada premium por semana, limitada pelo hash de insumo e pela trava de 60 s. A finalização depende da primeira leitura depois do domingo, e a atividade que chega antes dela entra no retrato final sem a nota de atraso. |
| Relato de desconforto (F06) | A classificação de risco (T02) é feita por IA, sem revisão humana; a lista clínica dos sinais ainda será validada por profissional de saúde e a dúvida cai em `professional`. O congelamento (T06) preserva `race` e os pisos podem deixar o volume acima da base. O histórico do relato é apagado junto com a conversa, e não há notificação fora do produto. |
| Avaliação, benchmark e Calibração (F07) | A Avaliação do coach é uma prévia sem persistência; o resumo usa IA com timeout de 20 s e cai no texto fixo sem bloquear. O resultado do benchmark depende de voltas (`laps`) ou de atividade inteira com ~3 km; abaixo de 12 anos a política de idade impede a Sessão de benchmark. A Calibração nasce/atualiza/finaliza na leitura (sem cron), preserva semanas congeladas do F06 e só altera sessões futuras; planos antigos não mudam e não recebem benchmark retroativo. Novas colunas/entidade seguem sem migration versionada. |
| Atalho do coach (F09) | O indicador é atualizado na navegação, no foco/visibilidade da janela e pela resposta de marcar visto; não há polling nem push, então conteúdo gerado em background aparece na próxima atualização. A primeira leitura bem-sucedida define o corte do que já existia; recalcular versões dos balanços do plano vigente e insights concluídos custa consultas proporcionais ao histórico do plano a cada verificação. Marcar visto usa a versão vigente no servidor, sem token de versão vindo da tela. A nova entidade/coluna segue sem migration versionada. |
| Treino de força (F10-T01/T02/T03/T04, entregues) | O Treino de força tem data local em `YYYY-MM-DD`, um por data/atleta e existe sem Plano vigente; nome do exercício é livre (o catálogo fica na F11) e a Carga é uniforme por exercício (sem séries distintas, RPE/RIR, 1RM ou gráfico). O histórico mostra até três registros concluídos de mesmo nome exato, excluindo o treino aberto, e usa os valores atuais. A F10-T01 entregou as tabelas `strength_workouts`/`strength_workout_exercises`, o módulo `strength-workouts` e as nove rotas autenticadas com validação, colisão com `workoutId`, conclusão manual, cópia independente, exclusão em cascata, histórico derivado e leituras para Balanço/chat; a F10-T02 entregou a Aderência semanal (só semanas do Plano vigente, `final` sem regerar texto) e o contexto do coach (janela de 14 dias atrás/depois, só comentário em texto); a F10-T03 entregou o client, os tipos, a validação local em pt-BR e as telas de lista, criação e detalhe com item na sidebar; a F10-T04 entregou o bloco compacto do Treino de força no dia do Plano (inclusive descanso) com "Ver treino", falha não bloqueante com "Tentar novamente" e o rótulo "Aderência" no `weekly-review-card`. Volume cruzado, Check-in e alerta de excesso entram na F12 (planejado). Entidade e tabelas novas seguem sem migration versionada. |
| Volume híbrido e Check-in (F12-T01, backend entregue; demais tarefas planejadas) | O módulo `training-volume` lê corrida (km) e Volume de força (Séries) em dois eixos e recalcula o Alerta de excesso na leitura, sem tabela de alerta; `weekly_checkins` guarda no máximo um check-in por atleta/semana, editável até o domingo local e congelado depois. A F12-T01 entregou o módulo, a tabela, as três rotas autenticadas, a regra pura do alerta com agravante de Check-in, o congelamento/histórico e o spec novo do service, sem migration versionada. O Dashboard recebe alerta e cartão do check-in com histórico; o Balanço semanal e o chat recebem volume, alerta e check-in da janela de 4 semanas; Propostas de redução/remoção em Treino de força compartilham o teto de 5 com as de corrida e são aplicadas atomicamente na decisão (Balanço parcial com alerta ou check-in pesado; `final` sem novas propostas de força) — esses itens seguem planejados nas tarefas 02–05. Seguem sem migration versionada, com fuso local do servidor e custo de leitura proporcional à janela limitada de 4 semanas. |
| Benchmark antes do Plano (F08 — T01/T02/T03/T04 entregues) | Na F08-T01/T02/T03, a Meta criada em `pending_benchmark` não tem Plano vigente; a sessão vive num plano pendente de uma única sessão e a criação valida o dia, persiste `benchmark_failed` na falha do plano pendente e lê só o pendente sob a trava `plan-cycle:attempt:<goalId>`. O pareamento aceita corrida a partir da criação do plano pendente (recusa anterior com `ACTIVITY_BEFORE_BENCHMARK`), a verificação do trecho de 3 km dispara a geração automática do Plano completo sem benchmark na semana 1, o sucesso remove o pendente e marca planos/Metas anteriores como `superseded`, a falha remove parciais e deixa `plan_failed` para `POST /goals/:id/retry`; a edição/remarcação mantém a mesma sessão sem duplicar, o novo ciclo por edição/regeneração preserva o Plano anterior como histórico e o retry de `benchmark_failed` recria o pendente; excluir a Meta nova em espera restaura a anterior. A F08-T04 entregou a exceção abaixo de 12 anos (`benchmarkDate` opcional/ignorado, Plano conservador direto via fallback do nível e política de idade, sem Melhores tempos recentes nem Benchmark verificado, com `plan_failed`/retry), a composição de 4,5 km entre 12 e 13 anos no plano pendente e a Calibração de plano novo exigindo duas sessões não-descanso concluídas na semana 1, sem contar o teste pré-Plano e com texto ajustado; planos antigos e Metas legadas não mudam e não recebem benchmark retroativo. As colunas novas seguem sem migration versionada. |

---

## 12. Manutenção deste documento

- O HLD descreve **intenção arquitetural e fluxos de alto nível**.
- O LLD descreve **implementação, algoritmos, contratos e detalhes de código**.
- Mudanças que afetem arquitetura, modelo de dados, API pública ou invariantes devem atualizar **HLD e LLD na mesma tarefa**.
- Use os comandos `/hld` e `/lld` para revisar/atualizar os documentos a partir do código.
- O agente deve tratar estes documentos como contrato: se precisar divergir, atualize-os e explique o motivo.

---

## 13. Referências

- [LLD — Low-Level Design](./lld.md)
- [README do frontend](../veltra-frontend/README.md)
- [README do backend](../veltra-backend/README.md)
- [AGENTS.md](../AGENTS.md)
