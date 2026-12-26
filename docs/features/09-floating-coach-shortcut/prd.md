# PRD — Floating coach shortcut

> **Status:** rascunho
> **Funcionalidade:** `F09`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)

---

## 1. Problema e objetivo

Hoje o atleta só chega ao coach pela navegação até a tela de chat. Quando o coach produz algo por
conta própria — como um **Balanço semanal** novo ou atualizado ou um **Insight** por corrida
concluído —, o atleta não percebe que há uma leitura nova esperando por ele e precisa lembrar de
voltar à semana do plano, ao feed ou ao detalhe da corrida para descobrir. O caminho até o coach
depende de o atleta procurar, e não de o produto sinalizar que há algo para ler.

O objetivo é dar ao atleta um avatar flutuante na parte baixa das páginas do produto: um clique leva
ao chat do coach de onde ele estiver. Quando o coach tem conteúdo novo para aquele atleta — um
**Balanço semanal** novo ou atualizado, ou um **Insight** por corrida concluído com conteúdo —, o
avatar exibe um único indicador de novidade, sem contagem. O avatar e o indicador não mudam a
conversa, o **Plano**, o **Balanço semanal**, o **Insight** nem o estado de qualquer **Proposta**: o
atleta continua decidindo tudo no lugar de sempre.

O indicador cobre apenas esses dois conteúdos do coach nesta entrega. Respostas e propostas no chat,
a pergunta após a **Sessão de retorno** (`F06`) e a **Calibração do plano** (`F07`) não acionam o
indicador.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta autenticado alcança o coach de qualquer página do produto — exceto a própria tela do chat — e percebe quando há conteúdo novo do coach para ele. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | O atalho só abre a conversa existente; nenhuma **Proposta** é aplicada, aceita ou rejeitada pelo avatar ou pelo indicador. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta" | O avatar leva ao mesmo chat do coach, com o histórico e a negociação de propostas que já existem, sem criar outro canal. |
| Escopo › "Insight por corrida e feed de insights" | O **Insight** por corrida concluído com conteúdo aciona o indicador e só conta como visto quando seu texto aparece no detalhe da corrida ou no feed. |
| Escopo › "Analytics da semana atual, conquistas, melhores tempos e previsões" | O indicador sinaliza quando há um **Balanço semanal** novo ou atualizado, sem recalcular números nem criar conquista. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | O atalho não bloqueia a página; semana sem plano ou sem balanço e Insight pendente ou com falha não geram indicador; falha ao verificar novidade não impede abrir o chat. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | O indicador e o destino do atalho só consideram o conteúdo do próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Encontrar o atalho.** O atleta autenticado navega pelas páginas do produto e vê o avatar
   flutuante na parte baixa da tela. Na tela de login e na própria tela do chat do coach o avatar
   não aparece.
2. **Abrir o coach.** O atleta clica no avatar e é levado ao chat do coach, com o comportamento
   atual de conversa, histórico e propostas. O clique funciona tanto com o indicador quanto sem ele.
3. **Perceber um Balanço semanal novo.** Quando o coach cria, atualiza ou finaliza um **Balanço
   semanal** do atleta — incluindo mudança nas métricas, na leitura, nas propostas ou a nota de
   atividade atrasada —, o avatar exibe o indicador de novidade. Uma mudança no balanço depois de o
   atleta já ter visto a versão anterior volta a acionar o indicador; sem mudança real, ele não
   reacende.
4. **Perceber um Insight novo.** Quando um **Insight** por corrida concluído com conteúdo fica
   disponível para o atleta, o avatar exibe o mesmo indicador. Insight pendente ou com falha não
   aciona o indicador.
5. **Sem novidade.** Quando não há conteúdo novo do coach para o atleta, o avatar continua visível
   sem o indicador. Uma semana sem **Plano** vigente ou sem **Balanço semanal** não aciona o
   indicador.
6. **Vários conteúdos novos.** Se houver mais de um conteúdo novo ao mesmo tempo — por exemplo, um
   **Balanço semanal** atualizado e **Insights** novos —, o atleta vê um único indicador, sem
   contagem e sem distinguir o tipo de conteúdo. O indicador permanece enquanto houver pelo menos um
   conteúdo novo não visto.
7. **Conteúdo que não é meu.** O indicador nunca é acionado por conteúdo de outro atleta e nunca
   revela dado de outra pessoa.
8. **Ler o indicador.** O indicador informa em pt-BR que o coach tem algo novo, sem substituir o
   **Alerta de saúde**, o **Alerta de orientação** nem mostrar o conteúdo antes de o atleta abrir
   onde ele vive.
9. **Voltar ao estado sem novidade.** O indicador de cada conteúdo some quando o atleta acessa o
   conteúdo que o originou: o **Balanço semanal** quando a leitura é exibida na semana expandida do
   **Plano**; o **Insight** quando seu texto aparece no detalhe da corrida ou no feed. Abrir o chat
   pelo avatar não apaga o indicador de conteúdo ainda não visto. Quando o último conteúdo pendente
   é visto, o indicador some; se o coach produzir outro conteúdo novo, ele volta.
10. **Conteúdo anterior ao primeiro acesso.** Conteúdo que já existia antes do primeiro acesso do
    atleta com o atalho não conta como novidade. Só o que for gerado ou atualizado depois desse
    primeiro acesso aciona o indicador — um **Balanço semanal** antigo que muda depois conta como
    atualização nova.
11. **Falha ao saber se há novidade.** Se a verificação de conteúdo novo estiver indisponível, o
    atleta não vê indicador incorreto, a página continua utilizável e o clique no avatar segue
    levando ao chat; os erros do próprio chat continuam tratados como hoje.
12. **Só dentro do produto.** O indicador existe apenas nas páginas do produto. Nenhuma notificação
    é enviada fora dele.

---

## 4. Histórias de usuário

- Como atleta, quero um avatar flutuante nas páginas do produto, para abrir o chat do coach sem
  procurar o caminho na navegação.
- Como atleta, quero clicar no avatar a partir de qualquer página e chegar ao chat do coach, para
  falar com ele sem perder tempo.
- Como atleta, quero ver um indicador no avatar quando o coach tem um **Balanço semanal** novo ou
  atualizado, para saber que há uma leitura esperando por mim.
- Como atleta, quero ver o mesmo indicador quando um **Insight** por corrida concluído fica
  disponível, para não perder a leitura da minha corrida.
- Como atleta, quero que o indicador volte a aparecer quando meu **Balanço semanal** mudar depois de
  eu já ter visto uma versão anterior, para saber que a leitura foi atualizada ou finalizada.
- Como atleta, quero que Insight pendente ou com falha e semana sem **Plano** vigente ou sem balanço
  não acionem o indicador, para ele continuar sendo um sinal confiável.
- Como atleta, quero ver um único indicador sem contagem quando houver mais de um conteúdo novo,
  para o avatar continuar discreto.
- Como atleta, quero que o indicador suma quando eu acessar o conteúdo que o originou — a leitura
  na semana expandida do **Plano** ou o texto do **Insight** no detalhe ou no feed —, para ele não
  repetir algo já visto.
- Como atleta, quero que abrir o chat pelo avatar não apague o indicador de um conteúdo que eu
  ainda não vi, para não perder o sinal de que há uma leitura pendente.
- Como atleta, quero que conteúdo que já existia antes do meu primeiro acesso com o atalho não
  conte como novidade, para o indicador não nascer aceso por conteúdo antigo.
- Como atleta, quero que o atalho continue funcionando mesmo se o indicador não puder ser
  verificado, para não perder o acesso ao coach.
- Como atleta, quero que o indicador só diga respeito ao meu conteúdo, para meu treino e minha
  conversa ficarem só comigo.
- Como atleta, quero que o avatar não cubra o conteúdo da página, para continuar lendo e agindo na
  tela normalmente.
- Como atleta, quero que o avatar não apareça na própria tela do chat, para não apontar para o
  lugar onde eu já estou.

---

## 5. Critérios de aceite

1. O atleta autenticado vê um avatar flutuante na parte baixa das páginas do produto; o avatar não
   aparece na tela de login nem na própria tela do chat do coach.
2. O avatar não impede a leitura nem a interação com o conteúdo e as ações da página.
3. Ao clicar no avatar, com ou sem o indicador, o atleta é levado ao chat do coach, que mantém o
   comportamento atual de conversa, histórico e propostas.
4. Quando um **Balanço semanal** do atleta é criado, atualizado ou finalizado, como mudança nas
   métricas, na leitura, nas propostas, na passagem de parcial para final ou na nota de atividade
   atrasada, o avatar exibe o indicador de novidade; uma versão do balanço sem mudança real não
   reacende o indicador.
5. Quando um **Insight** por corrida concluído com conteúdo fica disponível para o atleta, o avatar
   exibe o indicador; Insight pendente ou com falha não o aciona.
6. Com mais de um conteúdo novo ao mesmo tempo, o indicador é único, não mostra contagem nem tipo e
   permanece enquanto houver pelo menos um conteúdo novo não visto.
7. O indicador do **Balanço semanal** só some quando a leitura é exibida na semana expandida do
   **Plano**; ver apenas o cartão-resumo do Dashboard não o apaga.
8. O indicador do **Insight** só some quando o texto do Insight aparece no detalhe da corrida ou no
   feed de insights.
9. Abrir o chat pelo avatar não apaga o indicador de conteúdo ainda não visto.
10. Quando o último conteúdo novo pendente é visto, o indicador some; se o coach gerar ou atualizar
    outro conteúdo, ele volta a aparecer.
11. Sem conteúdo novo do coach, o avatar aparece sem indicador; semana sem **Plano** vigente ou sem
    **Balanço semanal** não aciona o indicador.
12. Conteúdo que já existia antes do primeiro acesso do atleta com o atalho não aciona o indicador;
    conteúdo gerado ou atualizado depois desse primeiro acesso aciona, inclusive um **Balanço
    semanal** antigo que muda.
13. O indicador não exibe conteúdo de outro atleta e só considera o que pertence ao atleta
    autenticado.
14. O indicador e o atalho não alteram o **Balanço semanal**, o **Insight**, o **Plano**, o estado
    das **Propostas** nem as decisões do atleta.
15. O indicador não substitui o **Alerta de saúde** nem o **Alerta de orientação**, que continuam
    aparecendo nos lugares atuais.
16. Se a verificação de conteúdo novo estiver indisponível, o indicador não é exibido de forma
    incorreta, a página continua utilizável e o clique no avatar segue levando ao chat.
17. O atalho e o indicador usam pt-BR em seus estados de disponibilidade, ausência de novidade,
    novidade e indisponibilidade.
18. Nenhuma notificação é enviada fora das páginas do produto por causa desta funcionalidade.

### Textos de referência

Os textos entre chaves não têm conteúdo variável. A spec pode ajustar a redação sem mudar o
sentido.

- **Rótulo do avatar**: "Falar com o coach"
- **Indicador de novidade**: "O coach tem uma novidade para você."

---

## 6. Fora de escopo

- **Criar outro canal de conversa, mudar histórico, streaming ou negociação de propostas** — tudo
  isso continua no chat existente.
- **Acionar o indicador para outros conteúdos do coach** — respostas e propostas no chat, a
  pergunta após a **Sessão de retorno** (`F06`) e a **Calibração do plano** (`F07`) ficam fora desta
  entrega; o indicador cobre apenas **Balanço semanal** e **Insight** por corrida concluído.
- **Alterar quando o Balanço semanal nasce, atualiza ou finaliza** — a regra continua na
  [`F05`](../05-weekly-coach-review/prd.md).
- **Alterar a geração, o conteúdo ou o estado do Insight por corrida** — a leitura da corrida continua
  como está.
- **Mostrar contagem ou separar o indicador por tipo de conteúdo** — nesta entrega há um único
  indicador de novidade.
- **Central de notificações, caixa de entrada ou histórico de avisos** — esta funcionalidade
  entrega apenas o avatar e seu indicador de novidade.
- **Notificações fora do produto** (push, e-mail, SMS, aplicativo mobile nativo) — fora do
  [product brief](../../product-brief.md); o indicador existe só nas páginas do produto.
- **Mover ou substituir o Alerta de saúde e o Alerta de orientação** — eles continuam nos seus
  lugares e com as suas regras.
- **Aplicar qualquer mudança no Plano automaticamente** — o coach só propõe; a decisão é do atleta
  ([ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md) e o invariante da IA no
  [HLD](../../hld.md)).
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Implementação visual, posição exata, rotas, contratos, estado de leitura e armazenamento** —
  pertencem à spec, ao design system e ao [LLD](../../lld.md); o PRD registra o comportamento
  observável.

---

## 7. Dependências

Esta funcionalidade depende da [`F05` — Weekly coach review](../05-weekly-coach-review/prd.md),
que define a existência, os estados e as atualizações do **Balanço semanal** usados pelo indicador
de novidade. O **Insight** por corrida já existe na base atual, sem funcionalidade própria no
roadmap. Pela dependência da própria `F05`, alcança também a
[`F01`](../01-backend-business-rule-refactor/prd.md). Não depende de `F02`, `F03`, `F04`, `F06`,
`F07` nem `F08`; o chat do coach já existe na base atual e continua com o comportamento de hoje.

---

## 8. Questões em aberto

Nenhuma. As decisões de gatilho (**Balanço semanal** novo ou atualizado e **Insight** concluído),
leitura do indicador, visibilidade na tela do chat, representação única sem contagem e corte de
conteúdo anterior ao primeiro acesso foram fechadas. O detalhamento de implementação e a mecânica
de leitura ficam na spec.
