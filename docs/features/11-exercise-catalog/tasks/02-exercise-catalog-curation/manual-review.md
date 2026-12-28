# Roteiro manual e revisão — F11-T02

> Registro da revisão humana de CA1–CA4 e da execução manual do script e das rotas da
> [spec](../../spec.md) §8.3 passos 7–9. Ambiente: backend local (`veltra-backend`) com
> Postgres/Redis do usuário; sessão temporária criada no Redis para as chamadas autenticadas e
> removida ao final. A curadoria foi montada a partir do catálogo público do wger conforme a
> ADR-0008.

## CA1 — manifesto e imagens curadas

- `veltra-backend/data/exercise-catalog/manifest.json`: 21 entradas, três em cada um dos sete
  grupos (`chest`, `back`, `legs`, `shoulders`, `biceps`, `triceps`, `core`), com nomes em pt-BR
  únicos, `sourceId` únicos (identificador do exercício no wger) e `imageFile` relativo ao
  diretório do manifesto apontando para `images/<slug>.<ext>`.
- `veltra-backend/data/exercise-catalog/images/`: 21 imagens estáticas existentes, uma por
  entrada, em PNG, JPEG ou WebP (sem GIF, vídeo ou animação), incluindo o arquivo de extensão
  coerente com o conteúdo detectado.
- Os seis campos `attribution`/`author`/`license` e
  `imageAttribution`/`imageAuthor`/`imageLicense` estão preenchidos em todas as entradas, com
  `CC-BY-SA 3` ou `CC-BY-SA 4` e os termos/URLs do wger; autor do exercício e autor da imagem são
  explícitos (`license_author` do wger, inclusive o valor `wger.de` quando é o crédito registrado
  na fonte) e nenhuma entrada usa autor emprestado do exercício.
- O manifesto passou na validação do script `exercise-catalog:import` sem erro.

Resultado: aprovado.

## CA2 — importação e idempotência

- `npm run exercise-catalog:import` na primeira execução contra a tabela
  `exercise_catalog_items` vazia: `21 inseridas, 0 atualizadas, 0 removidas`.
- Segunda execução com o mesmo manifesto: `0 inseridas, 21 atualizadas, 0 removidas`, com os
  mesmos `id` das 21 entradas.
- Teste temporário de renomear a entrada `sourceId=73` (`Supino reto` → `Supino reto (teste)`) e
  trocar seu `imageFile` para a imagem de outra entrada: nova execução manteve o `id`
  `01a2bda7-6b7a-715f-87fe-2fea75fa84e8`, atualizou o nome e os bytes da imagem; em seguida o
  manifesto original foi restaurado e reimportado, voltando ao estado inicial com os mesmos `id`.
- Teste temporário de manifesto inválido (campo `author` vazio na primeira entrada): o script
  encerrou com `exit=1` e `Entrada 1: campo obrigatório "author" ausente ou vazio.` antes de
  conectar/escrever, e o banco manteve exatamente as 21 linhas e os `id` anteriores.
- Teste temporário de inserção e remoção: uma entrada extra `test-remove` foi adicionada ao
  manifesto (22 entradas, `1 inserida, 21 atualizadas, 0 removidas`); com o manifesto original
  restaurado, a execução seguinte reportou `0 inseridas, 21 atualizadas, 1 removidas`, a linha
  extra sumiu e as 21 entradas mantiveram os mesmos `id`.
- O `id` da entrada `sourceId=73` antes e depois de todas as reexecuções permaneceu
  `01a2bda7-6b7a-715f-87fe-2fea75fa84e8`.

Resultado: aprovado.

## CA3 — busca e imagem pela API

Chamadas contra `http://localhost:3001/api/v1` com sessão válida (e sem sessão para o 401):

| Chamada | Resultado observado |
| --- | --- |
| `GET /exercise-catalog?q=supino` sem sessão | `401` |
| `GET /exercise-catalog/:id/image` sem sessão | `401` |
| `GET /exercise-catalog?q=supino` com sessão | `200` com `Supino com halteres` e `Supino reto`, trazendo `id`, `name`, `attribution`, `author`, `license`, `image_attribution`, `image_author`, `image_license` em `snake_case` |
| `GET /exercise-catalog?q=TRICEPS` e `?q=tríceps` | `200` com `Extensão de tríceps com barra` e `Tríceps testa com barra EZ` (busca sem caixa/acento) |
| `GET /exercise-catalog?q=elevacao` | `200` com 3 resultados (sem acento) |
| `GET /exercise-catalog?q=xyzzy` | `200` `[]` |
| `GET /exercise-catalog?q=` | `400` `INVALID_CATALOG_QUERY` |
| `GET /exercise-catalog/:id/image` de PNG (`sourceId=73`), JPEG (`184`) e WebP (`294`) | `Content-Type` `image/png`, `image/jpeg` e `image/webp` respectivamente, com bytes idênticos aos arquivos versionados (`sha256` conferido) |
| `GET /exercise-catalog/nao-e-uuid/image` | `404` `EXERCISE_CATALOG_NOT_FOUND` |

Cobertura conferida no manifesto e nos resultados da busca: 21 exercícios, 3 por grupo nos sete
grupos.

Resultado: aprovado.

## CA4 — escopo e tabelas escritas

- O diff do backend contém somente `data/exercise-catalog/manifest.json` e
  `data/exercise-catalog/images/*`; nenhum arquivo de código, rota, schema ou migration foi
  alterado.
- `exercise-catalog:import` grava apenas `exercise_catalog_items`; nenhum módulo de
  `strength-workouts`, Coach, Balanço semanal, Analytics, Aderência, Health, Insights,
  Achievements, Goals ou frontend foi alterado.
- Nenhum treino salvo, histórico ou outra área passa a depender do catálogo.

Resultado: aprovado.
