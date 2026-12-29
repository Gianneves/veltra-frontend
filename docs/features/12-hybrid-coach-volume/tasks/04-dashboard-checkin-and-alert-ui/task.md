# 04: dashboard-checkin-and-alert-ui

**Status:** a fazer

**Objetivo:** no Dashboard, com ou sem Plano vigente, o Atleta vê o Alerta de excesso de treino da semana atual quando ativo e registra ou edita o Check-in semanal da semana aberta, consultando os Check-ins congelados em um histórico compacto, com carregamento, vazio, erro e sucesso em pt-BR sem bloquear o restante da tela.

**Escopo:** client `training-volume.ts`, tipos em `types.ts`, componentes `weekly-checkin-card` e `excess-training-alert` em `components/ui`, integração no `dashboard/page.tsx` com efeitos próprios e isolamento de erro, textos de referência e roteiro manual. Fica fora o Balanço semanal/propostas de força (tarefa 05) e qualquer mudança de backend.

**Bloqueada por:** `01` — training-volume-backend.

**Decisões consumidas de outras tarefas:** `01` — training-volume-backend: contrato de `WeeklyVolumeView`, `WeeklyCheckIn`, níveis, códigos de erro, congelamento e leitura de histórico.

**LLD de origem:** §11.14 — Volume híbrido, Check-in semanal e Alerta de excesso; §17.1 — App Router; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; `docs/design-system.md`.

**LLD a atualizar:** §17.1 — Dashboard; §17.3 — `training-volume.ts`/tipos; §17.5 — componentes; §17.6 — fontes do Dashboard; `docs/design-system.md`; §18.3 — prova de frontend; §20 — lacunas.

## Critérios de aceite

- [ ] **CA1** · `src/lib/api/training-volume.ts` expõe `getTrainingVolume(weekStart?)`, `getWeeklyCheckIns()` e `saveWeeklyCheckIn(weekStart, payload)` usando o `api` existente, convertendo `snake_case` → `camelCase` e propagando `ApiError`; `types.ts` tipa `WeeklyVolumeView`, `WeeklyCheckIn`, `WeeklyCheckInLevel`, `ExcessAlert` e `ExcessAlertReason` conforme o contrato de `§5.1`.
- [ ] **CA2** · `weekly-checkin-card` busca a leitura em `useEffect` com flag `active`, mostra o título "Como você se sentiu com o volume desta semana?" e os quatro níveis "Leve", "Adequado", "Pesado" e "Muito pesado" com nota livre curta; na semana aberta permite salvar e editar na mesma semana; depois do domingo local (ou em semana passada) não oferece edição; exibe o histórico compacto das semanas congeladas em ordem decrescente em pt-BR; funciona com ou sem Plano vigente.
- [ ] **CA3** · O cartão do Check-in trata carregamento, estado vazio com orientação em pt-BR, erro com "Tentar novamente" e sucesso; erro de salvar exibe a mensagem em pt-BR (ou fallback) e preserva o preenchimento; a falha do cartão não bloqueia nem altera o restante do Dashboard.
- [ ] **CA4** · `excess-training-alert` mostra, quando `excessAlert` está ativo, a mensagem "Seu volume combinado de corrida e força passou do limite nesta semana.", todos os motivos retornados em pt-BR e a menção ao Check-in como fator agravante quando `checkInAggravating` é verdadeiro; fica oculto sem alerta; carregamento e erro são tratados em pt-BR com "Tentar novamente" sem bloquear a tela; o alerta some na próxima leitura quando os dados são corrigidos.
- [ ] **CA5** · O Dashboard busca `getTrainingVolume()` (sem `weekStart` = semana atual) e os Check-ins em efeitos próprios com flag `active`, sem chamar `applySessionChange`/planejamento nem alterar Analytics, Próximo treino ou Volume planejado; componentes usam somente tokens existentes (`surface*`, `on-surface*`, `primary*`, `error*`), sem cor literal, e não há página, item de sidebar, token, Server Action, WebSocket ou SSE novo.
- [ ] **CA6** · `npx tsc --noEmit` passa e o roteiro manual da spec §8.3 (passos 1, 3, 4, 8 e 9 na parte do Dashboard) confirma criação/edição/congelamento/histórico, alerta com todos os motivos/agravante, erro/retry isolados, funcionamento sem Plano e isolamento entre duas contas.
