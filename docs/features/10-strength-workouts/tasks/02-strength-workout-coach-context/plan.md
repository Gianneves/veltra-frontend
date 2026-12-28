# Plano da F10-T02: Treino de força no Balanço semanal e no chat

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado uma semana `[weekStart, weekEnd)` com Sessões (incluindo `rest`), atividades e Treinos de força em datas dentro e fora da janela, quando `buildWeeklyReviewMetrics` roda, então `plannedSessions` soma cada Treino de força da semana além das Sessões não-descanso e `completedSessions` soma os treinos concluídos, treino fora da janela não entra, `rest` continua fora, `noRunSessions` continua considerando só Sessões de corrida e volume, longão, qualidade, pace e extras não mudam; quando `buildWeeklyReviewContext` roda, então o JSON inclui `treinosDeForca` com data, nome, `concluido` e exercícios (nome, séries, repetições e carga em kg) em `date ASC` e exercícios por `position ASC`; quando `buildWeeklyReviewInputHash` roda, então inclui os Treinos de força e o hash muda ao incluir, editar (inclusive reordenar exercícios), concluir/desconcluir ou excluir um treino da semana.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-review-context.spec.ts`, "soma Treinos de força da semana em plannedSessions e completedSessions sem contar descanso nem mudar as métricas de corrida", "inclui treinosDeForca no contexto JSON com data, nome, concluido e exercícios" e "muda o hash do Balanço ao incluir, editar, concluir ou excluir um Treino de força".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado `WeeklyReviewsService` com `StrengthWorkoutsService.findInDateRange` dublado, quando lê uma semana do Plano vigente, então busca os Treinos de força do atleta nos limites locais `[weekStart, weekEnd)` (segunda a domingo, sem o próximo `weekStart`) e passa a lista às métricas, ao contexto, ao hash e à visão; quando um treino da semana é incluído, editado, concluído/desconcluído ou excluído em revisão `partial`, então o hash muda, a próxima leitura marca `pending` e dispara a nova geração, e o novo `inputHash` é gravado; quando a revisão é `final`, a mudança do treino não chama a IA de novo nem altera `content`/`proposals`, e a leitura recalcula as métricas com os treinos atuais; o módulo `WeeklyReviewsModule` importa `StrengthWorkoutsModule` e o service recebe `StrengthWorkoutsService` no construtor.

**Teste previsto:** unidade, `src/weekly-reviews/weekly-reviews.service.spec.ts`, "busca os Treinos de força da semana com datas locais e os passa às métricas, ao contexto e ao hash", "muda o hash e regenera o Balanço partial ao incluir, editar, concluir ou excluir um Treino de força" e "recalcula as métricas com Treinos de força no Balanço final sem regerar texto nem propostas". A importação de `StrengthWorkoutsModule` em `WeeklyReviewsModule` e a injeção no construtor são conferidas no diff em `CA5`, sem teste HTTP porque o controller não muda (`spec §8.1`).

### CA3

**Marca:** teste de unidade

**Cenário:** Dado `StrengthWorkoutsService.findForCoach` dublado, quando `CoachService.buildContext` roda durante `streamMessage`, então chama `findForCoach(userId, now)` com o mesmo `now` local da data de hoje e inclui no contexto uma seção de Treinos de força com os treinos da janela de 14 dias antes a 14 dias depois (data ASC, no máximo 29 pela unicidade por data, só do atleta), cada um com data, nome, conclusão e exercícios (nome, séries, repetições e carga em kg); sem treinos, a seção não aparece; o prompt do sistema instrui o coach a comentar os Treinos de força em texto e nunca criar, alterar ou propor Treino de força, mantendo as Propostas restritas a Sessões de corrida; o parser e a validação de Propostas não mudam e nenhuma escrita de Treino de força é feita.

**Teste previsto:** unidade, `src/coach/coach.service.spec.ts`, "inclui os Treinos de força da janela de findForCoach no contexto do chat", "omite a seção de Treinos de força quando não há treinos" e "prompt do chat comenta Treinos de força em texto e proíbe criar, alterar ou propor", além do caso existente "mantém a proposta do chat sujeita à validação existente"; a janela de -14 a +14 dias, o limite de 29, a ordem por data ASC e o filtro por `userId` continuam provados pelo caso existente "busca treinos do coach de 14 dias atrás a 14 dias à frente em date ASC, sem escrever" em `src/strength-workouts/strength-workouts.service.spec.ts`.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado o prompt do sistema de `AiService.generateWeeklyReview`, quando é montado, então explica que `sessoesPlanejadas`/`sessoesConcluidas` incluem os Treinos de força da semana e que `treinosDeForca` é contexto para comentário em texto, sem criar, alterar ou propor Treino de força e com as Propostas restritas a Sessões de corrida; a tarefa continua `weekly_review`, tier premium, temperatura 0.2, teto de 2.000 tokens, timeout de 45 s e parser inalterado, e nenhuma escrita de Plano ou Treino de força é introduzida.

**Teste previsto:** unidade, `src/ai/ai.service.spec.ts`, "prompt do Balanço semanal explica Treinos de força nas métricas e proíbe criar, alterar ou propor"; os casos existentes "pede cada tarefa ao fornecedor com o prompt, a temperatura, o teto e o timeout do LLD" (`ai.service.spec.ts`), "uses the premium model for weekly reviews" (`src/ai/model-router.spec.ts`) e os casos de parser do Balanço continuam verdes, provando que tarefa, tier, teto, timeout e parser não mudaram.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o resumo de verificação, quando quem revisa confere, então `weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts` e `coach.service.spec.ts` recebem os mocks/providers de `StrengthWorkoutsService` e os casos previstos em `CA1`–`CA3`, `ai.service.spec.ts` cobre o prompt de `CA4`, não há spec novo além dos já existentes (`spec §2.7`/§8.1), a baseline das três suítes de DI conhecidas não é tocada, e `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados e `npm run build` passam no backend.

## Contrato

O contrato não muda.

Nenhuma rota, evento ou tabela é criada, alterada ou removida. A tarefa só muda comportamento interno de Balanço semanal e chat: o JSON de contexto da IA em `weekly-review-context.ts` ganha `treinosDeForca`, o hash de insumo passa a incluir os Treinos de força e os prompts de chat e `weekly_review` em `ai.service.ts`/`coach.service.ts` são ajustados; as respostas de `GET/POST /weekly-reviews*` e do chat mantêm a mesma forma, e as tabelas `strength_workouts`, `strength_workout_exercises` e `weekly_reviews` não mudam. A tabela de rotas do HLD §8, o modelo de dados do LLD §4 e as seções de endpoint do LLD não recebem delta; o comportamento interno fica registrado no LLD §8.18, §11.1, §11.3, §11.4, §11.9, §12 e §19.4.

## Verificação do contrato

Nenhum item: sem rota, evento ou tabela, não há resposta, status ou restrição de banco a provar. A conferência do fim da tarefa olha apenas que `weekly_reviews` e as respostas existentes não ganharam escrito novo; `CA1`–`CA4` provam o contexto, o hash e os prompts, e `CA5` confere o diff.

## Decisões

- `weekly-review-context.ts` continua puro e recebe `strengthWorkouts?: StrengthWorkout[]` em `WeeklyReviewMetricsInput`, `WeeklyReviewContextInput` e `WeeklyReviewHashInput`, tratando a ausência como lista vazia. Motivo: `CA1` e `spec §5.2`; os construtores puros seguem testáveis sem banco e chamadas antigas continuam compilando, enquanto o service sempre passa a lista.
- A janela da semana compara datas locais `YYYY-MM-DD`: um helper de data local (ano/mês/dia do servidor, não `toISOString`) calcula o início e o fim local, e o filtro puro mantém `date >= início && date < fim`; o service chama `StrengthWorkoutsService.findInDateRange(userId, segunda, domingo)` porque `findInDateRange` é inclusiva nos dois limites. Motivo: `CA1`, `CA2` e `spec §2.4`/§5.2; evita incluir o treino da segunda seguinte e evita deslocamento de data em fusos diferentes de UTC.
- `buildWeeklyReviewMetrics` soma cada Treino de força da semana em `plannedSessions` e os `completed` em `completedSessions`; `rest` continua fora, `noRunSessions` continua contando só Sessões de corrida e as demais métricas continuam inalteradas. Motivo: `CA1`, `spec §2.4`/§6.2 e `LLD §11.9`; o Treino de força pode dividir a data com uma Sessão, então cada treino soma um item próprio sem substituir a Sessão.
- `buildWeeklyReviewContext` sempre inclui `treinosDeForca` (array vazio quando não há treino), mapeando `date → data`, `name → nome`, `completed → concluido` e `exercicios` com `name → nome`, `sets → series`, `reps → repeticoes`, `loadKg → cargaKg`, ordenando treinos por data ASC e exercícios por `position ASC`. Motivo: `CA1` e `spec §5.2`; a forma do JSON fica estável e o hash muda quando o primeiro treino entra ou quando o último sai.
- `buildWeeklyReviewInputHash` inclui os Treinos de força da semana com data, nome, conclusão e exercícios (incluindo `posicao` no insumo interno do hash, embora o contexto não exponha posição). Motivo: `CA1`/`CA2` e `spec §2.5`/§5.2; incluir `posicao` garante que reordenar exercícios de um treino também mude o hash, e a ordem não se perde na canonicalização de arrays.
- `WeeklyReviewsService` injeta `StrengthWorkoutsService`, e `WeeklyReviewsModule` importa `StrengthWorkoutsModule`; um helper privado busca os treinos da janela e a lista flui para `collectInput`/hash, `buildView`/métricas, `generate`/contexto e `buildViewForReview`. Na leitura de revisão `partial`, o hash é comparado com a busca fresca dos treinos; na `final`, a visão recalcula as métricas com a lista fresca sem chamar a IA nem tocar em `content`/`proposals`. Motivo: `CA2` e `LLD §8.18`/§11.9; reaproveita os métodos públicos já entregues na T01 sem escrita nova e mantém o congelamento do texto `final`.
- `CoachService` injeta `StrengthWorkoutsService` e `CoachModule` importa `StrengthWorkoutsModule`; `buildContext` chama `findForCoach(userId, now)` uma vez com o mesmo `now` local já usado no contexto e só adiciona a seção quando a lista não está vazia, após o resumo rico de corridas, com uma linha por treino contendo data, nome, conclusão (`planejado`/`concluído`) e exercícios na ordem de `position` (`nome: sériesxrepetições, carga kg`). Motivo: `CA3` e `LLD §11.3` item 9; a janela, o limite de 29, a ordem e o escopo por `userId` ficam no `findForCoach` já testado, sem duplicar filtro no coach.
- O prompt do chat (`COACH_SYSTEM_PROMPT`) e o prompt de `weekly_review` em `AiService.generateWeeklyReview` passam a instruir que os Treinos de força podem ser comentados em texto (data, conclusão, exercícios, séries, repetições e carga) e que o coach nunca cria, altera ou propõe Treino de força; as Propostas continuam valendo somente para Sessões de corrida e o prompt de `weekly_review` também explica que `sessoesPlanejadas`/`sessoesConcluidas` incluem os Treinos de força da semana. Motivo: `CA3`, `CA4` e `ADR-0002`/`ADR-0007`; nenhuma tarefa, tier, teto, timeout, parser ou caminho de escrita de IA é alterado.
- `CA4` é provado acrescentando um caso ao `src/ai/ai.service.spec.ts` existente (sem criar arquivo de spec novo) e mantendo verdes os casos existentes de tarefa/tier/teto/timeout e parser; `CA2` e `CA3` usam mocks apenas dos métodos de leitura de `StrengthWorkoutsService`, de modo que qualquer chamada de escrita quebraria o teste. Motivo: `CA4`, `CA5` e `spec §2.7`/§8.1; cobre o prompt e a ausência de escrita sem abrir ponto de teste novo.
- Nenhum arquivo do frontend é tocado nesta tarefa: o rótulo "Aderência" do `weekly-review-card` está na tarefa 03/04 conforme a decomposição da spec. Motivo: escopo da tarefa 02 e `spec §7`; o Balanço já consome `plannedSessions`/`completedSessions` e passa a receber os números com Treinos de força sem mudar a forma da resposta.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-backend/src/weekly-reviews/weekly-review-context.ts`: `WeeklyReviewMetricsInput`, `WeeklyReviewContextInput` e `WeeklyReviewHashInput` ganham `strengthWorkouts?: StrengthWorkout[]`; novo helper exportado de data local (`localDateOnly`), filtro da janela `[weekStart, weekEnd)`, `buildWeeklyReviewMetrics` soma Treinos de força, `buildWeeklyReviewContext` inclui `treinosDeForca` e `buildWeeklyReviewInputHash` inclui os treinos.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.ts`: construtor ganha `StrengthWorkoutsService`; `WeeklyReviewInput` ganha `strengthWorkouts`; helpers e fluxos `collectInput`, `currentInputHash`, `buildView`, `buildViewForReview`, `generate` e `getForWeek`/`getLatest`/`generateForWeek` passam os treinos da janela para métricas, contexto, hash e visão.
- `veltra-backend/src/weekly-reviews/weekly-reviews.module.ts`: importa `StrengthWorkoutsModule`.
- `veltra-backend/src/coach/coach.service.ts`: construtor ganha `StrengthWorkoutsService`; `COACH_SYSTEM_PROMPT` ganha as regras de Treinos de força; `buildContext` chama `findForCoach(userId, now)` e inclui a seção de Treinos de força quando não vazia.
- `veltra-backend/src/coach/coach.module.ts`: importa `StrengthWorkoutsModule`.
- `veltra-backend/src/ai/ai.service.ts`: `generateWeeklyReview` tem o prompt do sistema ajustado para métricas que incluem Treinos de força e comentário em texto sem criar/alterar/propor; assinatura, tarefa, tier, teto, timeout e parser não mudam.
- `veltra-backend/src/weekly-reviews/weekly-review-context.spec.ts`: casos novos de `CA1`.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: provider dublê de `StrengthWorkoutsService` no `TestingModule`, casos de `CA2` e atualização do fixture de hash/injeção onde necessário.
- `veltra-backend/src/coach/coach.service.spec.ts`: provider dublê de `StrengthWorkoutsService` no `TestingModule` e casos de `CA3`.
- `veltra-backend/src/ai/ai.service.spec.ts`: caso de `CA4` para o prompt do Balanço semanal; casos existentes de tarefa/teto/timeout/parser ficam verdes.

## Testes existentes que mudam

- `src/weekly-reviews/weekly-reviews.service.spec.ts`: todos os casos existentes precisam do provider `StrengthWorkoutsService` (dublê de leitura com `findInDateRange` devolvendo `[]` por padrão) porque o construtor ganha a dependência; os casos de hash/contexto passam a refletir `strengthWorkouts: []` por padrão, e os casos de `CA2` acrescentam treinos da semana.
- `src/coach/coach.service.spec.ts`: todos os casos existentes precisam do provider `StrengthWorkoutsService` (`findForCoach` devolvendo `[]` por padrão); o prompt do sistema passa a conter o bloco de Treinos de força, sem quebrar as asserções atuais de regras críticas e propostas; os casos de `CA3` cobrem a seção e o prompt novos.
- `src/weekly-reviews/weekly-review-context.spec.ts`: casos existentes continuam válidos (a lista de treinos é opcional nos construtores puros), e os casos de `CA1` cobrem métricas, contexto e hash; asserções de hash que comparam o payload passam a considerar `treinosDeForca` quando a lista é informada.
- `src/ai/ai.service.spec.ts`: o caso existente de tarefa/teto/timeout continua verde e ganha um caso de conteúdo do prompt de `weekly_review` (`CA4`); o parser do Balanço não muda e seus casos existentes continuam verdes.
- `src/strength-workouts/strength-workouts.service.spec.ts`: não muda nesta tarefa; os casos existentes de `findInDateRange` e `findForCoach` continuam sendo a prova da janela, do limite de 29, da ordem e do escopo por `userId`.

## Mudança de dados

Nenhuma. Sem seed, backfill ou migration; nenhuma tabela ou coluna muda (`strength_workouts`, `strength_workout_exercises` e `weekly_reviews` ficam como estão).

## Documentos atualizados

Nenhum neste commit de plano. O `docs/hld.md` (§5.2, §6.14 e §11) e o `docs/lld.md` (§8.18, §11.1, §11.3, §11.4, §11.9, §12, §18.3, §19.4 e §20) já receberam o delta da F10 marcado como `(F10, planejado)` no commit da spec; a implementação desta tarefa remove os marcadores do contexto do Balanço/chat e registra o as-built conforme o "LLD a atualizar" da tarefa, sem alterar o texto dos critérios nem antecipar as tarefas 03–04.
