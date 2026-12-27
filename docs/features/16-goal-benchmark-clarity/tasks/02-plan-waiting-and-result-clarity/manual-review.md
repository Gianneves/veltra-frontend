# Roteiro manual — F16-T02

> Registro da revisão humana dos CA1–CA5 e do documento do CA7 e do roteiro manual derivado da
> [spec §8.3](../../spec.md), itens 4–10 (espera, falha e retry em `/training-plan`, diálogo
> "Regerar plano", rótulo "Teste de 3 km", candidatos vazios, nota de repetição e Calibração
> legada).
> Ambiente: frontend e backend locais; para os itens 8 e 9, simular falha de geração no serviço/mock
> e parear Atividade sem trecho de 3 km.

## Revisão humana do diff — CA1 a CA5

- **CA1 (`/training-plan`, `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`):**
  `pending_benchmark` exibe "Plano aguardando o teste de 3 km" e "Seu Plano será gerado depois que
  você concluir o teste de 3 km e enviar essa corrida."; `benchmark_failed` exibe "Erro ao gerar seu
  teste de 3 km" e "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva; tente
  novamente."; `plan_failed` mantém "Erro ao gerar seu Plano" e "Não consegui gerar seu Plano
  agora. Sua Meta e seu teste estão salvos; tente novamente."; o fallback de `handleRetryGoal` para
  `benchmark_failed` usa a mesma redação nova e o de `plan_failed` permanece; "Tentar novamente"
  continua chamando `retryGoal` nos dois banners; nenhum desses textos usa "Sessão de benchmark".
- **CA2 (diálogo "Regerar plano" no mesmo arquivo):** label "Dia do teste de 3 km" com asterisco
  mantido para 12 anos ou mais; descrição de 12 anos ou mais "O plano atual será preservado como
  histórico e um novo ciclo aguardará o teste de 3 km no dia escolhido."; ajuda de 12 anos ou mais
  com a mesma explicação literal do campo do teste em `/goal` ("O teste de 3 km é uma corrida com
  aquecimento, 3 km fortes e desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o
  dia em que vai fazer; o Plano será gerado depois que você concluir e enviar essa corrida."); abaixo
  de 12 anos o campo segue sem asterisco e opcional/ignorado (`regeneratePlan(undefined)`), a
  descrição fala do Plano conservador gerado direto e a ajuda diz "Como sua idade não permite o
  teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade."; a validação
  local reutiliza `validateBenchmarkDateInput` de `lib/format.ts` sem alterar regras.
- **CA3 (`veltra-frontend/src/lib/training-display.ts`):** `typeLabels.benchmark` é "Teste de 3 km"
  e propaga para Plano, Dashboard, Balanço e demais consumidores; a composição da sessão pendente,
  o "Sem pace prescrito" e a orientação por esforço não foram alterados.
- **CA4 (`/training-plan`, texto de candidatos vazio):** a sessão `benchmark` sem candidatos exibe
  "Nenhuma corrida feita depois do teste de 3 km para vincular."; `activityCandidates` permaneceu
  com `plan.kind === "benchmark"`, corrida, `startDate >= plan.createdAt` e não vinculada.
- **CA5 (`veltra-frontend/src/components/ui/calibration-card.tsx`):** `NOT_ENOUGH_EVIDENCE_MESSAGE`
  passa a "Ainda não dá para calibrar esta semana. Falta concluir o teste de 3 km ou pelo menos duas
  sessões do plano. Quando houver essa evidência, a Calibração do plano aparece aqui." e o item
  legado lista "Teste de 3 km não concluído."; `NOT_ENOUGH_EVIDENCE_PLAN_MESSAGE` (plano novo,
  `benchmarkCompleted` verdadeiro) e a lógica de estados/evidência não mudaram.
- **CA6 (diff do backend):** `BENCHMARK_RETRY_NOTE` em
  `veltra-backend/src/training-plans/recent-evidence.ts` é exatamente "Não encontrei o trecho de 3 km
  na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano.";
  `ActivityMatcherService` continua importando a constante para gravar no vínculo sem trecho,
  remover no sucesso e comparar, sem mudar regra; nenhum evento, rota, tabela, coluna, índice ou
  migration alterado.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 4–10

4. Criar Meta de atleta com 12 anos ou mais e abrir `/training-plan`.
   - Esperado: "Plano aguardando o teste de 3 km" e "Seu Plano será gerado depois que você concluir
     o teste de 3 km e enviar essa corrida."; sessão pendente com rótulo "Teste de 3 km", orientação
     por esforço em pt-BR e, entre 12 e 13 anos, 4,5 km com "Sem pace prescrito".
5. Abrir o Dashboard com a sessão pendente na semana atual.
   - Esperado: "Próximo Treino" com rótulo "Teste de 3 km", sem texto antigo.
7. Em `/training-plan`, abrir "Regerar plano".
   - Esperado: descrição, label, explicação e erro de validação com "teste de 3 km"; abaixo de 12
     anos o dia é opcional/ignorado e o diálogo fala do Plano conservador direto.
8. Simular `benchmark_failed` e `plan_failed`.
   - Esperado: banner do teste com "Erro ao gerar seu teste de 3 km" e "Não consegui gerar seu teste
     de 3 km agora. Sua Meta está salva; tente novamente."; banner do Plano mantém "Não consegui
     gerar seu Plano agora. Sua Meta e seu teste estão salvos; tente novamente."; em ambos "Tentar
     novamente" chama o retry e a Meta não se perde.
9. Parear na sessão pendente uma Atividade sem trecho identificável e depois uma corrigida.
   - Esperado: sem trecho, o pareamento fica, o Plano não é gerado e a nota "Não encontrei o trecho
     de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu
     Plano." aparece na sessão e em `/goal`; a lista de candidatos vazia não cita "Sessão de
     benchmark"; com a corrigida, grava o tempo verificado, remove a nota, gera o Plano e `/goal`
     mostra "Teste de 3 km" com "verificado em <data>".
10. Abrir a Calibração de um plano legado sem evidência e de um plano novo.
    - Esperado: legado mostra "Falta concluir o teste de 3 km..." e "Teste de 3 km não concluído.";
      plano novo continua pedindo apenas as duas sessões do plano.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA6 — testes de unidade

- `veltra-backend/src/training-plans/recent-evidence.spec.ts`: "orienta repetir o teste de 3 km com
  a redação de referência na nota de repetição" — asserta a redação exata de
  `BENCHMARK_RETRY_NOTE`.
- `veltra-backend/src/training-plans/activity-matcher.service.spec.ts`: "sem trecho mantém o vínculo
  e o Benchmark anterior, grava benchmarkRetryAt e a nota sem gerar o Plano", "sem trecho de 3 km
  preserva o Benchmark, grava retry e anexa a nota fixa", "nova Atividade corrigida pareia a mesma
  sessão sem criar outra Meta", "sucesso posterior limpa benchmarkRetryAt e a orientação" e "sucesso
  em nova sessão limpa a orientação da sessão anterior do plano" — assertam a nota nova exata no
  vínculo sem trecho, sua ausência/remoção após o sucesso, a preservação do Benchmark anterior, o
  `benchmarkRetryAt`, o pareamento e o disparo da geração do Plano.
- `npx jest src/training-plans/recent-evidence.spec.ts
  src/training-plans/activity-matcher.service.spec.ts`: 2 suítes, 40 testes verdes.

## CA7 — verificação automática

- `npx eslint src/training-plans/recent-evidence.ts
  src/training-plans/recent-evidence.spec.ts
  src/training-plans/activity-matcher.service.spec.ts`: 0 erros e 7 avisos
  `no-unsafe-argument` pré-existentes dos dublês de `activity-matcher.service.spec.ts`.
- `npm run build` no backend: verde.
- `npx tsc --noEmit` no frontend: verde.
- Verificação completa: backend com 42 suítes/568 testes verdes ignorando as 3 suítes de DI
  conhecidas (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`), ESLint dos 3
  arquivos TS alterados com 0 erros (7 avisos), build verde; frontend com `npx tsc --noEmit` verde e
  `npm run build` verde em cópia em `/tmp/opencode/veltra-frontend-build-f16t02` com `node_modules`
  simbólico.
- Diff contra o contrato (`docs/hld.md` §8 e `docs/lld.md` §4): nenhuma rota, evento, tabela,
  coluna, índice ou migration criada ou alterada.

## Revisão cruzada

- Standards/Spec: atualizado `docs/lld.md` (§8.15, §17.5 e §17.6) e `docs/design-system.md` com o
  as-built e removidos os marcadores `(F16, planejado)` da F16-T02; specs de pareamento extraíram a
  literal de notas repetida em constante local e o teste novo teve o nome ajustado ao comportamento
  observável.
- Mantidos conforme o plano congelado: a explicação do campo de `/training-plan` reutiliza o literal
  de `/goal` sem nova constante/componente; a constante
  `CALIBRATION_NOT_ENOUGH_EVIDENCE_MESSAGE` do backend (sem consumidor em `veltra-backend/src` e
  fora dos arquivos da tarefa) permanece inalterada; a regra de pareamento, extração e Calibração
  não mudou.

## Resultado

- Revisão humana do diff (CA1–CA5): aprovada.
- Unidade (CA6): 2 suítes/40 testes verdes.
- Documento (CA7): specs, comandos, saída verde e diff contra o contrato conferidos.
- Verificação completa: passa — backend com 42 suítes/568 testes verdes ignorando as 3 suítes de DI
  conhecidas, ESLint sem erros (7 avisos pré-existentes) e build verde; frontend com
  `npx tsc --noEmit` e `npm run build` verdes em cópia em `/tmp/opencode`.
- Roteiro manual: registrado; execução fica para o ambiente com os servidores do usuário.
