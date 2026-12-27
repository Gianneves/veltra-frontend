# Spec — Goal benchmark clarity

> **Status:** pronto
> **Funcionalidade:** `F16`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADR:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Trocar o vocabulário exibido ao atleta na criação, edição e regeneração da **Meta**, na espera e
nos erros do teste de 3 km e do **Plano**, no resultado do teste e na **Calibração do plano**:
os textos de tela passam a usar "teste de 3 km" em linguagem direta, sem prometer geração do
**Plano** antes do teste, preservando os termos canônicos em documentos, código, dados e contrato de
API. Nenhuma regra de negócio, estado, rota, tabela ou fluxo muda; os requisitos de produto estão
no [PRD](./prd.md) §3 e §5.

O que já está decidido no `LLD §8.15 — Sessão de benchmark`, `LLD §8.17 — Ciclo de benchmark antes
do Plano`, `LLD §9 — Goals`, `LLD §17.5 — Design system` e `LLD §17.6 — Páginas e dados` não é
reaberto. O delta planejado de texto já está registrado nessas seções com o marcador
`(F16, planejado)`.

---

## 2. Decisões de implementação

### 2.1 "Teste de 3 km" é só texto exibido ao atleta

1. Em todo texto exibido ao atleta, **"Sessão de benchmark"** e **"Benchmark de 3 km"** dão lugar a
   **"teste de 3 km"** (com caixa conforme o contexto de rótulo ou frase). Documentos, código,
   testes, nomes de campos, valores de enum, códigos de erro, chaves e contrato de API continuam
   usando os termos canônicos do [glossário](../../../GLOSSARY.md): **Sessão de benchmark**,
   **Benchmark de 3 km** e **Pareamento**.
2. Isso vale inclusive para rótulos derivados de `typeLabels` (`training-display.ts`), evidências da
   **Avaliação do coach**, linha de resultado na **Meta**, textos legados do cartão de
   **Calibração do plano**, mensagens de validação do dia e textos de erro/retry de teste e
   **Plano**.
3. O `GLOSSARY.md` registra "teste de 3 km" como termo a evitar na documentação de domínio; o PRD
   §1 e o critério 11 abrem a exceção apenas para o texto exibido ao atleta. O glossário permanece
   inalterado; a exceção fica registrada nesta spec e na seção `LLD §17.6`.

Origem: PRD §1, §5 critério 11 e §6; `LLD §2 — Convenções transversais`; `LLD §17.5 — Design
system`; `LLD §17.6 — Páginas e dados`; `docs/design-system.md` §Regras.

### 2.2 Os textos nascem no backend quando são conteúdo de API e no frontend quando são da tela

Não há novo contrato: `summary` da **Avaliação do coach**, a nota fixa salva nas sessões e a
mensagem de `INVALID_BENCHMARK_DATE` continuam nos mesmos campos e códigos, só com outro texto.

1. `GOAL_ASSESSMENT_FALLBACK_SUMMARY` (backend) passa a usar a redação de referência do PRD §5
   ("Fallback do coach"). Para atleta abaixo de 12 anos, `GoalsService.assess` devolve uma variante
   que aplica as verificações de segurança, confirma que a **Meta** pode ser salva normalmente e
   avisa que, como a idade não permite o teste de 3 km, o **Plano** conservador será gerado direto,
   sem prometer teste nem **Plano** depois do teste. A escolha entre as duas usa a idade já
   resolvida pelo perfil do atleta, sem criar regra de idade nova.
2. `BENCHMARK_RETRY_NOTE` (backend) passa a usar a redação de referência do PRD §5 ("Teste sem
   trecho de 3 km"). Ele continua sendo gravado em `training_sessions.notes` no vínculo sem trecho
   identificável e removido no sucesso da extração (`LLD §8.15`).
3. A mensagem de `INVALID_BENCHMARK_DATE` no backend (`src/utils/benchmark-date.ts`) e as mensagens
   locais equivalentes de `veltra-frontend/src/lib/format.ts` usam "teste de 3 km" em vez de
   "Sessão de benchmark"; a regra (hoje ou futuro, anterior à data alvo, opcional abaixo de 12) não
   muda (`LLD §8.17 — Ciclo de benchmark antes do Plano`).
4. Os demais textos de tela (rótulos, explicação do campo, botão, aviso de coach indisponível,
   banners de espera/falha/retry, diálogo de regeneração, cartão de **Calibração do plano**) são
   literais do frontend existentes.

Origem: PRD §5 critérios 3, 5–7, 10, 14–16 e §5 Textos de referência; `LLD §9 — Goals`;
`LLD §8.15 — Sessão de benchmark`; `LLD §8.17 — Ciclo de benchmark antes do Plano`;
`LLD §2 — Convenções transversais`.

### 2.3 Criação, edição e regeneração da Meta explicam o teste de 3 km

1. O formulário de `/goal` troca o campo para **"Dia do teste de 3 km"**, mantendo o asterisco de
   obrigatório a partir de 12 anos e opcional abaixo de 12. A explicação do campo é a redação de
   referência do PRD §5 ("Explicação do campo do dia"), que diz que o teste é uma corrida com
   aquecimento, 3 km fortes e desaquecimento, que o tempo nos 3 km define os paces do **Plano** e
   que o **Plano** só é gerado depois de concluir e enviar essa corrida.
2. Abaixo de 12 anos o campo continua visível e opcional, sem validação local, e a ajuda e o resumo
   usam a exceção de idade com "teste de 3 km": antes de salvar, "Como sua idade não permite o
   teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade."; na **Meta**
   salva, a mesma mensagem no passado ("seu Plano foi gerado...").
3. O botão principal de criação passa a ser **"Salvar Meta"**; a edição continua com o texto
   coerente de salvar alterações ("Salvar Alterações"). O resumo do formulário troca "Sessão de
   benchmark" por "Teste de 3 km" e ajusta a frase de ordem para "O teste de 3 km será criado antes
   do Plano".
4. A validação do dia continua exatamente a de `LLD §8.17`: ausência, formato inválido, data passada
   ou igual/posterior à data alvo devolve erro em pt-BR e nada é salvo/criado. Os textos do erro
   passam a citar o teste de 3 km, tanto no frontend quanto na mensagem do servidor.
5. O diálogo "Regerar plano" em `/training-plan` usa a mesma linguagem: descrição do novo ciclo
   aguardando o teste de 3 km, label "Dia do teste de 3 km", mesma explicação e mesma exceção de
   idade do formulário de `/goal`; a validação e o envio de `benchmarkDate` não mudam.

Origem: PRD §3 fluxos 1, 3, 7 e §5 critérios 1–4, 10, 11 e 17; `LLD §8.17 — Ciclo de benchmark
antes do Plano`; `LLD §17.6 — Páginas e dados`.

### 2.4 A Avaliação do coach continua igual e só explica melhor a indisponibilidade

1. As verificações determinísticas, a ordem das escolhas ("usar o valor conservador" ou "manter meu
   valor"), a prévia sem persistência e o fallback sem bloquear continuam como em `LLD §9 — Goals`
   e `LLD §7`/`§12`; a **F04** continua dona do failover e do estado de indisponibilidade.
2. Quando o coach está indisponível, a tela mostra o resumo de fallback do PRD §5 ("Fallback do
   coach") e o aviso "O coach está indisponível agora. As verificações de segurança foram aplicadas
   e você pode salvar normalmente. O Plano só será gerado depois do teste de 3 km." Nenhum dos dois
   promete gerar o **Plano** com base conservadora naquele momento.
3. Abaixo de 12 anos, o resumo de fallback e o aviso não prometem o teste de 3 km: informam que as
   verificações de segurança foram aplicadas, que a **Meta** pode ser salva normalmente e que,
   como a idade não permite o teste, o **Plano** conservador será gerado direto.
4. O botão "Tentar novamente" e a possibilidade de salvar a **Meta** enquanto o coach está
   indisponível permanecem, sem chamada nova de IA além do fluxo existente.

Origem: PRD §3 fluxo 2 e §5 critérios 5–7, 10, 20; `LLD §9 — Goals`; `LLD §12 — AI service`;
`ADR-0002`; `LLD §17.6 — Páginas e dados`.

### 2.5 A espera, a falha e o retry do teste e do Plano ficam em linguagem direta

1. Na página `/training-plan`:
   - o estado `pending_benchmark` mostra o título "Plano aguardando o teste de 3 km" e a mensagem
     de referência "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa
     corrida.";
   - a falha ao gerar o teste (`benchmark_failed`) mostra título e mensagem de referência "Falha ao
     gerar o teste" ("Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente
     novamente."), com "Tentar novamente" chamando `retryGoal`;
   - a falha ao gerar o **Plano** (`plan_failed`) mantém o texto de referência "Não consegui gerar
     seu Plano agora. Sua Meta e seu teste estão salvos; tente novamente.", com "Tentar novamente";
   - o texto de fallback do cliente quando o retry falha usa a mesma linguagem de teste de 3 km.
2. A sessão pendente continua sendo o treino pendente da semana, com a composição e a orientação por
   esforço já definidas em `LLD §8.15` (6,5 km ou 4,5 km para 12–13 anos, sem pace prescrito e sem
   bpm). O rótulo exibido para o tipo `benchmark` em `training-display.ts` passa a ser **"Teste de
   3 km"**, propagando para Plano, Dashboard, Balanço e qualquer outra tela que reutilize
   `typeLabels`.
3. O texto de lista vazia de candidatos da sessão pendente deixa de citar "Sessão de benchmark" e
   passa a dizer que não há corrida feita depois do teste de 3 km para vincular. O pareamento e a
   regra de elegibilidade não mudam (`LLD §8.9 — Pareamento de atividades`).
4. A exibição da **Meta** salva troca "Sessão de benchmark" por "Teste de 3 km" na data, no aviso de
   espera e no aviso de repetição; os códigos de estado, a remarcação da sessão pendente e o
   histórico `superseded` continuam como em `LLD §8.17`.

Origem: PRD §3 fluxos 3–7 e §5 critérios 8, 11, 12, 15–17; `LLD §8.9 — Pareamento de atividades`;
`LLD §8.15 — Sessão de benchmark`; `LLD §8.17 — Ciclo de benchmark antes do Plano`;
`LLD §17.5 — Design system`; `LLD §17.6 — Páginas e dados`.

### 2.6 O resultado do teste e a orientação de repetição usam a mesma linguagem

1. Na **Meta** salva, o tempo do teste aparece sob o rótulo "Teste de 3 km", com "verificado em
   <data>" quando `threeKmVerifiedAt` existe ou "declarado" no legado; a **Avaliação do coach** usa
   "Teste de 3 km verificado" e "Teste de 3 km declarado" no lugar dos rótulos de benchmark, e a
   origem `benchmark` dos Melhores tempos recentes aparece como "Teste de 3 km verificado".
2. Quando o vínculo não tem trecho de 3 km identificável, a orientação exibida na sessão e na
   **Meta** é a de referência do PRD §5: "Não encontrei o trecho de 3 km na sua corrida. Registre a
   volta de 3 km e repita o teste de 3 km para eu gerar seu Plano." O backend grava essa redação em
   `BENCHMARK_RETRY_NOTE` e o frontend usa a mesma redação no aviso de `benchmarkRetryAt`.
3. Com trecho identificável, o tempo verificado continua sendo gravado em `goals.threeKmTime` e
   `goals.threeKmVerifiedAt`, o **Plano** completo é gerado automaticamente e a **Meta** exibe o
   tempo verificado; nenhum toast, modal, componente ou passo novo é criado.
4. O cartão de **Calibração do plano** mantém a regra da `F08`: no plano novo (`benchmarkCompleted`
   verdadeiro) o texto continua falando apenas nas duas sessões do plano; no legado, os textos
   fixos passam a citar "teste de 3 km" no lugar de "Sessão de benchmark". A regra de evidência,
   estados e decisão não mudam (`LLD §8.16 — Calibração do plano`).

Origem: PRD §3 fluxos 5–6 e §5 critérios 11, 13, 14 e 18; `LLD §8.15 — Sessão de benchmark`;
`LLD §8.16 — Calibração do plano`; `LLD §9 — Goals`; `LLD §17.6 — Páginas e dados`.

### 2.7 Sem estrutura nova

Não entra rota, DTO, entidade, coluna, índice, migração, evento, WebSocket, SSE, Server Action,
tarefa de IA, página, item de sidebar ou componente visual novo. Os textos alterados ficam nos
arquivos e constantes existentes; o design system e os tokens permanecem os de
`docs/design-system.md`.

Origem: PRD §6 — Fora de escopo; `LLD §19 — Receitas de extensão` (nenhuma acionada);
`HLD §8 — Superfície da API`.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/goals/goal-assessment.ts` | existe | `GOAL_ASSESSMENT_FALLBACK_SUMMARY` com a redação de referência e variante abaixo de 12 anos sem prometer o teste | `§9`, `§17.6` |
| `src/goals/goals.service.ts` | existe | `assess` escolhe o resumo de fallback por idade do atleta (sem mudar verificações, escolhas ou persistência) | `§9` |
| `src/utils/benchmark-date.ts` | existe | Mensagem de `INVALID_BENCHMARK_DATE` em linguagem de teste de 3 km; regra de data inalterada | `§8.17` |
| `src/training-plans/recent-evidence.ts` | existe | `BENCHMARK_RETRY_NOTE` com a redação de referência do PRD §5 | `§8.15` |
| `src/training-plans/activity-matcher.service.ts` | existe | Sem regra nova; continua gravando a constante no vínculo sem trecho e removendo-a no sucesso | `§8.9`, `§8.15` |
| `src/goals/goal-assessment.spec.ts` | existe | Cobertura dos textos de fallback por idade | `§18.2`, `§18.3` |
| `src/goals/goals.service.spec.ts` | existe | Cobertura do resumo de indisponibilidade por idade e da mensagem de `INVALID_BENCHMARK_DATE` | `§18.2`, `§18.3` |
| `src/training-plans/recent-evidence.spec.ts` (e spec de pareamento que afirma a nota) | existem | Cobertura do texto de `BENCHMARK_RETRY_NOTE` e da gravação/remoção da nota | `§18.2`, `§18.3` |

Nenhum módulo, controller, DTO, entidade, coluna ou chave Redis muda.

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/app/(authenticated)/goal/page.tsx` | existe | Label e explicação do dia do teste; resumo e exceção de idade; botão "Salvar Meta"; rótulos de evidência ("Teste de 3 km verificado/declarado"); aviso de indisponibilidade com variante abaixo de 12; exibição da **Meta** salva ("Teste de 3 km", espera e repetição) | `§17.6` |
| `src/lib/format.ts` | existe | Mensagens de `validateBenchmarkDateInput` com "teste de 3 km", reutilizadas por `/goal` e `/training-plan` | `§17.6` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Aviso de espera, banners de erro/retry do teste e do **Plano**, diálogo de regeneração, texto de candidatos vazio e fallback do retry com a linguagem de teste de 3 km | `§17.6` |
| `src/lib/training-display.ts` | existe | `typeLabels.benchmark` passa a ser "Teste de 3 km" | `§17.5` |
| `src/components/ui/calibration-card.tsx` | existe | Textos legados de evidência insuficiente citam "teste de 3 km"; texto do plano novo permanece | `§17.5`, `§17.6` |
| `src/lib/api/goals.ts` | existe | Texto do modo mock alinhado a "confirme para salvar sua Meta" (não exibido no fluxo real) | `§17.3` |
| `src/app/(authenticated)/dashboard/page.tsx`, `src/components/ui/weekly-review-card.tsx` e demais consumidores de `typeLabels` | existem | Sem edição própria: herdam "Teste de 3 km" pelo `training-display.ts` | `§17.5`, `§17.6` |

Nenhuma página, componente, item de sidebar, hook ou módulo de API novo.

---

## 4. Dados

Não há delta de schema, entidade, coluna, índice ou migração em relação a
`LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`; `LLD §19.2 — Nova
entidade` não é acionada.

- `training_sessions.notes` continua sendo o único campo persistido afetado: novos vínculos sem
  trecho de 3 km gravam a nova redação de `BENCHMARK_RETRY_NOTE`; notas antigas já persistidas com
  o texto anterior não são migradas (a remoção acontece no próximo sucesso da extração e a próxima
  falha regrava a nota nova).
- `POST /goals/assessment` continua sem persistência; o resumo de fallback com nova redação é
  apenas resposta.
- Nenhum backfill, script ou migration versionada é criado; a lacuna de ausência de migrations do
  `LLD §20 — Lacunas e cuidados conhecidos` continua como está.

---

## 5. Interfaces

Todas as rotas permanecem autenticadas, resolvidas por `AuthSessionService.resolveUserId(req)` e
escopadas por usuário (`LLD §19.1 — Novo endpoint autenticado`), com o mesmo contrato de corpo e
resposta. `HLD §8 — Superfície da API` não muda.

| Rota existente | Delta desta funcionalidade | LLD de origem |
|---|---|---|
| `POST /goals/assessment` | `summary` passa a usar a redação de teste de 3 km; em `coachAvailable = false`, muda o texto do fallback (variante abaixo de 12 anos sem prometer o teste); forma, evidências e inconsistências não mudam | `§9 — Goals`, `§17.3` |
| `POST /goals`, `PUT /goals/:id`, `POST /training-plans/regenerate` | Só se altera a mensagem pt-BR de `400 INVALID_BENCHMARK_DATE`; códigos, validação e efeitos permanecem | `§8.17`, `§9`, `§19.1` |
| `GET /training-plans`, `GET /training-plans/current`, `GET /training-plans/by-week`, `PUT /training-plans/:planId/sessions/:sessionId/activity` | Podem devolver a sessão com `notes` contendo a nova redação de `BENCHMARK_RETRY_NOTE` (ou sem ela após sucesso); nenhum campo muda | `§8.1`, `§8.9`, `§8.15` |

Não há evento WebSocket, SSE, Server Action, webhook ou integração nova. O client HTTP
(`src/lib/api/client.ts`) e a conversão `snake_case` → `camelCase` não mudam; os erros de regra
continuam chegando com `code` e `message` em pt-BR.

---

## 6. Estados e regras

Nenhuma transição de estado ou máquina de estados muda: o ciclo da **Meta** e do **Plano** em
`LLD §8.17 — Ciclo de benchmark antes do Plano`, o pareamento em `LLD §8.9 — Pareamento de
atividades`, a extração em `LLD §8.15 — Sessão de benchmark` e a **Calibração do plano** em
`LLD §8.16 — Calibração do plano` continuam idênticos. Por isso não há diagrama de estados nesta
spec.

Regras que a funcionalidade apenas explica, sem alterar:

- **Ordem do teste e do Plano:** o **Plano** completo só é gerado depois de a **Atividade** da
  **Sessão de benchmark** ter trecho de 3 km identificável (`LLD §8.15`, `§8.17`); a interface não
  pode prometer o contrário.
- **Idade:** abaixo de 12 anos o dia é opcional, o teste não é criado e o **Plano** conservador é
  gerado direto; entre 12 e 13 anos o dia é obrigatório e a sessão pendente usa 4,5 km
  (`LLD §8.15`, `§8.17`, `§13.2`).
- **Falha e retry:** falha do teste deixa `benchmark_failed` e falha do **Plano** deixa
  `plan_failed`; o teste/pareamento e a **Meta** não se perdem e o mesmo `POST /goals/:id/retry`
  refaz o ciclo (`LLD §9 — Goals`, `§8.17`).
- **Calibração:** plano novo continua exigindo duas sessões não-descanso concluídas na semana 1;
  plano legado mantém a regra da F07 (`LLD §8.16`).
- **Vínculo sem trecho:** mantém o pareamento e o **Benchmark de 3 km** anterior, não gera
  **Plano** e orienta repetir; uma nova **Atividade** corrigida pode ser vinculada à mesma sessão
  sem nova **Meta** (`LLD §8.15`, `§8.17`).

Invariantes do `HLD §9 — Invariantes arquiteturais` tocadas pela funcionalidade:

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Nenhum texto, resultado ou aviso muda o filtro por `userId`; as telas continuam exibindo só os dados do próprio atleta |
| 2 — Sessão | Nenhuma rota nova; toda rota alterada em texto continua usando `AuthSessionService.resolveUserId(req)` |
| 7 — IA não aplica mudanças | A alteração é só de texto; a **Avaliação do coach** continua sem persistir e sem gerar **Plano**, e o coach não passa a aplicar nada |
| 8 — Segurança por idade | Os textos abaixo de 12 anos seguem a exceção existente e a validação/idade continuam no servidor |
| 9 — Contrato de API | Campos, rotas e códigos permanecem em `snake_case`; a conversão para `camelCase` não muda |

As invariantes 3 (dia único), 4 (descanso), 5 (próximo treino), 6 (semana atual) e 10 (IDs) não são
alteradas; nenhum comportamento dessas áreas é tocado.

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios e os arquivos `tasks/<NN>-<titulo>/task.md` são da skill
`to-tasks`; esta seção registra a decomposição criada.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`goal-and-assessment-clarity`](./tasks/01-goal-and-assessment-clarity/task.md) | Fatia ponta a ponta de `/goal`: campo "Dia do teste de 3 km" com explicação e exceção de idade, botão "Salvar Meta", resumo, evidências em linguagem de teste de 3 km, aviso/fallback do coach com variante abaixo de 12 anos, mensagens de validação do dia no frontend e backend, exibição da **Meta** salva ("Teste de 3 km", espera e repetição) e `GOAL_ASSESSMENT_FALLBACK_SUMMARY`/`INVALID_BENCHMARK_DATE` no backend; specs de `goal-assessment` e `goals.service` atualizados | — |
| `02` | [`plan-waiting-and-result-clarity`](./tasks/02-plan-waiting-and-result-clarity/task.md) | Fatia ponta a ponta de `/training-plan` e dos textos compartilhados: aviso de espera, banners de erro/retry do teste e do **Plano**, diálogo de regeneração, candidatos vazios, rótulo "Teste de 3 km" em `training-display.ts`, cartão de **Calibração do plano** legado e `BENCHMARK_RETRY_NOTE`/nota da sessão no backend; specs de `recent-evidence` e pareamento atualizados | `01` |

**Ondas.** 1: `01`. 2: `02`.

**Decisões compartilhadas.** O termo exibido "teste de 3 km" e as mensagens de validação do dia em
`lib/format.ts` nascem em `01` e são consumidos por `02` no diálogo de regeneração; por isso `02`
bloqueia em `01`. Os demais textos são literais de telas distintas e não criam decisão
compartilhada.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmados com o usuário: sem ponto de teste novo. Backend com os specs existentes que já cobrem
os helpers/serviços alterados; frontend sem runner, com `npx tsc --noEmit` e roteiro manual
(`LLD §18 — Verificação, scripts e testes` e `.opencode/rules/tests.md`).

| Ponto | Spec | Prova |
|---|---|---|
| `goal-assessment` (helper puro) | `veltra-backend/src/goals/goal-assessment.spec.ts` (existe) | `GOAL_ASSESSMENT_FALLBACK_SUMMARY` e variante abaixo de 12 anos usam a linguagem do PRD, sem prometer teste para menor; verificações e escolhas existentes continuam |
| `GoalsService` | `veltra-backend/src/goals/goals.service.spec.ts` (existe) | `assess` devolve fallback da idade certa e a mensagem de `INVALID_BENCHMARK_DATE` cita teste de 3 km sem alterar a regra de data |
| `recent-evidence` (helper puro) e pareamento | `veltra-backend/src/training-plans/recent-evidence.spec.ts` e `activity-matcher.service.spec.ts` (existem) | `BENCHMARK_RETRY_NOTE` usa a redação do PRD; vínculo sem trecho grava a nota nova, sucesso remove a nota e não gera/gera o Plano como antes |
| Frontend | `npx tsc --noEmit` + roteiro manual desta spec | Todas as telas e estados cobertos em pt-BR; nenhum texto antigo exibido ao atleta |

### 8.2 Cenários de unidade obrigatórios

- `goal-assessment.spec.ts`: fallback padrão usa a redação de referência ("teste de 3 km será
  criado e o Plano será gerado depois que você concluir e enviar essa corrida"); variante abaixo de
  12 anos não menciona criação do teste nem promessa de **Plano** depois do teste; `coachAvailable =
  false` continua sem bloquear e as verificações/escolhas continuam iguais.
- `goals.service.spec.ts`: `assess` de atleta abaixo de 12 anos devolve a variante de fallback sem
  teste, e de 12 anos ou mais a padrão; erro de `benchmarkDate` ausente/inválido/passado/igual ou
  posterior à data alvo mantém `400 INVALID_BENCHMARK_DATE` e mensagem em pt-BR com "teste de 3
  km", sem gravar.
- `recent-evidence.spec.ts`: `BENCHMARK_RETRY_NOTE` tem a redação de referência do PRD §5 ("Não
  encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km
  para eu gerar seu Plano.").
- `activity-matcher.service.spec.ts`: vínculo sem trecho grava exatamente a nota nova e mantém o
  pareamento/`benchmarkRetryAt`; nova **Atividade** corrigida com trecho grava o **Benchmark
  verificado**, remove a nota e dispara a geração do **Plano** como antes.
- Nenhum teste novo de lógica de idade, data, pareamento ou geração é criado; os casos existentes
  provam que a regra não mudou.

### 8.3 Roteiro manual

1. Abrir `/goal` para criar **Meta** de atleta com 12 anos ou mais: ver "Dia do teste de 3 km" com
   asterisco e a explicação de aquecimento, 3 km fortes, tempo define os paces e **Plano** gerado
   depois de concluir e enviar a corrida; tentar avaliar/salvar sem dia ou com data passada/igual à
   data alvo mostra o erro em pt-BR citando teste de 3 km e não cria nada; o botão de criação diz
   "Salvar Meta".
2. Ainda em `/goal`, com o coach disponível: a **Avaliação do coach** mantém evidências e escolhas
   "usar o valor conservador"/"manter meu valor", com "Teste de 3 km verificado/declarado" no lugar
   do termo antigo. Com o coach indisponível (simulação/ambiente sem IA): aparece o resumo de
   fallback e o aviso de que as verificações foram aplicadas, que pode salvar normalmente e que o
   **Plano** só será gerado depois do teste de 3 km, sem prometer **Plano** conservador agora; o
   botão "Tentar novamente" continua e salvar não planeja gerar o **Plano**.
3. Abrir `/goal` com atleta abaixo de 12 anos: o campo do dia aparece sem asterisco e sem
   validação; a ajuda, o resumo e o aviso de coach indisponível dizem que a idade não permite o
   teste de 3 km e que o **Plano** conservador será gerado direto, sem prometer teste; ao salvar, a
   **Meta** aparece com a mensagem de exceção de idade e sem **Benchmark de 3 km** verificado.
4. Criar **Meta** de atleta com 12 anos ou mais: ao salvar, a pessoa é levada a `/training-plan`, vê
   "Plano aguardando o teste de 3 km" e "Seu Plano será gerado depois que você concluir o teste de
   3 km e enviar essa corrida."; a sessão pendente aparece no dia escolhido com o rótulo "Teste de
   3 km", a orientação por esforço em pt-BR e, entre 12 e 13 anos, 4,5 km com "Sem pace prescrito";
   o **Plano** anterior não aparece como vigente.
5. Abrir o Dashboard com a sessão pendente na semana atual: o "Próximo Treino" usa o rótulo "Teste
   de 3 km" pelo `training-display.ts`, sem texto antigo.
6. Editar a **Meta** em espera em `/goal` sem mudar o dia: mesma sessão, sem duplicar; mudar o dia
   para outro dia válido (inclusive após o dia anterior passar) remarca a mesma sessão. Voltar a
   `/goal` depois de salvar mostra "Teste de 3 km" na data e o aviso de espera novo.
7. Em `/training-plan`, abrir "Regerar plano": descrição, label, explicação e erro de validação
   usam "teste de 3 km" e a mesma regra de antes; abaixo de 12 anos o dia é opcional/ignorado e o
   diálogo fala do **Plano** conservador direto.
8. Simular `benchmark_failed` (serviço/mock): o banner mostra "Erro ao gerar seu teste de 3 km" e
   "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente." com "Tentar
   novamente" chamando o retry; simular `plan_failed`: o banner mantém "Não consegui gerar seu Plano
   agora. Sua Meta e seu teste estão salvos; tente novamente." com retry; em ambos os casos a
   **Meta** não se perde.
9. Parear na sessão pendente uma **Atividade** sem trecho identificável: o pareamento fica, o
   **Plano** não é gerado e aparece "Não encontrei o trecho de 3 km na sua corrida. Registre a volta
   de 3 km e repita o teste de 3 km para eu gerar seu Plano." tanto na sessão quanto em `/goal`; a
   lista de candidatos vazia não cita "Sessão de benchmark". Parear depois uma **Atividade**
   corrigida na mesma sessão grava o tempo verificado, gera o **Plano** automaticamente e `/goal`
   mostra "Teste de 3 km" com "verificado em <data>".
10. Abrir a **Calibração do plano** de um plano legado sem evidência: o cartão mostra "Falta
    concluir o teste de 3 km..." e "Teste de 3 km não concluído." no lugar do termo antigo; abrir a
    de um plano novo: continua pedindo apenas as duas sessões do plano.
11. Com duas contas, confirmar que nenhuma **Meta**, teste, **Atividade** ou **Plano** de outra
    pessoa aparece ou foi alterado; abrir plano antigo já salvo: nenhuma regra ou dado muda.
12. Verificação automática: `npx tsc --noEmit` no `veltra-frontend`; `npx jest <specs tocados>`,
    `npx eslint <arquivos alterados>` e `npm run build` no `veltra-backend`.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
|---|---|
| 1–4 | Roteiros 1, 4, 7 e testes de `goals.service`/`goal-assessment` (validação) |
| 5–7 | Testes de `goal-assessment`/`goals.service` e roteiro 2 |
| 8, 9 | Roteiros 4, 6, 11; comportamento existente de `TrainingPlansService` preservado |
| 10 | Teste de fallback abaixo de 12 e roteiros 3, 7 |
| 11 | Roteiros 1–10 e inspeção dos textos em `training-display`, `/goal`, `/training-plan` e cartão de calibração |
| 12 | Roteiro 4 e teste de pareamento existente |
| 13–14 | Testes de `recent-evidence`/`activity-matcher` e roteiro 9 |
| 15–16 | Roteiros 4 e 8 |
| 17 | Roteiros 6 e 7 |
| 18 | Roteiro 10 e testes existentes de `plan-calibration`/`TrainingPlansService` |
| 19 | Spec §6 e roteiro 11; nenhuma regra de `LLD §8.15–§8.17` alterada |
| 20 | Spec §2.4 e §2.7; nenhuma mudança em failover, chat ou notificações |
| 21 | Roteiro 11 e ausência de alteração em filtros por usuário |
| 22 | Roteiros 1–10 e `npx tsc --noEmit` |

---

## 9. Riscos e questões em aberto

### Riscos

- **Notas antigas persistidas:** sessões que já receberam a nota de repetição antiga continuam com
  ela até um novo vínculo (sucesso remove a nota; nova falha regrava a nova redação). Não há
  migration nem backfill; o roteiro manual valida o fluxo novo, não notas históricas.
- **Rótulo compartilhado:** mudar `typeLabels.benchmark` em `training-display.ts` altera também
  planos legados com Sessão de benchmark na semana 1. Isso é desejado (texto exibido ao atleta),
  mas deve ser conferido em Plano, Dashboard, Balanço e cartões que usam o rótulo.
- **Fallback por idade:** a variante abaixo de 12 anos depende de a idade do atleta estar
  resolvível no `GoalsService.assess`. Se o perfil não tiver `birthDate`, a regra existente de
  idade não se aplica (nenhum limite de idade é aplicado) e deve cair no texto padrão; o teste de
  `goals.service` cobre os dois caminhos.
- **Texto de erro do servidor versus local:** `/goal` e `/training-plan` validam o dia localmente
  e o servidor valida de novo. As duas mensagens precisam usar "teste de 3 km" para não divergirem
  quando a API recusar.

### Questões em aberto

- [ ] Nenhuma decisão de implementação em aberto: escopo dos textos no backend e frontend,
  variante do fallback abaixo de 12 anos, alcance da troca em toda a interface do atleta e pontos de
  teste foram confirmados com o usuário. As metas numéricas do `docs/product-brief.md` continuam em
  aberto lá e não travam esta funcionalidade.

### Lacunas do `LLD §20` tocadas

- **Sem migrations versionadas** — convive: não há mudança de schema; notas antigas não são
  migradas.
- **Testes e lint** — convive: CI e comandos atuais; specs existentes atualizados, sem runner novo
  no frontend.
- **Fuso do atleta** — convive: validação do dia e exibição de datas continuam no fuso local do
  servidor/frontend como antes; nenhuma regra de data muda.
- **Benchmark e extração** — convive: a dependência de voltas ou atividade inteira ~3 km e a
  orientação de repetir continuam; só o texto muda.
