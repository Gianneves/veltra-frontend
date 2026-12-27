# Spec — AI provider resilience

> **Status:** pronto
> **Funcionalidade:** `F04`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0003](../../adr/0003-ai-provider-behind-a-port.md)
>
> **Atualização posterior (ADR-0006):** a cadeia de fornecedores vigente é **OpenCode Go → DeepSeek
> → OpenAI**; o OpenCode Go também gera embeddings (`text-embedding-3-small` por padrão), com
> fallback do OpenAI pelo mesmo modelo. Onde este documento descrever OpenAI como principal ou
> embeddings só no OpenAI, prevalecem o [HLD](../../hld.md) §6.7, o [LLD](../../lld.md) §12 e a
> [ADR-0006](../../adr/0006-provider-chain-and-embeddings.md).

---

## 1. Objetivo técnico

Colocar todo o texto gerado por IA atrás de uma **porta única**, com o OpenAI como fornecedor
principal e o DeepSeek como alternativo, acionado automaticamente quando o principal está
indisponível ou sem saldo e abandonado automaticamente quando ele volta. Os prompts, o roteamento
de tier, o parsing e a validação de proposta continuam onde estão; o que muda é o transporte da
chamada, que passa a poder cair no alternativo sem que insight, análise do plano, chat ou
pareamento saibam disso.

O contrato de API e as telas não mudam: o atleta recebe o mesmo conteúdo no mesmo lugar, com no
máximo um aviso no chat por episódio de falha. O que o atleta percebe está no [PRD](./prd.md) §3 e
§5; este documento diz como construir.

---

## 2. Decisões de implementação

### 2.1 Uma porta de chamada; prompts e parsing ficam fora dos adaptadores

A IA passa a ser chamada por um contrato único — mensagens, tarefa, temperatura, teto de tokens,
timeout e, quando houver, streaming com callback por token. Desse contrato existem dois
adaptadores: `OpenAiProvider` (o comportamento atual, com o roteamento cheap/premium do
`AiModelRouter`) e `DeepSeekProvider` (um único modelo, sem tier).

`AiService` continua dono dos prompts, das tarefas (`AiTask`), dos sinais de roteamento
(`RoutingSignals`), do parsing (`splitCoachReply`, `parseActivityInsight`, `parsePlanReview`,
`parseActivityMatch`), do escalonamento cheap → premium e do log de uso. Nenhum service de domínio
importa SDK de fornecedor: eles já falam com `AiService`, e a porta fica abaixo dele. O adaptador
não conhece domínio, prompt nem formato de saída; só entrega texto.

Origem: [ADR-0003](../../adr/0003-ai-provider-behind-a-port.md); `LLD §12 — AI service`;
`LLD §19.4 — Nova regra de IA` (o caminho de regra de IA continua o mesmo).

### 2.2 O alternativo é o DeepSeek, com o mesmo contrato de saída

O alternativo é o DeepSeek, que já aparece no `LLD §3.3 — Variáveis de ambiente do backend`
(`DEEPSEEK_API_KEY`, ainda sem uso no código). A chamada usa a API compatível com OpenAI em
`https://api.deepseek.com`, com um único modelo configurável por `DEEPSEEK_MODEL` (padrão
`deepseek-chat`), a mesma temperatura, o mesmo teto de tokens e o mesmo timeout da tarefa. O
adaptador desliga o metadado de uso no streaming (`streamUsage: false`), porque provedores
compatíveis de terceiros podem não aceitar `stream_options`
([documentação do DeepSeek](https://api-docs.deepseek.com/api/create-chat-completion/),
[documentação do LangChain](https://docs.langchain.com/oss/javascript/integrations/chat/openai)).

Embeddings ficam **só no OpenAI**: o DeepSeek não oferece esse endpoint e vetores de fornecedores
diferentes não são comparáveis. Com o principal fora, o embedding da corrida não é gerado e o
fluxo segue, como já acontece hoje em qualquer falha de embedding
(`LLD §6.3 — Embedding e insight`, `LLD §20 — Lacunas e cuidados conhecidos`). A busca semântica
continua fora de escopo.

Origem: `LLD §3.3`; [ADR-0003](../../adr/0003-ai-provider-behind-a-port.md); PRD §6 e §8.

### 2.3 Escopo: todo texto de IA, inclusive o pareamento

Passam pela porta os quatro caminhos de texto: insight de corrida, análise/foco/dicas do plano,
resposta do chat e desempate de pareamento (`generateInsight` genérico incluído, ainda que sem
chamador de produto). O pareamento não aparece ao atleta, mas é o mesmo tipo de chamada; deixá-lo
fora exigiria um segundo caminho e faria o vínculo automático parar durante a falha. Embeddings
ficam de fora, como em 2.2.

Isso fecha a questão do PRD §8 sobre quais fluxos entram na alternativa.

Origem: `LLD §12 — AI service`, `LLD §12.2 — Onde o custo é consumido`, `LLD §8.9 — Pareamento de
atividades`; PRD §8.

### 2.4 Critério de troca e de volta

A chamada começa pelo principal. A troca acontece **na chamada**, quando o principal falha por:

- erro de transporte ou rede (`ECONNREFUSED`, `ENOTFOUND`, `ETIMEDOUT`, conexão encerrada);
- timeout da tarefa (`LLD §12` — 45 s plano, 30 s insight, 60 s chat, 20 s pareamento);
- HTTP `401`, `402`, `403`, `429` ou `5xx`;
- resposta vazia quando a tarefa não é streaming.

Falha de **parsing** não troca de fornecedor: ela continua o caminho atual de escalonamento cheap →
premium no principal (`LLD §12.1 — Roteamento de modelos`) e, se o premium também não passar, a
tarefa falha como hoje. Trocar por parsing misturaria qualidade de modelo com disponibilidade e
gastaria duas chamadas por erro de formato.

No streaming, a troca só acontece **antes do primeiro token**, a mesma regra do fallback premium
atual: depois que o atleta viu texto, a resposta parcial é mantida e o fluxo termina como hoje.

Depois de uma falha, o principal fica marcado como indisponível por `AI_FAILOVER_COOLDOWN_SECONDS`
(padrão `60`) no Redis. Dentro do prazo, as chamadas vão direto ao alternativo. Vencido o prazo, a
próxima chamada tenta o principal de novo (sonda); se ele responder, o marcador é limpo e o
atendimento volta sozinho. Se o alternativo também falhar, a chamada devolve a falha que o fluxo já
trata (insight `failed`, erro em pt-BR no chat, anotação ausente no plano) e o marcador do principal
é limpo para a chamada seguinte tentar o principal primeiro.

O marcador guarda o instante de expiração no valor (além do TTL do Redis), para que o cooldown seja
determinístico e testável. Se o Redis estiver indisponível, a leitura/escrita do marcador é ignorada
e a chamada tenta o principal a cada vez: indisponibilidade de cache não pode derrubar a IA.

Origem: `LLD §12 — AI service`, `LLD §12.1 — Roteamento de modelos`; `HLD §10 — Requisitos não
funcionais` (desempenho e confiabilidade); [ADR-0003](../../adr/0003-ai-provider-behind-a-port.md).

### 2.5 Paridade com o principal é estrutural, não uma segunda implementação

O alternativo recebe o mesmo prompt de sistema, o mesmo contexto, a mesma temperatura, o mesmo teto
de tokens e o mesmo timeout; o texto volta para o mesmo parser e, no chat, para a mesma validação
de proposta no servidor (`LLD §11.7 — Validação`). Proposta vinda do alternativo passa pelos mesmos
códigos de rejeição e continua exigindo o clique do atleta: IA não aplica mudança
(`HLD §9 — Invariantes arquiteturais`, item 7; `ADR-0002`).

Com isso a paridade mínima do PRD §8 fica garantida para formato e regra. Qualidade de texto é
melhor-esforço: não há meta numérica nem gate de qualidade entre fornecedores, e a diferença
aparece apenas no conteúdo, nunca em campo, tela ou fluxo.

### 2.6 Aviso único no chat, sem mudar contrato nem frontend

Quando a primeira resposta de chat de um episódio de falha vem do alternativo, o servidor
acrescenta ao texto da mensagem, e grava junto com ela:

> _Tive uma instabilidade no coach agora. As respostas podem variar um pouco até o serviço voltar
> ao normal; seu plano e suas corridas não mudam._

O aviso aparece **uma vez por atleta por episódio**: a marca fica em
`ai:provider:notice:<userId>` e guarda o identificador do episódio (o instante de expiração do
marcador de indisponibilidade). Ela é apagada quando o principal volta a atender uma resposta do
chat; e, mesmo sem essa resposta, um novo episódio gera um identificador novo, então a marca
anterior não abafa o aviso. Não há campo novo no SSE, no `done` ou na resposta HTTP; o frontend
continua renderizando
`message.content` como hoje (`LLD §11.8 — Streaming`, `LLD §17.4 — Chat do coach`). Insight e
plano não recebem aviso — são conteúdo, não conversa, e o critério 8 do PRD exige que nada além
desse aviso mude.

Se os dois fornecedores falharem, o chat mantém a mensagem de erro em pt-BR e não marca o aviso.
Se o Redis falhar, o aviso é omitido em vez de arriscar repetição.

Origem: PRD §5 critérios 7 e 8, §6; `LLD §11.8 — Streaming`; `HLD §9 — Invariantes
arquiteturais`, item 9.

### 2.7 Backfill da anotação do plano na leitura

O insight já se completa sozinho: a página da corrida reenvia `POST /activities/:id/insight`
quando o insight não está `completed` (`LLD §6.1 — Endpoints`, `LLD §10 — Insights e aderência`), e
a chamada seguinte usa o fornecedor que estiver de pé.

No plano, a análise/foco/dicas só nascem na geração. Passa a haver backfill na leitura quando o
plano da **semana atual** não tem `focus` nem `coachNotes`: `GET /training-plans/current` e
`GET /training-plans` (avaliando só a semana atual dentro da lista) disparam, em background, uma
nova revisão daquela semana, sem alterar a resposta. Uma trava curta por plano no Redis
(`ai:plan-review:attempt:<planId>`, 60 s) evita repetir a chamada a cada leitura; passado o prazo,
a próxima leitura tenta de novo.

A revisão usa o mesmo prompt, parser e construtor puro de anotações da geração
(`LLD §8.2 — Geração do plano`, `plan-annotations.ts`). O contexto passa a ser montado por um
construtor compartilhado entre a geração e o backfill, para não haver duas cópias do prompt; no
backfill ele cobre só a semana atual e recalcula os paces para o horizonte que resta até a meta.
A anotação é conteúdo derivado e só toca `focus`, `coachNotes` e `notes`
(`ADR-0002`; `HLD §9`, item 7).

Origem: PRD §3 fluxo 7, §5 critério 10; `LLD §8.1 — Endpoints`, `LLD §8.2 — Geração do plano`.

### 2.8 Sem entidade, migration ou rota nova

Não há entidade nova (`LLD §19.2 — Nova entidade`), endpoint novo (`LLD §19.1 — Novo endpoint
autenticado`) nem campo novo de API. A funcionalidade é de transporte e de estado operacional: o
que nasce são adaptadores, um serviço de estado do fornecedor e chaves de Redis. `DEEPSEEK_API_KEY`
já existe no `.env.example`; entram `DEEPSEEK_MODEL` e `AI_FAILOVER_COOLDOWN_SECONDS`.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/ai/ai.service.ts` | existe | Mantém prompts, parsing, sinais, escalonamento e log; delega a chamada à porta; devolve o fornecedor que atendeu no chat | `§12`, `§12.1`, `§12.2` |
| `src/ai/ai-provider.ts` | a detalhar | Contrato da porta e do erro tipado de indisponibilidade | `§12`; ADR-0003 |
| `src/ai/openai-provider.ts` | a detalhar | Adaptador do principal sobre `AiModelRouter`/`ChatOpenAI`, tier cheap/premium e embeddings | `§12`, `§12.1` |
| `src/ai/deepseek-provider.ts` | a detalhar | Adaptador do alternativo: `baseURL`, modelo único, `streamUsage: false`, abort/timeout | `§12`; `§3.3` |
| `src/ai/ai-failover.service.ts` | a detalhar | Ordem, classificação de falha, cooldown, sonda e volta; metadado de quem atendeu | `§12`; `§16` |
| `src/ai/ai-provider-state.service.ts` | a detalhar | Chaves `ai:*` — indisponibilidade na tarefa `02`, aviso na `03`, trava do backfill na `04` — tolerantes a Redis fora | `§16` |
| `src/ai/ai.module.ts` | existe | Registra adaptadores e serviços; importa `RedisModule`; exporta `AiService` e o serviço de estado | `§12` |
| `src/ai/model-router.ts` | existe | Sem mudança de regra; passa a ser usado pelo adaptador OpenAI | `§12.1` |
| `src/coach/coach.service.ts` | existe | Acrescenta o aviso único ao texto e limpa a marca quando o principal atende | `§11.8`, `§17.4` |
| `src/training-plans/training-plans.service.ts` | existe | Geração da revisão deixa de exigir só `OPENAI_API_KEY` e passa a valer com qualquer fornecedor configurado (tarefa `02`); backfill da anotação na leitura do plano da semana atual, com trava (tarefa `04`) | `§8.1`, `§8.2` |
| `src/training-plans/plan-review-context.ts` | a detalhar | Construtor de contexto compartilhado entre geração e backfill | `§8.2` |
| `.env.example` | existe | `DEEPSEEK_MODEL`, `AI_FAILOVER_COOLDOWN_SECONDS` | `§3.3` |

### 3.2 `veltra-frontend`

Nenhum componente muda. O chat continua exibindo `message.content` (o aviso chega dentro do texto),
o insight continua reenviando a geração quando não está `completed` e a página do plano continua
lendo `focus`/`coachNotes`. A verificação é `npx tsc --noEmit`, sem alteração de arquivo.

---

## 4. Dados

Nenhuma tabela, coluna, índice ou migration nova. O delta é estado operacional em Redis, que o
`LLD §16 — Redis e processamento assíncrono` passa a registrar na implementação:

| Chave | Conteúdo | TTL | Origem |
|---|---|---|---|
| `ai:provider:primary:down` | instante de expiração da indisponibilidade do principal | `AI_FAILOVER_COOLDOWN_SECONDS` | 2.4 |
| `ai:provider:notice:<userId>` | marca de que o aviso do episódio já foi mostrado, com o identificador do episódio | 7 dias; apagada quando o principal atende | 2.6 |
| `ai:plan-review:attempt:<planId>` | trava de tentativa de backfill da anotação | 60 s | 2.7 |

As três chaves guardam estado derivado: perder o Redis no meio do caminho no máximo antecipa uma
nova sonda, repete um aviso já mostrado (se a marca gravada sumir) ou repete um backfill — nunca
altera dado do atleta.
Nenhuma coluna sensível é criada e nenhum conteúdo de IA é logado.

---

## 5. Interfaces

### 5.1 Rotas

Nenhuma rota nova; a tabela do `HLD §8 — Superfície da API` não muda. Só comportamento:

| Rota | Delta | Origem |
|---|---|---|
| `GET /activities/:id/insight`, `POST /activities/:id/insight` | Mesmo contrato; a geração pode ser atendida pelo alternativo | `§6.1`, `§10` |
| `GET /insights` | Mesmo contrato; só exibe insights `completed` | `§10` |
| `GET /training-plans/current` | Mesma resposta; pode disparar o backfill em background | `§8.1`, 2.7 |
| `GET /training-plans` | Mesma resposta; avalia o backfill só para a semana atual | `§8.1`, 2.7 |
| `POST /training-plans/regenerate` | Mesma resposta; a revisão pode vir do alternativo | `§8.2` |
| `POST /coach/chat`, `POST /coach/chat/stream`, `GET /coach/chat` | Mesmos campos; o texto pode conter o aviso único | `§11.2`, `§11.8` |
| Pareamento de atividade | Sem rota própria; o desempate por IA pode vir do alternativo | `§8.9` |

Sem evento de WebSocket e sem Server Action. Nenhum endpoint novo segue o
`LLD §19.1 — Novo endpoint autenticado` porque não há endpoint novo.

### 5.2 Configuração

| Variável | Uso | Padrão |
|---|---|---|
| `DEEPSEEK_API_KEY` | Chave do alternativo (já existe no `.env.example`) | — |
| `DEEPSEEK_MODEL` | Modelo do alternativo | `deepseek-chat` |
| `AI_FAILOVER_COOLDOWN_SECONDS` | Tempo em que o principal fica marcado indisponível | `60` |

O endereço-base do DeepSeek é constante do adaptador, não configuração de ambiente. Sem
`OPENAI_API_KEY` e com `DEEPSEEK_API_KEY`, o alternativo atende desde a primeira chamada; sem
nenhuma das duas, o comportamento é o de hoje (sem IA). Configuração lida por `ConfigService` ou
`process.env`, como o restante do módulo (`AI service` e `model-router` já leem `process.env`).

---

## 6. Estados e regras

### 6.1 Estado do fornecedor

```mermaid
stateDiagram-v2
  [*] --> Principal
  Principal --> Alternativo: indisponível — marcador gravado no Redis
  Alternativo --> Alternativo: chamadas dentro do cooldown
  Alternativo --> Principal: cooldown vencido e principal responde
  Alternativo --> Alternativo: cooldown vencido e principal falha — marcador renovado
```

"Principal" e "Alternativo" descrevem quem atende a próxima chamada. Falha dos dois é resultado da
chamada, não estado persistido: devolve o erro que o fluxo já trata e limpa o marcador do principal
para a próxima tentativa começar por ele.

### 6.2 Regras

- **Porta única.** Todo texto de IA passa por um adaptador; nenhum service de domínio importa SDK
  (`ADR-0003`).
- **Prompts e parsing não se duplicam.** O adaptador entrega texto; `AiService` mantém prompt,
  tarefa, tier, timeout, teto e parsing (`LLD §12`).
- **Troca só por indisponibilidade.** Transporte, timeout, `401/402/403/429/5xx` e resposta vazia;
  parsing não troca (`LLD §12.1`).
- **Streaming não troca depois do primeiro token** (`LLD §12.1`; 2.4).
- **Volta automática.** Cooldown vencido → sonda no principal; sucesso limpa o marcador (2.4).
- **Aviso único.** No máximo uma linha por atleta por episódio, dentro do texto do chat; insight e
  plano sem aviso (2.6; PRD §5.7–8).
- **Validação no servidor.** Proposta do alternativo passa pela mesma validação e só o atleta
  aplica (`LLD §11.7`; `HLD §9`, item 7; ADR-0002).
- **Escopo por usuário.** O aviso é por `userId`; nada de um atleta alcança outro
  (`HLD §9`, item 1).
- **Contrato.** Rotas, campos e formato iguais, `snake_case` na API e `camelCase` no client
  (`HLD §9`, item 9).
- **Conteúdo existente não é regerado.** A troca não refaz insight, conversa ou plano já gerados;
  só o que ficou sem gerar é gerado depois (PRD §6; ADR-0003).
- **Embedding é do principal.** Sem OpenAI, o embedding da corrida não é gerado e o fluxo segue
  (`LLD §6.3`; 2.2).

### 6.3 Invariantes do `HLD §9` tocadas

| Invariante | Como esta funcionalidade respeita |
|---|---|
| 1 — Escopo por usuário | Aviso e backfill são resolvidos por `userId`/plano do atleta; nenhum fluxo novo lê dado alheio |
| 7 — IA não aplica mudanças | Alternativo só devolve texto; proposta continua validada e aplicada pelo atleta |
| 9 — Contrato de API | Nenhuma rota, campo ou tela muda |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios e os arquivos `tasks/<NN>-<titulo>/task.md` são da skill
`to-tasks`; esta seção registra o resultado aprovado.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`ai-provider-port`](./tasks/01-ai-provider-port/task.md) | OpenAI atrás da porta: todo texto de IA passa por um adaptador, sem mudança de comportamento | — |
| `02` | [`deepseek-fallback`](./tasks/02-deepseek-fallback/task.md) | Alternativo DeepSeek, classificação de falha, cooldown, sonda e volta automática | `01` |
| `03` | [`single-provider-notice`](./tasks/03-single-provider-notice/task.md) | Aviso único no texto da primeira resposta de chat do episódio | `02` |
| `04` | [`plan-annotation-backfill`](./tasks/04-plan-annotation-backfill/task.md) | Plano da semana atual sem foco/notas recebe a revisão na leitura, com trava | `02` |

Decisões compartilhadas: o contrato da porta e o erro tipado nascem em `01`; a classificação de
falha, o metadado de quem atendeu e a convenção das chaves `ai:*` nascem em `02`. `03` e `04`
consomem essas decisões e podem rodar em paralelo depois de `02`.

---

## 8. Estratégia de teste

Pontos de teste são os specs que já existem; nenhum arquivo de spec novo. O teste de rede real
(OpenAI/DeepSeek) não entra na suíte: os adaptadores são substituídos por dublês no ponto da porta,
como o `LLD §18 — Verificação, scripts e testes` já faz com dependências externas.

| Ponto | Spec | Prova |
|---|---|---|
| `AiService` com adaptadores e estado falsos | `src/ai/ai.service.spec.ts` | principal saudável; troca; cooldown; sonda e volta; falha dupla; parsing não troca; streaming antes do 1º token |
| `CoachService.streamMessage` | `src/coach/coach.service.spec.ts` | aviso uma vez por episódio, gravado no texto; principal limpa a marca; sem aviso quando só há erro |
| `TrainingPlansService.findCurrent`/`findAll` | `src/training-plans/training-plans.service.spec.ts` | backfill só com foco e notas ausentes na semana atual; dispara uma vez; resposta inalterada |

Cenários de unidade:

- Com o principal saudável, a chamada não toca no alternativo e não grava marcador.
- `402`/`429`/`5xx`/timeout no principal → alternativo atende; a chamada seguinte, dentro do
  cooldown, vai direto ao alternativo.
- Vencido o cooldown, o principal é sondado; no sucesso, a marca é limpa e ele volta a atender.
- Principal e alternativo falham → a tarefa devolve o erro atual (insight `failed`, chat em pt-BR,
  anotação ausente) e a próxima chamada volta a tentar o principal.
- Texto do principal que não passa no parser continua escalando cheap → premium no principal, sem
  trocar de fornecedor.
- Streaming: falha antes do primeiro token troca; falha depois mantém o texto parcial e não troca.
- Primeira resposta de chat pelo alternativo recebe o aviso uma vez; a segunda não; uma resposta
  pelo principal apaga a marca e um novo episódio avisa de novo.
- Plano com `focus` e `coachNotes` não dispara backfill; plano sem os dois dispara em background,
  respeita a trava e devolve a mesma resposta; `findAll` avalia só a semana atual.

Integração e ponta a ponta: o CI continua como está — `npm ci`, lint incremental, build e Jest
unitário, sem suíte de integração e sem gate de cobertura (`LLD §18.4`). O que exige fornecedor real
vira roteiro manual:

1. Com `OPENAI_API_KEY` inválida (simulando queda ou saldo) e `DEEPSEEK_API_KEY` válida, abrir uma
   atividade e ver o insight gerado; o feed se mantém.
2. Enviar mensagem no chat e ver o streaming, a resposta e o aviso único; enviar outra mensagem e
   conferir que o aviso não se repete.
3. Regenerar o plano e conferir análise, foco e dicas das semanas; distância, dia, pace e tipo
   continuam os da geração.
4. Pedir uma mudança ao coach atendido pelo alternativo e conferir que a proposta só altera a sessão
   depois de aplicar.
5. Restaurar a chave do OpenAI e conferir que, após o cooldown, a chamada seguinte volta ao
   principal.
6. Com as duas chaves inválidas, conferir o erro em pt-BR no chat, o cartão de insight com "Tentar
   novamente" e o plano sem anotação.
7. Deixar um plano sem foco/notas (falha nas duas chaves), restaurar um fornecedor e abrir o plano:
   em até uma leitura após o cooldown, a revisão aparece.

Mapa dos critérios do PRD §5:

| Critério | Prova |
|---|---|
| 1 | `AiService` (insight pelo alternativo) + roteiro 1 |
| 2 | `AiService` (streaming) + roteiro 2 |
| 3 | `AiService` + validação existente em `CoachService` + roteiro 4 |
| 4 | `AiService` (plano) + roteiro 3 |
| 5 | Nenhuma regra de regeneração no código; roteiro 5 |
| 6 | Insight continua único por atividade (`LLD §4.1`, `LLD §10`); roteiro 1 |
| 7, 8 | `CoachService` (aviso) + roteiro 2; `tsc --noEmit` e nenhuma tela alterada |
| 9 | `AiService` (falha dupla) + roteiro 6 |
| 10 | Insight já reenvia na leitura; `TrainingPlansService` (backfill) + roteiro 7 |
| 11 | Nenhuma rota/filtro novo; escopo por usuário inalterado (`LLD §5`, `§6`, `§8`, `§10`, `§11`) |

---

## 9. Riscos e questões em aberto

### Riscos

- **Qualidade do alternativo.** Formato e regra são os mesmos, mas o texto pode ser pior e um JSON
  fora do formato vira `failed`/ausência de anotação. Mitigação: mesmo prompt e parser; logar
  tarefa, tier, fornecedor e falha de parsing. Não há gate de qualidade.
- **Latência da primeira falha.** A primeira chamada com o principal fora ainda paga o timeout
  antes de trocar. O cooldown evita pagar de novo nas seguintes; o valor é configurável.
- **Backfill com custo em leitura.** Cada plano da semana atual sem anotação pode gerar uma revisão
  por minuto enquanto o plano for aberto. A trava, o recorte da semana atual e a condição de foco e
  notas ausentes limitam o gasto; se o provedor nunca voltar, a leitura continua rápida porque a
  revisão é disparada sem `await`.
- **Contexto do backfill é mais estreito.** A revisão na leitura cobre só a semana atual e
  recalcula os paces para o horizonte restante; o texto pode divergir do que uma geração completa
  produziria. O registro no `LLD §8.2` faz parte da tarefa.
- **Redis como dependência de estado.** Se o Redis cair, o cooldown e o aviso degradam (tenta o
  principal a cada chamada; aviso omitido); fora isso, dado do atleta não é afetado.
- **Sem observabilidade de fornecedor.** Custo e disponibilidade por fornecedor continuam só em log;
  convive com a lacuna do `HLD §11` e do `LLD §20`.
- **Embedding sem alternativa.** Com o principal fora, a corrida não ganha embedding; a busca
  semântica já está fora de escopo, então não há regressão visível.

### Questões em aberto

Decididas nesta spec, fechando itens do PRD §8: a paridade mínima do alternativo (2.5, estrutural
para formato e regra), quais fluxos entram na alternativa (2.3, todos os textos) e o texto do aviso
único (2.6). Continuam em aberto:

- [ ] **Meta numérica de qualidade do alternativo** — a spec fecha a paridade de formato e de regra
      (2.5), mas não define limite de qualidade. Se o produto quiser medir, a métrica nasce no
      `product-brief.md`; não trava esta entrega.
- [ ] **Observabilidade por fornecedor** — decidido manter só log nesta entrega; métricas e alerta
      continuam com a lacuna do `HLD §11`. Não trava.
- [ ] **Custo do backfill em produção** — a trava de 60 s é o valor inicial; se o custo aparecer,
      o ajuste é configuração, não nova funcionalidade.

### Lacunas do `LLD §20` tocadas

- **Observabilidade** — convive: só log, agora com fornecedor.
- **Embedding sem busca / dimensão do vetor** — convive: embeddings seguem só no principal.
- **Testes do backend / lint / CD** — convive: CI inalterado, sem gate novo.
- **Sem migrations** — convive: nenhuma entidade ou coluna nova.

### Documentos a atualizar na implementação

- `HLD §4` (diagrama com o alternativo), `§5.2` (responsabilidade do módulo `ai`), `§6.7`
  (roteamento com fornecedor), `§10` (desempenho/confiabilidade/observabilidade) e `§11`
  (limitações).
- `LLD §3.3` (novas variáveis), `§8.1` e `§8.2` (backfill e contexto compartilhado), `§11.8`
  (aviso no texto), `§12`, `§12.1` e `§12.2` (porta, fallback e custo), `§16` (chaves `ai:*`),
  `§17.4` (texto do chat sem campo novo), `§18` (testes) e `§20` (lacunas mantidas).
- `.env.example` com as duas variáveis novas.
- `docs/roadmap.md`: status da `F04` para `spec pronta` após a aprovação desta spec.
