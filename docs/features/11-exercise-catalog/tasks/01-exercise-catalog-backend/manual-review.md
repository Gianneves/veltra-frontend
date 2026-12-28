# Roteiro manual e revisão — F11-T01

> Registro da revisão humana de CA1, CA2, CA3 e CA5, do roteiro manual da
> [spec §8.3](../../spec.md) passo 9 e da execução manual do script de importação. Ambiente:
> backend local (`veltra-backend`) com Postgres/Redis do usuário; fixture temporário em
> `data/exercise-catalog/` removido ao final e linhas de verificação apagadas.

## CA1 — entidade e módulo

- `src/exercise-catalog/entities/exercise-catalog-item.entity.ts`: `ExerciseCatalogItem` em
  `exercise_catalog_items` com `id` uuid PK gerado por UUID v7 no `@BeforeInsert`, índice único
  `UQ_exercise_catalog_items_source_id` em `sourceId`, colunas de atribuição/autor/licença do
  exercício e da imagem, `imageData` `bytea` não nulo com `select: false`, `imageContentType`,
  `createdAt`/`updatedAt` timestamptz; sem `userId`, sem FK para `users`/`strength_workouts`/
  `strength_workout_exercises` e sem coluna de grupo muscular.
- `src/exercise-catalog/exercise-catalog.module.ts`: registra entidade, controller e service,
  importa `SessionModule` (não `AuthModule`) e exporta `ExerciseCatalogService`; `src/app.module.ts`
  importa `ExerciseCatalogModule`. Nenhuma dependência nova em `package.json`.

Resultado: aprovado.

## CA2 — rotas, DTO, service e roteiro manual (spec §8.3 passo 9)

- `ExerciseCatalogController` em `@Controller('exercise-catalog')` declara apenas
  `GET /exercise-catalog` e `GET /exercise-catalog/:id/image`, resolve a sessão por
  `AuthSessionService.resolveUserId(req)` nas duas sem repassar `userId` ao service; a imagem usa
  `StreamableFile` com `type` igual ao `imageContentType` do banco.
- `SearchExerciseCatalogDto` declara `q` opcional string; `ValidationPipe` global recusa query
  desconhecida/tipo inválido com `400`. `ExerciseCatalogService` valida `q` após trim, normaliza
  caixa/acentos (`NFD` + minúsculas), compara o trecho em qualquer parte do nome, ordena com
  `localeCompare("pt-BR")`, seleciona apenas os nove campos de resposta sem `imageData`/
  `imageContentType`, devolve `[]` sem correspondência e emite `400 INVALID_CATALOG_QUERY`/
  `404 EXERCISE_CATALOG_NOT_FOUND` com mensagens em pt-BR. As consultas ao catálogo não filtram por
  `userId` e trazem comentário de referência global sem dado pessoal.

Roteiro manual executado contra a API local (`http://localhost:3001/api/v1`):

| Chamada | Resultado observado |
| --- | --- |
| `GET /exercise-catalog?q=supino` sem sessão | `401` |
| `GET /exercise-catalog/:id/image` sem sessão | `401` |
| `GET /exercise-catalog?q=` com sessão | `400` `INVALID_CATALOG_QUERY` |
| `GET /exercise-catalog?q=   ` com sessão | `400` `INVALID_CATALOG_QUERY` |
| `GET /exercise-catalog?q=supino` com sessão (tabela vazia) | `200` `[]` |
| `GET /exercise-catalog?q=supino&extra=1` com sessão | `400` de validação do DTO |
| `GET /exercise-catalog/nao-e-uuid/image` com sessão | `404` `EXERCISE_CATALOG_NOT_FOUND` |
| `GET /exercise-catalog/0190a000-0000-7000-8000-000000000001/image` com sessão | `404` `EXERCISE_CATALOG_NOT_FOUND` |
| `POST /exercise-catalog` | `404` (nenhuma rota de escrita) |

A sessão temporária usada no roteiro foi removida do Redis ao final.

Resultado: aprovado.

## CA3 — script `exercise-catalog:import`

- `scripts/import-exercise-catalog.ts` lê `data/exercise-catalog/manifest.json` (lista JSON de
  entradas) e imagens relativas ao diretório do manifesto; valida antes de conectar/escrever os
  campos obrigatórios não vazios, `sourceId`/`name` únicos, grupos válidos, imagem existente e
  estática PNG/JPEG/WebP reconhecida pelos bytes (recusando GIF, vídeo, APNG `acTL`/`fcTL` e WebP
  `ANIM`/VP8X com flag de animação), mínimo de 21 entradas e pelo menos três por grupo nos sete
  grupos. Com manifesto válido, usa `DataSource` TypeORM isolado com `DB_*` e `synchronize: false`
  e sincroniza em uma transação por `sourceId` (insere com UUID v7, atualiza preservando `id`,
  remove ausentes). Script npm
  `exercise-catalog:import` usa `ts-node -r tsconfig-paths/register`, sem biblioteca nova nem
  chamada externa.

Execução manual com fixture temporário:

- Manifesto inválido com imagem de texto: falhou antes da escrita com erro de formato de imagem.
- Manifesto inválido com GIF: falhou antes da escrita com `GIF não é permitido`.
- Manifesto com 20 entradas (cobertura insuficiente): falhou antes da escrita.
- Manifesto válido com 21 entradas (3 por grupo, imagens PNG/JPEG/WebP): sincronizou 21 inseridas;
  segunda execução após renomear um item (`verify-1`), trocar a imagem de outro (`verify-2` para
  WebP), remover `verify-21` e inserir `verify-22` reportou 1 inserida, 20 atualizadas e 1 removida;
  `verify-2` passou a `image/webp`, `verify-21` sumiu, `verify-22` nasceu e o `id` de `verify-1`
  permaneceu o mesmo após nova atualização.
- Fixture e linhas de verificação foram removidos; a tabela `exercise_catalog_items` voltou a 0
  linhas.

Resultado: aprovado.

## CA4 — verificação automática

- Spec único `src/exercise-catalog/exercise-catalog.service.spec.ts` com repositório dublado cobre
  os cinco cenários previstos:
  - `busca por trecho sem diferenciar caixa e acentos, com trim, todos os correspondentes e ordem pt-BR`
  - `recusa q ausente, vazio ou só espaços com INVALID_CATALOG_QUERY`
  - `devolve [] sem correspondência e campos de atribuição/licença sem binário`
  - `devolve imagem e content type por id e 404 para id malformado, inexistente ou sem imagem`
  - `não recebe nem filtra por usuário`
- Controller fino, sem spec próprio.
- Verificação completa em segundo plano: `npx jest src/exercise-catalog/exercise-catalog.service.spec.ts`
  (5/5), `npx eslint` nos arquivos TS alterados (sem erros), `npm run build` (ok) e suíte completa
  ignorando as 3 suítes de DI conhecidas (45 suítes, 628 testes, todos passando).

Resultado: aprovado.

## CA5 — escopo e regressões

- Diff do backend limitado a 9 arquivos: entidade, DTO, service, spec, controller, módulo,
  `src/app.module.ts`, `scripts/import-exercise-catalog.ts` e `package.json`.
- Nenhum módulo de `strength-workouts`, Coach, Balanço semanal, Analytics, Health, Insights,
  Achievements ou Goals foi alterado; `strength_workout_exercises` continua só com nome, sem FK ou
  cópia do catálogo; nenhuma rota de escrita do catálogo ou biblioteca nova; testes existentes
  inalterados.

Resultado: aprovado.
