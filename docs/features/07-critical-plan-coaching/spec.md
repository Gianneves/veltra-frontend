# Spec — Critical plan coaching

> **Status:** pronto
> **Funcionalidade:** `F07`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md)
> **Design system:** [docs/design-system.md](../../design-system.md)

---

## 1. Objetivo técnico

Construir o **coach crítico** em quatro caminhos que compartilham a mesma evidência recente do
atleta: a **Avaliação do coach** antes de criar/editar a Meta e gerar o plano, a **Sessão de
benchmark** para medir o Benchmark de 3 km quando falta evidência ou o valor declarado conflita com
o histórico, o **contexto rico** de corridas recentes usado por chat, Balanço semanal, revisão do
plano e Insight por corrida, e a **Calibração do plano** após a primeira Semana do plano. Paces,
volume, longão, fases, taper, deload e guarda de salto seguem a metodologia já registrada na
[ADR-0005](../../adr/0005-evidence-based-plan-methodology.md) e no `LLD §8.3 — Cálculo de paces` a
`LLD §8.7 — Construção das sessões`.

O comportamento de produto está no [PRD](./prd.md) §3 e §5; este documento decide a mecânica de
extração, o contrato das rotas novas, o ciclo de vida da Calibração do plano e o que cada camada
altera. O que já está no LLD não é reaberto: a geração de plano usa `LLD §8.2 — Geração do plano` e
`§8.3`–`§8.7`, o perfil usa `LLD §8.11 — Perfil do atleta`, a edição usa `§8.8 — Edição de sessão`,
o pareamento usa `§8.9 — Pareamento de atividades`, a segurança por idade usa `§13 — Health`, a IA
usa `§12 — AI service` e a interface segue `§17 — Frontend`. Diagnóstico, prescrição médica, força,
outras modalidades, push e atualização retroativa de planos antigos continuam fora (PRD §6).

---

## 2. Decisões de implementação

### 2.1 A evidência recente sai de voltas e de uma janela de 90 dias

Os **Melhores tempos recentes** são calculados por um construtor puro a partir das corridas do
atleta nos últimos 90 dias, nas seis distâncias de referência do `LLD §8.3 — Cálculo de paces`
(3, 5, 10, 15, 21,0975 e 42,195 km):

1. Para cada corrida com distância ≥ alvo e pace médio válido entre `MIN_PACE` (150 s/km) e
   `MAX_PACE` (600 s/km), o melhor esforço no alvo é o melhor trecho contíguo de voltas (`laps`)
   cuja soma de distância alcança o alvo; a última volta entra proporcionalmente à distância que
   falta, ao pace médio daquela volta. Voltas com distância ou tempo inválidos são descartadas.
2. Sem voltas válidas que alcancem o alvo, o trecho inteiro é a referência: `tempo = pace médio da
   corrida × distância alvo`, como já diz o `LLD §8.3`.
3. O melhor tempo de cada distância é o menor entre as corridas elegíveis; pace resultante fora de
   150–600 s/km é descartado. A evidência guarda a origem (`laps` ou `corrida inteira`) e a data.
4. O **desempenho de referência** é o maior VDOT entre os Melhores tempos recentes e o Benchmark de
   3 km **verificado** pela Sessão de benchmark. O Benchmark declarado na Meta nunca entra como
   candidato de pace nem eleva o nível (`LLD §8.11`).
5. O tempo equivalente de 3 km é obtido resolvendo o tempo `t` do modelo VDOT/Daniels para 3 km no
   desempenho de referência; é ele que sinaliza inconsistência do Benchmark declarado (§2.3).

O **esforço relativo** vem do `suffer_score` do Strava, gravado em `activities.suffer_score` no
detalhe da atividade. Ausência de `suffer_score`, de FC ou de voltas é **falta de evidência**, nunca
esforço leve nem prova de dado favorável (`PRD §5`, critério 12).

Origem: PRD §3 fluxos 3 e 5, §5 critérios 9, 10 e 12; `LLD §8.3`; `LLD §8.11`; ADR-0005.

### 2.2 A geração do plano só usa evidência demonstrada e mantém o plano antigo intacto

Quando `recentForm.hasData` é verdadeiro (pelo menos três corridas nas três semanas anteriores à
semana atual, `LLD §8.11`), os Melhores tempos recentes dos últimos 90 dias entram no cálculo de
VDOT, paces e meta; o Benchmark verificado também entra. quando não há evidência recente, a Meta declarada em nada acelera o plano:

- se existe Benchmark verificado, ele é a evidência de desempenho; sem ele, o plano usa a base
  conservadora do nível (`LLD §8.3`, fallback);
- o nível de volume vem do histórico demonstrado recente; a maior corrida declarada e o Benchmark
  declarado não alimentam nível, pace, volume nem longão — servem só à Avaliação do coach;
- um Benchmark declarado inconsistente **mantido** por iniciante/novice cai no fallback conservador
  e recebe Sessão de benchmark; para intermediário/avançado o desempenho demonstrado prevalece e o
  Benchmark declarado continua ignorado (`LLD §8.3`, "desempenho demonstrado prevalece").

A metodologia de volumen, teto efetivo, fases, taper, deload, 80/20 e guarda de salto de sessão
única é a registrada em `LLD §8.4 — Volume e longão` a `§8.7 — Construção das sessões`; a
implementação troca os cálculos atuais pela metodologia registrada, sem criar regra paralela.
Planos já existentes não são recalculados: a metodologia vale para geração e regeneração explícita
da Meta (`PRD §5`, critério 20).

Origem: PRD §3 fluxos 3 e 5, §5 critérios 9, 10, 11 e 20; `LLD §8.2`, `§8.3`, `§8.4`, `§8.11`;
ADR-0005.

### 2.3 A Avaliação do coach é uma prévia sem persistência

Criar ou editar a Meta passa a ter duas chamadas, sem rascunho nem estado novo na Meta:

1. `POST /goals/assessment` recebe os dados da Meta que a pessoa quer salvar (e, na edição, o
   `goalId` para ler o Benchmark verificado já existente) e devolve a Avaliação do coach sem gravar
   nada.
2. A tela mostra resumo, evidências e inconsistências. A pessoa escolhe, por inconsistência, entre
   "usar o valor conservador" e "manter meu valor".
3. `POST /goals` ou `PUT /goals/:id` recebe `assessmentChoices` e grava a Meta com os valores
   escolhidos, depois dispara a geração/regeneração do plano como hoje (`LLD §8.2`, `LLD §9`).

As verificações são determinísticas e vivem em helper puro; o modelo de IA novo `goal_assessment`
(`LLD §12`) só redige o `summary` em pt-BR a partir do contexto e das inconsistências já calculadas.
Se o fornecedor não estiver configurado, falhar, estourar o timeout ou devolver saída inválida, a
Avaliação continua com os dados determinísticos e o texto fixo do PRD ("Coach indisponível"), com
`coachAvailable: false`; a tela oferece tentar de novo e não bloqueia o salvar. Sem escolha explícita
para uma inconsistência, o servidor aplica o valor conservador (padrão seguro); `"keep"` só vale
quando enviado.

Regras determinísticas (todas em pt-BR, com os textos de referência do PRD §5):

| Código | Inconsistência | Valor conservador |
|---|---|---|
| `BENCHMARK_INCONSISTENT` | Benchmark declarado (não verificado) mais de 5% mais rápido que o tempo equivalente de 3 km dos Melhores tempos recentes (`declarado < 0,95 × equivalente`) | tempo equivalente de 3 km arredondado em segundos |
| `RACE_TARGET_AGGRESSIVE` | `targetTime` informado e veredito de `assessRaceTarget` igual a `agressiva` (`LLD §8.3`) | tempo previsto realista (`realisticPace × distância`), em segundos |
| `RACE_TARGET_IMPROBABLE` | mesmo cálculo com veredito `improvavel` | mesmo tempo realista |
| `LONGEST_RUN_DECLARED` | maior corrida declarada mais de 25% acima da maior corrida demonstrada nos últimos 90 dias | distância e tempo da maior corrida demonstrada nos últimos 90 dias |
| `TRAINING_DAYS` | dias pedidos acima de `maior(3, corridas por semana recentes + 1)` para iniciante/novice com histórico, ou acima de 4 dias sem evidência recente | `dias sugeridos = piso(limite)` (nunca abaixo de 3), com `runDays` reduzido preservando o dia do longão e os dias escolhidos em ordem da semana |

Ao escolher `conservative`, o servidor ajusta os campos correspondentes da Meta antes de salvar:
`threeKmTime` (e mantém `threeKmVerifiedAt` nulo se era declarado), `targetTime`,
`longestRunDistance`/`longestRunTime`, `daysPerWeek`/`runDays`. Ao escolher `keep`, a Meta mantém o
valor informado; o plano segue as regras de §2.2 e, no caso de Benchmark inconsistente mantido por
iniciante/novice, cria a Sessão de benchmark (§2.4). A tela não persiste a Avaliação; reabrir a
edição recalcula a prévia com os dados atuais.

`assessmentChoices` é uma lista `[{ code, choice: "conservative" | "keep" }]`; código desconhecido
ou escolha inválida devolve `400 INVALID_ASSESSMENT_CHOICE`. A lista não é persistida.

Origem: PRD §3 fluxos 1, 2 e 11, §5 critérios 1–5; `LLD §9 — Goals`; `LLD §12`;
`LLD §19.1 — Novo endpoint autenticado`; `LLD §19.4 — Nova regra de IA`; ADR-0003; HLD §9, itens 1,
2, 7 e 9.

### 2.4 A Sessão de benchmark mede o trecho de 3 km e atualiza o Benchmark verificado

A Sessão de benchmark é uma sessão de corrida de primeira Semana do plano, do tipo novo
`benchmark`, gerada quando:

- o atleta não tem evidência recente (`!recentForm.hasData`), ou
- o nível calculado é iniciante/novice e o Benchmark declarado está inconsistente e foi mantido na
  Avaliação.

Ela ocupa o lugar da **qualidade principal** da semana 1 (se houver duas qualidades, a secundária
permanece), não acrescenta uma sessão extra e o seu volume total entra em
`training_plans.plannedWeeklyKm`. Composição padrão:

- aquecimento leve de 2 km;
- 3 km fortes no pace de `interval` calculado para o plano;
- desaquecimento leve de 1,5 km;
- distância total de 6,5 km, `plannedPace` igual ao pace de `interval` e notas com os três blocos.

Ela respeita a política de idade (`LLD §13.2`): quando a distância total de 6,5 km não é permitida
para a idade, o aquecimento/desaquecimento encolhem para 1 km e 0,5 km (total 4,5 km, mantendo os
3 km fortes); se ainda assim a política não permitir (idade abaixo de 12 anos), a sessão não é
criada e o plano permanece na base conservadora. A sessão é editável e pareável como as demais
(`LLD §8.8`, `LLD §8.9`), conta como qualidade para os limites de idade e para as métricas do
Balanço semanal, e fica fora do corte automático do ajuste de volume (`LLD §8.10`), como a prova.

Quando uma atividade é vinculada à sessão `benchmark` (automático, IA, manual, webhook, resync ou
backfill), o serviço extrai o resultado do trecho de 3 km forte:

1. procura a melhor sequência contígua de voltas cuja soma de distância fique entre 2,85 e 3,15 km
   (3 km ± 5%); se a atividade inteira tiver 2,85–3,15 km e não houver voltas, ela própria é
   candidata; a última volta entra proporcionalmente ao que falta para completar 3 km;
2. descarta candidatos com pace fora de 150–600 s/km; escolhe o de menor tempo e normaliza o tempo
   para exatamente 3.000 m pelo pace do trecho, arredondando em segundos;
3. com resultado identified, grava `goals.threeKmTime`, marca `goals.threeKmVerifiedAt = agora` e
   limpa `goals.benchmarkRetryAt`; o Benchmark verificado passa a entrar na evidência dos próximos
   cálculos (geração e Calibração);
4. sem trecho identificável, não altera `threeKmTime` nem `threeKmVerifiedAt`, grava
   `benchmarkRetryAt = agora` e anexa às notas da sessão o texto fixo do PRD ("Não encontrei o trecho
   de 3 km forte na sua atividade..."); a conclusão da sessão continua valendo como evidência para a
   Calibração do plano.

O resultado da extração é aplicado no momento do vínculo da atividade, em qualquer caminho que
conclua a sessão; o vínculo já grava `completed = true` e os campos realizados como em
`LLD §8.9`, sem mudar o comportamento de pareamento.

Origem: PRD §3 fluxos 4 e 5, §5 critérios 6–8 e 11; `LLD §8.3`, `§8.4`, `§8.7`, `§8.8`, `§8.9`,
`§8.10`, `§8.11`; `LLD §13.2`; HLD §9, itens 3, 4, 7, 8 e 10.

### 2.5 O contexto rico de corridas recentes é um construtor puro compartilhado

Um construtor puro novo monta um **resumo rico das corridas recentes** (até 10 corridas, janela de
90 dias) com: data local, nome, distância, tempo, pace médio, FC média e máxima (ou marcador de
ausência), elevação, cadência, esforço relativo (`suffer_score`, ou ausência), resumo das voltas
(quantidade e distâncias/tempos/pace por volta, ou ausência) e a lista de Melhores tempos recentes
com origem (`laps`, corrida inteira ou Benchmark verificado), tempo, pace e data. A ausência de um
campo é escrita explicitamente como ausência, nunca como zero favorável.

O mesmo bloco JSON/texto é incluído nos quatro contextos, no ponto mais alto de cada um:

- `CoachService` no contexto do chat (`LLD §11.3 — Contexto enviado à IA`);
- `plan-review-context` na revisão do plano da geração e do backfill (`LLD §8.2`);
- `weekly-review-context` no Balanço semanal e no hash de insumo (`LLD §11.9 — Balanço semanal`);
- `activity-insight-context` no Insight por corrida (`LLD §10 — Insights e aderência`).

Os prompts dos quatro fluxos recebem as mesmas regras de postura crítica: usar somente os dados
fornecidos; questionar pedido ou dado incompatível com o resumo recente antes de propor mudança;
tratar ausência de FC, esforço relativo ou voltas como falta de evidência; não propor pace, volume ou
longão acima do que o histórico demonstrado sustenta. O chat continua sem gravar mudança: qualquer
proposta continua passando por `LLD §11.7 — Validação` e pela ação do atleta.

Origem: PRD §3 fluxo 6, §5 critérios 12 e 13; `LLD §10`, `§11.3`, `§11.4`, `§8.2`, `§11.9`;
`LLD §19.4`; HLD §9, item 7; ADR-0002.

### 2.6 A Calibração do plano é um artefato por semana 1, gerado na leitura e decidido pelo atleta

A Calibração do plano vive em uma entidade própria `plan_calibrations`, uma por plano da semana 1
(`planId` único, FK `training_plans` com `ON DELETE CASCADE`), no molde do Balanço semanal:

- **Sem evidência suficiente** (sem Benchmark concluído e menos de duas sessões do plano
  concluídas na semana 1) não existe linha nem proposta: a leitura devolve `not_enough_evidence` com
  o que falta e o texto fixo do PRD. Semana 1 futura devolve `not_started`; sem plano da semana 1 do
  Plano vigente devolve `no_plan`.
- **Com evidência** (Benchmark concluído ou pelo menos duas sessões concluídas), a leitura da
  semana 1 ou do dashboard cria a linha em geração determinística, sem depender de IA; o plano não
  muda até a decisão do atleta.
- **Enquanto a semana 1 está aberta**, a linha fica `partial` e é atualizada na leitura quando o
  hash do insumo muda (sessões, atividades, Benchmark verificado, perfil, dados recentes e estado
  futuro do plano); hash igual não recalcula. No primeiro dia depois do domingo da semana 1, a
  primeira leitura gera o retrato final, marca `final`, preenche `finalizedAt` e a partir daí o
  conteúdo não muda mais.
- **Aplicar ou rejeitar** grava a decisão uma única vez (`status` vira `applied` ou `rejected`,
  `decidedAt` e `decisionReason`). Depois disso não nasce outra Calibração para a mesma semana 1.
  Aplicar conta como aceite e rejeitar como rejeição na métrica "Aceite de proposta".
- A Calibração fica disponível na semana 1 e no dashboard enquanto for a mais recente do Plano
  vigente; deixa de ser aplicável quando o plano deixa de ser vigente ou não há mais sessão futura
  para alterar (`applicable = false`), sem apagar o registro. Excluir a Meta apaga o plano e, em
  cascata, a Calibração, sem geração em background para o plano removido.

O cálculo da proposta reaproveita a metodologia e os helpers puros da geração (`LLD §8.3`–`§8.7`),
com o perfil e a evidência atuais (incluindo o Benchmark verificado e as atividades recentes), e
**só considera sessões futuras**: semana 1 nunca entra, semanas passadas não entram, dias passados
ou sessões concluídas não entram, e semanas com `frozenAt` do F06 são preservadas sem alteração.
A proposta registra paces antes/depois e, por semana com alteração, volume planejado e longão
antes/depois e as sessões que mudam (dia, tipo, distância e pace antes/depois). A aplicação roda em
transação com a mesma ordem de trava plano → sessões de `LLD §8.8`, recalcula **o pacote inteiro**
de uma vez, preserva dias, tipos, conclusões, vínculos e a data da Meta, revalida a política de
idade e a guarda de salto de sessão única (`LLD §13.2`, `§8.4`), grava o novo `plannedWeeklyKm` das
semanas tocadas e só então marca `applied`; erro de regra não altera o plano nem grava
decisão. Rejeitar não toca no plano e aceita motivo opcional de até 500 caracteres.

As rotas novas são autenticadas, escopadas pelo usuário e entram no `HLD §8 — Superfície da API`:

- `GET /training-plans/calibration` — visão da Calibração do Plano vigente;
- `POST /training-plans/calibration/retry` — nova tentativa quando a geração falhou;
- `POST /training-plans/calibration/:calibrationId/decision` — `{ decision: "applied" | "rejected",
  reason? }`.

A geração roda sob a trava `plan-calibration:attempt:<planId>` (`SET NX`, 60 s, `LLD §16`), com
tolerância a Redis fora como no Balanço. Falha de geração grava `failed` com mensagem fixa em pt-BR
e a tela oferece tentar de novo; o plano e a semana 1 continuam acessíveis (`PRD §5`, critério 23).

Origem: PRD §3 fluxos 7–10 e 13, §5 critérios 14–19, 21, 23 e 25; `LLD §4.1`, `§4.2`, `§8.1`,
`§8.3`–`§8.7`, `§8.8`, `§8.13`, `§13.2`, `§16`, `§19.1`, `§19.2`; HLD §9, itens 1, 3, 7 e 8;
ADR-0002; ADR-0005.

### 2.7 A interface usa os componentes e contratos existentes

A Avaliação do coach entra na própria página `/goal` como etapa de confirmação antes de salvar a
Meta: resumo, evidências, cartões de inconsistência com as duas ações por item, estado de coach
indisponível com "Tentar novamente" e botão de confirmar. Sem nova rota, item de sidebar ou Server
Action.

A Calibração do plano usa um componente reutilizável novo `calibration-card` em
`src/components/ui`, no molde do `weekly-review-card`: estados `not_enough_evidence`, `failed`
(erro em pt-BR + tentar de novo), proposta com resumo e diff de paces/semanas/sessões, ações
"Calibrar plano" (aplicar tudo) e "Rejeitar" com campo de motivo opcional, e estados `applied` /
`rejected` com a decisão registrada. Aplicar recarrega os planos afetados. O cartão aparece na
semana 1 da página `/training-plan` e no dashboard enquanto for a Calibração mais recente do Plano
vigente, e não é renderizado em `no_plan` ou `not_started`.

A Sessão de benchmark entra nos tipos visuais de `lib/training-display.ts` (rótulo, cor e ícone),
nos tipos de `lib/api/types.ts` e nas telas que já renderizam sessões; o aviso de repetir o
Benchmark aparece nas notas da sessão e no estado do Goal. O Goal recebe os campos de Benchmark
verificado/reenvio na resposta. Nenhuma rota nova de página, sidebar ou runner de frontend.

Origem: PRD §3 fluxos 1, 2, 7–11, §5 critérios 1–5, 18 e 23; `LLD §17.3`, `§17.5`, `§17.6`;
`docs/design-system.md`; HLD §5.1.

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `training-plans/recent-evidence.ts` (helper puro) | planejada | Melhores tempos recentes a partir de voltas/corrida inteira; VDOT/Daniels; paces E/M/T/I/R/G; tempo equivalente de 3 km; inconsistência de Benchmark | `§8.3` |
| `training-plans/plan-methodology.ts` / helpers puros de volume e sessões | planejada | Volume com teto efetivo, fases, deload, taper e guarda de salto; composição da Sessão de benchmark | `§8.4`–`§8.7` |
| `training-plans/athlete-profile.service.ts` | existe | Usa a evidência recente (laps + Benchmark verificado), ignora declarado em nível/pace, mantém forma recente dos 3 semanas; expõe Melhores tempos recentes | `§8.11`, `§8.3` |
| `training-plans/race-target.ts` | existe | Passa a receber o pace previsto do VDOT e mantém veredito/ ganho máximo por nível | `§8.3` |
| `training-plans/activity-features.ts` | existe | Features de corrida continuam; pode reutilizar o extrator de voltas sem duplicar critério | `§8.11`, `§8.3` |
| `training-plans/training-plans.service.ts` | existe | Geração com nova metodologia e Sessão de benchmark; recálculo e aplicação da Calibração em transação; normalizações e leitura atuais preservadas | `§8.2`–`§8.7`, `§8.1`, `§8.8` |
| `training-plans/plan-calibration.ts` (helper puro) | planejada | Alvo das sessões futuras, cálculo da proposta (paces/volume/longão/qualidade), hash de insumo e diff antes/depois | `§8.16` (novo) |
| `training-plans/plan-calibration.service.ts` (ou dentro de `TrainingPlansService`) | planejada | Ciclo da Calibração: estados, geração na leitura, atualização por hash, finalização no domingo, decisão aplicada/rejeitada, trava e escopo | `§8.16`, `§16` |
| `training-plans/plan-calibrations.controller.ts` (ou rotas no controller de planos) | planejada | `GET`, `retry` e `decision`, autenticados | `§8.1`, `§19.1` |
| `training-plans/entities/plan-calibration.entity.ts` | planejada | Nova entidade `plan_calibrations`, UUID v7, FK em cascata com o plano | `§4.1`, `§4.2`, `§19.2` |
| `training-plans/entities/plan.entity.ts` / `training-session.entity.ts` | existe | Relação 1:0..1 com `plan_calibrations`; tipo de sessão aceita `benchmark` sem coluna nova | `§4.1` |
| `training-plans/activity-matcher.service.ts` | existe | Ao concluir sessão `benchmark`, chama a extração do trecho de 3 km e atualiza os campos do Goal e as notas da sessão | `§8.9`, `§8.15` (novo) |
| `training-plans/volume-adjustment.service.ts` | existe | Mantém pisos e prioridades; não corta sessão `benchmark` | `§8.10` |
| `training-plans/plan-review-context.ts` | existe | Recebe o bloco de corridas recentes e Melhores tempos recentes | `§8.2`, `§10`, `§11` |
| `training-plans/athlete-profile.service.spec.ts`, `training-plans.service.spec.ts`, `activity-matcher.service.spec.ts` | existem | Cobertura da metodologia, benchmark, calibração e vínculo | `§18` |
| `goals/goal-assessment.ts` (helper puro) | planejada | Verificações determinísticas, textos de referência e valores conservadores | `§9` |
| `goals/goals.service.ts` | existe | `assess`, aplicação de `assessmentChoices` em `create`/`update`; endpoint de prévia; cascata de exclusão já cobre calibração pelo plano | `§9`, `§8.16` |
| `goals/goals.controller.ts` e DTOs | existe | `POST /goals/assessment`, `AssessGoalDto`, `assessmentChoices` em create/update | `§9`, `§19.1` |
| `goals/entities/goal.entity.ts` | existe | Colunas `threeKmVerifiedAt` e `benchmarkRetryAt` | `§4.1` |
| `activities/entities/activity.entity.ts`, `activities.service.ts`, `dto/create-activity.dto.ts` | existe | Coluna e captura de `suffer_score`; upsert preserva detalhe | `§4.1`, `§6.2` |
| `strava/strava.service.ts` e `strava-webhook` / `users` | existe | `Activity` do Strava e mapeamento do detalhe incluem `suffer_score`; resync/login/webhook carregam o campo quando presente | `§7.3`, `§7.4` |
| `activities/recent-activity-summary.ts` (helper puro) | planejada | Resumo rico das corridas recentes compartilhado pelos quatro contextos | `§10`, `§11.3`, `§11.9` |
| `coach/coach.service.ts` | existe | Contexto do chat com o resumo rico e prompt crítico; propostas continuam validadas por `§11.7` | `§11.3`, `§11.4`, `§11.7` |
| `weekly-reviews/weekly-review-context.ts`, `weekly-reviews.service.ts` | existe | Contexto, hash e prompt do Balanço com o bloco rico; métricas incluem `benchmark` como qualidade | `§11.9` |
| `insights/activity-insight-context.ts`, `insights.service.ts` | existe | Contexto do Insight com o bloco rico e postura crítica/missing data | `§10` |
| `ai/ai.service.ts` | existe | Nova tarefa `goal_assessment` (prompt, parser `{ summary }`, timeout/teto) e diretriz crítica compartilhada nos prompts dos quatro fluxos | `§12`, `§12.1`, `§12.2`, `§19.4` |
| `ai/model-router.ts` | existe | Regra da tarefa `goal_assessment` (premium) e teto | `§12.1` |
| `redis/redis.service.ts` / chave nova | existe | `plan-calibration:attempt:<planId>` | `§16` |
| `app.module.ts` / `TrainingPlansModule` | existe | Registra entidade, controller/rotas e service da calibração; nenhum módulo novo é necessário | `§3.2` |
| `goals/goals.module.ts` | existe | Continua importando `TrainingPlansModule`; avaliação usa helpers puros e `AiService` indiretamente pelos dados de perfil ou importa `AiModule` se o resumo depender de IA | `§3.2`, `§9` |

Os módulos `weekly-reviews`, `coach`, `insights` e `strava-webhook` não trocam de dono nem criam
evento; só consomem o novo bloco e o novo campo.

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/app/(authenticated)/goal/page.tsx` | existe | Prévia da Avaliação do coach antes de salvar, escolha conservador/manter por inconsistência, baixar estado de coach indisponível e tentar de novo; envia `assessmentChoices` | `§17.6` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Renderiza `calibration-card` na semana 1; tipos visuais da Sessão de benchmark; recarrega planos ao aplicar calibração | `§17.6`, `§17.5` |
| `src/app/(authenticated)/dashboard/page.tsx` | existe | Renderiza `calibration-card` enquanto a calibração for a mais recente do Plano vigente | `§17.6` |
| `src/components/ui/calibration-card.tsx` | planejada | Cartão reutilizável da Calibração com estados, diff, aplicar/rejeitar e motivo | `§17.5` |
| `src/lib/api/goals.ts` | existe | `assessGoal`, escolhas em `createGoal`/`updateGoal` e tipagem dos resultados | `§17.3` |
| `src/lib/api/calibrations.ts` | planejada | `getCurrentCalibration`, `retryCalibration` e `decideCalibration` | `§17.3` |
| `src/lib/api/training.ts` | existe | Nenhuma rota nova de plano; leitura de plano já existe (ou reexporta calibração se necessário) | `§17.3` |
| `src/lib/api/types.ts` | existe | Tipos de Avaliação do coach, inconsistência, escolha, Benchmark do Goal, estado/diff/decisão da Calibração e `benchmark` nos tipos de sessão | `§17.3` |
| `src/lib/training-display.ts` | existe | Rótulo, cor e ícone de `benchmark` | `§17.5` |
| `src/lib/api/activities.ts` / tipos de atividade | existe | `sufferScore` no tipo de atividade, quando a API devolver | `§17.3` |

Nenhuma página nova, item de sidebar, Server Action, WebSocket ou SSE novo. O frontend continua sem
runner de testes (`LLD §18.3`).

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`; entidades
novas seguem `LLD §19.2 — Nova entidade` (UUID v7 em `@BeforeInsert`, escopo por usuário).

### 4.1 `activities`

| Coluna | Tipo | Observação |
|---|---|---|
| `suffer_score` | int nullable | Esforço relativo do Strava (`suffer_score`); preenchido pelo detalhe da atividade e nunca sobrescrito por valor ausente no upsert |

A coluna é opcional: ausência é `NULL`, tratada como falta de evidência nos contextos.

### 4.2 `goals`

| Coluna | Tipo | Observação |
|---|---|---|
| `threeKmVerifiedAt` | timestamptz nullable | Instante em que `threeKmTime` passou a vir de uma Sessão de benchmark concluída; nulo = Benchmark declarado/não verificado |
| `benchmarkRetryAt` | timestamptz nullable | Instante da última Sessão de benchmark concluída sem trecho de 3 km identificável; limpo quando uma nova extração tem sucesso |

`threeKmTime` continua sendo o tempo atual (declarado ou verificado). `threeKmVerifiedAt` distingue
os dois sem criar coluna de enum.

### 4.3 `training_sessions`

O campo `type` continua `varchar` e aceita o novo valor `benchmark`, ao lado dos tipos de corrida
existentes. Nenhuma coluna nova na sessão; o resultado do benchmark mora em `goals`, e o aviso de
nova tentativa também usa as notas da sessão.

### 4.4 `plan_calibrations` (nova)

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `weekly_reviews.userId`). |
| `planId` | uuid unique | FK `training_plans` com `ON DELETE CASCADE`; é o plano da semana 1, um único registro por plano. |
| `weekStart` | varchar | Cópia ISO da segunda-feira do plano da semana 1. |
| `status` | varchar | `partial`, `final`, `applied`, `rejected` ou `failed` (validado no serviço, sem `CHECK`). |
| `content` | jsonb nullable | `{ summary, changes }`, onde `changes` tem `paces.before/after` e `weeks[]` com `weekStart`, `plannedKmBefore/After`, `longRunKmBefore/After` e `sessions[]` com `sessionId`, `day`, `type`, `before`, `after`, `changes`. |
| `inputHash` | varchar nullable | Hash canônico do insumo da última geração bem-sucedida. |
| `generatedAt` | timestamptz nullable | Última geração bem-sucedida (parcial ou final). |
| `finalizedAt` | timestamptz nullable | Instante da finalização no domingo da semana 1. |
| `decidedAt` | timestamptz nullable | Instante da decisão do atleta. |
| `decisionReason` | text nullable | Motivo opcional da rejeição (até 500 caracteres validados no DTO). |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índices: único em `planId`; índice em `(userId, status)` para leitura da calibração atual. A
Calibração não guarda cópia de sessões nem altera o plano: `content` é a proposta congelada/atual e
a aplicação recalcula sobre as sessões existentes.

### 4.5 Sem migration

Nenhuma dessas mudanças tem migration versionada nesta entrega; desenvolvimento continua
dependendo de `synchronize` e produção da feature de migrations (`HLD §10`, `LLD §20`). Esta
funcionalidade não resolve a lacuna.

---

## 5. Interfaces

Todas as rotas são autenticadas, resolvem o usuário por `AuthSessionService.resolveUserId(req)` e
escopam por usuário; entram no `HLD §8 — Superfície da API` (`LLD §19.1`).

### 5.1 Goals

| Rota | Corpo/query | Resposta | Regras |
|---|---|---|---|
| `POST /goals/assessment` | `AssessGoalDto`: campos de criar Meta + `goalId?` na edição | `{ coachAvailable, summary, evidence, inconsistencies }` (§5.2) | Não grava nada; roda checks determinísticos; tenta o resumo de IA e cai no texto fixo se indisponível; rejeita Meta de outro atleta |
| `POST /goals` | `CreateGoalDto` + `assessmentChoices?` | Goal salvo (com campos de benchmark) | Aplica escolhas conservadoras/`keep`; regenera plano como hoje |
| `PUT /goals/:id` | `UpdateGoalDto` + `assessmentChoices?` | Goal salvo | Escopo por usuário; aplica escolhas e regenera conforme `LLD §9` |
| `DELETE /goals/:id` | — | `{ deleted, id }` | Já remove planos em transação; a cascata de `plan_calibrations` sai pelos planos (`LLD §9`, `§4.2`) |

Códigos novos de erro seguem `BadRequestException({ code, message })` (`LLD §2`):

| Código | Situação |
|---|---|
| `INVALID_ASSESSMENT_CHOICE` | `code` desconhecido ou `choice` fora de `conservative`/`keep` |
| `ASSESSMENT_GOAL_NOT_FOUND` | `goalId` da prévia inexistente ou de outro atleta (`404` no serviço) |

### 5.2 Forma da Avaliação do coach

```
{
  coachAvailable: boolean,
  summary: string,                    // pt-BR; texto do coach ou fallback fixo
  evidence: {
    recentBestEfforts: [{
      distanceKm, timeSeconds, paceSecondsPerKm,
      source: "laps" | "activity" | "benchmark",
      achievedAt: string | null
    }],
    recentForm: {
      hasData, runsPerWeek, weeklyKm, peakWeeklyKm,
      longestKm, runs, weeks
    } | null,
    declaredBenchmark: { timeSeconds: number } | null,
    verifiedBenchmark: { timeSeconds: number, verifiedAt: string } | null,
    declaredLongestRun: { distanceKm: number, timeSeconds: number | null } | null,
    demonstratedLongestRun: {
      distanceKm: number, timeSeconds: number | null, achievedAt: string | null
    } | null,
    level: "beginner" | "novice" | "intermediate" | "advanced",
    weeksToGoal: number | null
  },
  inconsistencies: [{
    code: "BENCHMARK_INCONSISTENT"
      | "RACE_TARGET_AGGRESSIVE"
      | "RACE_TARGET_IMPROBABLE"
      | "LONGEST_RUN_DECLARED"
      | "TRAINING_DAYS",
    message: string,                  // pt-BR, texto de referência do PRD §5
    declared: { ... },
    conservative: { ... }             // campos prontos para aplicar à Meta
  }]
}
```

Quando `coachAvailable` é falso, `summary` é o texto fixo do PRD ("Não consegui analisar sua Meta
agora...") e `inconsistencies`/`evidence` continuam presentes. A resposta não é persistida.

### 5.3 Training plans — Calibração do plano

| Rota | Corpo/query | Resposta | Regras |
|---|---|---|---|
| `GET /training-plans/calibration` | — | `{ state, weekStart, missingEvidence, applicable, calibration }` (§5.4) | Só o Plano vigente do atleta; gera/atualiza/finaliza na leitura; não bloqueia em IA |
| `POST /training-plans/calibration/retry` | — | mesma visão | Tenta novamente quando `failed` (e pode recomputar em `partial`); respeita a trava de 60 s e tolera Redis fora |
| `POST /training-plans/calibration/:calibrationId/decision` | `{ decision: "applied" \| "rejected", reason?: string }` | mesma visão | Escopo por `calibrationId` + `userId`; `reason` até 500; aplica o pacote em transação ou só registra rejeição; erro de regra não grava decisão |

Códigos de erro novos:

| Código | Situação |
|---|---|
| `CALIBRATION_NOT_FOUND` | `calibrationId` inexistente, malformado ou de outro atleta (`404`) |
| `CALIBRATION_DECIDED` | Calibração já recebeu `applied` ou `rejected` |
| `CALIBRATION_NOT_READY` | Aplicar/rejeitar em estado `failed` ou `not_enough_evidence` |
| `CALIBRATION_NOT_APPLICABLE` | Plano deixou de ser vigente ou não há sessão futura para alterar |
| `AGE_POLICY` | Aplicação não consegue manter a política de idade no estado final (raro; cálculo já respeita os limites) |
| `INVALID_CALIBRATION_DECISION` | `decision` fora de `applied`/`rejected` ou `reason` inválido |

### 5.4 Forma da visão da Calibração

```
{
  state: "no_plan" | "not_started" | "not_enough_evidence"
       | "partial" | "final" | "applied" | "rejected" | "failed",
  weekStart: string | null,          // segunda-feira da semana 1
  missingEvidence: {
    benchmarkCompleted: boolean,
    completedSessions: number,
    requiredSessions: 2
  } | null,
  applicable: boolean,
  calibration: {
    id, weekStart, status, generatedAt, finalizedAt,
    content: {
      summary: string,
      changes: {
        paces: {
          before: { easy, recovery, threshold, interval, rep, goal },
          after:  { easy, recovery, threshold, interval, rep, goal }
        },
        weeks: [{
          weekStart,
          plannedKmBefore, plannedKmAfter,
          longRunKmBefore, longRunKmAfter,
          sessions: [{
            sessionId, day, type,
            before: { type, day, plannedDistance, plannedPace, notes },
            after:  { type, day, plannedDistance, plannedPace, notes },
            changes: { ... }          // só os campos alterados
          }]
        }]
      }
    } | null,
    decision: { decision: "applied" | "rejected", reason: string | null, decidedAt: string } | null
  } | null
}
```

`calibration` é `null` em `no_plan`, `not_started` e `not_enough_evidence`. Em `failed`,
`content` é `null` e a tela mostra a mensagem fixa de erro com tentar de novo. `applicable` é
verdadeiro só em `partial`/`final` com Plano vigente e ao menos uma sessão futura alvo (§6.4).

### 5.5 Tarefa de IA `goal_assessment`

| Item | Decisão |
|---|---|
| Entrada | JSON puro com dados da Meta, evidência recente, veredito e inconsistências determinísticas |
| Saída | `{ "summary": string }` em pt-BR, sem mudar números nem valores conservadores |
| Tier | `premium` em `AiModelRouter.decide` |
| Temperatura | `0,2` |
| Timeout | `20 s` |
| Teto de saída | `500` tokens em `MAX_TOKENS_BY_TASK` |
| Falha / sem fornecedor | `null` ou saída inválida → resumo fixo, `coachAvailable: false`; verificações e plano seguem |

O prompt, o parser e a tarefa seguem `LLD §19.4 — Nova regra de IA` e a porta `LLD §12` (ADR-0003).
Os prompts de Insight por corrida, chat, revisão do plano e Balanço semanal recebem o mesmo bloco de
regras críticas de §2.5, sem nova tarefa de IA para eles.

Sem evento WebSocket, Server Action ou SSE novo; o chat continua no SSE atual (`LLD §11.8`).

---

## 6. Estados e regras

### 6.1 Avaliação e geração

- A prévia não grava; `create`/`update` aplica escolhas no servidor e só depois salva e chama
  `regenerateFromGoal` (`LLD §8.2`).
- Sem escolha explícita para uma inconsistência ativa, aplica `conservative`; `keep` só muda o
  valor quando enviado.
- Sem evidência recente, a geração ignora o histórico não recente e o Benchmark declarado; usa o
  fallback conservador do nível e inclui Sessão de benchmark. Com evidência recente, usa os Melhores
  tempos recentes (laps ou corrida inteira) e o Benchmark verificado; Benchmark declarado nunca
  acelera paces nem eleva nível.
- Benchmark declarado inconsistente mantido por iniciante/novice usa fallback conservador e recebe
  Sessão de benchmark; mantido por intermediário/avançado tem o demonstrado prevalecendo e não ganha
  Sessão de benchmark.
- Planos já existentes não são tocados por esta spec; `POST /training-plans/regenerate` e edição de
  Meta são regeneração explícita.

### 6.2 Sessão de benchmark e pareamento

```mermaid
stateDiagram-v2
  [*] --> Planned: semana 1 sem evidência ou benchmark inconsistente mantido (iniciante/novice)
  Planned --> Completed: atividade vinculada (auto, IA, manual, webhook, resync, backfill)
  Completed --> Verified: trecho de 3 km identificável (2,85–3,15 km)
  Completed --> RetryRequired: sem trecho identificável
  RetryRequired --> Verified: nova sessão concluída com trecho de 3 km
```

`benchmark` não é `rest`: pode ser concluída, pareada, editada e vinculada; `rest` continua nunca
concluída (`HLD §9`, item 4). A sessão conta como qualidade para idade e Balanço e fica protegida do
corte automático de volume. O vínculo não muda as regras de dia único nem de estado da sessão.

### 6.3 Contexto rico e postura crítica

- O resumo rico usa somente atividades de corrida do usuário (`RUN_SPORTS`) na janela de 90 dias e
  limita a 10 corridas no bloco recente; a evidência de Melhores tempos usa as seis distâncias de
  referência.
- Ausência de FC, esforço relativo, voltas ou cadência aparece como ausência explícita; prompt e
  parser nunca a convertem em esforço leve/favorável.
- O bloco entra no hash do Balanço semanal; mudança de corrida recente que altere o resumo pode
  atualizar uma revisão `partial`, mas não uma `final` (`LLD §11.9`).
- Chat e Balanço continuam sem aplicar mudança: propostas passam pela validação compartilhada
  (`LLD §11.7`) e pela ação do atleta (`HLD §9`, item 7; ADR-0002).

### 6.4 Calibração do plano

```mermaid
stateDiagram-v2
  [*] --> NotEnoughEvidence: semana 1 iniciada sem Benchmark concluído nem 2 sessões concluídas
  NotEnoughEvidence --> Partial: evidência suficiente e geração ok
  Partial --> Partial: insumo mudou enquanto semana 1 aberta
  Partial --> Final: primeira leitura após domingo da semana 1
  Partial --> Failed: erro de geração
  Failed --> Partial: retry com sucesso
  Failed --> Final: retry após domingo com sucesso
  Partial --> Applied: atleta aplica e recálculo ok
  Final --> Applied: atleta aplica e recálculo ok
  Partial --> Rejected: atleta rejeita
  Final --> Rejected: atleta rejeita
  Applied --> [*]
  Rejected --> [*]
```

- **Evidência:** Benchmark concluído (qualquer resultado de extração) **ou** pelo menos duas sessões
  não-descanso concluídas na semana 1; vale independentemente do nível. Sem evidência não há linha
  nem proposta; o texto fixo explica o que falta.
- **Sessões alvo:** `weekStart` do plano estritamente depois da semana 1, sessão não-`rest`, não
  concluída, data local da sessão ≥ hoje no servidor e plano sem `frozenAt` do F06. A semana 1 nunca
  é alvo; dias/semanas passados e sessões concluídas ficam intactos.
- **Cálculo:** reaproveita `LLD §8.3`–`§8.7` com o perfil e evidência atuais, mesmo `startWeek`
  (semana 1) e `totalWeeks` até a Meta, preservando `runDays`, `longRunDay`, dias e tipos das
  sessões; recalcula paces, volume, longão e qualidade futuros, aplica teto efetivo, fase, deload,
  taper, 80/20, política de idade e guarda de salto (`LLD §8.4`). Semana 1 e semanas congeladas não
  entram na proposta; a aplicação nunca altera `goal.targetDate`, `goal.targetDistance` nem
  `goal.targetTime`.
- **Aplicação:** transação com trava plano → sessões na ordem de `LLD §8.8`; recalcula o mesmo
  pacote no estado atual, atualiza somente sessões alvo (preservando `completed`, vínculos, campos
  realizados, dia e tipo; se a proposta mudou o conteúdo de qualidade, aplica o novo
  `plannedDistance`/`plannedPace`/notas), recalcula `plannedWeeklyKm` das semanas tocadas, valida
  política de idade no estado final e marca `applied`/`decidedAt`. Rejeitar não abre transação de
  sessão e só grava `rejected`, motivo e `decidedAt`.
- **Atualização e finalização:** hash canônico de Meta, perfil/evidência, semana 1 (sessões e
  atividades), plano futuro e política; `partial` atualiza quando o hash muda e a semana 1 está
  aberta; a primeira leitura com `now >= fim da semana 1` gera o retrato final uma vez, grava
  `final`/`finalizedAt` e não atualiza mais. `applied`/`rejected` nunca são recalculados.
- **Escopo e exclusão:** toda leitura/decisão filtra por `userId`; `GET` resolve apenas o Plano
  vigente (`LLD §9`); excluir a Meta remove o plano e a Calibração em cascata, e nenhuma geração em
  background acessa plano removido.
- **Métrica:** decisão `applied` conta como aceite e `rejected` como rejeição na métrica "Aceite de
  proposta"; não há endpoint novo de métrica.

### 6.5 Invariantes do HLD §9 tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Avaliação, Benchmark, Calibração, contexto e decisões filtram por `userId`; dados de outro atleta não aparecem nem mudam |
| 2 — Sessão | Toda rota nova usa `AuthSessionService.resolveUserId(req)` |
| 3 — Dia único | Geração/calibração preservam um único dia por sessão; aplicação não cria nem move dias |
| 4 — Descanso | `rest` continua nunca concluída; `benchmark` é tipo próprio, concluível e pareável |
| 5 — Próximo treino | `benchmark` não é `rest` e não muda a regra de `dayOrder`; continua sendo sessão de corrida |
| 7 — IA não aplica | Só a decisão do atleta aplica a Calibração; o resumo da Avaliação e os contextos de IA não gravam plano |
| 8 — Segurança por idade | Sessão de benchmark, geração e aplicação da Calibração respeitam a política no servidor |
| 9 — Contrato de API | Rotas novas em `snake_case`, client converte para `camelCase`; rotas entram no HLD §8 |
| 10 — IDs | `plan_calibrations` e entidades existentes usam UUID v7 em `@BeforeInsert` |

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` são da
skill `to-tasks`; esta seção registra a decomposição aprovada.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`evidence-based-plan-methodology`](./tasks/01-evidence-based-plan-methodology/task.md) | Geração de plano com Melhores tempos recentes (voltas/corrida inteira), VDOT/Daniels, teto efetivo, fases, taper/deload, guarda de salto e fallback conservador; perfil ignora Benchmark declarado e expõe a evidência | — |
| `02` | [`goal-assessment-preview`](./tasks/02-goal-assessment-preview/task.md) | Prévia da Avaliação do coach na criação/edição da Meta, com verificações determinísticas, resumo de IA com fallback, escolha conservador/manter e aplicação no servidor | `01` |
| `03` | [`benchmark-session-and-result`](./tasks/03-benchmark-session-and-result/task.md) | Sessão de benchmark na semana 1 quando falta evidência ou Benchmark inconsistente mantido (iniciante/novice), rótulo visual e extração do trecho de 3 km ao concluir/parear, atualizando o Benchmark verificado ou a orientação de repetir | `01` |
| `04` | [`rich-recent-context`](./tasks/04-rich-recent-context/task.md) | `suffer_score` capturado do Strava e resumo rico de corridas recentes + Melhores tempos compartilhado pelos contextos de chat, Balanço semanal, revisão do plano e Insight, com prompt crítico e ausência como falta de evidência | `01` |
| `05` | [`plan-calibration-proposal`](./tasks/05-plan-calibration-proposal/task.md) | Entidade/rotas/visão da Calibração por semana 1: evidência suficiente, geração na leitura, atualização por hash, finalização no domingo, falha/retry, escopo e cascata; cartão na semana 1/dashboard com proposta e rejeição | `01`, `03` |
| `06` | [`plan-calibration-apply`](./tasks/06-plan-calibration-apply/task.md) | Aplicação transacional do pacote da Calibração nas sessões futuras (paces, volume, longão, qualidade, idade, guarda, congelamento preservado), recálculo de `plannedWeeklyKm`, decisão `applied`, métrica e atualização dos planos na tela | `05` |

**Ondas.** 1: `01`. 2: `02`, `03`, `04`. 3: `05`. 4: `06`.

**Decisões compartilhadas.** A evidência recente e o contrato de Melhores tempos/paces nascem em
`01` e são consumidos por `02`, `03`, `04` e `05`. A detecção de Benchmark inconsistente e o valor
equivalente de 3 km pertencem a `01` (helper puro) e são consumidos por `02` (prévia) e `03` (sessão
de benchmark). O contrato de `plan_calibrations`, estados, visão, rotas e conteúdo da proposta nasce
em `05` e é consumido por `06`; o campo de Benchmark verificado (`threeKmVerifiedAt`) nasce em `03`
e é consumido por `05`. `04` não depende de `02`/`03`/`05`, só da evidência de `01`.

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Confirmados com o usuário: estender os specs de service existentes e cobrir os cálculos puros novos
em helpers sem I/O. Sem banco, Redis, OpenAI ou runner de frontend novo.

| Ponto | Spec | Prova |
|---|---|---|
| `recent-evidence` (helper puro) | `src/training-plans/recent-evidence.spec.ts` (novo) | Extração de Melhor tempo com voltas, com última volta proporcional, fallback corrida inteira, descarte de pace inválido, VDOT, paces E/T/I/R/G, tempo equivalente e inconsistência >5% |
| `plan-methodology` / helpers puros de volume e sessões | `src/training-plans/plan-methodology.spec.ts` (novo) | Teto efetivo, 10% semanal, 5% pós-deload, deload, taper 41–60%, 80/20, guarda de salto, fases, fallback conservador e composição da Sessão de benchmark |
| `AthleteProfileService` | `src/training-plans/athlete-profile.service.spec.ts` (existe) | Forma recente 3 semanas, evidência de 90 dias, nível pelo pior entre volume e Benchmark verificado, Benchmark declarado ignorado |
| `GoalAssessment` (helper puro) | `src/goals/goal-assessment.spec.ts` (novo) | As quatro verificações, limiares exatos, valores conservadores, dias sugeridos, textos de referência e `keep`/`conservative` |
| `GoalsService` | `src/goals/goals.service.spec.ts` (existe) | Prévia sem persistir, aplicação de escolhas, padrão conservador, erro de escolha, escopo e cascata da Meta |
| `TrainingPlansService` | `src/training-plans/training-plans.service.spec.ts` (existe) | Nova geração, Sessão de benchmark no lugar da qualidade, recálculo da Calibração, estados/hash/finalização, aplicação transacional, idade/guarda, plano antigo intacto |
| `ActivityMatcherService` | `src/training-plans/activity-matcher.service.spec.ts` (existe) | Vínculo de benchmark extrai 3 km e grava `threeKmTime`/`threeKmVerifiedAt`, falha grava `benchmarkRetryAt` e nota sem perder vínculo |
| `PlanCalibration` (helper puro) | `src/training-plans/plan-calibration.spec.ts` (novo) | Sessões alvo (semana 1/passado/concluído/frozen fora), diff antes/depois, hash canônico, preservação de dia/tipo/realizados, limite de idade |
| `CoachService` | `src/coach/coach.service.spec.ts` (existe) | Contexto do chat contém o resumo rico; ausência aparece como ausência; proposta continua passando pela validação |
| `WeeklyReviewsService` e `weekly-review-context` | `src/weekly-reviews/weekly-reviews.service.spec.ts`, `weekly-review-context.spec.ts` | Bloco rico no contexto e no hash; prompt crítico; métricas aceitam `benchmark` como qualidade |
| `InsightsService` e `activity-insight-context` | `src/insights/insights.service.spec.ts`, `activity-insight-context.spec.ts` | Bloco rico no Insight; ausência de FC/esforço/voltas como falta de evidência |
| `AiService` | `src/ai/ai.service.spec.ts` (existe) | Nova tarefa `goal_assessment` (tier, teto, timeout, parser `{ summary }`), fallback e regras críticas nos prompts |
| `goals` / `activities` DTOs e services | specs existentes de `goals`, `activities`, `strava-webhook` | `suffer_score` no create/upsert/detalhe, preservado quando ausente; colunas de Goal serializadas |

Frontend: `npx tsc --noEmit` e roteiro manual abaixo; nenhum runner novo (`LLD §18.3`).

### 8.2 Cenários de unidade obrigatórios

- Melhor tempo em corrida com voltas escolhe o melhor trecho contíguo; a última volta entra
  proporcional; corrida sem voltas usa pace médio; voltas inválidas/pace fora de 150–600 são
  ignoradas.
- VDOT de cada Melhor tempo recente, maior como referência, paces E/T/I/R/G nos clamps de §8.3;
  Benchmark declarado não entra e Benchmark verificado entra; tempo equivalente de 3 km.
- `BENCHMARK_INCONSISTENT` dispara em >5% mais rápido (não em exatamente 5%); `RACE_TARGET` separa
  `agressiva`/`improvavel` e devolve tempo realista; `LONGEST_RUN_DECLARED` dispara em >25%;
  `TRAINING_DAYS` aplica os dois limites (histórico iniciante/novice e sem evidência recente) e
  `sugeridos` sempre ≥3.
- `GoalsService.create/update` com escolha `conservative` grava os campos conservadores e regenera;
  `keep` mantém; omissão aplica conservador; escolha inválida devolve `INVALID_ASSESSMENT_CHOICE`;
  avaliação não grava meta; `goalId` de outro atleta é `404`.
- Geração sem evidência recente inclui `benchmark`, fallback conservador e não usa Benchmark
  declarado; geração com recente usa Melhores tempos recentes; inconsistente mantido por
  iniciante/novice cai em fallback + `benchmark`; intermediário/avançado não ganha benchmark.
- Sessão `benchmark` substitui a qualidade principal da semana 1, não cria sessão extra, tem 6,5 km
  (4,5 km para 12–13 anos, omitida abaixo de 12), entra em `plannedWeeklyKm`, respeita idade e não é
  cortada pelo ajuste de volume.
- Ao concluir 3 km, extrai trecho 2,85–3,15 km, normaliza tempo para 3 km, grava
  `threeKmVerifiedAt` e limpa `benchmarkRetryAt`; sem trecho, preserva Benchmark, grava
  `benchmarkRetryAt` e nota fixa; o vínculo continua concluído.
- Contexto rico tem os campos de FC, elevação, cadência, voltas, esforço relativo e Melhores tempos;
  campos ausentes aparecem explicitamente como ausentes nos quatro contextos; hash do Balanço muda
  quando o resumo muda.
- Calibração: sem evidência devolve `not_enough_evidence` e não cria linha; com Benchmark concluído
  ou 2 sessões cria `partial`; semana futura é `not_started`; sem plano vigente é `no_plan`;
  atualiza enquanto semana 1 aberta quando hash muda; finaliza no domingo uma vez; `failed` permite
  retry; plano não muda antes da decisão.
- Aplicação calcula somente sessões alvo (semana >1, futuras, não concluídas, não `frozen`),
  recalcula paces/volume/longão/qualidade, mantém dia/tipo/realizados, data da Meta e idade, grava
  `plannedWeeklyKm` e marca `applied`; falha de idade/dia não grava decisão; rejeição só grava
  motivo e não altera plano; decisão repetida é `CALIBRATION_DECIDED`; outro atleta é `404`;
  excluir a Meta some com plano e calibração.
- `benchmark` conta como qualidade nas métricas do Balanço e nos limites de idade.

### 8.3 Roteiro manual

1. Criar uma Meta com Benchmark declarado muito mais rápido que um histórico recente de Strava:
   a tela mostra a Avaliação com evidências, a inconsistência e as duas ações; escolher "manter meu
   valor" e confirmar: a Meta mantém o valor e o plano da semana 1 traz a Sessão de benchmark no
   lugar da qualidade; repetir escolhendo o valor conservador: a Meta é ajustada e o plano não tem
   benchmark por esse motivo.
2. Criar uma Meta com tempo-alvo agressivo, maior corrida declarada >25% acima e dias acima do
   padrão: cada inconsistência explica o motivo em pt-BR e oferece as duas saídas.
3. Criar uma Meta sem atividades recentes no Strava: o plano nasce conservador com Sessão de
   benchmark, mesmo com tempo de 3 km informado.
4. Desligar o fornecedor de IA e abrir a Avaliação: as verificações e o texto fixo aparecem, a tela
   permite tentar de novo e salvar a Meta; o plano é gerado.
5. Concluir a Sessão de benchmark com uma atividade com volta de 3 km: o Goal passa a mostrar o
   Benchmark verificado; repetir com uma atividade sem volta identificável: o Benchmark anterior
   permanece e a sessão/Goal mostram a orientação para registrar a volta de 3 km.
6. No chat, no Balanço semanal e no Insight de uma corrida, verificar que a resposta usa FC,
   elevação, cadência, voltas e esforço relativo e trata ausência desses dados como falta de
   evidência; pedir no chat um aumento incompatível com o histórico e conferir que o coach questiona
   antes de propor.
7. Abrir a semana 1 sem Benchmark concluído nem duas sessões concluídas: o cartão mostra
   "ainda não dá para calibrar" e o que falta, sem mudar o plano. Concluir duas sessões e reabrir:
   a Calibração aparece com paces/semanas/sessões que mudam, atualiza durante a semana e fica final
   no domingo.
8. Aplicar a Calibração: as semanas futuras mudam conforme o diff, a semana 1 e dias passados ficam
   iguais, a data da Meta e a política de idade permanecem; o cartão fica `applied`. Em outro caso,
   rejeitar com motivo: o plano fica exatamente como estava e a decisão aparece.
9. Simular falha de geração (ex.: erro no serviço): a tela mostra erro em pt-BR, oferece tentar de
   novo e o plano/semana 1 continuam acessíveis.
10. Excluir a Meta: plano e Calibração somem das telas e não há geração órfã; com duas contas, uma
    não vê nem altera dados da outra.
11. Abrir um plano já existente antes da atualização: nenhuma sessão, benchmark ou calibração muda
    sozinha.
12. Conferir que o Chat/Avaliação/Calibração respeitam idade: com perfil menor de 12 anos o plano
    não cria benchmark; com 12–13 a sessão tem 4,5 km; nenhuma sessão ultrapassa os limites de
    idade.

### 8.4 Mapa dos critérios do PRD §5

| Critério | Prova |
|---|---|
| 1, 2, 3, 4 | `GoalAssessment`, `GoalsService` + roteiros 1–2 |
| 5 | `GoalsService`/`AiService` fallback + roteiro 4 |
| 6, 7, 8 | `TrainingPlansService`, `plan-methodology`, `ActivityMatcherService` + roteiros 1, 3 e 5 |
| 9, 10, 11 | `recent-evidence`, `athlete-profile`, `training-plans` + roteiros 2 e 11 |
| 12, 13 | contextos puros, `CoachService`, `WeeklyReviewsService`, `InsightsService`, `AiService` + roteiro 6 |
| 14, 15, 16, 17, 18, 19 | `TrainingPlansService`/`plan-calibration` + roteiros 7–8 |
| 20, 21, 22 | `GoalsService`/`TrainingPlansService` escopo/cascata + roteiros 10–11 |
| 23 | `TrainingPlansService` falha/retry + roteiro 9 |
| 24 | tipos de sessão e decisões de §2.4/§2.2 (sem força/modalidade nova) |
| 25 | decisões `applied`/`rejected` persistidas na Calibração + teste de serviço |

Testes de integração/e2e com Postgres e Redis não rodam no CI padrão (`LLD §18.4`); o que depende
de banco/HTTP é coberto por mocks nos services/specs e pelo roteiro manual. Roteiro de verificação
manual de frontend fica documentado por tarefa quando aplicável.

---

## 9. Riscos e questões em aberto

### Riscos

- **Extração dependente de voltas.** Sem voltas no Strava, o Benchmark só é identificado quando a
  atividade inteira tem ~3 km; o atleta precisa registrar a volta de 3 km. É a consequência aceita
  de não inventar um trecho; o fallback é preservar o Benchmark e pedir nova tentativa.
- **Dados faltantes no Strava.** FC, `suffer_score` e voltas podem chegar depois ou nunca; o
  contexto precisa declarar ausência e o coach não pode tratar isso como esforço leve. O `suffer_score`
  só existe no detalhe da atividade, então o resumo pode ficar sem ele até o detalhe ser importado.
- **Sessão de benchmark para menores.** Abaixo de 12 anos a política de idade impede a sessão de
  3 km; o plano fica conservador e sem medição, o que é seguro mas deixa o Benchmark declarado sem
  verificação. A regra está registrada e precisa de validação de produto se houver atletas dessa
  faixa.
- **Calibração gerada na leitura.** Sem cron, a atualização/finalização depende de alguém abrir a
  semana 1 ou o dashboard; a primeira leitura depois do domingo gera o retrato final. Uma semana 1
  nunca aberta não produz calibração nem cobra geração.
- **Semanas congeladas.** A Calibração preserva semanas com `frozenAt` do F06 para não desfazer o
  congelamento de segurança; isso pode deixar uma semana fora do novo volume até a janela de
  congelamento terminar.
- **Custo/latência da Avaliação do coach.** A prévia chama uma tarefa `premium` com timeout de
  20 s; falha cai no texto fixo e no plano conservador sem bloquear, mas o usuário espera o timeout
  quando o fornecedor está lento. O LLM só redige o resumo; números e valores conservadores são
  determinísticos.
- **Sem migration.** `plan_calibrations`, `suffer_score` e as colunas de Goal dependem de
  `synchronize` em desenvolvimento; produção continua bloqueada pela lacuna de migrations
  (`LLD §20`).
- **Planos antigos.** A metodologia revisada só vale para planos novos/regenerados; não há
  benchmark retroativo nem calibração para planos existentes. É decisão do PRD, mas exige
  comunicação e testes de não regressão.

### Questões em aberto

As decisões desta spec foram confirmadas com o usuário: prévia sem persistência (2.3), entidade
própria da Calibração (2.6), extração com voltas + `suffer_score` e janela de 3 km ±5% (2.1/2.4) e
seams de teste (8.1). Continuam em aberto:

- [ ] **Metas numéricas de "Aceite de proposta" e segurança** — continuam no
      [product brief](../../product-brief.md); a spec só garante que aplicar/rejeitar a Calibração
      grava a decisão que permite calcular a métrica. Não trava a implementação.
- [ ] **Validação da sessão de benchmark para abaixo de 12 anos** — confirmar com produto se a
      omissão da sessão (plano conservador) é o comportamento desejado nessa faixa etária. Não trava
      a implementação da regra conservadora.
- [ ] **Intervalo exato de voltas do benchmark** — a tolerância de 5% (2,85–3,15 km) foi adotada
      para aceitar variação de GPS/relógio; validar em atividades reais se precisa alargar. Não
      trava a implementação.

### Lacunas do `LLD §20` tocadas

- **Sem migrations** — convive: novas colunas/entidade sem migration versionada.
- **Embedding sem busca / fornecedor alternativo** — convive: o resumo da Avaliação usa a porta de
  IA e cai no fallback; nada novo de embedding.
- **Fuso do atleta** — convive: janelas de 90 dias/3 semanas e semana local continuam no horário do
  servidor (`LLD §20`).
- **Proposta que envelhece** — **resolve** para a Calibração: a decisão aplica no servidor o pacote
  recalculado no estado atual, na mesma transação do plano; o Balanço semanal continua com a lacuna
  antiga.
- **Custo de IA / observabilidade** — convive: `goal_assessment` soma uma chamada premium por
  prévia, sem orçamento por atleta; os quatro contextos só usam texto dentro das chamadas
  existentes.
- **Testes e lint** — convive: CI inalterado; os specs novos seguem `LLD §18` e as rules de teste.

### Documentos a atualizar na implementação

O HLD, o LLD e o design system já receberam o delta desta spec marcado `(F07, planejado)`; na
implementação, remover o marcador e completar o as-built. As seções são:

- `HLD §5.1` (avaliação no Goal, calibração no Plano/Dashboard), `§5.2` (módulos `goals` e
  `training-plans`), `§6.3` e novo fluxo de avaliação/benchmark/calibração, `§7`
  (`plan_calibrations`), `§8` (rotas novas), `§9` (calibração só pelo atleta), `§10` (timeout/teto de
  `goal_assessment`) e `§11` (limitações).
- `LLD §4.1`/`§4.2` (`suffer_score`, colunas de Goal, `benchmark`, `plan_calibrations`),
  `§6.2`/`§7.3`/`§7.4` (`suffer_score`), `§8.1` (rotas), `§8.2`–`§8.7`, `§8.9`–`§8.11`, `§8.15`/
  `§8.16` (benchmark e calibração), `§9` (Avaliação), `§10`, `§11.3`, `§11.4`, `§11.9`, `§12`/
  `§12.1`/`§12.2` (`goal_assessment`), `§13.2`, `§16` (trava), `§17.3`–`§17.6`, `§19.1`–`§19.4`,
  `§20`.
- `docs/design-system.md` §Componentes (`calibration-card`) e `training-display` com `benchmark`.
- `docs/roadmap.md`: status da `F07` para `spec pronta` após a aprovação; `em andamento` no primeiro
  plano de tarefa.
