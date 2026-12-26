# Plano da F07-T01: Metodologia de plano baseada em evidência

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um conjunto de corridas dos últimos 90 dias com voltas válidas e inválidas, quando o construtor de evidência extrai os Melhores tempos recentes, então cada distância de referência recebe o menor trecho contíguo de voltas que alcança o alvo (com a última volta proporcional), corridas sem voltas válidas usam o pace médio da corrida inteira e qualquer resultado fora de 150–600 s/km é descartado.

**Teste previsto:** unidade, `src/training-plans/recent-evidence.spec.ts`, "extrai o melhor trecho contíguo de voltas com a última volta proporcional e cai na corrida inteira sem voltas válidas" e "descarta corridas e trechos com pace fora de 150–600 s/km".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado o desempenho de referência derivado dos Melhores tempos recentes, quando os helpers puros calculam VDOT, paces e tempo-alvo, então o maior VDOT define `easy`, `recovery`, `threshold`, `interval`, `rep` e `goal` com os clamps e pisos do LLD §8.3, o tempo equivalente de 3 km é resolvido para o VDOT e um Benchmark declarado mais de 5% mais rápido é sinalizado como inconsistente (exatamente 5% não).

**Teste previsto:** unidade, `src/training-plans/recent-evidence.spec.ts`, "deriva paces E/M/T/I/R/G do maior VDOT com os clamps e pisos de distância", "resolve o tempo equivalente de 3 km e detecta Benchmark mais de 5% mais rápido" e "avalia tempo-alvo com pace previsto do VDOT".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado o perfil do atleta com forma recente, quando ele é montado com Benchmark declarado e maior corrida declarada divergentes dos dados do Strava, então os Melhores tempos recentes (voltas/corrida inteira) e o Benchmark verificado compõem a evidência, o Benchmark declarado e a maior corrida declarada não elevam nível nem paces e um Benchmark verificado mantém o nível no pior entre volume e teste.

**Teste previsto:** unidade, `src/training-plans/athlete-profile.service.spec.ts`, "expõe Melhores tempos recentes das voltas e ignora Benchmark e maior corrida declarados no nível" e "usa o pior entre volume e Benchmark verificado".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um atleta sem corridas nas últimas 3 semanas, quando a geração do plano roda, então ela usa a base conservadora do nível sem histórico antigo nem Benchmark declarado e, havendo Benchmark verificado, usa a evidência dele.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "sem forma recente usa o fallback conservador e ignora o Benchmark declarado" e teste de `AthleteProfileService` para Benchmark verificado sem forma recente.

### CA5

**Marca:** teste de unidade

**Cenário:** Dado histórico demonstrado e uma meta, quando o volume, o longão e as sessões são calculados, então o teto efetivo é o menor entre a tabela ajustada por idade e o pico demonstrado + 10%, o crescimento é no máximo 10% (5% após deload e 0% na primeira semana), o deload ocorre a cada 4 semanas a 72%, o taper de 2 semanas corta o volume sem retirar intensidade e frequência, o longão respeita o teto e a guarda de salto limita toda sessão a 110% da maior corrida de referência (exceto prova e benchmark).

**Teste previsto:** unidade, `src/training-plans/plan-methodology.spec.ts`, "aplica teto efetivo, crescimento de 10%, 5% após deload e 0% na primeira semana", "aplica deload a 72% a cada 4 semanas e taper de 2 semanas" e "limita sessão única pela guarda de salto e pelo teto de longão"; e `training-plans.service.spec.ts` para o efeito no plano gerado.

### CA6

**Marca:** teste de unidade

**Cenário:** Dado um atleta com idade e nível, quando o plano é gerado, então a política de idade e a tabela de nível atuam como teto de segurança, o layout mantém a qualidade principal em até 20% da semana e planos já existentes não são alterados fora de geração/regeneração explícita.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "aplica limites de idade e teto de nível na geração", "mantém a qualidade principal em até 20% da semana" e "não recalcula planos existentes fora da regeneração explícita".

### CA7

**Marca:** documento

**Cenário:** Quem revisa confere os specs novos e estendidos de `recent-evidence`, `plan-methodology`, `AthleteProfileService` e `TrainingPlansService`, e vê a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` no frontend.

**Teste previsto:** documento e verificação pelos comandos indicados.

## Contrato

O contrato não muda.

## Verificação do contrato

Nenhum item.

## Decisões

- A extração, VDOT, paces, equivalente de 3 km e inconsistência de Benchmark vivem em `training-plans/recent-evidence.ts`, sem I/O, para serem reutilizados por 02, 03, 04 e 05.
- O volume, fases e guarda de salto vivem em `training-plans/plan-methodology.ts`, extraídos da geração para permitir teste puro e reuso na Calibração.
- O Benchmark verificado (`threeKmVerifiedAt` não nulo) entra na evidência como uma entrada de 3 km com origem `benchmark`; o declarado nunca entra em VDOT, nível ou paces.
- Sem evidência recente, o `rep` do fallback deriva do `interval` por margem de 15 s/km com clamp 150–400, coerente com a intensidade de 108% do caminho VDOT.
- A geração só considera forma recente quando `recentForm.hasData` é verdadeiro (ou há Benchmark verificado); caso contrário cai no fallback conservador do nível, sem usar histórico antigo.
- Benchmark declarado inconsistente mantido por iniciante/novice força o fallback conservador e será consumido pela geração da Sessão de benchmark em 03; intermediates/advanced usam o desempenho demonstrado quando há forma recente.

## Arquivos e interfaces

- `veltra-backend/src/training-plans/recent-evidence.ts`: constantes de janela/distâncias, tipos `RecentBestEffort`, `ReferencePerformance`, `DerivedPaces`, `BenchmarkTargetAssessment`; funções `buildRecentBestEfforts`, `buildRecentEvidence`, `calculateVdot`, `vdotForPerformance`, `paceAtVdotFraction`, `solveTimeForVdot`, `resolveThreeKmEquivalent`, `assessBenchmarkTarget`, `derivePacesFromEvidence`, `fallbackPacesForLevel`, `resolvePlanPaces`.
- `veltra-backend/src/training-plans/plan-methodology.ts`: constantes de progressão e funções puras `isDeloadWeek`, `buildVolumePlanModel`, `singleSessionGuardCapKm`, `clampSessionDistanceMeters`; reexport de `resolvePhase`.
- `veltra-backend/src/training-plans/athlete-profile.service.ts`: `AthleteProfile` ganha `recentBestEfforts`, `verifiedBenchmark`, `recentLongest90dKm`, `referenceLongestKm`; cálculo de nível ignora declarados e usa somente volume demonstrado e Benchmark verificado.
- `veltra-backend/src/training-plans/race-target.ts`: `assessRaceTarget` continua recebendo o pace previsto e permanece a fonte de veredito/ganho máximo.
- `veltra-backend/src/training-plans/training-plans.service.ts`: `buildPaces` passa a usar `resolvePlanPaces` com a evidência do perfil; `buildVolumePlan` usa `buildVolumePlanModel`; sessões respeitam a guarda de salto e a política de idade.
- `veltra-backend/src/training-plans/plan-review-context.ts`: expõe os Melhores tempos recentes e o Benchmark verificado (quando existir) no contexto.
- `veltra-backend/src/training-plans/recent-evidence.spec.ts` e `plan-methodology.spec.ts`: novos specs puros.
- `veltra-backend/src/training-plans/athlete-profile.service.spec.ts` e `training-plans.service.spec.ts`: specs estendidos/ajustados à nova metodologia.

## Testes existentes que mudam

- `src/training-plans/athlete-profile.service.spec.ts`: casos que esperavam nível e paces pelo Benchmark declarado passam a comprovar que o declarado é ignorado e o verificado entra pelo pior entre volume e teste.
- `src/training-plans/training-plans.service.spec.ts`: fixtures de perfil passam a incluir evidência recente; expectativas de paces/volume/nota de base são atualizadas para o modelo VDOT/fallback e as expectativas antigas de meta de 3 km declarado são substituídas por verificações de fallback conservador.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, seções §8.2, §8.3, §8.4, §8.5, §8.6, §8.7, §8.11 e §20: remover o marcador `(F07, planejado)` das seções implementadas e registrar o as-built (constantes, helpers, fallback e guarda).
- `docs/roadmap.md`: status da F07 para `em andamento` quando o primeiro plano for aceito.
- `docs/features/07-critical-plan-coaching/tasks/01-evidence-based-plan-methodology/task.md`: status para `em andamento`.
