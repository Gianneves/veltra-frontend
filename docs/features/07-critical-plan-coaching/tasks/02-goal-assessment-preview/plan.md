# Plano da F07-T02: Prévia da Avaliação do coach

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste HTTP

**Cenário:** Dado um atleta autenticado, quando ele chama `POST /goals/assessment` com os dados da Meta, então recebe `{ coachAvailable, summary, evidence, inconsistencies }` sem que nenhuma Meta seja gravada; com `goalId` inexistente ou de outro atleta recebe `404 ASSESSMENT_GOAL_NOT_FOUND`.

**Teste previsto:** e2e da API no controller ou teste de unidade do `GoalsService` com request mockado provando que o controller resolve o usuário e o service não chama `save`; `src/goals/goals.service.spec.ts`, "avalia sem gravar a Meta e devolve 404 para goalId de outro atleta" e `src/goals/goals.controller.spec.ts` se criado, "resolve o usuário e delega POST /goals/assessment".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado o conjunto de dados declarados e a evidência do perfil, quando o helper determinístico calcula a Avaliação, então dispara `BENCHMARK_INCONSISTENT` em mais de 5% mais rápido (não em exatamente 5%), `RACE_TARGET_AGGRESSIVE`/`RACE_TARGET_IMPROBABLE` com tempo realista, `LONGEST_RUN_DECLARED` em mais de 25% acima da maior corrida demonstrada nos 90 dias e `TRAINING_DAYS` nos limites de iniciante/novice com histórico e sem evidência recente, com `sugeridos = floor(limite) ≥ 3` e mensagens de referência em pt-BR.

**Teste previsto:** unidade, `src/goals/goal-assessment.spec.ts`, "detecta Benchmark inconsistente só acima de 5%", "separa tempo-alvo agressivo e improvável com tempo realista", "detecta maior corrida declarada acima de 25% e dias acima do limite" e "preserva o dia do longão e os dias escolhidos em ordem ao reduzir os dias".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um fornecedor de IA configurado, quando a Avaliação chama `goal_assessment`, então o pedido usa tier premium, temperatura 0,2, timeout de 20 s e teto de 500 tokens; sem fornecedor, exceção, timeout ou JSON inválido, a resposta mantém `coachAvailable: false`, o resumo fixo em pt-BR e as inconsistências determinísticas.

**Teste previsto:** unidade, `src/ai/ai.service.spec.ts`, "pede goal_assessment com tier premium, temperature, teto e timeout" e "devolve null quando goal_assessment não traz summary válido"; `src/goals/goals.service.spec.ts`, "cai no resumo fixo quando o coach está indisponível".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado `create` ou `update` de Meta com `assessmentChoices`, quando uma escolha é `conservative`, os campos correspondentes da Meta são ajustados antes de salvar e o plano é regenerado; `keep` mantém o valor; a omissão aplica o valor conservador; código desconhecido ou escolha inválida devolve `400 INVALID_ASSESSMENT_CHOICE` sem salvar.

**Teste previsto:** unidade, `src/goals/goal-assessment.spec.ts`, "aplica conservador por padrão, respeita keep e rejeita escolha inválida"; `src/goals/goals.service.spec.ts`, "aplica escolhas conservadoras em create/update antes de salvar e regenerar" e "rejeita assessmentChoices inválidas sem salvar".

### CA5

**Marca:** revisão humana

**Cenário:** Quem revisa a página `/goal` procura o fluxo de confirmação que chama `assessGoal`, mostra o resumo, as evidências, os cartões de inconsistência com "usar o valor conservador"/"manter meu valor", o estado de coach indisponível em pt-BR com "Tentar novamente" e o botão de confirmar enviando as escolhas; encontra ainda estados de carregamento e erro em pt-BR.

**Teste previsto:** revisão humana do diff de `src/app/(authenticated)/goal/page.tsx`, `src/lib/api/goals.ts` e `src/lib/api/types.ts`, sem runner de frontend (`LLD §18.3`).

### CA6

**Marca:** teste de unidade

**Cenário:** Dado o formulário sem inconsistências, quando a pessoa confirma a Avaliação, então a Meta é salva e o plano é regenerado normalmente; a resposta da Avaliação não é persistida em Meta, rascunho ou snapshot.

**Teste previsto:** unidade, `src/goals/goals.service.spec.ts`, "salva e regenera sem inconsistências e sem persistir a Avaliação".

### CA7

**Marca:** documento

**Cenário:** Quem revisa confere os specs de `goal-assessment`, `GoalsService` e `AiService`, os utilitários e tipos de `goals.ts`/`types.ts` no frontend e a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit`.

**Teste previsto:** documento e verificação pelos comandos indicados.

## Contrato

### `POST /api/v1/goals/assessment` · novo

| Item | O que descreve |
| --- | --- |
| Autenticação | Sessão do usuário via `AuthSessionService.resolveUserId(req)`. |
| Parâmetros de caminho e de consulta | Nenhum. |
| Corpo da requisição | `AssessGoalDto`: campos de `CreateGoalDto` (`title`, `targetDistance`, `targetDate`, `discipline`, `threeKmTime`, opcionais `startDate`, `targetTime`, `longestRunDistance`, `longestRunTime`, `runDays`, `longRunDay`, `daysPerWeek`) + `goalId?: string` na edição. |
| Cabeçalhos de entrada | Nenhum além do cookie de sessão. |
| Resposta de sucesso | `201` com `{ coachAvailable: boolean, summary: string, evidence: { recentBestEfforts[], recentForm, declaredBenchmark, verifiedBenchmark, declaredLongestRun, demonstratedLongestRun, level, weeksToGoal }, inconsistencies: [{ code, message, declared, conservative }] }`. |
| Cabeçalhos de resposta | Nenhum novo. |
| Erros | `400` validação de DTO (`ValidationPipe`); `401` não autenticado; `404 ASSESSMENT_GOAL_NOT_FOUND` quando `goalId` não existe ou é de outro atleta. |

## Verificação do contrato

- `POST /api/v1/goals/assessment` sucesso: `CA1`; `404 ASSESSMENT_GOAL_NOT_FOUND`: `CA1`; validação de DTO e autenticação: convenção transversal do LLD §19.1 já coberta pelos testes existentes de controller/pipe.

## Decisões

- A Avaliação determinística vive em `goals/goal-assessment.ts`, pura, e o resumo de IA é opcional; o servidor reaplica as mesmas verificações em `create`/`update` para escolher o valor conservador sem chamar IA.
- `assessmentChoices` usa `{ code, choice }` com `choice` em `conservative`/`keep`, não é persistido e a omissão equivale a `conservative`.
- O Benchmark só é verificado quando `goals.threeKmVerifiedAt` está preenchido e o valor informado é o mesmo da Meta existente; editar o tempo manualmente o trata como declarado.
- O tempo-alvo usa o pace previsto de `resolvePlanPaces` com a evidência demonstrada (sem o Benchmark declarado), e os dias sugeridos usam `floor(limite)` com mínimo 3.
- `GoalsModule` passa a importar `AiModule` e o `TrainingPlansModule` exporta `AthleteProfileService` para a Avaliação reutilizar o perfil; nenhum módulo novo.

## Arquivos e interfaces

- `veltra-backend/src/goals/goal-assessment.ts`: constantes de textos/limiares, tipos `GoalAssessmentDraft`, `GoalAssessmentResult`, `GoalAssessmentEvidence`, `GoalInconsistency`, `AssessmentChoiceInput`; funções `evaluateGoalAssessment`, `applyAssessmentChoices`, `validateAssessmentChoices`, `buildGoalAssessmentContext`, `GOAL_ASSESSMENT_FALLBACK_SUMMARY`.
- `veltra-backend/src/goals/goals.service.ts`: `assess(userId, dto)`, aplicação de escolhas em `create`/`update`, injeção de `AthleteProfileService` e `AiService`.
- `veltra-backend/src/goals/goals.controller.ts`: `POST /goals/assessment`.
- `veltra-backend/src/goals/dto/assess-goal.dto.ts` e `assessment-choice` em `create-goal.dto.ts`: validação.
- `veltra-backend/src/goals/goals.module.ts`: importa `AiModule`.
- `veltra-backend/src/training-plans/athlete-profile.service.ts`: expõe `recentLongest90dRun` para `demonstratedLongestRun`; `training-plans.module.ts` exporta `AthleteProfileService`.
- `veltra-backend/src/ai/model-router.ts`: tarefa `goal_assessment`, teto 500, tier premium.
- `veltra-backend/src/ai/ai.service.ts`: `generateGoalAssessment(context)` com prompt/parser `{ summary }`.
- `veltra-backend/src/goals/goal-assessment.spec.ts`, `goals.service.spec.ts`, `ai.service.spec.ts`, `model-router.spec.ts`: cobertura nova/estendida.
- `veltra-frontend/src/lib/api/types.ts`: tipos `GoalAssessment`, `GoalEvidence`, `GoalInconsistency`, `AssessmentChoice`, campos de Benchmark no `Goal`.
- `veltra-frontend/src/lib/api/goals.ts`: `assessGoal`, payload com `assessmentChoices`.
- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: etapa de confirmação da Avaliação do coach.

## Testes existentes que mudam

- `veltra-backend/src/goals/goals.service.spec.ts`: `createService` ganha mocks de `AthleteProfileService`/`AiService`; casos de `create`/`update` passam a passar pelas escolhas e regeneração.
- `veltra-backend/src/ai/ai.service.spec.ts` e `model-router.spec.ts`: tabela de tarefas/timeout/teto e roteamento incluem `goal_assessment`.
- Nenhum teste de frontend existe; a prova de UI é o roteiro manual e a revisão humana.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, seções §3.2, §9, §12, §12.1, §12.2, §17.3, §17.6, §19.1, §19.4 e §20: remover `(F07, planejado)` do escopo da T02 e registrar o as-built da Avaliação.
- `docs/hld.md`, seção §10 (RNFs) e data: ajustar se a injeção/módulos mudarem o fluxo; a rota já está no §8.
- `docs/roadmap.md` e `task.md`: status de andamento já registrados.
