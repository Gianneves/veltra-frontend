# Plano da F13-T02: Medidas corporais no contexto do coach e do Balanço semanal

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta com e sem o snapshot de Medidas corporais (consentimento e registros presentes ou ausentes), quando `POST /coach/chat` e `POST /coach/chat/stream` montam o contexto pelo mesmo `buildContext`, então com snapshot o contexto traz o bloco de Medidas corporais com `current` (último valor e data de cada uma das seis medidas) e `history` (até 20 registros com data, em ordem decrescente) e, sem snapshot, o bloco é omitido; o prompt de sistema do chat contém `BODY_MEASUREMENTS_RULES` (usar só as medidas informadas, sem inventar ou estimar composição, sem diagnosticar ou classificar por peso/IMC, sem prescrever tratamento ou dieta, cautela e acompanhamento profissional quando fizer sentido, propostas apenas pelos mecanismos existentes e decisão do atleta) e o prompt de `weekly_review` contém a mesma regra; nenhuma chamada, tarefa ou campo novo de IA é acrescentado às mensagens ou à resposta.

**Teste previsto:** unidade, `veltra-backend/src/coach/coach.service.spec.ts`, "inclui o bloco de Medidas corporais e a regra no contexto do chat e no streaming sem chamada nova de IA" e "omite o bloco de Medidas corporais quando o snapshot é nulo"; unidade, `veltra-backend/src/ai/ai.service.spec.ts`, "inclui a regra de Medidas corporais no prompt do Balanço semanal".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado o snapshot de Medidas corporais do atleta, quando `WeeklyReviewContext` e `WeeklyReviewsService` montam o contexto e o hash de insumo e leem uma revisão `partial` ou `final`, então o contexto recebe `bodyMeasurements` e o serializa como `medidasCorporais` (snapshot com `current` e `history` limitado aos 20 registros mais recentes, ou `null` sem snapshot); o hash cobre exatamente o snapshot enviado (estável para o mesmo snapshot em qualquer ordem, muda quando `current` ou os últimos 20 mudam, ignora registro fora dos últimos 20 que não altera `current`) e, sem snapshot, preserva o mesmo resultado dos casos existentes; uma revisão `partial` é regerada na leitura quando o snapshot muda, sob o hash e a trava de 60 s existentes, sem bloquear na IA, e uma `final` continua congelada sem regeração.

**Teste previsto:** unidade, `veltra-backend/src/weekly-reviews/weekly-review-context.spec.ts`, "inclui Medidas corporais no contexto e no hash do Balanço", "mantém o hash estável para o mesmo snapshot e sensível a current e aos últimos 20, ignorando registro fora dos 20" e "preserva o hash existente sem snapshot"; unidade, `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`, "passa o snapshot de Medidas corporais ao contexto e ao hash", "regera a revisão partial quando o snapshot muda e preserva a final" e "não chama a IA de novo quando o snapshot não muda".

### CA3

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `ai/ai.service.ts`, `ai/model-router.ts`, `ai/ai-provider.ts`, `ai/ai-failover.service.ts`, `coach/proposal-validation.service.ts` e os módulos de plano, saúde, analytics, conquistas, insights e `coach-updates`, então não encontra tarefa, tier, timeout, teto de tokens, fornecedor, porta de IA, tipo de proposta ou mudança de validação novos; `generateWeeklyReview` continua com `weekly_review` (premium, 0.2, 45 s, 2.000 tokens) e o chat com `coach_reply`; nenhum desses módulos lê Medidas corporais nem muda regra por causa delas.

### CA4

**Marca:** revisão humana

**Cenário:** Quem revisa confere que `coach.service.spec.ts` prova o contexto com e sem snapshot, a presença da regra de prompt e a ausência de chamada/campo novo; que `weekly-review-context.spec.ts` e `weekly-reviews.service.spec.ts` provam contexto, hash estável/sensível ao snapshot, limite dos 20 registros, regeração de `partial` e congelamento de `final`; confere a saída verde de `npx jest src/ai/ai.service.spec.ts src/coach/coach.service.spec.ts src/weekly-reviews/weekly-review-context.spec.ts src/weekly-reviews/weekly-reviews.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` em `veltra-backend`; confere que HLD e LLD foram atualizados com o as-built e sem os marcadores `(F13-T02, planejado)` do escopo desta tarefa.

## Contrato

O contrato não muda. A tarefa não cria, altera nem remove rota, evento ou tabela: `POST /coach/chat`, `POST /coach/chat/stream` e as rotas de `/weekly-reviews` mantêm caminho, entrada, resposta e status; o snapshot de Medidas corporais consumido pelo chat e pelo Balanço é interno (`BodyMeasurementsService.getSnapshot`, `docs/lld.md` §5.6) e o contexto, o hash e a regra de prompt vivem em `docs/lld.md` §11.3, §11.4 e §11.9, sem delta na tabela de rotas do HLD §8 nem no modelo de dados do LLD §4.

## Verificação do contrato

O contrato não muda; não há item de rota, evento ou tabela novo ou alterado a provar. As asserções internas de contexto, hash e prompt são provadas por `CA1`, `CA2` e `CA4`.

## Decisões

- `BODY_MEASUREMENTS_RULES` nasce como constante exportada de `body-measurements-context.ts`, junto do helper puro do snapshot, e é importada por `CoachService` e `AiService`; os prompts de sistema de `coach_reply` e `weekly_review` passam a incluí-la. Motivo: spec §2.5 e §3.1; um único texto compartilhado entre os dois prompts, sem tarefa nova de IA.
- O chat injeta `BodyMeasurementsService`, chama `getSnapshot(userId)` dentro de `buildContext` e, quando há snapshot, acrescenta ao contexto o bloco `Medidas corporais (JSON):` com `JSON.stringify(snapshot)` (as seis chaves com `null` quando ausentes, `current` e `history` como devolvidos pelo serviço); sem snapshot o bloco não aparece. `POST /coach/chat` continua delegando ao mesmo fluxo de `POST /coach/chat/stream`, então os dois usam o mesmo `buildContext`. Motivo: `CA1` e spec §2.4/§5.2; preserva o formato do snapshot e evita omitir campos na serialização.
- `WeeklyReviewContextInput` e `WeeklyReviewHashInput` ganham `bodyMeasurements?: BodyMeasurementsSnapshot | null`; o JSON do contexto recebe a chave `medidasCorporais` com o snapshot ou `null`, seguindo as chaves em pt-BR do restante do contexto, e o payload do hash recebe a chave `bodyMeasurements` somente quando o snapshot não é nulo (espalhamento condicional, como `recentActivitySummary`), para preservar o hash exato dos casos existentes sem snapshot. O hash usa o snapshot como veio do serviço, limitado aos 20 registros mais recentes, então cobre exatamente o que é enviado ao modelo. Motivo: `CA2`, spec §2.4/§5.2/§8.2.
- `WeeklyReviewsService` injeta `BodyMeasurementsService`, coleta o snapshot no `collectInput` junto das demais leituras, guarda em `WeeklyReviewInput` e passa ao `buildWeeklyReviewContext` e ao `currentInputHash` tanto na geração quanto na verificação de leitura. `ensureGeneration` já recalcula o hash na leitura e só regera `partial` sob a trava de 60 s, sem aguardar a IA, enquanto `final` retorna antes; nenhuma trava nova é criada. Motivo: `CA2` e spec §2.4/§6.3.
- `CoachModule` e `WeeklyReviewsModule` importam `BodyMeasurementsModule`, que já exporta `BodyMeasurementsService`; o serviço lido não importa `CoachModule` nem `WeeklyReviewsModule`, então não há ciclo. Motivo: spec §2.5; `SessionModule` e os repositórios ficam encapsulados no módulo de medidas.
- `AiService.generateWeeklyReview` inclui `BODY_MEASUREMENTS_RULES` no texto de sistema, sem tocar em `AiTask`, `AiModelRouter`, `MAX_TOKENS_BY_TASK`, timeouts, fornecedores, porta de IA ou `ProposalValidationService`; nenhum outro serviço de domínio passa a ler Medidas corporais. Motivo: `CA3` e spec §2.5/§19.4; a regra é de prompt, não de fluxo novo.
- As provas entram nos pontos existentes: `coach.service.spec.ts` e `weekly-reviews.service.spec.ts` ganham o dublê de `BodyMeasurementsService` retornando `null` por padrão; `weekly-review-context.spec.ts` e `ai.service.spec.ts` ganham asserções novas. Motivo: spec §8.1/§8.2 e `CA4`; nenhum ponto de teste novo é criado.
- Os documentos recebem o delta com o marcador `(F13-T02, planejado)` no commit deste plano; a implementação troca o marcador pelo as-built. Motivo: os donos do contrato descrevem a regra antes do código e `CA4` confere o as-built.

## Arquivos e interfaces

- `veltra-backend/src/body-measurements/body-measurements-context.ts`: nova constante exportada `BODY_MEASUREMENTS_RULES` com a regra compartilhada de prompt; tipos e helpers do snapshot inalterados.
- `veltra-backend/src/coach/coach.service.ts`: `CoachService` injeta `BodyMeasurementsService`; `buildContext` inclui o bloco de Medidas corporais quando o snapshot existe; `COACH_SYSTEM_PROMPT` inclui `BODY_MEASUREMENTS_RULES`.
- `veltra-backend/src/coach/coach.module.ts`: importa `BodyMeasurementsModule`.
- `veltra-backend/src/coach/coach.service.spec.ts`: registra o dublê de `BodyMeasurementsService`; testes de contexto com e sem snapshot, regra no prompt e ausência de chamada/campo novo.
- `veltra-backend/src/weekly-reviews/weekly-review-context.ts`: `WeeklyReviewContextInput` e `WeeklyReviewHashInput` ganham `bodyMeasurements`; `buildWeeklyReviewContext` serializa `medidasCorporais`; `buildWeeklyReviewInputHash` inclui `bodyMeasurements` quando presente.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.ts`: `WeeklyReviewsService` injeta `BodyMeasurementsService`; `WeeklyReviewInput` ganha `bodyMeasurements`; `collectInput`, `currentInputHash` e `generate` passam o snapshot ao contexto e ao hash.
- `veltra-backend/src/weekly-reviews/weekly-reviews.module.ts`: importa `BodyMeasurementsModule`.
- `veltra-backend/src/weekly-reviews/weekly-review-context.spec.ts`: testes de contexto, hash estável/sensível ao snapshot, limite dos 20 registros e preservação do hash sem snapshot.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: registra o dublê de `BodyMeasurementsService`; testes de contexto/hash e regeração de `partial` com congelamento de `final`.
- `veltra-backend/src/ai/ai.service.ts`: `generateWeeklyReview` inclui `BODY_MEASUREMENTS_RULES` no prompt de sistema, sem mudar tarefa, tier, temperatura, timeout ou teto.
- `veltra-backend/src/ai/ai.service.spec.ts`: assertiva de que o prompt de `weekly_review` contém `BODY_MEASUREMENTS_RULES`.

## Testes existentes que mudam

- `veltra-backend/src/coach/coach.service.spec.ts`: o `TestingModule` passa a fornecer o dublê de `BodyMeasurementsService`; com o dublê retornando `null`, o contexto e os fluxos existentes permanecem iguais.
- `veltra-backend/src/weekly-reviews/weekly-reviews.service.spec.ts`: o `TestingModule` passa a fornecer o dublê de `BodyMeasurementsService` retornando `null` por padrão; sem snapshot, o hash e o comportamento dos testes existentes permanecem iguais.
- `veltra-backend/src/ai/ai.service.spec.ts`: a assertiva das regras críticas compartilhadas é estendida para o prompt de `weekly_review` sem alterar os parâmetros da tarefa.
- `veltra-backend/src/weekly-reviews/weekly-review-context.spec.ts`: os casos existentes continuam iguais porque `bodyMeasurements` é opcional e o hash sem snapshot não muda.

## Mudança de dados

Nenhuma. Nenhuma tabela, coluna, seed ou backfill muda; a tarefa apenas lê o snapshot já entregue em `body-measurements` (`F13-T01`).

## Documentos atualizados

- `docs/hld.md`, §6.5 "Coach conversacional e negociação": o contexto do chat inclui o snapshot de Medidas corporais (com consentimento e registros) e o prompt recebe a regra compartilhada, sem tarefa nova de IA (F13-T02, planejado).
- `docs/hld.md`, §6.9 "Balanço semanal": o hash do insumo e o contexto incluem o snapshot de Medidas corporais; mudar medida regera `partial` sob o hash e a trava existentes e preserva `final`; sem snapshot o hash existente não muda; o prompt recebe a regra compartilhada (F13-T02, planejado).
- `docs/hld.md`, §11 "Limitações e dívidas conhecidas": nova linha de Medidas corporais no coach com o snapshot (atual + últimos 20), regra de prompt, ausência de IA/proposta nova, efeitos fora do escopo e custo de regeração `partial`.
- `docs/lld.md`, §11.1 "Limites": limite de 20 registros recentes de Medidas corporais no contexto (F13-T02, planejado).
- `docs/lld.md`, §11.3 "Contexto enviado à IA": item do bloco `Medidas corporais (JSON):` com o snapshot, omitido sem consentimento/registros, compartilhado por `POST /coach/chat` e `POST /coach/chat/stream`.
- `docs/lld.md`, §11.4 "Prompt do sistema": regra compartilhada `BODY_MEASUREMENTS_RULES` nos prompts do chat e do Balanço semanal.
- `docs/lld.md`, §11.9 "Balanço semanal": `bodyMeasurements` no contexto (`medidasCorporais`) e no hash, hash cobrindo exatamente o snapshot enviado, regeração de `partial` e congelamento de `final`, preservação do hash sem snapshot e regra no prompt.
- `docs/lld.md`, §12 "AI service": prompt de `generateWeeklyReview` inclui `BODY_MEASUREMENTS_RULES`; tarefa, tier, timeout, teto e fornecedor inalterados.
- `docs/lld.md`, §20 "Lacunas e cuidados conhecidos": nova linha de Medidas corporais no coach com cobertura nos specs existentes, custo de regeração `partial` e ausência de orçamento por atleta.
