# 02: Curadoria inicial do Catálogo de exercícios

**Status:** em andamento

**Objetivo:** entregar o manifesto curado inicial e as imagens estáticas do Catálogo de exercícios, com atribuição, crédito do autor e licença por exercício e por imagem, e importá-lo para o banco para que a busca e a rota de imagem sirvam um catálogo real que atenda à cobertura mínima do PRD.

**Escopo:** entram `data/exercise-catalog/manifest.json` e `data/exercise-catalog/images/*` com pelo menos 21 exercícios em pt-BR, cobrindo os sete grupos (peito, costas, pernas, ombros, bíceps, tríceps e core) com pelo menos três exercícios por grupo, cada entrada com `sourceId` único, atribuição/autor/licença do exercício e da imagem e imagem estática PNG/JPEG/WebP (sem GIF, vídeo ou animação), usando o subconjunto curado do wger conforme ADR-0008; e a execução de `npm run exercise-catalog:import` com a verificação da busca e das imagens pela API. Ficam de fora o contrato do módulo e do script (01), o seletor do frontend (03), nova regra de busca ou mudança de coluna/rota, painel administrativo e imagens fora do subconjunto curado.

**Bloqueada por:** 01 — Catálogo de exercícios no backend.

**Decisões consumidas de outras tarefas:** 01 — Catálogo de exercícios no backend: esquema do manifesto (`sourceId`, `name`, `muscleGroup`, `attribution`, `author`, `license`, `imageFile`, `imageAttribution`, `imageAuthor`, `imageLicense`), regras de validação/cobertura, caminho dos arquivos e sincronização transacional por `sourceId`.

**LLD de origem:** §4.1 — Entidades e colunas (`exercise_catalog_items`); §4.2 — Observações de modelagem; nova subseção do módulo `exercise-catalog`; ADR-0008.

**LLD a atualizar:** Nenhum (o caminho, o esquema do manifesto e as regras de importação ficam registrados na 01; o conteúdo curado inicial não muda coluna nem contrato). Se a implementação registrar a origem/licença inicial nas lacunas, anotar em HLD §11.

## Critérios de aceite

- [ ] **CA1** · Existem o manifesto e as imagens versionadas em `veltra-backend/data/exercise-catalog/`, com pelo menos 21 exercícios, pelo menos três em cada um dos sete grupos (`chest`, `back`, `legs`, `shoulders`, `biceps`, `triceps`, `core`), nomes em pt-BR, `sourceId`/`name` únicos, imagem estática PNG/JPEG/WebP por entrada, atribuição, autor e licença preenchidos para exercício e para imagem, com a atribuição/termos CC-BY-SA do wger conforme a ADR-0008.
- [ ] **CA2** · `npm run exercise-catalog:import` executa com o manifesto inicial sem erro e deixa o catálogo sincronizado no banco; rodar o mesmo manifesto de novo não duplica entradas nem altera os `id` das entradas mantidas.
- [ ] **CA3** · Com o catálogo importado, `GET /exercise-catalog?q=` devolve os exercícios correspondentes (inclusive com busca sem acento/caixa) com imagem e campos de atribuição/autor/licença de exercício e imagem, e `GET /exercise-catalog/:id/image` devolve a imagem estática com o `Content-Type` correto; a cobertura mínima dos sete grupos é confirmada no manifesto.
- [ ] **CA4** · Nenhum treino de força salvo, histórico, regra do Coach, Balanço semanal, Analytics, Aderência ou outra área passa a depender do catálogo; a importação só grava `exercise_catalog_items`.
