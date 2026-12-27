# 02: Textos do atleta no frontend

**Status:** pendente

**Objetivo:** exibir em linguagem de teste de 3 km os textos das telas de criação, edição e regeneração da **Meta**, do **Plano**, dos estados de espera, falha e retry e da **Calibração do plano**, incluindo o botão "Salvar Meta" e os avisos específicos para atleta abaixo de 12 anos, sem criar página, componente, fluxo ou runner de testes novo.

**Escopo:** entram o rótulo de `typeLabels.benchmark` em `lib/training-display.ts`, as mensagens de `validateBenchmarkDateInput` em `lib/format.ts`, os textos de `goal/page.tsx` e `training-plan/page.tsx`, o texto e o item de evidência insuficiente de `calibration-card.tsx` e o roteiro manual. Ficam de fora backend (01), dashboard e proposal-card além da herança do rótulo/notas, chat, notificações, qualquer mudança de regra, contrato, API, tipos ou página nova.

**Bloqueada por:** 01 — Textos do atleta no backend.

**Decisões consumidas de outras tarefas:** 01 — Textos do atleta no backend: textos de referência do PRD §5 aplicados às mensagens e notas fixas, fallback adulto e de menor de 12 anos, limpeza da nota de repetição nova/anterior e preservação dos termos canônicos em código/API/documentos.

**LLD de origem:** §8.16 — Calibração do plano; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §18 — Verificação, scripts e testes.

**LLD a atualizar:** §17.5 — Design system (rótulo "Teste de 3 km"); §17.6 — Páginas e dados (textos de `/goal`, `/training-plan` e `calibration-card` e estados de menor de 12 anos); §20 — Lacunas e cuidados conhecidos (limitação de textos legados e sem runner de frontend e remover os marcadores `(F10, planejado)` do escopo do frontend); HLD §5.1, §6.13 e §11; `docs/design-system.md` (rótulo de `benchmark` em `training-display.ts`).

## Critérios de aceite

- [ ] **CA1** · `/goal` exibe "Dia do teste de 3 km" (com asterisco para idade ≥ 12 e sem asterisco abaixo de 12), a explicação completa do teste para ≥ 12 ou o aviso de idade abaixo de 12, o resumo com "Dia do teste de 3 km" e "O teste de 3 km será criado antes do Plano" (ou o aviso de menor), o botão "Salvar Meta" na criação (edição mantém "Salvar Alterações") e valida o dia com mensagens em pt-BR que usam "teste de 3 km"; não aparece "Sessão de benchmark", "Benchmark de 3 km" nem "parear".
- [ ] **CA2** · Na **Avaliação do coach** de `/goal`, o aviso de coach indisponível usa o texto de referência adulto ("O coach está indisponível agora. As verificações de segurança foram aplicadas e você pode salvar normalmente. O Plano só será gerado depois do teste de 3 km.") e, abaixo de 12 anos, a variante com "Como sua idade não permite o teste de 3 km, seu Plano será gerado com a base conservadora da sua faixa de idade."; as evidências usam "Teste de 3 km declarado"/"Teste de 3 km verificado" e a origem `benchmark` usa "Teste de 3 km verificado"; "Tentar novamente" continua repetindo a avaliação sem bloquear o salvar e as escolhas conservador/manter ficam iguais.
- [ ] **CA3** · No cartão da Meta, os rótulos passam a "Dia do teste de 3 km" (data) e "Tempo do teste de 3 km" (tempo); o estado `pending_benchmark` mostra "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida." e o aviso de repetição (`benchmarkRetryAt`) mostra "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano.".
- [ ] **CA4** · `/training-plan` usa "Teste de 3 km" no selo/lista da sessão, "Plano aguardando o teste de 3 km" e o corpo de espera em `pending_benchmark`, "Erro ao gerar seu teste de 3 km" e o corpo de referência em `benchmark_failed` (inclusive no erro de fallback do retry), mantém o texto de referência de `plan_failed`, o diálogo "Regerar plano" com descrição, rótulo e explicação de teste de 3 km (e aviso de menor), e a lista de candidatos vazia com "Nenhuma corrida feita depois da geração do teste de 3 km para vincular."; Dashboard e proposal-card herdam o rótulo via `training-display.ts`.
- [ ] **CA5** · `calibration-card.tsx` usa "teste de 3 km" no texto de evidência insuficiente legado e "Teste de 3 km não concluído." no item, mantendo inalterada a mensagem do Plano novo e as regras de `missingEvidence`; `typeLabels.benchmark` é "Teste de 3 km" e as mensagens de `validateBenchmarkDateInput` usam "teste de 3 km".
- [ ] **CA6** · `npx tsc --noEmit` passa no frontend, sem runner de testes nem dependência nova; o roteiro manual da spec §8.3 é executado e registra os resultados esperados nos estados de espera, falha, retry, indisponibilidade do coach, menor de 12 anos, Calibração e planos/dados legados; os documentos do escopo são atualizados com o as-built e sem os marcadores `(F10, planejado)` do frontend.
