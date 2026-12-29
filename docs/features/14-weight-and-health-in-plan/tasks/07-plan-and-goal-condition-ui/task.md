# 07: Condições de saúde em Meta, Plano e Calibração

**Status:** a fazer

**Objetivo:** fazer `/goal` e `/training-plan` mostrarem as **Condições de saúde** ativas e o que restringem, dispensarem o dia da **Sessão de benchmark** quando a condição zera a qualidade, exibirem o aviso do **Plano** conservador e mostrarem a restrição no diff do `calibration-card`, sem criar página nova.

**Escopo:** entram `/goal` carregando `getHealthConditions` de forma não bloqueante, exibindo condições/efeitos na **Avaliação do coach** e antes de salvar/regenerar, tornando o dia da **Sessão de benchmark** opcional/ignorado e avisando o **Plano** conservador quando `benchmarkDispensed`, mantendo o fluxo da `F08` nos demais casos; `/training-plan` carregando condições de forma não bloqueante para mostrar condições/efeitos/aviso de exceção, ajustando o diálogo "Regerar plano" para dispensar o dia quando `benchmarkDispensed`; `calibration-card` exibindo `content.changes.restriction`; tipos de `CalibrationContent.changes.restriction` e `CoachRejectionCode` com `CONDITION_CAP`; validação local e mensagens em pt-BR; `npx tsc --noEmit` e roteiro manual. Ficam de fora página/item de sidebar/componente novo em `ui` (além do card da 06), backend e regras de negócio.

**Bloqueada por:** `02 — Restrição de condição na geração do Plano`, `03 — Restrição imediata no Plano vigente e guardas`, `04 — Restrição de condição na Calibração do plano`, `06 — Área Condições de saúde no Perfil`.

**Decisões consumidas de outras tarefas:** `01 — Condições de saúde no backend`: visão/restrição; `02 — Restrição de condição na geração do Plano`: exceção da **Sessão de benchmark** e `benchmarkDate` ignorado; `03 — Restrição imediata no Plano vigente e guardas`: `planAdjustment`, `CONDITION_POLICY` e `CONDITION_CAP`; `04 — Restrição de condição na Calibração do plano`: `content.changes.restriction`; `06 — Área Condições de saúde no Perfil`: client, tipos base e helper de exibição.

**LLD de origem:** §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §8.17 — Ciclo de benchmark antes do Plano; §8.16 — Calibração do plano; §18.1 — Frontend.

**LLD a atualizar:** §17.3 (`CalibrationContent.changes.restriction`, `CoachRejectionCode` e uso do client de condições); §17.5 (`calibration-card`); §17.6 (`/goal` e `/training-plan`); HLD §5.1 e §11 (UX).

## Critérios de aceite

- [ ] **CA1** · `/goal` consulta `getHealthConditions` em `useEffect` com flag `active` sem bloquear o formulário; exibe as condições ativas e os efeitos na **Avaliação do coach** e antes de salvar/regenerar; falha nessa leitura não impede salvar/avaliar a **Meta**.
- [ ] **CA2** · Com `benchmarkDispensed` verdadeiro, `/goal` não exige nem valida localmente o dia da **Sessão de benchmark**, omite/ignora `benchmarkDate` no payload e mostra o aviso de que o **Plano** será conservador direto sem a sessão; sem a exceção (incluindo abaixo de 12 anos), mantém exatamente a validação e o fluxo da `F08`; erro do servidor em pt-BR e preservação dos campos preenchidos continuam.
- [ ] **CA3** · `/training-plan` consulta condições sem bloquear e mostra condições/efeitos ativos e, quando houver **Plano** e `benchmarkDispensed`, o aviso da exceção; o diálogo "Regerar plano" dispensa o dia e envia `benchmarkDate` ausente/ignorado com `benchmarkDispensed` e mantém a exigência/validação da `F08` sem a exceção; falha na leitura de condições não impede o **Plano** de carregar.
- [ ] **CA4** · `calibration-card` exibe a restrição em pt-BR quando `content.changes.restriction` existe e não muda quando o campo está ausente/nulo; `types.ts` tipa `CalibrationContent.changes.restriction` e inclui `CONDITION_CAP` em `CoachRejectionCode`; a rejeição de proposta com `CONDITION_CAP` aparece com a mensagem em pt-BR no mecanismo existente do chat/Balanço; nenhum componente novo em `ui`, página, item de sidebar, Server Action, WebSocket, SSE ou runner é criado.
- [ ] **CA5** · `npx tsc --noEmit` passa; o roteiro manual da spec §8.3 passos 4–11 é executado e registra o resultado esperado (condições/efeitos em Meta e Plano, exceção sem benchmark, metabólica mantém benchmark, aviso de ajuste, diff de restrição na calibração, `CONDITION_CAP`); HLD/LLD são atualizados com o as-built.
