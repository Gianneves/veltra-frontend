# PRD — Exercise catalog

> **Status:** pronto
> **Funcionalidade:** `F11`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0008](../../adr/0008-exercise-catalog-from-wger.md),
> [ADR-0009](../../adr/0009-exercise-keeps-only-name.md)

---

## 1. Problema e objetivo

Hoje o **Exercício** do **Treino de força** é apenas um nome livre: o atleta digita o nome que
lembra, sem uma referência visual nem uma lista curada para conferir qual movimento é qual. Dois
nomes diferentes para o mesmo movimento — por variação de escrita ou de memória — viram históricos
separados, porque os "Últimos registros" comparam o nome exato; quem está começando no treino de
força também não tem apoio de imagem para escolher o exercício.

O objetivo é oferecer um **Catálogo de exercícios** em pt-BR, com busca pelo nome e imagem estática,
servido pelo próprio Veltra, para o atleta encontrar e escolher o **Exercício** ao criar ou editar
um **Treino de força**. O catálogo é curado e atualizado pelo operador do produto, não pelo atleta,
e o nome livre continua disponível para o que não estiver no catálogo. O conteúdo mantém visíveis a
atribuição, o crédito do autor e a licença de cada exercício e imagem, sem depender de consulta a
serviço externo em tempo real ([ADR-0008](../../adr/0008-exercise-catalog-from-wger.md)). Escolher
do catálogo não altera as regras do **Treino de força**, da **Aderência semanal**, do **Coach** nem
das demais áreas.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta que treina força, com ou sem **Plano vigente**, encontra o **Exercício** no catálogo e o registra no **Treino de força**. |
| Proposta de valor › "O treino de força do dia vive junto do plano, com séries, repetições e carga registradas pelo atleta para acompanhar a progressão." | O **Exercício** escolhido do catálogo entra no **Treino de força** com o nome de referência; séries, repetições e **Carga** continuam registradas pelo atleta para acompanhar a progressão. |
| Escopo › "Catálogo de exercícios com busca e imagens." | Catálogo curado em pt-BR, com busca pelo nome, imagem estática e seleção do exercício no **Treino de força**, com atribuição, crédito do autor e licença. |
| Escopo › "Treino de força por data, com exercícios, séries, repetições, carga, conclusão manual, edição e histórico de progressão." | Ao adicionar ou editar um **Exercício**, o atleta escolhe do catálogo ou informa nome livre; as demais regras do **Treino de força** continuam como na [`F10`](../10-strength-workouts/prd.md). |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | A busca do catálogo trata carregamento, resultado vazio, erro e sucesso em pt-BR, e a falha do catálogo não impede salvar o **Exercício** com nome livre. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | O catálogo é a mesma referência para todos os atletas e não contém dado pessoal; **Treinos de força**, exercícios registrados e histórico continuam restritos ao próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Buscar um exercício.** Ao adicionar ou editar um **Exercício** em um **Treino de força**, o
   atleta digita o nome em pt-BR na busca do **Catálogo de exercícios** e vê os resultados em cards
   com nome e imagem estática. O catálogo aparece no fluxo do **Treino de força** tanto com
   **Plano vigente** quanto na área **Treinos de força** sem **Plano vigente**, sem exigir **Meta**;
   não há área própria de consulta ao catálogo fora desse fluxo.
2. **Escolher do catálogo.** O atleta escolhe um resultado e o **Exercício** entra no treino com o
   nome do catálogo, gravado só como nome, sem vínculo persistente com a entrada do catálogo; o
   treino aberto e o histórico não exibem imagem nem atribuição do catálogo. Séries, repetições e
   **Carga** continuam sendo preenchidas pelo atleta, como na
   [`F10`](../10-strength-workouts/prd.md). Um mesmo treino pode ter exercícios escolhidos do
   catálogo e exercícios de nome livre, em qualquer combinação.
3. **Usar nome livre.** Quando o exercício não está no catálogo, ou quando o atleta prefere, ele
   digita e salva o nome livre como hoje, sem ser obrigado a escolher um resultado; o nome é mantido
   como digitado. A sugestão do catálogo aparece só durante a busca; o produto não associa
   automaticamente nome livre a um item do catálogo.
4. **Ver origem e licença.** Na busca e seleção do catálogo, junto ao exercício e à imagem, o atleta
   vê a atribuição, o crédito do autor e a licença; a consulta acontece no próprio Veltra, sem abrir
   um serviço externo.
5. **Buscar sem resultado, carregar ou falhar.** Enquanto o catálogo carrega, o atleta vê o estado
   de carregamento; sem resultados, vê o estado vazio em pt-BR e pode seguir com nome livre; se o
   catálogo não responder, vê o erro em pt-BR, pode tentar a busca de novo e continua podendo
   salvar o **Exercício** com nome livre.
6. **Catálogo curado.** O atleta consulta e escolhe exercícios do catálogo, mas não cria, não
   edita, não exclui e não envia imagens; a curadoria e a atualização do conteúdo são do operador
   do produto. Remover ou renomear um item ou imagem na curadoria não altera **Treinos de força**
   já salvos, que mantêm o nome gravado, nem o histórico; a mudança vale só para buscas e seleções
   futuras.
7. **O que não muda.** Escolher do catálogo ou salvar nome livre não altera as regras do **Treino
   de força** — um treino por data, conclusão manual, cópia, exclusão e histórico de até três
   registros concluídos de mesmo nome exato — nem a **Aderência semanal**, o **Analytics semanal**,
   o **Próximo treino**, o **Volume planejado**, o **Alerta de saúde**, o **Alerta de orientação**
   ou a **Política de idade**. O **Coach** continua recebendo os **Treinos de força** pelos nomes
   dos exercícios, sem imagens do catálogo, e continua sem criar, alterar ou propor **Treino de
   força**.
8. **Só o que é meu.** O catálogo é a mesma referência para todos os atletas e não contém dado de
   outro atleta; **Treinos de força**, exercícios registrados, histórico e dados pessoais continuam
   restritos ao próprio atleta.

---

## 4. Histórias de usuário

- Como atleta, quero buscar exercícios do catálogo pelo nome em pt-BR, para encontrar o movimento
  certo sem depender da minha memória do nome.
- Como atleta, quero ver a imagem estática do exercício nos resultados, para reconhecer o movimento
  antes de adicioná-lo ao treino.
- Como atleta, quero escolher um exercício do catálogo ao montar ou editar o Treino de força, para
  registrá-lo com o nome de referência.
- Como atleta, quero continuar podendo digitar um nome livre quando o exercício não estiver no
  catálogo, para registrar qualquer movimento.
- Como atleta, quero ver a atribuição, o crédito do autor e a licença do exercício e da imagem, para
  saber de onde vem o conteúdo.
- Como atleta, quero ver os estados de carregamento, busca sem resultado e erro em pt-BR, e seguir
  com nome livre se a busca falhar, para não ficar sem registrar meu treino.
- Como atleta, quero que o catálogo funcione com ou sem Plano vigente, para encontrar exercícios do
  mesmo jeito em qualquer momento do meu treino.
- Como atleta, quero que escolher do catálogo não mude as regras do meu treino, histórico,
  Aderência e orientação do coach, para o catálogo ser só uma referência melhor.
- Como atleta, quero que o catálogo seja o mesmo para todos e meus treinos fiquem só comigo, para
  meus dados não aparecerem para outra pessoa.

---

## 5. Critérios de aceite

1. Ao criar ou editar um **Treino de força**, o atleta busca no **Catálogo de exercícios** pelo
   nome em pt-BR e vê os resultados correspondentes em cards com nome e imagem estática.
2. O catálogo está acessível no fluxo do **Treino de força** tanto com **Plano vigente** quanto na
   área **Treinos de força** sem **Plano vigente**, sem exigir **Meta**; não há área própria de
   consulta ao catálogo fora desse fluxo.
3. O atleta escolhe um exercício do catálogo e o **Exercício** entra no treino com o nome do
   catálogo, gravado só como nome, sem vínculo persistente com a entrada do catálogo; séries,
   repetições e **Carga** continuam sendo informadas pelo atleta. O treino aberto e o histórico não
   exibem imagem nem atribuição do catálogo.
4. O atleta pode adicionar mais de um exercício ao mesmo treino, cada um escolhido do catálogo ou
   com nome livre, em qualquer combinação; o produto não exige escolher um resultado do catálogo.
5. O atleta salva um **Exercício** com nome livre quando o exercício não está no catálogo ou quando
   prefere, e o nome é mantido como digitado; o produto não associa automaticamente nome livre a um
   item do catálogo.
6. Os nomes do catálogo estão em pt-BR e as imagens são estáticas, sem GIF, vídeo ou animação.
7. Na busca e seleção do catálogo, junto ao exercício e à imagem, o atleta vê a atribuição, o
   crédito do autor e a licença, sem sair do Veltra para consultar serviço externo em tempo real.
8. Enquanto o catálogo carrega, o atleta vê o estado de carregamento; quando a busca não tem
   resultados, vê o estado vazio em pt-BR e pode seguir com nome livre.
9. Se o catálogo não responder, o atleta vê o erro em pt-BR, pode tentar a busca de novo e continua
   podendo salvar o **Exercício** com nome livre.
10. O atleta não cria, não edita, não exclui e não envia imagens ao catálogo; o conteúdo é curado e
    atualizado pelo operador do produto.
11. Escolher do catálogo ou usar o nome livre não altera as regras do **Treino de força**: cada data
    tem no máximo um treino, a conclusão é manual, cópia, exclusão e o histórico de até três
    registros concluídos de mesmo nome exato continuam como na
    [`F10`](../10-strength-workouts/prd.md). Nome livre igual ao nome do catálogo gera o mesmo texto
    salvo e o mesmo histórico por nome exato; nome parecido com diferença de acento, maiúscula ou
    espaço continua separado.
12. O **Coach** continua recebendo os **Treinos de força** pelos nomes dos exercícios e comentando
    em texto, sem imagens do catálogo, e continua sem criar, alterar ou propor **Treino de força**.
13. **Aderência semanal**, **Analytics semanal**, **Próximo treino**, **Volume planejado**,
    **Alerta de saúde**, **Alerta de orientação** e **Política de idade** permanecem como estão e
    não mudam por causa do catálogo.
14. O catálogo é a mesma referência para todos os atletas; nenhum **Treino de força**, exercício
    registrado ou histórico de outra pessoa é exibido, e nenhuma ação do atleta altera dados de
    outra pessoa.
15. As telas de busca e seleção do catálogo tratam carregamento, vazio, erro e sucesso em pt-BR;
    um erro ao salvar o treino preserva o que foi preenchido e permite tentar de novo.
16. A curadoria inicial do catálogo cobre peito, costas, pernas, ombros, bíceps, tríceps e core com
    pelo menos três exercícios por grupo, totalizando no mínimo 21 exercícios com nome em pt-BR,
    imagem estática e licença atribuível.
17. Remover ou renomear um item ou imagem na curadoria não altera **Treinos de força** já salvos
    nem o histórico; o exercício salvo mantém o nome gravado e a mudança vale só para buscas e
    seleções futuras.

### Textos de referência

Os valores entre chaves não têm conteúdo variável. A spec pode ajustar a redação sem mudar o
sentido.

- **Campo de busca**: "Buscar exercício"
- **Resultado vazio**: "Nenhum exercício encontrado no catálogo."
- **Alternativa**: "Usar nome livre"
- **Carregamento**: "Carregando catálogo de exercícios…"
- **Erro**: "Não foi possível carregar o catálogo de exercícios. Tente novamente."
- **Tentar novamente**: "Tentar novamente"

---

## 6. Fora de escopo

- **Área própria de consulta ao catálogo fora do Treino de força** — a busca com imagens aparece só no fluxo de adicionar ou editar **Exercício**.
- **Vínculo persistente entre o Exercício salvo e a entrada do catálogo, imagem e atribuição dentro do Treino de força aberto ou do histórico** — o exercício guarda só o nome; imagem, crédito e licença aparecem na busca e seleção do catálogo.
- **Criar, editar, excluir ou enviar exercícios e imagens ao catálogo pelo atleta, e painel administrativo de conteúdo** — o catálogo é curado e mantido pelo operador do produto; usuário com painel administrativo está fora do [product brief](../../product-brief.md).
- **GIFs, vídeos, animações, instruções passo a passo de execução e dicas de técnica** — o catálogo entrega nome em pt-BR, imagem estática, atribuição, crédito do autor e licença, conforme a [ADR-0008](../../adr/0008-exercise-catalog-from-wger.md).
- **Filtros por grupo muscular, equipamento ou categoria, favoritos, histórico de buscas e recomendações personalizadas de exercícios** — o escopo do [product brief](../../product-brief.md) para esta funcionalidade é busca e imagens; nova capacidade fica para outra funcionalidade.
- **Catálogo de modalidades além de treino de força e busca semântica** — fora do [product brief](../../product-brief.md).
- **Catálogo em outros idiomas além de pt-BR** — os nomes do catálogo são em pt-BR.
- **Chamar serviço de terceiros em tempo real ou trocar a fonte de dados do catálogo** — decisão e condições estão na [ADR-0008](../../adr/0008-exercise-catalog-from-wger.md); trocar exige nova ADR ou atualização dela.
- **Alterar as regras do Treino de força, séries e repetições, RPE/RIR, cálculo de 1RM, progressão automática ou gráficos** — continuam como na [`F10`](../10-strength-workouts/prd.md) e nas suas exclusões.
- **Volume de corrida e força, alerta de excesso de treino e proposta de treino de força pelo coach** — ficam na `F12` do [roadmap](../../roadmap.md); nesta entrega o coach continua só comentando os treinos em texto.
- **Imagens do catálogo no contexto do Coach ou no Balanço semanal** — o coach recebe os treinos pelos nomes dos exercícios, como na `F10`.
- **Notificações fora do produto** (push, e-mail, aplicativo mobile nativo) — fora do [product brief](../../product-brief.md).
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do [product brief](../../product-brief.md).
- **Implementação visual, rotas, contratos, estado e armazenamento** — pertencem à spec, ao [LLD](../../lld.md) e ao [design system](../../design-system.md), seguindo o estilo visual vigente do webapp; o PRD registra o comportamento observável.

---

## 7. Dependências

Esta funcionalidade depende da [`F10` — Strength workouts](../10-strength-workouts/prd.md), conforme
o [roadmap](../../roadmap.md): é o **Treino de força** que define o **Exercício** e o fluxo onde o
catálogo é buscado e escolhido. Não depende de outra funcionalidade do roadmap. No roadmap, `F12`
depende de `F05` e `F10`, não desta.

---

## 8. Questões em aberto

Nenhuma. Não há área própria de consulta ao catálogo: busca e imagens ficam no fluxo do **Treino
de força**. O **Exercício** salvo guarda apenas o nome, sem vínculo persistente com o catálogo;
imagem, atribuição, crédito do autor e licença aparecem na busca e seleção. A curadoria inicial
cobre sete grupos com pelo menos três exercícios cada (mínimo de 21). Remover ou renomear no
catálogo não altera treinos salvos nem o histórico, e nome livre igual ao do catálogo coincide pela
regra de nome exato, sem associação automática. A fonte e as condições do catálogo estão na
[ADR-0008](../../adr/0008-exercise-catalog-from-wger.md) e o exercício salvo sem vínculo na
[ADR-0009](../../adr/0009-exercise-keeps-only-name.md); o detalhamento de implementação fica na
spec.
