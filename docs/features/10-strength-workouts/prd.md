# PRD — Strength workouts

> **Status:** pronto
> **Funcionalidade:** `F10`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0007](../../adr/0007-strength-workout-is-not-a-session.md)

---

## 1. Problema e objetivo

Hoje o Veltra organiza apenas a corrida. O atleta que também treina força mantém o treino de
academia em caderno ou aplicativo à parte, não vê o treino de força no dia do **Plano** e não tem
no produto o controle de séries, repetições e **Carga** para acompanhar a progressão dos pesos.
Quando ainda não tem **Meta** ou **Plano vigente**, fica sem lugar para registrar o treino de
academia. O coach também não enxerga o que o atleta faz fora da corrida.

O objetivo é dar ao atleta um lugar único para criar, consultar e editar o **Treino de força** de
cada data, com conclusão manual sem Strava. Com **Plano vigente**, o treino aparece no dia do
**Plano** ao lado da **Sessão**, inclusive a **Sessão de descanso**; sem **Plano vigente**, o atleta
continua com a área **Treinos de força**. A página do treino mostra o histórico dos últimos
registros de cada **Exercício** para orientar a progressão manual de carga, séries e repetições. O
coach recebe os treinos no contexto do chat e do **Balanço semanal** e só comenta em texto; nesta
entrega ele não cria, não altera e não propõe **Treino de força**.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta que corre, treina força ou combina os dois registra **Treinos de força** mesmo sem **Meta** ou **Plano vigente**. |
| Proposta de valor › "O treino de força do dia vive junto do plano, com séries, repetições e carga registradas pelo atleta para acompanhar a progressão." | O **Treino de força** aparece no dia do **Plano**, tem página de detalhes editável e mostra o histórico recente de cada exercício para a progressão manual. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | O coach recebe os **Treinos de força** no contexto do chat e do **Balanço semanal** e só comenta em texto; não cria, não altera e não propõe **Treino de força**. |
| Escopo › "Treino de força por data, com exercícios, séries, repetições, carga, conclusão manual, edição e histórico de progressão." | Criação, edição, conclusão manual, cópia entre datas, exclusão, estados e histórico de até três registros por exercício. |
| Escopo › "Treino de força no dia do Plano, ao lado da Sessão, e área própria quando não há Plano vigente." | O treino aparece no dia do **Plano vigente** e também na área **Treinos de força**, acessível sem **Plano vigente**. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta." | O chat e o **Balanço semanal** passam a considerar os **Treinos de força** do atleta, sem mudar a negociação de **Propostas** da corrida. |
| Métricas › "Aderência semanal" | O **Treino de força** em data de uma **Semana do plano** conta na **Aderência semanal** como item planejado e, quando marcado como feito, como item cumprido. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | A área **Treinos de força**, a página do treino e os estados de carregamento, lista vazia, erro e sucesso são tratados em pt-BR. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | **Treinos de força**, exercícios e históricos só alcançam o próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Ver o treino no dia do Plano.** Com **Plano vigente**, o atleta vê em cada dia a **Sessão** e,
   quando existe **Treino de força** naquela data, o treino ao lado com uma ação para abrir os
   detalhes. Um **Treino de força** pode coexistir com qualquer **Sessão**, inclusive a **Sessão de
   descanso**, que continua nunca sendo marcada como concluída.
2. **Abrir sem Plano.** Sem **Plano vigente** — sem **Meta**, entre planos, aguardando **Sessão de
   benchmark** ou com plano pendente —, o atleta entra em **Treinos de força**, vê os treinos
   organizados por data e cria, abre ou edita sem precisar de **Meta**.
3. **Criar o treino.** O atleta escolhe uma data — passada, hoje ou futura —, dá um nome ao treino
   (por exemplo, "Upper 1") e adiciona pelo menos um **Exercício**, cada um com nome livre, séries,
   repetições e **Carga** em kg. Cada data tem no máximo um **Treino de força**; ao escolher uma data
   que já tem treino, o atleta é levado ao treino existente.
4. **Abrir os detalhes.** A página do treino mostra nome, data, situação e a lista de exercícios
   com séries, repetições e carga. Para cada exercício, o atleta vê no máximo os três últimos
   registros concluídos com o mesmo nome exato de exercício — data, séries, repetições e carga — e
   usa essa referência para progredir manualmente.
5. **Editar o treino.** O atleta altera o nome, adiciona ou remove exercícios e ajusta séries,
   repetições e **Carga** antes ou depois de marcar o treino como feito. Um treino salvo mantém pelo
   menos um exercício.
6. **Concluir ou desfazer.** O atleta marca o **Treino de força** como feito manualmente, sem Strava
   e sem pareamento com **Atividade**, e pode desfazer a conclusão. O treino em data de uma **Semana
   do plano** entra na **Aderência semanal** como item planejado e, quando feito, como item
   cumprido; mudar os valores depois de concluído atualiza o histórico.
7. **Copiar de outro dia.** O atleta copia um **Treino de força** existente para outra data, levando
   nome, exercícios, séries, repetições e carga, sem levar a situação de concluído; o treino copiado
   é independente do original.
8. **Excluir o treino.** O atleta exclui um **Treino de força**, planejado ou já marcado como feito,
   depois de confirmar. O treino sai do dia do **Plano** e da área **Treinos de força**; a
   **Aderência semanal** e o histórico dos exercícios passam a considerar o treino excluído como
   ausente.
9. **Conversar com o coach.** No chat e no **Balanço semanal**, o coach considera os **Treinos de
   força** do atleta — data, conclusão, exercícios, séries, repetições e carga — e pode comentá-los
   em texto. O coach não cria, não altera e não propõe **Treino de força**; as **Propostas**
   continuam valendo só para corrida.
10. **O que não muda.** **Analytics semanal**, **Próximo treino**, **Dashboard**, **Volume
    planejado**, **Alerta de saúde**, **Alerta de orientação** e **Política de idade** continuam como
    estão e não consideram **Treino de força**.
11. **Falha ou vazio.** Lista sem treinos e exercícios ainda não registrados têm estado vazio em
    pt-BR; ao carregar, o atleta vê o estado de carregamento; se salvar falhar, vê o erro em pt-BR,
    mantém o que preencheu e pode tentar de novo.
12. **Só o que é meu.** Nenhum **Treino de força**, exercício ou histórico de outra pessoa aparece
    para o atleta, e nenhuma ação dele altera dados de outra pessoa.

---

## 4. Histórias de usuário

- Como atleta, quero registrar o treino de força de uma data com nome próprio, para acompanhar o
  meu treino de academia no Veltra.
- Como atleta, quero adicionar exercícios com séries, repetições e carga, para ter controle do que
  fiz e do que está planejado.
- Como atleta, quero editar exercícios, séries, repetições e carga antes ou depois de concluir o
  treino, para corrigir o que registrei ou ajustar o próximo treino.
- Como atleta, quero ver a carga e as séries da última vez que fiz um exercício, para progredir os
  pesos com referência.
- Como atleta, quero marcar o treino de força como feito sem depender do Strava, para registrar o
  treino de academia que não é corrida.
- Como atleta, quero desfazer a conclusão se marquei por engano, para a situação voltar a
  refletir o que realmente fiz.
- Como atleta, quero ver o treino de força no dia do Plano ao lado da corrida, para saber o que
  tenho naquele dia em um lugar só.
- Como atleta, quero usar o Veltra para o treino de força mesmo sem Meta ou Plano de corrida, para
  registrar o treino de academia independentemente do plano de corrida.
- Como atleta, quero copiar um treino de força para outra data, para repetir a mesma rotina sem
  recadastrar os exercícios.
- Como atleta, quero excluir um treino de força que não faço mais ou registrei por engano, para o
  meu plano, a Aderência e o histórico refletirem só o que é real.
- Como atleta, quero que o treino de força possa dividir o dia com uma Sessão de descanso, para
  treinar força em dia sem corrida.
- Como atleta, quero que o treino de força concluído conte na Aderência semanal, para ver o que
  cumpri na semana.
- Como atleta, quero que o coach conheça meus treinos de força no chat e no Balanço semanal, para
  receber orientação sobre o que registro, sem que ele altere meus treinos sozinho.
- Como atleta, quero que o coach não proponha treino de força nesta entrega, para minhas decisões
  e meus treinos continuarem sob meu controle.
- Como atleta, quero ver os estados de carregamento, vazio e erro em pt-BR, para entender o que
  aconteceu e tentar de novo.
- Como atleta, quero que meus treinos de força e meu histórico fiquem só comigo, para minha saúde e
  minha rotina não aparecerem para outra pessoa.

---

## 5. Critérios de aceite

1. Com **Plano vigente**, cada dia do plano mostra a **Sessão** e, quando existe **Treino de força**
   naquela data, mostra o treino ao lado com uma ação para abrir os detalhes.
2. Um **Treino de força** pode coexistir com uma **Sessão** no mesmo dia, inclusive a **Sessão de
   descanso**; a **Sessão de descanso** continua nunca sendo marcada como concluída.
3. O atleta sem **Plano vigente** — sem **Meta**, entre planos, aguardando **Sessão de benchmark** ou
   com plano pendente — acessa a área **Treinos de força** e cria, vê e edita treinos por data, sem
   precisar de **Meta**.
4. O atleta cria um **Treino de força** com nome, data e pelo menos um **Exercício**; cada exercício
   tem nome livre, número de séries positivo, número de repetições positivo e **Carga** em kg maior
   ou igual a zero; não é possível salvar sem nome ou sem exercício.
5. Cada data tem no máximo um **Treino de força**; ao escolher uma data que já tem treino, o atleta
   é levado ao treino existente em vez de criar outro.
6. O atleta escolhe qualquer data — passada, hoje ou futura — para o **Treino de força**.
7. A página de detalhes mostra nome, data, situação e a lista de exercícios com séries, repetições e
   carga.
8. O atleta adiciona e remove exercícios e altera séries, repetições e carga antes ou depois de
   marcar o treino como feito; um treino salvo mantém pelo menos um exercício.
9. O atleta marca o **Treino de força** como feito manualmente, sem Strava e sem pareamento com
   **Atividade**, e pode desfazer a conclusão.
10. Um **Treino de força** em data de uma **Semana do plano** entra na **Aderência semanal** como
    item planejado e, quando marcado como feito, como item cumprido.
11. Para cada exercício do treino, a página mostra no máximo os três últimos registros concluídos
    com o mesmo nome exato de exercício, com data, séries, repetições e carga; o histórico usa os
    valores atuais dos treinos concluídos.
12. A progressão é manual: o produto não sugere carga, não calcula 1RM e não mostra gráfico nesta
    entrega.
13. O atleta copia um **Treino de força** existente para outra data, com nome, exercícios, séries,
    repetições e carga, sem copiar a situação de concluído; o treino copiado é independente do
    original.
14. No chat e no **Balanço semanal**, o coach considera os **Treinos de força** do atleta — data,
    conclusão, exercícios, séries, repetições e carga — e pode comentá-los em texto.
15. O coach não cria, não altera e não propõe **Treino de força** nesta entrega; as **Propostas**
    continuam valendo só para corrida.
16. **Analytics semanal**, **Próximo treino**, **Dashboard**, **Volume planejado**, **Alerta de
    saúde** e **Política de idade** permanecem como estão e não consideram **Treino de força**.
17. Nenhum **Treino de força**, exercício ou histórico de outra pessoa é exibido, e nenhuma ação do
    atleta altera dados de outra pessoa.
18. As telas de **Treinos de força** tratam carregamento, lista vazia, erro e sucesso em pt-BR; um
    erro ao salvar preserva o que foi preenchido e permite tentar de novo.
19. O atleta exclui um **Treino de força**, planejado ou concluído, depois de confirmar; o treino
    sai do dia do **Plano** e de **Treinos de força**, e a **Aderência semanal** e o histórico dos
    exercícios são recalculados sem ele.

### Textos de referência

Os valores entre chaves não têm conteúdo variável. A spec pode ajustar a redação sem mudar o
sentido.

- **Área**: "Treinos de força"
- **Ação no dia do Plano**: "Ver treino"
- **Criar treino**: "Novo treino de força"
- **Concluir**: "Marcar como feito"
- **Desfazer conclusão**: "Desfazer conclusão"
- **Histórico do exercício**: "Últimos registros"
- **Lista vazia**: "Você ainda não tem treinos de força."
- **Excluir treino**: "Excluir treino de força"
- **Confirmação de exclusão**: "Excluir este treino de força? Ele sai do dia do Plano, da Aderência semanal e do histórico dos exercícios."

---

## 6. Fora de escopo

- **Catálogo de exercícios com busca, cards e imagens** — fica na `F11` do roadmap; nesta entrega o nome do exercício é livre.
- **Volume de corrida e força, alerta de excesso de treino e proposta de treino de força pelo coach** — ficam na `F12` do roadmap; nesta entrega o coach só recebe os treinos no contexto e comenta em texto.
- **Medidas corporais no Perfil do atleta** — ficam na [`F13`](../13-body-measurements/prd.md).
- **Importação de treino de força de aplicativos de academia ou do Strava, pareamento e conclusão automática** — o treino de força não é **Atividade** e só é marcado como feito pelo atleta.
- **Exercícios por tempo, séries com repetições ou cargas diferentes entre si, RPE/RIR, cálculo de 1RM, progressão automática, gráficos, timer de descanso, superséries e drop sets** — ficam para depois; nesta entrega cada exercício tem séries, repetições e carga uniformes.
- **Mais de um treino de força por data, agenda semanal recorrente, biblioteca de rotinas e notificações** — nesta entrega há um treino por data e a repetição acontece por cópia para outra data.
- **Mudar Analytics semanal, Próximo treino, Dashboard, Volume planejado ou aplicar a Política de idade e o Alerta de saúde ao Treino de força** — o escopo da F10 não altera essas regras; qualquer mudança fica para a `F12`.
- **Aplicar mudança no Treino de força pelo coach** — a IA não grava nem altera treino; a decisão é do atleta ([ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)).
- **Notificações fora do produto** (push, e-mail, aplicativo mobile nativo) — fora do [product brief](../../product-brief.md).
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do [product brief](../../product-brief.md).
- **Implementação visual, rotas, contratos, estado e armazenamento** — pertencem à spec, ao [LLD](../../lld.md) e ao [design system](../../design-system.md), seguindo o estilo visual vigente do webapp; o PRD registra o comportamento observável.

---

## 7. Dependências

Esta funcionalidade não depende de outra funcionalidade do roadmap; reaproveita o **Plano**, a
**Sessão**, o chat do coach e o **Balanço semanal** já existentes. No roadmap, `F11` e `F12`
dependem desta; `F12` depende também da [`F05`](../05-weekly-coach-review/prd.md).

---

## 8. Questões em aberto

Nenhuma. A exclusão de **Treino de força** foi fechada: o atleta exclui qualquer treino, planejado
ou concluído, com confirmação, e a **Aderência semanal** e o histórico de exercícios são
recalculados sem ele. As demais decisões estão neste PRD e na
[ADR-0007](../../adr/0007-strength-workout-is-not-a-session.md); o detalhamento de implementação
fica na spec.
