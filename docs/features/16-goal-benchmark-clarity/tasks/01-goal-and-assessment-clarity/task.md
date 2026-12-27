# 01: Meta e Avaliação com linguagem de teste de 3 km

**Status:** em andamento

**Objetivo:** fazer a criação, a edição e a exibição da Meta no `/goal` e a Avaliação do coach falarem em teste de 3 km, deixando claro que o Plano só será gerado depois de concluir e enviar a corrida, que o botão apenas salva a Meta e que, com o coach indisponível, as verificações de segurança foram aplicadas sem prometer Plano conservador agora (e sem prometer teste abaixo de 12 anos).

**Escopo:** entram os textos do formulário e do resumo do `/goal` (label, explicação do campo, exceção de idade, botão "Salvar Meta"), os rótulos de evidência da Avaliação do coach, os textos das mensagens de validação do dia no frontend e no backend, o resumo de fallback do coach no backend com variante por idade, o aviso de coach indisponível, a exibição da Meta salva (data do teste, aviso de espera, resultado verificado/declarado e orientação de repetição) e os specs existentes de `goal-assessment` e `goals.service`. Ficam de fora os textos do `/training-plan`, o rótulo do tipo de sessão, o cartão de Calibração e `BENCHMARK_RETRY_NOTE` (02).

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**LLD de origem:** §2 — Convenções transversais; §8.15 — Sessão de benchmark; §8.17 — Ciclo de benchmark antes do Plano; §9 — Goals; §17.3 — Client HTTP; §17.6 — Páginas e dados.

**LLD a atualizar:** §8.17 — Ciclo de benchmark antes do Plano (mensagem de `INVALID_BENCHMARK_DATE`); §9 — Goals (fallback por idade); §17.6 — Páginas e dados (partes de `/goal`, evidências e exibição da Meta); remover os marcadores `(F16, planejado)` dessas partes.

## Critérios de aceite

- [ ] **CA1** · O formulário de `/goal` usa "Dia do teste de 3 km" com asterisco para 12 anos ou mais e opcional abaixo de 12, com a explicação de referência do PRD §5 (aquecimento, 3 km fortes, desaquecimento, tempo define os paces e Plano gerado depois de concluir e enviar a corrida); a exceção abaixo de 12 anos usa "teste de 3 km" e mantém a mensagem de Plano conservador direto no resumo.
- [ ] **CA2** · O botão de criação diz "Salvar Meta" (edição mantém "Salvar Alterações") e o resumo usa "Teste de 3 km" e a ordem de que o teste será criado antes do Plano.
- [ ] **CA3** · As mensagens de validação do dia no frontend (`lib/format.ts`) e no backend (`INVALID_BENCHMARK_DATE`) citam "teste de 3 km" e mantêm as mesmas regras e códigos de antes, sem criar/gravar nada em recusa.
- [ ] **CA4** · Na Avaliação do coach, as verificações e escolhas não mudam; os rótulos de evidência usam "Teste de 3 km verificado/declarado" (e a origem `benchmark` dos Melhores tempos recentes usa a mesma linguagem); com o coach indisponível, o resumo de fallback e o aviso dizem que as verificações de segurança foram aplicadas, que a Meta pode ser salva normalmente e que o Plano só será gerado depois do teste de 3 km, sem prometer Plano conservador naquele momento; "Tentar novamente" continua disponível.
- [ ] **CA5** · Abaixo de 12 anos, o resumo de fallback e o aviso de coach indisponível não prometem o teste de 3 km: avisam que a idade não permite o teste e que o Plano conservador será gerado direto; `GoalsService.assess` escolhe a variante pela idade do atleta.
- [ ] **CA6** · A Meta salva exibe "Teste de 3 km" na data, no aviso de espera (texto de referência "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar essa corrida."), no resultado ("verificado em" / "declarado") e na orientação de repetição ("Não encontrei o trecho de 3 km na sua corrida. Registre a volta de 3 km e repita o teste de 3 km para eu gerar seu Plano.").
- [ ] **CA7** · Os specs existentes `goal-assessment.spec.ts` e `goals.service.spec.ts` cobrem os textos de fallback por idade e a mensagem de `INVALID_BENCHMARK_DATE` sem alterar regras; `npx jest <specs tocados>`, `npx eslint <arquivos alterados>`, `npm run build` no backend e `npx tsc --noEmit` no frontend passam.
- [ ] **CA8** · Abaixo de 12 anos, a Meta salva em `/goal` com `benchmarkBeforePlan = true` e `status = active` exibe "Como sua idade não permite o teste de 3 km, seu Plano foi gerado com a base conservadora da sua faixa de idade." no cartão "Detalhes da Meta", usando a idade da `getHealthPolicy`; enquanto carrega, se a consulta falhar/`age` for nula, ou em `plan_failed`, a mensagem não aparece.
