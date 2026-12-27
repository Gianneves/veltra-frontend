# 02: Plano e resultado com linguagem de teste de 3 km

**Status:** em andamento

**Objetivo:** fazer a página do Plano, o diálogo de regeneração, o rótulo da sessão pendente, o cartão de Calibração legado e a nota de repetição da sessão falarem em teste de 3 km, explicando a espera, a falha e o retry sem os termos antigos.

**Escopo:** entram os textos do `/training-plan` (aviso de espera, banners de falha/retry do teste e do Plano, fallback do retry, diálogo "Regerar plano", texto de candidatos vazio), o rótulo do tipo `benchmark` em `training-display.ts` ("Teste de 3 km"), os textos legados do cartão de Calibração com "teste de 3 km", a constante `BENCHMARK_RETRY_NOTE` e a nota da sessão no backend, e os specs existentes de `recent-evidence` e pareamento. Ficam de fora os textos do `/goal` e da Avaliação (01).

**Bloqueada por:** 01 — Meta e Avaliação com linguagem de teste de 3 km.

**Decisões consumidas de outras tarefas:** 01 — Meta e Avaliação com linguagem de teste de 3 km: termo exibido "teste de 3 km" e mensagens de validação do dia em `lib/format.ts`, reutilizadas pelo diálogo de regeneração.

**LLD de origem:** §8.9 — Pareamento de atividades; §8.15 — Sessão de benchmark; §8.16 — Calibração do plano; §17.5 — Design system; §17.6 — Páginas e dados.

**LLD a atualizar:** §8.15 — Sessão de benchmark (`BENCHMARK_RETRY_NOTE`); §17.5 — Design system (rótulo do tipo `benchmark`); §17.6 — Páginas e dados (partes de `/training-plan`, candidatos vazios e Calibração legada); remover os marcadores `(F16, planejado)` dessas partes.

## Critérios de aceite

- [ ] **CA1** · A espera no `/training-plan` mostra "Plano aguardando o teste de 3 km" e "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida."; `benchmark_failed` mostra "Erro ao gerar seu teste de 3 km" e "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente novamente."; `plan_failed` mantém "Não consegui gerar seu Plano agora. Sua Meta e seu teste estão salvos; tente novamente."; o fallback do retry no cliente usa "teste de 3 km" quando o teste falha; "Tentar novamente" continua chamando `retryGoal`.
- [ ] **CA2** · O diálogo "Regerar plano" usa "Dia do teste de 3 km", a mesma explicação do campo do teste e "teste de 3 km" na descrição do novo ciclo; abaixo de 12 anos o dia segue opcional/ignorado e o texto fala do Plano conservador direto; a validação local exibe as mensagens de `lib/format.ts` já ajustadas em 01.
- [ ] **CA3** · O rótulo do tipo `benchmark` em `training-display.ts` é "Teste de 3 km" e as telas que o reutilizam (Plano, Dashboard, Balanço) passam a exibir esse texto; a sessão pendente mantém composição, "Sem pace prescrito" e orientação por esforço sem alteração de regra.
- [ ] **CA4** · O texto de candidatos vazio da sessão pendente não cita "Sessão de benchmark" e informa que não há corrida feita depois do teste de 3 km para vincular; o critério de elegibilidade do pareamento não muda.
- [ ] **CA5** · O cartão de Calibração legado (sem `benchmarkCompleted` verdadeiro) mostra "Falta concluir o teste de 3 km ou pelo menos duas sessões do plano..." e "Teste de 3 km não concluído."; o texto do plano novo continua pedindo apenas as duas sessões do plano e a evidência/regra da Calibração não muda.
- [ ] **CA6** · `BENCHMARK_RETRY_NOTE` usa a redação de referência ("Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano."); o vínculo sem trecho grava essa nota, mantém o pareamento e não gera o Plano; o sucesso remove a nota e dispara a geração como antes.
- [ ] **CA7** · Os specs existentes de `recent-evidence` e pareamento cobrem a nota nova, a gravação/remoção e a ausência de regressão; `npx jest <specs tocados>`, `npx eslint <arquivos alterados>`, `npm run build` no backend e `npx tsc --noEmit` no frontend passam; o roteiro manual da spec §8.3 é obedecido.
