# Plano da F11-T03: Seletor do Catálogo de exercícios no Treino de força

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff de `veltra-frontend/src/lib/api/client.ts`, `src/lib/api/types.ts` e `src/lib/api/exercise-catalog.ts`, quando quem revisa confere os três arquivos, então `client.ts` exporta a base URL (`BASE_URL`) sem mudar `request`, `errorFromResponse`, a conversão `snake_case` → `camelCase` nem `credentials: "include"`; `types.ts` declara `ExerciseCatalogItem` com `id`, `name`, `attribution`, `author`, `license`, `imageAttribution`, `imageAuthor` e `imageLicense` como `string`; `exercise-catalog.ts` expõe `searchExerciseCatalog(query)` chamando `GET /exercise-catalog?q=` pelo `api` existente com `encodeURIComponent` e deixando `ApiError` propagar sem capturar, e `exerciseCatalogImageUrl(id)` montando a URL absoluta `${BASE_URL}/exercise-catalog/${encodeURIComponent(id)}/image` a partir da base do client; nenhum outro módulo ou tratamento de erro do client muda.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o editor compartilhado `src/components/strength-workout-exercises-editor.tsx` usado por `/strength-workouts/new` e `/strength-workouts/[id]` e o componente `src/components/exercise-catalog-picker.tsx`, quando quem revisa confere o diff e executa o roteiro manual da spec §8.3 passos 1–4 com o catálogo inicial da F11-T02, então cada linha de Exercício mostra a ação "Buscar no catálogo" que abre o seletor na própria linha com o campo "Buscar exercício", sem página nova, item de sidebar ou modal; termo não vazio dispara a busca com debounce de 300 ms, termo vazio não busca e respostas antigas são descartadas por sequência/flag para não sobrescrever a busca atual; durante a busca aparece "Carregando catálogo de exercícios…"; com resultado aparecem cards com imagem estática via `exerciseCatalogImageUrl` (falha da imagem mantém nome, atribuição e seleção do card), nome, atribuição, crédito do autor e licença do exercício e da imagem; sem correspondência aparece "Nenhum exercício encontrado no catálogo."; na falha aparece "Não foi possível carregar o catálogo de exercícios. Tente novamente." com "Tentar novamente", que repete a busca do último termo, e "Usar nome livre"; o seletor usa somente tokens `surface-*`/`on-surface*`/`primary*`/`error*` e componentes existentes, sem cor literal, sem token novo e sem componente novo em `components/ui`; apenas um seletor fica aberto por vez e abrir ou fechar não altera os campos do formulário.

### CA3

**Marca:** revisão humana

**Cenário:** Dado o formulário de criar ou editar um Treino de força com séries, repetições e carga preenchidas, quando quem revisa executa o roteiro manual da spec §8.3 passos 3–6, então escolher um card preenche apenas o nome do Exercício da linha via `onChange(index, "name", item.name)`, fecha o seletor, preserva séries, repetições e carga e mantém o nome editável no mesmo campo; "Usar nome livre" fecha o seletor mantendo o nome livre já digitado; o seletor não altera data, nome do treino, validação, payload nem o contrato de salvar; a falha da busca não bloqueia o formulário nem o salvamento, inclusive quando o treino mistura exercícios escolhidos do catálogo e nomes livres.

### CA4

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e as telas percorridas no roteiro manual da spec §8.3 passos 1–6 e 8, quando quem revisa confere os arquivos alterados e as telas, então o treino aberto, o detalhe, o histórico "Últimos registros" e a cópia continuam exibindo somente o nome do Exercício, sem imagem nem atribuição do catálogo; não há página de catálogo, item de sidebar, componente novo em `components/ui`, token novo em `globals.css`, Server Action, WebSocket ou SSE; Dashboard, Análises, Atividades, Plano, Meta, Perfil e chat não mudam; o backend, o manifesto curado e as regras de salvar/validar do Treino de força não mudam.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o frontend da tarefa e o catálogo inicial importado pela F11-T02, quando quem revisa executa `npx tsc --noEmit` em `veltra-frontend` e o roteiro manual da spec §8.3 passos 1–6 e 8, então o TypeScript termina sem erro e o roteiro confirma busca com acento e variação de caixa, cards com imagem, nome, atribuição, autor e licença do exercício e da imagem, estado vazio, erro com "Tentar novamente" e "Usar nome livre", seleção preservando séries, repetições e carga, mistura de catálogo e nome livre e detalhe/histórico sem imagem; nenhum runner de teste de frontend é criado.

## Contrato

O contrato não muda. A tarefa não cria, altera nem remove rota, evento ou tabela; apenas consome no frontend as rotas `GET /api/v1/exercise-catalog?q=` e `GET /api/v1/exercise-catalog/:id/image` já definidas na F11-T01 (`docs/hld.md` §8, `docs/lld.md` §8.19).

## Verificação do contrato

O contrato não muda, então não há item novo de rota, evento ou tabela a provar. O consumo das duas rotas existentes pela busca e pela imagem é exercitado em `CA2` e `CA5` (roteiro manual), e a ausência de rota, evento, tabela ou tela nova é conferida em `CA4`.

## Decisões

- `src/lib/api/client.ts` passa a exportar a constante `BASE_URL` já existente; `exercise-catalog.ts` a importa para montar `exerciseCatalogImageUrl(id)` e chama `api.get` em `searchExerciseCatalog(query)`. Motivo: `CA1`, `spec §2.3`/`§5.2` e `LLD §17.3`; é o menor export possível e não muda requisição, erro nem `camelCase`.
- `exerciseCatalogImageUrl(id)` devolve `${BASE_URL}/exercise-catalog/${encodeURIComponent(id)}/image`; no card, a imagem é um `<img>` com `src` nessa URL (o cookie de sessão vai no carregamento), `alt` em pt-BR derivado do nome e um fallback local que oculta a imagem quebrada sem esconder nome, atribuição ou seleção. Motivo: `CA1`, `CA2`, `spec §2.3`/`§5.2` e `§9`; preserva o contrato da rota autenticada e a degradação sem bloquear o card.
- O seletor fica em `src/components/exercise-catalog-picker.tsx` com props `onSelect(name: string)` e `onUseFreeName()`, estado local de termo, resultado, carregamento e erro, debounce de 300 ms com limpeza do timer e descarte de resposta antiga por sequência em `useRef`; termo vazio limpa o estado e não chama a API, e "Tentar novamente" repete o último termo buscado. Motivo: `CA2` e `spec §5.2`/`§6.2`; mantém o componente isolado e não deixa resposta fora de ordem sobrescrever a busca atual.
- O editor `strength-workout-exercises-editor.tsx` guarda apenas o índice do seletor aberto (`openPickerIndex`), permitindo um por vez; abrir em outra linha fecha o anterior, remover uma linha fecha o seletor aberto, e escolher um card chama `onChange(index, "name", name)` antes de fechar, sem tocar em séries, repetições, carga, data, nome do treino ou validação. Motivo: `CA2`, `CA3`, `spec §2.4`/`§5.2`; preserva a interface atual do editor (mesmas props) e o fluxo dos pais.
- Os cards são acionáveis por teclado e clique (controle do tipo `button`), exibem imagem, nome, atribuição, autor e licença do exercício e da imagem e reutilizam `Button` e os tokens existentes; não há componente novo em `components/ui` nem token novo. Motivo: `CA2`, `CA4`, `spec §2.4`/`§5.2` e `LLD §17.5`.
- A prova do frontend é `npx tsc --noEmit` e roteiro manual da spec §8.3, sem runner de teste novo; nenhum spec do backend nem teste existente muda. Motivo: `CA5`, `spec §2.5`/`§8.1` e `.opencode/rules/tests.md`.
- Nenhuma decisão em aberto.

## Arquivos e interfaces

- `veltra-frontend/src/lib/api/client.ts` (alterado): exporta `BASE_URL`; `request`, `errorFromResponse`, `transformKeys` e `credentials: "include"` inalterados.
- `veltra-frontend/src/lib/api/types.ts` (alterado): novo `ExerciseCatalogItem` com `id`, `name`, `attribution`, `author`, `license`, `imageAttribution`, `imageAuthor` e `imageLicense`.
- `veltra-frontend/src/lib/api/exercise-catalog.ts` (novo): `searchExerciseCatalog(query: string): Promise<ExerciseCatalogItem[]>` (propaga `ApiError`) e `exerciseCatalogImageUrl(id: string): string`.
- `veltra-frontend/src/components/exercise-catalog-picker.tsx` (novo): `ExerciseCatalogPicker` com props `onSelect(name: string): void` e `onUseFreeName(): void`; campo "Buscar exercício", debounce de 300 ms, descarte de resposta antiga, estados de carregamento/vazio/erro/resultado, cards com imagem/nome/atribuição/autor/licença do exercício e da imagem, "Tentar novamente" e "Usar nome livre".
- `veltra-frontend/src/components/strength-workout-exercises-editor.tsx` (alterado): ação "Buscar no catálogo" em cada linha, estado `openPickerIndex`, renderização inline de `ExerciseCatalogPicker` e fechamento ao escolher card, usar nome livre ou remover linha; mesma interface de props.
- `docs/features/11-exercise-catalog/tasks/03-exercise-catalog-picker/task.md` (alterado): status para "em andamento".
- `docs/features/11-exercise-catalog/tasks/03-exercise-catalog-picker/plan.md` (novo): este plano.
- `docs/hld.md`, `docs/lld.md`: delta planejado desta tarefa (ver "Documentos atualizados").

## Testes existentes que mudam

Nenhum. Não há suíte de testes automatizados no frontend e nenhum spec ou teste do backend é alterado.

## Mudança de dados

Nenhuma. Sem seed, backfill ou alteração de schema.

## Documentos atualizados

- `docs/hld.md`, §5.1 "Frontend": linhas de `/strength-workouts/new` e `/strength-workouts/[id]` registram, como planejado na F11-T03, o editor compartilhado com a ação "Buscar no catálogo" e o seletor na própria linha preenchendo só o nome, sem imagem/atribuição no detalhe, histórico ou cópia.
- `docs/hld.md`, §6.14 "Treino de força": nota planejada da F11-T03 com o fluxo do seletor (busca, cards com atribuição/licença, estados, "Usar nome livre"), preenchimento só do nome, isolamento da falha e ausência de página, sidebar, componente/token novo, Server Action, WebSocket ou SSE.
- `docs/lld.md`, §17.1 "App Router": nota de que o seletor vive no editor compartilhado de `/strength-workouts/new` e `/strength-workouts/[id]`, sem página nem item de sidebar.
- `docs/lld.md`, §17.3 "Client HTTP": `exercise-catalog.ts` (`searchExerciseCatalog` propaga `ApiError` e `exerciseCatalogImageUrl`), exportação de `BASE_URL` em `client.ts` e tipo `ExerciseCatalogItem`, sem mudar erro/`camelCase`.
- `docs/lld.md`, §17.5 "Design system": seletor fora de `components/ui`, reutilizando componentes e tokens existentes, sem token novo.
- `docs/lld.md`, §17.6 "Páginas e dados": fontes `searchExerciseCatalog`/`exerciseCatalogImageUrl` nas telas de criação e edição e fluxo do seletor com estados, seleção, "Usar nome livre", um seletor por vez e falha isolada do formulário/salvamento.
- `docs/lld.md`, §18.3 "Testes existentes": prova do frontend da F11-T03 por `npx tsc --noEmit` e roteiro manual da spec §8.3 (passos 1–6 e 8), sem runner nem spec novo.
- `docs/lld.md`, §20 "Lacunas e cuidados conhecidos": cuidados do frontend do catálogo (sem runner de frontend, imagem autenticada por cookie e fallback, falha de busca não bloqueia o salvar, sem componente/token novo nem exibição de imagem no treino).
