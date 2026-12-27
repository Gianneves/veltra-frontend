# Spec — Body measurements

> **Status:** pronto
> **Funcionalidade:** `F13`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir as **Medidas corporais** no **Perfil do atleta** — consentimento próprio, registro por
data com peso, altura e circunferências, último valor de cada medida, histórico, edição, exclusão
e revogação com apagamento — e entregar as medidas atuais e o histórico recente ao coach no chat e
no **Balanço semanal**, como contexto para comentários e **Propostas** pelos mecanismos
existentes.

O que o atleta percebe está no [PRD](./prd.md) §3 e §5; este documento diz como construir. As
medidas não alteram o **Plano**, a **Política de idade**, o **Alerta de saúde**, o **Analytics
semanal** nem a **Aderência**, e não há regra automática por peso ou IMC (`LLD §13` — Health,
`§14` — Analytics, `§10` — Insights e aderência). A funcionalidade reaproveita o **Perfil do
atleta**, o chat do coach e o **Balanço semanal** existentes (`LLD §5.5`, `§11.3`, `§11.9`,
`§17.6`).

---

## 2. Decisões de implementação

### 2.1 Módulo dedicado com consentimento próprio e revogação transacional

As Medidas corporais vivem em um módulo `body-measurements` próprio, com entidade
`body_measurements` e uma coluna de consentimento em `users`
(`users.bodyMeasurementsConsentAt`, separada de `healthConsentAt`). O consentimento é aceito por
rota própria e revogado por rota própria; revogar apaga todas as medidas do atleta e limpa o
consentimento na mesma transação.

A separação é decisão de escopo e de domínio: o consentimento de medidas não é o consentimento de
saúde e não pode ser alterado por `PATCH /users/me`; a revogação é uma operação transacional sobre
duas tabelas, que o módulo dedicado mantém coesa sem criar ciclo com `UsersModule` (`LLD §5.5 —
UsersService / UsersController`, `§19.1 — Novo endpoint autenticado`, `§19.2 — Nova entidade`).
O contrato de `/users/me` existente não ganha campos novos.

Rotas autenticadas, resolvidas por `AuthSessionService.resolveUserId(req)` e escopadas por usuário:

- `GET /body-measurements` — devolve consentimento, último valor de cada medida e histórico;
- `PUT /body-measurements/:date` — cria ou substitui o registro da data;
- `DELETE /body-measurements/:date` — exclui o registro da data;
- `POST /body-measurements/consent` — aceita o **Consentimento de medidas corporais**;
- `DELETE /body-measurements/consent` — revoga o consentimento e apaga todas as medidas.

Origem: PRD §3 fluxos 1, 4 e 5, §5 critérios 2, 6, 7 e 12; `LLD §5.5`; `LLD §19.1`;
`LLD §19.2`; HLD §9, itens 1, 2, 9 e 10.

### 2.2 Uma data, um registro, com substituição completa e servidor validando

Cada atleta tem no máximo um registro de Medidas corporais por data (`userId + date` únicos). O
`PUT /body-measurements/:date` grava **o conjunto completo da data**: campo omitido ou `null` é
limpo, então é obrigatório que ao menos um dos seis valores informados seja número finito e
positivo. A gravação é um upsert por `(userId, date)`, preservando o `id` quando a data já existe;
o índice único impede duplicação em concorrência.

Validações no servidor (e tipos no DTO):

- `date` no formato `YYYY-MM-DD`, data de calendário real e não futura no calendário local do
  servidor; data inválida ou futura → `400 INVALID_MEASUREMENT_DATE`;
- cada valor informado é número finito e maior que zero; valor não numérico ou não positivo é
  rejeitado pelo DTO (`400`);
- sem nenhum valor preenchido (ou todos `null`) → `400 EMPTY_BODY_MEASUREMENTS` sem gravar;
- `PUT` e `DELETE` de medida sem consentimento aceito → `400 CONSENT_REQUIRED`, sem gravar nem
  alterar;
- `DELETE` de data sem registro do próprio atleta → `404 BODY_MEASUREMENT_NOT_FOUND`, sem revelar
  registro de outro atleta.

O corpo do `PUT` aceita `weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm` e `thighCm` em suas
unidades respectivas (kg e cm), e a resposta segue a visão descrita em §5.1. As regras de erro
seguem `LLD §2 — Convenções transversais` (`BadRequestException({ code, message })`).

Origem: PRD §3 fluxo 2, §5 critérios 3 e 4; `LLD §2`; `LLD §19.1`.

### 2.3 Último valor e histórico são calculados na leitura

O último valor de cada medida é o registro mais recente **daquela medida** — campos diferentes
podem ter datas diferentes — e o histórico é a lista de registros ordenada da data mais recente
para a mais antiga. Nada de último valor ou soma é persistido: a cada leitura ou mutação, o
serviço calcula as duas visões a partir dos registros do atleta, então excluir um registro ou
revogar o consentimento recalcula o último valor e o histórico sem resíduo (`LLD §4.2 —
Observações de modelagem` para a mesma opção de derivar na leitura).

Origem: PRD §3 fluxos 3 e 4, §5 critérios 5 e 6.

### 2.4 O coach recebe um snapshot bounded: atual + últimos 20 registros

Chat e **Balanço semanal** recebem o mesmo snapshot do atleta, montado por um único ponto do
serviço de medidas, somente quando há consentimento aceito e ao menos um registro:

- **atual**: último valor de cada uma das seis medidas, com a data de cada valor;
- **histórico**: os 20 registros mais recentes, por data decrescente, cada um com a data e as seis
  chaves (nulas quando ausentes).

O limite de 20 registros existe para manter o contexto sob controle e será registrado em
`LLD §11.1 — Limites` (limite novo desta funcionalidade); o último valor por medida continua
calculado sobre o histórico inteiro. Sem consentimento ou sem registros, o snapshot é ausente e
nenhum bloco de medidas entra no contexto.

O chat (`buildContext`, compartilhado por `POST /coach/chat` e `POST /coach/chat/stream`) passa a
incluir o bloco de Medidas corporais no contexto do sistema/atleta, com as regras de prompt
próprias descritas em §2.5 (`LLD §11.3 — Contexto enviado à IA`, `§11.4 — Prompt do sistema`). O
**Balanço semanal** ganha `bodyMeasurements` no contexto e no hash de insumo
(`LLD §11.9 — Balanço semanal`): o hash cobre exatamente o snapshot enviado (atual + últimos 20),
não o histórico além dos 20; mudar uma medida muda o hash e faz uma revisão `partial` ser regerada
na próxima leitura, respeitando o hash e a trava de 60 s existentes. Revisão `final` continua
congelada, como qualquer outra revisão final.

As medidas não são entrada de nenhum outro fluxo — não alteram a geração do plano, a **Avaliação
do coach**, o **Insight**, a **Calibração do plano**, a **Política de idade**, o **Alerta de
saúde**, o **Analytics semanal**, a **Aderência** nem as Conquistas (`LLD §13`, `§14`, `§10`,
`§15`, `§8.11`). Nenhum estado ou cálculo de plano usa peso, altura ou circunferência.

Origem: PRD §3 fluxos 6 e 7, §5 critérios 9, 10 e 11; `LLD §11.1`, `§11.3`, `§11.9`,
`§12 — AI service`, `§12.1 — Roteamento de modelos`; HLD §9, item 7; ADR-0002.

### 2.5 Regra de prompt própria, sem tarefa nova de IA

As chamadas de IA continuam sendo as existentes (`coach_reply` e `weekly_review`): não há tarefa,
tier, timeout, teto de tokens, fornecedor nem porta nova (`LLD §12`, `§12.1`, `§19.4 — Nova regra
de IA`). O que muda é o texto de sistema dos dois prompts, que recebe uma regra compartilhada
(`BODY_MEASUREMENTS_RULES`) com o mínimo:

- usar somente as medidas informadas no contexto, sem inventar valores, estimar composição
  corporal ou completar campos ausentes;
- não classificar o atleta por peso, IMC ou medidas e não inferir ou diagnosticar condição de
  saúde; não prescrever tratamento ou dieta; diante de menção a saúde ou mudança corporal, ser
  cauteloso e recomendar acompanhamento profissional quando fizer sentido;
- pode comentar as medidas em texto e usá-las como contexto para **Propostas**, sempre pelos
  mecanismos existentes de proposta, validação no servidor e decisão do atleta; as medidas
  sozinhas não alteram o **Plano**, a **Política de idade**, o **Alerta de saúde**, o **Analytics
  semanal** nem a **Aderência**, e o coach nunca afirma que alterou o plano.

O `CoachService` e o `WeeklyReviewsService` leem o snapshot pelo serviço de medidas injetado
(`BodyMeasurementsModule` exporta o serviço; `CoachModule` e `WeeklyReviewsModule` o importam).
O `CoachUpdatesService` não muda: a versão do Balanço segue o que está visível (leitura, métricas,
propostas e nota de atividade atrasada), e um novo texto gerado por mudança de medida só reacende
o indicador se o conteúdo visível mudar (`LLD §11.13 — Novidade do coach e atalho flutuante`).

Origem: PRD §3 fluxos 6–8, §5 critérios 9–11; `LLD §11.4`, `§11.9`, `§12`, `§12.1`, `§19.4`;
HLD §9, item 7; ADR-0002.

### 2.6 A área vive no Perfil do atleta e trata todos os estados

A área **Medidas corporais** é um componente reutilizável em `src/components/ui` montado na página
`/profile` existente, sem página nova, item de sidebar, Server Action, WebSocket ou SSE
(`LLD §17.1 — App Router`, `§19.3 — Nova página no frontend` não se aplica a rota nova; o molde
de componente do design system se aplica). O componente busca a visão em `useEffect` com flag
`active`, trata carregamento, erro com "Tentar novamente", estado sem consentimento, estado vazio
e feedback de sucesso em pt-BR, e usa os tokens e componentes do design system
(`LLD §17.5 — Design system`, `docs/design-system.md`).

A confirmação de exclusão e de revogação usa o `alert-dialog` existente, com os textos de
referência do PRD §5. Exclusão e revogação só acontecem depois da confirmação. Falha ao salvar
mantém os valores preenchidos no formulário e exibe a mensagem do servidor em pt-BR (ou fallback
fixo), permitindo tentar de novo; falha ao carregar a área é isolada do restante do Perfil (o
perfil e a política de idade continuam utilizáveis).

O client HTTP ganha `src/lib/api/body-measurements.ts`, com métodos que propagam `ApiError` (como
`calibrations.ts`), e os tipos ficam em `src/lib/api/types.ts` (`LLD §17.3 — Client HTTP`). A
renderização de datas e números reutiliza `src/lib/format.ts`, incluindo os helpers de data de
calendário local para não deslocar o dia em fusos negativos.

Origem: PRD §3 fluxos 1–5 e 8, §5 critérios 1, 2, 6, 7 e 13; `LLD §17.1`, `§17.3`, `§17.5`,
`§17.6`; `docs/design-system.md`.

### 2.7 Escopo e privacidade no servidor

Toda leitura e escrita filtra por `userId`; `PUT`/`DELETE` de medida de outro atleta não alcança o
registro e `DELETE` responde como inexistente. O consentimento é exigido no servidor, não só na
tela: sem `bodyMeasurementsConsentAt`, `GET` devolve a visão sem dados e mutações de medida são
recusadas. Valores de medidas não são registrados em log (`LLD §19.2`, item 5, para coluna
sensível). A revogação apaga os registros de medidas e o instante do consentimento; não apaga
conversas do coach nem o texto de balanços já gerados, porque o PRD §3 fluxo 5 e §5 critério 7
limitam o apagamento às Medidas corporais do atleta.

Origem: PRD §3 fluxo 5 e 9, §5 critérios 7 e 12; `LLD §2`; `LLD §19.1`, `§19.2`; HLD §9, itens
1 e 2.

### 2.8 Pontos de teste confirmados

Um único ponto novo no backend — `BodyMeasurementsService` em
`src/body-measurements/body-measurements.service.spec.ts` — e asserções acrescentadas aos pontos
existentes de `CoachService`, `WeeklyReviewContext` e `WeeklyReviewsService`. Controller fino sem
spec próprio; frontend sem runner novo, com `npx tsc --noEmit` e roteiro manual (`LLD §18.3 —
Testes existentes`; `.opencode/rules/tests.md`).

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `users/entities/user.entity.ts` | existe | Nova coluna `bodyMeasurementsConsentAt` (timestamptz nullable) | `§4.1`, `§4.2` |
| `body-measurements/entities/body-measurement.entity.ts` | planejada | Nova entidade `body_measurements`, UUID v7 em `@BeforeInsert`, único `(userId, date)` | `§4.1`, `§19.2` |
| `body-measurements/body-measurements.service.ts` | planejada | Consentimento (aceitar/revogar transacional), CRUD por data, validação de data/valores, último valor/histórico, snapshot atual + últimos 20, escopo por usuário | `§2`, `§19.1`, `§19.2` |
| `body-measurements/body-measurements-context.ts` | planejada | Helper puro do snapshot de contexto e constante compartilhada de regras de prompt | `§11.3`, `§11.4`, `§11.9`, `§19.4` |
| `body-measurements/body-measurements.controller.ts` e DTOs | planejada | Rotas da §5.1, DTO com `class-validator` e validação de data no serviço | `§19.1` |
| `body-measurements/body-measurements.module.ts` | planejada | Registra `BodyMeasurement` e `User`, importa `SessionModule`, exporta o serviço | `§3.2`, `§19.1` |
| `body-measurements/body-measurements.service.spec.ts` | planejada | Único ponto de teste novo | `§18` |
| `app.module.ts` | existe | Importa `BodyMeasurementsModule` | `§3.2` |
| `coach/coach.service.ts` | existe | Injeta o serviço de medidas; inclui o snapshot no `buildContext` e a regra de prompt no texto de sistema | `§11.3`, `§11.4` |
| `coach/coach.module.ts` | existe | Importa `BodyMeasurementsModule` | `§3.2` |
| `coach/coach.service.spec.ts` | existe | Asserções de contexto com/sem medidas e da regra de prompt | `§18` |
| `weekly-reviews/weekly-review-context.ts` | existe | `bodyMeasurements` no contexto e no hash de insumo; helpers puros de snapshot | `§11.9` |
| `weekly-reviews/weekly-reviews.service.ts` | existe | Coleta o snapshot, passa ao contexto e ao hash; nenhuma nova tarefa de IA | `§11.9` |
| `weekly-reviews/weekly-reviews.module.ts` | existe | Importa `BodyMeasurementsModule` | `§3.2` |
| `weekly-reviews/weekly-review-context.spec.ts` e `weekly-reviews.service.spec.ts` | existem | Asserções de contexto/hash/snapshot e regeração de `partial` | `§18` |
| `ai/ai.service.ts` | existe | Inclui a regra de prompt no texto de sistema de `generateWeeklyReview`; tarefa, tier, timeout e teto não mudam | `§12`, `§12.1`, `§19.4` |
| `training-plans/`, `health/`, `analytics/`, `achievements/`, `insights/`, `health-guidance/`, `goals/`, `coach/proposal-validation.service.ts` | existem | Sem mudança: não leem Medidas corporais nem alteram regras por causa delas | `§8`, `§10`, `§11.7`, `§13`, `§14`, `§15` |

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/lib/api/body-measurements.ts` | planejada | `getBodyMeasurements`, `saveBodyMeasurement`, `deleteBodyMeasurement`, `acceptBodyMeasurementsConsent`, `revokeBodyMeasurementsConsent`, propagando `ApiError` | `§17.3` |
| `src/lib/api/types.ts` | existe | Tipos da visão, dos valores, do último valor e do histórico | `§17.3` |
| `src/components/ui/body-measurements-card.tsx` | planejada | Área completa: consentimento, formulário por data, último valor, histórico, edição, exclusão e revogação com confirmações | `§17.5`, `§17.6` |
| `src/app/(authenticated)/profile/page.tsx` | existe | Monta a área **Medidas corporais** sem alterar os cartões existentes; carregamento/erro da área são independentes | `§17.6` |
| `src/components/ui/alert-dialog.tsx` | existe | Reutilizado nas confirmações de exclusão e revogação | `§17.5` |
| `src/lib/format.ts` | existe | Reutilizado para formatar números e datas de calendário local | `§17.5` |

Nenhuma página nova, item de sidebar, Server Action, WebSocket ou SSE. O frontend continua sem
runner de testes (`LLD §18.3`).

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`. A entidade
nova segue `LLD §19.2 — Nova entidade`; não há migration versionada nesta entrega (ver §4.3).

### 4.1 `users`

| Coluna | Tipo | Observação |
|---|---|---|
| `bodyMeasurementsConsentAt` | timestamptz nullable | Instante em que o atleta aceitou o Consentimento de medidas corporais; nulo = não consentido. Separado de `healthConsentAt`. |

### 4.2 `body_measurements` (nova)

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `goals.userId` e `weekly_reviews.userId`). |
| `date` | date | Data do registro no calendário local, `YYYY-MM-DD`. |
| `weightKg` | double precision nullable | Peso em kg. |
| `heightCm` | double precision nullable | Altura em cm. |
| `waistCm` | double precision nullable | Cintura em cm. |
| `hipCm` | double precision nullable | Quadril em cm. |
| `armCm` | double precision nullable | Braço em cm. |
| `thighCm` | double precision nullable | Coxa em cm. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `(userId, date)` (garante um registro por data e serve às leituras por atleta);
não há índice separado em `userId` porque o único já cobre o prefixo. Sem `CHECK`: a positividade e
o “pelo menos um valor” são validados no serviço/DTO. Uma linha sempre tem ao menos um dos seis
valores preenchido.

### 4.3 Sem migration versionada

Nenhuma mudança de schema tem migration versionada nesta entrega; desenvolvimento continua
dependendo de `DB_SYNCHRONIZE` e produção continua bloqueada pela lacuna de migrations do
`LLD §20 — Lacunas e cuidados conhecidos`. A funcionalidade convive com a lacuna, não a resolve.

---

## 5. Interfaces

Todas as rotas são autenticadas, resolvem o usuário por `AuthSessionService.resolveUserId(req)` e
escopam por usuário; entram no `HLD §8 — Superfície da API` e seguem `LLD §19.1 — Novo endpoint
autenticado`. Não há evento WebSocket, SSE, Server Action nem integração externa nova.

### 5.1 Rotas de Medidas corporais

| Rota | Corpo/param | Resposta | Regras |
|---|---|---|---|
| `GET /body-measurements` | — | `BodyMeasurementsView` | Sem consentimento devolve `{ consent: false, latest: todos nulos, measurements: [] }`, sem expor dados. Com consentimento devolve o último valor por medida e o histórico ordenado por `date` decrescente. |
| `PUT /body-measurements/:date` | `{ weightKg?, heightCm?, waistCm?, hipCm?, armCm?, thighCm? }` (cada um número positivo ou `null`; omitido = limpo) | `BodyMeasurementsView` | Exige consentimento; data `YYYY-MM-DD` real não futura; pelo menos um valor positivo. Cria ou substitui o registro da data preservando o `id`. |
| `DELETE /body-measurements/:date` | — | `BodyMeasurementsView` | Exige consentimento; data válida; remove o registro do próprio atleta ou `404 BODY_MEASUREMENT_NOT_FOUND`. |
| `POST /body-measurements/consent` | — | `BodyMeasurementsView` | Aceita o consentimento; idempotente (se já aceito, mantém o instante). Não cria medida. |
| `DELETE /body-measurements/consent` | — | `BodyMeasurementsView` | Revoga em transação: limpa `bodyMeasurementsConsentAt` e apaga todas as medidas do atleta; idempotente. |

Forma da visão (`BodyMeasurementsView`):

```json
{
  "consent": true,
  "latest": {
    "weightKg": { "value": 72.5, "date": "2026-12-01" },
    "heightCm": null,
    "waistCm": { "value": 80, "date": "2026-12-01" },
    "hipCm": null,
    "armCm": null,
    "thighCm": null
  },
  "measurements": [
    {
      "id": "uuid",
      "date": "2026-12-01",
      "weightKg": 72.5,
      "heightCm": null,
      "waistCm": 80,
      "hipCm": null,
      "armCm": null,
      "thighCm": null
    }
  ]
}
```

`latest` sempre traz as seis chaves; cada uma é `{ value, date }` ou `null`. Sem registros, todas
são `null` e `measurements` é `[]`. Toda mutação bem-sucedida devolve a visão recalculada.

Erros de regra (todos com mensagem em pt-BR):

| Código | Status | Quando |
|---|---|---|
| `CONSENT_REQUIRED` | 400 | `PUT` ou `DELETE` de medida sem Consentimento de medidas corporais aceito. |
| `INVALID_MEASUREMENT_DATE` | 400 | `date` fora de `YYYY-MM-DD`, data inexistente no calendário ou futura. |
| `EMPTY_BODY_MEASUREMENTS` | 400 | `PUT` sem nenhum valor preenchido. |
| `BODY_MEASUREMENT_NOT_FOUND` | 404 | `DELETE` de data sem registro do próprio atleta. |

Valor não numérico ou não positivo é rejeitado pelo DTO antes do serviço (`400`). `GET`,
`POST /consent` e `DELETE /consent` não têm erro de regra além da sessão; revogar sem consentimento
é idempotente.

### 5.2 Snapshot interno para o coach

O serviço expõe um snapshot (não é rota pública) usado pelo `CoachService` e pelo
`WeeklyReviewsService`:

```json
{
  "current": {
    "weightKg": { "value": 72.5, "date": "2026-12-01" },
    "heightCm": null,
    "waistCm": { "value": 80, "date": "2026-12-01" },
    "hipCm": null,
    "armCm": null,
    "thighCm": null
  },
  "history": [
    {
      "date": "2026-12-01",
      "weightKg": 72.5,
      "heightCm": null,
      "waistCm": 80,
      "hipCm": null,
      "armCm": null,
      "thighCm": null
    }
  ]
}
```

`history` traz no máximo 20 registros, ordenados por `date` decrescente. Sem consentimento ou sem
registros, o snapshot é `null` (nada entra no contexto nem no hash). O chat serializa o snapshot
em um bloco identificado de Medidas corporais no contexto; o Balanço semanal o recebe como
`bodyMeasurements` no `WeeklyReviewContextInput` e no `WeeklyReviewHashInput` (`LLD §11.3`,
`§11.9`). Nenhum campo novo é devolvido por rotas existentes.

### 5.3 Client HTTP

`src/lib/api/body-measurements.ts` usa `api.get`, `api.put`, `api.post`, `api.del` do client
existente (`LLD §17.3`) com os caminhos acima. As funções devolvem `BodyMeasurementsView` e
propagam `ApiError` sem engolir erro; o componente da área decide o estado de erro e a mensagem em
pt-BR (servidor quando houver, fallback fixo quando não).

---

## 6. Estados e regras

### 6.1 Ciclo do consentimento

```mermaid
stateDiagram-v2
  [*] --> SemConsentimento
  SemConsentimento --> ComConsentimento: POST /body-measurements/consent
  ComConsentimento --> SemConsentimento: DELETE /body-measurements/consent (apaga todas as medidas)
```

- **Sem consentimento**: `GET` devolve `consent: false`, `latest` todo nulo e `measurements: []`;
  `PUT`/`DELETE` de medida devolvem `400 CONSENT_REQUIRED`; a área explica a finalidade e oferece
  aceitar, sem exibir formulário.
- **Com consentimento**: o formulário, o último valor e o histórico ficam disponíveis; sem
  registros, a área mostra o estado vazio do PRD. Aceitar de novo é idempotente e não zera medidas.
- **Revogação**: depois da confirmação, limpa o consentimento e apaga todas as medidas do atleta
  na mesma transação; falha em qualquer passo aborta tudo (consentimento e medidas continuam
  consistentes). Revogar já revogado devolve `consent: false` e lista vazia.

### 6.2 Ciclo do registro por data

- **Criar**: `PUT` com data sem registro e ao menos um valor positivo cria o registro; a resposta
  atualiza último valor e histórico.
- **Substituir**: `PUT` numa data existente substitui o conjunto completo dos seis campos no mesmo
  `id`; campo omitido ou `null` é limpo. Se a substituição deixar os seis vazios, é recusada com
  `EMPTY_BODY_MEASUREMENTS` sem alterar o registro anterior.
- **Excluir**: `DELETE` remove o registro da data; a resposta recalcula último valor (que pode
  voltar a apontar para uma data anterior ou ficar nulo) e histórico. Data sem registro do próprio
  atleta devolve `404 BODY_MEASUREMENT_NOT_FOUND`.
- **Revogar**: remove todos os registros do atleta junto com o consentimento.
- **Último valor**: calculado por campo sobre todos os registros do atleta; campos de datas
  diferentes não se misturam na mesma linha de histórico, mas compõem o mesmo `latest`.
- **Escopo**: toda query filtra por `userId`; registro de outro atleta não aparece, não é editado
  nem excluído por esta conta.

### 6.3 Contexto do coach e do Balanço semanal

- **Chat**: `buildContext` inclui o bloco de Medidas corporais (snapshot atual + últimos 20)
  quando existe; o texto de sistema inclui `BODY_MEASUREMENTS_RULES`. `POST /coach/chat` e
  `POST /coach/chat/stream` compartilham o mesmo contexto e as mesmas regras.
- **Balanço semanal**: o `collectInput` inclui o snapshot; `buildWeeklyReviewContext` ganha
  `bodyMeasurements`; `buildWeeklyReviewInputHash` inclui exatamente o snapshot enviado. Mudar
  uma medida muda o hash e faz uma revisão `partial` ser regerada na próxima leitura, sob a trava
  `weekly-review:attempt:<planId>`; revisão `final` não é regerada (`LLD §11.9`).
- **Propostas**: continuam sendo as mesmas do chat e do balanço, validadas por
  `ProposalValidationService` (`LLD §11.7`) e aplicadas só por ação do atleta (`LLD §8.8`); as
  medidas são contexto, não um novo tipo de proposta nem uma regra automática (`ADR-0002`).
- **Fora do escopo de dados**: medir ou alterar medidas não dispara geração de plano, não muda
  idade/política, alertas de saúde, analytics, aderência, conquistas nem insights; nenhum desses
  módulos lê a tabela de medidas.
- **Sem IA nova**: nenhuma tarefa, tier, timeout, teto de tokens, fornecedor ou porta é criada
  (`LLD §12`, `§12.1`); o custo do chat e do balanço não ganha chamada nova por mensagem além das
  existentes.

### 6.4 Interface

- **Carregamento**: enquanto `GET /body-measurements` não responde, a área mostra carregamento em
  pt-BR, sem bloquear o restante do Perfil.
- **Erro de carga**: mensagem em pt-BR e ação "Tentar novamente"; perfil e política de idade
  continuam visíveis.
- **Sem consentimento**: mostra o texto "Você ainda não aceitou o uso das suas medidas
  corporais." e a ação de aceitar; nenhum campo de medida aparece.
- **Com consentimento, sem registros**: mostra "Você ainda não tem medidas corporais registradas."
  junto do formulário.
- **Formulário**: campo de data (`type="date"`, máximo hoje) e os seis campos com os rótulos e
  unidades do PRD §5 ("Peso (kg)", "Altura (cm)", "Cintura (cm)", "Quadril (cm)", "Braço (cm)",
  "Coxa (cm)"); escolher uma data que já tem registro carrega os valores desse registro para
  edição; data sem registro começa vazia; salvar envia o conjunto completo (vazio = `null`).
- **Último valor e histórico**: mostra o último valor de cada medida com sua unidade e o histórico
  por data (mais recente primeiro), com ação de editar e de excluir em cada registro; os números e
  datas são formatados em pt-BR.
- **Excluir registro**: "Excluir registro" abre a confirmação "Excluir as medidas desta data?";
  confirmar chama `DELETE` e atualiza a visão; cancelar não altera nada.
- **Revogar consentimento**: "Revogar consentimento" abre a confirmação "Revogar o consentimento
  apaga todas as suas medidas corporais. Deseja continuar?"; confirmar chama `DELETE` de
  consentimento e a área volta ao estado sem consentimento; cancelar não altera nada.
- **Falha ao salvar**: exibe a mensagem do servidor (ou fallback em pt-BR), mantém os valores
  digitados e permite nova tentativa; nenhum dado é perdido do formulário.
- **Sucesso**: feedback em pt-BR ao salvar, excluir, aceitar e revogar.

### 6.5 Invariantes do HLD §9 tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Toda rota e o snapshot filtram por `userId`; medida, consentimento e histórico de outro atleta não são lidos, alterados nem excluídos |
| 2 — Sessão | Todas as rotas novas usam `AuthSessionService.resolveUserId(req)` |
| 7 — IA não aplica mudanças | Medidas só entram no contexto; propostas seguem validação e ação do atleta; nenhuma regra automática ou escrita de plano por medida (ADR-0002) |
| 9 — Contrato de API | Rotas novas entram no HLD §8 e no LLD; respostas e DTOs seguem o padrão existente |
| 10 — IDs | `body_measurements` usa UUID v7 em `@BeforeInsert` |

As invariantes 3–6 e 8 não são alteradas: nenhuma sessão de plano, dia único, descanso, próximo
treino, semana analítica ou limite por idade muda por causa de Medidas corporais.

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` seguem o
molde da skill `to-tasks`; esta seção registra a decomposição aprovada.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`body-measurements-backend`](./tasks/01-body-measurements-backend/task.md) | Entidade `body_measurements` e coluna `users.bodyMeasurementsConsentAt`, módulo com rotas de consentimento e CRUD por data, validação, último valor/histórico, revogação transacional, escopo por usuário, snapshot atual + últimos 20 e spec único do service | — |
| `02` | [`measurements-coach-context`](./tasks/02-measurements-coach-context/task.md) | Snapshot injetado no contexto do chat e do Balanço semanal (incluindo hash de insumo e regeração de `partial`), regra de prompt sem diagnóstico/classificação, sem tarefa nova de IA, com asserções nos specs existentes de coach e balanço | `01` |
| `03` | [`measurements-profile-ui`](./tasks/03-measurements-profile-ui/task.md) | Client e tipos, área **Medidas corporais** no Perfil com consentimento, formulário por data, último valor, histórico, edição, exclusão e revogação com confirmações, estados de carregamento/vazio/erro/sucesso em pt-BR e roteiro manual | `01` |

**Ondas.** 1: `01`. 2: `02` e `03` em paralelo.

**Decisões compartilhadas.** `01` decide e entrega o contrato das rotas, os códigos de erro, a
entidade/coluna, o snapshot (atual + últimos 20) e o serviço; `02` consome o serviço/snapshot; `03`
consome o contrato HTTP. `02` decide a regra de prompt compartilhada entre chat e balanço; `03`
não depende de `02`.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmados com o usuário: um único ponto novo no backend, sem banco, Redis, OpenAI ou runner de
frontend, e asserções nos pontos existentes dos contextos.

| Ponto | Spec | Prova |
|---|---|---|
| `BodyMeasurementsService` | `src/body-measurements/body-measurements.service.spec.ts` (novo) | Consentimento, revogação transacional, CRUD por data, validações, último valor/histórico, escopo por usuário, erros e snapshot (atual + últimos 20) |
| `CoachService` | `src/coach/coach.service.spec.ts` (existente, atualizado) | Contexto do chat recebe o snapshot quando há consentimento/medidas e omite quando não há; regra de prompt presente; comportamento existente intacto |
| `WeeklyReviewContext` / `WeeklyReviewsService` | `src/weekly-reviews/weekly-review-context.spec.ts` e `src/weekly-reviews/weekly-reviews.service.spec.ts` (existentes, atualizados) | Contexto e hash incluem o snapshot; mudança de medida altera hash e `partial` é regerada; `final` permanece congelada; snapshot ausente não aparece |

Controller novo: sem spec próprio (fino, resolve sessão, valida DTO e delega); verificado por
`npx tsc --noEmit`/`npm run build` e pelo roteiro manual. Frontend: `npx tsc --noEmit` e roteiro
manual; nenhum runner novo (`LLD §18.3`; `.opencode/rules/tests.md`).

### 8.2 Cenários de unidade obrigatórios

**`BodyMeasurementsService`:**

- `GET` sem consentimento devolve `consent: false`, `latest` todo nulo e `measurements: []`, sem
  expor linhas mesmo que existam; aceitar consentimento é idempotente, grava o instante quando
  nulo e não cria medida.
- `PUT`/`DELETE` sem consentimento → `400 CONSENT_REQUIRED`, sem escrita.
- Data inválida, inexistente no calendário ou futura → `400 INVALID_MEASUREMENT_DATE`; data local
  “hoje” é aceita; sem valor → `400 EMPTY_BODY_MEASUREMENTS`; valor não positivo/não finito é
  recusado; valores válidos são gravados nas unidades kg/cm.
- Um registro por `(userId, date)`: criar grava novo `id`; repetir `PUT` na mesma data substitui o
  conjunto no mesmo `id` sem duplicar; campo omitido/`null` é limpo; substituição que zeraria tudo é
  recusada sem alterar o registro anterior.
- `latest` é o último valor de cada campo individualmente (campos de datas diferentes compõem o
  mesmo `latest`) e `measurements` ordena por data decrescente; excluir a data mais recente
  recalcula o último valor para a anterior ou nulo e o histórico sem a linha.
- `DELETE` de data inexistente ou de outro atleta → `404 BODY_MEASUREMENT_NOT_FOUND`, sem tocar no
  registro de outro atleta; toda leitura/escrita filtra por `userId`.
- Revogação limpa `bodyMeasurementsConsentAt` e apaga todos os registros do atleta na mesma
  transação; falha no meio aborta sem limpar consentimento nem apagar parcialmente; revogar de
  novo é idempotente e não afeta outro atleta.
- Snapshot: `null` sem consentimento ou sem registros; com dados, traz `current` (último valor por
  campo, calculado sobre o histórico inteiro) e `history` com no máximo 20 registros mais recentes
  em ordem decrescente, sem vazar outro atleta.

**`CoachService` (asserções acrescentadas):**

- Com snapshot, o contexto enviado contém o bloco de Medidas corporais com `current` e `history`;
  o prompt de sistema contém a regra compartilhada (sem diagnóstico/classificação por peso/IMC e
  sem alterar plano automaticamente).
- Sem snapshot (sem consentimento ou sem registros), o bloco não aparece e o restante do contexto
  e o fluxo de propostas permanecem iguais.
- Nenhuma chamada de IA nova, nenhum campo novo em mensagens/respostas e o chat não grava medidas.

**`WeeklyReviewContext` / `WeeklyReviewsService` (asserções acrescentadas):**

- `buildWeeklyReviewContext` inclui `medidasCorporais` quando o snapshot existe e `null`/ausente
  quando não existe; o hash é estável para o mesmo snapshot e muda quando `current` ou os últimos
  20 mudam; mudar registro fora dos últimos 20 que não altera `current` não muda o hash.
- O service coleta o snapshot no `collectInput`, usa no contexto e no hash; uma revisão `partial`
  é regerada quando o hash muda por medida; uma revisão `final` não é regerada; sem medidas, o
  comportamento existente e o hash dos testes atuais permanecem válidos.

### 8.3 Roteiro manual

Frontend/end-to-end (executado após a implementação; não há runner de frontend):

1. Abrir `/profile` sem consentimento: a área **Medidas corporais** mostra o texto de sem
   consentimento e a ação de aceitar, sem formulário; o restante do Perfil carrega normalmente.
2. Aceitar o consentimento: a área libera o formulário e mostra o estado vazio "Você ainda não tem
   medidas corporais registradas."; recarregar a página mantém o consentimento.
3. Salvar sem nenhum valor ou com data futura: mensagem de erro em pt-BR, nenhum registro criado,
   campos preservados; salvar um valor positivo e data de hoje cria o registro e exibe o último
   valor e o histórico com unidades visíveis.
4. Salvar outra data com campos diferentes: o último valor de cada campo combina os registros
   mais recentes de cada medida e o histórico fica em ordem de data decrescente; escolher uma data
   já registrada carrega os valores para edição e salvar substitui o mesmo registro sem duplicar.
5. Editar um registro limpando um campo: o campo some do registro e o último valor daquela medida
   volta ao registro anterior (ou nulo); excluir um registro pede confirmação "Excluir as medidas
   desta data?" e, confirmado, recalcula último valor e histórico; cancelar não altera nada.
6. Simular falha ao salvar (backend indisponível): a mensagem de erro aparece em pt-BR, os valores
   preenchidos continuam no formulário e a nova tentativa funciona quando o serviço volta.
7. Revogar o consentimento: a confirmação "Revogar o consentimento apaga todas as suas medidas
   corporais. Deseja continuar?" aparece; confirmar apaga todos os registros, a área volta ao
   estado sem consentimento e uma nova aceitação começa vazia; cancelar não altera nada.
8. Em outra conta, abrir `/profile`: nenhuma medida aparece; tentar excluir/editar a data da
   primeira conta pela rota não altera os dados dela; sem consentimento, a rota de medida é
   recusada.
9. No chat do coach, com medidas e consentimento, pedir um comentário sobre as medidas: o coach
   recebe o contexto atual e o histórico com data, comenta em texto e pode propor ajuste variado
   pelos mecanismos existentes, sem diagnóstico/classificação por peso/IMC e sem alterar o Plano
   sozinho; sem medidas/consentimento, não menciona medidas. Alterar uma medida não muda Plano,
   Política de idade, Alertas de saúde, Analytics semanal nem Aderência.
10. No **Balanço semanal**, com uma semana aberta (`partial`), mudar uma medida e reabrir o
    balanço: a revisão é regerada com o contexto novo; uma revisão `final` não muda; a leitura não
    bloqueia na IA e o hash/trava existentes continuam valendo.
11. Verificar os estados de carregamento e erro de carga da área (API lenta/fora): a área mostra
    carregamento/erro com "Tentar novamente" e o restante do Perfil continua utilizável.

### 8.4 Verificação automática

- Backend: `npx jest src/body-measurements/body-measurements.service.spec.ts src/coach/coach.service.spec.ts src/weekly-reviews/weekly-review-context.spec.ts src/weekly-reviews/weekly-reviews.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build`.
- Frontend: `npx tsc --noEmit`.
- As suítes de DI pré-existentes (`auth.service.spec`, `auth.controller.spec`,
  `users.service.spec`) continuam falhando por baseline e não são corrigidas aqui; `insights.service.spec`
  segue passando. Não rodar `next build` no diretório real com o dev server ativo e não iniciar ou
  encerrar servidores/containers sem pedido explícito (`AGENTS.md`).

---

## 9. Riscos e questões em aberto

### 9.1 Riscos e cuidados

- **Dado sensível**: peso, altura e circunferências são dados corporais. O consentimento é exigido
  no servidor, a revogação é transacional, toda query filtra por usuário e nenhum valor é logado.
  Testar o escopo e a revogação impede vazamento entre contas.
- **Tomada de decisão da IA**: a regra de prompt reduz diagnóstico/classificação por peso/IMC, mas
  não há filtro pós-processamento garantindo que o texto nunca faça uma inferência inadequada; o
  produto não cria classificação automática e o atleta continua vendo números sob seu controle.
- **Custo do Balanço semanal**: incluir medidas no hash faz uma revisão `partial` ser regerada na
  próxima leitura depois de cada mudança de medida durante a semana; o hash e a trava de 60 s
  limitam chamadas repetidas e a revisão `final` fica congelada. A lacuna de custo sem orçamento
  por atleta (`LLD §20`) continua existindo.
- **Concorrência em `PUT` da mesma data**: o índice único `(userId, date)` e o upsert evitam
  duplicação; uma corrida entre duas abas termina com um registro único por data.
- **Revogação e conteúdo já gerado**: a revogação apaga medidas e consentimento, não reescreve
  mensagens antigas do chat nem balanços já gerados; uma revisão `partial` aberta é regerada sem
  as medidas pelo hash na próxima leitura, e uma `final` permanece como registro histórico.
- **Sem migration versionada**: entidade e coluna novas dependem de `synchronize` em
  desenvolvimento; produção continua dependente da lacuna de migrations (`LLD §20`). A
  funcionalidade convive com a lacuna, não a resolve.
- **Sem runner de frontend**: a prova de interface depende de `npx tsc --noEmit` e do roteiro
  manual; a lacuna de testes de frontend (`LLD §18.3`, `§20`) continua existindo.

### 9.2 Lacunas do `LLD §20` tocadas

| Lacuna | Relação com a F13 |
|---|---|
| Migrations | **Convive**: `body_measurements` e `users.bodyMeasurementsConsentAt` não ganham migration versionada nesta entrega. |
| Testes de frontend | **Convive**: sem runner novo; roteiro manual e `npx tsc --noEmit`. |
| Observabilidade | **Convive**: sem métricas/tracing novos; apenas os logs existentes, sem registrar valores de medidas. |
| Custo de IA sem orçamento por atleta | **Convive**: chat e balanço mantêm as chamadas e limites existentes; mudar medida pode acionar regeração de `partial` uma vez por insumo. |
| Sem consentimento condicionando políticas de idade | **Não muda**: medidas não alteram a Política de idade nem o consentimento de saúde; o consentimento de medidas só condiciona as Medidas corporais. |

### 9.3 Questões em aberto

- [ ] Nenhuma decisão bloqueante em aberto: contrato do módulo, limite de histórico no contexto
      (atual + últimos 20), inclusão no hash do Balanço, regra de data/`PUT` completo, pontos de
      teste e decomposição foram confirmados com o usuário. O que resta é a implementação atualizar
      HLD/LLD com o as-built nas tarefas `01`–`03`.
