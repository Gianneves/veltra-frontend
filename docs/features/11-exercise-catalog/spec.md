# Spec — Exercise catalog

> **Status:** pronto
> **Funcionalidade:** `F11`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0008](../../adr/0008-exercise-catalog-from-wger.md),
> [ADR-0009](../../adr/0009-exercise-keeps-only-name.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir o **Catálogo de exercícios** como referência curada e compartilhada do Veltra, com busca
pelo nome em pt-BR, imagem estática e atribuição, crédito do autor e licença por exercício e por
imagem, servido pelo próprio backend sem chamada a serviço externo em tempo de execução. O catálogo
aparece no fluxo de criar e editar o **Treino de força**, permitindo escolher um **Exercício** do
catálogo ou seguir com nome livre; o exercício salvo guarda só o nome, sem vínculo persistente com
o catálogo (ADR-0009), e nenhuma regra do **Treino de força**, do **Coach**, da **Aderência
semanal** ou das demais áreas muda. O comportamento de produto está no [PRD](./prd.md) §3 e §5; este
documento decide contrato, persistência, curadoria, interface e pontos de teste, registrando o delta
sobre `LLD §8.18 — Treino de força` e `HLD §6.14 — Treino de força`, que continuam donos das regras
do treino.

O que já existe continua dono do seu comportamento: **Treino de força** e histórico seguem
`LLD §8.18 — Treino de força`; **Coach** e **Balanço semanal** mantêm o contexto de
`LLD §11.3 — Contexto enviado à IA` e `LLD §11.9 — Balanço semanal`; **Analytics semanal** segue
`LLD §14 — Analytics`; auth segue `LLD §5 — Auth, sessão e usuários`; o client e as páginas seguem
`LLD §17 — Frontend`. Nenhuma regra de corrida, de idade, de saúde, de adesão ou de IA muda.

---

## 2. Decisões de implementação

### 2.1 O catálogo é uma referência global no banco, carregada por manifesto curado

O catálogo vive na tabela nova `exercise_catalog_items` (UUID v7 pelo `LLD §19.2 — Nova entidade`,
sem `userId` e sem FK para **Treino de força** ou **Exercício**), com nome em pt-BR, atribuição,
crédito do autor e licença do exercício e da imagem, mais a imagem estática em `bytea` e o
`content_type`. A curadoria é feita por um manifesto versionado no backend (JSON + arquivos de
imagem) e um script de importação sincroniza o manifesto no banco em transação; o atleta não cria,
edita, exclui nem envia exercícios ou imagens, e não há painel administrativo (PRD §3 fluxo 6, §6;
ADR-0008).

O backend não chama o wger nem outro serviço em tempo de execução: o conteúdo curado é importado
antes, com atribuição e licença registradas por entrada e por imagem, e a API serve o que está no
banco (ADR-0008; `LLD §19.2 — Nova entidade`). A imagem aceita é estática, em PNG, JPEG ou WebP;
GIF, vídeo e animação ficam fora do catálogo (PRD §5 critério 6; ADR-0008).

O manifesto carrega a curadoria inicial mínima do PRD: pelo menos 21 exercícios, cobrindo os sete
grupos (peito, costas, pernas, ombros, bíceps, tríceps e core) com pelo menos três exercícios por
grupo; cada entrada tem nome em pt-BR, imagem estática e licença atribuível (PRD §5 critério 16;
ADR-0008). Os detalhes de colunas, sincronização e validação estão em §4 e §5. O script é uma
ferramenta de operação, não uma rota nem um worker: não roda no bootstrap da API.

Origem: PRD §1, §3 fluxos 4 e 6, §5 critérios 6, 7, 10, 16 e 17; `ADR-0008`; `HLD §2`; `HLD §7`;
`LLD §4.1`; `LLD §4.2`; `LLD §19.2`.

### 2.2 O Exercício salvo continua guardando só o nome

Escolher um item do catálogo só transporta o nome para o campo do **Exercício** no **Treino de
força**. Não há coluna, FK, relação nem cópia de imagem ou atribuição em
`strength_workout_exercises`/`strength_workouts`; a seleção preenche o mesmo nome livre que o atleta
poderia digitar, e séries, repetições e **Carga** continuam sendo informadas por ele (ADR-0009; PRD
§3 fluxo 2, §5 critérios 3–5; `LLD §8.18 — Treino de força`).

Por isso, remover, renomear ou trocar a imagem de uma entrada na curadoria não altera **Treinos de
força** já salvos nem o histórico; a mudança vale só para buscas e seleções futuras. Nome livre
igual ao nome de um item do catálogo gera o mesmo texto salvo e o mesmo histórico por nome exato
após trim; nome parecido com diferença de acento, maiúscula ou espaço continua separado, como na
`F10`, sem associação automática (ADR-0009; PRD §5 critérios 11 e 17; `LLD §8.18`). O treino aberto,
o detalhe e o histórico continuam sem exibir imagem nem atribuição do catálogo (ADR-0009; PRD §3
fluxo 2).

Origem: PRD §3 fluxos 2, 3 e 6, §5 critérios 3, 4, 5, 11 e 17; `ADR-0009`; `HLD §9`, item 11;
`LLD §8.18`.

### 2.3 Rotas autenticadas, busca tolerante e imagem binária

As rotas novas são do módulo `exercise-catalog`, autenticadas por
`AuthSessionService.resolveUserId(req)` e registradas em `HLD §8 — Superfície da API` (seguindo
`LLD §19.1 — Novo endpoint autenticado`):

- `GET /exercise-catalog?q=` busca por trecho do nome, sem diferenciar maiúsculas nem acentos,
  ordenando por nome em pt-BR;
- `GET /exercise-catalog/:id/image` devolve a imagem estática da entrada com o `Content-Type`
  gravado no banco.

O catálogo não tem dado de usuário: a query não filtra por `userId`, e essa é a única exceção
justificada à regra de escopo do backend (comentário no código explicando que a tabela é referência
global, sem dado pessoal). A autenticação continua obrigatória nas duas rotas, então o catálogo é a
mesma referência para todos os atletas e nenhum dado de outro atleta é retornado (PRD §3 fluxo 8,
§5 critério 14; `HLD §9`, itens 1 e 2; `.opencode/rules/backend.md`). A imagem é buscada pelo
`<img>` com o cookie de sessão, como o restante do app usa `credentials: "include"`.

A busca exige `q` não vazio após trim; ausência/blank devolve `400 INVALID_CATALOG_QUERY`. Busca sem
correspondência devolve `[]` (`200`), que a interface mostra como estado vazio em pt-BR. A busca não
tem paginação, filtro por grupo muscular, equipamento ou categoria — o escopo é busca pelo nome
(PRD §5 critério 1, §6). A entrada inexistente ou malformada na rota de imagem devolve
`404 EXERCISE_CATALOG_NOT_FOUND`.

Origem: PRD §3 fluxos 1, 4, 5 e 8, §5 critérios 1, 2, 7, 8, 9 e 14; `HLD §8`; `HLD §9`, itens 1, 2
e 9; `LLD §19.1`; `.opencode/rules/backend.md`.

### 2.4 A busca aparece por Exercício no editor compartilhado do Treino de força

No editor de exercícios compartilhado por criar (`/strength-workouts/new`) e editar
(`/strength-workouts/[id]`), cada linha de **Exercício** ganha a ação "Buscar no catálogo". Ela
abre, na própria linha, um seletor com o campo "Buscar exercício", os resultados em cards com
imagem estática, nome, atribuição, crédito do autor e licença do exercício e da imagem, os estados
de carregamento, resultado vazio e erro com "Tentar novamente", e a alternativa "Usar nome livre".
Escolher um card preenche o nome daquela linha e fecha o seletor; séries, repetições e carga já
preenchidas permanecem, e o nome livre continua editável no mesmo campo (PRD §3 fluxos 1–5, §5
critérios 1–9).

O seletor vive em `src/components/exercise-catalog-picker.tsx`, fora de `components/ui`, ao lado do
editor compartilhado `components/strength-workout-exercises-editor.tsx` (mesmo padrão da `F10-T03`),
sem token novo, sem componente novo em `ui`, sem página nova, sem item de sidebar e sem Server
Action, WebSocket ou SSE (`LLD §17.1`, `§17.3`, `§17.5`, `§17.6`; `docs/design-system.md`). Não há
área própria de consulta ao catálogo fora do fluxo do **Treino de força** (PRD §3 fluxo 1, §6). A
falha do catálogo não bloqueia o formulário nem o salvar: o atleta continua podendo salvar o
exercício com nome livre (PRD §3 fluxo 5, §5 critérios 8, 9 e 15).

Origem: PRD §3 fluxos 1–5, §5 critérios 1–9 e 15; `LLD §17.1`; `LLD §17.3`; `LLD §17.5`;
`LLD §17.6`; `docs/design-system.md`.

### 2.5 O ponto de teste é único no service do backend

Confirmado com o usuário: a lógica nova fica em `ExerciseCatalogService`, coberta por um único spec
novo (`exercise-catalog.service.spec.ts`) com repositório dublado, sem Postgres, Redis ou runner de
frontend. O controller fica fino (resolve sessão, valida DTO e delega), sem spec próprio. O
manifesto, o script de importação e a interface são provados por execução/roteiro manual e
`npx tsc --noEmit`, seguindo `.opencode/rules/tests.md` e `LLD §18 — Verificação, scripts e testes`.
O detalhe está em §8.

Origem: `.opencode/rules/tests.md`; `LLD §18`; `LLD §18.3`; PRD §5.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
| --- | --- | --- | --- |
| `src/exercise-catalog/entities/exercise-catalog-item.entity.ts` | planejada | Nova entidade `exercise_catalog_items`, UUID v7 no `@BeforeInsert`, sem `userId`/FK, único em `sourceId`, imagem em `bytea` com `content_type`. | `§4.1`, `§4.2`, `§19.2` |
| `src/exercise-catalog/exercise-catalog.service.ts` | planejada | Busca tolerante a caixa/acento por trecho do nome, ordenada em pt-BR, validação de `q` (`400 INVALID_CATALOG_QUERY`), leitura dos campos de atribuição/licença e busca da imagem binária (`404 EXERCISE_CATALOG_NOT_FOUND`); não filtra por usuário (referência global). | `§8.19` (nova subseção a registrar), `§19.1` |
| `src/exercise-catalog/exercise-catalog.controller.ts` e DTO de busca | planejada | Duas rotas `GET /exercise-catalog?q=` e `GET /exercise-catalog/:id/image`; sessão por `AuthSessionService.resolveUserId(req)`; imagem devolvida com o `Content-Type` do banco. | `§8.19`, `§19.1` |
| `src/exercise-catalog/exercise-catalog.module.ts` | planejada | Registra entidade, controller e service; importa `SessionModule` (não `AuthModule`); exporta o service se necessário. | `§3.2`, `§19.2` |
| `src/exercise-catalog/exercise-catalog.service.spec.ts` | planejada | Único ponto de teste novo (service com repositório dublado). | `§18.3` |
| `src/app.module.ts` | existe | Importa `ExerciseCatalogModule`. | `§3.2` |
| `scripts/import-exercise-catalog.ts` e script npm `exercise-catalog:import` | planejada | Lê o manifesto curado e as imagens, valida campos/cobertura/miniatura estática e sincroniza em transação por `sourceId`, inserindo, atualizando e removendo entradas ausentes. | `§8.19` (novo), `§19.2`, `HLD §2`, `ADR-0008` |
| `data/exercise-catalog/manifest.json` e `data/exercise-catalog/images/*` | planejada | Manifesto inicial com ≥21 exercícios nos sete grupos (≥3 por grupo), nome pt-BR, imagem estática PNG/JPEG/WebP e atribuição/autor/licença de exercício e imagem. | `HLD §2`, `ADR-0008`; PRD §5 critério 16 |
| `src/strength-workouts/**`, `src/weekly-reviews/**`, `src/coach/**`, `src/ai/**`, `src/analytics/**`, `src/health/**`, `src/insights/**`, `src/achievements/**`, `src/goals/**`, `src/training-plans/**` | existem | Sem mudança de regra: o **Exercício** salvo continua só com nome; Coach/Balanço/Analytics/Aderência/alertas/Política de idade não leem o catálogo. | `§8.18`, `§11.3`, `§11.9`, `§14`, `§13` |

O módulo `exercise-catalog` não depende de `AiModule`, Redis, Strava ou de `strength-workouts`; o
script de importação é fora do runtime da API e não é rota pública nem worker.

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
| --- | --- | --- | --- |
| `src/lib/api/exercise-catalog.ts` | planejada | Client REST: `searchExerciseCatalog(query)` chama `GET /exercise-catalog?q=` pelo `api` existente e propaga `ApiError`; `exerciseCatalogImageUrl(id)` monta a URL da imagem a partir da base do client. | `§17.3`, `§8.19` |
| `src/lib/api/client.ts` | existe | Expõe a base URL do client para montar a URL da imagem (sem mudar o tratamento de erro/`camelCase`). | `§17.3` |
| `src/lib/api/types.ts` | existe | Novo tipo `ExerciseCatalogItem` (`id`, `name`, `attribution`, `author`, `license`, `imageAttribution`, `imageAuthor`, `imageLicense`) derivado do contrato. | `§17.3` |
| `src/components/exercise-catalog-picker.tsx` | planejada | Seletor por linha: campo "Buscar exercício", busca com debounce, estados de carregamento/vazio/erro/resultado, cards com imagem/nome/atribuição/autor/licença, "Tentar novamente", "Usar nome livre" e callback de seleção do nome. | `§17.1`, `§17.5`, `§17.6`, `§8.19` |
| `src/components/strength-workout-exercises-editor.tsx` | existe | Cada linha de exercício ganha a ação "Buscar no catálogo" que abre o seletor; escolher preenche o nome da linha via `onChange(index, "name", name)`; o nome livre continua editável. | `§17.6`, `§8.18` |
| `src/app/(authenticated)/strength-workouts/new/page.tsx` e `src/app/(authenticated)/strength-workouts/[id]/page.tsx` | existem | Sem mudança de página: ambos já usam o editor compartilhado; o detalhe fora de edição continua sem imagem nem atribuição. | `§17.1`, `§17.6` |
| `src/app/(authenticated)/strength-workouts/page.tsx`, `src/components/sidebar.tsx`, `src/components/ui/**` | existem | Sem mudança: não há página de catálogo, item de sidebar, componente novo em `ui` nem token novo. | `§17.1`, `§17.5`, `§19.3` |
| `dashboard`, `analytics`, `activities`, `activities/[id]`, `training-plan`, `goal`, `profile`, `coach/chat`, `coach/insights` | existem | Sem mudança de tela; nenhuma passa a buscar ou exibir o catálogo. | `§17.6`, `§14` |

Não há Server Action, WebSocket, SSE, cron, biblioteca nova ou runner de testes de frontend.

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`; a entidade
nova segue `LLD §19.2 — Nova entidade` (UUID v7 em `@BeforeInsert`, sem `CHECK` onde a regra é
validada no serviço/script).

### 4.1 `exercise_catalog_items` (nova)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `id` | uuid PK | UUID v7 gerado no `@BeforeInsert`. |
| `sourceId` | varchar | Identificador estável da entrada na curadoria (ex.: ID do exercício no wger); índice único. É a chave do upsert do script: renomear ou trocar imagem preserva o `id`. |
| `name` | varchar | Nome em pt-BR exibido na busca e gravado no **Exercício** ao escolher; não vazio após trim. |
| `attribution` | varchar | Atribuição do exercício (fonte); não vazia. |
| `author` | varchar | Crédito do autor do exercício; não vazio. |
| `license` | varchar | Licença do exercício (ex.: CC-BY-SA 3.0); não vazia. |
| `imageAttribution` | varchar | Atribuição da imagem estática; não vazia. |
| `imageAuthor` | varchar | Crédito do autor da imagem; não vazio. |
| `imageLicense` | varchar | Licença da imagem; não vazia. |
| `imageData` | bytea | Conteúdo binário da imagem estática; não nulo; marcado para não ser carregado na busca (`select: false` ou equivalente) para a listagem não trafegar bytes. |
| `imageContentType` | varchar | `image/png`, `image/jpeg` ou `image/webp`; não nulo. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índice: único em `sourceId` (`UQ_exercise_catalog_items_source_id`). Sem `userId`, sem FK para
`users`, `strength_workouts` ou `strength_workout_exercises`: o catálogo é referência global e não
tem relação persistente com o **Exercício** salvo (ADR-0009). Sem coluna de grupo muscular,
equipamento ou categoria: a busca é só pelo nome e não há filtro no escopo (PRD §5 critério 1,
§6). O grupo muscular existe apenas no manifesto de curadoria para validar a cobertura inicial
(§4.2).

O `sourceId` é único e a curadoria é sincronizada por ele: entradas presentes no manifesto são
inseridas/atualizadas (nome, atribuições, licenças, imagem e `content_type`), entradas ausentes são
removidas, e entradas mantidas preservam `id`. Remover ou renomear uma entrada não altera
`strength_workout_exercises` nem o histórico, porque não há FK nem cópia de dados do catálogo no
treino (ADR-0009; PRD §5 critério 17; `LLD §8.18`).

### 4.2 Manifesto curado e imagens

O manifesto versionado fica em `veltra-backend/data/exercise-catalog/manifest.json`, com as imagens
em `veltra-backend/data/exercise-catalog/images/`. Cada entrada declara:

```
{
  "sourceId": "123",
  "name": "Supino reto",
  "muscleGroup": "chest",
  "attribution": "...",
  "author": "...",
  "license": "...",
  "imageFile": "images/supino-reto.png",
  "imageAttribution": "...",
  "imageAuthor": "...",
  "imageLicense": "..."
}
```

`muscleGroup` usa os valores `chest`, `back`, `legs`, `shoulders`, `biceps`, `triceps` e `core`,
correspondentes a peito, costas, pernas, ombros, bíceps, tríceps e core do PRD §5 critério 16. O
manifesto é validado antes de qualquer escrita: todos os campos obrigatórios não vazios, `sourceId`
e `name` únicos, imagem existente e estática em PNG/JPEG/WebP (sem GIF, vídeo ou animação), pelo
menos 21 entradas e pelo menos três por grupo nos sete grupos. Falha de validação encerra o script
com erro sem alterar o banco. A escrita é transacional (upsert por `sourceId`, remoção das entradas
ausentes) e erro no meio não deixa catálogo parcial (PRD §5 critérios 6, 7, 16 e 17; ADR-0008).

A curadoria inicial usa o subconjunto curado do wger (ADR-0008), com nome em pt-BR e atribuição,
autor e licença registrados por exercício e por imagem, conforme os termos CC-BY-SA. O conteúdo
exato das entradas é trabalho da curadoria; o script não substitui a revisão de licença.

### 4.3 Sem migration

Nenhuma tabela ou coluna recebe migration versionada nesta entrega; desenvolvimento continua
dependendo de `synchronize` e produção da solução de migrations (`HLD §10`, `LLD §20`). A
funcionalidade convive com a lacuna e não a resolve.

---

## 5. Interfaces

As rotas abaixo são autenticadas, resolvem o usuário por `AuthSessionService.resolveUserId(req)` e
entram em `HLD §8 — Superfície da API`; o módulo segue `LLD §19.1 — Novo endpoint autenticado`.
Não há evento WebSocket, SSE, Server Action, cron ou integração externa em tempo de execução. O
script de importação é uma ferramenta de linha de comando, não uma rota.

### 5.1 Rotas REST do Catálogo de exercícios

| Rota | Corpo/query | Resposta | Regras |
| --- | --- | --- | --- |
| `GET /exercise-catalog?q=` | `q` (string, obrigatória) | Lista de itens do catálogo em `snake_case`; `[]` se não houver correspondência. | Sessão obrigatória; `q` vazio após trim → `400 INVALID_CATALOG_QUERY`; busca por trecho sem diferenciar caixa/acento, ordenada por nome em pt-BR; todos os correspondentes; não filtra por `userId` (catálogo global sem dado pessoal). |
| `GET /exercise-catalog/:id/image` | — | Binário da imagem estática com `Content-Type` (`image/png`, `image/jpeg` ou `image/webp`). | Sessão obrigatória; `id` malformado ou inexistente (ou sem imagem) → `404 EXERCISE_CATALOG_NOT_FOUND`; sem filtro por `userId` (mesma justificativa). |

Forma lógica do item (API em `snake_case`, client converte para `camelCase` pelo `LLD §17.3 —
Client HTTP`):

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

O binário da imagem não entra no JSON da busca; a URL é montada pelo frontend a partir de
`id`/base do client (`GET /exercise-catalog/:id/image`). Não há rota de criar, editar, excluir,
enviar imagem, listar grupos, filtrar ou paginar: a única escrita no catálogo é o script de
importação.

Erros (mensagens em pt-BR; `BadRequestException({ code, message, ... })`/`NotFoundException`
conforme `LLD §2 — Convenções transversais` e `.opencode/rules/backend.md`):

| Código/status | Quando | Campo extra |
| --- | --- | --- |
| `401` | Sem sessão válida (`AuthSessionService.resolveUserId`). | — |
| `400 INVALID_CATALOG_QUERY` | `q` ausente, vazio ou só espaços após trim. | — |
| `404 EXERCISE_CATALOG_NOT_FOUND` | `id` malformado, inexistente ou entrada sem imagem. | — |

O `ValidationPipe` global (`whitelist`/`forbidNonWhitelisted`) rejeita query/rota fora do DTO. O
controller é fino, não tem spec próprio e apenas resolve a sessão, valida o DTO e delega ao
service.

### 5.2 Client HTTP e fluxo de seleção no frontend

- `src/lib/api/exercise-catalog.ts`: `searchExerciseCatalog(query)` chama
  `GET /exercise-catalog?q=` com `encodeURIComponent` e devolve `ExerciseCatalogItem[]`,
  propagando `ApiError` para o seletor tratar o estado de erro; `exerciseCatalogImageUrl(id)`
  devolve a URL absoluta da imagem a partir da base do client, codificando `id`.
- `src/components/exercise-catalog-picker.tsx`: componente visual do seletor por linha, usado pelo
  editor `components/strength-workout-exercises-editor.tsx` nas telas de criação e edição. O campo
  "Buscar exercício" dispara a busca após o atleta digitar (debounce de 300 ms), apenas com termo
  não vazio; respostas antigas são descartadas por flag/sequência para não sobrescrever a busca
  atual; erro mantém o último termo para "Tentar novamente". Escolher um card chama o callback com
  o `name` do item e fecha o seletor; "Usar nome livre" fecha o seletor e mantém o nome livre no
  campo. O seletor não altera séries, repetições, carga, data, nome do treino nem o salvamento.
- Textos de referência (PRD §5 "Textos de referência", redação pode ser ajustada sem mudar o
  sentido): campo "Buscar exercício"; vazio "Nenhum exercício encontrado no catálogo."; alternativa
  "Usar nome livre"; carregamento "Carregando catálogo de exercícios…"; erro "Não foi possível
  carregar o catálogo de exercícios. Tente novamente."; botão "Tentar novamente". A ação que abre o
  seletor pode ser "Buscar no catálogo".
- O seletor usa apenas tokens `surface-*`/`on-surface*`/`primary*`/`error*` e os componentes
  existentes (`Button`, `PerformanceCard`, `DataDisplay`/`StatItem` quando couberem), sem cor
  literal e sem token novo (`LLD §17.5`; `docs/design-system.md`). A imagem tem `alt` em pt-BR
  (ou vazio quando decorativa, mantendo o nome como texto); falha ao carregar a imagem não impede
  o card de mostrar nome e atribuição nem de selecionar.

---

## 6. Estados e regras

### 6.1 Regras do catálogo e da busca

- **Referência global e somente leitura para o atleta.** A tabela não tem dono; todos os atletas
  autenticados veem o mesmo conteúdo. O atleta não cria, edita, exclui nem envia exercícios ou
  imagens; não há rota de escrita nem painel administrativo (PRD §3 fluxo 6, §5 critério 10,
  §6; ADR-0008; `HLD §9`, itens 1 e 2).
- **Busca.** `q` é obrigatório e não vazio após trim (`400 INVALID_CATALOG_QUERY`); a comparação
  normaliza caixa e acentos (por exemplo, `normalize("NFD")` removendo diacríticos + minúsculas) e
  procura o termo em qualquer parte do nome; nomes são ordenados em pt-BR; todos os correspondentes
  são devolvidos (`[]` quando nenhum). Não há busca semântica, filtro por grupo/equipamento ou
  paginação (PRD §5 critérios 1 e 2, §6; `HLD §9`, item 9).
- **Imagem.** Toda entrada importada tem imagem estática PNG/JPEG/WebP (`imageData` +
  `imageContentType`); GIF, vídeo e animação são recusados na importação. A rota de imagem devolve
  os bytes com o `Content-Type` gravado e exige sessão; `id` malformado/inexistente → `404`
  (PRD §5 critérios 6 e 7; ADR-0008).
- **Curadoria e sincronização.** O script valida o manifesto antes de escrever e sincroniza em
  transação por `sourceId`: insere novas, atualiza existentes (inclusive imagem/atribuição) e
  remove as ausentes; falha não deixa catálogo parcial. Renomear/remover/trocar imagem vale só
  para buscas e seleções futuras e não altera **Treinos de força** salvos (PRD §5 critérios 10,
  16 e 17; ADR-0008; ADR-0009).
- **Seleção e nome livre.** Escolher um item grava apenas o `name` do catálogo no campo do
  **Exercício** e mantém séries, repetições e carga; o nome livre é salvo como digitado e pode ser
  usado a qualquer momento, sem exigir escolher um resultado. Nome livre igual ao nome do catálogo
  coincide pela regra de nome exato após trim do histórico; nome parecido com diferença de
  acento/maiúscula/espaço continua separado; não há associação automática nem sugestão após salvar
  (PRD §3 fluxos 2, 3 e 6, §5 critérios 3, 4, 5 e 11; ADR-0009; `LLD §8.18`).
- **Sem vínculo com o treino.** Não há FK, cópia de imagem/atribuição nem exibição de imagem ou
  licença no treino aberto, no detalhe, no histórico ou na cópia; a área **Treinos de força** e o
  diálogo de copiar/excluir continuam como na `F10` (ADR-0009; PRD §5 critério 3; `LLD §8.18`).
- **Falha do catálogo não impede salvar.** Carregamento, vazio e erro do seletor são isolados do
  formulário; o atleta pode fechar com "Usar nome livre", salvar o **Exercício** e tentar de novo
  quando quiser (PRD §3 fluxo 5, §5 critérios 8, 9 e 15).
- **Nada mais muda.** **Treino de força** (um por data, conclusão manual, cópia, exclusão,
  histórico de até três registros concluídos de nome exato), **Aderência semanal**,
  **Analytics semanal**, **Próximo treino**, **Volume planejado**, **Alerta de saúde**,
  **Alerta de orientação**, **Política de idade**, **Dashboard** e **Coach** permanecem como
  estão; o **Coach** continua recebendo os **Treinos de força** pelos nomes dos exercícios, sem
  imagens do catálogo, e sem criar, alterar ou propor **Treino de força** (PRD §3 fluxo 7, §5
  critérios 12 e 13; ADR-0007; `LLD §8.18`, `§11.3`, `§11.9`, `§14`, `§13`).

### 6.2 Estados da interface (sem máquina de estados persistida)

O catálogo não tem estado persistido de ciclo de vida; a curadoria substitui/remove entradas
inteiras. A tabela abaixo registra apenas os estados de tela do seletor:

| Estado | Quando | O que aparece |
| --- | --- | --- |
| Fechado / inicial | Antes de abrir ou com o campo de busca vazio | Ação "Buscar no catálogo" na linha; ao abrir, campo "Buscar exercício" e nenhuma busca disparada. |
| Carregando | Requisição de busca em andamento para o termo atual | "Carregando catálogo de exercícios…". |
| Resultado | Busca retornou ao menos um item | Cards com imagem estática, nome, atribuição, crédito do autor e licença do exercício e da imagem; o card é acionável para selecionar. |
| Vazio | Busca retornou `[]` | "Nenhum exercício encontrado no catálogo." + "Usar nome livre"; o formulário segue salvável. |
| Erro | Falha de rede/HTTP na busca | "Não foi possível carregar o catálogo de exercícios. Tente novamente." + "Tentar novamente" + "Usar nome livre"; o formulário segue salvável. |

### 6.3 Invariantes do `HLD §9` tocadas

| Invariante | Como a funcionalidade a respeita |
| --- | --- |
| 1 — Escopo por usuário | O catálogo é referência global sem dado de usuário; **Treinos de força**, exercícios e histórico continuam filtrados por `userId` e nenhum dado de outro atleta é retornado ou alterado. |
| 2 — Sessão | As duas rotas novas resolvem o usuário por `AuthSessionService.resolveUserId(req)`; imagem e busca exigem sessão. |
| 7 — IA não aplica | Nenhuma regra de IA é criada; o Coach continua recebendo só nomes dos exercícios e não ganha imagens, atribuição ou escrita de Treino de força. |
| 9 — Contrato de API | Rotas novas em `HLD §8` e `LLD`; API em `snake_case`, client converte para `camelCase`. |
| 10 — IDs | `exercise_catalog_items` usa UUID v7 gerado no `@BeforeInsert`. |
| 11 — Treino de força separado da Sessão | O catálogo só preenche o nome do **Exercício**; o Treino de força continua entidade própria, um por data/atleta, com as mesmas regras e sem vínculo persistente com o catálogo. |

As invariantes 3 (dia único), 4 (descanso), 5 (próximo treino), 6 (semana atual) e 8 (segurança por
idade) não são tocadas: nenhuma regra de corrida, plano ou saúde é alterada.

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` seguem o
molde da skill `to-tasks`; esta seção registra a decomposição proposta. Tarefas numeradas na ordem
de dependência; o número não muda depois de atribuído.

| Nº | Tarefa | Resultado entregável | Depende de |
| --- | --- | --- | --- |
| `01` | [`exercise-catalog-backend`](./tasks/01-exercise-catalog-backend/task.md) | Entidade `exercise_catalog_items`, módulo `exercise-catalog`, rotas autenticadas `GET /exercise-catalog?q=` e `GET /exercise-catalog/:id/image` com busca tolerante e `INVALID_CATALOG_QUERY`/`EXERCISE_CATALOG_NOT_FOUND`, script `exercise-catalog:import` com validação de manifesto e sincronização transacional, spec único do service e registro no `AppModule`. | — |
| `02` | [`exercise-catalog-curation`](./tasks/02-exercise-catalog-curation/task.md) | Manifesto curado inicial com pelo menos 21 exercícios nos sete grupos (≥3 por grupo), imagens estáticas PNG/JPEG/WebP, atribuição/autor/licença de exercício e imagem, e importação executada validando a cobertura e a busca real. | `01` |
| `03` | [`exercise-catalog-picker`](./tasks/03-exercise-catalog-picker/task.md) | Client/tipos do catálogo, seletor por linha no editor compartilhado de criar/editar **Treino de força** com os estados de carregamento/vazio/erro, cards com imagem e atribuição/licença, "Usar nome livre" e preenchimento só do nome; `npx tsc --noEmit` e roteiro manual. | `01`, `02` |

**Ondas.** 1: `01`. 2: `02`. 3: `03`.

**Decisões compartilhadas.** `01` é dona do contrato das rotas, dos códigos de erro, do formato do
item, da coluna `sourceId` e do esquema/validação do manifesto; `02` consome o esquema do manifesto
e a execução do script, sem mudar o contrato; `03` consome o contrato de `01` (busca, campos de
atribuição/licença e URL da imagem) e depende de `02` para o roteiro manual com o catálogo inicial
real.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmado com o usuário: um único ponto de teste novo no backend, sem Postgres, Redis, OpenAI ou
runner de frontend; o script e a interface ficam com execução/roteiro manual e `npx tsc --noEmit`.

| Ponto | Spec | Prova |
| --- | --- | --- |
| `ExerciseCatalogService` | `src/exercise-catalog/exercise-catalog.service.spec.ts` (novo) | Busca por trecho sem caixa/acento, trim, ordem em pt-BR, todos os correspondentes, `q` vazio/blank → `INVALID_CATALOG_QUERY`, sem correspondência → `[]`, campos de atribuição/autor/licença do exercício e da imagem sem binário na busca; imagem por id válido (bytes + content type) e id malformado/inexistente → `EXERCISE_CATALOG_NOT_FOUND`; ausência de filtro por usuário (referência global). |
| Script `exercise-catalog:import` | sem spec próprio | Execução manual com manifesto válido (importa/atualiza/remove por `sourceId`, sem duplicar) e inválido (falha sem escrita parcial); verificação por API de que a curadoria inicial tem ≥21 itens e ≥3 por grupo. |
| Frontend | sem runner (`LLD §18.3`) | `npx tsc --noEmit` e roteiro manual de §8.3. |

Controller de `exercise-catalog`: sem spec próprio (fino, só resolve sessão, valida DTO e delega),
verificado por `npm run build`, `npx eslint` nos arquivos TS alterados e roteiro manual. Testes de
integração/e2e com Postgres e Redis não rodam no CI padrão (`LLD §18.4`); a lógica é coberta pelo
dublê e o que depende de HTTP/interface pelo roteiro manual.

### 8.2 Cenários de unidade obrigatórios

- Buscar `supino` encontra `Supino reto` (e qualquer nome que contenha o trecho), sem diferenciar
  maiúscula/minúscula nem acento (ex.: `triceps` encontra `Tríceps testa`); o termo é trimado e a
  busca compara só o trecho do nome.
- Busca ordena os resultados por nome em pt-BR; retorna todos os correspondentes e `[]` quando
  nenhum nome contém o termo.
- `q` ausente, vazio ou só espaços lança `400 INVALID_CATALOG_QUERY`; `q` válido com acento ou
  caixa alternativa funciona.
- O item retornado traz `id`, `name`, `attribution`, `author`, `license`, `imageAttribution`,
  `imageAuthor`, `imageLicense`; a busca não carrega nem devolve `imageData`/`imageContentType`.
- Imagem por `id` de entrada existente devolve os bytes e o `content_type` (`image/png`,
  `image/jpeg` ou `image/webp`); `id` malformado, inexistente ou entrada sem imagem lança
  `404 EXERCISE_CATALOG_NOT_FOUND`.
- As operações do service não recebem nem filtram por `userId`: o mesmo catálogo atende a qualquer
  atleta autenticado, sem alterar nem retornar dado de usuário.

### 8.3 Roteiro manual (frontend, importação e integração)

1. Sem **Meta** ou **Plano vigente**, abrir `/strength-workouts/new`; com **Plano vigente**,
   abrir a edição de um treino em `/strength-workouts/[id]`. Cada linha de **Exercício** mostra a
   ação "Buscar no catálogo"; abrir mostra o campo "Buscar exercício" na própria linha, sem nova
   página, item de sidebar ou modal.
2. Digitar um nome em pt-BR (com e sem acento, maiúscula/minúscula): aparece "Carregando catálogo
   de exercícios…" e depois cards com imagem estática, nome, atribuição, crédito do autor e
   licença do exercício e da imagem. A imagem carrega pela rota autenticada do backend.
3. Digitar um termo sem correspondência mostra "Nenhum exercício encontrado no catálogo." e "Usar
   nome livre"; salvar o treino com o nome livre digitado funciona.
4. Bloquear a rota de busca (ou derrubar a rede): aparece "Não foi possível carregar o catálogo de
   exercícios. Tente novamente." com "Tentar novamente" e "Usar nome livre"; o restante do
   formulário continua utilizável, o erro não apaga os campos e salvar com nome livre funciona;
   reabrir a busca/acionar "Tentar novamente" refaz a busca.
5. Preencher séries, repetições e carga em uma linha e escolher um card: o nome do exercício é
   preenchido com o nome do catálogo, os outros valores permanecem, o seletor fecha e o campo de
   nome continua editável; salvar grava só o nome. Reabrir o treino mostra o nome sem imagem nem
   atribuição; o histórico "Últimos registros" usa o mesmo nome exato.
6. Montar um treino com mais de um exercício misturando escolhas do catálogo e nomes livres; não é
   obrigatório escolher um card. Salvar um nome livre igual ao nome do catálogo gera o mesmo texto
   salvo e o mesmo histórico; nome com diferença de acento/maiúscula fica separado.
7. Rodar `npm run exercise-catalog:import` com o manifesto inicial: validar que a busca e a imagem
   encontram pelo menos 21 exercícios nos sete grupos e pelo menos três por grupo, com nome em
   pt-BR, imagem estática e atribuição/licença; confirmar que GIF ou campo obrigatório ausente faz o
   script falhar sem alterar o banco.
8. Com um treino já salvo, editar o manifesto para renomear um item, trocar a imagem de outro e
   remover um terceiro; rodar o script e buscar de novo: os três treinos salvos mantêm o nome e o
   histórico gravados; buscas futuras refletem apenas o novo catálogo.
9. Chamar `GET /exercise-catalog?q=` sem sessão (401), com `q` vazio (400
   `INVALID_CATALOG_QUERY`), e `GET /exercise-catalog/:id/image` com id inválido (404
   `EXERCISE_CATALOG_NOT_FOUND`); confirmar que não existe rota de escrita do catálogo.
10. Com duas contas de atleta, confirmar que o catálogo é o mesmo para as duas e que treinos,
    exercícios e histórico de uma não aparecem na outra.
11. Confirmar que **Dashboard**, **Próximo treino**, **Analytics semanal**, **Aderência semanal**,
    **Volume planejado**, **Alertas de saúde e de orientação**, **Política de idade** e o **Coach**
    (que continua recebendo só nomes, sem imagens do catálogo) não mudam com exercícios escolhidos
    do catálogo.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
| --- | --- |
| 1, 2 | Spec do service (busca) + roteiro 1 e 2; seletor apenas no fluxo do Treino de força, sem página/sidebar nova. |
| 3, 4, 5 | Spec do backend e ADR-0009 (sem vínculo); roteiro 5 e 6. |
| 6, 7 | Validação de imagem PNG/JPEG/WebP no import + campos de atribuição/licença no service; roteiro 2 e 7. |
| 8, 9 | Spec do service (`q` vazio/erro e lista vazia) + estados do seletor; roteiro 3 e 4. |
| 10 | Ausência de rotas de escrita e painel; roteiro 7, 8 e 9. |
| 11 | Sem mudança em `strength-workouts`; histórico segue `LLD §8.18`; roteiro 5 e 6. |
| 12, 13 | Nenhum módulo de Coach/Analytics/Health/Aderência alterado; roteiro 11. |
| 14 | Rotas autenticadas sem filtro por `userId` em tabela global + treinos escopados; roteiro 9 e 10. |
| 15 | Estados de carregamento/vazio/erro e erro de salvar preservando campos; roteiro 4 e `npx tsc --noEmit`. |
| 16, 17 | Validação do manifesto (≥21, ≥3 por grupo, campos completos) + script transacional + upsert por `sourceId`; roteiro 7 e 8. |

---

## 9. Riscos e questões em aberto

### Riscos

- **Curadoria e licenças.** O catálogo depende de curadoria humana de exercícios e imagens do wger
  com atribuição, autor e licença corretos por exercício e por imagem (ADR-0008). O script valida
  presença dos campos e formato estático, mas não valida a exatidão jurídica do texto; licença ou
  crédito incorretos são risco de conteúdo, não de contrato.
- **Imagens em `bytea`.** Guardar as imagens no banco simplifica a operação e evita servir arquivo
  estático em produção, mas aumenta o tamanho das linhas e o banco é a fonte única; a busca exclui
  os bytes e a rota de imagem é separada. O subconjunto curado é pequeno; um catálogo muito maior
  pediria paginação/cache, hoje fora do escopo.
- **Busca sem paginação.** `GET /exercise-catalog?q=` devolve todos os correspondentes; com o
  subconjunto curado inicial (mínimo 21, pequeno) o volume é baixo. O escopo não prevê filtros,
  paginação ou busca semântica (PRD §6).
- **Imagem autenticada e cookie.** O `<img>` depende do cookie de sessão; em produção o app já usa
  `sameSite=none`/`secure` para chamadas cross-site, e o componente precisa suportar falha de
  imagem sem quebrar o card. Sessão expirada na busca ou na imagem leva aos estados de erro/vazio
  do seletor, sem bloquear o nome livre.
- **Sem migration.** A tabela `exercise_catalog_items` depende de `synchronize` em desenvolvimento;
  produção continua bloqueada pela lacuna de migrations (`LLD §20`). O script assume a tabela já
  criada pelo schema/synchronize.
- **Sem runner de frontend.** A interface e o roteiro de seleção/erro são provados por
  `npx tsc --noEmit` e roteiro manual; nenhum teste automatizado de UI é introduzido (`LLD §18.3`).
- **Conteúdo inicial exige curadoria manual.** Alcançar os mínimos dos sete grupos e as imagens
  estáticas licenciadas é trabalho de curadoria; o script falha se o manifesto não cumprir a
  cobertura, então a entrega da `02` depende de o operador/dev montar o manifesto inicial.

### Questões em aberto

- [ ] **Limite/paginação da busca** caso o catálogo cresça muito além do subconjunto inicial:
      hoje a busca retorna todos os correspondentes, sem paginação. Não trava a entrega atual;
      o PRD não pede paginação.
- [ ] **Redação final de atribuição/crédito/licença por exercício e imagem** na curadoria inicial
      (fonte, URL de origem, texto de credit) pode ser definida pelo operador no manifesto sem
      mudar o contrato, desde que os seis campos fiquem preenchidos. Não trava a implementação.
- [ ] **Metas numéricas do product brief** continuam no [product brief](../../product-brief.md) e
      não travam esta entrega.

Não há decisão de implementação em aberto: armazenamento em banco com manifesto + script de
importação, rotas autenticadas com busca tolerante e imagem binária, seletor por linha no editor
compartilhado e ponto de teste único no service foram confirmados com o usuário.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: `exercise_catalog_items` sem migration versionada; desenvolvimento
  depende de `synchronize`.
- **Testes e lint** — convive: um spec novo no service; baseline de 3 suítes de DI conhecidas
  inalterado; frontend sem runner, com `npx tsc --noEmit` e roteiro manual.
- **Sem busca semântica / embedding** — convive: a busca do catálogo é textual por nome, sem
  embeddings nem endpoint de similaridade.
- **Observabilidade** — sem mudança: o catálogo não tem dado pessoal, não loga imagem nem dado
  sensível; não há métrica/tracing novo.
- **Custo de IA / propostas / balanço semanal / fuso do atleta / índice único de dia** — não são
  alterados: nenhuma chamada de IA, nenhuma proposta, nenhum balanço ou regra de data é criada ou
  mudada; a funcionalidade só preenche o nome do **Exercício**.
- **Sem índice único de dia / descanso legado / notifications fora do produto** — não se aplicam.

### Documentos a atualizar na implementação

- `docs/hld.md`: `HLD §2` (retirar o catálogo de fora do escopo); `§3` (ator/operador da
  curadoria, se couber); `§5.1` (editor com seletor); `§5.2` (módulo `exercise-catalog`);
  `§6.14` (nota da F11 no Treino de força) ou novo fluxo; `§7` (entidade
  `exercise_catalog_items`); `§8` (rotas do catálogo); `§10` (se houver requisito de imagem/armazenamento);
  `§11` (limitações do catálogo, imagem em banco, curadoria por script e sem migration).
- `docs/lld.md`: `§2` (se necessário registrar os códigos de erro do catálogo); `§3.2`
  (`ExerciseCatalogModule` no `AppModule`); `§4.1` (`exercise_catalog_items`); `§4.2` (observação
  de modelagem/referência global sem FK); nova subseção do módulo `exercise-catalog` (após
  `§8.18`, como `§8.19`, com rotas, DTO, service e script de importação); `§17.1` (nota do seletor
  no editor), `§17.3` (client e tipos), `§17.5` (sem componente/token novo), `§17.6` (fluxo de
  seleção); `§18.3` (spec novo); `§19.1`/`§19.2` (receita) e `§20` (lacunas: catálogo, sem
  migration, curadoria).
- `docs/design-system.md`: registrar que o seletor do catálogo reutiliza tokens/componentes
  existentes e não cria componente em `ui`; se a implementação expuser o seletor como padrão
  visual, documentar aqui.
- `docs/roadmap.md`: status da `F11` para `spec pronta` após a aprovação; `em andamento` no
  primeiro plano de tarefa.
