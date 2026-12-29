# Plano da F11-T02: Curadoria inicial do Catálogo de exercícios

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o conteúdo versionado em `veltra-backend/data/exercise-catalog/`, quando quem revisa confere `manifest.json` e `images/`, então encontra pelo menos 21 entradas, pelo menos três em cada um dos sete grupos (`chest`, `back`, `legs`, `shoulders`, `biceps`, `triceps`, `core`), nomes em pt-BR únicos, `sourceId` únicos, `imageFile` relativo ao diretório do manifesto apontando para imagem existente em `images/`, cada imagem estática em PNG/JPEG/WebP (sem GIF, vídeo ou animação), autor explícito para exercício e imagem e os seis campos `attribution`/`author`/`license` e `imageAttribution`/`imageAuthor`/`imageLicense` preenchidos com `CC-BY-SA 3` ou `CC-BY-SA 4` e a atribuição/termos do wger conforme a ADR-0008; o manifesto passa na validação do script `exercise-catalog:import` sem erro.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o manifesto inicial e a tabela `exercise_catalog_items` no banco de desenvolvimento, quando quem revisa executa `npm run exercise-catalog:import`, então o comando termina sem erro e deixa a tabela com as entradas do manifesto sincronizadas; rodar o mesmo comando de novo não duplica entradas e mantém os `id` das entradas mantidas, e rodar de novo após renomear ou trocar a imagem de uma entrada mantém o `id` dessa entrada.

### CA3

**Marca:** revisão humana

**Cenário:** Dado o catálogo importado e uma sessão autenticada, quando quem revisa chama `GET /api/v1/exercise-catalog?q=` com termos em pt-BR (inclusive com variação de caixa e acento) e `GET /api/v1/exercise-catalog/:id/image` para itens encontrados, então a busca devolve os correspondentes com `id`, `name`, `attribution`, `author`, `license`, `image_attribution`, `image_author` e `image_license` em `snake_case`, a rota de imagem devolve o binário estático com `Content-Type` `image/png`, `image/jpeg` ou `image/webp` correspondente ao arquivo importado, e a conferência do manifesto e dos resultados da busca confirma a cobertura mínima de 21 exercícios e pelo menos três por grupo nos sete grupos.

### CA4

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o banco após a importação, quando quem revisa confere os arquivos alterados e as tabelas escritas, então somente o manifesto, as imagens em `veltra-backend/data/exercise-catalog/images/` e a documentação da tarefa mudam; a execução de `exercise-catalog:import` grava apenas `exercise_catalog_items`, nenhum arquivo de `strength-workouts`, Coach, Balanço semanal, Analytics, Aderência, Health, Insights, Achievements, Goals ou frontend muda, e nenhum treino salvo, histórico ou outra área passa a depender do catálogo.

## Contrato

O contrato não muda. Nenhuma rota, evento ou tabela é criada, alterada ou removida; a tarefa apenas preenche com dados a tabela `exercise_catalog_items` já definida na F11-T01.

## Verificação do contrato

O contrato não muda, então não há item novo de rota, evento ou tabela a provar. A prova de que a importação grava apenas dados em `exercise_catalog_items`, sem mudar rotas, schema ou outros módulos, é `CA4`; a busca e a rota de imagem já existentes no contrato da F11-T01 são exercitadas em `CA3`.

## Decisões

- O manifesto inicial terá exatamente 21 entradas, três por grupo muscular, atendendo ao mínimo do PRD §5 critério 16 com um catálogo pequeno e curto para revisão de licenças. Motivo: `CA1`, `CA3`, `spec §4.2` e `prd §5` critério 16; o script já exige o mínimo e a curadoria pequena mantém a revisão humana viável.
- A curadoria usa o subconjunto curado do wger conforme a ADR-0008: `sourceId` é o identificador do exercício no wger, o nome exibido é em pt-BR, e `attribution`/`author`/`license` e `imageAttribution`/`imageAuthor`/`imageLicense` registram a origem, o crédito e a licença CC-BY-SA de cada exercício e de cada imagem; uma entrada do wger sem imagem estática em PNG/JPEG/WebP ou sem metadados de autor/licença é descartada e outra do mesmo grupo é escolhida. Motivo: `CA1`, `CA3`, `ADR-0008` e `spec §4.2`; o script recusa GIF/vídeo/animação e não valida a exatidão jurídica dos campos, por isso a seleção evita imagens de formato proibido em vez de convertê-las.
- O manifesto fica em `veltra-backend/data/exercise-catalog/manifest.json` e as imagens em `veltra-backend/data/exercise-catalog/images/<slug>.<ext>`, com `imageFile` relativo ao diretório do manifesto (ex.: `images/supino-reto.png`). Motivo: `CA1`, `spec §4.2` e o script da F11-T01 já leem esses caminhos; não é criada estrutura nova nem alteração de contrato.
- Nenhum arquivo de código de produção, rota, schema ou migration é alterado nesta tarefa; o script `exercise-catalog:import` e o service do catálogo da F11-T01 são apenas executados/verificados. Motivo: `CA4`, `spec §4.2`/`§4.3` e `task.md` ("LLD a atualizar: Nenhum"); a tarefa entrega conteúdo curado, não regra nova.
- A prova é por revisão humana e execução manual do script e das rotas (`spec §8.1`/§8.3), pois o script não tem spec próprio e as rotas já são cobertas pelo spec do service na F11-T01; nenhum teste automatizado novo é criado. Motivo: `spec §2.5`, `spec §8.1` e `.opencode/rules/tests.md`.
- A implementação baixa do catálogo público do wger as imagens estáticas e os metadados de autor/licença das 21 entradas, registrando `sourceId` como o ID do exercício no wger e versionando os arquivos em `veltra-backend/data/exercise-catalog/`; a lista final é revisada no PR/manual review. Motivo: `CA1`, `ADR-0008` e a decisão do operador; a fonte e o formato já estão fixados na ADR-0008 e no script da F11-T01, e a curadoria fica rastreável pelo PR.
- São aceitas somente entradas cujo exercício e cuja imagem estejam sob `CC-BY-SA 3` ou `CC-BY-SA 4`; entradas com licença diferente (`CC-BY 4`, `CC0`, `ODbL`) são descartadas. Motivo: `CA1`, `ADR-0008` e `spec §4.2`; a tarefa exige atribuição/termos CC-BY-SA por exercício e por imagem.
- Entradas cuja imagem não tenha autor explícito (`license_author` vazio no wger) são descartadas, mesmo que o exercício tenha autor; o autor da imagem nunca é preenchido com o autor do exercício por suposição. Motivo: `CA1` e `spec §4.2` exigem crédito do autor por imagem.
- Os nomes em pt-BR são curados manualmente: usa-se a tradução em português do wger quando estiver adequada e traduz-se/adapta-se o nome quando a tradução estiver ausente ou ruim. Motivo: `CA1` e `PRD §5` critério 6; o wger tem traduções ausentes e nomes ruins, e o catálogo exige nomes em pt-BR.
- O formato de atribuição, autor e licença é derivado dos campos do wger: `attribution` = `wger — https://wger.de/pt-br/exercise/<id>/view/` e `imageAttribution` = `wger — https://wger.de/pt-br/exercise/<id>/view/ (imagem)`; `author`/`imageAuthor` = `license_author` do exercício/imagem; `license`/`imageLicense` = `short_name` + ` — ` + `url` da licença retornados pelo wger (ex.: `CC-BY-SA 4 — https://creativecommons.org/licenses/by-sa/4.0/deed.en`). Motivo: `CA1`, `CA3`, `ADR-0008` e `spec §4.2`; registra fonte, crédito e licença de forma consistente e auditável por entrada.

## Arquivos e interfaces

- `veltra-backend/data/exercise-catalog/manifest.json` (novo): lista JSON de 21 entradas no esquema consumido pelo script da F11-T01 (`sourceId`, `name`, `muscleGroup`, `attribution`, `author`, `license`, `imageFile`, `imageAttribution`, `imageAuthor`, `imageLicense`).
- `veltra-backend/data/exercise-catalog/images/*` (novos): arquivos estáticos PNG/JPEG/WebP referenciados por `imageFile`, um por entrada do manifesto.
- `docs/features/11-exercise-catalog/tasks/02-exercise-catalog-curation/task.md` (alterado): status para "em andamento".
- `docs/features/11-exercise-catalog/tasks/02-exercise-catalog-curation/plan.md` (novo): este plano.

Nenhum módulo, classe, função, rota ou tela nasce ou muda nesta tarefa.

## Testes existentes que mudam

Nenhum. O script `exercise-catalog:import`, o service/controller do catálogo e os testes existentes da F11-T01 não mudam; não há spec novo.

## Mudança de dados

Importação do manifesto curado inicial em `exercise_catalog_items` pela execução manual de `npm run exercise-catalog:import`, sem migration, seed ou backfill de schema: 21 entradas inseridas (três por grupo), com reexecução idempotente por `sourceId` preservando o `id` das entradas mantidas. Nenhuma outra tabela recebe dados ou muda.

## Documentos atualizados

Nenhum. A F11-T01 já registra em `docs/hld.md` §7/§8/§11 e `docs/lld.md` §4.1/§4.2/§8.19 a tabela, as rotas, o manifesto e o script de importação; a origem, o autor e a licença iniciais ficam gravados no próprio manifesto e nas linhas de `exercise_catalog_items`, sem mudar regra, contrato ou coluna.
