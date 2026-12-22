# Plano da F06-T06: Congelamento da progressão

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta com relato ativo em `self_care`, plano da semana do relato com volume base
e planos das duas semanas seguintes com sessões não-descanso, quando o coach pede
`progression_freeze`, então a proposta carrega `kind = progression_freeze`, `reportId`, uma `key`
estável de 12 hex e `before`/`changes` com as duas semanas seguintes (`weekStart` e `plannedKm` em
metros), mostrando o volume antes e depois sem incluir a semana atual nem as passadas; fora do relato
em `guidance` — chat sem relato, resposta de follow-up e balanço semanal — o tipo é descartado, e uma
segunda `progression_freeze` na mesma resposta é rejeitada como `MALFORMED`.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "monta a
proposta progression_freeze com as duas semanas seguintes e os volumes antes/depois" e "recusa
progression_freeze com `NO_FUTURE_WEEK` quando não há semanas seguintes"; em
`src/training-plans/training-plans.service.spec.ts`, caso "calcula a prévia das duas semanas seguintes
sem incluir a semana atual nem as passadas"; em `src/coach/proposal-validation.service.spec.ts`, caso
"aceita uma progression_freeze no relato e recusa a segunda ou fora do contexto"; em
`src/ai/ai.service.spec.ts`, caso "interpreta progression_freeze sem sessão e o balanço semanal recusa
o tipo"; em `src/coach/coach.service.spec.ts`, caso "expõe a proposta de congelamento do relato com
kind, key e reportId".

### CA2

**Marca:** teste de unidade

**Cenário:** Dada a aplicação de uma proposta `progression_freeze` pelo endpoint de decisão existente,
quando o servidor executa a operação de plano, então cada semana futura acima da base é reduzida
proporcionalmente até o volume da semana do relato, mantendo `day`, `type`, `plannedPace` e `completed`
de todas as sessões, preservando `race` do corte (ela continua no volume da semana), sem apagar
nenhuma; cada plano coberto grava `plannedWeeklyKm` com a soma final em metros, `frozenAt` e
`frozenReason`, e o relato anexa a decisão `applied` de `kind = progression_freeze` com o retrato de
`changes`; se a operação recusar, o plano não muda e nenhuma decisão é anexada.

**Teste previsto:** unidade em `src/training-plans/training-plans.service.spec.ts`, casos "congela as
duas semanas seguintes limitando cada uma à base e preserva dia, tipo, pace e conclusão" e "preserva
race no congelamento mantendo-a no volume da semana"; em
`src/health-guidance/health-guidance.service.spec.ts`, casos "aplica progression_freeze, chama
freezeProgression e grava `applied` com o retrato das semanas" e "não grava decisão quando
freezeProgression recusa".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado uma semana futura acima da base com longão, sessões de qualidade e sessões leves,
quando o corte proporcional encontra os pisos do ajuste de volume (`long_run` 60% do planejado e
mínimo de 3 km; qualidade com até 10% de corte; demais mínimo de 3 km), então nenhuma sessão fica
abaixo do seu piso; se os pisos impedirem chegar exatamente à base, o volume final fica no menor valor
permitido — o mais próximo possível da base —, `plannedWeeklyKm` reflete esse estado final e o card
mostra o volume antes/depois resultante.

**Teste previsto:** unidade em `src/training-plans/training-plans.service.spec.ts`, caso "respeita os
pisos do ajuste de volume no congelamento e fica o mais próximo possível da base"; em
`src/health-guidance/health-guidance.service.spec.ts`, caso "devolve em `changes.weeks` o volume final
da prévia quando os pisos limitam o corte"; complemento no roteiro da spec §8.3, passo 8, que confere
no card o volume antes/depois exibido.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um congelamento já aplicado ou uma semana já no volume da base ou abaixo dele, quando
a operação de plano roda de novo com a mesma base, então uma semana abaixo ou igual à base não é
alterada e nenhum corte reduz o volume abaixo da base; dado que não há semana seguinte, quando a
proposta é calculada ou aplicada, então a recusa é `NO_FUTURE_WEEK`, o plano fica igual e nenhuma
decisão é gravada.

**Teste previsto:** unidade em `src/training-plans/training-plans.service.spec.ts`, casos "é
idempotente e não reduz abaixo da base ao congelar de novo" e "devolve `NO_FUTURE_WEEK` sem alterar
planos quando não há semana seguinte"; em `src/health-guidance/health-guidance.service.spec.ts`, casos
"recusa progression_freeze com `NO_FUTURE_WEEK` na prévia e na aplicação sem gravar decisão"; em
`src/coach/proposal-validation.service.spec.ts`, caso "devolve a rejeição do resolvedor sem chamar a
edição de sessão" ampliado com `NO_FUTURE_WEEK`.

### CA5

**Marca:** teste de unidade

**Cenário:** Dados planos de outro atleta e planos da semana atual e de semanas passadas, quando o
congelamento roda para o atleta do relato, então somente os planos das duas semanas seguintes dele são
alterados e os demais ficam iguais; dada uma semana com `frozenAt` e `frozenReason`, quando o atleta
abre o plano, então a semana exibe o selo de progressão congelada com o motivo visível.

**Teste previsto:** unidade em `src/training-plans/training-plans.service.spec.ts`, caso "escopa o
congelamento pelo usuário e não toca a semana atual nem as passadas"; complemento no roteiro manual da
spec §8.3, passo 8 (selo com motivo no plano) e passo 10 (outra conta não vê o congelamento).

### CA6

**Marca:** teste de unidade

**Cenário:** Dado o diff da tarefa, quando a verificação roda, então os casos de cálculo, pisos,
idempotência, escopo, campos, prévia e aplicação passam, e os comandos de verificação do backend e do
frontend terminam sem erro.

**Teste previsto:** `npx jest src/training-plans/training-plans.service.spec.ts
src/training-plans/volume-adjustment.service.spec.ts
src/health-guidance/health-guidance.service.spec.ts
src/coach/proposal-validation.service.spec.ts src/coach/coach.service.spec.ts
src/ai/ai.service.spec.ts`; `npx eslint` nos arquivos TS alterados do backend; `npm run build`;
`npx tsc --noEmit` no `veltra-frontend`.

## Contrato

Nenhuma rota nova, nenhum evento novo e nenhuma tabela nova. A T06 altera a tabela `training_plans`
(duas colunas já previstas no LLD §4.1 como `(F06, planejado)`), a forma do item `progression_freeze`
em `coach_messages.proposals` (jsonb), a resposta e os erros da rota de decisão existente e o payload
de propostas/rejeições do chat. Os donos do contrato: `docs/hld.md` §8 já lista as rotas usadas, sem
rota nova; `docs/lld.md` §4.1 já registra as colunas planejadas e as seções §8.13 e §11.11–§11.12
registram o comportamento planejado.

### `POST /api/v1/health-guidance/reports/:reportId/proposals/:proposalKey/decision` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Proposta decidida | Aceita `session_change` e `return_session` válidas da mensagem vigente. | Também aceita `progression_freeze`; aplicar chama a operação de congelamento do `TrainingPlansService` e, só no sucesso, anexa a decisão `applied` com `kind = progression_freeze` e `changes: { weeks: [{ weekStart, plannedKm }] }`. O status do relato continua `guidance`. |
| Erros | `400` de DTO; `400 PROPOSAL_NOT_FOUND`; `400 PROPOSAL_DECIDED`; `400 AGE_POLICY`/`DAY_COLLISION`/`PAST_OR_REST`/`NO_REST_DAY`; `404` relato inexistente, malformado ou de outro atleta; `401`. | Ganha `400 NO_FUTURE_WEEK` quando a operação de plano não encontra semana seguinte para congelar; plano e decisão ficam inalterados. |

Os demais itens da rota — autenticação por `AuthSessionService.resolveUserId(req)`, parâmetros de
caminho, corpo `{ decision, reason? }`, cabeçalhos e resposta `200` com a view do relato — ficam
inalterados.

### `POST /api/v1/coach/chat` e `POST /api/v1/coach/chat/stream` · alterada

| Item | Antes | Depois |
| --- | --- | --- |
| Itens de proposta do relato | O relato em `guidance` pode devolver `session_change` e `return_session`. | Também pode devolver um item `progression_freeze`: `{ kind, key, reportId, before: { weeks }, changes: { weeks }, reason }`, sem `session`, `sessionId` ou `planId`; no máximo um por resposta, dentro do limite de 5. Fora do relato em `guidance` o tipo é descartado. |
| Rejeições (`rejections`) | Códigos do chat/relato até `NO_REST_DAY`. | Ganha `NO_FUTURE_WEEK`, com `session: null`, mensagem em pt-BR e sem editar plano nem gravar decisão. |
| Prompt e retentativa | Instruem `session_change` e `return_session` no relato. | Instruem também o formato de intenção `{"kind":"progression_freeze","reason":"motivo curto"}` no relato em `guidance`; a resposta de follow-up continua só com `session_change`. |

Corpo, resposta, eventos SSE e o campo `done` não ganham estrutura nova.

### `training_plans` · postgres · alterada

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `frozenAt` | `timestamptz` | sim | nenhum | Quando o congelamento foi aplicado; só a operação de congelamento escreve. |
| `frozenReason` | `varchar` | sim | nenhum | Motivo curto do congelamento; vem da proposta aplicada; só a operação de congelamento escreve. |

Chave primária, chaves únicas, chaves estrangeiras e índices permanecem os atuais: `id` é PK, `userId`
não tem FK explícita, `goalId` continua como está e não há índice novo. Nenhuma restrição `CHECK`.
As colunas entram pelo mapeamento da entidade (`synchronize` em desenvolvimento); não há migration
versionada (`LLD §20`).

### Item persistido em `coach_messages.proposals` (jsonb) · alterado

| Campo | O que descreve |
| --- | --- |
| `kind` | `progression_freeze` neste item; `session_change` e `return_session` continuam como nas T03/T04. |
| `key` | 12 hex do SHA-256 canônico de `{ reportId, kind, weeks, changes, generatedAt }`, com o campo `weeks` igual a `changes.weeks`; estável enquanto aquela geração existir. |
| `reportId` | UUID do relato que originou a proposta. |
| `before` | `{ weeks: [{ weekStart, plannedKm }] }` com os volumes planejados atuais das duas semanas seguintes, em metros; no máximo 2 entradas. |
| `changes` | `{ weeks: [{ weekStart, plannedKm }] }` com os volumes finais resultantes do congelamento (já considerando os pisos), em metros; no máximo 2 entradas. |
| `reason` | Motivo declarado pelo modelo para o congelamento. |

Não há `session`, `sessionId` nem `planId` no item. A decisão persistida em
`discomfort_reports.decisions` usa o mesmo `kind` e o mesmo retrato `changes: { weeks }`.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| Item `progression_freeze` em `coach_messages.proposals` com `kind`, `key`, `reportId`, `before.weeks`/`changes.weeks` e `reason`, sem `sessionId`/`planId` | `CA1` |
| `key` estável de 12 hex com `weeks`, `changes` e `generatedAt`; muda quando a geração muda | `CA1` |
| Máximo uma `progression_freeze` por resposta e descarte fora do relato em `guidance`/no balanço | `CA1` |
| `POST` de decisão responde `200` com o relato atualizado e a decisão `applied` de `kind = progression_freeze` com `changes: { weeks }` | `CA2` |
| Aplicar limita cada semana futura acima da base, preserva dia, tipo, pace, conclusão e sessões, grava `plannedWeeklyKm` final e `frozenAt`/`frozenReason` | `CA2` |
| Recusa da operação de plano no `POST` de decisão não altera plano nem grava decisão | `CA4` |
| `POST` de decisão devolve `400 NO_FUTURE_WEEK` quando não há semana seguinte | `CA4` |
| Rejeição `NO_FUTURE_WEEK` no array `rejections` do chat, com `session: null`, sem plano alterado nem decisão | `CA4` |
| Colunas `frozenAt` (timestamptz nullable) e `frozenReason` (varchar nullable) em `training_plans`, sem padrão, única/índice/FK/CHECK novo | `CA2` |
| Volumes finais em `changes.weeks` respeitam os pisos e refletem o resultado quando não é possível atingir a base | `CA3` |
| Escopo por usuário; semana atual e passadas intactas; selo de congelado com motivo no plano | `CA5` |
| `401` nas rotas e `400` de validação do DTO | Nenhum critério novo: são o `AuthSessionService` e o `ValidationPipe` compartilhados, já cobertos pelas demais rotas; a forma é conferida na revisão do controller/DTO. |
| Nenhuma rota, evento, tabela, coluna, índice ou FK nova além das duas colunas previstas | Documento: a conferência do fim da tarefa olha o diff contra a tabela de rotas do HLD §8 e o modelo de dados do LLD §4.1; a T06 só acrescenta `frozenAt`/`frozenReason` já previstas e reusa as rotas existentes. |

## Decisões

- **Unidade de `plannedKm`.** `before.weeks`/`changes.weeks` carregam `plannedKm` em metros, como
  `training_plans.plannedWeeklyKm` e `training_sessions.plannedDistance`; o card formata em km. Manter
  a unidade no backend evita conversão ambígua entre prévia, aplicação e `plannedWeeklyKm`.
- **Semana-base e janela.** A base é o plano cuja `weekStart` é a segunda-feira da semana do relato
  (`report.createdAt` no horário local do servidor), usando `plannedWeeklyKm` quando positivo e, na
  falta, a soma das distâncias planejadas das sessões não-descanso, como o ajuste de volume (§8.10).
  A janela são os planos existentes das duas semanas-calendário seguintes à semana atual (segunda a
  domingo, horário local), em ordem crescente de `weekStart`; a semana atual e as passadas nunca são
  alvo. Cobrir as semanas existentes na janela, de 1 a 2; recusar com `NO_FUTURE_WEEK` só quando não
  houver nenhuma. Sem plano na semana do relato ou volume-base menor ou igual a zero, recusar com
  `NO_FUTURE_WEEK` e mensagem própria em pt-BR na prévia e na aplicação, sem criar código novo.
- **Cálculo compartilhado.** Os pisos saem de `VolumeAdjustmentService` para uma função pura
  reutilizada pelo congelamento sem mudar o ajuste por excesso: `long_run` tem piso
  `max(3000, 60% do planejado)`, qualidade tem piso de 90% do planejado (até 10% de corte) e as demais
  sessões não-descanso têm piso de 3 km. A sessão `race` fica fora do corte proporcional — como no
  ajuste de volume — mas continua entrando no volume da semana e no cálculo da base. O
  `TrainingPlansService` expõe a leitura da base, a prévia e a aplicação; a prévia e a aplicação usam
  o mesmo cálculo puro.
- **Corte proporcional com pisos.** Em cada semana acima da base, o corte total é `volume - base` e é
  distribuído proporcionalmente às distâncias atuais das sessões não-descanso elegíveis (exceto
  `race`); a sessão que atingir o piso é fixada nele e o restante é redistribuído proporcionalmente
  entre as demais. Se a soma dos pisos for maior que a base, todas ficam no piso e o volume final fica
  acima da base, o mais próximo possível; as distâncias são arredondadas para metros inteiros e
  `plannedWeeklyKm` é a soma do estado final (`sumPlannedVolumeMeters`). `day`, `type`, `plannedPace`,
  `completed`, `adjusted` e `adjustmentNote` não mudam, e nenhuma sessão é removida.
- **Idempotência.** Em cada semana, volume atual menor ou igual à base é no-op; o corte é limitado a
  `volume - base`, então uma segunda aplicação nunca reduz abaixo da base. Quando os pisos impedem
  chegar à base, uma nova aplicação só pode reduzir o excedente restante, nunca abaixo dele.
- **Marcação dos planos.** Todos os planos da janela recebem `frozenAt` do instante da aplicação,
  `frozenReason` igual ao motivo da proposta (com texto de fallback em pt-BR se o motivo vier vazio) e
  `plannedWeeklyKm` recalculado, mesmo quando já estão no/abaixo da base — o selo indica a janela de
  congelamento, não um aumento de volume. Um novo congelamento atualiza `frozenAt`/`frozenReason`.
- **Trava.** `freezeProgression` roda em uma transação: trava as linhas dos planos da janela com
  `pessimistic_write` em ordem crescente de `weekStart` e depois as sessões desses planos com
  `pessimistic_write` em ordem de `planId`/`dayOrder`, sempre escopadas por `userId`, aplica o corte e
  salva sessões e planos. A semana-base não é alterada nem travada pela operação de escrita.
- **Prévia e aplicação.** `HealthGuidanceService.buildProgressionFreezeProposal` recebe a base pelo
  plano da semana do relato, chama a prévia do `TrainingPlansService` e monta a proposta; sem semana na
  janela, devolve a rejeição `NO_FUTURE_WEEK`. Em `decideProposal`, aplicar `progression_freeze` resolve
  a mesma base do estado atual, chama `freezeProgression` e só no sucesso anexa a decisão `applied`; a
  exceção `BadRequestException({ code: 'NO_FUTURE_WEEK', message })` sobe e desfaz a transação do
  relato, sem decisão. Rejeitar não chama a operação de plano. O status do relato permanece
  `guidance`. A proposta é uma prévia: se o plano da semana do relato mudar entre a geração e o apply,
  a aplicação usa a base recalculada do estado atual, sem gravar a base na proposta.
- **Contrato da proposta e parser.** O modelo só declara a intenção
  `{"kind":"progression_freeze","reason":"motivo curto"}`; o servidor calcula `before`/`changes` e a
  chave, e o parser descarta `session`, dia, distância, pace, semanas ou volumes enviados pelo modelo.
  O tipo só é aceito no relato em `guidance`, no máximo uma vez por resposta (a segunda é `MALFORMED`
  com mensagem própria), dentro do limite existente de 5; o balanço semanal continua recusando os
  tipos novos. `ProposalRejectionCode` ganha `NO_FUTURE_WEEK` e o contexto de validação ganha
  `allowProgressionFreeze`.
- **Frontend da proposta.** `ProposalCard` passa a aceitar `before`/`changes` de sessão ou de semanas:
  em `progression_freeze` mostra o título de proposta de congelamento da progressão, a cópia de que as
  duas semanas seguintes ficam limitadas ao volume da semana do relato sem apagar sessões, uma linha
  por semana com `weekStart` em pt-BR e o volume antes `→` depois do servidor (já com os pisos), além
  do motivo e dos estados/ações atuais. Como a proposta do relato tem `key`/`reportId`, aplicar e
  rejeitar usam o endpoint de decisão existente, sem passar pela edição de sessão.
- **Selo no plano.** O tipo `TrainingPlan` recebe `frozenAt`/`frozenReason`; a página do plano exibe na
  semana com `frozenAt` o selo "Progressão congelada" com o motivo de `frozenReason`, sem nova consulta
  e sem alterar a edição de sessão, o alerta de orientação ou o balanço. Nenhuma página, item de
  sidebar ou rota nova.
- **Sem migration nem seed.** As duas colunas entram no `TrainingPlan` e dependem de `synchronize` em
  desenvolvimento; o cenário de produção continua com a lacuna de migrations do `LLD §20`.

## Arquivos e interfaces

- `veltra-backend/src/training-plans/entities/training-plan.entity.ts`: colunas `frozenAt?: Date | null`
  e `frozenReason?: string | null` (`timestamptz`/`varchar`, nullable).
- `veltra-backend/src/training-plans/volume-adjustment.service.ts`: expõe a função pura de piso
  (`sessionDistanceFloorMeters(type, plannedDistance): number`, nome a confirmar na implementação);
  `floorFor` passa a delegar para ela, sem mudar o resultado do ajuste por excesso.
- `veltra-backend/src/training-plans/progression-freeze.ts` (novo): cálculo puro de uma semana
  congelada — `computeProgressionFreezeWeek(sessions, baselineMeters)` devolvendo distâncias finais por
  sessão e volumes antes/depois; reutiliza o piso compartilhado e não corta `race`, mas a inclui no
  volume da semana.
- `veltra-backend/src/training-plans/training-plans.service.ts`: novos
  `getWeekVolumeBaseline(userId, weekStart): Promise<number | null>`,
  `previewProgressionFreeze(userId, baselineWeeklyKm, weeks = 2): Promise<ProgressionFreezePreview | null>`
  e `freezeProgression(userId, baselineWeeklyKm, weeks = 2): Promise<ProgressionFreezeResult>`, com os
  tipos `ProgressionFreezeWeek` (`{ weekStart, plannedKm }`) e `ProgressionFreezePreview`
  (`{ before: { weeks }, changes: { weeks } }`); `freezeProgression` lança
  `BadRequestException({ code: 'NO_FUTURE_WEEK', message })` sem semana na janela.
- `veltra-backend/src/ai/ai.service.ts`: `CoachProposal.kind` ganha `'progression_freeze'`;
  `parseProposalItem`/`parseProposalItems` aceitam a intenção quando permitida e descartam campos
  escolhidos pelo modelo; o parser do balanço semanal continua sem os tipos de orientação.
- `veltra-backend/src/coach/proposal-validation.service.ts`: `ProposalRejectionCode` ganha
  `NO_FUTURE_WEEK`; `ProposalValidationContext` ganha `allowProgressionFreeze?: boolean`;
  `ValidatedProposal` passa a aceitar `before`/`changes` de sessão ou `{ weeks }` e `sessionId`/`planId`
  opcionais; `validateProposals` trata `progression_freeze` com contexto, limite de uma por resposta e
  delegação a `HealthGuidanceService.buildProgressionFreezeProposal`.
- `veltra-backend/src/health-guidance/guidance-proposal.ts`: `GuidanceProposalKind = 'session_change' |
  'return_session' | 'progression_freeze'`; `buildGuidanceProposalKey` aceita `weeks` para o
  congelamento e `decorateGuidanceProposals` preserva `kind` e os campos de semana sem `sessionId`.
- `veltra-backend/src/health-guidance/health-guidance.service.ts`: novo
  `buildProgressionFreezeProposal(userId, reason, reportCreatedAt?): Promise<ProgressionFreezeProposalResult>`
  (mesma forma de resultado/`rejection` da sessão de retorno) usando a base do plano da semana do
  relato; em `decideProposal`, ramo `progression_freeze` resolve a base e chama
  `TrainingPlansService.freezeProgression`.
- `veltra-backend/src/health-guidance/health-guidance-prompt.ts`: o bloco de cuidado leve e a
  retentativa descrevem `progression_freeze` como intenção sem campos de sessão; a instrução de
  follow-up continua permitindo só `session_change`.
- `veltra-backend/src/coach/coach.service.ts`: calcula `allowProgressionFreeze` (relato em `guidance`),
  repassa ao contexto de validação e à retentativa, e inclui a instrução de formato de
  `progression_freeze` no prompt/retry do relato.
- `veltra-frontend/src/lib/api/types.ts`: `TrainingPlan` ganha `frozenAt?`/`frozenReason?`;
  `CoachProposal`/`GuidanceProposal`/`GuidanceDecision` usam a união de `before`/`changes` de sessão e
  `{ weeks: { weekStart, plannedKm }[] }`; `GuidanceProposalKind` ganha `progression_freeze`;
  `CoachRejectionCode` ganha `NO_FUTURE_WEEK`.
- `veltra-frontend/src/components/ui/proposal-card.tsx`: props `before`/`changes` na união; em
  `progression_freeze` renderiza as linhas por semana (data em pt-BR, volume antes/depois em km), a
  cópia do congelamento e o motivo, mantendo os estados e ações atuais.
- `veltra-frontend/src/app/(authenticated)/coach/chat/page.tsx`: trata `sessionId`/`planId` opcionais
  nos caminhos não orientados e mantém o uso de `key`/`reportId` nas propostas do relato; passa
  `kind`/`before`/`changes` ao `ProposalCard`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: selo "Progressão congelada" com
  `frozenReason` na semana cujo plano tem `frozenAt`, com o ícone e os tokens do design system.

## Testes existentes que mudam

- `veltra-backend/src/training-plans/training-plans.service.spec.ts`: ganha um dublê de transação com
  vários planos/sessões e trava; entram os casos de prévia, corte proporcional, `race` preservada,
  pisos, idempotência, escopo/semana atual, `plannedWeeklyKm`/`frozenAt`/`frozenReason` e
  `NO_FUTURE_WEEK`. Os casos de edição de sessão e de leitura continuam iguais.
- `veltra-backend/src/training-plans/volume-adjustment.service.spec.ts`: os casos existentes continuam
  iguais; a extração do piso não muda o comportamento.
- `veltra-backend/src/health-guidance/health-guidance.service.spec.ts`: o dublê de
  `TrainingPlansService` ganha `getWeekVolumeBaseline`, `previewProgressionFreeze` e `freezeProgression`;
  entram os casos de proposta/prévia, `NO_FUTURE_WEEK`, aplicação com decisão `applied` e recusa sem
  decisão. Os casos de T01–T05 continuam iguais.
- `veltra-backend/src/coach/proposal-validation.service.spec.ts`: o dublê de `HealthGuidanceService`
  ganha `buildProgressionFreezeProposal`; o caso de rejeição do resolvedor passa a incluir
  `NO_FUTURE_WEEK`; entram os casos de permissão por contexto, limite de uma por resposta e rejeição
  propagada. Os casos de `session_change` e `return_session` não mudam.
- `veltra-backend/src/coach/coach.service.spec.ts`: o dublê de `HealthGuidanceService` ganha
  `buildProgressionFreezeProposal`; entram os casos de exposição com `kind`/`key`/`reportId`,
  instrução no prompt/retentativa e descarte fora de `guidance`/no follow-up. Os casos existentes
  mantêm o resultado.
- `veltra-backend/src/ai/ai.service.spec.ts`: ganha o caso do parser de `progression_freeze` e o caso
  do balanço semanal recusando o tipo; os casos de `return_session` e de proposta de sessão não mudam.

## Mudança de dados

As duas colunas novas (`training_plans.frozenAt` e `training_plans.frozenReason`) já estão previstas no
LLD §4.1 e passam a existir pelo mapeamento da entidade com `synchronize` em desenvolvimento. Não há
seed, backfill nem migration versionada; a lacuna de produção do `LLD §20` continua.

## Documentos atualizados

- `docs/features/06-health-guidance-alerts/spec.md`, §2.5 "Congelar é limitar as duas semanas seguintes
  ao volume atual": registra que `race` fica fora do corte proporcional mas continua no volume da
  semana/base, que a janela cobre as semanas existentes da próxima semana em diante até 2, que a base
  é recalculada no apply e que ausência de plano/base não positiva devolve `NO_FUTURE_WEEK`.
- `docs/features/06-health-guidance-alerts/tasks/06-progression-freeze/task.md`, CA2: acrescenta que
  `race` é preservada do corte proporcional (e continua no volume da semana).
- `docs/lld.md`, §8.13 "Congelamento da progressão (F06, planejado)": registra a seleção da janela de
  1–2 semanas existentes, a base recalculada na aplicação, a marcação de todos os planos da janela, a
  exceção de `race` no corte, a idempotência sem corte abaixo da base e a recusa `NO_FUTURE_WEEK` sem
  plano na semana do relato ou base não positiva.
- `docs/lld.md`, §20 "Lacunas e cuidados conhecidos": registra que o congelamento preserva `race` e
  recalcula a base no apply.
