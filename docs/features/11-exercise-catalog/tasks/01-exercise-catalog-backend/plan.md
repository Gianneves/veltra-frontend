# Plano da F11-T01: Catálogo de exercícios no backend

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `ExerciseCatalogItem`, `ExerciseCatalogModule` e `AppModule`, então encontra `exercise_catalog_items` com `id` uuid PK gerado com UUID v7 no `@BeforeInsert`, `sourceId` varchar único pelo índice `UQ_exercise_catalog_items_source_id`, `name`, `attribution`, `author`, `license`, `imageAttribution`, `imageAuthor`, `imageLicense`, `imageData` `bytea` não nulo com `select: false`, `imageContentType` varchar não nulo (`image/png`, `image/jpeg` ou `image/webp`) e `createdAt`/`updatedAt` timestamptz; não há `userId`, FK para `users`/`strength_workouts`/`strength_workout_exercises` nem coluna de grupo muscular; o módulo registra a entidade, o controller e o service, importa `SessionModule` (não `AuthModule`), exporta `ExerciseCatalogService` e o `AppModule` importa `ExerciseCatalogModule`; nenhuma dependência nova entra em `package.json`.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o resultado do roteiro manual da spec §8.3 passo 9, quando quem revisa confere `ExerciseCatalogController`, o DTO e o service, então encontra as duas rotas `GET /api/v1/exercise-catalog?q=` e `GET /api/v1/exercise-catalog/:id/image` declaradas em `@Controller('exercise-catalog')`, ambas resolvendo a sessão por `AuthSessionService.resolveUserId(req)` sem passar `userId` ao service; a busca valida `q` não vazio após trim (ausente, vazio ou só espaços → `400 INVALID_CATALOG_QUERY`), normaliza caixa e acentos, compara o trecho em qualquer parte do nome, ordena em pt-BR, devolve todos os correspondentes com `id`, `name`, `attribution`, `author`, `license`, `image_attribution`, `image_author` e `image_license` em `snake_case` (sem `imageData`/`imageContentType`) e `[]` sem correspondência; a rota de imagem valida o UUID, lê os bytes e o `Content-Type` do banco, responde o binário com o `Content-Type` gravado e devolve `404 EXERCISE_CATALOG_NOT_FOUND` para id malformado, inexistente ou sem imagem; as consultas ao catálogo não filtram por `userId` e trazem comentário justificando a referência global sem dado pessoal; o roteiro manual confere `401` sem sessão nas duas rotas, `400 INVALID_CATALOG_QUERY`, `404 EXERCISE_CATALOG_NOT_FOUND` e a ausência de rota de escrita, e a revisão do DTO/`ValidationPipe` confere `400` para query desconhecida ou tipo inválido.

### CA3

**Marca:** revisão humana

**Cenário:** Dado o diff de `scripts/import-exercise-catalog.ts`, do script npm em `package.json` e a execução manual com um manifesto de verificação em `veltra-backend/data/exercise-catalog/` (fixture temporário, removido ao fim; a curadoria inicial real é da F11-T02), quando quem revisa confere o script, então ele lê `data/exercise-catalog/manifest.json` e as imagens relativas ao diretório do manifesto, valida antes de qualquer escrita os campos obrigatórios não vazios (`sourceId`, `name`, `muscleGroup`, `attribution`, `author`, `license`, `imageFile`, `imageAttribution`, `imageAuthor`, `imageLicense`), `sourceId` e `name` únicos, `muscleGroup` em `chest`/`back`/`legs`/`shoulders`/`biceps`/`triceps`/`core`, imagem existente e estática em PNG/JPEG/WebP reconhecida pelos bytes (recusando GIF, vídeo e marcadores de animação como PNG `acTL` e WebP `ANIM`/`VP8X`), no mínimo 21 entradas e pelo menos três por grupo nos sete grupos; manifesto inválido encerra com erro sem alterar o banco; com manifesto válido, sincroniza em uma única transação por `sourceId` usando `DataSource` TypeORM isolado com as variáveis `DB_*` (insere novas com UUID v7, atualiza existentes preservando `id` e remove ausentes do banco), não chama serviço externo em tempo de execução da API e o npm script `exercise-catalog:import` executa via `ts-node -r tsconfig-paths/register` sem nova biblioteca.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado o `ExerciseCatalogService` com repositório dublado, sem Postgres, Redis ou rede, quando busca por trecho com variações de caixa e acento, termo com espaços nas bordas e nome em qualquer posição, então devolve todos os correspondentes ordenados por nome em pt-BR, cada um com `id`, `name`, `attribution`, `author`, `license`, `imageAttribution`, `imageAuthor` e `imageLicense`, sem carregar nem devolver `imageData`/`imageContentType`, e devolve `[]` quando nenhum nome contém o termo; quando `q` está ausente, vazio ou só com espaços, então lança `400 INVALID_CATALOG_QUERY`; quando busca a imagem de uma entrada existente, então devolve os bytes e o `contentType` gravado (`image/png`, `image/jpeg` ou `image/webp`), e para id malformado, inexistente ou entrada sem imagem lança `404 EXERCISE_CATALOG_NOT_FOUND`; as operações do service não recebem nem filtram por `userId`, provando que o catálogo é a mesma referência para qualquer atleta autenticado; o controller é fino e não tem spec próprio; `npx jest src/exercise-catalog/exercise-catalog.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam.

**Teste previsto:** unidade, `src/exercise-catalog/exercise-catalog.service.spec.ts`, "busca por trecho sem diferenciar caixa e acentos, com trim, todos os correspondentes e ordem pt-BR", "recusa q ausente, vazio ou só espaços com INVALID_CATALOG_QUERY", "devolve [] sem correspondência e campos de atribuição/licença sem binário", "devolve imagem e content type por id e 404 para id malformado, inexistente ou sem imagem", e "não recebe nem filtra por usuário".

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e `package.json`, quando quem revisa procura alterações nos módulos de `strength-workouts`, Coach, Balanço semanal, Analytics, Health, Insights, Achievements e Goals, então nenhum desses arquivos muda de regra; `strength_workouts` e `strength_workout_exercises` continuam sem FK, coluna ou cópia de catálogo, o exercício salvo permanece só com nome e o histórico por nome exato não muda; não há rota de escrita do catálogo nem fake/biblioteca nova em `package.json`; os testes existentes desses módulos não mudam.

## Contrato

Rotas: duas rotas novas em `/api/v1/exercise-catalog`, autenticadas, de leitura. Eventos: nenhum é criado, alterado ou removido. Tabelas: uma tabela nova, `exercise_catalog_items`; nenhuma tabela existente muda.

Os donos do contrato recebem o delta marcado como `(F11-T01, planejado)` neste commit de plano: `docs/hld.md` §8 lista as duas rotas, `docs/hld.md` §7/`docs/lld.md` §4.1/§4.2 descrevem a tabela e `docs/lld.md` §8.19 registra rotas, DTO, service, script e regra de referência global.

Forma de resposta da busca (JSON da API em `snake_case`; o client converte para `camelCase`):

- `ExerciseCatalogItem`: `{ id, name, attribution, author, license, image_attribution, image_author, image_license }`. O binário e o `imageContentType` não entram no JSON.

### `GET /api/v1/exercise-catalog` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário é resolvido por `AuthSessionService.resolveUserId(req)`. A query não filtra por `userId` porque `exercise_catalog_items` é referência global sem dado pessoal. |
| Parâmetros de caminho e de consulta | `q` na query, string, obrigatório e não vazio após trim; ausente, vazio ou só espaços é `400 INVALID_CATALOG_QUERY`. Query desconhecida ou tipo inválido é recusada pelo DTO/`ValidationPipe` global com `400`. Não há outros parâmetros, paginação ou filtros. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com a lista de `ExerciseCatalogItem` em `snake_case`, filtrando por trecho do nome sem diferenciar caixa nem acentos, ordenada por nome em pt-BR e com todos os correspondentes; `[]` quando nenhum nome contém o termo; sem `imageData`/`imageContentType`; sem paginação. |
| Cabeçalhos de resposta | Nenhum além dos padrão do Nest. |
| Erros | `400 INVALID_CATALOG_QUERY` para `q` ausente, vazio ou só espaços após trim; `400` de entrada inválida do DTO (parâmetro de consulta desconhecido ou tipo inválido); `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `GET /api/v1/exercise-catalog/:id/image` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Rota protegida pela sessão (`user_session`, com recuperação por `veltra_auth`); o usuário é resolvido por `AuthSessionService.resolveUserId(req)`. Não filtra por `userId` porque o catálogo é referência global sem dado pessoal. |
| Parâmetros de caminho e de consulta | `id` no caminho, obrigatório, string UUID da entrada do catálogo; id malformado, inexistente ou entrada sem imagem é `404 EXERCISE_CATALOG_NOT_FOUND`. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Apenas o cookie de sessão. |
| Resposta de sucesso | `200` com o conteúdo binário da imagem estática (`imageData`) e o `Content-Type` igual ao `imageContentType` gravado (`image/png`, `image/jpeg` ou `image/webp`), sem JSON. |
| Cabeçalhos de resposta | `Content-Type` vindo do `imageContentType` do banco; demais cabeçalhos padrão do Nest. |
| Erros | `404 EXERCISE_CATALOG_NOT_FOUND` para id malformado, inexistente ou entrada sem imagem; `401` sem sessão válida; `500` em falha de banco/indisponibilidade interna propagada pelo Nest. |

### `exercise_catalog_items` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK gerada com UUID v7 no `@BeforeInsert`. |
| `sourceId` | varchar | não | — | Identificador estável da entrada na curadoria (ex.: ID do exercício no wger); índice único; chave do upsert do script, então renomear ou trocar imagem preserva o `id`. |
| `name` | varchar | não | — | Nome em pt-BR exibido na busca e gravado no Exercício ao escolher; não vazio após trim; único no manifesto. |
| `attribution` | varchar | não | — | Atribuição do exercício (fonte); não vazia. |
| `author` | varchar | não | — | Crédito do autor do exercício; não vazio. |
| `license` | varchar | não | — | Licença do exercício (ex.: CC-BY-SA 3.0); não vazia. |
| `imageAttribution` | varchar | não | — | Atribuição da imagem estática; não vazia. |
| `imageAuthor` | varchar | não | — | Crédito do autor da imagem; não vazio. |
| `imageLicense` | varchar | não | — | Licença da imagem; não vazia. |
| `imageData` | bytea | não | — | Conteúdo binário da imagem estática; `select: false` no TypeORM para não ser carregado na busca. |
| `imageContentType` | varchar | não | — | `image/png`, `image/jpeg` ou `image/webp`; não nulo. |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria. |

- Chave primária: `id`.
- Única: `sourceId` — índice único `UQ_exercise_catalog_items_source_id`.
- Chaves estrangeiras: nenhuma; não há `userId` nem relação com `users`, `strength_workouts` ou `strength_workout_exercises`.
- Índices: único `UQ_exercise_catalog_items_source_id` em `sourceId`; nenhum outro.
- Restrições escritas à mão: nenhuma; campos não vazios, licenças, cobertura e imagem estática são validados no service/script, sem `CHECK`. Sem coluna de grupo muscular, equipamento ou categoria. Sem migration versionada (`LLD §20`); em desenvolvimento a tabela nasce por `synchronize`.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET /exercise-catalog?q=` responde `200` com todos os correspondentes em `snake_case`, ordenados em pt-BR, sem caixa/acento, com campos de atribuição/licença e `[]` sem correspondência, sem `imageData`/`imageContentType` | `CA2` (revisão do controller/DTO) e `CA4` (spec do service) |
| `GET /exercise-catalog?q=` com `q` ausente, vazio ou só espaços responde `400 INVALID_CATALOG_QUERY` | `CA4`; o controller e o DTO que encaminham `q` são revisados em `CA2` |
| `GET /exercise-catalog?q=` com parâmetro desconhecido ou tipo inválido responde `400` de validação do DTO | `CA2` (revisão do DTO/`ValidationPipe`); sem teste HTTP porque o controller é fino e não tem spec (`spec §8.1`) |
| `GET /exercise-catalog/:id/image` responde `200` com os bytes e o `Content-Type` gravado (`image/png`, `image/jpeg` ou `image/webp`) | `CA4` (bytes + content type no service) e `CA2` (controller devolve o binário com `Content-Type`) |
| `GET /exercise-catalog/:id/image` com id malformado, inexistente ou sem imagem responde `404 EXERCISE_CATALOG_NOT_FOUND` | `CA4` e `CA2` (rota e validação de UUID no controller/service) |
| `401` nas duas rotas sem sessão válida | `CA2` (revisão do controller com `AuthSessionService.resolveUserId(req)` e roteiro manual); `AuthSessionService` é compartilhado e não muda |
| `400` de entrada inválida do DTO e `500` de falha de banco/infraestrutura | Nenhum critério dedicado: `400` é o `ValidationPipe` global (`LLD §3.1`) e `500` propaga do Nest sem caminho de erro próprio; ambos são revistos nos DTOs/service em `CA2`/`CA4` |
| `exercise_catalog_items` criada com colunas, PK UUID v7, único `UQ_exercise_catalog_items_source_id`, sem `userId`/FK/coluna de grupo muscular e `imageData` com `select: false` | `CA1`; o comportamento do único e do upsert por `sourceId` é provado em `CA3` |
| Script de importação valida manifesto/imagens antes de escrever, recusa inválido sem alterar o banco e sincroniza em transação por `sourceId` preservando `id` das mantidas | `CA3` (revisão do script e execução manual com manifesto válido e inválido) |
| Ausência de rota de escrita do catálogo, de evento e de tabela adicional | `CA2` e `CA5`; a conferência final compara o diff com `docs/hld.md` §8 e `docs/lld.md` §4.1/§4.2/§8.19 |

## Decisões

- `ExerciseCatalogModule` registra `ExerciseCatalogItem`, `ExerciseCatalogController` e `ExerciseCatalogService`, importa `SessionModule` (não `AuthModule`), exporta o service e é importado por `AppModule`; não depende de `AiModule`, Redis ou `strength-workouts`. Motivo: `CA1`, `LLD §8.19` e `§19.2`; a tabela é referência global e não tem relação com o treino (ADR-0009).
- `ExerciseCatalogService` fica com toda a lógica nova: busca (`search`), leitura da imagem (`getImage`) e mapeamento `snake_case`. A busca busca todos os itens com seleção explícita apenas das colunas de resposta (omitindo `imageData` e `imageContentType`), trim a o termo, normaliza caixa/acentos com `normalize("NFD")` + remoção de diacríticos + minúsculas, compara o trecho em qualquer posição e ordena com `localeCompare("pt-BR")`; a imagem valida UUID antes da consulta, seleciona explicitamente `id`, `imageData` e `imageContentType` e devolve `{ data, contentType }`. Motivo: `CA2`, `CA4` e `LLD §8.19`; a normalização em memória cobre acentos sem depender de extensão do Postgres e o catálogo inicial é pequeno, sem paginação por escopo.
- A entidade marca `imageData` com `select: false` (e a busca também usa lista explícita de colunas, sem `imageContentType`); o TypeORM permite carregar a coluna `select: false` quando ela é nomeada explicitamente em `select` na rota de imagem, então a busca nunca trafega os bytes e a rota de imagem continua simples com `findOne`/`find` de repositório dublável. Motivo: `CA1`, `CA4` e `spec §4.1`/`§8.2`; evita QueryBuilder e mantém o spec com repositório dublado.
- `SearchExerciseCatalogDto` declara `q` como `@IsOptional()`/`@IsString()` para que ausência, vazio e só espaços cheguem ao service e emitam `400 INVALID_CATALOG_QUERY`; o `ValidationPipe` global continua recusando query extra ou tipo inválido com `400`. Os erros de regra saem como `BadRequestException({ code: 'INVALID_CATALOG_QUERY', message: pt-BR })` e `NotFoundException({ code: 'EXERCISE_CATALOG_NOT_FOUND', message: pt-BR })`. Motivo: `CA2`, `spec §5.1` e `LLD §2`; preserva os códigos estáveis da spec também no HTTP.
- As duas rotas chamam `AuthSessionService.resolveUserId(req)` e o controller não repassa `userId` ao service; as consultas do catálogo não filtram por usuário e levam comentário curto explicando que `exercise_catalog_items` é referência global sem dado pessoal (única exceção justificada da regra de escopo, `HLD §9` item 1 e `§10`). Motivo: `CA2`, `CA4`, `spec §2.3`/`§6.1` e `.opencode/rules/backend.md`; a sessão continua obrigatória e nenhum dado de atleta é exposto.
- O controller responde a imagem com `StreamableFile` (`@nestjs/common`), usando `type` igual ao `imageContentType` do banco, e não faz parse/serialização manual. Motivo: `CA2` e `LLD §8.19`; `StreamableFile` define o `Content-Type` a partir da opção `type` e é o mecanismo do Nest para resposta binária, sem nova dependência.
- O script `scripts/import-exercise-catalog.ts` valida o manifesto e todas as imagens antes de criar a conexão/transação de escrita; imagem estática é reconhecida por assinatura de bytes (PNG/JPEG/WebP), recusando GIF/vídeo e marcadores de animação (PNG `acTL`, WebP `ANIM`/`VP8X` com flag de animação). O `imageContentType` é derivado do formato real. Com manifesto válido, usa um `DataSource` TypeORM isolado com as variáveis `DB_*` do `.env` (padrão `dotenv` já usado em `scripts/strava-subscribe.ts`), registra apenas `ExerciseCatalogItem`, `synchronize: false`, e sincroniza em uma transação por `sourceId`: insere novas (UUID v7), atualiza existentes preservando `id` e remove as ausentes. Motivo: `CA3`, `spec §4.2`/`§5.1` e `ADR-0008`; não adiciona biblioteca, não sobe a API nem depende de serviço externo, e garante que manifesto inválido não altera o banco.
- O script npm `exercise-catalog:import` chama `ts-node -r tsconfig-paths/register scripts/import-exercise-catalog.ts`, como `strava:subscribe`; `scripts/` continua fora do build (`tsconfig.build.json`), mas o arquivo é lintado junto dos TS alterados. Motivo: `CA3` e `LLD §18.2`/`§18.3`; mantém a ferramenta fora do runtime da API.
- Não há migration versionada, seed ou backfill nesta entrega: a tabela `exercise_catalog_items` nasce por `synchronize` em desenvolvimento (`spec §4.3`, `LLD §20`); a carga do manifesto inicial é da F11-T02. O único spec novo é o do service, com repositório dublado e sem Postgres/Redis/OpenAI; o controller é fino e sem spec, conforme `spec §2.5`/§8.1. Motivo: `CA1`, `CA3`, `CA4` e `spec §8`.
- Nenhuma decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/exercise-catalog/entities/exercise-catalog-item.entity.ts` (novo): `ExerciseCatalogItem` (`@Entity('exercise_catalog_items')`), índice único `UQ_exercise_catalog_items_source_id` em `sourceId`, colunas do contrato, `imageData` `bytea` com `select: false`, `createdAt`/`updatedAt` e `@BeforeInsert` com `v7` do `uuid`.
- `veltra-backend/src/exercise-catalog/dto/search-exercise-catalog.dto.ts` (novo): `SearchExerciseCatalogDto` com `q` opcional string validado por `class-validator`.
- `veltra-backend/src/exercise-catalog/exercise-catalog.service.ts` (novo): `ExerciseCatalogService` com `search(query: unknown)`, `getImage(id: string)`, tipos `ExerciseCatalogItemView` e `ExerciseCatalogImage`, normalização/ordenação em pt-BR, validação de `q`, mapeamento `snake_case`, seleção explícita sem binário, validação de UUID e comentário de referência global; sem parâmetro `userId`.
- `veltra-backend/src/exercise-catalog/exercise-catalog.controller.ts` (novo): `ExerciseCatalogController` em `@Controller('exercise-catalog')` com `GET /` (busca) e `GET /:id/image` (imagem), `AuthSessionService.resolveUserId(req)` nas duas, `StreamableFile` para a imagem e delegação ao service; controller fino, sem spec.
- `veltra-backend/src/exercise-catalog/exercise-catalog.module.ts` (novo): `ExerciseCatalogModule` com `TypeOrmModule.forFeature([ExerciseCatalogItem])`, `SessionModule`, controller, provider e exportação de `ExerciseCatalogService`.
- `veltra-backend/src/app.module.ts` (alterado): importa `ExerciseCatalogModule`.
- `veltra-backend/src/exercise-catalog/exercise-catalog.service.spec.ts` (novo): único spec novo, com repositório dublado, cobrindo busca, ordenação, `INVALID_CATALOG_QUERY`, lista vazia, campos sem binário, imagem/content type, `EXERCISE_CATALOG_NOT_FOUND` e ausência de filtro por usuário.
- `veltra-backend/scripts/import-exercise-catalog.ts` (novo): carrega/valida `data/exercise-catalog/manifest.json` e imagens, valida campos/unicidade/grupos/imagem estática/cobertura e sincroniza em transação por `sourceId` em `DataSource` isolado.
- `veltra-backend/package.json` (alterado): script `exercise-catalog:import` com `ts-node -r tsconfig-paths/register scripts/import-exercise-catalog.ts`; nenhuma dependência nova.
- `docs/features/11-exercise-catalog/tasks/01-exercise-catalog-backend/task.md` (alterado): status para "em andamento".
- `docs/features/11-exercise-catalog/tasks/01-exercise-catalog-backend/plan.md` (novo): este plano.
- `docs/hld.md`, `docs/lld.md`: delta planejado desta tarefa (ver "Documentos atualizados").

## Testes existentes que mudam

Nenhum. O spec novo fica isolado em `src/exercise-catalog/exercise-catalog.service.spec.ts`; os specs existentes de `strength-workouts`, Coach, Balanço, Analytics, Health, Insights, Achievements e Goals não mudam. O mock de `uuid` em `src/__mocks__/uuid.ts` já existe.

## Mudança de dados

Nenhuma seed ou backfill nesta entrega. A tabela nova `exercise_catalog_items` nasce pelo `synchronize` em desenvolvimento (`DB_SYNCHRONIZE=1`); não há migration versionada (`spec §4.3`, `LLD §20`) e a carga do manifesto curado inicial é da F11-T02.

## Documentos atualizados

- `docs/hld.md`, §2 "Escopo e limites": inclui o catálogo de exercícios em "Dentro do escopo" e tira o catálogo de "Fora do escopo" (F11-T01, planejado).
- `docs/hld.md`, §5.2 "Backend": nova linha do módulo `exercise-catalog` (referência global, busca/imagem e script de importação).
- `docs/hld.md`, §7 "Modelo de dados (visão lógica)": nova entidade `exercise_catalog_items` (referência global, UUID v7, `sourceId` único, imagem em `bytea`, sem `userId`/FK).
- `docs/hld.md`, §8 "Superfície da API": nova linha Exercise catalog com `GET /exercise-catalog?q=` e `GET /exercise-catalog/:id/image` e nota da exceção autenticada sem filtro por `userId`.
- `docs/hld.md`, §10 "Requisitos não funcionais": exceção de escopo por usuário para `exercise_catalog_items`, índice único de `sourceId` e busca sem `imageData`.
- `docs/hld.md`, §11 "Limitações e dívidas conhecidas": nova linha do catálogo (imagem em `bytea`, curadoria por manifesto/script fora do runtime, sem migration, busca sem paginação).
- `docs/lld.md`, §3.2 "`AppModule`": `ExerciseCatalog` na lista de módulos importados.
- `docs/lld.md`, §4.1 "Entidades e colunas": nova tabela `exercise_catalog_items` com colunas, índice único, ausência de FK/`userId`/grupo muscular e sem `CHECK`.
- `docs/lld.md`, §4.2 "Observações de modelagem": nota do catálogo como referência global, upsert por `sourceId`, imagem `bytea` com `select: false`, Exercício salvo só com nome e sem migration.
- `docs/lld.md`, §8.19 "Catálogo de exercícios (F11-T01, planejado)" (nova): módulo, entidade, rotas, DTO/validação, códigos de erro, busca normalizada/ordenada, imagem binária, manifesto e script transacional, escopo global.
- `docs/lld.md`, §18.3 "Testes existentes": spec único do service com repositório dublado, controller sem spec próprio, roteiro manual e comandos de verificação do backend.
- `docs/lld.md`, §19.1 "Novo endpoint autenticado": nota da F11-T01 com as duas rotas autenticadas e a exceção justificada de escopo global.
- `docs/lld.md`, §19.2 "Nova entidade": nota da F11-T01 em `exercise_catalog_items` (UUID v7, único `sourceId`, sem `userId`/FK).
- `docs/lld.md`, §20 "Lacunas e cuidados conhecidos": nova linha do catálogo (sem migration, imagem em `bytea`, busca sem paginação, cobertura do script e prova pelo spec único/roteiro).
