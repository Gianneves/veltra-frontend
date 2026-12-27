# Spec — Goal benchmark clarity

> **Status:** pronto
> **Funcionalidade:** `F16`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Trocar os textos exibidos ao atleta nos fluxos de criação, edição e regeneração da **Meta**, na
espera pelo teste, nos estados de falha e retry e na **Calibração do plano** para a linguagem de
**teste de 3 km** — no lugar de "Sessão de benchmark" e "Benchmark de 3 km" —, incluindo as
mensagens e notas fixas devolvidas pelo backend. A explicação passa a dizer que o **Plano** só é
gerado depois que a pessoa conclui o teste de 3 km e envia essa corrida; com o coach indisponível,
o aviso e o fallback dizem o que foi verificado e que a **Meta** pode ser salva normalmente, sem a
promessa de geração imediata do **Plano** com base conservadora.

O comportamento de produto está no [PRD](./prd.md) §3 e §5. Nenhuma regra da
[`F08`](../08-benchmark-before-plan/prd.md) muda: o ciclo de espera, os estados da Meta, a
composição e a extração do trecho de 3 km, o pareamento, a geração após verificação, o retry, a
exceção abaixo de 12 anos e a **Calibração do plano** continuam descritos em `LLD §8.9`,
`§8.15`, `§8.16`, `§8.17`, `§9`, `§13.2` e `HLD §6.13`; esta funcionalidade só altera o texto
observável pelo atleta. Rotas, campos, códigos de erro, status, eventos e dados não mudam.

---

## 2. Decisões de implementação

### 2.1 A linguagem leiga vale só para o texto exibido ao atleta; os termos canônicos continuam no domínio

Os termos do [glossário](../../../GLOSSARY.md) — **Sessão de benchmark**, **Benchmark de 3 km** e
**Pareamento** — permanecem em documentos, código, nomes de campos, valores de enum
(`type = "benchmark"`, `kind = "benchmark"`, `pending_benchmark`, `benchmark_failed`), códigos de
erro (`INVALID_BENCHMARK_DATE`, `ACTIVITY_BEFORE_BENCHMARK`) e contrato da API. A tradução para
"teste de 3 km" vale apenas para o texto exibido ao atleta, como o PRD §1 e §6 delimitam. O
glossário registra "teste de 3 km" como termo a evitar; a exceção ao texto de interface é
intencional e está restrita a esta funcionalidade.

Não entram nesta tradução: o prompt do `AiService` e o resumo gerado pela IA quando o coach está
disponível, que continuam exatamente como estão (`LLD §11.3`, `§11.4`); notas, `coachNotes` e
mensagens já gravados no banco antes desta funcionalidade, que não são reescritos nem migrados; e
os nomes internos de constantes, funções, colunas e logs, que podem manter os termos canônicos.

Origem: PRD §1, §2, §6 e §8; `GLOSSARY.md`; `LLD §2 — Convenções transversais`,
`§17.5 — Design system`; `HLD §9 — Invariantes arquiteturais`, itens 7 e 9; ADR-0002 (a IA não
altera o plano; o fallback é texto fixo).

### 2.2 O frontend troca os textos nos pontos existentes, sem página, componente ou fluxo novo

Os textos ficam nos pontos que já renderizam cada estado; só o rótulo do tipo de sessão continua
centralizado em `lib/training-display.ts` (`LLD §17.5 — Design system`), o que propaga
automaticamente "Teste de 3 km" para o cartão da sessão em `/training-plan`, para "Próximo
Treino" no `/dashboard`, para o cartão da **Calibração do plano** e para o diff de propostas do
coach. Não há página, item de sidebar, Server Action, WebSocket, SSE, componente novo ou runner de
testes de frontend novo.

| Local | Texto novo | Origem |
|---|---|---|
| `src/lib/training-display.ts` — `typeLabels.benchmark` | "Teste de 3 km" | PRD §5 critério 11; `LLD §17.5` |
| `src/lib/format.ts` — `validateBenchmarkDateInput` | "Informe um dia válido para o teste de 3 km." / "O dia do teste de 3 km precisa ser hoje ou uma data futura." / "O dia do teste de 3 km precisa ser anterior à data alvo." | PRD §5 critérios 3, 11 e 22 |
| `/goal` — rótulo do campo do dia | "Dia do teste de 3 km", com asterisco para idade ≥ 12 e sem asterisco abaixo de 12 | PRD §5 critérios 1 e 10 |
| `/goal` — explicação do campo do dia (≥ 12) | "O teste de 3 km é uma corrida com aquecimento, 3 km fortes e desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o dia em que vai fazer; o Plano será gerado depois que você concluir e enviar essa corrida." | PRD §5 critério 2 e textos de referência |
| `/goal` — explicação/aviso abaixo de 12 | "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade." | PRD §5 critério 10 e textos de referência |
| `/goal` — resumo | "Dia do teste de 3 km: {data}"; abaixo de 12, o aviso da idade; para ≥ 12, "O teste de 3 km será criado antes do Plano" | PRD §5 critérios 1, 2 e 10 |
| `/goal` — Avaliação do coach, aviso de coach indisponível (≥ 12) | "O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. O Plano só será gerado depois do teste de 3 km." | PRD §5 critérios 6 e 7 e textos de referência |
| `/goal` — Avaliação do coach, aviso de coach indisponível (< 12) | "O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade." | PRD §5 critério 10; decisão §2.4 |
| `/goal` — Evidências da Avaliação (`Benchmark declarado`/`Benchmark verificado`/origem `benchmark`) | "Teste de 3 km declarado" / "Teste de 3 km verificado" (também no rótulo de origem `benchmark` dos Melhores tempos) | PRD §5 critério 11 |
| `/goal` — botão principal de criação | "Salvar Meta"; edição mantém "Salvar Alterações" | PRD §5 critério 4 |
| `/goal` — cartão da Meta: rótulo da data | "Dia do teste de 3 km" (substitui "Sessão de benchmark") | PRD §5 critério 11 |
| `/goal` — cartão da Meta: rótulo do tempo | "Tempo do teste de 3 km" (substitui "Benchmark de 3 km") | PRD §5 critério 11 |
| `/goal` — estado `pending_benchmark` | "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida." | PRD §5 critério 8 e textos de referência |
| `/goal` — aviso de repetição (`benchmarkRetryAt`) | "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano." | PRD §5 critério 14 e textos de referência |
| `/training-plan` — lista de candidatos vazia da sessão pendente | "Nenhuma corrida feita depois da geração do teste de 3 km para vincular." | PRD §5 critérios 11, 12 e 14 |
| `/training-plan` — erro de fallback do retry em `benchmark_failed` | "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente." | PRD §5 critério 15 e textos de referência |
| `/training-plan` — diálogo "Regerar plano": descrição (≥ 12) | "O plano atual será preservado como histórico e um novo ciclo aguardará o teste de 3 km no dia escolhido." | PRD §5 critério 17 |
| `/training-plan` — diálogo "Regerar plano": rótulo e explicação | "Dia do teste de 3 km"; a mesma explicação do campo no `/goal` (≥ 12) e o aviso da idade abaixo de 12 | PRD §5 critérios 1, 2, 10 e 17 |
| `/training-plan` — estado `pending_benchmark`: título e corpo | "Plano aguardando o teste de 3 km" / "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida." | PRD §5 critério 8 e textos de referência |
| `/training-plan` — estado `benchmark_failed`: título e corpo | "Erro ao gerar seu teste de 3 km" / "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente." | PRD §5 critério 15 e textos de referência |
| `/training-plan` — estado `plan_failed` | Mantém "Erro ao gerar seu Plano" e "Não consegui gerar seu Plano agora. Sua Meta e seu teste estão salvos; tente novamente." (já alinhado ao texto de referência) | PRD §5 critério 16 |
| `calibration-card.tsx` — evidência insuficiente legada | "Ainda não dá para calibrar esta semana. Falta concluir o teste de 3 km ou pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui." e item "Teste de 3 km não concluído." | PRD §5 critérios 11 e 18 |
| `calibration-card.tsx` — evidência insuficiente de Plano novo | Mantém "Ainda não dá para calibrar esta semana. Falta concluir pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui." | PRD §5 critério 18; `LLD §8.16` |

Os botões e estados existentes de "Tentar novamente" continuam iguais: o de `/goal` repete a
**Avaliação do coach**; o de `/training-plan` chama `retryGoal` em `benchmark_failed` e
`plan_failed`. A regra de validação de data (hoje ou futuro, anterior à data alvo) e o bloqueio
abaixo de 12 anos não mudam; só a mensagem em pt-BR muda.

Origem: PRD §3 fluxos 1–7, §5 critérios 1–11 e 15–18, §6; `LLD §17.3 — Client HTTP`,
`§17.5 — Design system`, `§17.6 — Páginas e dados`; `HLD §5.1`; `docs/design-system.md`.

### 2.3 As mensagens e notas fixas do backend também usam a linguagem leiga, sem mudar o contrato

As mensagens fixas devolvidas pelos endpoints existentes e as notas geradas para novas sessões e
novos planos passam a usar "teste de 3 km". Status HTTP, `code`, formato JSON, campos, rotas e
nomes `snake_case` permanecem iguais (`HLD §9`, itens 2 e 9). O resumo de fallback da
**Avaliação do coach** segue o texto de referência do PRD e tem variante para abaixo de 12 anos
(§2.4).

| Local/constante | Texto novo | Origem |
|---|---|---|
| `goals/goal-assessment.ts` — `GOAL_ASSESSMENT_FALLBACK_SUMMARY` | "Não consegui analisar sua Meta agora. Apliquei as verificações de segurança; o teste de 3 km será criado e o Plano será gerado depois que você concluir e enviar essa corrida." | PRD §5 critérios 6 e 7 e textos de referência |
| `goals/goal-assessment.ts` — `GOAL_ASSESSMENT_FALLBACK_SUMMARY_MINOR` (nova constante) | "Não consegui analisar sua Meta agora. Apliquei as verificações de segurança; como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade." | PRD §5 critério 10; decisão §2.4 |
| `utils/benchmark-date.ts` — `INVALID_BENCHMARK_DATE_MESSAGE` | "Informe o dia do teste de 3 km: ele precisa ser hoje ou uma data futura, anterior à data alvo." | PRD §5 critérios 3 e 11 |
| `training-plans/training-plans.service.ts` — `buildPendingBenchmarkNotes` | `Teste de 3 km: ${aquecimento} km de aquecimento leve + ${fortes} km fortes + ${desaquecimento} km de desaquecimento leve. Corra os 3 km em ritmo forte, mas sustentável, sem pace prescrito. Seu resultado define os paces do Plano.` | PRD §3 fluxo 4, §5 critérios 11 e 12; `LLD §8.15`, `§8.17` |
| `training-plans/training-plans.service.ts` — `buildBenchmarkSession` | `Teste de 3 km: ${aquecimento} km de aquecimento leve + ${fortes} km fortes no pace de intervalo + ${desaquecimento} km de desaquecimento leve.` | PRD §5 critério 11; `LLD §8.15` |
| `training-plans/training-plans.service.ts` — `AGE_POLICY` de `createPendingBenchmarkPlan` | "O teste de 3 km não é permitido pela política de idade." | PRD §5 critérios 10 e 11; `LLD §13.2` |
| `training-plans/training-plans.service.ts` — `describePlanBasis`, base conservadora | "Como sua idade não permite o teste de 3 km, seu Plano foi gerado com a base conservadora da sua faixa de idade." | PRD §5 critério 10 e textos de referência |
| `training-plans/training-plans.service.ts` — `describePlanBasis`, Benchmark verificado | "Teste de 3 km verificado: {pace}/km." e "Sem corridas nas últimas 3 semanas: o plano parte do teste de 3 km verificado ({pace}/km) e das suas escolhas, com progressão conservadora." | PRD §5 critério 11; `LLD §8.2`, `§8.17` |
| `training-plans/recent-evidence.ts` — `BENCHMARK_RETRY_NOTE` | "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano." | PRD §5 critério 14 e textos de referência |
| `training-plans/activity-matcher.service.ts` — `ACTIVITY_BEFORE_BENCHMARK_MESSAGE` | "Esta atividade é anterior à criação do teste de 3 km. Escolha uma corrida feita depois que o teste foi gerado." | PRD §5 critérios 11 e 14 |
| `training-plans/plan-calibration.ts` — `CALIBRATION_NOT_ENOUGH_EVIDENCE_MESSAGE` | "Ainda não dá para calibrar esta semana. Falta concluir o teste de 3 km ou pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui." | PRD §5 critérios 11 e 18 |

`BENCHMARK_RETRY_NOTE` é a mesma nota fixa que o frontend exibe no aviso de repetição do cartão
da Meta; as duas cópias precisam ficar com o mesmo texto. No sucesso da extração do trecho de
3 km, `ActivityMatcherService` continua removendo a nota fixa das sessões `benchmark` do mesmo
plano, agora reconhecendo tanto o texto novo quanto o texto anterior ("Não encontrei o trecho de
3 km forte na sua atividade..."), preservado apenas para essa limpeza; nenhuma nota antiga é
reescrita em lote. Mudar o texto não altera a regra de extração, de pareamento ou de geração.

Origem: PRD §3 fluxos 5 e 6, §5 critérios 11–16, §6; `LLD §8.1 — Endpoints`,
`§8.9 — Pareamento de atividades`, `§8.15 — Sessão de benchmark`, `§8.16 — Calibração do plano`,
`§8.17 — Ciclo de benchmark antes do Plano`, `§9 — Goals`, `§13.2 — Ajustes de plano`,
`§19.1 — Novo endpoint autenticado` (não acionado); `HLD §6.13`, `§9`; ADR-0005.

### 2.4 Abaixo de 12 anos o aviso e o fallback do coach não prometem teste de 3 km

O PRD exige que a explicação distinga o atleta abaixo de 12 anos, que recebe o **Plano**
conservador direto e não informa o dia do teste. Nesse caso, o PRD §5 critério 10 prevalece sobre o
texto genérico de coach indisponível: no `/goal`, o aviso de indisponibilidade usa a variante de
menor; no backend, `GoalsService.assess` escolhe `GOAL_ASSESSMENT_FALLBACK_SUMMARY_MINOR` quando o
atleta tem menos de 12 anos (usando a mesma regra de idade do `GoalsService` / `LLD §8.17`) e
`GOAL_ASSESSMENT_FALLBACK_SUMMARY` nos demais casos, inclusive quando a idade não está disponível.
A escolha é só de texto; a **Avaliação do coach**, as inconsistências e o salvamento da **Meta**
não mudam.

Nas telas de formulário e do diálogo de regeneração, antes de salvar, o aviso de menor usa o
futuro ("seu Plano será gerado com a base conservadora da sua faixa de idade"); depois da geração,
`describePlanBasis` usa o passado ("seu Plano foi gerado com a base conservadora da sua faixa de
idade"), seguindo o texto de referência do PRD sem mudar o sentido.

Origem: PRD §3 fluxos 1 e 2, §5 critérios 6, 7 e 10, §5 textos de referência; `LLD §8.17`
(F08-T04); `HLD §6.13`, itens 2 e 5.

### 2.5 As regras da F08, a IA, o chat e os dados permanecem intactos

Esta funcionalidade não muda a ordem teste antes do Plano, os estados da Meta, o plano pendente,
a composição 6,5/4,5 km, a recusa `ACTIVITY_BEFORE_BENCHMARK`, a extração do trecho de 3 km, a
geração automática do **Plano**, o retry, a remarcação, o histórico `superseded`, a restauração da
**Meta** anterior, a exceção abaixo de 12 anos nem a evidência da **Calibração do plano**
(`LLD §8.16`, `§8.17`). A indisponibilidade do coach continua sendo a da base (`LLD §9`,
`LLD §11.1` e `§11.6`; ADR-0003), o chat e o failover de IA não são tocados e nenhuma notificação
fora do produto é criada. Textos que já estejam gravados em `training_sessions.notes`,
`training_plans.coachNotes`/`focus` ou em mensagens antigas não são reescritos; a limpeza da nota
de repetição no sucesso do novo pareamento é a única alteração sobre texto existente.

Origem: PRD §5 critérios 18–22, §6; `LLD §8.16`, `§8.17`, `§9`, `§11`; `HLD §6.13`, `§9`;
ADR-0002, ADR-0003, ADR-0005.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/goals/goal-assessment.ts` | existe | Texto de `GOAL_ASSESSMENT_FALLBACK_SUMMARY`; nova constante `GOAL_ASSESSMENT_FALLBACK_SUMMARY_MINOR` | `§9` |
| `src/goals/goals.service.ts` | existe | `assess` escolhe o fallback de menor de 12 anos pela idade do atleta; nenhuma outra regra muda | `§9`, `§8.17` |
| `src/training-plans/training-plans.service.ts` | existe | Textos de `buildPendingBenchmarkNotes`, `buildBenchmarkSession`, `AGE_POLICY` e `describePlanBasis` (base conservadora e teste de 3 km verificado) | `§8.2`, `§8.15`, `§8.17`, `§13.2` |
| `src/training-plans/recent-evidence.ts` | existe | Texto de `BENCHMARK_RETRY_NOTE`; texto anterior preservado só para limpeza no pareamento bem-sucedido | `§8.15` |
| `src/training-plans/activity-matcher.service.ts` | existe | Texto de `ACTIVITY_BEFORE_BENCHMARK_MESSAGE`; limpeza da nota nova e da nota anterior no sucesso da extração | `§8.1`, `§8.9`, `§8.15` |
| `src/training-plans/plan-calibration.ts` | existe | Texto de `CALIBRATION_NOT_ENOUGH_EVIDENCE_MESSAGE`; a mensagem do Plano novo não muda | `§8.16` |
| `src/utils/benchmark-date.ts` | existe | Texto de `INVALID_BENCHMARK_DATE_MESSAGE` | `§8.1`, `§8.17`, `§9` |
| `src/goals/goals.service.spec.ts` | existe | Fixa o fallback adulto e o de menor de 12 anos; mantém a cobertura de escopo e avaliação | `§18.2`, `§18.3` |
| `src/training-plans/training-plans.service.spec.ts` | existe | Fixa as notas da sessão pendente, os textos de base do plano e as mensagens de erro; a regra de geração não muda | `§18.2`, `§18.3` |
| `src/training-plans/activity-matcher.service.spec.ts` | existe | Fixa a nota de repetição, a mensagem `ACTIVITY_BEFORE_BENCHMARK` e a remoção da nota nova e da anterior no sucesso; pareamento e extração não mudam | `§18.2`, `§18.3` |
| `src/training-plans/plan-calibration.spec.ts` | existe | Fixa o texto da evidência insuficiente e a mensagem do Plano novo inalterada | `§18.2`, `§18.3` |
| `src/ai/ai.service.ts` e `src/goals/goal-assessment.ts` (prompt/resumo de IA) | existe | Sem alteração: o prompt e o resumo gerado quando o coach está disponível continuam como estão | `§11.3`, `§11.4`; PRD §6 |
| `src/goals/entities/goal.entity.ts`, `src/training-plans/entities/*` | existe | Sem alteração de coluna, estado ou entidade | `§4.1`, `§4.2`, `§8.17` |

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/lib/training-display.ts` | existe | `typeLabels.benchmark` passa a "Teste de 3 km" (usado por Plano, Dashboard, Calibração e propostas) | `§17.5` |
| `src/lib/format.ts` | existe | Mensagens de `validateBenchmarkDateInput` com "teste de 3 km" | `§17.6` |
| `src/app/(authenticated)/goal/page.tsx` | existe | Rótulo e explicação do dia, resumo, Avaliação do coach (aviso de indisponível adulto/menor), rótulos de evidência, botão "Salvar Meta", cartão da Meta com "Dia do teste de 3 km" e "Tempo do teste de 3 km", aviso de espera e aviso de repetição | `§17.5`, `§17.6` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Diálogo "Regerar plano" com linguagem de teste de 3 km, avisos de espera e de `benchmark_failed`, erro de fallback do retry e texto de lista de candidatos vazia | `§17.5`, `§17.6` |
| `src/components/ui/calibration-card.tsx` | existe | Texto de evidência insuficiente e item "Teste de 3 km não concluído."; o texto do Plano novo e o comportamento do cartão não mudam | `§8.16`, `§17.5`, `§17.6` |
| `src/app/(authenticated)/dashboard/page.tsx` | existe | Sem alteração de código; herda `typeLabels.benchmark`, as notas da sessão e `coachNotes` do backend | `§17.6` |
| `src/components/ui/proposal-card.tsx` | existe | Sem alteração de código; herda o rótulo de `training-display.ts` no diff de propostas | `§17.5` |
| `src/app/(authenticated)/layout.tsx`, `src/app/(authenticated)/coach/chat/page.tsx` | existe | Sem alteração; chat, notificações e atalho ficam como estão | `§17.1`, `§17.4` |

Documentos atualizados no mesmo delta, marcados `(F16, planejado)` até a implementação:
`docs/lld.md` (`§8.15`, `§8.17`, `§17.5`, `§17.6`, `§20`), `docs/hld.md` (`§5.1`, `§5.2`, `§6.13`,
`§11`) e `docs/design-system.md` (rótulo de `benchmark`).

---

## 4. Dados

Nenhum delta em `LLD §4.1 — Entidades e colunas` ou `LLD §4.2 — Observações de modelagem`: não há
coluna, tabela, índice, migração, entidade nova (`LLD §19.2 — Nova entidade` não é acionada) nem
mudança de estado. As notas e `coachNotes` novos continuam usando as mesmas colunas
(`training_sessions.notes`, `training_plans.coachNotes`), agora com o texto de teste de 3 km; dados
já gravados permanecem como estão. A ausência de migrations versionadas continua sendo a lacuna do
`LLD §20` e não piora com esta funcionalidade.

---

## 5. Interfaces

Nenhuma rota é criada ou alterada e o contrato de campos, status e códigos de erro permanece igual;
`HLD §8 — Superfície da API` não muda e `LLD §19.1 — Novo endpoint autenticado` não é acionado.
Apenas o conteúdo textual de respostas e erros já existentes muda:

| Rota existente | O que muda no texto | O que não muda | LLD de origem |
|---|---|---|---|
| `POST /goals/assessment` | `summary` de fallback (adulto/menor) quando o coach está indisponível; `coachAvailable: false` | Estrutura da resposta, códigos de inconsistência, evidências, escolhas e retry | `§9` |
| `POST /goals`, `PUT /goals/:id`, `POST /training-plans/regenerate` | Mensagem do erro `400 INVALID_BENCHMARK_DATE` com "teste de 3 km" | Código, status, validação de data e efeitos | `§8.1`, `§8.17`, `§9` |
| `PUT /training-plans/:planId/sessions/:sessionId/activity` | Mensagem do erro `400 ACTIVITY_BEFORE_BENCHMARK`; nota de repetição/anexo/remoção na sessão quando a extração falha ou tem sucesso | Código, status, critério de elegibilidade, pareamento e disparo da geração | `§8.1`, `§8.9`, `§8.15` |
| `GET /training-plans`, `GET /training-plans/current`, `GET /training-plans/by-week` | Notas da sessão pendente e `coachNotes` de novos planos passam a usar "teste de 3 km"; leituras de registros antigos não mudam | Campos, filtros, normalização e estados | `§8.1`, `§8.2`, `§8.17` |
| `GET /training-plans/calibration`, `POST /training-plans/calibration/retry`, `POST /training-plans/calibration/:calibrationId/decision` | Nenhum campo novo; o cartão usa o texto local atualizado e a constante do backend fica alinhada | Estados, `missingEvidence`, decisão e aplicação | `§8.16` |
| `POST /goals/:id/retry` | Notas do novo ciclo com "teste de 3 km"; demais textos de erro sem mudança de código | Estados, resposta com a Meta e regras de retry | `§9`, `§8.17` |
| `POST /goals` com atleta abaixo de 12 anos | Mensagem de `AGE_POLICY` do backend com "teste de 3 km" (caminho defensivo; o fluxo normal gera o Plano conservador) | Código, política de idade e Plano conservador | `§8.17`, `§13.2` |

Não há evento WebSocket, SSE, Server Action, task de IA ou integração nova. O client
`src/lib/api/client.ts` continua convertendo `snake_case` → `camelCase` e propagando `message` e
`code` do servidor; nenhum tipo de `types.ts` muda.

---

## 6. Estados e regras

Nenhuma máquina de estados muda e não há transição nova para diagramar. O ciclo descrito em
`LLD §8.17 — Ciclo de benchmark antes do Plano` e no PRD da F08 continua idêntico; a tabela abaixo
resume o que permanece de cada dono e onde esta funcionalidade só troca o texto:

| Regra/estado | Dono | Tratamento na F16 |
|---|---|---|
| Meta nova/edição/regeneração em espera (`pending_benchmark`) | `LLD §8.17`, `§9` | Textos de espera, campo do dia, botão e diálogo; nenhuma mudança de fluxo |
| Falha ao gerar o teste (`benchmark_failed`) e retry | `LLD §8.17`, `§9` | Textos de erro e retry; mesmo estado, mesma rota e mesma trava |
| Verificação do trecho de 3 km e geração automática do Plano | `LLD §8.9`, `§8.15`, `§8.17` | Textos de resultado/repetição e notas; mesma extração e mesmos disparos |
| Falha ao gerar o Plano (`plan_failed`) e retry | `LLD §8.17`, `§9` | Texto de erro/retry já alinhado; nenhuma mudança de retry |
| Exceção abaixo de 12 anos e composição 12–13 | `LLD §8.15`, `§8.17`, `§13.2` | Avisos e fallback específicos de menor; mesma política e mesma composição |
| Histórico `superseded` e restauração da Meta anterior | `LLD §8.17` | Nenhuma mudança |
| Calibração do plano (evidência e texto) | `LLD §8.16` | Só o texto de evidência insuficiente legada; nenhuma regra de evidência ou aplicação muda |
| Coach indisponível, chat, failover de IA e notificações | `LLD §9`, `§11`, `§12`; ADR-0003 | Só o texto fixo de indisponibilidade/fallback; prompt, resumo de IA, chat e failover intactos |

### 6.1 Invariantes do `HLD §9` tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Nenhuma consulta, rota ou ação muda; os textos só descrevem dados do próprio atleta |
| 7 — IA não aplica mudanças | O fallback é texto fixo do servidor; prompt e resumo de IA não são alterados e a IA não grava dados |
| 8 — Segurança por idade | A mensagem distingue o atleta abaixo de 12 anos; a política de idade e a composição do teste continuam aplicadas no servidor |
| 9 — Contrato de API | Nenhuma rota, campo, status ou código muda; banco/API seguem em `snake_case` e o frontend mantém a conversão para `camelCase` |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` são da
skill `to-tasks`; esta seção registra a decomposição criada.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`backend-athlete-copy`](./tasks/01-backend-athlete-copy/task.md) | Textos fixos do backend nos fluxos de Meta, Plano, erro, retry e Calibração com "teste de 3 km"; fallback adulto e de menor; limpeza da nota de repetição nova e anterior; specs existentes ajustados e verdes; documentos do escopo atualizados | — |
| `02` | [`frontend-athlete-copy`](./tasks/02-frontend-athlete-copy/task.md) | Telas `/goal`, `/training-plan`, `calibration-card` e rótulo de sessão com "teste de 3 km", "Dia do teste de 3 km" e botão "Salvar Meta"; avisos de espera, falha, retry e indisponibilidade do coach (adulto e menor); `npx tsc --noEmit` e roteiro manual executados | `01` |

**Ondas.** 1: `01`. 2: `02`.

**Decisões compartilhadas.** Os textos de referência do PRD §5 e a decisão §2.1 (termos canônicos
preservados em código/API/documentos) valem para as duas tarefas; a tarefa `02` depende de `01`
para o roteiro manual validar também as mensagens e notas devolvidas pelo backend.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmado com o usuário: não criar ponto de teste novo nem runner de frontend. O nível mais alto
já existente cobre as mensagens e notas fixas do backend; o frontend continua provado por
`npx tsc --noEmit` e roteiro manual, como manda `.opencode/rules/tests.md` e `LLD §18.3 — Testes
existentes`.

| Ponto | Spec | Prova |
|---|---|---|
| `GoalsService` | `src/goals/goals.service.spec.ts` (existe) | Fallback de coach indisponível para adulto e para menor de 12 anos; mensagem em pt-BR do erro `INVALID_BENCHMARK_DATE`; escopo por usuário e escolhas de avaliação sem regressão |
| `TrainingPlansService` | `src/training-plans/training-plans.service.spec.ts` (existe) | Notas da sessão pendente e de sessão `benchmark` com "Teste de 3 km:", texto de base do Plano (verificado e conservador por idade) sem "Sessão de benchmark"/"Benchmark de 3 km", mensagem de `AGE_POLICY`; geração/retry/remarcação sem regressão |
| `ActivityMatcherService` | `src/training-plans/activity-matcher.service.spec.ts` (existe) | Nota de repetição nova anexada quando não há trecho; sucesso remove a nota nova e a nota anterior; mensagem de `ACTIVITY_BEFORE_BENCHMARK` nova; elegibilidade e disparo do Plano inalterados |
| `plan-calibration` | `src/training-plans/plan-calibration.spec.ts` (existe) | Texto de evidência insuficiente com "teste de 3 km" e mensagem do Plano novo inalterada; regra de evidência sem regressão |
| `recent-evidence` (opcional) | `src/training-plans/recent-evidence.spec.ts` (existe) | Extração do trecho de 3 km e texto fixo da nota de repetição sem regressão; não criar spec novo |

O helper `src/utils/benchmark-date.ts` não tem spec próprio e não ganha um novo: a mensagem é
observada pelos erros de `GoalsService`/`TrainingPlansService` nos specs existentes. O frontend
fica sem teste automatizado novo (`LLD §18.3`).

### 8.2 Cenários de unidade obrigatórios

- `GoalsService.assess` com falha/invalidez da IA devolve `coachAvailable = false` e o resumo de
  referência adulto; com atleta de 11 anos devolve o resumo de menor sem prometer teste de 3 km nem
  queda para "gerar o plano com uma base conservadora" no caso adulto; a tentativa de nova
  avaliação continua possível e não grava nada.
- A recusa de data inválida/ausente em `POST /goals`, `PUT /goals/:id` e
  `POST /training-plans/regenerate` mantém `400 INVALID_BENCHMARK_DATE` e a mensagem em pt-BR com
  "teste de 3 km"; a validação de data e o comportamento abaixo de 12 anos não mudam.
- O plano pendente criado para 12+ tem notas com "Teste de 3 km:" e os blocos/orientação por
  esforço, sem pace numérico e sem bpm; a sessão `benchmark` gerada por `buildBenchmarkSession`
  também usa "Teste de 3 km:"; nenhum texto novo gerado contém "Sessão de benchmark" nem
  "Benchmark de 3 km".
- A base do Plano (`describePlanBasis`) do menor usa "teste de 3 km" e "base conservadora da sua
  faixa de idade"; o Plano após verificação usa "Teste de 3 km verificado"; a geração continua sem
  Sessão de benchmark na semana 1 e sem mudar paces, volume ou estados.
- `ActivityMatcherService` anexa a nota nova quando a Atividade não tem trecho de 3 km
  identificável, mantém o pareamento e não gera Plano; quando uma Atividade corrigida tem sucesso,
  grava o Benchmark verificado, limpa a nota nova e também a nota anterior (sessões criadas antes
  da F16), e dispara o Plano; a mensagem de `ACTIVITY_BEFORE_BENCHMARK` usa "teste de 3 km".
- A mensagem de `AGE_POLICY` ao tentar criar plano pendente abaixo de 12 anos usa "teste de 3 km";
  o fluxo normal abaixo de 12 continua gerando o Plano conservador direto.
- A constante de evidência insuficiente da Calibração usa "teste de 3 km"; a mensagem do Plano novo
  e o cálculo de `missingEvidence`/`hasCalibrationEvidence` continuam iguais.

### 8.3 Roteiro manual

Frontend: `npx tsc --noEmit` e os passos abaixo, com backend de pé se possível; quando a mensagem
vier do backend, confirmar o texto recebido na tela. Não iniciar nem encerrar servidores ou
containers sem pedido explícito (`AGENTS.md`).

1. Abrir `/goal` para criação: conferir "Dia do teste de 3 km" com asterisco, a explicação completa
   do teste, o resumo com "Dia do teste de 3 km" e "O teste de 3 km será criado antes do Plano" e o
   botão "Salvar Meta"; não deve aparecer "Sessão de benchmark", "Benchmark de 3 km" nem "parear".
   Testar data ausente/passada/igual ou posterior à meta e conferir o erro em pt-BR com "teste de
   3 km" sem criar sessão.
2. Salvar a Meta com atleta de 12 anos ou mais: conferir o redirecionamento para `/training-plan`, o
   aviso "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida.",
   o plano pendente com o selo "Teste de 3 km" e as notas iniciando em "Teste de 3 km:"; conferir
   o mesmo selo em "Próximo Treino" no `/dashboard`.
3. Editar a Meta em espera: conferir "Salvar Alterações", o mesmo rótulo/explicação e que não
   mudar o dia mantém a mesma sessão; mudar o dia remarca sem duplicar (inclusive se o dia anterior
   já passou). Editar uma Meta ativa/regenerar em `/training-plan`: conferir descrição, rótulo e
   explicação do diálogo "Regerar plano" com "teste de 3 km"; data inválida mostra erro em pt-BR;
   data válida preserva o Plano anterior como histórico.
4. Com o coach disponível (ou simulado), conferir que a Avaliação mantém as evidências e as
   escolhas "usar o valor conservador"/"manter meu valor"; os rótulos de Benchmark declarado/
   verificado e de origem devem usar "Teste de 3 km". Com o coach indisponível, conferir o resumo
   de fallback adulto, o aviso "O coach está indisponível agora... O Plano só será gerado depois
   do teste de 3 km.", o botão "Tentar novamente" e que salvar a Meta continua possível; para
   atleta abaixo de 12 anos, conferir o aviso e o resumo específicos de menor, sem prometer teste.
5. Na página do Plano, conferir o título "Plano aguardando o teste de 3 km", o corpo com o texto
   de espera, o diálogo "Sem pace prescrito" e a ausência de "Sessão de benchmark"/"parear" nos
   estados de espera, falha e retry. Simular `benchmark_failed`: título "Erro ao gerar seu teste de
   3 km", corpo de referência, botão "Tentar novamente" chamando o retry; simular `plan_failed`:
   conferir o texto de referência do Plano e o retry.
6. Parear uma Atividade com trecho de 3 km identificável: conferir o resultado em linguagem simples
   (Benchmark verificado, Plano gerado, aviso de espera removido). Repetir com Atividade sem trecho:
   o vínculo fica, o Benchmark não muda, o Plano não é gerado, a sessão e o cartão da Meta mostram
   a orientação "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o
   teste de 3 km para eu gerar seu Plano."; uma Atividade corrigida na mesma sessão gera o Plano e
   remove a nota de repetição. Tentar parear Atividade anterior à criação do teste e conferir a
   recusa em pt-BR com "teste de 3 km".
7. Conferir o cartão da Meta salvo: "Dia do teste de 3 km", "Tempo do teste de 3 km" e o estado de
   espera com o texto de referência; abaixo de 12 anos, conferir o aviso de idade com "seu Plano
   será gerado com a base conservadora da sua faixa de idade" e, após salvar, o Plano conservador
   direto sem teste de 3 km.
8. Abrir a **Calibração do plano** em um Plano legado sem evidência: conferir o texto "Falta
   concluir o teste de 3 km ou pelo menos duas sessões do plano..." e o item "Teste de 3 km não
   concluído."; em um Plano novo, conferir apenas o texto das duas sessões do plano; confirmar que
   evidência, aplicação e rejeição continuam iguais.
9. Com duas contas, confirmar que nenhuma tela, mensagem ou ação exibe ou altera dados da outra
   pessoa. Abrir um Plano e uma sessão antigos gravados antes da atualização: confirmar que os
   textos já persistidos não foram reescritos (limitação registrada) e que o comportamento não
   mudou.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
|---|---|
| 1, 2, 3, 4 | Roteiro 1 e validação em `GoalsService`/specs existentes |
| 5 | Specs de avaliação existentes e roteiro 4 |
| 6, 7 | Spec de `GoalsService` (fallback adulto/menor) e roteiro 4 |
| 8 | Roteiro 2 e specs de `TrainingPlansService` (plano pendente/leituras) |
| 9 | Specs de `GoalsService`/`TrainingPlansService` e roteiro 3; regra não alterada |
| 10 | Spec de `GoalsService`/`TrainingPlansService` e roteiros 4 e 7 |
| 11 | Tabelas §2.2/§2.3, specs de backend e roteiros 1–8 |
| 12 | Specs de `TrainingPlansService` (notas/edição) e roteiro 5 |
| 13, 14 | Spec de `ActivityMatcherService` e roteiro 6 |
| 15, 16 | Roteiro 5 e specs de retry/notas existentes |
| 17 | Specs de `TrainingPlansService` e roteiro 3 |
| 18 | Spec de `plan-calibration`, regra de `§8.16` sem alteração e roteiro 8 |
| 19 | Suíte existente da F08 (sem mudança de lógica) e roteiros 2–7 |
| 20 | Nenhuma alteração em `AiService`, chat e failover; spec existente e roteiro 4 |
| 21 | Specs de escopo por `userId` existentes e roteiro 9 |
| 22 | Roteiro 1–8 em pt-BR e estados de carregamento/erro/vazio existentes |

---

## 9. Riscos e questões em aberto

### Riscos

- **Textos antigos e resumo de IA.** Por decisão de escopo, notas/`coachNotes` já gravados antes da
  F16 e o resumo gerado pela IA quando o coach está disponível não são reescritos; eles podem
  continuar usando "Sessão de benchmark"/"Benchmark de 3 km" em dados antigos ou em texto gerado.
  O fallback fixo e os fluxos novos usam a linguagem de teste de 3 km. A limitação fica registrada
  no `LLD §20` e não é uma regressão das regras.
- **Duplicação de textos entre projetos e telas.** A nota de repetição, a mensagem da Calibração e
  as mensagens de espera/erro têm cópias no frontend e no backend. A tabela §2.2/§2.3 fixa os
  textos e os specs existentes cobrem os do backend; uma cópia editada em só um lugar pode
  divergir e é pega pelo roteiro manual. Não se cria módulo novo de cópia para não ampliar o
  escopo além de texto.
- **Limpeza da nota de repetição em sessões anteriores.** `ActivityMatcherService` precisa
  reconhecer a nota anterior além da nova ao remover a nota no sucesso; sem isso, uma sessão criada
  antes da F16 poderia ficar com o texto antigo depois de um pareamento corrigido. Os dois textos
  são constantes e o spec existente prova a remoção.
- **Idade indefinida na Avaliação do coach.** `GoalsService.assess` usa a mesma regra de menor de
  12 anos do serviço; sem data de nascimento/idade disponível, cai no fallback adulto, como o
  restante da política atual. Não há nova regra de idade.

### Questões em aberto

As decisões desta spec foram confirmadas com o usuário (escopo de UI + mensagens fixas do backend,
sem reescrita de dados legados ou alteração do prompt/resumo de IA; pontos de teste existentes sem
runner novo; fallback e aviso específicos para atleta abaixo de 12 anos). Continua em aberto,
como no PRD e no `product brief`:

- [ ] **Metas numéricas do product brief** (métricas de adesão/aceite e metas de produto) — não
      travam a implementação; a spec só registra a entrega de clareza que permite medi-las.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: nenhuma coluna ou tabela muda.
- **Fuso do atleta** — convive: a validação do dia continua usando o fuso local do servidor; só o
  texto da mensagem muda.
- **Benchmark e extração (F07)** — convive: a extração do trecho de 3 km e a regra abaixo de 12
  anos continuam as mesmas; a orientação de repetição só troca a redação.
- **Textos legados e resumo de IA** — nova limitação registrada no `LLD §20`: dados já gravados e
  o resumo de IA não são reescritos nesta funcionalidade.
- **Testes e lint** — convive: sem runner de frontend novo e sem mudança no CI; specs existentes
  cobrem as mensagens do backend e o roteiro manual cobre a interface.

### Documentos atualizados antes da spec

O HLD, o LLD e o design system receberam o delta planejado da F16 nesta mesma alteração, marcado
`(F16, planejado)`: `HLD §5.1`, `§5.2`, `§6.13` e `§11`; `LLD §8.15`, `§8.17`, `§17.5`, `§17.6` e
`§20`; `docs/design-system.md` (rótulo de `benchmark` em `training-display.ts`). Na implementação,
remover o marcador `(F16, planejado)` e completar o as-built. Nenhuma ADR nova é necessária; a
funcionalidade não muda arquitetura, contrato, dados nem metodologia.
