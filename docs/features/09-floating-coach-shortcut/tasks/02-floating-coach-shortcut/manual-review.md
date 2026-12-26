# Roteiro manual — F09-T02

> Registro da revisão humana dos critérios que não têm ponto de teste automatizado. O roteiro é o
> da [spec §8.3](../../spec.md), passos 1–10, incluindo o erro simulado da rota de novidade.
> Ambiente: frontend e backend locais, com um atleta que tenha histórico existente (Balanços/Insights
> concluídos) e outra conta para conferir o escopo por usuário.

## CA1/CA2/CA3 — avatar, posição e rótulos

1. Fazer login em uma conta com histórico existente e abrir o produto.
   - Esperado: o avatar do coach aparece fixo no canto inferior direito, sem indicador; em
     `/coach/chat` e `/login` o atalho não aparece.
2. Rolar uma página longa e usar ações no canto inferior do conteúdo.
   - Esperado: o avatar não cobre nem bloqueia os botões (folga inferior no `<main>`); o clique leva
     para `/coach/chat` com e sem indicador, mantendo conversa, histórico e propostas.
3. Inspecionar o avatar com leitor de tela/inspeção.
   - Esperado: rótulo "Falar com o coach"; com novidade, um único ponto `primary` sem contagem e
     texto acessível "O coach tem uma novidade para você.".

## CA4/CA5 — marcação de visto e indicador único

4. Gerar um Balanço semanal novo/atualizado (pedir balanço ou concluir a âncora) sem abrir a semana
   expandida.
   - Esperado: o indicador aparece no avatar; abrir o cartão-resumo do Dashboard não o apaga.
5. Expandir a semana do Plano e ver a leitura.
   - Esperado: o `weekly-review-card` chama `POST /coach/updates/seen` com
     `{ kind: "weekly_review", contentId }` e o indicador apaga quando não há outro conteúdo novo.
6. Alterar um Balanço já visto (nova atualização com texto/métrica/nota diferente) e ver a semana
   expandida.
   - Esperado: o indicador volta enquanto não visto; reabrir sem mudança real não o reacende.
7. Concluir a geração de um Insight novo com conteúdo.
   - Esperado: o indicador aparece; abrir o detalhe da corrida ou o feed com o conteúdo exibido
     chama `POST /coach/updates/seen` com `{ kind: "insight", contentId }` (o feed em uma única
     chamada com todos os itens retornados com conteúdo) e o indicador daquele Insight apaga.
   - Esperado: Insight pendente ou com falha sem conteúdo não acende nem é marcado.
8. Ter simultaneamente um Balanço novo e Insights novos.
   - Esperado: um único ponto no avatar, sem contagem; ver um conteúdo mantém o indicador enquanto o
     outro não for visto; ver o último apaga; gerar outro conteúdo novo reacende.
9. Clicar no avatar e abrir o chat com o indicador aceso.
   - Esperado: o indicador permanece; o chat funciona como antes.
10. Com duas contas, gerar conteúdo na outra conta.
    - Esperado: o indicador desta conta não acende e o conteúdo não é marcado por ela.

## CA3/CA1 — erro simulado e recuperação

11. Bloquear a requisição `GET /coach/updates` no navegador (ex.: Network › bloqueio ou resposta de
    erro) e navegar/recarregar.
    - Esperado: o avatar continua visível e navegável, sem indicador incorreto; a página segue
      utilizável; a falha não mostra mensagem nova nem bloqueia o conteúdo.
12. Registrar/garantir um erro na rota de marcação (`POST /coach/updates/seen`) ao ver um conteúdo.
    - Esperado: o conteúdo exibido permanece, a tela não bloqueia e o próximo foco/navegação
      reconsulta a novidade.
13. Liberar a rota e focar a janela ou navegar.
    - Esperado: o próximo `GET /coach/updates` atualiza o indicador conforme o servidor.

## CA5 — não interferência

14. Conferir Alertas de saúde e de orientação nos mesmos lugares e o comportamento do chat
    (conversa, histórico e propostas).
    - Esperado: inalterados; nenhuma notificação fora do produto é disparada.

## Resultado

- `npx tsc --noEmit` no frontend: passa (executado na implementação).
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
