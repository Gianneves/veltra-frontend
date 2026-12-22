# Plano da F06-T05: Pergunta após a sessão de retorno

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um relato em `awaiting_return` cuja sessão de retorno é `recovery` e foi concluída
pelo pareamento, quando a primeira leitura da conversa (`GET /health-guidance/reports?conversationId=`)
ou do plano (`GET /health-guidance/reports/active`) acontece, então o relato passa a
`awaiting_follow_up`, recebe `followUpMessageId` e `followUpAskedAt`, grava uma única mensagem fixa
do coach em pt-BR e devolve `question` com esse texto; a segunda leitura não cria outra pergunta; a
trava `health-guidance:follow-up:<reportId>` (`SET NX`, 60 s) recusa a gravação concorrente, e sem
Redis os campos `followUpAskedAt`/`followUpMessageId` impedem a duplicidade no banco.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "grava
uma pergunta única na primeira leitura da conversa depois da sessão de retorno concluída", "não
duplica a pergunta na segunda leitura e mantém awaiting_follow_up", "não grava a pergunta quando a
trava health-guidance:follow-up:<reportId> está ocupada", "tolera Redis fora e os campos do relato
impedem a duplicidade", "promove awaiting_return ao ler GET /health-guidance/reports/active", "mantém
awaiting_return quando a sessão de retorno ainda não foi concluída" e "devolve o relato não fechado
mais recente ou null em GET /health-guidance/reports/active sem criar relato".

### CA2

**Marca:** revisão humana

**Cenário:** Dado um relato em `awaiting_follow_up` com a pergunta fixa da sessão de retorno, quando
quem revisa abre a conversa e o plano, então encontra a mesma pergunta no fio do coach e no
`return-session-card` exibido no ponto da sessão de retorno concluída; o link do card abre
`/coach/chat?conversationId=<conversationId>` no fio correto, e a pergunta aparece sem push, e-mail
ou qualquer notificação fora do produto. A revisão segue o roteiro manual da spec §8.3, passos 5 e 7.

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um relato em `awaiting_follow_up`, quando chega a próxima mensagem do atleta na
conversa, então o risco é recalculado pelo maior observado, o relato fecha em `closed` com
`followUpAnsweredAt`, e a resposta do coach recebe a instrução de recomendar retomar o plano, ajustar
de novo ou procurar ajuda profissional conforme o relato, sem repetir a pergunta.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "fecha o
relato awaiting_follow_up, grava followUpAnsweredAt e recalcula o risco na resposta" e "mantém o maior
risco observado ao responder o follow-up"; em `src/coach/coach.service.spec.ts`, caso "inclui a
orientação de próximo passo na resposta ao follow-up".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um relato em `awaiting_follow_up`, quando a resposta do atleta indica piora ou
urgência (`professional`/`emergency`), então o coach recebe a orientação de procurar ajuda
profissional/emergência, o relato fecha e nenhuma proposta de novo treino é validada, persistida ou
decorada; quando a resposta indica melhora e permanece `self_care`, então uma proposta
`session_change` pode ser validada, decorada e devolvida no chat, enquanto `return_session` não é
aceita nessa resposta.

**Teste previsto:** unidade em `src/coach/coach.service.spec.ts`, casos "não expõe propostas quando a
resposta ao follow-up escala para professional" e "aceita session_change e não expõe return_session
na resposta de melhora"; em `src/health-guidance/health-guidance.service.spec.ts`, caso "eleva o
risco para emergency na resposta ao follow-up e fecha o relato".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um relato em `awaiting_follow_up` sem resposta do atleta, quando a conversa e o
plano são lidos novamente, então nenhuma nova pergunta é criada, o relato permanece em
`awaiting_follow_up`, o plano não recebe edição e o alerta de orientação continua disponível porque é
estático e não depende do relato.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "não
repete a pergunta enquanto o relato está awaiting_follow_up" e "não altera o plano ao reler o relato
sem resposta"; complemento no roteiro manual da spec §8.3, passo 7, que reabre o produto e confere a
pergunta sem repetição, o plano inalterado e o alerta de orientação visível.

### CA6

**Marca:** teste de unidade

**Cenário:** Dado o diff da tarefa, quando a verificação roda, então os casos de pergunta única,
trava, resposta, fechamento, risco, supressão e proposta de melhora passam, e os comandos de
verificação do backend e do frontend terminam sem erro.

**Teste previsto:** `npx jest src/health-guidance/health-guidance.service.spec.ts
src/coach/coach.service.spec.ts`; `npx eslint` nos arquivos TS alterados do backend; `npm run build`;
`npx tsc --noEmit` no `veltra-frontend`.

## Contrato

Rotas: uma rota nova e uma rota existente com resposta e efeito de leitura alterados. Eventos: nenhum
é criado, alterado ou removido. Tabelas: nenhuma é criada, alterada ou removida;
`discomfort_reports.status`, `followUpMessageId`, `followUpAskedAt` e `followUpAnsweredAt` já existem
desde a T01 e `coach_messages` recebe a pergunta como mensagem, sem migration, seed ou backfill.

Os donos do contrato: `docs/hld.md` §8 já lista
`GET /health-guidance/reports/active` (planejado, T05), sem delta textual neste plano; o modelo de
dados `docs/lld.md` §4.1/§4.2 não muda; `docs/lld.md` §11.12 recebe o contrato abaixo. A
implementação remove o marcador `(planejado)` das seções que entregar.

### `GET /api/v1/health-guidance/reports/active` · nova

| Item | O que descreve |
| --- | --- |
| Autenticação | Protegida; o usuário vem de `AuthSessionService.resolveUserId(req)` (sessão por cookie httpOnly). |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | Nenhum. |
| Cabeçalhos de entrada | Nenhum além do de sessão. |
| Resposta de sucesso | `200` com o relato não fechado mais recente na forma do `LLD §11.11`/spec §5.1 (`id`, `conversationId`, `status`, `risk`, `returnSessionId`, `guidanceMessageId`, `followUpMessageId`, `question`, `decisions`, `followUpAskedAt`, `followUpAnsweredAt`, `createdAt`), ou `null` quando não há relato não fechado. `question` é o texto fixo em pt-BR só em `awaiting_follow_up` e `null` nos demais estados. A leitura pode promover `awaiting_return` com sessão concluída para `awaiting_follow_up` e gravar a mensagem fixa uma única vez; não cria relato. |
| Cabeçalhos de resposta | Nenhum além dos padrões. |
| Erros | `401` sessão inválida ou ausente. |

### `GET /api/v1/health-guidance/reports?conversationId=` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso (`200`, `question`) | `question` sempre `null` na view (T03). | `question` é o texto fixo em pt-BR quando o relato está em `awaiting_follow_up`; `null` nos demais estados. A forma do relato não muda. |
| Efeito na leitura | Fecha em `closed` o relato `awaiting_return` sem sessão ou com sessão convertida em `rest` (T04). | Além de fechar os casos da T04, promove `awaiting_return` com sessão de retorno concluída para `awaiting_follow_up`, preenche `followUpMessageId`/`followUpAskedAt` e grava uma mensagem fixa do coach, de forma idempotente. |

Os demais itens da rota (autenticação, query `conversationId`, corpo inexistente, cabeçalhos,
`200` com lista em ordem de `createdAt`, `400 INVALID_CONVERSATION` e `401`) ficam inalterados.

### `POST /api/v1/coach/chat` e `POST /api/v1/coach/chat/stream` · forma inalterada

O corpo, a resposta e os eventos SSE não ganham campo novo. A resposta enviada enquanto o relato está
em `awaiting_follow_up` passa a ser a resposta do atleta ao follow-up: o relato fecha com
`followUpAnsweredAt`; com risco `professional`/`emergency` não há proposta, e com melhora em
`self_care` pode haver `session_change` decorada com `key`/`reportId`, como regra de negócio provada
por CA3 e CA4.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| `GET /health-guidance/reports/active` responde `200` com o relato não fechado mais recente na forma do LLD §5.1, ou `null` sem criar relato | `CA1` |
| `GET /health-guidance/reports/active` devolve `question` fixo só em `awaiting_follow_up` e promove `awaiting_return` concluído com uma única mensagem | `CA1` |
| `GET /health-guidance/reports?conversationId=` responde `200` com `question` fixo em `awaiting_follow_up` e `null` nos demais estados, promovendo `awaiting_return` concluído na leitura | `CA1` |
| A primeira leitura da conversa ou do plano grava a mensagem fixa uma vez, com `followUpMessageId` e `followUpAskedAt`; a segunda leitura não duplica | `CA1` |
| A trava `health-guidance:follow-up:<reportId>` (`SET NX`, 60 s) e os campos do relato impedem duas gravações concorrentes, inclusive sem Redis | `CA1` |
| `POST /coach/chat` e `/coach/chat/stream` mantêm a forma; a resposta ao follow-up fecha o relato com `followUpAnsweredAt`, suprime propostas em piora/urgência e permite `session_change` em melhora | `CA3` e `CA4` |
| A pergunta aparece na conversa e no ponto da sessão concluída, com o link abrindo o fio correto | `CA2` |
| Sem resposta, a leitura seguinte não cria nova pergunta nem edita o plano | `CA5` |
| `401` nas duas rotas `GET` | Nenhum critério: a sessão é resolvida pelo `AuthSessionService` compartilhado, já coberto pelas demais rotas; a forma é conferida na revisão do controller. |
| Nenhuma rota, evento, tabela, coluna, índice ou FK nova além da rota `GET /health-guidance/reports/active` | Documento: a conferência do fim da tarefa olha o diff contra a tabela de rotas do HLD §8 e o modelo de dados do LLD §4.1/§4.2; a T05 só lê e escreve colunas já existentes da T01. |

## Decisões

- **Texto fixo da pergunta.** A mensagem do coach e o campo `question` usam a mesma constante em
  pt-BR: "Como você se sentiu na sessão de retorno? A dor voltou, aumentou ou passou?". Uma constante
  única evita divergência entre o fio da conversa e o card da sessão concluída e segue a linguagem da
  spec §2.6.
- **Primeira leitura compartilhada.** `listReports` (conversa) e o novo `getActiveReport` (plano)
  usam a mesma rotina de avanço do relato `awaiting_return`: sem `returnSessionId`, sessão ausente ou
  `rest` fecha em `closed` (T04); com sessão `completed`, promove para `awaiting_follow_up`, grava a
  mensagem e preenche `followUpMessageId`/`followUpAskedAt`; sessão `recovery` não concluída permanece
  em `awaiting_return`. `getActiveReport` percorre os relatos não fechados do atleta em `createdAt`
  decrescente, aplica a rotina e devolve o primeiro que continuar não fechado, ou `null`, sem criar
  relato. O motivo é cumprir a leitura da conversa e do plano definida pela spec §2.6 sem criar outro
  caminho de estado.
- **Trava e idempotência.** A gravação da pergunta tenta `RedisService.setNx` com a chave
  `health-guidance:follow-up:<reportId>`, valor do instante e TTL de 60 s; `HealthGuidanceModule`
  importa `RedisModule`. Se `setNx` devolver `false`, nada é gravado. Se o Redis lançar erro, a
  gravação segue para a transação, como o `LLD §16` tolera. Dentro da transação o relato é relido com
  `pessimistic_write`; só grava se continuar `awaiting_return` e com `followUpAskedAt` e
  `followUpMessageId` vazios. Cria `CoachMessage` com `role = "coach"`, `content` fixo, sem propostas
  ou rejeições, e salva o relato com `status = awaiting_follow_up`, `followUpMessageId` e
  `followUpAskedAt`.
- **View do relato.** `question` só é preenchido quando o relato está em `awaiting_follow_up`; nos
  outros estados é `null`. `followUpAnsweredAt` já faz parte da view. Nenhuma coluna nova é criada e
  o texto da pergunta mora em `coach_messages`, como o restante do histórico.
- **Resposta do atleta.** `CoachService.streamMessage` captura
  `followUpAnswer = activeReport?.status === 'awaiting_follow_up'` antes de classificar.
  `HealthGuidanceService.classifyReport` mantém o maior risco e, quando o estado era
  `awaiting_follow_up`, fecha o relato em `closed` e grava `followUpAnsweredAt` no mesmo save,
  independentemente da faixa de risco; a regra da T02 para `guidance` continua igual.
- **Próximo passo no prompt.** `health-guidance-prompt.ts` ganha uma instrução específica para a
  resposta do follow-up: dizer como seguir (retomar o plano, ajustar de novo ou procurar ajuda
  profissional) conforme o relato e não repetir a pergunta. O bloco de segurança por risco existente
  continua orientando emergência/avaliação e proibindo mudanças fora de `self_care`. Na melhora
  (`self_care`) a instrução permite só `session_change`; `CoachService` passa `allowReturnSession`
  falso quando o relato não está em `guidance`, então `return_session` não é aceita nessa resposta. A
  retentativa silenciosa recebe o mesmo `allowReturnSession`. `session_change` continua validada
  pelas regras da T03, e a decisão posterior funciona porque `allowsPlanProposals` depende do risco
  `self_care`; `return_session` continua exigindo `status = guidance` na aplicação.
- **Sem IA nova.** Não há tarefa de IA nem mudança no `AiService`/model router; a classificação de
  risco, o prompt do coach e o parser de propostas existentes são reutilizados.
- **Frontend do plano.** `getActiveGuidanceReport()` em `health-guidance.ts` consulta a rota nova e
  devolve `null` em falha, para não bloquear o plano. O Plano consulta uma vez na carga e renderiza o
  novo `ReturnSessionCard` dentro do `SessionCard` da sessão cujo `id` é `report.returnSessionId`,
  enquanto o relato está em `awaiting_follow_up` com `question`. O card mostra a mesma pergunta e o
  link `/coach/chat?conversationId=<report.conversationId>`, usando os tokens do design system.
- **Frontend do chat.** O chat lê `?conversationId=` e abre o fio indicado em vez do mais recente;
  sem o parâmetro mantém o fio mais recente. Ao abrir um fio, busca `getGuidanceReports(conversationId)`
  antes de `getConversationMessages` para que a pergunta criada na primeira leitura já venha nas
  mensagens e para hidratar as decisões; falha dessa leitura não apaga as mensagens. O modo
  `?report=discomfort` continua igual.
- **Alerta e sem notificação.** `OrientationAlert` continua estático e independente do relato, então
  permanece disponível sem resposta. A pergunta só nasce na leitura da conversa ou do plano; não há
  push, e-mail, cron ou WebSocket novo.
- **Escopo de resposta do follow-up.** Fechar o relato em `closed` com `followUpAnsweredAt` não apaga
  as decisões nem muda o plano; o plano só muda por aplicação de proposta `session_change` do atleta,
  como manda o HLD §9, item 7.

## Arquivos e interfaces

- `veltra-backend/src/health-guidance/health-guidance.service.ts`: injeta `RedisService`; constantes
  da pergunta e da trava; novo `getActiveReport(userId): Promise<GuidanceReportView | null>`; a
  rotina privada compartilhada de avanço/follow-up usada por `listReports` e `getActiveReport`;
  `classifyReport` fecha `awaiting_follow_up` e grava `followUpAnsweredAt`; `toView` preenche
  `question` conforme o estado.
- `veltra-backend/src/health-guidance/health-guidance.controller.ts`: novo
  `@Get('reports/active') activeReport(@Req())`, resolvendo `userId` por
  `AuthSessionService.resolveUserId(req)` e devolvendo `getActiveReport(userId)`.
- `veltra-backend/src/health-guidance/health-guidance.module.ts`: importa `RedisModule`.
- `veltra-backend/src/health-guidance/health-guidance-prompt.ts`: nova função exportada
  `followUpAnswerInstructions(risk: HealthRisk): string` (nome a confirmar na implementação) com a
  instrução do próximo passo e a restrição a `session_change` em melhora.
- `veltra-backend/src/coach/coach.service.ts`: captura se a mensagem responde a
  `awaiting_follow_up`, anexa a instrução do follow-up ao system prompt, calcula
  `allowReturnSession` só para relato em `guidance` e repassa o valor à validação e à retentativa.
- `veltra-frontend/src/lib/api/health-guidance.ts`: novo
  `getActiveGuidanceReport(): Promise<GuidanceReport | null>` fazendo `GET
  /health-guidance/reports/active` e devolvendo `null` em erro.
- `veltra-frontend/src/components/ui/return-session-card.tsx` (novo):
  `ReturnSessionCard({ question, conversationId, className? })`, com a pergunta fixa e o link para
  `/coach/chat?conversationId=<conversationId>`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: estado do relato ativo, consulta
  `getActiveGuidanceReport()` na carga inicial e renderiza `ReturnSessionCard` no `SessionCard` da
  sessão de retorno concluída.
- `veltra-frontend/src/app/(authenticated)/coach/chat/page.tsx`: lê `conversationId` dos search
  params, escolhe o fio indicado, busca `getGuidanceReports` antes das mensagens e mantém a
  hidratação de decisões e o modo de relato.

## Testes existentes que mudam

- `veltra-backend/src/health-guidance/health-guidance.service.spec.ts`: o módulo de teste ganha o
  dublê de `RedisService` (`setNx` configurável) e o dublê de `CoachMessage` ganha `create`/`save`
  (e suporte no `manager` da transação); os casos existentes de T01–T04 continuam iguais. Entram os
  casos de pergunta única, segunda leitura sem duplicar, trava ocupada, Redis fora com campos do
  relato, promoção na leitura do plano, relato ativo `null`/mais recente, fechamento e recálculo de
  risco na resposta e não repetição sem resposta.
- `veltra-backend/src/coach/coach.service.spec.ts`: o dublê de `HealthGuidanceService` mantém a
  forma atual e os casos existentes continuam iguais; entram os casos de instrução do próximo passo
  na resposta ao follow-up, supressão de propostas em piora/urgência e `session_change` aceita com
  `return_session` recusada na melhora.

## Mudança de dados

Nenhuma. `discomfort_reports.followUpMessageId`, `followUpAskedAt`, `followUpAnsweredAt` e o estado
`awaiting_follow_up` já existem desde a T01; a T05 passa a escrevê-los. A pergunta é uma linha em
`coach_messages`, sem coluna nova, seed, backfill ou migration (`LLD §20`).

## Documentos atualizados

- `docs/lld.md`, cabeçalho "Última atualização": data atualizada para 22/12/2026.
- `docs/lld.md`, §11.12 "Sessão de retorno e acompanhamento": os itens planejados da T05 passam a
  registrar promoção na leitura da conversa e de `GET /health-guidance/reports/active`,
  `followUpMessageId`/`followUpAskedAt`/`question`, o `return-session-card` com link
  `?conversationId=`, e o fechamento com `followUpAnsweredAt` recalculando o risco e limitando a
  melhora a `session_change`.
- `docs/lld.md`, §17.4 "Chat do coach": o chat passa a ler `?conversationId=`, abrir o fio indicado e
  buscar `getGuidanceReports` antes das mensagens para trazer a pergunta criada na primeira leitura.
- `docs/lld.md`, §20 "Lacunas e cuidados conhecidos": registra que o acompanhamento não tem push nem
  cron e a pergunta só nasce na primeira leitura da conversa ou do plano.
