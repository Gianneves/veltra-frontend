# Roteiro manual — F06-T06

> Registro da revisão humana dos complementos previstos no plano (spec §8.3, passos 8 e 10). O
> roteiro recorta o que é desta tarefa. Ambiente: frontend e backend locais com um atleta em relato
> `self_care`, plano da semana do relato com volume-base e duas semanas seguintes com volume acima
> da base (uma delas com longão/qualidade cujos pisos impedem chegar exatamente à base) e uma
> segunda conta.

## CA3 — card mostra o volume antes/depois quando os pisos limitam o corte

1. Em `/coach/chat`, com o relato leve, gerar uma proposta de congelamento para uma semana futura cuja
   soma dos pisos fique acima do volume-base.
   - Esperado: o card aparece como **Proposta de congelamento da progressão**, com a cópia de que as
     duas semanas seguintes ficam limitadas ao volume da semana do relato sem apagar sessões, uma
     linha por semana com a data em pt-BR e o volume antes `→` depois **do servidor**, já com os
     pisos, e o motivo; não há botão `Descartar` (é decisão persistida do relato).
2. Clicar em **Aplicar mudança**.
   - Esperado: a chamada a
     `POST /health-guidance/reports/:reportId/proposals/:proposalKey/decision` responde `200`, o
     card fica `applied` e o relato continua em `guidance` com a decisão `applied` de
     `kind = progression_freeze` no histórico.
3. Abrir `/training-plan` na semana congelada.
   - Esperado: o total planejado da semana (`plannedWeeklyKm`) e as distâncias finais das sessões
     refletem o volume final exibido no card, sem sessão apagada e respeitando os pisos; a semana
     abaixo da base não é reduzida.

## CA5 — selo do congelamento e escopo

1. Em `/training-plan`, expandir a semana com `frozenAt`.
   - Esperado: o selo **Progressão congelada** aparece com o motivo de `frozenReason` visível; dia,
     tipo, pace, notas e conclusão das sessões continuam como estavam; a semana atual e as passadas
     não mudam e não ganham selo.
2. Recarregar `/coach/chat`.
   - Esperado: o card do congelamento aparece `applied`, sem botões de ação, e a decisão persiste.
3. Entrar com a outra conta e abrir `/training-plan`.
   - Esperado: o plano da outra conta não tem o selo nem os volumes congelados; nada do relato ou da
     decisão aparece.

## Resultado

- Verificação completa: passa (`npx eslint` nos arquivos TS alterados do backend sem erros, `npm run
  build`, `npx jest` com 31 suítes/403 testes ignorando as 3 suítes de DI conhecidas, e `npx tsc
  --noEmit` no frontend).
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
