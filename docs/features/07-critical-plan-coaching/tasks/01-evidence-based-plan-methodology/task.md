# 01: Metodologia de plano baseada em evidência

**Status:** em andamento

**Objetivo:** gerar o plano a partir dos Melhores tempos recentes demonstrados (voltas ou corrida inteira nos últimos 90 dias) no modelo VDOT/Daniels, com paces, volume, longão, fases, deload, taper, 80/20 e guarda de salto de sessão única da ADR-0005/LLD, caindo na base conservadora do nível quando não há evidência recente e ignorando Benchmark e maior corrida declarados no cálculo de pace, nível e volume.

**Escopo:** entra a extração pura dos Melhores tempos recentes, o VDOT e os paces derivados, o perfil do atleta baseado em evidência, o volume/longão com teto efetivo, as fases, o taper/deload, a guarda de salto e o fallback conservador na geração/regeneração explícita do plano. Ficam de fora a Avaliação do coach (02), a Sessão de benchmark e seu resultado (03), o contexto rico dos fluxos de IA (04), a Calibração do plano (05–06) e qualquer recálculo retroativo de planos existentes.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §8.2 — Geração do plano; §8.3 — Cálculo de paces; §8.4 — Volume e longão; §8.5 — Fases; §8.6 — Quantidade de qualidade e layout; §8.7 — Construção das sessões; §8.11 — Perfil do atleta.

**LLD a atualizar:** §8.2 — Geração do plano; §8.3 — Cálculo de paces; §8.4 — Volume e longão; §8.5 — Fases; §8.6 — Quantidade de qualidade e layout; §8.7 — Construção das sessões; §8.11 — Perfil do atleta; §20 — Lacunas e cuidados conhecidos (remover o marcador `(F07, planejado)` das seções implementadas e registrar o as-built).

## Critérios de aceite

- [ ] **CA1** · Os Melhores tempos recentes são extraídos das corridas dos últimos 90 dias nas distâncias de referência 3, 5, 10, 15, 21,0975 e 42,195 km: melhor trecho contíguo de voltas com última volta proporcional (origem `laps`); sem voltas válidas que alcancem o alvo, pace médio da corrida inteira × distância (origem `activity`); pace fora de 150–600 s/km é descartado.
- [ ] **CA2** · O desempenho de referência usa o maior VDOT/Daniels dos Melhores tempos recentes e deriva os paces `easy`, `recovery`, `threshold`, `interval`, `rep` e `goal` com os clamps, pisos por distância e avaliação de tempo-alvo definidos no LLD §8.3; o tempo equivalente de 3 km e a detecção de Benchmark inconsistente (>5% mais rápido) ficam disponíveis como helpers puros para 02 e 03.
- [ ] **CA3** · Com forma recente (≥3 corridas nas 3 semanas anteriores à semana atual), a geração usa os Melhores tempos recentes; o Benchmark declarado e a maior corrida declarada não elevam nível, não aceleram paces nem aumentam volume/longão. Um Benchmark verificado (quando existir o marcador de verificação) entra como evidência e o nível é o pior entre volume e teste.
- [ ] **CA4** · Sem evidência recente, a geração usa a base conservadora do nível (fallback do LLD §8.3) sem usar histórico antigo nem Benchmark declarado; com Benchmark verificado, a evidência dele é considerada.
- [ ] **CA5** · Volume e longão seguem o LLD §8.4: teto efetivo `menor(teto da tabela ajustado por idade, pico demonstrado + 10%)`, crescimento máximo de 10% por semana, 5% na reentrada após deload, 0% na primeira semana, deload a cada 4 semanas (72%), taper de 2 semanas cortando 41–60% sem retirar intensidade/frequência, longão limitado ao teto e guarda de salto de sessão única (10% acima da maior corrida de referência de 30/90 dias, exceto `race`).
- [ ] **CA6** · A geração aplica a política de idade e a tabela de nível como teto de segurança, mantém o layout/qualidade (80/20, qualidade principal limitada a 20% da semana) e não altera planos já existentes fora de geração/regeneração explícita.
- [ ] **CA7** · Os specs de `recent-evidence`, `plan-methodology`, `AthleteProfileService` e `TrainingPlansService` cobrem evidência, VDOT/paces, teto/volume/fases/guarda, fallback, nível e não retroação; `npx jest <paths>`, `npx eslint <paths>` e `npm run build` passam; `npx tsc --noEmit` no frontend continua verde se o contrato consumido mudar.
