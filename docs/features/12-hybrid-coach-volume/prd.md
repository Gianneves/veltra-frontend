# PRD — Hybrid coach volume

> **Status:** pronto
> **Funcionalidade:** `F12`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0007](../../adr/0007-strength-workout-is-not-a-session.md)

---

## 1. Problema e objetivo

Hoje o **Coach** recebe os **Treinos de força** do **Atleta** no contexto do chat e do
**Balanço semanal** e só os comenta em texto. Ele não compara o volume de corrida com o **Volume
de força** da mesma **Semana do plano**, não avisa quando a combinação dos dois passa do que é
seguro e não pode propor ajuste no **Treino de força**. O **Atleta** que corre e treina força fica
sem uma leitura única da semana: o **Volume planejado** mostra só corrida, a **Aderência semanal**
conta os dois, mas ninguém diz se a soma está pesada demais — e o **Atleta** também não tem onde
registrar como está se sentindo com o volume ao longo das semanas. O excesso de treino só aparece
quando o corpo cobra, e leva à semana perdida e à **Meta** abandonada.

O objetivo é que o **Coach** leia o volume de corrida e o **Volume de força** juntos, no chat e no
**Balanço semanal**, e que o **Atleta** receba um **Alerta de excesso de treino** quando a semana
passar de um limite fixo do produto. O volume de corrida e o volume de força são lidos em dois
eixos — quilômetros e **Séries** — sem converter um no outro; a combinação ganha uma regra própria
de frequência. O **Atleta** registra um **Check-in semanal** opcional sobre como se sentiu, e o
**Coach** usa essa percepção junto dos números para explicar e propor. Quando o volume pede
ajuste, o **Coach** pode propor redução ou remoção de **Exercício** em um **Treino de força**
existente, pelos mesmos mecanismos de **Proposta** da corrida: o **Atleta** aplica ou rejeita, e
nada muda sem a ação dele. O alerta é uma leitura do **Coach**; ele não altera o **Plano**, o
**Treino de força** nem as regras de segurança existentes por conta própria.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Problema › "excesso de treino, semanas perdidas e metas abandonadas" | O **Atleta** vê o **Alerta de excesso de treino** e o **Check-in semanal** antes de a semana virar excesso ou perda. |
| Escopo › "Coach com leitura do volume de corrida e força e alerta de excesso de treino." | O **Coach** lê volume de corrida e **Volume de força** no chat e no **Balanço semanal**, e o **Atleta** recebe o alerta quando a regra de excesso é atingida. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | O **Coach** pode propor redução ou remoção de **Exercício** em **Treino de força**; toda mudança depende de aplicação do **Atleta**, e a recusa fica registrada como **Rejeição**. |
| Proposta de valor › "O treino de força do dia vive junto do plano, com séries, repetições e carga registradas pelo atleta para acompanhar a progressão." | O **Volume de força** lido pelo **Coach** vem das **Séries** concluídas nos **Treinos de força** com **Exercícios**, **Séries**, repetições e **Carga** registrados pelo **Atleta**. |
| Escopo › "Treino de força por data, com exercícios, séries, repetições, carga, conclusão manual, edição e histórico de progressão." | As **Propostas** de **Treino de força** respeitam as mesmas regras da [`F10`](../10-strength-workouts/prd.md): um treino por data, pelo menos um **Exercício**, **Séries** e repetições positivas e **Carga** maior ou igual a zero. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta." | O chat e o **Balanço semanal** ganham a leitura cruzada de volume, o **Check-in semanal** e a negociação de **Propostas** de **Treino de força**. |
| Escopo › "Políticas de saúde por idade e alertas de segurança." | O **Alerta de excesso de treino** é uma leitura de volume; a **Política de idade** e o **Alerta de saúde** continuam como estão e não consideram **Treino de força** nesta entrega. |
| Métricas › "Segurança" | O alerta de excesso expõe as semanas em que o treino passa do limite sem mudar a meta numérica do [product brief](../../product-brief.md). |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | A leitura de volume, o alerta, o **Check-in semanal** e a negociação de **Propostas** tratam carregamento, vazio, erro e sucesso em pt-BR. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | A leitura de volume, o alerta, o **Check-in semanal**, as **Propostas** e as **Rejeições** só alcançam o próprio **Atleta**. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **O Coach lê corrida e força juntos no chat.** Ao conversar com o **Atleta**, o **Coach**
   considera o volume de corrida — planejado e realizado —, o **Volume de força** da semana e o
   período recente, e responde em pt-BR explicando se a combinação está adequada, pesada ou leve.
   Ele pode comentar a semana e propor ajuste, mas não altera o **Plano** nem o **Treino de força**
   sozinho.

2. **O Balanço semanal mostra a leitura cruzada.** No **Balanço semanal** de uma **Semana do
   plano**, o **Atleta** vê o volume de corrida planejado e realizado e o **Volume de força**
   (total de **Séries** concluídas na semana) lado a lado, o **Check-in semanal** da semana, o
   **Alerta de excesso de treino** quando houver, e a leitura do **Coach** sobre a combinação. O
   **Volume planejado** continua sendo só de corrida e a **Aderência semanal** continua contando
   **Sessões** e **Treinos de força**, sem virar outra métrica.

3. **O Alerta de excesso de treino nasce de uma regra fixa do produto.** O alerta considera só o
   realizado concluído — **Atividades** de corrida e **Treinos de força** marcados como feitos — e
   nunca trata semana futura nem treino ainda não feito como excesso. O planejado é referência,
   não gatilho. A regra tem três critérios independentes:
   - **Corrida com Plano vigente:** o volume de corrida realizado na **Semana do plano** passa do
     planejado em pelo menos 1 km **e** mais de 15%.
   - **Corrida sem Plano vigente:** o volume de corrida realizado na semana passa da média das 3
     semanas completas anteriores em pelo menos 1 km **e** mais de 15%, exigindo pelo menos 2
     dessas semanas com corrida; sem base suficiente, não há alerta de corrida.
   - **Volume de força:** o **Volume de força** da semana passa de 120% da média das 3 semanas
     completas anteriores, exigindo pelo menos 2 dessas semanas com **Treino de força** concluído;
     sem base suficiente, não há alerta automático de força e o **Coach** só comenta e propõe se
     fizer sentido.
   - **Frequência:** o **Atleta** conclui corrida ou **Treino de força** em todos os 7 dias da
     **Semana do plano**, ou em 6 dias consecutivos com pelo menos um **Treino de força** concluído
     na sequência.

   O teto da **Política de idade** continua só no **Alerta de saúde** e não dispara este alerta.

4. **Um alerta por semana, com todos os motivos.** Quando mais de um critério é atingido, o
   **Atleta** vê um único **Alerta de excesso de treino** naquela semana, com todos os motivos e o
   texto do **Coach** explicando o conjunto. O alerta é recalculado na leitura a partir dos dados
   atuais e não tem ação de dispensar: o Dashboard mostra o alerta da semana atual só enquanto a
   condição valer; o **Balanço semanal** de cada semana mostra o estado daquela semana, inclusive
   nas passadas; se o **Atleta** corrigir os dados — desmarcar ou excluir um **Treino de força**,
   por exemplo —, o alerta some quando a condição deixar de valer. Não há notificação fora do
   produto.

5. **O Atleta faz o Check-in semanal.** Na semana atual, o **Atleta** pode registrar uma vez, em
   caráter opcional, como se sentiu com o volume de treinos: um nível entre "Leve", "Adequado",
   "Pesado" e "Muito pesado", mais uma nota livre curta. O **Check-in semanal** aparece em um
   cartão no Dashboard — com ou sem **Plano vigente** —, é exibido no **Balanço semanal** quando
   existe e entra no contexto do **Coach**. O **Atleta** pode criar ou editar o check-in da semana
   até o fim do domingo local; depois disso ele fica congelado no histórico daquela semana, onde
   segue legível.

6. **Percepção e regra convivem.** Um **Check-in semanal** "Muito pesado" não dispara o **Alerta de
   excesso de treino** por si só, mas o **Coach** sempre o considera na leitura da semana e pode
   propor redução mesmo quando os volumes estão dentro dos limites. Quando o check-in é "Pesado" ou
   "Muito pesado" e os volumes também estão em excesso, o alerta cita o check-in como fator
   agravante.

7. **O Coach propõe ajuste no Treino de força.** As **Propostas** de **Treino de força** aparecem
   no chat e no **Balanço semanal** e dividem o teto de até 5 propostas por geração com as
   propostas de corrida da [`F05`](../05-weekly-coach-review/prd.md). Cada **Proposta** mira um
   **Treino de força** de hoje ou do futuro ainda não concluído e só reduz **Séries**, repetições
   ou **Carga**, ou remove um **Exercício**; ela não cria treino novo nem altera treino passado ou
   concluído. Cada **Proposta** mostra o que muda antes do aceite.

8. **O Atleta aplica ou rejeita.** O **Atleta** aplica uma **Proposta** e o **Treino de força**
   reflete a mudança, respeitando as regras da **F10**; ou rejeita, com motivo opcional, e a
   **Rejeição** fica registrada com o **Treino de força** intacto. Se a **Proposta** deixou de
   caber — o **Treino de força** foi editado, excluído, concluído ou a data passou —, o **Atleta**
   vê o motivo em pt-BR e nada muda. No **Balanço semanal** parcial, as **Propostas** nascem junto
   com o balanço quando há excesso ou **Check-in semanal** "Pesado"/"Muito pesado"; depois que o
   balanço fica final no domingo, não surgem **Propostas** novas no balanço, mas as existentes
   continuam aplicáveis ou rejeitáveis, e o chat segue podendo propor sob as mesmas regras.

9. **Sem Plano vigente.** Sem **Meta** ou **Plano vigente**, o **Atleta** continua recebendo no
   chat a leitura do **Coach** sobre os **Treinos de força**, a corrida e o histórico recente, pode
   registrar e ver o **Check-in semanal** no Dashboard e pode receber e decidir **Propostas** de
   **Treino de força** sobre os treinos existentes. O alerta de excesso, quando há dados
   suficientes, aparece no Dashboard da semana atual e no chat; não há **Balanço semanal** sem
   plano.

10. **Sem dados ou sem base.** Sem **Atividade** e sem **Treino de força** no período, o **Coach**
    diz que não há volume a comparar e não inventa alerta nem excesso; sem semanas anteriores
    suficientes, o critério de corrida ou de força que depende de base não dispara.

11. **Falha do coach.** Se a leitura ou a geração de **Propostas** falhar, o **Atleta** vê o erro em
    pt-BR, pode tentar de novo e continua com acesso à semana, ao **Treino de força**, ao **Plano**
    e ao **Check-in semanal**.

12. **Só o que é meu.** Nenhum volume, alerta, **Check-in semanal**, **Proposta** ou **Rejeição**
    de outro **Atleta** aparece para ele, e nenhuma ação dele altera dados de outra pessoa.

---

## 4. Histórias de usuário

- Como atleta que corre e treina força, quero que o Coach leia o meu volume de corrida e o meu
  Volume de força juntos, para saber se a semana está adequada ao meu objetivo.
- Como atleta, quero ver no Balanço semanal o volume de corrida e o Volume de força lado a lado,
  para entender o que pesou na minha semana.
- Como atleta, quero receber um único Alerta de excesso de treino quando a minha semana passar do
  limite, com todos os motivos, para ajustar antes de perder a semana ou a meta.
- Como atleta, quero entender se o excesso veio da corrida, do Volume de força ou de treinar sem
  dia de descanso, para saber o que mudar.
- Como atleta com ou sem Plano vigente, quero que o alerta funcione com base no meu histórico
  recente, para não ficar sem leitura quando não tenho plano.
- Como atleta, quero registrar como me senti com o volume da semana, para o Coach considerar minha
  percepção além dos números.
- Como atleta, quero editar o Check-in semanal até o fim da semana e rever os anteriores, para
  acompanhar como meu corpo vem respondendo ao longo das semanas.
- Como atleta, quero que "Muito pesado" faça o Coach olhar com atenção, sem inventar um alerta
  automático quando meus volumes estão dentro dos limites.
- Como atleta, quero receber propostas de redução no Treino de força quando o volume pede, para
  corrigir a semana sem refazer os exercícios à mão.
- Como atleta, quero aplicar ou rejeitar cada proposta, para nenhum treino mudar sem a minha
  decisão.
- Como atleta, quero que uma proposta respeite as regras do meu Treino de força e mostre o motivo
  em pt-BR quando não puder mais ser aplicada, para não gerar treino inválido.
- Como atleta, quero que o alerta não altere meu Plano, meu Treino de força, minha Política de
  idade nem meu Alerta de saúde, para as regras de segurança continuarem previsíveis.
- Como atleta, quero ver os estados de carregamento, vazio e erro em pt-BR, para entender o que
  aconteceu e tentar de novo.
- Como atleta, quero que meus volumes, check-ins, alertas e propostas fiquem só comigo, para meus
  dados não aparecerem para outra pessoa.

---

## 5. Critérios de aceite

1. No chat, o **Coach** considera o volume de corrida — planejado e realizado — e o **Volume de
   força** do **Atleta** da semana e do período recente, e responde em pt-BR com uma leitura da
   combinação.
2. O **Balanço semanal** da **Semana do plano** mostra o volume de corrida planejado e realizado e
   o **Volume de força** (total de **Séries** concluídas na semana) lado a lado, o **Check-in
   semanal**, o **Alerta de excesso de treino** quando houver e a leitura do **Coach**; o **Volume
   planejado** continua só de corrida.
3. A **Aderência semanal** continua contando **Sessões** e **Treinos de força** como na
   [`F10`](../10-strength-workouts/prd.md), sem mudar por causa da leitura de volume.
4. Com **Plano vigente**, o critério de corrida do **Alerta de excesso de treino** dispara quando
   o volume realizado da **Semana do plano** passa do planejado em pelo menos 1 km e mais de 15%;
   fora disso não dispara, e a **Política de idade** e o **Alerta de saúde** continuam como estão.
5. Sem **Plano vigente**, o critério de corrida dispara quando o volume realizado da semana passa
   da média das 3 semanas completas anteriores em pelo menos 1 km e mais de 15%, com pelo menos 2
   dessas semanas tendo corrida; sem base suficiente, não dispara.
6. O critério de **Volume de força** dispara quando o **Volume de força** da semana passa de 120%
   da média das 3 semanas completas anteriores, com pelo menos 2 dessas semanas tendo **Treino de
   força** concluído; sem base suficiente, não há alerta automático de força.
7. O critério de frequência dispara quando o **Atleta** conclui corrida ou **Treino de força** em
   todos os 7 dias da **Semana do plano**, ou em 6 dias consecutivos com pelo menos um **Treino de
   força** concluído na sequência.
8. O **Alerta de excesso de treino** considera só **Atividades** de corrida e **Treinos de força**
   marcados como feitos; semana futura, treino não concluído e planejado não disparam o alerta.
9. Existe no máximo um **Alerta de excesso de treino** por semana, listando todos os motivos que
   dispararam; o Dashboard mostra o alerta da semana atual só enquanto a condição valer, o
   **Balanço semanal** mostra o estado de cada semana, inclusive as passadas, e o alerta é
   recalculado na leitura e some quando os dados são corrigidos; não há botão de dispensar nem
   notificação fora do produto.
10. Sem **Plano vigente**, o alerta, quando há dados suficientes, aparece no Dashboard da semana
    atual e no chat, sem **Balanço semanal**.
11. O **Atleta** registra um **Check-in semanal** opcional uma vez por semana na semana atual,
    escolhendo entre "Leve", "Adequado", "Pesado" e "Muito pesado" e podendo escrever uma nota
    livre curta; o cartão fica no Dashboard com ou sem **Plano vigente**, o check-in aparece no
    **Balanço semanal** quando existe e entra no contexto do **Coach**.
12. O **Atleta** cria ou edita o **Check-in semanal** até o fim do domingo local; depois disso ele
    fica congelado no histórico daquela semana, onde segue legível.
13. Um **Check-in semanal** "Muito pesado" não dispara o **Alerta de excesso de treino** sozinho,
    mas o **Coach** o considera na leitura da semana e pode propor redução mesmo com volumes
    dentro dos limites; quando o check-in é "Pesado" ou "Muito pesado" e há excesso de volume, o
    alerta cita o check-in como fator agravante.
14. As **Propostas** de **Treino de força** aparecem no chat e no **Balanço semanal** e dividem o
    teto de até 5 propostas por geração com as propostas de corrida da
    [`F05`](../05-weekly-coach-review/prd.md); cada **Proposta** mira um **Treino de força** de hoje
    ou do futuro ainda não concluído e só reduz **Séries**, repetições ou **Carga**, ou remove um
    **Exercício**.
15. No **Balanço semanal** parcial, as **Propostas** de **Treino de força** nascem junto do
    balanço quando há **Alerta de excesso de treino** ou **Check-in semanal** "Pesado"/"Muito
    pesado"; depois que o **Balanço semanal** fica final no domingo, não surgem **Propostas** novas
    nele, mas as existentes continuam aplicáveis ou rejeitáveis, e o chat segue podendo propor sob
    as mesmas regras.
16. Nenhuma mudança em **Treino de força** acontece até o **Atleta** aplicar a **Proposta**.
17. O **Atleta** aplica uma **Proposta** e o **Treino de força** reflete a mudança, respeitando as
    regras da **F10**; se a **Proposta** deixou de caber — treino editado, excluído, concluído ou
    data passada —, o **Atleta** vê o motivo em pt-BR e nada muda.
18. O **Atleta** rejeita uma **Proposta** e a **Rejeição** fica registrada, com motivo opcional e o
    **Treino de força** intacto.
19. Sem **Atividade** e sem **Treino de força** no período, o **Coach** diz que não há volume a
    comparar e não emite **Alerta de excesso de treino**; sem base histórica suficiente, o critério
    de corrida ou de força que depende de base não dispara.
20. Se a leitura ou a geração de **Propostas** falhar, o **Atleta** vê o erro em pt-BR, pode tentar
    de novo e continua com acesso ao **Plano**, ao **Treino de força**, à semana e ao **Check-in
    semanal**.
21. Nenhum volume, alerta, **Check-in semanal**, **Proposta** ou **Rejeição** de outro **Atleta** é
    exibido, e nenhuma ação do **Atleta** altera dados de outra pessoa.
22. As telas de leitura de volume, alerta, **Check-in semanal** e **Propostas** tratam
    carregamento, vazio, erro e sucesso em pt-BR.

### Textos de referência

Os valores entre chaves não têm conteúdo variável. A spec pode ajustar a redação sem mudar o
sentido.

- **Erro genérico do coach**: "Não foi possível gerar a leitura de volume. Tente novamente."
- **Sem dados**: "Ainda não há volume de corrida ou de força neste período para comparar."
- **Alerta de excesso**: "Seu volume combinado de corrida e força passou do limite nesta semana."
- **Proposta**: "O Coach propôs um ajuste no seu treino de força."
- **Proposta que não cabe mais**: "Esta proposta não pode mais ser aplicada porque o treino mudou.
  Nada foi alterado."
- **Check-in semanal (título)**: "Como você se sentiu com o volume desta semana?"
- **Níveis do check-in**: "Leve", "Adequado", "Pesado", "Muito pesado"

---

## 6. Fora de escopo

- **Converter quilômetros de corrida em Séries de força ou num único índice em pontos** — o volume
  é lido em dois eixos, com regra própria de frequência; não há coeficiente de conversão.
- **Alteração automática do Plano ou do Treino de força pelo Coach** — o **Coach** só propõe;
  nenhuma mudança acontece sem a ação do **Atleta** (ver
  [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md) e o invariante da IA no
  [HLD](../../hld.md)).
- **Criar Treino de força, aumentar Carga, Séries ou repetições, ou alterar treino passado ou
  concluído por Proposta** — as **Propostas** só reduzem ou removem em treino de hoje ou do futuro
  ainda não concluído.
- **Mudar o Volume planejado, o Analytics semanal, o Próximo treino ou os demais indicadores do
  Dashboard** — o **Volume planejado** continua só de corrida; o Dashboard recebe apenas o alerta e
  o cartão do **Check-in semanal**.
- **Mudar a Política de idade ou o Alerta de saúde para considerar o Treino de força** — ambos
  continuam só de corrida nesta entrega.
- **Usar o Check-in semanal como diagnóstico, avaliação clínica ou substituto do Relato de
  desconforto e do Alerta de orientação** — dor ou desconforto continuam no fluxo da
  [`F06`](../06-health-guidance-alerts/prd.md).
- **Catálogo de exercícios e imagens no contexto do Coach** — o catálogo é a
  [`F11`](../11-exercise-catalog/prd.md); o **Coach** continua recebendo o **Treino de força** pelos
  nomes dos exercícios.
- **Medidas corporais, peso e IMC na leitura de excesso de treino** — pertencem à
  [`F13`](../13-body-measurements/prd.md) e não mudam regras automáticas.
- **Calibração do plano, Sessão de benchmark, ajuste de volume por política de idade e congelamento
  do plano** — continuam nas funcionalidades existentes; a `F12` não reescreve essas regras.
- **Importação automática de treino de força, modalidades além de corrida e treino de força,
  treinador humano com painel e notificações fora do produto** — fora do
  [product brief](../../product-brief.md).
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Implementação visual, rotas, contratos, estado e armazenamento** — pertencem à spec, ao
  [LLD](../../lld.md) e ao [design system](../../design-system.md); o PRD registra o comportamento
  observável.

---

## 7. Dependências

Esta funcionalidade depende da [`F05` — Weekly coach review](../05-weekly-coach-review/prd.md) e
da [`F10` — Strength workouts](../10-strength-workouts/prd.md), conforme o
[roadmap](../../roadmap.md): o **Balanço semanal** e as **Propostas** da corrida vêm da `F05`, e o
**Treino de força** e seu contexto no **Coach** vêm da `F10`. A `F11` não é dependência desta
funcionalidade.

---

## 8. Questões em aberto

Nenhuma. As decisões da revisão estão fechadas neste PRD e registradas no
[GLOSSARY.md](../../../GLOSSARY.md), que ganhou **Volume de força**, **Check-in semanal** e
**Alerta de excesso de treino**. A questão numérica do excesso de treino do
[product brief](../../product-brief.md) foi respondida por esta funcionalidade: corrida com a
regra de 15% + 1 km (planejado ou média de 3 semanas), **Volume de força** acima de 120% da média
de 3 semanas e frequência com 7 dias treinados ou 6 dias consecutivos com pelo menos um **Treino de
força**. O detalhamento de implementação fica na spec.
