# Plano da F16-T01: Meta e Avaliação com linguagem de teste de 3 km

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado um atleta com 12 anos ou mais e outro abaixo de 12 anos abrindo o formulário de `/goal` no passo do dia, quando a tela renderiza, então o campo mostra "Dia do teste de 3 km", com asterisco para 12 anos ou mais e sem asterisco abaixo de 12; para 12 anos ou mais a ajuda mostra "O teste de 3 km é uma corrida com aquecimento, 3 km fortes e desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o dia em que vai fazer; o Plano será gerado depois que você concluir e enviar essa corrida."; abaixo de 12 a ajuda e o resumo mostram "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade." e o resumo mantém a mensagem de Plano conservador direto; nenhum texto do formulário, ajuda ou resumo usa "Sessão de benchmark" ou "Benchmark de 3 km"; `npx tsc --noEmit` passa em `veltra-frontend` e o roteiro manual da spec §8.3 (itens 1 e 3) confere os dois casos.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o formulário de `/goal` em criação e em edição, quando o atleta vê o botão principal e o resumo, então a criação mostra "Salvar Meta", a edição mantém "Salvar Alterações", o resumo usa "Teste de 3 km" na data escolhida e "O teste de 3 km será criado antes do Plano" no lugar de "Sessão de benchmark", e abaixo de 12 o resumo mantém a mensagem de Plano conservador direto; nenhum texto do botão ou do resumo promete gerar o Plano antes do teste; `npx tsc --noEmit` passa em `veltra-frontend` e o roteiro manual da spec §8.3 (item 1) confere o botão de criação.

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um dia ausente, em formato inválido, passado ou igual/posterior à data alvo, quando o frontend (`veltra-frontend/src/lib/format.ts`) ou o backend validam o dia, então as mensagens usam "teste de 3 km" mantendo as mesmas regras e códigos de antes; nas rotas `POST /api/v1/goals`, `PUT /api/v1/goals/:id`, `POST /api/v1/goals/assessment`, `POST /api/v1/training-plans/regenerate` e `PUT /api/v1/training-plans/:planId/sessions/:sessionId`, a recusa continua `400 INVALID_BENCHMARK_DATE` e não cria nem grava Meta, plano, sessão ou remarcação.

**Teste previsto:** unidade, `veltra-backend/src/goals/goals.service.spec.ts`, "recusa benchmarkDate ausente, inválido, passado ou não anterior à data alvo sem criar Meta", "cria Meta sem threeKmTime e valida benchmarkDate na Avaliação", "mantém a sessão pendente quando a edição não muda benchmarkDate" e "recusa benchmarkDate inválido na edição de Meta pendente sem alterar a Meta" (os casos existentes passam a assertar a mensagem com "teste de 3 km" e o mesmo `code`, sem gravar); revisão humana das três mensagens de `veltra-frontend/src/lib/format.ts` no roteiro manual da spec §8.3 (itens 1 e 3) e `npx tsc --noEmit` no frontend para o consumidor local.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta de 12 anos ou mais, quando a Avaliação do coach é exibida com o coach disponível, então as verificações determinísticas e as escolhas "usar o valor conservador"/"manter meu valor" não mudam, as evidências usam "Teste de 3 km verificado" e "Teste de 3 km declarado" no lugar dos rótulos de benchmark e a origem `benchmark` dos Melhores tempos recentes aparece como "Teste de 3 km verificado"; com o coach indisponível (`coachAvailable = false`), o resumo de fallback usa a redação de referência do PRD §5 ("Não consegui analisar sua Meta agora. Apliquei as verificações de segurança; o teste de 3 km será criado e o Plano será gerado depois que você concluir e enviar essa corrida.") e o aviso da tela diz "O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. O Plano só será gerado depois do teste de 3 km.", sem prometer Plano conservador naquele momento; "Tentar novamente" continua disponível e a Meta pode ser salva.

**Teste previsto:** unidade, `veltra-backend/src/goals/goal-assessment.spec.ts`, "mantém o fallback padrão com a redação de teste de 3 km"; unidade, `veltra-backend/src/goals/goals.service.spec.ts`, "cai no resumo fixo quando o coach está indisponível mantendo as verificações" (atualizado para a redação nova) e "não altera as verificações nem as escolhas da Avaliação"; revisão humana do roteiro manual da spec §8.3 (item 2) para os rótulos, o aviso e "Tentar novamente" no frontend, com `npx tsc --noEmit`.

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um atleta abaixo de 12 anos, quando a Avaliação do coach cai no fallback ou o coach está indisponível, então o resumo de fallback e o aviso não prometem o teste de 3 km nem Plano depois do teste: informam que as verificações de segurança foram aplicadas, que a Meta pode ser salva normalmente e que, como a idade não permite o teste de 3 km, o Plano conservador será gerado direto; `GoalsService.assess` escolhe a variante pela idade já resolvida no perfil do atleta (abaixo de 12 usa a variante; 12 anos ou mais ou idade indisponível usa o resumo padrão), sem criar regra de idade nova.

**Teste previsto:** unidade, `veltra-backend/src/goals/goal-assessment.spec.ts`, "usa a variante do fallback abaixo de 12 anos sem prometer teste de 3 km"; unidade, `veltra-backend/src/goals/goals.service.spec.ts`, "devolve a variante do fallback abaixo de 12 anos mantendo as verificações" e "usa o fallback padrão quando a idade não está disponível"; revisão humana do roteiro manual da spec §8.3 (item 3) para o aviso abaixo de 12 no frontend, com `npx tsc --noEmit`.

### CA6

**Marca:** revisão humana

**Cenário:** Dado uma Meta salva exibida em `/goal`, quando ela tem `benchmarkDate`, `benchmarkRetryAt`, resultado verificado/declarado ou está em `pending_benchmark`, então a data aparece sob "Teste de 3 km"; o resultado aparece sob "Teste de 3 km" com "verificado em <data>" quando há `threeKmVerifiedAt` ou "declarado" no legado; o aviso de espera diz "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida."; a orientação de repetição diz "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano."; nenhum desses textos usa "Sessão de benchmark" ou "Benchmark de 3 km"; `npx tsc --noEmit` passa em `veltra-frontend` e a parte de `/goal` do roteiro manual da spec §8.3 (itens 6 e 9) confere os estados (o texto da sessão e `BENCHMARK_RETRY_NOTE` ficam para 02).

### CA7

**Marca:** documento

**Cenário:** Quem revisa confere que os specs existentes `veltra-backend/src/goals/goal-assessment.spec.ts` e `veltra-backend/src/goals/goals.service.spec.ts` cobrem os textos de fallback por idade e a mensagem de `INVALID_BENCHMARK_DATE` sem alterar regras, e confere a saída verde de `npx jest src/goals/goal-assessment.spec.ts src/goals/goals.service.spec.ts`, `npx eslint` nos arquivos TS alterados do backend, `npm run build` em `veltra-backend` e `npx tsc --noEmit` em `veltra-frontend`; confere também que o diff não criou rota, evento, tabela, coluna, índice nem migration fora do contrato abaixo.

### CA8

**Marca:** revisão humana

**Cenário:** Dado uma Meta salva exibida em `/goal`, quando ela é de atleta abaixo de 12 anos, tem `benchmarkBeforePlan = true` e está `active`, então o cartão "Detalhes da Meta" mostra, no mesmo padrão visual dos avisos de espera e de repetição, "Como sua idade não permite o teste de 3 km, seu Plano foi gerado com a base conservadora da sua faixa de idade.", com a idade lida de `getHealthPolicy(goal.targetDistance / 1000)`; enquanto a política carrega, se a consulta falhar ou `age` aparecer nula, ou quando a Meta é legada (`benchmarkBeforePlan` falso) ou está em `plan_failed`, a mensagem não aparece e nenhum erro novo é exibido; `npx tsc --noEmit` passa em `veltra-frontend` e o roteiro manual da spec §8.3 (item 3) confere o caso abaixo de 12 na Meta salva.

## Contrato

Rotas: cinco rotas alteradas apenas em texto de resposta ou de erro (`POST /api/v1/goals/assessment`, `POST /api/v1/goals`, `PUT /api/v1/goals/:id`, `POST /api/v1/training-plans/regenerate` e `PUT /api/v1/training-plans/:planId/sessions/:sessionId`). Eventos: nenhum é criado, alterado ou removido. Tabelas: nenhuma é criada, alterada ou removida.

Os donos do contrato já receberam o delta da F16 no commit da spec: `docs/lld.md` §8.17, §9 e §17.6 descrevem a linguagem de teste de 3 km como planejada para a F16; `docs/hld.md` §8 não muda. Nesta tarefa a implementação remove os marcadores `(F16, planejado)` das partes entregues por 01 e registra o as-built.

### `POST /api/v1/goals/assessment` · alterada

Demais itens (autenticação, parâmetros de caminho e de consulta, corpo, cabeçalhos de entrada e de resposta) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com `{ coachAvailable, summary, evidence, inconsistencies }`; em indisponibilidade, `summary` era o resumo fixo que prometia base conservadora. | Mesma forma e mesmos campos; em `coachAvailable = false`, `summary` passa a usar a redação de referência do PRD §5 ("teste de 3 km será criado e o Plano será gerado depois que você concluir e enviar essa corrida") para 12 anos ou mais e a variante abaixo de 12 anos que não promete o teste nem Plano depois do teste; quando o coach responde, `summary` continua sendo o texto da IA; `evidence` e `inconsistencies` não mudam. |
| Erros | `400 INVALID_BENCHMARK_DATE` com mensagem citando "Sessão de benchmark"; `404 ASSESSMENT_GOAL_NOT_FOUND`; `401` sem sessão. | `400 INVALID_BENCHMARK_DATE` mantém código, regra (hoje ou futuro, anterior à data alvo; opcional abaixo de 12) e efeito sem gravar, com mensagem citando "teste de 3 km"; `404 ASSESSMENT_GOAL_NOT_FOUND` e `401` permanecem. |

### `POST /api/v1/goals` · alterada

Demais itens (autenticação, parâmetros, corpo, cabeçalhos e resposta de sucesso) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Erros | `400 INVALID_BENCHMARK_DATE` com mensagem citando "Sessão de benchmark" para dia ausente/inválido/passado/igual ou posterior à data alvo (12 anos ou mais); demais erros atuais. | Mantém `400 INVALID_BENCHMARK_DATE`, a regra e o efeito de não criar Meta, plano ou sessão, com a mensagem citando "teste de 3 km"; demais erros atuais permanecem. |

### `PUT /api/v1/goals/:id` · alterada

Demais itens (autenticação, parâmetros, corpo, cabeçalhos e resposta de sucesso) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Erros | `400 INVALID_BENCHMARK_DATE` com mensagem citando "Sessão de benchmark" quando o dia é ausente/inválido/passado/igual ou posterior à data alvo (12 anos ou mais, conforme o estado da Meta); demais erros atuais. | Mantém `400 INVALID_BENCHMARK_DATE`, a regra e o efeito de não remarcar nem criar ciclo, com a mensagem citando "teste de 3 km"; demais erros atuais permanecem. |

### `POST /api/v1/training-plans/regenerate` · alterada

Demais itens (autenticação, parâmetros, corpo, cabeçalhos e resposta de sucesso) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Erros | `400 INVALID_BENCHMARK_DATE` com mensagem citando "Sessão de benchmark" para dia ausente/inválido/passado/igual ou posterior à data alvo (12 anos ou mais). | Mantém `400 INVALID_BENCHMARK_DATE`, a regra e o efeito de não marcar nem criar plano, com a mensagem citando "teste de 3 km"; demais erros atuais permanecem. |

### `PUT /api/v1/training-plans/:planId/sessions/:sessionId` · alterada

Demais itens (autenticação, parâmetros, corpo, cabeçalhos e resposta de sucesso) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Erros | `400 INVALID_BENCHMARK_DATE` com mensagem citando "Sessão de benchmark" quando o novo dia da Sessão de benchmark pendente resulta em data passada, igual ou posterior à data alvo. | Mantém `400 INVALID_BENCHMARK_DATE`, a regra e o efeito de não alterar Meta, plano ou sessão, com a mensagem citando "teste de 3 km"; demais erros atuais permanecem. |

## Verificação do contrato

- `POST /goals/assessment` devolve `200` com `summary` de fallback na redação padrão ou na variante abaixo de 12, mantendo evidências e inconsistências: `CA4` e `CA5`; `400 INVALID_BENCHMARK_DATE` com mensagem de teste de 3 km sem gravar: `CA3`; `404 ASSESSMENT_GOAL_NOT_FOUND` e forma dos campos preservados: `CA7`.
- `POST /goals` mantém `201` e recusa dia inválido com `400 INVALID_BENCHMARK_DATE` e mensagem de teste de 3 km sem criar Meta, plano ou sessão: `CA3` e `CA7`.
- `PUT /goals/:id` mantém `200` e recusa dia inválido com `400 INVALID_BENCHMARK_DATE` e mensagem de teste de 3 km sem remarcar nem criar ciclo: `CA3` e `CA7`.
- `POST /training-plans/regenerate` mantém `201` e recusa dia inválido com `400 INVALID_BENCHMARK_DATE` e a mesma mensagem compartilhada de teste de 3 km, sem marcar nem criar plano: `CA3`.
- `PUT /training-plans/:planId/sessions/:sessionId` mantém `200` e recusa o novo dia inválido da sessão pendente com `400 INVALID_BENCHMARK_DATE` e a mesma mensagem compartilhada de teste de 3 km, sem alterar Meta, plano ou sessão: `CA3`.
- `401` nas rotas autenticadas e `400` de validação de DTO seguem a convenção transversal de `AuthSessionService.resolveUserId`/`ValidationPipe`, conferida no diff em `CA7`.
- Nenhum evento é criado, alterado ou removido e nenhuma tabela, coluna, índice ou migration é criada ou alterada: conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4 em `CA7`.

## Decisões

- `GOAL_ASSESSMENT_FALLBACK_SUMMARY` passa a ser a redação de referência do PRD §5 ("Não consegui analisar sua Meta agora. Apliquei as verificações de segurança; o teste de 3 km será criado e o Plano será gerado depois que você concluir e enviar essa corrida."); uma constante nova em `goal-assessment.ts`, `GOAL_ASSESSMENT_FALLBACK_SUMMARY_UNDER_12`, usa "Não consegui analisar sua Meta agora. Apliquei as verificações de segurança e você pode salvar sua Meta normalmente. Como sua idade não permite o teste de 3 km, o Plano conservador será gerado direto." Motivo: `CA4`/`CA5` e spec §2.2/§2.4; as duas redações cumprem o PRD §5 e o texto abaixo de 12 não promete teste nem Plano depois do teste.
- `GoalsService.assess` escolhe o fallback com a idade já resolvida por `evaluateDraft` (`profile.age`, obtida por `AthleteProfileService.build`) e o helper privado existente `isMinorAge` (`age !== undefined && age < 12`); 12 anos ou mais ou idade indisponível usam o resumo padrão, e o texto da IA continua prevalecendo quando `coachAvailable = true`. Motivo: `CA5`; a spec §2.2 pede a idade já resolvida no perfil, sem criar regra de idade nova nem consulta extra.
- O aviso de coach indisponível em `/goal` usa a redação de referência do PRD §5 ("O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. O Plano só será gerado depois do teste de 3 km.") para 12 anos ou mais e a variante abaixo de 12 ("O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. Como sua idade não permite o teste de 3 km, o Plano conservador será gerado direto."), escolhida pelo `benchmarkDateOptional` já derivado de `agePolicy.age`; "Tentar novamente" e o salvamento continuam disponíveis. Motivo: `CA4`/`CA5` e spec §2.4.
- A mensagem de `INVALID_BENCHMARK_DATE` em `src/utils/benchmark-date.ts` passa a ser "Informe o dia do teste de 3 km: ele precisa ser hoje ou uma data futura, anterior à data alvo."; os três textos de `validateBenchmarkDateInput` em `lib/format.ts` passam a "Informe um dia válido para o teste de 3 km.", "O dia do teste de 3 km precisa ser hoje ou uma data futura." e "O dia do teste de 3 km precisa ser anterior à data alvo."; a regra e os códigos não mudam. Motivo: `CA3` e spec §2.3.4; o helper backend é compartilhado pelas cinco rotas listadas no contrato.
- O formulário e o resumo de `/goal` trocam os textos pelo PRD §5: label "Dia do teste de 3 km", explicação de aquecimento/3 km fortes/desaquecimento/paces/Plano depois de concluir e enviar a corrida, botão de criação "Salvar Meta" (edição "Salvar Alterações"), resumo "Teste de 3 km" e "O teste de 3 km será criado antes do Plano"; a exceção abaixo de 12 usa "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade." no formulário e no resumo. Também se ajusta "teste dos 3km" para "teste de 3 km" na explicação do tempo alvo do formulário, alinhando o texto exibido ao termo da spec §2.1. Motivo: `CA1`/`CA2` e spec §2.3.
- Na Avaliação e na Meta salva, os rótulos de evidência passam a "Teste de 3 km verificado" e "Teste de 3 km declarado", a origem `benchmark` dos Melhores tempos recentes usa "Teste de 3 km verificado", e a Meta salva usa "Teste de 3 km" na data e no tempo, "verificado em <data>"/"declarado", o aviso de espera "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida." e a orientação "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano." Motivo: `CA4`/`CA6` e spec §2.4/§2.6; o texto da sessão e `BENCHMARK_RETRY_NOTE` no backend ficam para 02.
- O texto do modo mock de `assessGoal` em `lib/api/goals.ts` passa a "confirme para salvar sua Meta", acompanhando a spec §3.2, sem alterar o fluxo real (que não usa o mock). Motivo: consistência do arquivo tocado por `/goal`; não há critério porque o mock não é exibido no fluxo real.
- Na Meta salva, `GoalDisplay` consulta `getHealthPolicy(goal.targetDistance / 1000)` para obter a idade e exibe no cartão "Detalhes da Meta", no mesmo padrão visual dos avisos de espera e de repetição, "Como sua idade não permite o teste de 3 km, seu Plano foi gerado com a base conservadora da sua faixa de idade." somente quando `age < 12`, `goal.benchmarkBeforePlan` for verdadeiro e `goal.status` for `active`; enquanto a política carrega, se a consulta falhar ou `age` vier nula, em Meta legada (`benchmarkBeforePlan` falso) ou em `plan_failed`, a mensagem não aparece e nenhum erro novo é exibido. Motivo: `CA8` e spec §2.3.2/PRD §5; evita afirmar um Plano conservador em Meta legada ou em estado de falha, e reutiliza a fonte de idade já usada em `/goal` sem mudar o contrato.

## Arquivos e interfaces

- `veltra-backend/src/goals/goal-assessment.ts`: `GOAL_ASSESSMENT_FALLBACK_SUMMARY` com a redação de referência do PRD §5; nova constante exportada `GOAL_ASSESSMENT_FALLBACK_SUMMARY_UNDER_12` com a variante abaixo de 12; verificações, escolhas e contexto inalterados.
- `veltra-backend/src/goals/goals.service.ts`: `assess` passa a usar `profile.age` vindo de `evaluateDraft` e `isMinorAge` para escolher entre `GOAL_ASSESSMENT_FALLBACK_SUMMARY` e `GOAL_ASSESSMENT_FALLBACK_SUMMARY_UNDER_12` quando o coach não responde; sem mudança de validação, escolhas ou persistência.
- `veltra-backend/src/utils/benchmark-date.ts`: `INVALID_BENCHMARK_DATE_MESSAGE` com "teste de 3 km"; `invalidBenchmarkDate` e `assertValidBenchmarkDate` mantêm código e regra.
- `veltra-backend/src/goals/goal-assessment.spec.ts`: cobertura das duas constantes de fallback e dos textos de referência, sem mudar verificações/escolhas.
- `veltra-backend/src/goals/goals.service.spec.ts`: cobertura de `assess` escolhendo fallback por idade (12 anos ou mais, abaixo de 12 e idade indisponível) e da mensagem de `INVALID_BENCHMARK_DATE` com "teste de 3 km" sem gravar, mantendo os casos existentes de verificação e escolha.
- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: label e explicação do dia, resumo e exceção de idade, botão "Salvar Meta", rótulos de evidência, aviso de coach indisponível com variante abaixo de 12, exibição da Meta salva ("Teste de 3 km", aviso de espera, resultado, repetição e exceção abaixo de 12 com a idade de `getHealthPolicy` em `GoalDisplay`) e ajuste pontual de "teste dos 3km" na explicação do tempo alvo.
- `veltra-frontend/src/lib/format.ts`: três mensagens de `validateBenchmarkDateInput` com "teste de 3 km", mantendo validação e retorno.
- `veltra-frontend/src/lib/api/goals.ts`: texto do resumo do modo mock de `assessGoal` alinhado a "salvar sua Meta" (não exibido no fluxo real).
- `docs/lld.md` (§8.17, §9 e §17.6) na implementação: remover os marcadores `(F16, planejado)` das partes entregues por esta tarefa e registrar o as-built, sem antecipar as partes de 02; `docs/hld.md` não muda.

## Testes existentes que mudam

- `veltra-backend/src/goals/goal-assessment.spec.ts`: ganha casos para `GOAL_ASSESSMENT_FALLBACK_SUMMARY` e `GOAL_ASSESSMENT_FALLBACK_SUMMARY_UNDER_12`; os casos de verificações e escolhas permanecem como regressão.
- `veltra-backend/src/goals/goals.service.spec.ts`: o caso "cai no resumo fixo quando o coach está indisponível mantendo as verificações" passa a assertar a redação nova; os casos de criação/edição/Avaliação com `INVALID_BENCHMARK_DATE` passam a assertar que a mensagem cita "teste de 3 km" além do `code`; novos casos cobrem a escolha do fallback pelas duas faixas de idade e idade indisponível.
- `veltra-frontend`: nenhum teste automatizado existe (`LLD §18.3`); a prova é revisão humana, roteiro manual da spec §8.3 e `npx tsc --noEmit`.

## Mudança de dados

Nenhuma seed, backfill, coluna, tabela ou migration. O texto novo de fallback é apenas resposta de `POST /goals/assessment`; a nota de repetição persistida em `training_sessions.notes` continua com a redação atual até a tarefa 02 trocar `BENCHMARK_RETRY_NOTE`.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/lld.md` (§8.17, §9 e §17.6) já descreve o delta da F16 como planejado desde o commit da spec; a implementação de 01 remove os marcadores `(F16, planejado)` e registra o as-built no escopo desta tarefa. `docs/hld.md` não muda.
