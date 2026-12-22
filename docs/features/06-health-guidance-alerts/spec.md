# Spec — Health guidance alerts

> **Status:** pronto
> **Funcionalidade:** `F06`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir o **alerta de orientação** e o **relato de desconforto** como um caminho único dentro do
coach: o atleta vê o alerta na sessão do plano e no detalhe da atividade, abre o coach a partir dele,
conta o que sentiu e recebe uma orientação de segurança em pt-BR. O coach classifica o relato em
**urgência**, **avaliação profissional** ou **cuidado leve/excesso de treino**; só no último caso
propõe ajustes no plano — reduzir volume, congelar a progressão ou incluir uma **sessão de retorno** —
e o atleta aplica ou rejeita cada proposta. Depois da sessão de retorno, o coach pergunta como o
atleta se sentiu e usa a resposta para recomendar o próximo passo.

O que o atleta percebe está no [PRD](./prd.md) §3 e §5; este documento diz como construir. A
funcionalidade complementa o **alerta de saúde** da política de idade, o **chat**, o **balanço
semanal** e a **edição de sessão**, sem recriar nenhum deles (`LLD §11 — Coach`, `§13 — Health`,
`§8.8 — Edição de sessão`, `§11.9 — Balanço semanal`). Diagnóstico, tratamento, prescrição,
atendimento de emergência e notificação fora do produto continuam fora de escopo (PRD §6).

---

## 2. Decisões de implementação

### 2.1 O relato mora na conversa do coach

O relato é uma mensagem de texto livre na conversa existente do coach, com uma entrada guiada: o
alerta abre `/coach/chat?report=discomfort` com o campo de mensagem preenchido e um texto de apoio
com as perguntas do PRD §3 (onde, quando, durante ou depois, se passou ou continua, o que estava
fazendo). Não há formulário, rota ou tela nova: o coach pergunta o que falta na própria conversa,
como já faz hoje (`LLD §11.3 — Contexto enviado à IA`, `§17.4 — Chat do coach`).

O relato é registrado em uma entidade própria, mas o **texto livre não é duplicado**: ele continua
somente em `coach_messages`, escopado pela conversa do atleta. A entidade guarda o estado da
orientação, o risco classificado, a sessão de retorno e as decisões; não guarda o conteúdo do
relato. O histórico é o da conversa.

Origem: PRD §3 fluxos 2–3 e 12, §5 critérios 3 e 17; `LLD §11.2 — Endpoints`; `LLD §11.3`;
`LLD §17.4`.

### 2.2 O risco é classificado por tarefa de IA própria, e a dúvida é conservadora

O coach responde com a tarefa existente `coach_reply`, mas antes o backend classifica o relato em
três faixas com uma tarefa nova, `health_guidance`:

| Faixa | Significado | Consequência |
|---|---|---|
| `emergency` | Sinal agudo: dor no peito, desmaio, falta de ar ou equivalente | Orientar parar, não continuar e procurar atendimento de emergência; nenhuma proposta de plano |
| `professional` | Dor ou desconforto que persiste, piora, limita o movimento ou gera dúvida | Orientar procurar avaliação profissional antes de voltar a treinar; nenhuma proposta de plano |
| `self_care` | Desconforto leve ou sinal de excesso de treino, sem sinal de alerta | Pode propor reduzir volume, congelar a progressão ou incluir sessão de retorno |

A classificação é feita no servidor, por tarefa `health_guidance` (`premium`, temperatura `0`,
timeout `20 s`, teto de `300` tokens), na receita do `LLD §19.4 — Nova regra de IA`. O modelo
devolve somente `{ "risk": "emergency" | "professional" | "self_care" }`; o texto da orientação
continua com o `coach_reply`. Falha, saída inválida, timeout ou ausência de fornecedor classifica
como `professional` — a dúvida nunca vira `self_care`. A lista clínica completa dos sinais continua
em aberto (§9), mas o comportamento conservador não depende dela.

O risco de um relato é o **maior** já observado naquele relato (`self_care` < `professional` <
`emergency`). Uma mensagem que escala o risco nunca volta a permitir propostas de plano. O risco é
recalculado em cada mensagem do relato, inclusive na resposta à pergunta da sessão de retorno.

Origem: PRD §3 fluxos 4 e 9, §5 critérios 4, 5, 7 e 15; `LLD §11.4 — Prompt do sistema`;
`LLD §12 — AI service`; `LLD §12.1 — Roteamento de modelos`; `LLD §19.4`.

### 2.3 Propostas só existem em `self_care`, com três tipos de mudança

Com o relato em `self_care`, o coach pode propor:

| Tipo | O que faz | Como é validado/aplicado |
|---|---|---|
| `session_change` | Altera distância, pace, dia, tipo ou notas de **uma** sessão futura; é a forma de reduzir o volume das sessões futuras, inclusive o que resta da semana atual | Mesma validação e mesma edição de sessão do chat (`LLD §11.7`, `§8.8`) |
| `return_session` | Ativa o próximo dia de descanso como `recovery` curto, no lugar de criar uma sessão nova | O servidor escolhe o descanso e calcula distância/pace; a aplicação usa a edição de sessão |
| `progression_freeze` | Limita as **2 semanas seguintes** ao volume da semana do relato, sem apagar sessões | Nova operação de plano, validada no servidor |
| — | Nenhuma mudança em `professional` ou `emergency` | Propostas brutas são descartadas antes de chegar à tela |

O limite existente de **5 propostas por resposta** continua valendo (`LLD §11.1 — Limites`), com no
máximo **uma** `return_session` e **uma** `progression_freeze` por resposta. Reduzir volume não é um
tipo novo: são uma ou mais `session_change`, cada uma com o seu diff e o seu motivo, dentro do limite
de ±25% de distância e ±10% de pace já aplicado pelo chat (`LLD §11.7`). A redução mira sessão
futura e **não concluída**; sessão já concluída é recusada como `PAST_OR_REST`, mesmo que seja do
dia de hoje. O relato não ganha um limite próprio de ciclos; cada resposta segue o limite da
conversa.

Origem: PRD §3 fluxos 5–6, §5 critérios 6–12; `LLD §11.1`; `LLD §11.7`; `LLD §8.8`;
`LLD §8.10 — Ajuste de volume por excesso`; HLD §9, itens 3, 4, 7 e 8; ADR-0002.

### 2.4 O atleta aplica ou rejeita em um endpoint do relato, com a decisão registrada

Cada proposta nasce na mensagem do coach com uma `key` estável (hash curto em hexadecimal de
`reportId`, tipo, alvo, mudanças e geração), como no balanço semanal (`LLD §11.9`). Aplicar ou
rejeitar acontece em uma rota própria do relato:

- **aplicar** valida e executa a mudança no servidor, na mesma chamada, e só então anexa a decisão
  `applied`; erro de regra (`AGE_POLICY`, `DAY_COLLISION`, `REST_SESSION` etc.) não muda o plano e
  não registra decisão;
- **rejeitar** não toca no plano e anexa `rejected` com o motivo opcional do atleta;
- as decisões são uma lista **append-only** no relato, com o retrato da proposta, e sobrevivem a
  novas mensagens; a chave já decidida devolve `400 PROPOSAL_DECIDED` e a chave inexistente devolve
  `400 PROPOSAL_NOT_FOUND`.

A IA continua sem aplicar nada: o endpoint só é chamado por ação do atleta (HLD §9, item 7;
ADR-0002). Isso também fecha a janela “plano mudou sem histórico” que o balanço semanal registra no
`LLD §20 — Lacunas e cuidados conhecidos`.

Origem: PRD §3 fluxos 6 e 12, §5 critérios 10–12 e 17; `LLD §11.9` (decisões append-only);
`LLD §8.8`; `LLD §19.1 — Novo endpoint autenticado`; HLD §9, itens 1, 2, 3 e 7.

### 2.5 Congelar é limitar as duas semanas seguintes ao volume atual

Aplicar `progression_freeze`:

1. toma como base o volume planejado da **semana do relato** (`training_plans.plannedWeeklyKm` ou a
   soma das sessões não-descanso); se não houver plano na semana do relato ou o volume-base não for
   positivo, recusa com `NO_FUTURE_WEEK`;
2. olha as **duas semanas seguintes** do plano do atleta (não a semana atual), cobrindo as semanas
   existentes na janela, de 1 a 2; sem nenhuma, recusa com `NO_FUTURE_WEEK`;
3. em cada uma, se o volume passar da base, reduz as distâncias das sessões não-descanso
   proporcionalmente, sem mudar dia, tipo, pace ou conclusão, respeitando os pisos já usados pelo
   ajuste de volume (`long_run` 60% do planejado e mínimo de 3 km; qualidade até 10% de corte;
   demais mínimo de 3 km, `LLD §8.10`); a sessão `race` fica fora do corte proporcional, mas continua
   entrando no volume da semana e no cálculo da base;
4. grava `plannedWeeklyKm` do estado final e marca cada plano da janela com `frozenAt` e
   `frozenReason`, mesmo quando ele já está no/abaixo da base;
5. é idempotente: aplicar de novo não reduz abaixo da base; quando os pisos impedem chegar à base, uma
   nova aplicação só pode reduzir o excedente restante, nunca abaixo dele; a base é recalculada no
   apply a partir do estado atual, sem ser gravada na proposta.

O congelamento vale por **duas semanas** e depois a progressão original volta sozinha, porque as
semanas seguintes não foram tocadas. Se a recuperação durar mais, um novo relato pode propor outro
congelamento; não há endpoint de “descongelar” nem regeneração automática. Sessões, dias e a meta
continuam como estavam; nenhuma sessão é apagada (PRD §5 critério 8).

Origem: PRD §3 fluxos 5–6, §5 critérios 8 e 11; `LLD §8.4 — Volume e longão`;
`LLD §8.10`; `LLD §8.8`; HLD §9, itens 3, 4 e 7.

### 2.6 A sessão de retorno ativa o próximo descanso

A `return_session` escolhe o **próximo dia de descanso depois de hoje** no plano atual ou na semana
seguinte e o transforma em `recovery`, com:

- distância de **3 km** (mínimo de 2 km e máximo de 5 km, se o plano exigir ajuste);
- pace de recuperação: o pace de uma sessão `recovery` do mesmo plano; na falta dela, `easy + 20 s/km`,
  limitado a `320..540 s/km` (`LLD §8.3 — Cálculo de paces`); na falta das duas, `420 s/km`;
- a mesma validação de idade da edição de sessão (`LLD §13.2 — Ajustes de plano`): se a idade não
  permitir a distância, a proposta é recusada com `AGE_CAP`.

O modelo só declara a intenção (`kind: "return_session"` e o motivo); o servidor escolhe o dia e
calcula distância/pace, para o modelo não inventar um treino de retorno. Aplicada, a sessão vira
`recovery`, o relato guarda `returnSessionId` e passa a `awaiting_return`. A sessão é concluída pelo
pareamento normal (`LLD §8.9 — Pareamento de atividades`), como qualquer outra; ela não é `rest` e
não viola o invariante de descanso (HLD §9, item 4).

Quando a sessão de retorno é concluída, a primeira leitura da conversa ou do plano grava **uma**
mensagem fixa do coach, em pt-BR, perguntando como o atleta se sentiu (se a dor voltou, aumentou ou
passou). A pergunta aparece na conversa e no ponto da sessão concluída; não há push (PRD §6). A
gravação é idempotente pela chave `health-guidance:follow-up:<reportId>` (`SET NX`, 60 s,
`LLD §16 — Redis e processamento assíncrono`) e por `followUpAskedAt`. O coach **não repete** a
pergunta se o atleta não responder; o plano fica como está e o alerta continua disponível.

A resposta do atleta é a próxima mensagem da conversa enquanto o relato está `awaiting_follow_up`.
Ela recalcula o risco e fecha o relato: se indicar piora ou urgência, o coach orienta procurar ajuda
profissional e não propõe novo treino; se indicar melhora, recomenda retomar o plano ou ajustar de
novo, podendo propor uma `session_change` dentro das regras acima. Se a sessão de retorno for
removida (regeneração) ou convertida em `rest`, o relato fecha na leitura e não cobra resposta.

Origem: PRD §3 fluxos 7–10, §5 critérios 13–16; `LLD §8.3`; `LLD §8.7 — Construção das sessões`;
`LLD §8.9`; `LLD §13.2`; `LLD §16`; HLD §9, item 4.

### 2.7 Persistência e privacidade: metadados no relato, texto na conversa

A entidade `discomfort_reports` guarda **metadados** do relato, não o texto:

- `userId` e `conversationId` (FK `coach_conversations` com `ON DELETE CASCADE`) escopam o relato;
- `status`, `risk`, `returnSessionId`, `guidanceMessageId`, `followUpMessageId`, `followUpAskedAt`,
  `followUpAnsweredAt` e `decisions` guardam o ciclo;
- o texto do relato e da orientação continua em `coach_messages`, que já é escopado pela conversa.

O relato é visível só para o atleta, como a conversa; `DELETE /coach/chat` apaga as conversas, as
mensagens e, em cascata, os relatos. Não há retenção própria, exportação, prontuário nem
compartilhamento com terceiros (PRD §6). O relato não vira histórico de saúde fora da conversa; se o
atleta apagar as conversas, o histórico do relato vai junto. A senha, o token e o conteúdo de saúde
nunca são logados (`LLD §19.2 — Nova entidade`; `.opencode/rules/backend.md`).

Origem: PRD §5 critérios 17 e 18, §6, §8 “Persistência e privacidade do relato”; `LLD §4.2`;
`LLD §11.2`; `LLD §17.4`; HLD §9, itens 1 e 2; HLD §10 — Segurança.

### 2.8 O alerta de orientação é sempre visível, não dispensável e não bloqueia a tela

O alerta é um cartão estático, em pt-BR, com o texto de parar ao sentir dor ou desconforto e avisar
o coach, e uma ação para abrir o relato. Ele aparece:

- na sessão expandida do plano (`/training-plan`), em qualquer sessão, inclusive descanso;
- no detalhe da atividade (`/activities/[id]`).

Ele aparece para quem nunca relatou nada (PRD §5 critério 2), não depende de dados da API e **não
substitui** o alerta de saúde da política de idade, que continua no componente e na lógica atuais
(`LLD §13.3 — Alertas`, `LLD §17.5 — Design system`). A dispensa foi descartada: o alerta é a porta
de entrada da segurança e não deve depender de uma preferência gravada; ele é compacto e não bloqueia
a tela. Não há item novo na sidebar, dashboard ou rota.

Origem: PRD §3 fluxo 1, §5 critérios 1, 2, 19 e 20, §8 “Frequência e dispensa do alerta”;
`LLD §13.3`; `LLD §17.5`; `LLD §17.6 — Páginas e dados`.

### 2.9 Idade, consentimento e escopo

As regras valem igual para todos os atletas; não há gate por consentimento de saúde, porque a
política de idade já é aplicada independentemente do consentimento (`LLD §20`; HLD §11). Toda
proposta e toda aplicação passam pela política de idade no estado final da semana (`LLD §13.2`).
Menores recebem a mesma orientação e os mesmos limites; a sessão de retorno de 3 km é recusada se a
idade não permitir. Toda rota resolve o usuário por `AuthSessionService.resolveUserId(req)` e toda
consulta filtra por `userId`/`user: { id: userId }` (`LLD §5.1 — AuthSessionService`;
`LLD §19.1`; HLD §9, itens 1, 2 e 8).

Origem: PRD §8 “Aplicação a menores e a quem não registrou consentimento de saúde”;
`LLD §5.1`; `LLD §13.2`; `LLD §20`; HLD §9, itens 1, 2 e 8; HLD §11.

### 2.10 O que não muda

Geração do plano, análise semanal, insights por corrida, analytics, conquistas, alertas de saúde da
política de idade, edição manual de sessão, pareamento e ajuste de volume continuam como estão.
O chat sem relato continua com o comportamento atual: propostas de sessão, retentativa silenciosa,
`Descartar` local e aviso de indisponibilidade do fornecedor (`LLD §11.5`–`§11.8`). O balanço semanal
não ganha os novos tipos de proposta: `progression_freeze` e `return_session` não são oferecidas por
`generateWeeklyReview` (a validação compartilhada recebe a permissão por contexto).

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `health-guidance/entities/discomfort-report.entity.ts` | planejada | Entidade `discomfort_reports`, UUID v7, FKs para conversa, mensagens e sessão | `§4.1`, `§4.2`, `§19.2` |
| `health-guidance/health-guidance.service.ts` | planejada | Ciclo do relato: criação/continuação, risco, orientação, sessão de retorno, follow-up, decisões e escopo | `§11`, `§13`, `§16`, `§19.1` |
| `health-guidance/health-guidance.controller.ts` | planejada | Relatórios por conversa, relato ativo e decisão | `§19.1` |
| `health-guidance/dto/*.dto.ts` | planejada | `conversationId`, `decision` e `reason` validados por `class-validator` | `§3.1`, `§19.1` |
| `health-guidance/health-guidance.module.ts` | planejada | Registra entidade, repositórios, serviço, controller e dependências (`AiModule`, `TrainingPlansModule`, `SessionModule`); não importa `CoachModule`, para não fechar ciclo | `§3.2`, `§5.2` |
| `coach/coach.service.ts` | existe | Detecta relato, pede a classificação de risco, suprime propostas fora de `self_care`, grava `reportId`/`kind` no fluxo e chama o follow-up | `§11.2`–`§11.8` |
| `coach/proposal-validation.service.ts` | existe | Valida `session_change`, `return_session` e `progression_freeze` conforme o contexto; chat e balanço continuam com as regras atuais | `§11.7` |
| `coach/entities/coach-message.entity.ts` | existe | Sem coluna nova: `proposals` continua jsonb; a `key`/`kind` viajam no item | `§4.1` |
| `ai/ai.service.ts` | existe | Nova `assessHealthRisk` e parser `{ risk }`; a resposta do coach recebe o risco no contexto | `§12`, `§19.4` |
| `ai/model-router.ts` | existe | Tarefa `health_guidance`: `premium`, teto de 300 tokens | `§12.1` |
| `training-plans/entities/training-plan.entity.ts` | existe | Colunas `frozenAt` e `frozenReason` | `§4.1` |
| `training-plans/training-plans.service.ts` | existe | Operação de congelar 2 semanas e helpers de volume; mantém a edição de sessão atual | `§8.4`, `§8.8`, `§8.10` |
| `training-plans/volume-adjustment.service.ts` | existe | Pisos de corte compartilhados com o congelamento, sem mudar o ajuste por excesso | `§8.10` |
| `app.module.ts` | existe | Registra `HealthGuidanceModule` | `§3.2` |
| `weekly-reviews`, `health`, `activities`, `strava-webhook` | existem | Só consumo; nenhum gancho novo | `§11.9`, `§13`, `§6`, `§7.3` |

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Alerta de orientação na sessão expandida, pergunta da sessão de retorno e selo de semana congelada | `§17.6` |
| `src/app/(authenticated)/activities/[id]/page.tsx` | existe | Alerta de orientação no detalhe da atividade | `§17.6` |
| `src/app/(authenticated)/coach/chat/page.tsx` | existe | Modo `?report=discomfort`, cards de proposta do relato, aplicar/rejeitar persistidos e histórico de decisões | `§17.4` |
| `src/components/ui/orientation-alert.tsx` | planejada | Cartão estático do alerta e ação para o coach | `§17.5` |
| `src/components/ui/proposal-card.tsx` | existe | Passa a exibir `return_session` e `progression_freeze`, além do diff de sessão; ações e estados atuais preservados | `§17.5` |
| `src/components/ui/return-session-card.tsx` | planejada | Pergunta fixa no ponto da sessão concluída, com link para a conversa | `§17.5` |
| `src/lib/api/health-guidance.ts` | planejada | Relatórios por conversa, relato ativo e decisão | `§17.3` |
| `src/lib/api/types.ts` | existe | Tipos de relato, risco, proposta de orientação e decisão | `§17.3` |
| `src/components/sidebar.tsx` | existe | Sem item novo | `§17.1` |

Nenhuma página nova, nenhum Server Action, nenhum evento de WebSocket e nenhum item novo de sidebar.
O dashboard não ganha o alerta: o PRD o pede na sessão do plano e no detalhe da atividade.

---

## 4. Dados

### 4.1 `discomfort_reports`

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid PK | UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta, sem FK explícita, como `training_plans.userId` (`LLD §4.2`). |
| `conversationId` | uuid | FK `coach_conversations` com `ON DELETE CASCADE`; o texto do relato fica nas mensagens. |
| `status` | varchar | `guidance`, `awaiting_return`, `awaiting_follow_up` ou `closed`. |
| `risk` | varchar | `self_care`, `professional` ou `emergency`; guarda o maior risco observado. |
| `returnSessionId` | uuid nullable | FK `training_sessions` com `ON DELETE SET NULL`; preenchida ao aplicar `return_session`. |
| `guidanceMessageId` | uuid nullable | FK `coach_messages` com `ON DELETE SET NULL`; última mensagem do coach com as propostas vigentes. |
| `followUpMessageId` | uuid nullable | FK `coach_messages` com `ON DELETE SET NULL`; pergunta fixa da sessão de retorno. |
| `decisions` | jsonb nullable | Lista append-only `{ proposalKey, kind, decision, changes, reason: { proposal, athlete? }, decidedAt }`. |
| `followUpAskedAt`, `followUpAnsweredAt` | timestamptz nullable | Controle de idempotência e de resposta. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: `(userId, status)` e `conversationId`; sem único em `conversationId`, porque uma conversa
pode ter mais de um relato ao longo do tempo.

Observações:

- **Sem texto livre na tabela.** O relato, as perguntas e a orientação ficam em `coach_messages`,
  escopados pela conversa; a tabela guarda só o ciclo e as decisões. Isso reduz a duplicação de dado
  de saúde e faz `DELETE /coach/chat` apagar o histórico pelo cascade da conversa.
- **`decisions`** preserva o retrato da proposta no momento da decisão, como `weekly_reviews.decisions`
  (`LLD §4.1`); atualizar as propostas não apaga o que o atleta já decidiu.
- **`returnSessionId`** é o único vínculo entre o relato e a sessão de retorno; se a sessão for
  removida, o FK vira `NULL` e o relato fecha na leitura.
- **`guidanceMessageId`/`followUpMessageId`** apontam para mensagens da mesma conversa; o cascade da
  conversa remove os dois lados. Não há FK circular.

### 4.2 `training_plans`

| Coluna | Tipo | Observação |
|---|---|---|
| `frozenAt` | timestamptz nullable | Quando o congelamento foi aplicado. |
| `frozenReason` | varchar nullable | Motivo curto do congelamento. |

Nenhuma outra entidade existente muda. O `coach_messages.proposals` continua jsonb e passa a aceitar
os tipos `return_session` e `progression_freeze`, com `key`; itens antigos sem `kind` continuam
sendo `session_change`.

### 4.3 Sem migration

A tabela e as colunas novas não têm migration versionada; o projeto continua dependendo de
`synchronize` em desenvolvimento e da feature de migrations em produção (`HLD §10`; `LLD §20`).
Esta entrega não resolve a lacuna.

---

## 5. Interfaces

Rotas novas, autenticadas, sob `/api/v1`, que entram na tabela do `HLD §8 — Superfície da API` como
linha própria de Health guidance:

| Rota | Corpo/query | Resposta | Regras |
|---|---|---|---|
| `GET /health-guidance/reports?conversationId=` | `conversationId` | Lista de relatos da conversa (§5.1) | Só a conversa do atleta; conversa inexistente ou de outro atleta → lista vazia |
| `GET /health-guidance/reports/active` | — | Relato não fechado mais recente ou `null` (§5.1) | Inclui a pergunta fixa quando `awaiting_follow_up`; não cria relato |
| `POST /health-guidance/reports/:reportId/proposals/:proposalKey/decision` | `{ decision: "applied" \| "rejected", reason?: string }` | Relato atualizado (§5.1) | Escopo por usuário; aplica a mudança no servidor; `400` para chave inexistente/já decidida; erro de plano não grava decisão |

Códigos novos de erro seguem `BadRequestException({ code, message })` (`LLD §2 — Convenções
transversais`):

| Código | Situação |
|---|---|
| `PROPOSAL_NOT_FOUND` | Chave não existe nas propostas do relato. |
| `PROPOSAL_DECIDED` | A proposta já recebeu decisão. |
| `NO_REST_DAY` | Não há dia de descanso futuro para a sessão de retorno. |
| `NO_FUTURE_WEEK` | Não há semanas seguintes para congelar. |
| `INVALID_CONVERSATION` | `conversationId` ausente ou inválido no `GET` por conversa. |

`AGE_POLICY`, `DAY_COLLISION` e `REST_SESSION` continuam vindo da edição de sessão (`LLD §8.8`).

### 5.1 Forma do relato

```
{
  id, conversationId, status, risk,
  returnSessionId, guidanceMessageId, followUpMessageId,
  question: string | null,
  decisions: [{
    proposalKey, kind, decision, changes,
    reason: { proposal, athlete? }, decidedAt
  }],
  followUpAskedAt, followUpAnsweredAt, createdAt
}
```

`question` só existe em `awaiting_follow_up` e é o texto fixo em pt-BR. O relato não devolve o texto
livro do relato: ele está nas mensagens da conversa. `risk` é o maior observado.

### 5.2 Forma da proposta de orientação

```
{
  key, reportId,
  kind: "session_change" | "return_session" | "progression_freeze",
  session?: number,
  sessionId?: string,
  planId?: string,
  before: <diff de sessão> | { weeks: [{ weekStart, plannedKm }] },
  changes: <mudanças de sessão> | { weeks: [{ weekStart, plannedKm }] },
  reason
}
```

- `session_change` mantém a forma do chat (`Before` e `changes` de sessão) e é o único tipo que o
  balanço semanal aceita.
- `return_session` tem `sessionId`, `planId`, `before` de descanso e `changes`
  `{ type: "recovery", plannedDistance: 3000, plannedPace }`.
- `progression_freeze` não tem `sessionId`; `before`/`changes` trazem as semanas e os volumes.
- `reportId` acompanha o item para o card e o endpoint de decisão resolverem o relato sem depender
  do vínculo da mensagem.
- A `key` é os 12 primeiros caracteres hexadecimais do SHA-256 canônico de
  `{ reportId, kind, sessionId|weeks, changes, generatedAt }`, segura para URL e estável enquanto
  aquela geração existir.

### 5.3 Tarefa de IA `health_guidance`

| Item | Decisão |
|---|---|
| Entrada | Mensagem do atleta + últimas mensagens do relato + treino/sessão citada, em JSON |
| Saída | `{ "risk": "emergency" \| "professional" \| "self_care" }` |
| Tier | `premium` no `AiModelRouter.decide` |
| Temperatura | `0` |
| Timeout | `20 s` |
| Teto de saída | `300` tokens em `MAX_TOKENS_BY_TASK` |
| Falha | `null` ou inválida → `professional`; o fluxo segue com o coach |

O texto da orientação continua na tarefa `coach_reply`; a classificação só informa a faixa e o
contexto do prompt. Nenhum serviço de domínio importa SDK de fornecedor (`LLD §12`; ADR-0003).

Sem evento de WebSocket, sem Server Action e sem SSE novo; o chat continua no SSE atual
(`LLD §11.8 — Streaming`).

---

## 6. Estados e regras

```mermaid
stateDiagram-v2
  [*] --> Guidance: relato classificado como self_care
  [*] --> Closed: urgência ou avaliação profissional
  Guidance --> AwaitingReturn: proposta de sessão de retorno aplicada
  Guidance --> Closed: nova mensagem escala o risco
  AwaitingReturn --> AwaitingFollowUp: sessão de retorno concluída e pergunta gravada
  AwaitingReturn --> Closed: sessão removida ou convertida em descanso
  AwaitingFollowUp --> Closed: atleta responde
```

`Guidance` é o estado de um relato leve que ainda não tem sessão de retorno; ele não some e pode
receber a aplicação de uma `return_session` depois. `Closed` é terminal para o relato; uma nova
mensagem de saúde na mesma conversa cria um novo relato.

### 6.1 Regras

- **Risco.** `self_care` < `professional` < `emergency`; o relato guarda o maior. Falha ou dúvida →
  `professional`. Propostas de plano só em `self_care` (PRD §5 critérios 4, 5, 7 e 15).
- **Propostas.** Até 5 por resposta; no máximo uma `return_session` e uma `progression_freeze`;
  `session_change` segue ±25% de distância, ±10% de pace, dia único e idade (`LLD §11.7`, `§8.8`).
- **Congelamento.** Próximas 2 semanas; teto no volume da semana do relato; sem apagar sessão; pisos
  do ajuste de volume; idempotente (2.5); `frozenAt`/`frozenReason` no plano.
- **Sessão de retorno.** Próximo descanso depois de hoje; `recovery` de 3 km; pace de recuperação do
  plano; idade validada; `returnSessionId` no relato (2.6).
- **Follow-up.** Primeira leitura após a conclusão; uma mensagem fixa; sem repetição; a resposta
  fecha o relato e define o próximo passo (2.6).
- **Aplicação.** Servidor valida e executa antes de gravar `applied`; recusa de regra não muda o
  plano; `rejected` não muda o plano; decisões append-only (2.4).
- **Escopo.** Relato, conversa, plano e sessão sempre por `userId` (`HLD §9`, itens 1 e 2).
- **Descanso.** O alerta pode aparecer em sessão `rest`, mas a sessão de retorno é `recovery`; `rest`
  nunca é concluída (`HLD §9`, item 4).
- **IA.** Só lê e propõe; a mudança só acontece no endpoint acionado pelo atleta (`HLD §9`, item 7;
  ADR-0002).
- **Idade.** Toda proposta e aplicação respeitam a política (`HLD §9`, item 8; `LLD §13.2`).

### 6.2 Invariantes do HLD §9 tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Relato, conversa, decisão e plano filtrados por `userId` |
| 2 — Sessão | `resolveUserId(req)` é a única porta; nenhuma rota sem sessão |
| 3 — Dia único | A sessão de retorno usa um descanso existente; `session_change` revalida o estado final |
| 4 — Descanso | `rest` nunca é concluída; a sessão de retorno é `recovery` |
| 7 — IA não aplica | A IA só propõe; o endpoint do atleta valida e aplica |
| 8 — Segurança por idade | Proposta e aplicação passam pela política no servidor |
| 9 — Contrato de API | JSON em `snake_case`, client em `camelCase`; rotas novas entram no HLD §8 |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios e os arquivos `tasks/<NN>-<titulo>/task.md` são da skill
`to-tasks`; esta seção registra o resultado aprovado.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`orientation-alert-and-report`](./tasks/01-orientation-alert-and-report/task.md) | Alerta na sessão e no detalhe da atividade, entrada pelo chat e relato persistido na conversa | — |
| `02` | [`health-risk-guidance`](./tasks/02-health-risk-guidance/task.md) | Relato classificado em urgência/avaliação/leve, orientação em pt-BR e propostas suprimidas fora do caso leve | `01` |
| `03` | [`guidance-proposals-and-decisions`](./tasks/03-guidance-proposals-and-decisions/task.md) | Propostas de ajuste com chave, aplicação/rejeição persistida e histórico de decisões; redução de volume por sessão | `02` |
| `04` | [`return-session-proposal`](./tasks/04-return-session-proposal/task.md) | Sessão de retorno no próximo descanso, com aplicação validada e relato em `awaiting_return` | `03` |
| `05` | [`return-session-follow-up`](./tasks/05-return-session-follow-up/task.md) | Pergunta após a conclusão da sessão de retorno, pergunta no ponto da sessão e próximo passo com a resposta | `04` |
| `06` | [`progression-freeze`](./tasks/06-progression-freeze/task.md) | Congelamento das duas semanas seguintes ao volume atual, com selo no plano | `03` |

**Ondas.** 1: `01`. 2: `02`. 3: `03`. 4: `04`, `06`. 5: `05`.

**Decisões compartilhadas.** A entidade, os estados e a privacidade do relato nascem em `01` e são
consumidos por `02`–`06`. O enum de risco, a classificação e a supressão nascem em `02` e são
consumidos por `03`–`06`. O contrato da proposta (`kind`, `key`, decisões e endpoint) nasce em `03`
e é consumido por `04`–`06`. O vínculo da sessão de retorno (`returnSessionId`, `awaiting_return`)
nasce em `04` e é consumido por `05`. `06` não depende de `04`/`05`: o congelamento é uma proposta
de plano independente da sessão de retorno, e seus campos `frozenAt`/`frozenReason` são só dele.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

| Ponto | Spec | Prova |
|---|---|---|
| `HealthGuidanceService` (service, nível mais alto) | `src/health-guidance/health-guidance.service.spec.ts` | ciclo do relato, risco máximo, supressão, relato ativo, follow-up, decisões, escopo e privacidade |
| `TrainingPlansService` (service existente) | `src/training-plans/training-plans.service.spec.ts` | congelamento das 2 semanas, pisos, idempotência, `frozenAt`, edição da sessão de retorno |
| `AiService` (tarefa nova) | `src/ai/ai.service.spec.ts` | parser de `{ risk }`, tarefa `health_guidance`, tier/teto e falha → `professional` |
| `ProposalValidationService` (existente) | `src/coach/proposal-validation.service.spec.ts` | `session_change` inalterado, `return_session` e `progression_freeze`, duplicidade e permissão por contexto |

Frontend: sem runner novo (`LLD §18.3`), verificação por `npx tsc --noEmit` e roteiro manual. Nenhum
teste de integração novo no CI (`LLD §18.4`).

### 8.2 Cenários de unidade

- Relato com sinal de saúde cria um relato na conversa; mensagem seguinte no mesmo relato não cria
  outro; nova mensagem depois de `closed` cria um novo.
- Risco `self_care` permite propostas; `professional`/`emergency` não expõem nenhuma, mesmo que o
  modelo tenha gerado bloco; falha do classificador vira `professional`.
- Relato de urgência fecha sem sessão de retorno; relato leve sem retorno fica em `guidance` e pode
  receber uma `return_session` depois.
- `return_session` escolhe o próximo descanso, calcula 3 km e o pace de recuperação, recusa idade
  incompatível e preenche `returnSessionId`/`awaiting_return`.
- Sessão de retorno concluída: primeira leitura grava a pergunta uma vez; segunda não duplica; sem
  resposta não há nova pergunta; resposta fecha o relato e recalcula o risco.
- Sessão de retorno removida ou convertida em `rest` fecha o relato na leitura.
- `progression_freeze` calcula as 2 semanas seguintes, respeita os pisos, mantém dia/tipo/pace,
  grava `frozenAt`/`frozenReason` e não mexe na semana atual nem em semanas passadas; aplicar de novo
  não reduz abaixo da base.
- Aplicar `session_change` chama a edição de sessão e grava `applied`; erro de idade/dia/volume não
  grava decisão; rejeitar grava `rejected` com motivo e não muda o plano.
- Chave já decidida → `PROPOSAL_DECIDED`; chave inexistente → `PROPOSAL_NOT_FOUND`; relato de outro
  atleta → `404`; conversa de outro atleta → lista vazia.
- `GET /health-guidance/reports/active` devolve o relato não fechado mais recente e a pergunta só em
  `awaiting_follow_up`.
- `DELETE /coach/chat` remove conversas, mensagens e relatos; o plano permanece.

### 8.3 Roteiro manual

1. Abrir uma sessão do plano e o detalhe de uma atividade: o alerta aparece nos dois, sem bloquear a
   tela e sem depender de histórico.
2. Clicar em “Relatar ao coach”: o chat abre com o campo preenchido e o texto de apoio; enviar um
   relato leve e receber a orientação em pt-BR.
3. Relatar dor no peito: receber a orientação de emergência e conferir que **nenhum** card de
   proposta aparece; repetir com um relato que persiste e conferir a orientação profissional.
4. Em um relato leve, aplicar uma proposta de redução de volume: a sessão muda no plano e o card
   fica `applied`; rejeitar outra com motivo: o plano não muda e a rejeição aparece no histórico.
5. Aplicar a sessão de retorno: o próximo descanso vira `recovery`; concluir a sessão (vínculo manual
   ou webhook) e conferir a pergunta na conversa e no ponto da sessão concluída.
6. Responder que a dor passou: o coach recomenda retomar/ajustar; responder que piorou: o coach
   encaminha e não oferece novo treino.
7. Ignorar a pergunta e reabrir o produto: a pergunta não se repete e o plano continua como estava.
8. Aplicar o congelamento: as 2 semanas seguintes ficam no volume da semana do relato, com dias,
   tipos e sessões preservados; o plano mostra o selo de congelado.
9. Idade: com um perfil que não permite 3 km, a sessão de retorno é recusada com a mensagem em
   pt-BR; uma edição que viola a política continua recusada.
10. Recarregar a conversa: o relato, a orientação e as decisões aparecem; outra conta não vê nada.
11. Apagar as conversas: o relato e o histórico somem; o plano permanece.
12. Desligar o fornecedor de IA: o chat mostra o erro em pt-BR, o alerta e o plano continuam
    acessíveis; ao restaurar, o relato volta a funcionar.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
|---|---|
| 1, 2 | Roteiro 1 + componente do alerta |
| 3, 19, 20 | Serviço (relato/erro) + roteiros 2 e 12 |
| 4, 5, 7, 15 | Serviço (risco e supressão) + `AiService` + roteiros 3 e 6 |
| 6, 8, 9, 10, 11, 12 | Serviço e validação (`session_change`, `freeze`, `return_session`, decisões) + roteiros 4 e 8 |
| 13, 14, 16 | Serviço (follow-up) + roteiros 5–7 |
| 17, 18 | Serviço (decisões e escopo) + roteiros 10 e 11 |

---

## 9. Riscos e questões em aberto

### Riscos

- **Lista clínica em aberto.** As faixas estão definidas, mas a lista exata de sinais de urgência e de
  avaliação profissional precisa de validação de um profissional de saúde. Enquanto isso, a regra
  “em dúvida, `professional`” e a lista de sinais agudos já usada pelo prompt (`LLD §11.4`) mantêm o
  comportamento conservador. Não trava a entrega; trava a precisão do critério 4/5.
- **Falso negativo do classificador.** O modelo pode subestimar um sinal; a mitigação é a tarefa
  separada, o default `professional` e a proibição de propostas fora de `self_care`. Não há revisão
  humana nem segundo modelo.
- **Duas chamadas de IA por mensagem de saúde.** A classificação `premium` soma custo e latência ao
  `coach_reply`. O tier premium e o teto de 300 tokens limitam o custo; não há orçamento por atleta
  (`HLD §11`; `LLD §20`).
- **Congelamento de 2 semanas.** Se a recuperação durar mais, a progressão original volta depois da
  janela e um novo relato precisa congelar de novo. O produto não promete acompanhamento contínuo
  (PRD §6).
- **Pisos do congelamento.** O longão tem piso de 60% e 3 km; em uma semana muito acima da base, o
  volume final pode ficar um pouco acima do teto. O card mostra o volume antes/depois.
- **Sessão de retorno fixa em 3 km.** É uma escolha conservadora, mas pode ser muito para um atleta
  iniciante ou pouco para um avançado; a idade é validada e o atleta pode editar a sessão depois. A
  regra de distância fica em aberto para validação de produto.
- **Histórico apagado com a conversa.** `DELETE /coach/chat` apaga o relato e as decisões; não há
  exportação nem retenção própria. Foi uma decisão de privacidade, não um efeito colateral.
- **Proposta envelhece.** Como no balanço, a proposta é validada na geração e o endpoint de aplicação
  revalida idade, dia, volume e qualidade; uma sessão que ficou passada continua sendo um caso que o
  `PUT` atual não recusa (`LLD §20`). O card deve mostrar o erro do servidor.
- **Sem migration.** A tabela e as colunas novas dependem de `synchronize` em desenvolvimento;
  produção continua bloqueada pela lacuna de migrations (`LLD §20`).
- **Sem notificação.** A pergunta do retorno só aparece quando o atleta abre a conversa ou o plano;
  o PRD já exclui push e e-mail.
- **Bug conhecido de `AGE_CAP`.** A validação atual aceita uma proposta cuja única mudança foi
  reprovada pela idade, com `changes` vazio (`LLD §11.7`, §20). O F06 não corrige esse caminho; a
  `return_session` é validada no servidor e não depende dele.

### Questões em aberto

Decididas nesta spec: o canal e o formato do relato (2.1), a classificação de risco e o default
conservador (2.2), os tipos e limites das propostas (2.3), a aplicação atômica (2.4), o
congelamento (2.5), a sessão de retorno e o follow-up (2.6), a persistência e a privacidade (2.7), a
frequência do alerta (2.8) e a idade/consentimento (2.9). Continuam em aberto:

- [ ] **Lista clínica dos sinais** — validar com profissional de saúde os sinais de urgência, os de
      avaliação e o texto de emergência/disclaimer. Trava a precisão dos critérios 4, 5, 7 e 15; a
      regra conservadora já permite entregar.
- [ ] **Distância e pace da sessão de retorno** — validar se 3 km e o pace de recuperação do plano
      servem para todos os níveis; hoje a idade é o único limite automático.
- [ ] **Duração do congelamento** — confirmar se 2 semanas cobrem o caso típico ou se o coach deve
      poder propor 1–3 semanas; a spec fixa 2 para manter o escopo.
- [ ] **Retenção do relato** — confirmar se apagar a conversa deve apagar o histórico de saúde e se
      o produto precisa de exportação; hoje o cascade é a política.
- [ ] **Metas numéricas de segurança e de aceite de proposta** — continuam no
      [product brief](../../product-brief.md); o relato mostra o resultado e não depende delas.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: entidade e colunas novas sem migration.
- **Custo de IA / observabilidade** — convive: duas chamadas por relato, só log, sem orçamento.
- **Fuso do atleta** — convive: a janela e a semana continuam no horário local do servidor.
- **Aplicação de proposta não atômica** — **resolve** para o relato: o endpoint aplica e grava a
  decisão; o balanço semanal continua com a lacuna antiga.
- **Proposta que envelhece** — convive: a aplicação revalida as regras de plano e a tela mostra o
  erro do servidor.
- **Testes e lint** — convive: CI inalterado; a suíte nova fica nos pontos de teste acima.

### Documentos a atualizar na implementação

O HLD, o LLD e o design system já receberam o delta desta spec marcado `(F06, planejado)`; na
implementação, remover o marcador e completar o as-built. As seções são:

- `HLD §5.1` (alerta na sessão e na atividade), `§5.2` (módulo `health-guidance`), `§6` (fluxo do
  relato e da orientação), `§7` (entidade `discomfort_reports`), `§8` (três rotas novas), `§10`
  (timeout, teto e custo da classificação) e `§11` (lacunas de retenção/clínica).
- `LLD §3.2` (módulo), `§4.1` e `§4.2` (entidade, colunas e observações), `§8` (congelamento e sessão
  de retorno), `§11` (relato, risco, propostas e follow-up), `§12` e `§12.1` (tarefa, tier e teto),
  `§12.2` (custo), `§13.2` (limites), `§16` (chave do follow-up), `§17.3`–`§17.6` (client, chat,
  design system e páginas), `§19.4` (receita cumprida) e `§20` (lacunas mantidas).
- `docs/design-system.md` §Componentes: `orientation-alert`, `return-session-card` e a extensão do
  `proposal-card`.
- `docs/roadmap.md`: status da `F06` para `spec pronta` após a aprovação; `em andamento` no primeiro
  plano de tarefa.
