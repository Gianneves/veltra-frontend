# Roteiro manual — F08-T04

> Registro da revisão humana do CA4 e do documento do CA5 e do roteiro manual derivado da
> [spec §8.3](../../spec.md), itens 9, 10 e 12.
> Ambiente: frontend e backend locais com perfis de atleta abaixo de 12 anos, entre 12 e 13 anos,
> adulto e Meta legada (`benchmarkBeforePlan` falso).

## CA4 — revisão do diff

- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: abaixo de 12 anos (`benchmarkDateOptional`)
  o campo de dia da Sessão de benchmark continua visível sem asterisco, a ajuda e o resumo trocam a
  promessa da Sessão de benchmark pelo texto de referência do PRD §5 ("Como sua idade não permite a
  Sessão de benchmark, seu Plano será gerado com a base conservadora da sua faixa de idade."),
  `validateBenchmarkForm` retorna sem validar data ausente/inválida e `buildGoalData` omite
  `benchmarkDate` do payload de avaliação/criação/edição. A Meta salva não exibe Benchmark
  verificado porque o Plano conservador não grava `threeKmVerifiedAt` nem tempo verificado.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: o diálogo "Regerar plano" abaixo
  de 12 anos não exige nem valida o dia localmente, ajusta descrição/ajuda para a base conservadora e
  chama `regeneratePlan(undefined)`; entre 12 e 13 anos o plano pendente de 1 km + 3 km + 0,5 km é
  exibido com distância `4,5` (formatada em pt-BR por `formatNumber`) e "Sem pace prescrito" quando
  `plannedPace = 0`.
- `veltra-frontend/src/components/ui/calibration-card.tsx`: o texto fixo de `not_enough_evidence`
  passa a escolher a variante do plano novo quando `missingEvidence.benchmarkCompleted` é verdadeiro
  (pedindo pelo menos duas sessões do plano, sem "Sessão de benchmark não concluída"); quando falso,
  mantém o texto e a lista da regra legada da F07.
- `veltra-frontend/src/lib/api/training.ts`: `regeneratePlan` aceita `benchmarkDate` opcional,
  omitindo o campo no corpo abaixo de 12 anos. Nenhuma página, item de sidebar, componente global ou
  runner de frontend novo; tokens `surface-*`/`on-surface*`/`primary*` reutilizados.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 9, 10 e 12

9. Abrir `/goal` com atleta abaixo de 12 anos e confirmar a Meta sem dia da Sessão de benchmark (ou
   com data preenchida/inválida); repetir entre 12 e 13 anos com dia válido.
   - Esperado: abaixo de 12 anos o campo é opcional e ignorado, a validação local não bloqueia data
     ausente/inválida, o resumo mostra a base conservadora, a Meta fica `active` com
     `benchmarkBeforePlan = true` e sem plano pendente/sessão `benchmark`, recebe o Plano conservador
     direto respeitando a política de idade e não exibe Benchmark de 3 km verificado; editar a Meta
     ou usar "Regerar plano" mantém a exceção e falha de geração deixa `plan_failed` com "Tentar
     novamente" refazendo o Plano conservador. Entre 12 e 13 anos a Sessão de benchmark pendente
     aparece em `/training-plan` com 4,5 km (1 km de aquecimento + 3 km fortes + 0,5 km de
     desaquecimento) e "Sem pace prescrito", sem pace numérico nem bpm nas notas.
10. Abrir a Calibração do plano na semana 1 de um Plano novo (Meta com `benchmarkBeforePlan`
    verdadeiro) com menos de duas sessões não-descanso concluídas e com a Sessão de benchmark
    pré-Plano concluída; depois concluir duas sessões do plano; repetir com uma Meta legada
    (`benchmarkBeforePlan` falso).
    - Esperado: a visão fica `not_enough_evidence` com `missingEvidence.benchmarkCompleted = true`,
      `completedSessions` e `requiredSessions = 2`; o cartão mostra "Falta concluir pelo menos duas
      sessões do plano" e não mostra "Sessão de benchmark não concluída"; a Sessão de benchmark
      pré-Plano não está na semana 1 e não conta; com duas sessões não-descanso concluídas a
      Calibração nasce `partial` independentemente do nível; a Meta legada mantém a regra F07
      (Benchmark concluído na semana 1 ou duas sessões), o texto antigo e
      `benchmarkCompleted = false` quando o Benchmark não foi concluído, sem benchmark retroativo.
12. Abrir um Plano já existente de antes da atualização (Meta legada) e uma Meta legada com
    `benchmarkBeforePlan` falso.
    - Esperado: nenhuma sessão, Benchmark ou Calibração muda sozinha, não há benchmark retroativo e a
      Calibração continua com a regra e a `missingEvidence` da F07.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA5 — verificação automática

- Specs tocados cobrem a exceção abaixo de 12 anos na criação/edição/regeneração/retry e no
  fallback conservador sem Melhores tempos recentes nem Benchmark verificado, a política de idade, a
  falha com remoção de planos parciais e `plan_failed`; a composição 4,5 km para 12–13 anos, a
  adulta de 6,5 km e a ausência de plano pendente abaixo de 12; a regra nova do helper
  `plan-calibration` (duas sessões não-descanso concluídas, `missingEvidence` com
  `benchmarkCompleted = true`, texto ajustado, sessão `benchmark` fora da contagem), o serviço da
  Calibração com Meta `benchmarkBeforePlan` verdadeira (inclusive `retryCalibration` e não contagem
  do teste pré-Plano em plano `superseded`/`benchmark`) e a regressão do legado; e a composição por
  idade em `plan-methodology`.
- Contrato conferido no diff: nenhuma rota, evento, tabela, coluna ou migration nova; `POST /goals`,
  `PUT /goals/:id`, `POST /goals/:id/retry`, `POST /training-plans/regenerate`,
  `GET /training-plans/calibration` e `POST /training-plans/calibration/retry` mantêm as formas e
  status; `POST /goals/assessment` mantém o contrato de T01; `post`/`put` de sessão e DTOs não
  mudam.
- Specs tocados: `npx jest src/training-plans/plan-calibration.spec.ts
  src/training-plans/plan-methodology.spec.ts src/training-plans/training-plans.service.spec.ts
  src/goals/goals.service.spec.ts --runInBand` — 4 suítes/194 testes verdes.
- `npx eslint` nos 6 arquivos TS alterados do backend — 0 erros (78 avisos
  `no-unsafe-argument` dos dublês de spec); `npm run build` em `veltra-backend` verde;
  `npx tsc --noEmit` em `veltra-frontend` verde.
