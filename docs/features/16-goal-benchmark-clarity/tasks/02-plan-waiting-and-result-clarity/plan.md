# Plano da F16-T02: Plano e resultado com linguagem de teste de 3 km

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado um atleta em `/training-plan`, quando a tela renderiza cada estado, então `pending_benchmark` mostra o título "Plano aguardando o teste de 3 km" e a mensagem "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida."; `benchmark_failed` mostra "Erro ao gerar seu teste de 3 km" e "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente."; `plan_failed` mantém o título "Erro ao gerar seu Plano" e "Não consegui gerar seu Plano agora. Sua Meta e seu teste estão salvos; tente novamente."; quando o retry falha sem mensagem do servidor, o fallback do cliente usa "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente." para `benchmark_failed` e mantém o texto de `plan_failed`; nos dois banners "Tentar novamente" continua chamando `retryGoal`; nenhum desses textos usa "Sessão de benchmark", `npx tsc --noEmit` passa em `veltra-frontend` e o roteiro manual da spec §8.3 (itens 4 e 8) confere espera, falha e retry.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o diálogo "Regerar plano" em `/training-plan`, quando o atleta o abre, então o label é "Dia do teste de 3 km" (asterisco mantido para 12 anos ou mais), a descrição do novo ciclo para 12 anos ou mais diz "O plano atual será preservado como histórico e um novo ciclo aguardará o teste de 3 km no dia escolhido.", a explicação do campo para 12 anos ou mais é a mesma do `/goal` ("O teste de 3 km é uma corrida com aquecimento, 3 km fortes e desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o dia em que vai fazer; o Plano será gerado depois que você concluir e enviar essa corrida."); abaixo de 12 anos o campo continua sem asterisco e opcional/ignorado (`regeneratePlan(undefined)`), a descrição fala do Plano conservador gerado direto e a ajuda diz "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade."; a validação local continua exibindo as mensagens de `validateBenchmarkDateInput` em `lib/format.ts` já ajustadas na 01, sem alteração das regras; `npx tsc --noEmit` passa em `veltra-frontend` e o roteiro manual da spec §8.3 (item 7) confere os dois casos.

### CA3

**Marca:** revisão humana

**Cenário:** Dado `typeLabels.benchmark` em `training-display.ts`, quando as telas que reutilizam `typeLabels` renderizam uma sessão `benchmark` (Plano, Dashboard e cartões do Balanço via `proposal-card`/`calibration-card`), então o rótulo exibido é "Teste de 3 km" e nenhum desses textos usa "Sessão de benchmark"; na sessão pendente do Plano a composição por idade (6,5 km ou 4,5 km para 12–13 anos), o "Sem pace prescrito" e a orientação por esforço em pt-BR continuam como antes, sem alteração de regra; `npx tsc --noEmit` passa em `veltra-frontend` e o roteiro manual da spec §8.3 (itens 4 e 5) confere o rótulo no Plano, no Dashboard e nos demais consumidores.

### CA4

**Marca:** revisão humana

**Cenário:** Dado um plano pendente `kind = "benchmark"` com sessão `benchmark` sem candidatos, quando o atleta abre "Vincular atividade" em `/training-plan`, então o texto de lista vazia diz "Nenhuma corrida feita depois do teste de 3 km para vincular." e não cita "Sessão de benchmark"; o critério de elegibilidade de `activityCandidates` (`plan.kind === "benchmark"`, atividade de corrida posterior a `plan.createdAt` e ainda não vinculada) não muda; o roteiro manual da spec §8.3 (item 9) confere o caso e `npx tsc --noEmit` passa em `veltra-frontend`.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o cartão de Calibração do plano em estado `not_enough_evidence`, quando `missingEvidence.benchmarkCompleted` é falso (plano legado), então o cartão mostra "Ainda não dá para calibrar esta semana. Falta concluir o teste de 3 km ou pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui." e o item "Teste de 3 km não concluído."; quando `benchmarkCompleted` é verdadeiro (plano novo), o texto continua pedindo apenas as duas sessões do plano ("Ainda não dá para calibrar esta semana. Falta concluir pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui.") e o item do teste não aparece; a evidência, os estados e a decisão da Calibração não mudam; o roteiro manual da spec §8.3 (item 10) confere os dois cartões e `npx tsc --noEmit` passa em `veltra-frontend`.

### CA6

**Marca:** teste de unidade

**Cenário:** Dado o vínculo de uma Atividade a uma sessão `benchmark`, quando a Atividade não tem trecho de 3 km identificável, então o pareamento é mantido, o Benchmark anterior é preservado, `benchmarkRetryAt` é gravado, o Plano não é gerado e `training_sessions.notes` recebe exatamente a nova redação de `BENCHMARK_RETRY_NOTE` ("Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano."); quando uma Atividade corrigida com trecho identificável é vinculada à mesma sessão, então o tempo verificado é gravado, a nota é removida das sessões `benchmark` do mesmo plano e a geração do Plano é disparada como antes, sem regressão do pareamento.

**Teste previsto:** unidade, `veltra-backend/src/training-plans/recent-evidence.spec.ts`, "usa a redação de referência na nota de repetição"; unidade, `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`, "sem trecho mantém o vínculo e o Benchmark anterior, grava benchmarkRetryAt e a nota sem gerar o Plano", "sem trecho de 3 km preserva o Benchmark, grava retry e anexa a nota fixa", "nova Atividade corrigida pareia a mesma sessão sem criar outra Meta", "sucesso posterior limpa benchmarkRetryAt e a orientação" e "sucesso em nova sessão limpa a orientação da sessão anterior do plano" (os casos existentes passam a assertar a nota nova exata e sua remoção após o sucesso, mantendo as regras atuais).

### CA7

**Marca:** documento

**Cenário:** Quem revisa confere que os specs existentes `recent-evidence.spec.ts` e `activity-matcher.service.spec.ts` cobrem a redação nova de `BENCHMARK_RETRY_NOTE`, a gravação no vínculo sem trecho, a remoção no sucesso e a ausência de regressão do pareamento/geração; confere a saída verde de `npx jest src/training-plans/recent-evidence.spec.ts src/training-plans/activity-matcher.service.spec.ts`, `npx eslint` nos arquivos TS alterados do backend, `npm run build` em `veltra-backend` e `npx tsc --noEmit` em `veltra-frontend`; confere que o roteiro manual da spec §8.3 (itens 4–10) foi obedecido; e confere pelo diff que nenhuma rota, evento, tabela, coluna, índice ou migration foi criado ou alterado fora do contrato abaixo.

## Contrato

Rotas: quatro rotas alteradas apenas no texto de `notes` devolvido nas sessões (`GET /api/v1/training-plans`, `GET /api/v1/training-plans/current`, `GET /api/v1/training-plans/by-week` e `PUT /api/v1/training-plans/:planId/sessions/:sessionId/activity`). Eventos: nenhum é criado, alterado ou removido. Tabelas: nenhuma é criada, alterada ou removida.

Os donos do contrato já receberam o delta da F16 no commit da spec: `docs/lld.md` §8.15, §17.5 e §17.6 descrevem a linguagem de teste de 3 km como planejada para a F16; `docs/hld.md` §8 não muda. Nesta tarefa a implementação remove os marcadores de planejado da F16-T02 das partes entregues por 02 e registra o as-built.

### `GET /api/v1/training-plans` · alterada

Demais itens (autenticação, parâmetros de caminho e de consulta, corpo, cabeçalhos e erros) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com a lista de planos e sessões; `notes` da sessão `benchmark` podia conter a nota antiga de repetição gravada no vínculo sem trecho (`BENCHMARK_RETRY_NOTE` antiga) ou a nota removida após sucesso. | Mesma forma, status e campos; quando a sessão `benchmark` tem a nota de repetição, `notes` contém a nova redação de `BENCHMARK_RETRY_NOTE` ("Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano.") e, após o sucesso da extração, a nota é removida como antes. |

### `GET /api/v1/training-plans/current` · alterada

Demais itens (autenticação, parâmetros de caminho e de consulta, corpo, cabeçalhos e erros) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com o plano da semana atual e suas sessões; `notes` da sessão `benchmark` podia conter a nota antiga de repetição ou a nota removida após sucesso. | Mesma forma, status e campos; `notes` da sessão `benchmark` pode conter a nova redação de `BENCHMARK_RETRY_NOTE` ou a nota removida após sucesso, sem mudança de estrutura. |

### `GET /api/v1/training-plans/by-week` · alterada

Demais itens (autenticação, parâmetros de caminho e de consulta, corpo, cabeçalhos e erros) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com o plano da semana pedida e suas sessões; `notes` da sessão `benchmark` podia conter a nota antiga de repetição ou a nota removida após sucesso. | Mesma forma, status e campos; `notes` da sessão `benchmark` pode conter a nova redação de `BENCHMARK_RETRY_NOTE` ou a nota removida após sucesso, sem mudança de estrutura. |

### `PUT /api/v1/training-plans/:planId/sessions/:sessionId/activity` · alterada

Demais itens (autenticação, parâmetros de caminho, corpo, cabeçalhos e erros) permanecem como no contrato atual.

| Item | Antes | Depois |
| --- | --- | --- |
| Resposta de sucesso | `200` com a sessão vinculada; no vínculo sem trecho, `notes` podia conter a nota antiga de repetição; no sucesso da extração, a nota era removida. | Mesma forma, status e campos; no vínculo sem trecho, `notes` recebe a nova redação de `BENCHMARK_RETRY_NOTE` mantendo o vínculo e sem gerar o Plano; no sucesso da extração, a nota é removida das sessões `benchmark` do mesmo plano e a geração do Plano é disparada como antes; erros e códigos não mudam. |

## Verificação do contrato

- `GET /training-plans` devolve `200` com a sessão `benchmark` carregando a nova redação de `BENCHMARK_RETRY_NOTE` após vínculo sem trecho e sem a nota após sucesso, mantendo forma e campos: `CA6` e `CA7`.
- `GET /training-plans/current` devolve `200` com o mesmo comportamento de `notes` para a sessão `benchmark` pendente: `CA6` e `CA7`.
- `GET /training-plans/by-week` devolve `200` com o mesmo comportamento de `notes` para a sessão `benchmark` da semana: `CA6` e `CA7`.
- `PUT /training-plans/:planId/sessions/:sessionId/activity` mantém `200`, o vínculo, o Benchmark anterior, `benchmarkRetryAt`, a ausência de geração no vínculo sem trecho e a geração/remoção da nota no sucesso, com `notes` na nova redação: `CA6`; forma e códigos de erro preservados: `CA7`.
- Nenhum evento é criado, alterado ou removido e nenhuma tabela, coluna, índice ou migration é criada ou alterada: conferência do diff contra `docs/hld.md` §8 e `docs/lld.md` §4 em `CA7`.

## Decisões

- `BENCHMARK_RETRY_NOTE` em `veltra-backend/src/training-plans/recent-evidence.ts` passa a ser exatamente "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano.", conforme o PRD §5 ("Teste sem trecho de 3 km"). Motivo: `CA6` e spec §2.2.2/§2.6.2; `ActivityMatcherService` já importa a constante para gravar com `includes`, remover no sucesso e comparar, então grava e remove a nova redação sem mudar o serviço.
- `typeLabels.benchmark` em `veltra-frontend/src/lib/training-display.ts` passa a "Teste de 3 km". Motivo: `CA3` e spec §2.5.2; Plano, Dashboard, Balanço e demais consumidores herdam o rótulo sem edição própria.
- Em `/training-plan`, os textos de estado passam a: espera com título "Plano aguardando o teste de 3 km" e mensagem "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida."; falha do teste com título "Erro ao gerar seu teste de 3 km" e mensagem "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente."; falha do Plano mantém título e mensagem atuais; o fallback de `handleRetryGoal` para `benchmark_failed` usa a mesma mensagem nova e o de `plan_failed` permanece. Motivo: `CA1`, PRD §5 e spec §2.5.1; "Tentar novamente" continua chamando `retryGoal` nos dois casos.
- No diálogo "Regerar plano" de `/training-plan`, o label passa a "Dia do teste de 3 km", a descrição de 12 anos ou mais passa a "O plano atual será preservado como histórico e um novo ciclo aguardará o teste de 3 km no dia escolhido.", a ajuda de 12 anos ou mais reutiliza a mesma explicação literal do campo do teste em `/goal` ("O teste de 3 km é uma corrida com aquecimento, 3 km fortes e desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o dia em que vai fazer; o Plano será gerado depois que você concluir e enviar essa corrida."), e abaixo de 12 a descrição mantém o Plano conservador gerado direto e a ajuda passa a "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade."; `validateBenchmarkDateInput` em `lib/format.ts` não é alterado nesta tarefa porque já foi ajustado na 01. Motivo: `CA2` e spec §2.3.5/§2.7; os textos ficam literais nos arquivos existentes, sem nova constante ou componente.
- O texto de candidatos vazio da sessão pendente em `/training-plan` passa a "Nenhuma corrida feita depois do teste de 3 km para vincular."; `activityCandidates` não muda, mantendo a elegibilidade por `plan.kind === "benchmark"`, tipo de corrida, `startDate >= plan.createdAt` e sessão ainda não vinculada. Motivo: `CA4` e spec §2.5.3.
- No cartão de Calibração (`calibration-card.tsx`), `NOT_ENOUGH_EVIDENCE_MESSAGE` passa a "Ainda não dá para calibrar esta semana. Falta concluir o teste de 3 km ou pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui." e o item legado lista "Teste de 3 km não concluído."; `NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE` (usado quando `missingEvidence.benchmarkCompleted` é verdadeiro) e a lógica de exibição não mudam. Motivo: `CA5` e spec §2.6.4; a regra de evidência e os estados da Calibração permanecem da F08.
- Os testes existentes `recent-evidence.spec.ts` e `activity-matcher.service.spec.ts` são ajustados: um caso novo em `recent-evidence.spec.ts` asserta a redação exata de `BENCHMARK_RETRY_NOTE`, e os casos de pareamento passam a assertar a nota nova exata no vínculo sem trecho e sua ausência após o sucesso, mantendo as coberturas existentes de Benchmark preservado, `benchmarkRetryAt`, pareamento e geração do Plano. Motivo: `CA6`, `CA7` e spec §8.2; sem criar spec ou ponto de teste novo.

## Arquivos e interfaces

- `veltra-backend/src/training-plans/recent-evidence.ts`: valor de `BENCHMARK_RETRY_NOTE` com a redação de referência do PRD §5; export e assinatura inalterados.
- `veltra-backend/src/training-plans/recent-evidence.spec.ts`: novo caso de unidade para a redação exata de `BENCHMARK_RETRY_NOTE`.
- `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`: casos existentes de vínculo/falha/sucesso ajustados para assertar a nota nova exata e sua remoção, mantendo as regressões de pareamento, Benchmark anterior e geração do Plano.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: textos de espera, falha/retry do teste e do Plano, fallback do retry no cliente, diálogo "Regerar plano" (descrição, label, ajuda e exceção de idade), texto de candidatos vazio; sem nova interface ou mudança de regra.
- `veltra-frontend/src/lib/training-display.ts`: `typeLabels.benchmark` com valor "Teste de 3 km"; export e tipo inalterados.
- `veltra-frontend/src/components/ui/calibration-card.tsx`: textos `NOT_ENOUGH_EVIDENCE_MESSAGE` e item "Teste de 3 km não concluído."; `NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE` e a interface do componente inalteradas.
- `docs/lld.md` (§8.15, §17.5 e §17.6) na implementação: remover os marcadores de planejado da F16-T02 das partes entregues por esta tarefa e registrar o as-built; `docs/hld.md` não muda.

## Testes existentes que mudam

- `veltra-backend/src/training-plans/recent-evidence.spec.ts`: ganha o caso que asserta a redação exata de `BENCHMARK_RETRY_NOTE`; os demais casos permanecem como regressão da extração e dos paces.
- `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`: os casos existentes que importam `BENCHMARK_RETRY_NOTE` passam a assertar a nota nova exata no vínculo sem trecho e sua ausência após sucesso, mantendo as verificações de Benchmark preservado, `benchmarkRetryAt` e geração do Plano; os casos que já usam a constante continuam válidos com o texto novo.
- `veltra-frontend`: nenhum teste automatizado existe (`LLD §18.3`); a prova é revisão humana, o roteiro manual da spec §8.3 e `npx tsc --noEmit`.

## Mudança de dados

Nenhuma seed, backfill, coluna, tabela ou migration. Apenas novos vínculos sem trecho passam a persistir a nova redação de `BENCHMARK_RETRY_NOTE` em `training_sessions.notes`; notas antigas já gravadas não são migradas e serão removidas no próximo sucesso da extração ou substituídas na próxima falha, como descrito na spec §4.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/lld.md` (§8.15, §17.5 e §17.6) já descreve o delta da F16 como planejado desde o commit da spec; a implementação de 02 remove os marcadores de planejado da F16-T02 e registra o as-built no escopo desta tarefa. `docs/hld.md` não muda.
