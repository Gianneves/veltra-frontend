# Roteiro manual — F06-T03

> Registro da revisão humana dos critérios que não têm ponto de teste automatizado. O roteiro deriva
> da [spec §8.3](../../spec.md), passos 4 e 10. Ambiente: frontend e backend locais, com um atleta
> que tenha um fio do coach anterior à F06 (propostas sem `kind`/`reportId`) e um relato leve novo.

## CA6 — proposta antiga continua com aplicar/descartar local

1. Abrir `/coach/chat` com o atleta cuja conversa tem propostas geradas antes da F06.
2. Em um cartão antigo (sem `kind`/`reportId`), clicar em **Aplicar mudança**.
   - Esperado: a sessão muda no `/training-plan` (aplicação pelo `PUT` da sessão), o cartão fica
     `applied` e nenhuma chamada a `POST /health-guidance/reports/:reportId/proposals/:proposalKey/decision`
     é feita (conferir na aba Network).
3. Em outro cartão antigo, clicar em **Descartar**.
   - Esperado: o cartão mostra “Proposta descartada.”, o plano não muda e nenhuma chamada à rota de
     decisão é feita.
4. Recarregar a conversa.
   - Esperado: o cartão antigo não mostra rejeição persistida nem estado `rejected`; o
     `Descartar` volta ao estado inicial (é local).

## Complemento do CA2 — recusa de regra no card do relato

1. Em um relato leve, gerar uma proposta de redução de volume e editar o plano em outra aba para
   ocupar o dia de destino (ou usar um perfil cuja idade não permita a distância).
2. Aplicar a proposta no chat.
   - Esperado: o cartão mostra a mensagem em pt-BR do servidor (`DAY_COLLISION`, `AGE_POLICY`), o
     plano permanece como estava e, ao recarregar, a proposta continua pendente (nenhuma decisão
     gravada).

## Complemento do CA4 — decisões ao reabrir

1. Aplicar uma proposta e rejeitar outra com motivo, no mesmo relato.
2. Recarregar a conversa e abrir de novo.
   - Esperado: os dois cartões aparecem com `applied` e `rejected` (o motivo do atleta no rejeitado),
     sem botões de ação; a mensagem seguinte do coach não apaga as decisões.

## Resultado

- `npx tsc --noEmit` no frontend: passa (executado na implementação).
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
