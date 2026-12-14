# Roteiro manual — F06-T04

> Registro da revisão humana do complemento de teste previsto no plano. O roteiro deriva da
> [spec §8.3](../../spec.md), passo 5, recortando o que é desta tarefa (antes da pergunta de
> acompanhamento da T05). Ambiente: frontend e backend locais com um atleta em relato `self_care` e
> um dia de descanso futuro no plano atual ou na semana seguinte.

## CA1 — cartão e aplicação da sessão de retorno

1. Em `/coach/chat`, com um relato leve, gerar uma proposta de sessão de retorno.
   - Esperado: o cartão aparece como **Proposta de sessão de retorno** e mostra, antes de aplicar,
     o dia do descanso escolhido, tipo (`Descanso` → `Recuperação`), distância (`3 km`), pace de
     recuperação, a nota curta e o motivo declarado pelo modelo; o cartão não traz botão
     `Descartar` (é decisão persistida do relato).
2. Clicar em **Aplicar mudança**.
   - Esperado: a chamada a
     `POST /health-guidance/reports/:reportId/proposals/:proposalKey/decision` responde `200`, o
     cartão fica `applied` e o relato passa a `awaiting_return` com `returnSessionId` preenchido.
3. Abrir `/training-plan` na semana do descanso escolhido.
   - Esperado: a sessão do mesmo dia aparece como `recovery` de 3 km com o pace calculado e a nota
     `Sessão de retorno: corra leve para sentir como o corpo responde antes de retomar o plano.`;
     as outras sessões da semana continuam iguais.

## Resultado

- `npx tsc --noEmit` no frontend: passa (executado na implementação).
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
