# 03: Sessão de benchmark e resultado

**Status:** em andamento

**Objetivo:** incluir a Sessão de benchmark na primeira Semana do plano quando o atleta não tem evidência recente ou quando iniciante/novice mantém um Benchmark inconsistente, apresentá-la no plano e, ao concluir e parear a atividade, extrair o trecho de 3 km para atualizar o Benchmark verificado da Meta ou orientar a repetir registrando a volta.

**Escopo:** entram o tipo de sessão `benchmark`, sua geração no lugar da qualidade principal da semana 1, composição e política de idade, volume total em `plannedWeeklyKm`, proteção contra o ajuste de volume, rótulo visual, extração do resultado ao vincular a atividade por qualquer caminho, os campos `threeKmVerifiedAt`/`benchmarkRetryAt` da Meta e o aviso de repetição. Ficam de fora a Avaliação do coach (02) e a Calibração do plano (05–06).

**Bloqueada por:** 01 — Metodologia de plano baseada em evidência.

**Decisões consumidas de outras tarefas:** 01 — Metodologia de plano baseada em evidência: Melhores tempos recentes, tempo equivalente de 3 km, detecção de Benchmark inconsistente (>5%) e evidência/paces/volume.

**LLD de origem:** §4.1 — Entidades e colunas (`goals`, `training_sessions`); §4.2 — Observações de modelagem; §8.3 — Cálculo de paces; §8.4 — Volume e longão; §8.7 — Construção das sessões; §8.9 — Pareamento de atividades; §8.10 — Ajuste de volume por excesso; §8.11 — Perfil do atleta; §8.15 — Sessão de benchmark; §13.2 — Ajustes de plano; §17.5 — Design system; §17.6 — Páginas e dados.

**LLD a atualizar:** §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §8.7 — Construção das sessões; §8.9 — Pareamento de atividades; §8.10 — Ajuste de volume por excesso; §8.15 — Sessão de benchmark; §13.2 — Ajustes de plano; §17.5 — Design system; §17.6 — Páginas e dados; §20 — Lacunas e cuidados conhecidos (remover o marcador `(F07, planejado)` do escopo).

## Critérios de aceite

- [ ] **CA1** · A geração da semana 1 inclui uma sessão `type = benchmark` no lugar da qualidade principal quando não há evidência recente (`recentForm.hasData` falso) ou quando o nível é iniciante/novice e o Benchmark declarado inconsistente com os Melhores tempos recentes foi mantido; não cria sessão extra e, se havia duas qualidades, a secundária permanece.
- [ ] **CA2** · A sessão padrão tem 2 km de aquecimento leve + 3 km fortes no pace de `interval` + 1,5 km de desaquecimento (6,5 km, `plannedPace` = pace de `interval`), com notas dos três blocos e zona/FC quando houver; para idade em que 6,5 km não é permitido, usa 1 km + 3 km + 0,5 km (4,5 km); abaixo de 12 anos não é criada e o plano fica conservador. A distância total entra em `plannedWeeklyKm`, conta como qualidade para idade/Balanço e a sessão não é cortada pelo ajuste de volume.
- [ ] **CA3** · A sessão `benchmark` é editável e pareável como as demais, pode ser concluída e vinculada, nunca vira `rest` e não muda a regra de dia único; o ajuste de volume ignora essa sessão e determina os pisos/cortes nas demais.
- [ ] **CA4** · Ao vincular uma atividade à sessão `benchmark` (auto, IA, manual, webhook, resync ou backfill), o backend extrai o melhor trecho contíguo de voltas com soma entre 2,85 e 3,15 km (última volta proporcional), ou a atividade inteira nessa faixa se não houver voltas, descarta pace fora de 150–600 s/km, escolhe o menor tempo e normaliza para 3.000 m; com trecho identificável, grava `threeKmTime`, `threeKmVerifiedAt = agora` e limpa `benchmarkRetryAt`.
- [ ] **CA5** · Sem trecho de 3 km identificável, a extração não altera `threeKmTime` nem `threeKmVerifiedAt`, grava `benchmarkRetryAt = agora` e anexa às notas da sessão o texto fixo do PRD pedindo repetir registrando a volta de 3 km; a sessão continua concluída e vinculada, e uma nova sessão concluída com sucesso limpa a orientação.
- [ ] **CA6** · A interface exibe `benchmark` com rótulo/cor/ícone em `training-display.ts` e nos tipos de sessão, mostra as notas/a orientação no plano e o estado de Benchmark verificado/repetição na Meta, sem página, sidebar ou componente novo.
- [ ] **CA7** · Os specs de `plan-methodology`, `AthleteProfileService`, `TrainingPlansService` e `ActivityMatcherService` cobrem quando a sessão nasce, composição/idade, volume/proteção, extração com/sem trecho e todos os caminhos de vínculo; `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` passam.
