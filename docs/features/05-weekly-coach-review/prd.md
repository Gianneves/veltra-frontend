# PRD — Weekly coach review

> **Status:** rascunho
> **Funcionalidade:** `F05`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md)

---

## 1. Problema e objetivo

O atleta termina a semana e encontra os números do **Analytics semanal**, um **insight** por corrida
e o chat do **coach** — mas nada que junte as três coisas numa leitura só: cumpri o que foi
proposto? O plano está no ritmo certo? As próximas semanas deveriam mudar? Hoje essa resposta só
existe se ele souber o que perguntar no chat, e a decisão de aumentar, manter ou baixar o volume
fica sem base explícita.

O objetivo é que o coach feche cada **semana do plano** com um **balanço semanal**: o que foi
planejado contra o que foi realizado, o que funcionou e o que precisa melhorar para chegar à
**meta**, e — quando fizer sentido — **propostas** concretas de ajuste nas semanas seguintes. O
balanço nasce quando o **longão** da semana é concluído — ou a prova, quando não há longão —,
acompanha o resto da semana e fica final no fim do domingo. A decisão continua sendo do atleta, que
aplica ou rejeita cada mudança; nenhuma sessão muda sem esse aceite.

O balanço complementa, e não substitui, o **Analytics semanal** (os números da semana), o **insight**
por corrida (a leitura de cada atividade) e o chat (a conversa livre). Ele mora na semana do plano, e
o dashboard aponta para o mais recente — descoberta, não uma segunda cópia do conteúdo.

O balanço só existe enquanto a **Semana do plano** pertence ao **Plano vigente**. Uma semana fora do
plano não aparece na aba de plano, não exibe balanço e não dispara geração; excluir a **Meta** encerra
o plano inteiro — inclusive as semanas já passadas — e, com ele, os balanços, propostas e decisões
daquelas semanas, sem deixar semanas órfãs. O **Plano vigente** é o da **Meta** ativa mais recente;
planos sem meta ou de metas antigas ficam fora.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta" | O balanço nasce do coach e suas propostas seguem a mesma negociação: o atleta aplica ou rejeita cada mudança. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta" | O balanço é mais uma forma de o coach propor; nenhuma sessão muda sem o aceite do atleta, e a decisão fica registrada. |
| Escopo › "Analytics da semana atual, conquistas, melhores tempos e previsões" | O balanço usa os números da semana como base da leitura e só cita conquista verificável produzida nela; não cria outra contagem nem conquista nova. |
| Escopo › "Meta, plano de treino, sessões e edição de sessão" | Os ajustes propostos alteram sessões das semanas seguintes, com as mesmas regras de edição do plano. |
| Escopo › "Políticas de saúde por idade e alertas de segurança" | As propostas do balanço respeitam os limites da idade, mesmo quando o atleta pede mais. |
| Métricas › "Aderência semanal" | O balanço mostra a aderência da semana em linguagem de treino; a meta numérica continua no product brief. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | Semana sem atividade, semana sem plano e falha do coach têm estado tratado em pt-BR. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | O balanço, a proposta e a rejeição só alcançam o plano do próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do product brief.

---

## 3. Fluxos

1. **Nascer com o longão.** Quando a sessão de longão da semana é concluída, o balanço daquela
   semana aparece na semana do plano, sem o atleta pedir, com a leitura do que já foi feito. O
   dashboard aponta para o balanço mais recente e abre a semana dele.
2. **Acompanhar até domingo.** Conforme as outras atividades da semana chegam, o balanço é
   atualizado; no fim do domingo ele fica final. Enquanto isso, é identificado como parcial.
3. **Sem longão.** Na semana da prova, a prova ocupa o lugar do longão e o balanço nasce na
   conclusão dela. Se nem longão nem prova forem concluídos, o balanço nasce no fim do domingo e
   diz o que faltou.
4. **Pedir o balanço.** A qualquer momento da semana, inclusive antes do longão, o atleta pede o
   balanço. O mesmo balanço é atualizado, sem criar uma segunda versão, e o que ainda falta não é
   tratado como perdido.
5. **Entender a semana.** O balanço mostra **volume planejado** contra volume realizado, **longão** e
   **qualidade** cumpridos, omitidos ou trocados, e o pace das atividades contra o proposto, sempre
   na mesma semana do plano, de segunda a domingo.
6. **Ler a leitura.** O coach escreve, em pt-BR, o que foi bem, o que melhorar e como isso se liga à
   meta; quando o atleta cumpre ou supera o proposto, o balanço reconhece o feito e, se a semana
   produziu um melhor tempo ou cruzou um troféu, cita a conquista.
7. **Revisar as próximas semanas.** Se os dados da semana pedem outro rumo, o balanço traz
   propostas concretas para as semanas seguintes: aumentar, manter ou baixar o volume, trocar o tipo
   de uma sessão ou mudar o dia de uma sessão.
8. **Aplicar uma proposta.** O atleta abre uma proposta, vê o que muda em distância, pace, dia ou
   tipo da sessão e aplica. A mudança passa a valer nas semanas seguintes do plano.
9. **Rejeitar uma proposta.** O atleta recusa uma proposta. Ela fica registrada como rejeição, com o
   motivo, e o plano continua exatamente como estava.
10. **Proposta que não pode ser aplicada.** Se a mudança deixou de caber — o dia já está ocupado, o
    limite da idade seria passado ou a sessão não existe mais —, o atleta vê o motivo em pt-BR e
    nada muda.
11. **Semana sem corrida.** O atleta vê o balanço mesmo numa semana sem nenhuma atividade
    registrada: o coach diz que não houve corrida registrada, o que isso significa para a meta e o
    que fazer na semana seguinte, sem mudar o plano sozinho.
12. **Semana sem plano.** Se a semana não pertence ao **Plano** vigente, não há balanço: a semana não
    aparece na lista do plano, o cartão não é exibido e nenhuma geração é disparada. Quando a tela
    precisa representar a semana atual sem plano, ela mostra o estado vazio e o caminho para criar ou
    gerar o plano. Vale também depois da data da meta enquanto não houver novo plano.
13. **Atividade depois do fim do domingo.** Uma atividade que chega atrasada aparece nos números
    daquela semana com uma nota; a leitura e as decisões já tomadas não são reescritas.
14. **Reler um balanço antigo.** O atleta volta a uma semana passada e encontra o balanço que
    recebeu, com as propostas e o que ele decidiu em cada uma.
15. **Coach indisponível.** Se o balanço não puder ser gerado, o atleta vê o erro em pt-BR, pode
    pedir de novo e continua com acesso à semana e ao plano.
16. **Meta excluída.** Quando o atleta exclui a **Meta**, o **Plano** associado e todas as suas
    **Semanas do plano** são removidos, inclusive as passadas. Os balanços dessas semanas, com
    propostas e decisões, deixam de existir, a aba de plano não mostra semanas órfãs e nenhuma
    geração de balanço é tentada para elas.

---

## 4. Histórias de usuário

- Como atleta, quero receber o balanço quando o longão da semana é concluído, para ter retorno sem
  precisar perguntar e sem esperar a tela.
- Como atleta, quero que o balanço acompanhe a semana até domingo, para ele refletir o que realmente
  aconteceu e não só o que já tinha acontecido no dia do longão.
- Como atleta, quero pedir o balanço antes do longão, para corrigir o rumo antes que a semana
  termine.
- Como atleta, quero ver planejado e realizado lado a lado, para entender minha aderência e meu
  volume naquela semana.
- Como atleta, quero ler o que foi bem e o que melhorar, ligado à minha meta, para saber no que
  focar.
- Como atleta, quero que o coach reconheça quando eu cumpro ou supero o proposto, para manter a
  motivação.
- Como atleta, quero receber propostas de ajuste para as próximas semanas quando meus dados mostram
  que o plano precisa mudar, para o plano acompanhar minha evolução real.
- Como atleta, quero aplicar ou rejeitar cada proposta, para nenhuma sessão mudar sem minha decisão.
- Como atleta, quero que as propostas respeitem os limites da minha idade, para não receber sessões
  inseguras mesmo quando eu pedir mais.
- Como atleta, quero um atalho no dashboard para o balanço mais recente, para não precisar procurar
  a semana passada.
- Como atleta, quero encontrar os balanços de semanas passadas, para entender minha evolução e o que
  já decidi.
- Como atleta, quero que uma atividade atrasada não desfaça uma decisão que já tomei, para o
  histórico continuar confiável.
- Como atleta, quero que uma semana fora do meu plano não exiba balanço nem tente gerar um, para não
  encontrar erro numa semana que não faz parte do meu plano.
- Como atleta, quero que excluir a minha meta remova o plano e os balanços daquele plano, para não
  sobrar semana antiga órfã na aba de plano.

---

## 5. Critérios de aceite

1. A pessoa conclui o longão da semana e o balanço daquela semana aparece na semana do plano, sem
   ela pedir.
2. Depois de nascer e enquanto a semana não termina, o balanço é atualizado a cada atividade que
   chega e a cada pedido, identificado como parcial; no fim do domingo ele fica final.
3. Se o longão não é concluído, o balanço aparece no fim do domingo e diz que ele não foi feito.
4. Na semana da prova, o balanço aparece quando a prova é concluída e finaliza no domingo.
5. A pessoa pede o balanço antes do longão e recebe a leitura do que já foi cumprido e do que ainda
   falta, sem tratar o que falta como perdido; o pedido atualiza o mesmo balanço.
6. O balanço compara as sessões e as atividades da mesma semana do plano, de segunda a domingo, sem
   contar atividade de outra semana.
7. O balanço mostra volume planejado e volume realizado, longão e qualidade cumpridos, omitidos ou
   trocados, e o pace realizado contra o proposto.
8. O balanço traz a leitura em pt-BR com o que foi bem, o que melhorar e a relação com a meta.
9. Quando a pessoa cumpre ou supera o proposto, o balanço reconhece o feito; quando a semana produz
   um melhor tempo ou cruza um troféu, ele cita a conquista, sem criar uma conquista nova.
10. O balanço traz propostas para as semanas seguintes, nunca para a semana avaliada nem para
    semanas passadas, com até cinco propostas, e cada uma mostra o que muda em distância, pace, dia
    ou tipo da sessão.
11. Nenhuma sessão muda de distância, pace, dia, tipo ou conclusão até a pessoa aplicar a proposta.
12. A pessoa aplica uma proposta e a mudança aparece nas semanas seguintes; se a proposta violar o
    dia único ou a política de idade, ela vê o motivo em pt-BR e nada muda.
13. A pessoa rejeita uma proposta e a rejeição fica registrada com o motivo, com o plano intacto.
14. Uma semana sem atividade registrada recebe balanço que diz que não houve corrida registrada e o
    que isso significa para a meta, sem alterar o plano.
15. Uma semana coberta por um plano, mas sem sessões de corrida, recebe balanço que diz que não
    havia o que comparar, sem inventar aderência.
16. Uma semana que não pertence ao plano vigente não aparece na lista do plano, não exibe cartão de
    balanço e não dispara geração nem erro; quando a semana atual não tem plano, a pessoa vê o estado
    vazio com o caminho para criar ou gerar o plano, inclusive depois da data da meta enquanto não
    houver novo plano.
17. A atividade que chega depois do fim do domingo aparece nos números daquela semana com uma nota;
    a leitura e as decisões já tomadas não são reescritas.
18. O balanço de uma semana passada continua acessível, com as propostas e o que a pessoa decidiu em
    cada uma.
19. Nenhuma pessoa vê o balanço, a proposta ou a rejeição de outra.
20. Se o balanço não puder ser gerado, a pessoa vê o erro em pt-BR e pode pedir de novo.
21. A pessoa encontra o balanço na semana do plano e, no dashboard, um atalho para o balanço mais
    recente que abre aquela semana.
22. Quando a pessoa exclui a meta, o plano associado e todas as suas semanas, inclusive as passadas,
    são removidos da tela; nenhum balanço, proposta ou decisão dessas semanas fica acessível e
    nenhuma geração é tentada para elas.

---

## 6. Fora de escopo

- **Treinador humano, painel administrativo e compartilhamento do balanço com terceiros** — fora do
  [product brief](../../product-brief.md); o balanço é do atleta e lido por ele.
- **Alteração automática do plano** — o coach só propõe; nenhuma sessão muda sem a ação do atleta
  (ver [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md) e o invariante da IA no
  [HLD](../../hld.md)).
- **Marcar sessão como concluída manualmente** — a conclusão continua vindo do pareamento com uma
  atividade. Corrida sem Strava não entra no balanço; a semana ainda recebe o balanço de domingo, que
  diz que não houve corrida registrada. A marcação manual é funcionalidade própria.
- **Forçar o longão a ser o último dia da semana ou mudar a geração do plano** — o balanço nasce
  com o longão onde ele estiver e usa a prova quando não há longão; a geração continua como está
  (ver [ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md)).
- **Criar conquista semanal ou recalcular conquistas** — o balanço só cita o que a semana produziu
  de verificável; a fonte continua sendo Conquistas.
- **Proposta para a semana avaliada ou para semanas passadas** — mudança no meio da semana
  continua no chat; o balanço propõe só para as semanas seguintes.
- **Planilha externa ou upload de dados** — a base é o que o Strava já importa; nenhuma fonte nova
  entra.
- **Notificação fora do produto** (push, e-mail, aplicativo nativo) — o aplicativo mobile está fora
  do escopo do [product brief](../../product-brief.md); o balanço é visto no produto.
- **Criar, trocar ou redefinir a meta e gerar ou regenerar o plano inteiro** — pertencem ao fluxo de
  meta e plano existente; o balanço ajusta as semanas seguintes do plano atual. A exclusão da meta
  encerra o plano e os balanços dele, sem deixar semanas órfãs (fluxo 16, critério 22).
- **Substituir o Analytics semanal, o insight por corrida ou o chat** — os três continuam como
  estão; o balanço é uma leitura a mais.
- **Análise de dados que o produto não coleta** (sono, frequência cardíaca de repouso, nutrição,
  humor) — sem fonte, não há análise.
- **Metas numéricas de aderência e de aceite de proposta** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Indisponibilidade do coach e troca de fornecedor** — tratada pela
  [`F04`](../04-ai-provider-resilience/prd.md).
- **Ajuste de volume automático por política de idade** — já existe na geração do plano; o balanço
  respeita o limite, não redefine a regra.

---

## 7. Dependências

Esta funcionalidade depende da [`F01` — Backend business-rule refactor](../01-backend-business-rule-refactor/prd.md),
já concluída: o balanço lê volume planejado, aderência e pareamento com as mesmas regras que a `F01`
unificou. Não depende de `F02` (Next workout on the server), `F03` (Backend security hardening) nem
`F04` (AI provider resilience); se o coach estiver indisponível antes da `F04`, vale o erro tratado
do critério 20.

A regra de quando o balanço nasce e finaliza está na
[ADR-0004](../../adr/0004-weekly-balance-based-on-long-run.md).

---

## 8. Questões em aberto

- [x] **Semanas órfãs já existentes** — decidido: planos antigos deixados por exclusões de meta feitas
      antes desta revisão ficam apenas ocultos por não pertencerem ao plano vigente; não há limpeza
      única nesta entrega.

Formato exato do texto, armazenamento do balanço, como o atalho do dashboard abre a semana e como a
conquista da semana é verificada são decisões da spec.
