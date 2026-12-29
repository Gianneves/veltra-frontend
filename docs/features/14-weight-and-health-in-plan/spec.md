# Spec — Weight and health in plan

> **Status:** pronto
> **Funcionalidade:** `F14`
> **PRD:** [prd.md](./prd.md)
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **HLD:** [docs/hld.md](../../hld.md)
> **LLD:** [docs/lld.md](../../lld.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md),
> [ADR-0010](../../adr/0010-condition-restricts-plan.md)
> **Design system:** [docs/design-system.md](../../design-system.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)

---

## 1. Objetivo técnico

Permitir que o atleta declare, edite e remova **Condições de saúde** no **Perfil do atleta**, com
**Consentimento de condição de saúde** próprio, e fazer o **Plano** respeitá-las por uma restrição
determinística de segurança — **Volume planejado**, **Longão** e **Qualidade** — na geração, na
regeneração, na **Calibração do plano** e imediatamente nas sessões futuras do **Plano vigente**.
Quando o teto de qualidade efetivo for zero, a **Sessão de benchmark** é dispensada e o **Plano**
conservador nasce direto da base conservadora da `F07` para o nível do atleta. As condições
também passam a ser contexto do coach no chat, no **Balanço semanal** e na **Avaliação do coach**,
sem que a IA crie, altere ou remova declarações ou decida a restrição.

O que o atleta percebe está no [PRD](./prd.md) §3 e §5; este documento diz como construir. O que
já está no HLD/LLD não é reaberto: consentimento próprio e área no Perfil seguem o molde de
Medidas corporais (`LLD §5.6 — Medidas corporais`, `§4.2 — Observações de modelagem`), a
metodologia do **Plano** é a da `F07` (`LLD §8.2`–`§8.7`, `§8.11`), o ciclo da **Sessão de
benchmark** é o da `F08` (`LLD §8.17 — Ciclo de benchmark antes do Plano`), a **Calibração do
plano** é a de `LLD §8.16 — Calibração do plano`, e a **Política de idade** é a de
`LLD §13.2 — Ajustes de plano`. A decisão de produto que orienta a restrição está em
**ADR-0010**.

O peso e as **Medidas corporais** continuam na `F13`, sem regra automática e sem classificação
por peso, IMC ou medidas (`LLD §5.6`, `§13`); esta funcionalidade não altera medidas,
consentimento de medidas, **Alerta de saúde**, **Alerta de orientação**, **Relato de desconforto**,
**Treino de força** nem **Catálogo de exercícios**.

---

## 2. Decisões de implementação

### 2.1 Módulo `health-conditions` próprio, com consentimento separado e revogação transacional

As **Condições de saúde** vivem em um módulo `health-conditions` próprio, com entidade
`health_conditions` e uma coluna de consentimento em `users`
(`users.healthConditionConsentAt`, separada de `healthConsentAt` e de
`bodyMeasurementsConsentAt`). O consentimento é aceito por rota própria, idempotente, e revogado
por rota própria em transação que limpa `healthConditionConsentAt` e apaga todas as
`health_conditions` do atleta; falha em qualquer passo aborta sem resíduo. Remover uma condição
individualmente apaga apenas aquela linha.

O consentimento de condição não é o consentimento de saúde nem o de medidas e não pode ser
alterado por `PATCH /users/me`; `/users/me` mantém o contrato atual. A revogação também não altera
`healthConsentAt`, `bodyMeasurementsConsentAt` nem **Medidas corporais**. A separação segue
`LLD §5.5 — UsersService / UsersController`, `§5.6 — Medidas corporais`, `§19.1 — Novo endpoint
autenticado`, `§19.2 — Nova entidade` e `HLD §9 — Invariantes arquiteturais`, itens 1, 2, 9 e 10.

Toda leitura e escrita filtra por `userId` e resolve o atleta por
`AuthSessionService.resolveUserId(req)`. Categoria e detalhe são dado sensível de saúde: nenhum
valor de condição ou detalhe é logado (`LLD §2 — Convenções transversais`, `§19.2`, item 5).

Origem: PRD §3 fluxos 1, 2, 7, 12 e 13; PRD §5 critérios 1, 2, 3, 4, 17, 18 e 20; `LLD §4.1`;
`LLD §4.2`; `LLD §5.5`; `LLD §5.6`; `LLD §19.1`; `LLD §19.2`; `HLD §9`, itens 1, 2, 9 e 10.

### 2.2 Lista fechada de categorias e restrição determinística combinada por alavanca

Cada categoria da lista fechada em pt-BR carrega uma restrição conservadora fixa, definida no
mapeamento de §7.1: fatores relativos de **Volume planejado** e **Longão** e teto absoluto de
**Qualidade** por semana. O detalhe livre opcional não altera a restrição; "outra" e qualquer
categoria sem mapeamento não ajustam o **Plano** automaticamente. Não há grau de severidade
escolhido pelo atleta, decisão do coach ou da IA, nem regra por peso/IMC.

O cálculo puro vive em um helper de restrição do módulo `health-conditions` (entrada: categorias
ativas; saída: fatores efetivos, teto de qualidade, `benchmarkDispensed` e se há restrição
automática) e é único para geração, regeneração, **Calibração do plano**, aplicação imediata,
contexto do coach e validação de propostas/edições. Com várias condições ativas, vale o teto mais
conservador por alavanca: menor fator de volume, menor fator de longão e menor teto de qualidade
entre os não nulos; nenhum teto de qualidade quando todas as condições são sem teto. A ausência de
condições equivale a fator 1 para volume e longão e teto nulo.

Origem: PRD §3 fluxos 2 e 9; PRD §5 critérios 3, 5, 6, 7 e 20; PRD §5 "Mapeamento das Condições de
saúde"; `LLD §13.2`; ADR-0010; ADR-0005.

### 2.3 Geração e regeneração com restrição, e exceção da Sessão de benchmark

Toda geração ou regeneração de **Plano** aplica a restrição efetiva depois do cálculo da base da
`F07` e antes da persistência:

- **Volume planejado** e **Longão** recebem os fatores relativos sobre os valores do **Plano**
  calculado, semana a semana, respeitando os pisos da `F07` e a **Política de idade** quando mais
  restritiva; a restrição nunca aumenta o **Plano**, preserva a data da **Meta**, o **Dia único**,
  o dia de cada sessão, `race` e `rest`, não altera o **Treino de força**, não cria tipo de sessão
  novo e não recalcula paces do **Plano** (as sessões mantêm o pace da metodologia; sessões
  convertidas de qualidade para leve usam o pace leve já existente no **Plano**).
- **Qualidade** é limitada por semana ao teto efetivo, contando os tipos de qualidade da
  `LLD §13.2` (`interval`, `tempo`, `fartlek` e `benchmark`). Com teto 0 não nasce sessão de
  qualidade; com teto 1 nasce no máximo uma por semana; o layout continua respeitando dias de
  treino, **Longão**, recuperação e `race`. Qualidades excedentes viram `easy` no mesmo dia, sem
  criar tipo novo.
- Os pisos da `F07` (`LLD §8.10 — Ajuste de volume por excesso` e `§8.4`) e a **Política de
  idade** (`LLD §13.2`) continuam prevalecendo quando mais restritivos; se os pisos impedirem
  atingir o alvo, o resultado fica o mais próximo possível, sem aumentar nenhuma sessão. O
  `plannedWeeklyKm` da semana é recalculado como a soma das distâncias planejadas das sessões
  não-descanso (`LLD §4.2`).

**Exceção da Sessão de benchmark.** Quando a restrição efetiva tem
`maxQualitySessions = 0` (`benchmarkDispensed = true`), o **Plano** nasce sem **Sessão de
benchmark** pelo caminho conservador da `F08` (`LLD §8.17`, `conservativeBase`: ignora Melhores
tempos recentes e Benchmark verificado e usa o fallback conservador do nível, com a **Política de
idade**), agora com a restrição da condição aplicada por cima. Como a exceção abaixo de 12 anos da
`F08-T04`:

- `POST /goals`, `PUT /goals/:id`, `POST /goals/assessment`, `POST /training-plans/regenerate` e
  `POST /goals/:id/retry` não exigem nem validam `benchmarkDate` quando `benchmarkDispensed` é
  verdadeiro (o campo é opcional/ignorado) e não criam plano pendente nem sessão `benchmark`;
- a **Meta** nasce/fica `active` com `benchmarkBeforePlan = true` e `benchmarkDate = null` (ou sai
  de `plan_failed` pelo retry), sem **Benchmark de 3 km** verificado; em falha, os planos parciais
  são removidos e a **Meta** fica `plan_failed`, preservando **Meta** e condições, com o mesmo
  retry da `F08`;
- a **Calibração do plano** desse **Plano** segue a regra de plano novo da `F08` (pelo
  `benchmarkBeforePlan` verdadeiro): exige duas sessões não-descanso concluídas na semana 1, sem
  contar sessão `benchmark` (que não existe).

Com teto de qualidade 1 (condição metabólica) ou sem restrição de qualidade ("outra" ou sem
condição), o fluxo da `F08` continua igual: a **Sessão de benchmark** é obrigatória antes do
**Plano** para atleta de 12 anos ou mais; depois do **Benchmark de 3 km** verificado, o **Plano**
nasce pela metodologia da `F07` com a restrição efetiva aplicada (no caso da metabólica, até uma
sessão de qualidade por semana e fatores de volume/longão). A restrição nunca altera o **Benchmark
de 3 km** já registrado nem reescreve planos históricos.

Origem: PRD §3 fluxos 3, 4, 6 e 7; PRD §5 critérios 6, 8, 9, 10, 12 e 19; PRD §7 divergência com a
`F08`; `LLD §8.2`; `LLD §8.3`; `LLD §8.4`; `LLD §8.6`; `LLD §8.7`; `LLD §8.15`; `LLD §8.16`;
`LLD §8.17`; `LLD §13.2`; `HLD §6.3`; `HLD §6.11`; `HLD §6.13`; `HLD §9`, itens 3, 4, 7 e 8;
ADR-0005; ADR-0010.

### 2.4 Aplicação imediata nas sessões futuras do Plano vigente, sem reescrever o passado

Declarar ou alterar uma **Condição de saúde** que torne a restrição efetiva mais restritiva aplica
a diferença imediatamente ao **Plano vigente** (`Meta active` mais recente, `LLD §8.1 — Endpoints`,
`§8.17`), em transação:

- **Escopo**: apenas sessões futuras do **Plano vigente** (`goalId` da **Meta** ativa, planos
  `plan` não `superseded`), com data local do dia (`weekStart` + `dayOrder`) igual ou posterior a
  hoje e ainda não concluídas (`completed = false`), excluindo `rest`; `race` e `rest` ficam
  intactos. Inclui o que resta da **Semana do plano** atual e todas as semanas futuras, inclusive
  semanas com `frozenAt` do `F06` (a segurança prevalece sobre o congelamento). Dias passados e
  sessões concluídas nunca são tocados. Sessões de outro atleta ou de plano fora do vigente nunca
  entram.
- **Alavancas**: aplica a razão entre o fator efetivo novo e o fator efetivo anterior
  (`novo/anterior`, limitada a 1) sobre a distância das sessões futuras não-descanso, e a mesma
  razão do **Longão** sobre o `long_run` futuro; o teto de qualidade novo limita as sessões de
  qualidade futuras da semana, contando também as sessões de qualidade já passadas/concluídas da
  semana. Assim, declarar a primeira condição reduz pelo fator absoluto, adicionar outra condição
  chega ao teto mais conservador sem multiplicar reduções, editar só o detalhe não altera o
  **Plano**, e remover/revogar/afrouxar nunca restaura sessões. Excesso de qualidade vira `easy` no
  mesmo dia, usando o pace leve já existente no **Plano** e mantendo `day`/`dayOrder`; o restante
  mantém o pace.
- **Limites e pisos**: reutiliza os pisos da `F07` (`LLD §8.10`) e a **Política de idade**
  (`LLD §13.2`) no estado final; se os pisos impedirem chegar ao alvo, o resultado fica o mais
  próximo possível sem aumentar sessão. O `plannedWeeklyKm` de cada semana tocada é recalculado;
  `focus`, `coachNotes`, `frozenAt`/`frozenReason`, `volumeAdjusted*`, vínculos, conclusão,
  realizados e anotações não mudam.
- **Transação e falha**: no **Plano vigente**, gravar a condição e ajustar as sessões futuras rodam
  na mesma transação, com trava dos planos na ordem plano → sessões (`LLD §8.8`); falha em qualquer
  passo não salva a condição nem altera sessão, e a resposta de erro segue
  `BadRequestException({ code, message })`. Sem **Plano vigente** ou sem sessão futura, a condição é
  salva sem ajuste.
- **Sessão de benchmark pendente com teto zero**: se a **Meta** corrente está em
  `pending_benchmark` (sessão pendente) ou `benchmark_failed` quando a restrição efetiva vira teto
  zero, a sessão/plano pendente é removido e o **Plano** conservador direto é gerado com a condição
  (mesma regra da §2.3), com a trava de ciclo `plan-cycle:attempt:<goalId>` (`LLD §16`). A condição
  já foi persistida; se a geração falhar, a **Meta** fica `plan_failed`, a condição e a **Meta** são
  preservadas e o retry (§2.3) refaz o **Plano** conservador. Se o teto for 1 ou não houver
  restrição de qualidade, a **Sessão de benchmark** pendente continua como está. Com teto zero e
  **Meta** `active`, vale o ajuste imediato normal das sessões futuras, sem regenerar o **Plano**.
- **Retorno ao atleta**: as rotas de criação/edição/remoção de condição devolvem, além da visão, o
  resumo `planAdjustment` (§5.2) com `immediate`, contagens de sessões/semanas alteradas,
  `benchmarkDispensed` e `planFailed`; a interface exibe o texto de **Ajuste imediato** e/ou o
  aviso da exceção em pt-BR. Remover condição ou revogar consentimento devolve `planAdjustment`
  nulo e não reescreve nem restaura nada (§2.6).

Origem: PRD §3 fluxos 5 e 7; PRD §5 critérios 10, 11 e 13; PRD §5 "Ajuste imediato" e "Exceção da
Sessão de benchmark"; `LLD §8.1`; `LLD §8.8`; `LLD §8.10`; `LLD §8.17`; `LLD §13.2`; `LLD §16`;
ADR-0010; ADR-0002.

### 2.5 Calibração do plano com restrição, hash e diff visível

A **Calibração do plano** (`LLD §8.16`) passa a ler a restrição efetiva do atleta e aplicá-la nas
semanas futuras candidatas, com as mesmas alavancas, pisos e precedência da **Política de idade**
da §2.3; a **Semana do plano** 1, o passado, sessões concluídas e semanas congeladas continuam fora
do alvo, e o pacote inteiro continua sendo **Proposta** aplicada pelo atleta (`HLD §9`, item 7).
Quando a restrição efetiva existe e altera a proposta, `content.changes` ganha o campo opcional
`restriction` (§5.3) e o cartão mostra no diff a restrição em pt-BR.

O hash canônico do insumo da calibração passa a incluir a restrição efetiva e as categorias
ativas (ordenadas), além do que já cobre (`LLD §8.16`): mudar condição/categoria que altere a
restrição muda o hash e atualiza a calibração `partial` na próxima leitura sob a trava
`plan-calibration:attempt:<planId>`; uma calibração `final` continua congelada. A aplicação
(`decision = "applied"`) recalcula o pacote no estado atual incluindo a restrição efetiva e
revalida os pisos/idade no estado final; se os pisos impedirem o alvo, aplica o mais próximo sem
aumentar sessão; o `content` persistido continua sendo auditoria (`LLD §8.16`). Nenhum estado,
rota ou código de erro de calibração é criado.

Origem: PRD §3 fluxo 6; PRD §5 critério 12; `LLD §8.16`; `LLD §8.4`; `LLD §8.10`; `LLD §13.2`;
`HLD §6.11`; `HLD §9`, item 7; ADR-0002; ADR-0010.

### 2.6 Remoção, revogação e planos existentes não são reescritos nem restaurados

Remover uma **Condição de saúde** individualmente ou revogar o **Consentimento de condição de
saúde** (depois da confirmação na interface) não altera sessões do **Plano vigente** nem de planos
históricos, não restaura sessões já ajustadas e não apaga balanços, calibrações, conversas ou
anotações geradas. O próximo **Plano** novo, a regeneração da **Meta** e a próxima **Calibração do
plano** seguem o fluxo normal da `F08` — para atleta de 12 anos ou mais, voltam a exigir a
**Sessão de benchmark** quando for o caso — agora com a nova restrição efetiva (ou sem restrição
se não houver condição). Revogar o consentimento apaga todas as condições do atleta na mesma
transação e volta a área ao estado sem consentimento; remover uma condição apaga só ela.

Origem: PRD §3 fluxo 7; PRD §5 critério 13; `LLD §5.6`; `LLD §8.17`; `HLD §6.13`; ADR-0010.

### 2.7 Propostas, edição de sessão e a restrição determinística

O coach só propõe; persistência continua exigindo ação do atleta (`HLD §9`, item 7; `ADR-0002`).
Quando há restrição automática ativa, a validação no servidor garante que **Propostas** e edições
de sessão não ultrapassem o teto de qualidade nem aumentem o **Plano** já restrito:

- `ProposalValidationService` (`LLD §11.7 — Validação`) rejeita com o código novo
  `CONDITION_CAP` (mensagem pt-BR) a proposta que, no estado final da semana, passar do teto de
  qualidade efetivo (`maxQualitySessions`), aumentar o volume planejado semanal acima do volume
  atual da mesma semana do **Plano vigente** ou aumentar a distância do `long_run` acima do atual.
  Propostas que reduzem, trocam tipo dentro do teto ou não aumentam o plano continuam válidas pelos
  demais critérios existentes; a restrição não cria tipo de proposta nem libera escrita pela IA.
- `PUT /training-plans/:planId/sessions/:sessionId` e `PUT .../sessions/batch` revalidam a mesma
  condição no estado final da semana (`LLD §8.8`), além da **Política de idade** existente, e
  recusam com `400 CONDITION_POLICY` (mensagem pt-BR), sem `acknowledge` que dispense a condição.
  Sessões passadas/concluídas continuam fora de qualquer ajuste; o `rest` continua zerado.
- Sem condição automática ativa (nenhuma condição, só "outra" ou detalhe sem restrição), nada muda
  na validação de propostas ou edição.

Origem: PRD §3 fluxos 5 e 8; PRD §5 critérios 6 e 14; `LLD §8.8`; `LLD §11.7`; `HLD §9`, itens 3,
7 e 8; ADR-0002; ADR-0010.

### 2.8 Contexto do coach: chat, Balanço semanal e Avaliação do coach, sem tarefa nova de IA

O `HealthConditionsService` expõe um snapshot para contexto (`getSnapshot(userId)`), nulo sem
consentimento ou sem condição declarada; com dados, traz as condições (categoria e detalhe) e a
restrição efetiva. O snapshot entra:

- no `CoachService.buildContext`, compartilhado por `POST /coach/chat` e `POST /coach/chat/stream`,
  como bloco `Condições de saúde do atleta (JSON):` quando existe;
- no contexto e no hash do **Balanço semanal** (`LLD §11.9`), na chave `condicoesDeSaude`, com o
  hash cobrindo exatamente o snapshot enviado; mudar condição/categoria/detalhe que altere o
  snapshot muda o hash e faz uma revisão `partial` ser regerada na próxima leitura; revisão `final`
  permanece congelada e o snapshot ausente não muda o hash existente;
- no contexto de `GoalsService.assess` / `goal-assessment`, para a **Avaliação do coach** conhecer
  as condições ativas e a restrição (inclusive `benchmarkDispensed`), sem alterar os códigos de
  inconsistência ou o fallback determinístico.

A regra compartilhada `HEALTH_CONDITIONS_RULES` entra no prompt de `coach_reply` (chat),
`weekly_review` e `goal_assessment`: usar só as condições do contexto; comentar em texto e, se
couber, usar as **Propostas** existentes respeitando a restrição; nunca criar, alterar ou remover
**Condição de saúde**, nunca decidir a restrição, nunca diagnosticar/prescrever/tratar, nunca
inferir condição por peso, IMC, medidas, atividades ou conversa, e nunca afirmar que alterou o
plano. Não há tarefa, tier, timeout, teto de tokens, fornecedor ou porta nova de IA (`LLD §12`,
`§12.1`, `§19.4`); a IA continua sem gravar plano ou condição.

Origem: PRD §3 fluxos 3 e 8; PRD §5 critérios 4, 8, 14 e 16; `LLD §11.1`; `LLD §11.3`;
`LLD §11.4`; `LLD §11.7`; `LLD §11.9`; `LLD §12`; `LLD §12.1`; `LLD §19.4`; `HLD §6.5`;
`HLD §6.9`; `HLD §6.11`; ADR-0002; ADR-0010.

### 2.9 Interface reutiliza Perfil, Meta, Plano e Calibração, sem página nova

A área **Condições de saúde** é um componente reutilizável em `src/components/ui` montado em
`/profile`, ao lado das áreas existentes, sem página nova, item de sidebar, Server Action,
WebSocket ou SSE (`LLD §17.1`, `§17.5`, `§17.6`; `§19.3` não se aplica a rota nova). A área segue o
molde de `body-measurements-card` (`LLD §17.5`): busca a visão em `useEffect` com flag `active`,
isola carregamento/erro do restante do Perfil, trata sem consentimento, vazio, erro com tentar
novamente, formulário, edição, exclusão e revogação com confirmação em `alert-dialog`, em pt-BR,
com os textos de referência do PRD §5. Categoria vem da lista fechada devolvida pela visão; efeitos
vêm da restrição devolvida pelo servidor, sem duplicar os números no frontend.

`/goal` consulta a visão de condições de forma não bloqueante e mostra as condições ativas e o
que restringem na **Avaliação do coach** e antes de salvar/regenerar; com `benchmarkDispensed`
verdadeiro, o campo de dia da **Sessão de benchmark** fica opcional/ignorado e a tela avisa que o
**Plano** será conservador direto; sem a exceção, o fluxo da `F08` continua exigindo o dia para
atleta de 12 anos ou mais. `/training-plan` consulta a visão de forma não bloqueante para mostrar
as condições ativas, os efeitos e o aviso da exceção quando houver **Plano**, e o diálogo de
"Regerar plano" não exige o dia quando `benchmarkDispensed` é verdadeiro. O `calibration-card`
(`LLD §17.5`) exibe a restrição quando `content.changes.restriction` existir. O chat e o
`weekly-review-card` não ganham tela nova: propostas rejeitadas com `CONDITION_CAP` usam a mensagem
em pt-BR do servidor no mecanismo existente.

Origem: PRD §3 fluxos 1–9 e 12; PRD §5 critérios 1, 2, 8, 9, 11, 18 e 20; `LLD §17.3`;
`LLD §17.5`; `LLD §17.6`; `docs/design-system.md`; `HLD §10 — Requisitos não funcionais` (UX).

### 2.10 Privacidade, escopo e não mudança das demais regras de segurança

Toda leitura, escrita, snapshot e efeito de condição filtra por `userId`; condição, consentimento
ou efeito de outro atleta não aparece e não é alterado. Nenhum valor de condição ou detalhe é
logado. Esta funcionalidade não altera **Política de idade**, **Alerta de saúde**, **Alerta de
orientação**, **Alerta de excesso de treino**, **Relato de desconforto**, **Check-in semanal**,
**Analytics semanal**, **Aderência**, **Próximo treino** (regra), **Sessão de retorno**, **Treino
de força**, **Catálogo de exercícios**, **Medidas corporais** nem o **Consentimento de medidas
corporais**; os valores derivados do **Plano** (volume, longão e qualidade das sessões) refletem o
**Plano** ajustado como qualquer edição. O peso e o IMC continuam sem regra automática.

Origem: PRD §3 fluxos 10 e 11; PRD §5 critérios 15, 16 e 17; `LLD §2`; `LLD §13`; `LLD §14`;
`LLD §10`; `HLD §9`, itens 1 e 2; `HLD §10` (Segurança).

### 2.11 Pontos de teste adotados

Um único ponto de teste novo no backend — `HealthConditionsService` em
`src/health-conditions/health-conditions.service.spec.ts` — e asserções acrescentadas aos pontos
existentes de `training-plans`, `goals`, `coach`, `weekly-reviews`, `ai` e
`proposal-validation`. Controllers ficam finos, sem spec próprio; frontend sem runner novo, com
`npx tsc --noEmit` e roteiro manual (`LLD §18.3 — Testes existentes`; `.opencode/rules/tests.md`).

---

## 3. Componentes afetados

### 3.1 `veltra-backend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `users/entities/user.entity.ts` | existe | Nova coluna `healthConditionConsentAt` (timestamptz nullable), separada de `healthConsentAt` e `bodyMeasurementsConsentAt` | `§4.1`, `§4.2` |
| `health-conditions/entities/health-condition.entity.ts` | planejada | Nova entidade `health_conditions`, UUID v7 em `@BeforeInsert`, `userId`, `category`, `detail` nullable, auditoria, índice em `userId` | `§4.1`, `§19.2` |
| `health-conditions/health-condition-restriction.ts` | planejada | Helper puro: lista fechada de categorias e rótulos, mapeamento fixo, combinação mais conservadora por alavanca, `benchmarkDispensed` e restrição automática | `§13.2`, `§19.2`, `§19.4` |
| `health-conditions/health-conditions-context.ts` | planejada | Snapshot `getSnapshot` para coach/Balanço/Avaliação e regra compartilhada `HEALTH_CONDITIONS_RULES` | `§11.3`, `§11.4`, `§11.9` |
| `health-conditions/health-conditions.service.ts` | planejada | Consentimento (aceitar idempotente, revogar transacional), CRUD validado, visão com restrição, snapshot, ajuste imediato do **Plano vigente**, transição de **Sessão de benchmark** pendente com teto zero, escopo por usuário | `§5.6`, `§8.2`, `§8.17`, `§19.1`, `§19.2` |
| `health-conditions/health-conditions.controller.ts` e DTOs | planejada | Rotas da §5.1, DTOs com `class-validator`, validação de categoria/detalhe e ordem de rotas | `§19.1` |
| `health-conditions/health-conditions.module.ts` | planejada | Registra `HealthCondition` e `User`, importa `SessionModule` e `TrainingPlansModule` (ciclo via `forwardRef` no padrão da `LLD §8.9`/`§8.17`), exporta o service | `§3.2`, `§19.1` |
| `app.module.ts` | existe | Importa `HealthConditionsModule` | `§3.2` |
| `training-plans/training-plans.service.ts` | existe | Geração/regeneração e caminho conservador aplicam restrição; exceção da **Sessão de benchmark** por teto zero; transição de pendente para conservador; ajuste imediato de sessões futuras; guarda de edição `CONDITION_POLICY` | `§8.1`, `§8.2`, `§8.4`, `§8.6`, `§8.8`, `§8.17`, `§13.2` |
| `training-plans/training-plans.controller.ts` | existe | Sem rota nova; `POST /training-plans/regenerate` ignora `benchmarkDate` quando a restrição dispensa a **Sessão de benchmark** | `§8.1`, `§19.1` |
| `training-plans/plan-methodology.ts` e helpers de volume | existem | Reutilizam pisos/ajustes para aplicar os fatores da condição sem duplicar a metodologia | `§8.4`, `§8.10`, `§13.2` |
| `training-plans/plan-calibration.ts` | existe | Restrição no pacote/hash/diff; `content.changes.restriction`; aplicação recalcula com a condição | `§8.16`, `§13.2` |
| `training-plans/training-plans.service.spec.ts`, `plan-calibration.spec.ts`, `plan-methodology.spec.ts` | existem | Asserções de geração, exceção, ajuste imediato, guardas, calibração/hash/diff e regressão | `§18` |
| `goals/goals.service.ts` | existe | Criação/edição/retry/avaliação respeitam `benchmarkDispensed` (ignora dia, gera conservador condicionado, `plan_failed`/retry, contexto da avaliação) | `§9`, `§8.17`, `§19.1` |
| `goals/goals.controller.ts` | existe | Sem rota nova; comportamento das rotas de Meta/de avaliação/retry ajustado pela regra acima | `§9` |
| `goals/goal-assessment.ts` | existe | Contexto JSON da **Avaliação** recebe condição/restrição; códigos e fallback preservados | `§9`, `§12` |
| `goals/goals.service.spec.ts`, `goal-assessment.spec.ts` | existem | Asserções da exceção por teto zero, retry, avaliação e regressão da `F08` | `§18` |
| `coach/coach.service.ts` | existe | Injeta `HealthConditionsService`; inclui o snapshot no `buildContext` e a regra no prompt do chat, também no stream | `§11.3`, `§11.4`, `§12` |
| `coach/coach.module.ts` | existe | Importa `HealthConditionsModule` | `§3.2`, `§11` |
| `coach/proposal-validation.service.ts` | existe | Rejeita proposta com `CONDITION_CAP` quando excede o teto/impede aumento indevido pela restrição efetiva | `§11.7` |
| `coach/coach.service.spec.ts`, `proposal-validation.service.spec.ts` | existem | Asserções de contexto/prompt do chat e do novo código de rejeição | `§18` |
| `weekly-reviews/weekly-review-context.ts` | existe | `healthConditions` no contexto (`condicoesDeSaude`) e no hash (`LLD §11.9`) | `§11.9` |
| `weekly-reviews/weekly-reviews.service.ts` | existe | Coleta snapshot; contexto/hash; nenhuma tarefa de IA nova | `§11.9` |
| `weekly-reviews/weekly-reviews.module.ts` | existe | Importa `HealthConditionsModule` | `§3.2` |
| `weekly-reviews/weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts` | existem | Asserções de contexto/hash/snapshot e regeração de `partial` vs `final` | `§18` |
| `ai/ai.service.ts` | existe | Inclui `HEALTH_CONDITIONS_RULES` nos prompts de `weekly_review` e `goal_assessment`; tarefa, tier, timeout, teto e fornecedor não mudam | `§12`, `§12.1`, `§19.4` |
| `ai/ai.service.spec.ts` | existe | Asserções da regra nos prompts e de ausência de tarefa nova | `§18` |
| `health-conditions/health-conditions.service.spec.ts` | planejada | Único ponto de teste novo | `§18` |
| `health`, `analytics`, `achievements`, `insights`, `health-guidance`, `body-measurements`, `strength-workouts`, `exercise-catalog` | existem | Sem mudança de regra: não leem condição; `health-guidance` e `body-measurements` mantêm consentimento e regras próprios | `§13`, `§14`, `§15`, `§10`, `§11.10`–`§11.12`, `§5.6`, `§8.18`, `§8.19` |

### 3.2 `veltra-frontend`

| Componente | Situação | O que muda | LLD de origem |
|---|---|---|---|
| `src/lib/api/health-conditions.ts` | planejada | `getHealthConditions`, `acceptHealthConditionsConsent`, `revokeHealthConditionsConsent`, `createHealthCondition`, `updateHealthCondition`, `deleteHealthCondition`; propaga `ApiError` | `§17.3` |
| `src/lib/api/types.ts` | existe | Tipos de categoria, visão, condição, restrição, `planAdjustment`, `CalibrationContent.changes.restriction` e `CoachRejectionCode` com `CONDITION_CAP` | `§17.3` |
| `src/lib/health-condition-display.ts` | planejada | Rótulos de efeitos e textos de aviso em pt-BR a partir da restrição/categorias da API; reutilizado nas telas | `§17.5` |
| `src/components/ui/health-conditions-card.tsx` | planejada | Área **Condições de saúde**: consentimento, lista, formulário, edição, exclusão e revogação com `alert-dialog`, estados de carregamento/vazio/erro/sucesso, avisos de "outra" e da exceção | `§17.5`, `§17.6` |
| `src/app/(authenticated)/profile/page.tsx` | existe | Monta `HealthConditionsCard` sem alterar dados do atleta, política de idade nem `BodyMeasurementsCard`; carregamento/erro independentes | `§17.6` |
| `src/app/(authenticated)/goal/page.tsx` | existe | Carrega condições sem bloquear; mostra condições/efeitos na **Avaliação**; com `benchmarkDispensed`, dia da **Sessão de benchmark** opcional/ignorado e aviso do **Plano** conservador | `§17.6` |
| `src/app/(authenticated)/training-plan/page.tsx` | existe | Carrega condições sem bloquear; mostra condições/efeitos e aviso de exceção; diálogo "Regerar plano" dispensa o dia quando `benchmarkDispensed` | `§17.6` |
| `src/components/ui/calibration-card.tsx` | existe | Exibe a restrição no diff quando `content.changes.restriction` existe | `§17.5` |
| `src/components/ui/alert-dialog.tsx`, `Button`, `PerformanceCard` e `lib/format.ts` | existem | Reutilizados; sem componente ou token novo | `§17.5` |
| `src/app/(authenticated)/dashboard/page.tsx` | existe | Sem mudança de código além de herdar o `calibration-card` com restrição | `§17.6` |

Nenhuma página, item de sidebar, Server Action, WebSocket, SSE ou runner de testes de frontend novo.
`/coach/chat` e `weekly-review-card` não ganham UI nova; o erro de proposta `CONDITION_CAP` chega
pela mensagem do servidor no mecanismo de rejeição existente.

---

## 4. Dados

Delta sobre `LLD §4.1 — Entidades e colunas` e `LLD §4.2 — Observações de modelagem`; a entidade
nova segue `LLD §19.2 — Nova entidade`. Não há migration versionada nesta entrega (§4.4).

### 4.1 `users`

| Coluna | Tipo | Observação |
|---|---|---|
| `healthConditionConsentAt` | timestamptz nullable | Instante em que o atleta aceitou o **Consentimento de condição de saúde**; nulo = não consentido. Separado de `healthConsentAt` e `bodyMeasurementsConsentAt`. |

### 4.2 `health_conditions` (nova)

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid PK | UUID v7 gerado em `@BeforeInsert`. |
| `userId` | uuid | Escopo do atleta (sem FK explícita, como `body_measurements.userId` e `goals.userId`). |
| `category` | varchar | Um dos seis valores da lista fechada (`musculoskeletal_injury`, `cardiac`, `respiratory`, `pregnancy_postpartum`, `metabolic`, `other`), validado no DTO/serviço, sem `CHECK`. |
| `detail` | text nullable | Detalhe livre opcional, `trim`; vazio vira `null`; limite de 500 caracteres validado no DTO/serviço. Não altera a restrição. |
| `createdAt`, `updatedAt` | timestamptz | Auditoria. |

Índice: `IDX_health_conditions_user` em `userId`; sem índice único (o atleta pode ter várias
condições, inclusive mais de uma declaração da mesma categoria), e a combinação por alavanca é
calculada na leitura/serviço. Sem `CHECK`: categoria, tamanho do detalhe e presença no
consentimento são validados no DTO/serviço. Colunas e detalhe são dados sensíveis de saúde e não
são logados.

### 4.3 Colunas existentes reutilizadas

Nenhuma coluna nova em `goals`, `training_plans` ou `plan_calibrations`: a exceção da **Sessão de
benchmark** reutiliza `goals.benchmarkDate`, `goals.benchmarkBeforePlan`, `goals.status` e
`training_plans.kind`/`supersededAt` (`LLD §8.17`); a calibração reutiliza `plan_calibrations.content`
(jsonb), cujo `changes` ganha o campo opcional `restriction` (§5.3), sem alteração de schema.

### 4.4 Sem migration versionada

Nenhuma mudança de schema tem migration versionada nesta entrega; desenvolvimento continua
dependendo de `DB_SYNCHRONIZE` e produção continua bloqueada pela lacuna de migrations do
`LLD §20 — Lacunas e cuidados conhecidos`. A funcionalidade convive com a lacuna, não a resolve.

---

## 5. Interfaces

Todas as rotas novas são autenticadas, resolvem o atleta por `AuthSessionService.resolveUserId(req)`
e escopam por `userId`; entram no `HLD §8 — Superfície da API` e seguem
`LLD §19.1 — Novo endpoint autenticado`. Não há WebSocket, SSE, Server Action ou integração externa
nova.

### 5.1 Rotas de Condições de saúde

| Rota | Corpo/param | Resposta | Regras |
|---|---|---|---|
| `GET /health-conditions` | — | `HealthConditionsView` | Sem consentimento devolve `consent: false`, `categories` da lista fechada, `conditions: []` e restrição padrão, sem expor declarações. Com consentimento devolve as condições do atleta e a restrição efetiva. |
| `POST /health-conditions/consent` | — | `HealthConditionsView` | `@HttpCode(200)`. Aceita o **Consentimento de condição de saúde** gravando `healthConditionConsentAt` quando nulo e mantendo o instante original ao repetir; não cria condição nem altera o **Plano**. |
| `DELETE /health-conditions/consent` | — | `HealthConditionsView` | `@HttpCode(200)`. Revoga em transação: limpa `healthConditionConsentAt` e apaga todas as `health_conditions` do atleta; falha em qualquer passo aborta sem resíduo; idempotente; não reescreve nem restaura o **Plano**. Declarada antes de `DELETE /health-conditions/:id`. |
| `POST /health-conditions` | `{ category, detail? }` | `HealthConditionsMutationView` | Exige consentimento; categoria na lista fechada; `detail` opcional, `trim`, vazio vira `null`, até 500 caracteres; cria a condição e aplica a restrição imediata do §2.4; devolve `planAdjustment`. |
| `PUT /health-conditions/:id` | `{ category?, detail? }` | `HealthConditionsMutationView` | Exige consentimento; id UUID malformado/inexistente/de outro atleta → `404 HEALTH_CONDITION_NOT_FOUND`; campos omitidos mantêm o valor atual, `detail: null`/vazio limpa; mudança que torne a restrição mais restritiva aplica o ajuste imediato; afrouxar/detalhe não restaura; devolve `planAdjustment` nulo quando não há efeito. |
| `DELETE /health-conditions/:id` | — | `HealthConditionsMutationView` | Exige consentimento; apaga apenas a condição do próprio atleta ou `404 HEALTH_CONDITION_NOT_FOUND`; não reescreve nem restaura o **Plano**; `planAdjustment` nulo. |

Forma de `HealthConditionsView` (`snake_case` na API, `camelCase` no client):

```json
{
  "consent": true,
  "categories": [
    { "value": "musculoskeletal_injury", "label": "Lesão ou dor musculoesquelética em recuperação" },
    { "value": "cardiac", "label": "Condição cardíaca" },
    { "value": "respiratory", "label": "Condição respiratória" },
    { "value": "pregnancy_postpartum", "label": "Gestação ou pós-parto" },
    { "value": "metabolic", "label": "Condição metabólica" },
    { "value": "other", "label": "Outra" }
  ],
  "conditions": [
    {
      "id": "uuid",
      "category": "cardiac",
      "detail": "acompanhamento cardiológico",
      "restriction": {
        "volumeFactor": 0.6,
        "longRunFactor": 0.6,
        "maxQualitySessions": 0
      },
      "createdAt": "2026-12-29T12:00:00.000Z",
      "updatedAt": "2026-12-29T12:00:00.000Z"
    }
  ],
  "restriction": {
    "volumeFactor": 0.6,
    "longRunFactor": 0.6,
    "maxQualitySessions": 0,
    "benchmarkDispensed": true,
    "automatic": true
  }
}
```

- `categories` sempre traz a lista fechada na ordem do PRD §5; sem consentimento, `conditions` é
  `[]` e `restriction` é o padrão `{ volumeFactor: 1, longRunFactor: 1, maxQualitySessions: null,
  benchmarkDispensed: false, automatic: false }`.
- `conditions[i].restriction` é a restrição fixa da categoria (`other`: `1, 1, null`).
- `restriction` combina as condições ativas pelo mais conservador por alavanca; `automatic` é
  verdadeiro só quando ao menos uma condição ativa tem restrição automática; `benchmarkDispensed`
  é verdadeiro quando `maxQualitySessions === 0`.

`HealthConditionsMutationView` é `HealthConditionsView` acrescido de:

```json
{
  "planAdjustment": {
    "immediate": true,
    "changedSessions": 4,
    "changedWeeks": 2,
    "benchmarkDispensed": false,
    "planFailed": false
  }
}
```

`planAdjustment` é `null` quando a mutação não afeta o **Plano** (consentimento não muda condição;
remoção/revogação não reescreve; edição de detalhe ou afrouxamento não restaura).
`immediate` é verdadeiro quando o ajuste imediato alterou ao menos uma sessão futura;
`benchmarkDispensed` é verdadeiro quando a exceção gerou/regenerou **Plano** conservador;
`planFailed` é verdadeiro quando a condição foi salva mas a geração do **Plano** conservador
falhou (`Meta` fica `plan_failed` para retry em `POST /goals/:id/retry`).

Validação e erros de regra (todos com `message` em pt-BR):

| Código | Status | Quando |
|---|---|---|
| `CONDITION_CONSENT_REQUIRED` | 400 | `POST`/`PUT`/`DELETE` de condição sem `healthConditionConsentAt`. |
| `INVALID_HEALTH_CONDITION` | 400 | Categoria fora da lista fechada ou `detail` não textual/acima de 500 caracteres (além da validação estrutural do DTO). |
| `HEALTH_CONDITION_NOT_FOUND` | 404 | `PUT`/`DELETE` de id malformado, inexistente ou de outro atleta. |
| `CONDITION_POLICY` | 400 | Edição de sessão (§8.8) que ultrapassa a restrição efetiva do atleta. |
| `CONDITION_CAP` | 400 (rejeição de proposta) | Proposta do coach/balanço recusada pela restrição efetiva no array `rejections` (`LLD §11.7`). |

Ordem no serviço para `PUT`/`DELETE`: consentimento → validação do id/existência → categoria/
detalhe (no `PUT`) → regra de ajuste. Categoria/detalhe inválidos no `POST` não gravam nada.

### 5.2 Rotas existentes com comportamento estendido

Sem novas rotas nestes domínios; os contratos de resposta existentes são preservados.

| Rota | Delta |
|---|---|
| `POST /goals`, `PUT /goals/:id` | Com `benchmarkDispensed`, `benchmarkDate` é opcional/ignorado e a **Meta** segue o caminho conservador condicionado (§2.3), com `benchmarkBeforePlan = true`, `benchmarkDate = null`, `status = active` ou `plan_failed`; sem a exceção, `F08` inalterada. A restrição efetiva também é aplicada no **Plano** gerado após o benchmark. |
| `POST /goals/assessment` | Com `benchmarkDispensed`, não valida `benchmarkDate`; contexto da IA recebe condição/restrição; códigos e fallback preservados. Sem a exceção, `F08` inalterada. |
| `POST /goals/:id/retry` | Com `benchmarkDispensed`, `plan_failed`/`benchmark_failed` refazem o **Plano** conservador condicionado, sem criar plano/sessão `benchmark`; demais estados seguem `GOAL_NOT_RETRYABLE`. Sem a exceção, `F08` inalterada. |
| `POST /training-plans/regenerate` | Com `benchmarkDispensed`, `benchmarkDate` é opcional/ignorado, chama o caminho conservador condicionado e devolve `{ regenerated: true }` sem `weeks`; trava ocupada mantém `{ regenerated: true }` sem marcar/criar. Sem a exceção, `F08` inalterada. |
| `PUT /training-plans/:planId/sessions/:sessionId` e `PUT /training-plans/:planId/sessions/batch` | Revalidam a restrição efetiva no estado final; recusa com `400 CONDITION_POLICY` sem alterar sessão nem `plannedWeeklyKm`. |
| `GET /training-plans/calibration`, `POST .../retry`, `POST .../:calibrationId/decision` | `content.changes.restriction` opcional (§5.3); hash inclui a restrição; aplicação recalcula com a condição; nenhum estado ou erro novo. |
| `GET /weekly-reviews`, `GET /weekly-reviews/latest`, `POST /weekly-reviews/generate` | Contexto/hash do **Balanço semanal** incluem `condicoesDeSaude`; forma de resposta inalterada. |
| `GET /coach/chat`, `POST /coach/chat`, `POST /coach/chat/stream` | Contexto do chat inclui condições quando existem; forma de resposta e SSE inalteradas; propostas podem trazer rejeição `CONDITION_CAP`. |
| `GET /users/me`, `PATCH /users/me` | Sem mudança; o consentimento de condição não entra no perfil. |

### 5.3 Visão da Calibração do plano

`plan_calibrations.content.changes` pode trazer:

```json
{
  "paces": { "before": {}, "after": {} },
  "weeks": [],
  "restriction": {
    "volumeFactor": 0.6,
    "longRunFactor": 0.6,
    "maxQualitySessions": 0,
    "categories": ["cardiac"]
  }
}
```

`restriction` existe só quando há restrição automática ativa e ela altera ao menos uma sessão/
semana da proposta; fica omitido ou nulo nos demais casos. `categories` são as categorias ativas
que entram na combinação (ordenadas). O `summary` em pt-BR pode mencionar a restrição; o cartão
mostra o bloco `restriction` quando presente.

### 5.4 Snapshot interno para o coach

`HealthConditionsService.getSnapshot(userId)` não é rota pública. Devolve `null` sem consentimento
ou sem condição declarada; com dados:

```json
{
  "conditions": [
    { "category": "cardiac", "label": "Condição cardíaca", "detail": "acompanhamento cardiológico" }
  ],
  "restriction": {
    "volumeFactor": 0.6,
    "longRunFactor": 0.6,
    "maxQualitySessions": 0,
    "benchmarkDispensed": true,
    "automatic": true
  }
}
```

O chat serializa o snapshot em bloco identificado de **Condições de saúde**; o **Balanço semanal**
recebe o snapshot em `healthConditions` e o serializa como `condicoesDeSaude` no contexto e no
hash; a **Avaliação do coach** recebe o snapshot no contexto `goal_assessment`. Sem snapshot, o
bloco e a chave são omitidos e o hash existente não muda.

### 5.5 Client HTTP do frontend

`src/lib/api/health-conditions.ts` usa `api.get`, `api.post`, `api.put` e `api.del` do client
existente (`LLD §17.3 — Client HTTP`) com os caminhos da §5.1; as funções devolvem as visões e
propagam `ApiError` sem engolir erro. `getHealthConditions` e as mutações usam o mesmo arquivo;
`health-condition-display.ts` monta os textos de efeito/aviso a partir da restrição devolvida pelo
servidor, sem repetir os números do mapeamento.

---

## 6. Estados e regras

### 6.1 Mapeamento das Condições de saúde e combinação

| Categoria (`category`) | Rótulo pt-BR | Volume planejado | Longão | Qualidade |
|---|---|---|---|---|
| `musculoskeletal_injury` | Lesão ou dor musculoesquelética em recuperação | −30% (`0.7`) | −30% (`0.7`) | 0 |
| `cardiac` | Condição cardíaca | −40% (`0.6`) | −40% (`0.6`) | 0 |
| `respiratory` | Condição respiratória | −25% (`0.75`) | −25% (`0.75`) | 0 |
| `pregnancy_postpartum` | Gestação ou pós-parto | −25% (`0.75`) | −25% (`0.75`) | 0 |
| `metabolic` | Condição metabólica | −20% (`0.8`) | −20% (`0.8`) | 1 (máx. 1 estímulo/semana) |
| `other` | Outra | sem restrição (`1`) | sem restrição (`1`) | sem teto (`null`) |

Regras:

- Com várias condições ativas, vale o teto mais conservador por alavanca: menor `volumeFactor`,
  menor `longRunFactor` e menor `maxQualitySessions` não nulo; se nenhuma condição tiver teto de
  qualidade, `maxQualitySessions = null`.
- `benchmarkDispensed` é `maxQualitySessions === 0`; `automatic` é verdadeiro quando alguma
  condição ativa não é `other`.
- `other` e detalhe livre não ajustam o **Plano** automaticamente; ficam no contexto do coach e
  nas **Propostas** e disparam o aviso de "Outra sem mapeamento" na interface. O detalhe livre
  nunca altera a restrição.
- O mapeamento e os tetos são fixos no backend; não há grau de severidade nem decisão de IA.
- Validação clínica da lista, do mapeamento e dos tetos é requisito de liberação do PRD §5, não
  uma regra de runtime.

### 6.2 Ciclo do consentimento

```mermaid
stateDiagram-v2
  [*] --> SemConsentimento
  SemConsentimento --> ComConsentimento: POST /health-conditions/consent
  ComConsentimento --> SemConsentimento: DELETE /health-conditions/consent (apaga todas as condições)
```

- **Sem consentimento**: `GET` devolve `consent: false`, `categories`, `conditions: []` e restrição
  padrão; `POST`/`PUT`/`DELETE` de condição devolvem `400 CONDITION_CONSENT_REQUIRED`; a área
  explica a finalidade e oferece aceitar, sem formulário.
- **Com consentimento**: declarar, editar, remover e revogar ficam disponíveis; aceitar de novo é
  idempotente e mantém `healthConditionConsentAt` original; criar/editar/remover não altera os
  outros consentimentos.
- **Revogação**: confirmada na interface, limpa `healthConditionConsentAt` e apaga todas as
  condições do atleta na mesma transação; falha em qualquer passo aborta tudo; revogar de novo é
  idempotente e devolve visão sem consentimento. Não reescreve nem restaura o **Plano**.

### 6.3 Geração e regeneração do Plano

- **Precedência**: `F07` calcula base/paces/volume/longão; aplica-se a restrição efetiva
  (volume, longão, qualidade); em seguida permanecem os tetos da **Política de idade** quando mais
  restritivos; pisos da `F07` preservados; resultado nunca aumenta nenhuma sessão. Paces do
  `Plano` não são recalculados pela condição; `race` (distância da **Meta**), `rest` e **Treino
  de força** não mudam; dia/`dayOrder` e **Dia único** preservados; nenhum tipo de sessão novo.
- **Qualidade**: o número de sessões de qualidade por semana é limitado pelo teto efetivo
  (`interval`, `tempo`, `fartlek`, `benchmark` contam, `LLD §13.2`); excedentes viram `easy` no
  mesmo dia; teto 0 gera semana sem qualidade; teto 1 gera no máximo uma; `race` não conta como
  qualidade.
- **`benchmarkDispensed = true`**: cai no caminho conservador da `F08` (`conservativeBase`, sem
  Melhores tempos recentes/Benchmark verificado, fallback do nível + política de idade) e aplica a
  restrição por cima; não cria plano pendente nem sessão `benchmark`; `POST /goals`,
  `PUT /goals/:id`, `POST /goals/assessment`, `POST /training-plans/regenerate` e
  `POST /goals/:id/retry` ignoram/omitam `benchmarkDate`; sucesso marca `benchmarkBeforePlan =
  true`, `benchmarkDate = null`, `status = active` e os planos/Metas anteriores como na `F08`;
  falha remove planos parciais e grava `plan_failed`, preservando a **Meta** e as condições.
- **`benchmarkDispensed = false` (teto 1 ou sem restrição de qualidade)**: fluxo `F08` normal
  (para atleta de 12 anos ou mais, **Sessão de benchmark** obrigatória antes do **Plano**); o
  **Plano** gerado após o **Benchmark de 3 km** verificado aplica a restrição efetiva; abaixo de
  12 anos o caminho conservador existente também aplica a restrição efetiva.
- **Calibração**: `benchmarkBeforePlan = true` no **Plano** conservador por condição segue a regra
  da `F08-T04` (duas sessões não-descanso concluídas na semana 1; sem contar `benchmark`).
- **Planos existentes e históricos** não são regenerados por declarar/alterar/remover condição;
  apenas o ajuste imediato do §6.4 atua nas sessões futuras do **Plano vigente** (e a exceção de
  pendente do §6.4).

### 6.4 Ajuste imediato nas sessões futuras do Plano vigente

- **O que dispara**: `POST`/`PUT` de condição (ou revogação de condição individual? não) que torne
  a restrição efetiva mais restritiva; nunca `DELETE` de condição, revogação de consentimento,
  aceite de consentimento, edição de detalhe ou afrouxamento.
- **Escopo**: sessões do **Plano vigente** (`findActiveGoal`, `goalId` correspondente, planos
  `plan` não `superseded`), com data local ≥ hoje, não concluídas e não `rest`; `race` e `rest`
  ficam intactos; inclui o restante da semana atual e semanas futuras, inclusive `frozenAt`;
  passado e concluído nunca entram.
- **Cálculo**: a razão `novoFator / fatorAnterior` (≤ 1) da restrição efetiva é aplicada às
  sessões futuras não-descanso (e ao `long_run` futuro com a razão do longão); a restrição
  anterior vem da restrição efetiva das condições antes da mutação. O teto de qualidade novo
  limita as sessões de qualidade da semana contando as já passadas/concluídas; excedentes futuros
  viram `easy` de mesmo dia, com pace leve existente no **Plano** e `day`/`dayOrder` preservados;
  demais mantêm o pace. Aplica-se `floor`/pisos da `F07` (`LLD §8.10`) e revalida a **Política de
  idade** (`LLD §13.2`) no estado final; se os pisos impedirem atingir o alvo, fica o mais próximo
  possível sem aumentar sessão. Recalcula `plannedWeeklyKm` das semanas tocadas.
- **Preservação**: `focus`, `coachNotes`, `frozenAt`/`frozenReason`, `volumeAdjusted*`,
  `completed`, vínculos, realizados, notas e **Treino de força** não mudam; nenhum dia/`dayOrder`
  muda.
- **Transação**: condição + ajuste do **Plano vigente** na mesma transação, planos travados na
  ordem plano → sessões (`pessimistic_write`, `LLD §8.8`); erro não salva condição nem altera
  sessão.
- **Pendente com teto zero**: **Meta** corrente em `pending_benchmark`/`benchmark_failed` e nova
  restrição com `benchmarkDispensed = true`: remove plano/sessão pendente, gera **Plano**
  conservador condicionado sob `plan-cycle:attempt:<goalId>`; sucesso deixa **Meta** `active` com
  `benchmarkBeforePlan = true`/`benchmarkDate = null` e marca planos/Metas anteriores como na
  `F08`; falha deixa `plan_failed`, preservando a **Meta** e a condição (retry em
  `POST /goals/:id/retry`). Teto 1 ou sem teto de qualidade não toca a **Sessão de benchmark**
  pendente.
- **Resposta**: `planAdjustment` (§5.1) com `immediate`, `changedSessions`, `changedWeeks`,
  `benchmarkDispensed` e `planFailed`.

### 6.5 Remoção, revogação e restauração

- Remover uma condição ou revogar consentimento não altera sessões atuais nem histórico e não
  restaura sessões já reduzidas/convertidas; o próximo **Plano** novo, regeneração e calibração
  usam a restrição efetiva atual (sem condição/consentimento = sem restrição) e voltam ao fluxo
  normal da `F08` (inclusive exigir a **Sessão de benchmark** para 12 anos ou mais quando for o
  caso).
- Revogar consentimento não apaga conversas, balanços, calibrações, planos nem anotações; apaga só
  `healthConditionConsentAt` e as linhas de `health_conditions` do atleta, na mesma transação.
- Excluir a **Meta** continua apagando planos/sessões/balanços/calibrações em cascata (`LLD §9`);
  condições do atleta não são apagadas por excluir **Meta** (são dado de Perfil do atleta).

### 6.6 Calibração do plano

- A restrição efetiva entra na geração da proposta (semanas futuras alvo, fora da semana 1,
  passado, concluídas e congeladas), no hash canônico do insumo (restrição efetiva + categorias
  ativas ordenadas) e no recalculo da aplicação (`LLD §8.16`).
- `content.changes.restriction` (§5.3) só aparece quando a restrição automática ativa alterou algo
  na proposta; `summary` em pt-BR pode citar a restrição; o cartão exibe o bloco.
- `partial` atualiza quando o hash muda (inclusive condição/categoria); `final` permanece
  congelada, sem regeração; `failed`/retry e decisões mantêm o fluxo existente. Aplicação
  recalcula no estado atual com a condição e revalida pisos/idade, sem novo estado/erro; o
  `content` persistido é auditoria.

### 6.7 Propostas e edição de sessão

- **Proposta** (`LLD §11.7`): com restrição automática ativa, a validação no estado final da
  semana recusa com `CONDITION_CAP` quando o teto de qualidade for ultrapassado, quando o volume
  planejado semanal aumentar acima do atual da mesma semana do **Plano vigente** ou quando o
  `long_run` aumentar acima do atual. As demais regras (`INVALID_SESSION`, `PAST_OR_REST`,
  `OUT_OF_RANGE`, `AGE_CAP`, `EMPTY_CHANGES`, `MALFORMED`, `DAY_COLLISION`, `NO_REST_DAY`) não
  mudam; propostas que reduzem ou não aumentam continuam válidas.
- **Edição de sessão** (`PUT .../sessions/:sessionId` e `.../sessions/batch`): revalida a mesma
  restrição no estado final da semana e recusa com `400 CONDITION_POLICY` sem gravar nada; não há
  `acknowledge` para condição; `plannedWeeklyKm` só é gravado no sucesso.
- Sem restrição automática ativa (nenhuma condição ou só `other`), nenhuma mudança.

### 6.8 Contexto do coach, prompt e Balanço semanal

- **Chat**: `CoachService.buildContext` (compartilhado por `POST /coach/chat` e `/stream`) inclui o
  bloco de condições quando `getSnapshot` não é nulo; o prompt de sistema inclui
  `HEALTH_CONDITIONS_RULES`. O `ProposalValidationService` aplica `CONDITION_CAP` como na §6.7.
- **Balanço semanal**: `WeeklyReviewContextInput`/hash ganham `healthConditions`/`condicoesDeSaude`;
  snapshot nulo não inclui chave nem muda o hash atual; mudar condição que altere o snapshot muda
  o hash e regera `partial` na próxima leitura sob `weekly-review:attempt:<planId>`; `final` não
  regera; prompt `weekly_review` inclui `HEALTH_CONDITIONS_RULES`.
- **Avaliação do coach**: `GoalsService.assess`/`goal-assessment` inclui o snapshot no contexto
  `goal_assessment`; prompt inclui `HEALTH_CONDITIONS_RULES`; os códigos de inconsistência, o
  fallback e o restante do fluxo não mudam. A tela `/goal` mostra condições e efeitos a partir de
  `GET /health-conditions`, mesmo sem IA.
- **Limites e custo**: nenhuma tarefa, tier, timeout, teto, fornecedor ou porta nova; o custo do
  chat/Balanço/Avaliação continua o existente (`LLD §12.2`); a IA não grava condição, não altera
  plano e não decide restrição (`ADR-0002`).

### 6.9 Interface

- **Área Condições de saúde no Perfil**: carregamento em pt-BR; erro de carga com "Tentar
  novamente" e restante do Perfil utilizável; sem consentimento exibe o texto de referência e
  "Aceitar consentimento" sem formulário; com consentimento, sem condições mostra "Você ainda não
  declarou condições de saúde." com o formulário; formulário com "Condição" (lista fechada da
  visão), "Detalhe (opcional)" e ação de salvar; lista cada condição com categoria, detalhe,
  efeitos e ações de editar/remover; aviso educativo sempre com consentimento; "Outra sem
  mapeamento" quando aplicável; aviso da exceção da **Sessão de benchmark** quando
  `benchmarkDispensed`; exibe efeitos ("volume semanal limitado", "longão limitado", "sem sessões
  de qualidade" ou "até 1 sessão de qualidade por semana") a partir da restrição.
- **Confirmações e falhas**: "Remover condição" abre confirmação com o texto do PRD §5; "Revogar
  consentimento" abre confirmação com o texto do PRD §5; só chamam a API depois de confirmar;
  cancelar não altera nada. Falha ao salvar exibe a mensagem do servidor em pt-BR (ou fallback
  fixo), mantém o que foi preenchido e permite tentar de novo; falha ao remover/revogar mantém a
  visão atual e permite tentar de novo. Sucesso dá feedback em pt-BR; se a mutação trouxer
  `planAdjustment.immediate`, mostra o texto de **Ajuste imediato**; se `benchmarkDispensed`, mostra
  o aviso da exceção; se `planFailed`, avisa em pt-BR que a condição foi salva e que o **Plano**
  pode ser tentado de novo em `Plano`.
- **`/goal`**: ao carregar condições, mostra as condições ativas e o que restringem na **Avaliação
  do coach** e antes de salvar/regenerar; com `benchmarkDispensed`, não exige o dia da **Sessão de
  benchmark**, não valida localmente e envia `benchmarkDate` ausente/ignorado, com aviso de que o
  **Plano** será conservador sem a sessão; sem a exceção, mantém a validação e o fluxo da `F08`.
  Falha ao carregar condições não bloqueia a **Meta**; sucesso/falha de salvar preserva os dados
  preenchidos.
- **`/training-plan`**: ao carregar condições (não bloqueante), mostra as condições ativas,
  efeitos e, quando houver **Plano** e `benchmarkDispensed`, o aviso da exceção; o diálogo
  "Regerar plano" dispensa o dia quando `benchmarkDispensed` e o backend recebe `benchmarkDate`
  ausente; sem a exceção, mantém o diálogo e a validação da `F08`. O `calibration-card` mostra a
  restrição quando `content.changes.restriction` existe.
- **Sem nova UI**: chat, `weekly-review-card`, dashboard (herda o cartão) e demais telas não ganham
  componente, página, item de sidebar, Server Action ou canal novo; textos usam "Condição de
  saúde"/"Condições de saúde" e "Medida corporal", sem diagnosticar ou classificar o atleta.

### 6.10 Invariantes do `HLD §9` tocadas

| Invariante | Como a funcionalidade a respeita |
|---|---|
| 1 — Escopo por usuário | Toda rota, query, snapshot, ajuste imediato e contexto filtram por `userId`; condição/efeito de outro atleta não é lido, alterado nem exibido |
| 2 — Sessão | Todas as rotas novas usam `AuthSessionService.resolveUserId(req)` |
| 3 — Dia único no plano | O ajuste imediato, a geração e a calibração preservam `day`/`dayOrder`; nenhuma sessão é duplicada ou movida; edições/lotes continuam recusando `DAY_COLLISION` |
| 4 — Descanso | `rest` nunca é concluído, tem distância/pace zerados e fica fora do ajuste imediato e da conversão de qualidade |
| 7 — IA não aplica mudanças | Condições só entram no contexto; coach só comenta/propõe; `ProposalValidationService` valida e o atleta decide; a IA não cria/altera/remove condição nem grava plano; `ADR-0002` |
| 8 — Segurança por idade | Política de idade continua prevalecendo quando mais restritiva na geração, regeneração, calibração, ajuste imediato e validação de propostas/edições |
| 9 — Contrato de API | Rotas novas em `snake_case` no HLD §8/LLD; frontend tipado em `camelCase`; erros com `{ code, message }` |
| 10 — IDs | `health_conditions` usa UUID v7 em `@BeforeInsert` |
| 11 — Treino de força separado | Nenhuma regra, leitura ou escrita de **Treino de força** é alterada; pode dividir o dia com sessão ajustada |

As invariantes 5 (Próximo treino), 6 (Semana atual/Analytics) e as demais não têm regra alterada;
valores derivados do **Plano** refletem as sessões ajustadas como qualquer edição.

---

## 7. Decomposição em tarefas

A quebra em fatias, os bloqueios detalhados e os arquivos `tasks/<NN>-<titulo>/task.md` seguem o
molde da skill `to-tasks`; esta seção registra a decomposição proposta.

| Nº | Tarefa | Resultado entregável | Depende de |
|---|---|---|---|
| `01` | [`health-conditions-backend`](./tasks/01-health-conditions-backend/task.md) | Entidade `health_conditions`, coluna `users.healthConditionConsentAt`, módulo com consentimento e CRUD validado, visão com lista fechada/restrição efetiva, snapshot de contexto, escopo/privacidade e spec único do service | — |
| `02` | [`plan-generation-restriction`](./tasks/02-plan-generation-restriction/task.md) | Restrição efetiva aplicada a geração/regeneração e caminho conservador, com a exceção da **Sessão de benchmark** por teto zero em Meta, avaliação, regeneração e retry; asserções nos specs existentes de `training-plans` e `goals` | `01` |
| `03` | [`plan-immediate-restriction`](./tasks/03-plan-immediate-restriction/task.md) | Ajuste imediato das sessões futuras do **Plano vigente** ao declarar/editar condição, transição de pendente com teto zero, `planAdjustment`, guarda `CONDITION_POLICY` na edição e `CONDITION_CAP` na validação de propostas | `02` |
| `04` | [`plan-calibration-restriction`](./tasks/04-plan-calibration-restriction/task.md) | Restrição na **Calibração do plano**: geração, hash, aplicação e `content.changes.restriction`; asserções no spec puro e no service de planos | `02` |
| `05` | [`coach-condition-context`](./tasks/05-coach-condition-context/task.md) | Snapshot de condições no chat, **Balanço semanal** (contexto/hash) e **Avaliação do coach**, regra `HEALTH_CONDITIONS_RULES` nos prompts, sem tarefa nova de IA; asserções nos specs existentes | `01` |
| `06` | [`health-conditions-profile-ui`](./tasks/06-health-conditions-profile-ui/task.md) | Client/tipos/helper de exibição e área **Condições de saúde** no Perfil com consentimento, CRUD, confirmações, avisos e estados em pt-BR; `npx tsc --noEmit` e roteiro manual | `01`, `03` |
| `07` | [`plan-and-goal-condition-ui`](./tasks/07-plan-and-goal-condition-ui/task.md) | Condições/efeitos em `/goal`, exceção da **Sessão de benchmark** sem dia obrigatório, avisos/regeneração em `/training-plan`, restrição no `calibration-card` e tipos de rejeição; `npx tsc --noEmit` e roteiro manual | `02`, `03`, `04`, `06` |

**Ondas.** 1: `01`. 2: `02`, `05`. 3: `03`, `04`. 4: `06`. 5: `07`.

**Decisões compartilhadas.** `01` decide a lista fechada, a entidade/coluna, as rotas, a visão, o
snapshot e a restrição combinada; `02` decide a aplicação da restrição na geração e a exceção da
**Sessão de benchmark** (consumida por `03`, `04` e `07`); `03` decide o ajuste imediato, o
contrato `planAdjustment` e as guardas de edição/proposta (consumido por `06` e `07`); `04` decide
`content.changes.restriction` (consumido por `07`); `06` decide o client, os tipos e o helper de
exibição (consumidos por `07`).

---

## 8. Estratégia de teste

### 8.1 Pontos de teste

Um único ponto novo no backend, sem banco, Redis ou OpenAI; asserções acrescentadas aos pontos
existentes; frontend sem runner novo (`LLD §18.3`; `.opencode/rules/tests.md`).

| Ponto | Spec | Prova |
|---|---|---|
| `HealthConditionsService` | `src/health-conditions/health-conditions.service.spec.ts` (novo) | Consentimento, revogação transacional, CRUD, validação da lista/detalhe, restrição combinada, snapshot, escopo por usuário, erros e ajuste imediato/transição de pendente chamados pelo service |
| `TrainingPlansService` | `src/training-plans/training-plans.service.spec.ts` (existente) | Restrição na geração/regeneração; exceção de teto zero; ajuste imediato das sessões futuras (escopo, razão, qualidade, pisos, idade, `plannedWeeklyKm`); guarda `CONDITION_POLICY`; pendente/cap zero/retry; calibração com hash, diff e aplicação |
| `PlanCalibration` (helper puro) | `src/training-plans/plan-calibration.spec.ts` (existente) | Hash inclui restrição/categorias; `changes.restriction` só quando altera; `final` congelada; aplicação recalcula com condição |
| `PlanMethodology` (helper puro) | `src/training-plans/plan-methodology.spec.ts` (existente) | Fatores de volume/longão e teto de qualidade respeitam pisos/idade e não aumentam sessão; conversão de qualidade em `easy` |
| `GoalsService` | `src/goals/goals.service.spec.ts` (existente) | Criação/edição/retry/avaliação com `benchmarkDispensed`, `benchmarkDate` ignorado, `plan_failed` e preservação de Meta/condição; regressão da `F08` |
| `goal-assessment` (helper puro) | `src/goals/goal-assessment.spec.ts` (existente) | Contexto recebe condição/restrição; códigos e fallback preservados |
| `CoachService` | `src/coach/coach.service.spec.ts` (existente) | Chat e stream incluem o bloco de condições quando há snapshot e omitem quando não; regra no prompt |
| `ProposalValidationService` | `src/coach/proposal-validation.service.spec.ts` (existente) | Rejeição `CONDITION_CAP` para teto de qualidade, aumento de volume semanal e aumento de longão; demais regras preservadas |
| `WeeklyReviewContext` / `WeeklyReviewsService` | `src/weekly-reviews/weekly-review-context.spec.ts`, `weekly-reviews.service.spec.ts` (existentes) | `condicoesDeSaude` no contexto/hash; mudar condição altera hash e regera `partial`; `final` congelada; sem snapshot, hash existente preservado |
| `AiService` | `src/ai/ai.service.spec.ts` (existente) | `HEALTH_CONDITIONS_RULES` nos prompts de `weekly_review` e `goal_assessment`; nenhuma tarefa/tier/timeout/teto novo |
| `CalibrationCard` / telas | `npx tsc --noEmit` + roteiro manual (§8.3) | Exibição da restrição, consentimento/CRUD, avisos e exceção em pt-BR |

Controllers novos ficam finos, sem spec próprio; validados por `npm run build` e roteiro manual.

### 8.2 Cenários obrigatórios de unidade

**`HealthConditionsService` (novo):**

- `GET` sem consentimento devolve `consent: false`, `categories` da lista fechada, `conditions: []`
  e restrição padrão, sem expor linhas; aceitar consentimento é idempotente, grava
  `healthConditionConsentAt` quando nulo e não cria condição; revogar limpa a coluna e apaga todas
  as condições do atleta na mesma transação, aborta sem resíduo em falha no meio e é idempotente.
- `POST`/`PUT`/`DELETE` sem consentimento → `400 CONDITION_CONSENT_REQUIRED` sem escrita; categoria
  fora da lista ou detalhe acima de 500 caracteres → `400 INVALID_HEALTH_CONDITION`; `PUT`/`DELETE`
  id malformado/inexistente/de outro atleta → `404 HEALTH_CONDITION_NOT_FOUND`; `detail` vazio vira
  `null`; `PUT` parcial preserva campo omitido e `detail: null` limpa.
- Várias condições combinam pelo mais conservador por alavanca (cardíaca + respiratória →
  `0.6/0.6/0`; metabólica + cardíaca → `0.6/0.6/0`; metabólica + outra → `0.8/0.8/1`; só outra →
  `1/1/null`, `automatic: false`, `benchmarkDispensed: false`); detalhe e `other` não alteram
  restrição; snapshot é `null` sem consentimento/sem condição e traz condições + restrição quando
  há dados; toda leitura/escrita filtra por `userId` e não loga categoria/detalhe.
- Mutação que torna a restrição mais restritiva com **Plano vigente** dispara o ajuste imediato na
  mesma transação (escopo, razão, qualidade, resposta `planAdjustment`); detalhe, afrouxamento,
  remoção e revogação não disparam ajuste nem restauração; pendente/`benchmark_failed` com teto
  zero dispara o caminho conservador; falha de geração preserva condição/Meta e marca
  `plan_failed`; falha do ajuste transacional não guarda condição nem altera sessão.

**`TrainingPlansService` e `PlanMethodology` (asserções acrescentadas):**

- Geração com cardíaca gera volume/longão reduzidos e zero qualidade; metabólica limita a 1
  qualidade/semana; combinação usa o mais conservador; pisos da `F07` e **Política de idade** mais
  restritiva prevalecem; `race`/`rest`/`Treino de força` intocados; paces não recalculados; mesmo
  dia/`dayOrder`/`Dia único`; `plannedWeeklyKm` recalculado.
- `benchmarkDispensed`: Meta/edição/regeneração/avaliação/retry ignoram `benchmarkDate`, geram
  **Plano** conservador (`conservativeBase`, sem Melhores tempos recentes/Benchmark verificado) sem
  plano pendente/sessão `benchmark`, `benchmarkBeforePlan = true`, `benchmarkDate = null`; sucesso
  marca histórico `superseded`; falha limpa parciais e grava `plan_failed`; teto 1/no cap mantém o
  fluxo `F08` e gera plano após benchmark com restrição.
- Ajuste imediato: só sessões futuras não concluídas e não `rest` do **Plano vigente**, inclusive
  o restante da semana atual e `frozenAt`; passado/concluído intactos; razão novo/anterior aplicada
  sem multiplicação; qualidade excedente vira `easy` com pace leve existente; pisos/idade; `race`
  preservado; `plannedWeeklyKm` atualizado; `focus`/`coachNotes`/`frozenAt`/`volumeAdjusted`
  preservados; remover/revogar/afrouxar não restaura; sem plano vigente salva sem ajuste.
- Edição individual/lote com restrição ativa: recusa com `400 CONDITION_POLICY` qualquer estado
  final que ultrapasse teto de qualidade, aumente volume semanal ou distância de `long_run` acima
  do atual; não grava nada; sem restrição automática, comportamento existente preservado.
- Calibração: hash muda com restrição/categorias; `partial` atualiza, `final` congela; proposta
  aplica fatores/pisos/idade nas semanas futuras fora de semana 1/passado/congeladas; diff traz
  `restriction` só quando altera; aplicação recalcula com condição; nenhum estado/erro novo.

**`GoalsService` / `goal-assessment` (asserções acrescentadas):**

- Com teto zero, `POST`/`PUT`/`assess`/`retry` aceitam `benchmarkDate` ausente/inválido como
  ignorado, não criam pendente, deixam `active`/`plan_failed` e preservam Meta/condições; retry de
  `plan_failed`/`benchmark_failed` usa conservador condicionado; sem a exceção, regras `F08`
  inalteradas. Contexto da avaliação inclui condição/restrição; códigos e fallback preservados.

**`CoachService` / `ProposalValidationService` / `WeeklyReviewContext` / `WeeklyReviewsService` /
`AiService` (asserções acrescentadas):**

- Chat e stream incluem bloco de condições quando há snapshot; sem snapshot não incluem; prompt
  tem `HEALTH_CONDITIONS_RULES`; proposta com teto de qualidade, aumento de volume ou longão é
  rejeitada com `CONDITION_CAP`; sem restrição automática nada muda.
- Balanço: `condicoesDeSaude` no contexto e no hash; snapshot nulo preserva hash atual; mudar
  condição muda hash e regera `partial`; `final` não regera; prompts `weekly_review` e
  `goal_assessment` incluem a regra; nenhuma tarefa, tier, timeout, teto ou fornecedor novo.

### 8.3 Roteiro manual de frontend/ponta a ponta

Executado após a implementação; não há runner de frontend (`LLD §18.3`).

1. Abrir `/profile` sem consentimento de condição: a área **Condições de saúde** mostra o texto de
   sem consentimento e "Aceitar consentimento", sem formulário; o restante do Perfil e a área de
   **Medidas corporais** carregam normalmente. Aceitar libera o formulário e mostra o estado vazio;
   recarregar mantém o consentimento.
2. Declarar uma condição sem consentimento (via rota) é recusado; com consentimento, salvar sem
   categoria mostra erro em pt-BR e preserva o formulário; salvar categoria + detalhe cria a
   condição e mostra a lista com efeitos; editar detalhe não altera o **Plano** nem mostra ajuste
   imediato; remover uma condição pede confirmação com o texto do PRD e, confirmada, remove só ela;
   cancelar não altera nada.
3. Revogar consentimento pede confirmação; confirmar apaga todas as condições e volta ao estado
   sem consentimento; cancelar não altera nada. Recarregar a página mantém o estado. Simular falha
   ao salvar (API fora): erro em pt-BR, valores preenchidos preservados e nova tentativa funciona.
4. Abrir `/goal` com condição cardíaca ativa e sem **Plano**: a **Avaliação do coach** mostra a
   condição/efeitos; o campo de dia da **Sessão de benchmark** não é exigido; salvar a **Meta** gera
   **Plano** conservador direto com aviso da exceção e sem criar sessão `benchmark`; o **Plano** tem
   volume/longão reduzidos e nenhuma qualidade; a calibração segue pedindo duas sessões da semana 1
   (texto de plano novo) e não menciona teste de 3 km.
5. Com condição metabólica ativa, `/goal` mantém o dia da **Sessão de benchmark** obrigatório para
   atleta de 12 anos ou mais; após concluir e parear o teste, o **Plano** nasce com volume/longão
   reduzidos e no máximo uma sessão de qualidade por semana.
6. Com **Plano vigente** ativo e sem condição, abrir `/profile` e declarar condição que restringe:
   a resposta mostra **Ajuste imediato**; em `/training-plan`, as sessões futuras (incluindo o
   restante da semana atual) aparecem ajustadas, dias e `rest`/`race` preservados, passado e
   concluídos intactos, e o aviso de condição/efeitos aparece; remover a condição ou revogar o
   consentimento não restaura as sessões nem altera o histórico.
7. Com **Sessão de benchmark** pendente e declarar condição com teto zero: a sessão pendente some,
   o **Plano** conservador condicionado é gerado com o aviso da exceção; simular falha de geração
   (API/erro) mantém a condição e a **Meta**, que aparece em `plan_failed` com "Tentar novamente"
   em `/training-plan`; o retry gera o **Plano** conservador sem `benchmark`.
8. Declarar condição "outra": a tela mostra o aviso de "não tem restrição automática", não altera
   sessões do **Plano** e o coach recebe o contexto; o aviso educativo aparece em pt-BR.
9. No chat, com condição ativa, pedir mudança que aumente volume/qualidade acima do teto: o coach
   comenta as condições, a **Proposta** é recusada com a mensagem em pt-BR de `CONDITION_CAP` e o
   **Plano** não muda; proposta que reduz/fica dentro do teto continua aplicável pelo atleta; a IA
   não cria/altera/remove condição nem grava **Plano**.
10. No **Balanço semanal** de semana aberta (`partial`), mudar condição e reabrir: a revisão é
    regerada com o contexto novo; uma revisão `final` não muda; no **Plano**, a **Calibração do
    plano** mostra a restrição no diff quando ela altera algo e respeita condição ao aplicar; a
    semana 1, passado, concluídas e congeladas não são reescritas.
11. Abrir `/training-plan` e o Dashboard com `calibration-card`: a restrição aparece no cartão
    quando presente; sem restrição nada muda; carregamento/erro/estados de calibração continuam
    funcionando.
12. Em outra conta, abrir `/profile` e chamar as rotas de condição/decisão com id da primeira:
    nenhuma condição/consentimento/efeito da primeira aparece; a segunda não consegue alterar,
    excluir ou revogar dados da primeira.
13. Conferir que **Medidas corporais**, **Consentimento de medidas corporais**, **Alerta de
    saúde**, **Alerta de orientação**, **Relato de desconforto**, **Política de idade**,
    **Analytics semanal**, **Aderência**, **Treino de força** e **Catálogo de exercícios** não
    mudaram de comportamento por causa da condição; peso/IMC continuam sem regra automática e sem
    classificação; nenhuma tela exibe diagnóstico.

### 8.4 Verificação automática

- Backend: `npx jest src/health-conditions/health-conditions.service.spec.ts
  src/training-plans/training-plans.service.spec.ts
  src/training-plans/plan-calibration.spec.ts src/training-plans/plan-methodology.spec.ts
  src/goals/goals.service.spec.ts src/goals/goal-assessment.spec.ts
  src/coach/coach.service.spec.ts src/coach/proposal-validation.service.spec.ts
  src/weekly-reviews/weekly-review-context.spec.ts
  src/weekly-reviews/weekly-reviews.service.spec.ts src/ai/ai.service.spec.ts`, `npx eslint` nos
  arquivos TS alterados e `npm run build`.
- Frontend: `npx tsc --noEmit`.
- As suítes de DI pré-existentes (`auth.service.spec`, `auth.controller.spec`,
  `users.service.spec`) continuam falhando por baseline e não são corrigidas aqui.
- Não rodar `next build` no diretório real com o dev server ativo e não iniciar/encerrar
  servidores/containers sem pedido explícito (`AGENTS.md`).

---

## 9. Riscos e questões em aberto

### 9.1 Riscos e cuidados

- **Dado sensível de saúde**: categoria e detalhe de condição são dados sensíveis. O consentimento
  é próprio, exigido no servidor; a revogação é transacional; toda query filtra por `userId`; valores
  não são logados. Testar escopo, revogação e ausência de log evita vazamento entre contas.
- **Validação clínica**: a lista, o mapeamento e os tetos numéricos são requisito de liberação do
  PRD §5; a spec implementa os valores do PRD, mas a entrega não deve ocorrer sem a validação por
  profissional de saúde. A responsabilidade clínica fica registrada no PRD, não no código.
- **Pisos vs. segurança**: os pisos da `F07` podem impedir atingir exatamente o fator em semanas
  com muitas sessões mínimas; o atleta fica no mais restritivo possível sem violar os pisos e a
  **Política de idade**. É preciso testar que a sessão nunca aumenta e que a qualidade excedente é
  convertida mesmo com pisos.
- **Concorrência**: o ajuste imediato e a transição de pendente usam transação/trava no padrão de
  `LLD §8.8` e `plan-cycle:attempt:<goalId>`, mas a lacuna conhecida de trava em geração/pareamento/
  ajuste de volume (`LLD §20`) continua; uma corrida entre declaração de condição e geração pode
  exigir nova tentativa. Não criar garantia nova além da transação pedida.
- **Coach e prompt**: a regra reduz diagnóstico/conduta inadequada, mas não há filtro
  pós-processamento robusto; o servidor ainda garante que a IA não grava condição/plano e que
  propostas acima do teto são recusadas. A IA pode mencionar condição de forma inadequada apesar
  do prompt; revisão de texto clínico é requisito de produto.
- **Calibração `final` após mudar condição**: a `final` permanece congelada por desenho; a
  aplicação recalcula no estado atual com a condição. Mudar condição antes da finalização regenera
  `partial` pelo hash; depois, a próxima calibração ou plano segue o fluxo novo. Testar esse
  comportamento evita expectativa de reescrita retroativa.
- **Exceção da Sessão de benchmark e `plan_failed`**: a condição é salva antes da geração; se a
  geração falhar, a Meta fica `plan_failed` e as condições não se perdem. Testar retry e
  preservação evita bloquear o atleta entre consentimento e plano.
- **Interface sem runner**: a prova de interface depende de `npx tsc --noEmit` e do roteiro
  manual; a lacuna de testes de frontend (`LLD §18.3`, `§20`) continua existindo.
- **Sem migration versionada**: `health_conditions` e `users.healthConditionConsentAt` dependem de
  `synchronize` em desenvolvimento; produção continua dependente da lacuna de migrations
  (`LLD §20`). A funcionalidade convive com a lacuna, não a resolve.

### 9.2 Lacunas do `LLD §20` tocadas

| Lacuna | Relação com a F14 |
|---|---|
| Migrations | **Convive**: `health_conditions` e `users.healthConditionConsentAt` sem migration versionada. |
| Testes de frontend | **Convive**: sem runner novo; `npx tsc --noEmit` e roteiro manual. |
| Observabilidade | **Convive**: sem métricas/tracing novos; logs existentes, sem registrar categoria/detalhe. |
| Trava só nas rotas de edição / concorrência | **Convive**: ajuste imediato e pendente usam transação/trava no padrão, mas geração/pareamento/ajuste seguem sem a mesma trava; corrida possível. |
| Custo de IA sem orçamento por atleta | **Convive**: condição no hash do **Balanço semanal** pode gerar uma `partial` adicional por mudança de condição; nenhuma tarefa/chamada nova por mensagem. |
| Consentimento de saúde sem condicionar políticas de idade | **Não muda**: `healthConsentAt` e a **Política de idade** ficam como estão; o novo consentimento de condição só condiciona as **Condições de saúde**. |
| Validação clínica de sinais/limites | **Relacionada**: a lista/mapeamento/tetos da F14 também têm validação clínica como requisito de liberação do PRD §5. |

### 9.3 Questões em aberto

- [x] Aprovação do usuário sobre esta spec e a decomposição em tarefas — spec aprovada, `Status`
      promovido a `pronto` e roadmap atualizado para `spec pronta`.
- [ ] Validação da lista, do mapeamento e dos tetos por profissional de saúde — requisito de
      liberação do PRD §5; não trava a implementação nem os testes, mas trava o status `concluída`
      no roadmap.

Nenhuma outra decisão de implementação bloqueante está em aberto: o modelo de dados, as rotas, a
restrição combinada, o ajuste imediato, a exceção da **Sessão de benchmark**, a calibração, o
contexto do coach, as guardas de proposta/edição, os pontos de teste e a decomposição estão
definidos neste documento. As tarefas `01`–`07` devem atualizar o HLD e o LLD com o as-built
conforme indicado em cada arquivo.
