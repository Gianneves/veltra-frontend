# Roteiro manual e revisão — F11-T03

> Registro da revisão humana de CA1–CA5 e da execução do roteiro manual da
> [spec](../../spec.md) §8.3 passos 1–6 e 8 no frontend, com o catálogo inicial importado pela
> F11-T02. Ambiente: frontend e backend locais do usuário; usuário temporário criado no Postgres e
> sessão temporária no Redis para o roteiro, removidos ao final. Nenhum treino, exercício ou
> alteração de manifesto ficou persistido.

## CA1 — client, tipos e URL da imagem

- `veltra-frontend/src/lib/api/client.ts` passa a exportar `BASE_URL` (constante existente), sem
  alterar `request`, `errorFromResponse`, `transformKeys`/`camelCase` nem `credentials: "include"`.
- `veltra-frontend/src/lib/api/types.ts` declara `ExerciseCatalogItem` com `id`, `name`,
  `attribution`, `author`, `license`, `imageAttribution`, `imageAuthor` e `imageLicense` como
  `string`. A linha de fechamento ausente da interface `BodyMeasurementsView` (perdida no merge
  anterior já commitado na branch) foi restaurada para o `npx tsc --noEmit` voltar a passar.
- `veltra-frontend/src/lib/api/exercise-catalog.ts`: `searchExerciseCatalog(query)` chama
  `api.get<ExerciseCatalogItem[]>("/exercise-catalog?q=" + encodeURIComponent(query))` e deixa
  `ApiError` propagar; `exerciseCatalogImageUrl(id)` devolve
  `${BASE_URL}/exercise-catalog/${encodeURIComponent(id)}/image`.
- Nenhum outro módulo ou tratamento de erro do client mudou.

Resultado: aprovado.

## CA2 — ação por linha, seletor e estados

- `veltra-frontend/src/components/strength-workout-exercises-editor.tsx` mantém a mesma interface
  de props e ganha `openPickerIndex`: cada linha do editor compartilhado por `/strength-workouts/new`
  e `/strength-workouts/[id]` mostra a ação "Buscar no catálogo", que abre o seletor na própria
  linha; abrir em outra linha fecha a anterior e há apenas um `input[type="search"]` por vez.
- `veltra-frontend/src/components/exercise-catalog-picker.tsx`: campo "Buscar exercício", debounce
  de 300 ms com limpeza do timer, termo vazio limpa o estado sem chamar a API, e descarte de
  resposta antiga por sequência em `useRef` (também invalidada no unmount). "Tentar novamente"
  repete o último termo buscado; "Usar nome livre" chama `onUseFreeName`.
- O roteiro manual observou:
  - abrir "Buscar no catálogo" exibe "Buscar exercício" na linha, sem modal, página nova nem item
    de sidebar;
  - com latência simulada, digitar `triceps` mostrou "Carregando catálogo de exercícios…" e depois
    cards de "Extensão de tríceps com barra" e "Tríceps testa com barra EZ" com imagem estática
    carregada por `GET /api/v1/exercise-catalog/:id/image` (cookie de sessão), nome, atribuição,
    autor e licença do exercício e da imagem;
  - `SUPINO` e `tríceps` retornaram os mesmos itens esperados (busca sem caixa/acento);
  - resposta antiga atrasada de `supino` foi descartada quando a busca atual já era `triceps`
    (os cards finais permaneceram os de tríceps);
  - termo sem correspondência mostrou "Nenhum exercício encontrado no catálogo." e "Usar nome livre";
  - rota de busca bloqueada mostrou "Não foi possível carregar o catálogo de exercícios. Tente
    novamente." com "Tentar novamente" e "Usar nome livre", mantendo os demais campos habilitados;
    ao desbloquear, "Tentar novamente" refez a busca do último termo (`agachamento`) e trouxe
    "Agachamento livre com barra" e "Agachamento taça com halter";
  - imagem bloqueada ocultou a imagem quebrada do card, que manteve nome, atribuição e seleção;
  - o seletor usa tokens `surface-*`/`on-surface*`/`primary*`/`error*` e o `Button` existente, sem
    cor literal, token novo ou componente novo em `components/ui`.

Resultado: aprovado.

## CA3 — seleção, nome livre e isolamento do formulário

- Escolher um card chama `onSelect(item.name)`, o editor executa
  `onChange(index, "name", item.name)` e fecha o seletor. No roteiro manual com séries `4`,
  repetições `8` e carga `60 kg` preenchidas, o nome passou a "Tríceps testa com barra EZ", os
  demais valores permaneceram, data e nome do treino não mudaram, o campo de nome continuou
  editável (aceitou edição e volta) e o seletor fechou. Na edição em `/strength-workouts/[id]`, o
  mesmo fluxo trocou o nome da linha para "Supino com halteres" preservando `4x8`/`60 kg` e os
  valores da outra linha (`3x12`/`20 kg`).
- "Usar nome livre" fechou o seletor mantendo o nome já preenchido da linha (`Tríceps testa com
  barra EZ`) e, em outra linha, o nome livre `Exercício livre inventado`; remover a linha fecha o
  seletor aberto.
- O treino misto salvo com "Tríceps testa com barra EZ" + "Exercício livre inventado" manteve os
  dois nomes no detalhe, e salvar a edição com "Supino reto" + nome livre continuou funcionando
  pelo mesmo contrato de salvar.
- O seletor não altera validação, payload nem a chamada de salvar; a falha de busca não bloqueou
  o formulário e o salvamento com nome livre funcionou.

Resultado: aprovado.

## CA4 — escopo e ausência de imagem/atribuição no treino

- O treino aberto, o detalhe, o histórico "Últimos registros" e o diálogo de copiar/excluir não
  exibem imagem nem atribuição do catálogo: o detalhe salvo mostrou apenas nomes ("Tríceps testa
  com barra EZ", "Supino com halteres", "Exercício livre inventado"), os registros do histórico
  (`4x8 · 60 kg` e `3x12 · 20 kg`), `imgCount` apenas das imagens fixas do layout e nenhuma
  ocorrência de "Atribuição"/"Licença". O diálogo "Copiar para outra data" também não trouxe
  imagem/atribuição.
- O diff da tarefa alterou somente `client.ts`, `types.ts`, `exercise-catalog.ts`,
  `exercise-catalog-picker.tsx` e `strength-workout-exercises-editor.tsx`; não há página de
  catálogo, item de sidebar, componente novo em `components/ui`, token novo em `globals.css`,
  Server Action, WebSocket ou SSE. Dashboard, Análises, Atividades, Plano, Meta, Perfil e chat não
  mudaram; backend, manifesto curado e regras de salvar/validar do Treino de força não mudaram.

Resultado: aprovado.

## CA5 — TypeScript e roteiro manual com o catálogo inicial da F11-T02

- `npx tsc --noEmit` em `veltra-frontend`: sem erros.
- Roteiro manual da spec §8.3:
  1. `/strength-workouts/new` sem Meta/Plano mostrou "Buscar no catálogo" na linha; abrir exibiu
     "Buscar exercício" na própria linha, sem nova página, item de sidebar ou modal.
  2. Busca `triceps`/`tríceps`/`SUPINO` mostrou carregamento e cards com imagem, nome, atribuição,
     autor e licença do exercício e da imagem; imagens carregaram pela rota autenticada.
  3. Termo sem correspondência mostrou o vazio e "Usar nome livre"; salvar com nome livre funcionou.
  4. Rota de busca bloqueada mostrou o erro com "Tentar novamente" e "Usar nome livre"; campos
     permaneceram utilizáveis e "Tentar novamente" refez a busca do último termo.
  5. Séries/repetições/carga preenchidas permaneceram ao escolher um card; o seletor fechou; o
     nome ficou editável; salvar gravou só o nome; reabrir o treino mostrou o nome sem imagem nem
     atribuição; o histórico "Últimos registros" usou o mesmo nome exato.
  6. Treino com exercício escolhido no catálogo e nome livre foi salvo e exibido corretamente;
     nome livre igual ao do catálogo gera o mesmo texto salvo (comportamento F11-T02 preservado),
     sem associação automática.
  8. Com backup e restauração do manifesto versionado, a curadoria foi editada (renomear "Supino
     reto" para "Supino reto (curadoria nova)", trocar a imagem de "Levantamento terra" e
     substituir "Tríceps testa com barra EZ" por uma entrada temporária "Tríceps temporário
     step8" para manter a cobertura mínima de 21 entradas e 3 por grupo) e `npm run
     exercise-catalog:import` sincronizou (`1 inserida, 20 atualizadas, 1 removida`). A busca
     passou a refletir o novo catálogo, enquanto os treinos salvos mantiveram os nomes antigos
     ("Tríceps testa com barra EZ", "Supino reto") e o histórico (`hist=1` em "Exercício livre
     inventado"). O manifesto original foi restaurado e reimportado; a busca voltou aos nomes
     originais e o `git diff` de `data/exercise-catalog/manifest.json` ficou vazio.
- Após o ajuste do estado do seletor na revisão (limpeza/invalidação da sequência no cleanup do efeito), uma smoke do roteiro repetiu busca com resposta antiga descartada, erro com "Tentar novamente" e seleção de card, com o mesmo resultado.
- Nenhum runner de teste de frontend foi criado; nenhum spec do backend foi alterado.

Resultado: aprovado.
