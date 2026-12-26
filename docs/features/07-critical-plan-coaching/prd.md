# PRD — Critical plan coaching

> **Status:** pronto
> **Funcionalidade:** `F07`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md)

---

## 1. Problema e objetivo

Hoje o **Plano** nasce de um **Benchmark de 3 km** autodeclarado na **Meta** e de uma leitura
limitada do histórico recente. Quem ainda não tem histórico no Strava pode informar um tempo que não
corresponde à sua capacidade real e receber paces e volume acima do que aguenta. Quem tem histórico
continua com um plano que não aproveita os **Melhores tempos recentes** por distância — como um
5 km forte ou um 15 km segurado em determinado pace, que mostram uma capacidade diferente daquela
sugerida pelo teste de 3 km. O coach também enxerga pouco dos dados coletados no Strava e não
questiona dados inconsistentes antes de prescrever. E a primeira semana do plano não é usada para
verificar se o que foi planejado funciona e adaptar o restante do plano.

O objetivo é que o coach seja crítico de verdade: avalie a consistência entre o que o atleta declara
e o que os dados mostram antes de gerar o plano, use os dados recentes do Strava e os Melhores
tempos recentes para individualizar paces, volume e longão, prescreva uma **Sessão de benchmark**
quando falta evidência e transforme a primeira semana em uma **Calibração do plano** para o que
ainda está por vir. O coach continua propondo; quem decide é o atleta, e nenhuma sessão muda sem a
ação dele.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta que ainda não registra corridas no Strava passa a ser atendido com base conservadora e Sessão de benchmark. |
| Proposta de valor › "O plano nasce do histórico real e da meta do atleta, não de um modelo genérico." | O plano passa a usar Melhores tempos recentes por distância, volume recente e dados coletados no Strava, com a revisão completa das regras de montagem registrada na ADR-0005 e no HLD/LLD. |
| Proposta de valor › "O coach questiona dados que não batem com o histórico antes de prescrever; quem confirma ou ajusta é o atleta." | A Avaliação do coach na Meta questiona inconsistências antes de gerar o plano e oferece um valor conservador sem alterar a Meta sem confirmação. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | A Calibração do plano só altera semanas futuras depois de aplicada; a rejeição fica registrada e o plano continua como estava. |
| Escopo › "Meta, plano de treino, sessões e edição de sessão" | A Avaliação do coach na Meta, a Sessão de benchmark e a Calibração do plano. |
| Escopo › "Sincronização de corridas por webhook e por reimportação manual." | O coach usa os dados recentes do Strava — frequência cardíaca, elevação, cadência, voltas, esforço relativo e Melhores tempos recentes — em todas as leituras. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta." | O chat, o Balanço semanal, a revisão do plano e o Insight por corrida passam a receber o mesmo resumo rico de corridas recentes e a mesma postura crítica. |
| Escopo › "Analytics da semana atual, conquistas, melhores tempos e previsões." | A Calibração do plano reaproveita as distâncias de referência e a janela recente de Conquistas, sem criar conquista nova; Previsão e Melhores tempos de Conquistas continuam com a regra atual. |
| Escopo › "Políticas de saúde por idade e alertas de segurança." | A Sessão de benchmark e a Calibração do plano respeitam os limites da idade. |
| Métricas › "Aceite de proposta" | Aplicar a Calibração do plano conta como aceite e rejeitar conta como rejeição, como nas demais propostas do coach. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | Sem dados suficientes, sem atividades ou com o coach indisponível, a pessoa vê um estado tratado em pt-BR e continua com acesso ao plano. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | Avaliação, benchmark, calibração e dados recentes só alcançam o próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas continuam
sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Informar a Meta.** A pessoa cria ou edita a Meta e vê a **Avaliação do coach** com o resumo
   das evidências consideradas — Melhores tempos recentes, Benchmark de 3 km, maior corrida
   declarada e volume recente — antes de o plano ser gerado.
2. **Responder a uma inconsistência.** Quando a Avaliação do coach encontra uma inconsistência —
   Benchmark declarado mais de 5% mais rápido que o tempo equivalente de 3 km dos Melhores tempos
   recentes, tempo-alvo agressivo ou improvável para o histórico, maior corrida declarada mais de 25%
   acima da maior corrida demonstrada nos últimos 90 dias ou dias de treino pedidos acima do padrão
   recente —, ela explica o motivo e oferece duas saídas: usar o valor conservador ou manter o valor
   informado. Se a pessoa escolhe manter, o coach explica o risco e o plano não usa um Benchmark não
   verificado para acelerar paces acima do demonstrado.
3. **Entrar sem histórico.** A pessoa sem evidência recente recebe um plano de base conservadora e
   uma **Sessão de benchmark** na primeira semana, mesmo que tenha informado um tempo de 3 km. O
   tempo declarado não puxa os paces para baixo do que a base conservadora permite.
4. **Fazer a Sessão de benchmark.** A sessão aparece no lugar da qualidade da primeira semana, com
   aquecimento leve, 3 km fortes e desaquecimento leve, sem somar volume. Quando ela é concluída, o
   resultado dos 3 km fortes vira o **Benchmark de 3 km** da pessoa; aquecimento e desaquecimento não
   entram no tempo. Se a atividade chegar sem o trecho de 3 km identificável, o Benchmark anterior
   permanece e o coach orienta repetir registrando a volta de 3 km.
5. **Receber o plano baseado em evidência.** O plano usa os Melhores tempos recentes das distâncias
   de referência dos últimos 90 dias e o volume recente das últimas 3 semanas. Os paces saem do
   equivalente de desempenho recente no modelo de VDOT/Daniels, com as tabelas por nível como base
   conservadora de fallback; a progressão segue o teto do histórico demonstrado, a guarda de salto de
   sessão única, o deload e o taper de 2 semanas definidos na ADR-0005. Um Melhor tempo recente
   longo, como 15 km segurados em determinado pace, influencia o pace de limiar/meta e o teto do
   longão, não só o pace de intervalo. Quando há desempenho demonstrado e Benchmark autodeclarado em
   conflito, o demonstrado prevalece.
6. **Conversar com um coach crítico.** No chat, no Balanço semanal, na revisão do plano e no
   Insight por corrida, o coach usa o mesmo resumo rico das corridas recentes do Strava e questiona
   pedidos incompatíveis com esses dados antes de propor qualquer mudança. Ausência de dados — sem
   frequência cardíaca, sem esforço relativo, sem voltas — é tratada como falta de evidência, não
   como esforço leve.
7. **Calibrar depois da primeira semana.** Concluída a primeira Semana do plano, ou a Sessão de
   benchmark, a pessoa vê a **Calibração do plano** quando há evidência suficiente — benchmark
   concluído ou pelo menos duas sessões concluídas. Ela mostra o que muda nas semanas seguintes e é
   atualizada enquanto a semana 1 está aberta, ficando final no domingo.
8. **Aplicar a calibração.** A pessoa aplica a Calibração do plano inteira de uma vez. O restante
   do plano é recalculado — paces, volume, longão e qualidade — só no que ainda é futuro, nunca na
   semana 1 nem em dias ou semanas passados, preservando a data da Meta e a política de idade. Ela
   fica disponível na semana 1 e no dashboard enquanto for a mais recente e continua aplicável
   enquanto o plano for o Plano vigente e a semana alvo ainda não tiver passado.
9. **Rejeitar a calibração.** A pessoa rejeita a Calibração do plano, com motivo opcional, e o plano
   continua exatamente como estava. Depois de aplicada ou rejeitada, não nasce outra calibração para
   a mesma semana 1; o coach volta a propor ajustes pelo Balanço semanal normal.
10. **Sem evidência suficiente.** Se a primeira semana termina sem benchmark concluído nem duas
    sessões concluídas, a pessoa vê que a calibração ainda não pode ser feita e o que falta; o plano
    continua como está e nenhuma calibração é inventada.
11. **Coach indisponível.** Se o coach não puder responder, as verificações da Avaliação do coach
    continuam e o plano é gerado com base conservadora, sem bloquear a pessoa. Ela vê o estado em
    pt-BR e pode tentar de novo o que depende do coach.
12. **Plano que já existia.** Planos já existentes não mudam sozinhos, não recebem Sessão de benchmark
    retroativa e não ganham calibração automática; a metodologia revista vale para planos novos e
    para regeneração explícita da Meta.
13. **Meta excluída.** Quando a pessoa exclui a Meta, o plano associado e sua Calibração do plano
    saem junto, sem calibração órfã acessível e sem geração em background para o plano removido.
14. **Só o que é meu.** Nenhuma Avaliação do coach, Sessão de benchmark, Calibração do plano ou dado
    recente do Strava de outra pessoa aparece para a pessoa, e nenhuma ação dela altera dados de
    outra pessoa.

---

## 4. Histórias de usuário

- Como atleta, quero ver a Avaliação do coach antes de o plano ser gerado, para saber em quais dados
  o plano se baseou.
- Como atleta, quero que o coach questione um Benchmark que não bate com as minhas corridas, para
  não receber um plano rápido demais para o meu condicionamento.
- Como atleta, quero escolher entre o valor conservador e o meu valor, para continuar no controle da
  minha Meta.
- Como atleta que ainda não tem corridas no Strava, quero começar com uma base segura e uma sessão
  para medir minha capacidade real, para não treinar em cima de um tempo inventado.
- Como atleta, quero que um 5 km ou um 15 km forte recente mude meus paces e meu longão, para o plano
  refletir o que eu realmente consigo correr.
- Como atleta, quero que o coach use meu batimento, minha elevação, minhas voltas e meu esforço
  recente no chat e no balanço, para receber orientação coerente com o que eu corri.
- Como atleta, quero que o coach me diga quando um pedido está acima do que meus dados mostram, para
  não arriscar a Meta.
- Como atleta, quero ver a Calibração do plano depois da primeira semana, para o restante do plano
  acompanhar meu progresso real.
- Como atleta, quero aplicar ou rejeitar a Calibração do plano inteira de uma vez, para nenhuma
  sessão mudar sem a minha decisão.
- Como atleta, quero que a calibração preserve minha data de prova e os limites da minha idade, para
  não perder a Meta nem passar do que é seguro.
- Como atleta, quero que a calibração só altere o que ainda é futuro, para não reescrever o que já
  fiz.
- Como atleta, quero saber por que a calibração ainda não está disponível quando faltam dados, para
  entender o que fazer na primeira semana.
- Como atleta, quero que meus planos antigos continuem como estavam, para não ter surpresas no que
  já estava combinado.
- Como atleta, quero ver em pt-BR o que deu errado quando o coach não responde, para continuar meu
  treino e tentar depois.

---

## 5. Critérios de aceite

1. A pessoa cria ou edita a Meta e vê a Avaliação do coach com o resumo das evidências
   consideradas antes de o plano ser gerado.
2. Quando há inconsistência entre o que a pessoa declarou e o que os dados mostram, a Avaliação do
   coach explica o motivo em pt-BR e oferece "usar o valor conservador" ou "manter meu valor". É
   inconsistência: Benchmark declarado mais de 5% mais rápido que o tempo equivalente de 3 km dos
   Melhores tempos recentes; tempo-alvo classificado como agressivo ou improvável para o nível e as
   semanas; maior corrida declarada mais de 25% acima da maior corrida demonstrada nos últimos 90
   dias; ou dias de treino pedidos acima de `maior(3, corridas por semana recentes + 1)` para
   iniciante/novice com histórico, e acima de 4 dias para atleta sem evidência recente.
3. Ao escolher "usar o valor conservador", o plano usa o valor compatível com a evidência — tempo
   equivalente de 3 km, tempo realista, maior corrida demonstrada ou dias de treino reduzidos —; ao
   escolher "manter meu valor", a Meta mantém o valor informado, o coach explica o risco e o plano
   não usa um Benchmark não verificado para acelerar paces acima do demonstrado.
4. Sem inconsistência, a pessoa confirma a Avaliação do coach e o plano é gerado normalmente.
5. Com o coach indisponível, a Avaliação do coach continua com as verificações que não dependem dele
   e o plano é gerado com base conservadora, sem bloquear a pessoa; a tela mostra o estado em pt-BR e
   permite tentar de novo.
6. Um plano de atleta sem evidência recente ou de iniciante/novice com Benchmark inconsistente
   mantido inclui uma Sessão de benchmark na primeira semana, no lugar da sessão de qualidade, sem
   somar volume.
7. A pessoa vê a Sessão de benchmark com aquecimento leve, 3 km fortes e desaquecimento leve; o
   volume total entra na Semana do plano e respeita a política de idade; a sessão é editável e
   pareável como as demais.
8. Quando a Sessão de benchmark é concluída, o resultado dos 3 km fortes — não o aquecimento nem o
   desaquecimento — vira o Benchmark de 3 km da pessoa. Se a atividade não tiver o trecho de 3 km
   identificável, o Benchmark de 3 km não muda e o coach pede para repetir registrando a volta de
   3 km.
9. O plano considera os Melhores tempos recentes das distâncias de referência (3, 5, 10, 15, 21,1 e
   42,2 km) dos últimos 90 dias e o volume recente das últimas 3 semanas; o melhor esforço dentro de
   uma corrida maior conta quando o Strava registra o trecho e, sem esse registro, a corrida inteira
   é a referência; um desempenho demonstrado prevalece sobre o Benchmark autodeclarado quando
   divergem. Os paces saem do equivalente de desempenho recente no modelo VDOT/Daniels, com as
   tabelas por nível como fallback conservador; Previsão e Melhores tempos de Conquistas continuam
   com a regra atual.
10. Um Melhor tempo recente longo, como 15 km segurados em determinado pace, influencia o pace de
    limiar/meta e o teto do longão, não só o pace de intervalo.
11. A geração e a Calibração do plano respeitam a progressão conservadora, o teto efetivo por
    histórico/nível/idade, o deload, o taper de 2 semanas e a guarda de salto de sessão única
    definidos na [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md) e no
    [LLD](../../lld.md) §8.4–§8.5.
12. Quando falta um dado no Strava — frequência cardíaca, esforço relativo, voltas —, o coach trata a
    ausência como falta de evidência e não como esforço leve ou dado favorável.
13. O chat do coach, o Balanço semanal, a revisão do plano e o Insight por corrida usam o mesmo
    resumo rico das corridas recentes do Strava, incluindo frequência cardíaca, elevação, cadência,
    voltas, esforço relativo e Melhores tempos recentes; o coach questiona pedidos incompatíveis com
    esses dados antes de propor mudança.
14. Depois da primeira Semana do plano vigente, ou da conclusão da Sessão de benchmark, a pessoa vê a
    Calibração do plano quando há evidência suficiente — benchmark concluído ou pelo menos duas
    sessões concluídas —, independentemente do nível.
15. A Calibração do plano mostra o que muda nas semanas seguintes, é atualizada enquanto a semana 1
    está aberta e fica final no domingo; depois de aplicada ou rejeitada, não nasce outra calibração
    para a mesma semana 1.
16. Aplicar a Calibração do plano recalcula paces, volume, longão e qualidade de todo o restante do
    plano — só o que ainda é futuro, nunca a semana 1 nem dias ou semanas passados — e preserva a
    data da Meta e a política de idade.
17. Nenhuma sessão muda antes de a pessoa aplicar a Calibração do plano; aplicar vale para o pacote
    inteiro, e rejeitar registra o motivo e mantém o plano inteiro como estava.
18. A Calibração do plano fica disponível na semana 1 e no dashboard enquanto for a mais recente e
    continua aplicável enquanto o plano for o Plano vigente e a semana alvo ainda não tiver passado,
    alterando apenas o que ainda é futuro.
19. Sem evidência suficiente, a pessoa vê que a calibração ainda não pode ser feita e o que falta; o
    plano continua como está e nenhuma calibração é criada.
20. Planos já existentes não mudam sozinhos e não ganham Sessão de benchmark retroativa; a metodologia
    revista e os novos fluxos valem para planos novos e para regeneração explícita da Meta.
21. Excluir a Meta remove o Plano e a Calibração do plano junto, sem calibração órfã acessível e sem
    geração em background para o plano removido.
22. Nenhuma Avaliação do coach, Sessão de benchmark, Calibração do plano ou dado recente do Strava de
    outra pessoa é exibido, e nenhuma ação da pessoa altera dados de outra pessoa.
23. Se a Calibração do plano não puder ser gerada, a pessoa vê o erro em pt-BR, pode tentar de novo e
    continua com acesso ao plano; a semana 1 segue funcionando.
24. Nenhuma sessão de força, cross-training ou de outra modalidade é criada pelo plano; os tipos de
    sessão continuam os de corrida existentes mais a Sessão de benchmark.
25. Aplicar a Calibração do plano conta como aceite e rejeitar conta como rejeição na métrica "Aceite
    de proposta" do [product brief](../../product-brief.md).

### Textos de referência

Os valores entre chaves são preenchidos com os dados da pessoa. A spec pode ajustar a redação sem
mudar o sentido.

- **Sem inconsistência**: "Revisei sua Meta com os seus dados recentes. Está tudo coerente com o seu
  histórico — confirme para gerar o plano."
- **Sem evidência recente**: "Você ainda não tem corridas recentes no Strava. Vou começar com uma
  base conservadora e incluir uma Sessão de benchmark na primeira semana para medir sua capacidade
  real."
- **Benchmark inconsistente**: "Seu Benchmark de 3 km ({declarado}) está mais rápido do que seus
  Melhores tempos recentes indicam (~{equivalente}). Posso usar {equivalente} ou manter o seu tempo.
  Se mantiver, a Sessão de benchmark da primeira semana vai confirmar sua capacidade real."
- **Tempo-alvo agressivo/improvável**: "Seu tempo-alvo ({alvo}) é {agressivo/improvável} para
  {semanas} semanas: exige cerca de {x}% de melhora, e o ganho realista para o seu histórico é de
  cerca de {y}%. Posso usar o tempo conservador ({realista}) ou manter o seu tempo."
- **Maior corrida declarada**: "Você informou uma maior corrida de {declarada} km, mas suas corridas
  recentes chegam a {demonstrada} km. Posso usar {demonstrada} km como base ou manter {declarada} km."
- **Dias acima do padrão**: "Você escolheu {pedidos} dias de treino por semana; nas últimas semanas
  você correu cerca de {recentes} vezes. Para começar com segurança, sugiro {sugeridos} dias. Posso
  usar {sugeridos} dias ou manter {pedidos} dias."
- **Calibração indisponível**: "Ainda não dá para calibrar esta semana. Falta concluir a Sessão de
  benchmark ou pelo menos duas sessões do plano. Quando houver essa evidência, a Calibração do plano
  aparece aqui."
- **Coach indisponível**: "Não consegui analisar sua Meta agora. Apliquei as verificações de
  segurança e vou gerar o plano com uma base conservadora. Você pode tentar novamente mais tarde."
- **Recusa da calibração**: campo "Por que você recusou a Calibração do plano? (opcional)"; ao
  confirmar, "Calibração do plano recusada. Seu plano continua como estava."
- **Sessão de benchmark sem trecho de 3 km**: "Não encontrei o trecho de 3 km forte na sua atividade.
  Registre a volta de 3 km no relógio e repita a Sessão de benchmark para eu atualizar seu Benchmark
  de 3 km."

---

## 6. Fora de escopo

- **Aplicação automática da Calibração do plano ou de qualquer mudança sem ação do atleta** — a IA
  não altera sessão; a calibração segue a mesma regra de **Proposta** (ver
  [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md) e o invariante da IA no
  [HLD](../../hld.md)).
- **Atualizar planos já existentes sem regeneração ou dar benchmark retroativo** — a metodologia
  revista só vale para planos novos e regenerações explícitas.
- **Força, cross-training e outras modalidades** — fora do [product brief](../../product-brief.md);
  a revisão metodológica fica restrita à corrida e aos tipos de sessão existentes mais a Sessão de
  benchmark.
- **Entrada manual de atividade, RPE manual ou nova fonte de dados** — sono, HRV, nutrição e esforço
  percebido informado à mão estão fora; a base continua sendo o que o Strava já coleta.
- **Notificações fora do produto** (push, e-mail, aplicativo nativo) — o aplicativo mobile está fora
  do [product brief](../../product-brief.md).
- **Treinador humano com painel, times, multiusuário, cobrança e assinaturas** — fora do
  [product brief](../../product-brief.md).
- **Substituir o Balanço semanal, o chat, o Insight por corrida ou o Analytics semanal** — a
  Calibração do plano é uma leitura própria da primeira semana; os quatro continuam como estão.
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Implementação das fórmulas, tabelas, constantes e mecanismos de extração** — pertencem à spec,
  ao LLD/HLD e à [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md); o PRD registra o
  comportamento, os limiares e os textos de referência.

---

## 7. Dependências

Esta funcionalidade depende da [`F01` — Backend business-rule refactor](../01-backend-business-rule-refactor/prd.md),
já concluída, que unificou as regras de plano, edição e limites por idade; da
[`F05` — Weekly coach review](../05-weekly-coach-review/prd.md), já concluída, de cuja leitura da
semana a Calibração do plano reaproveita os dados; e da
[`F06` — Health guidance alerts](../06-health-guidance-alerts/prd.md), já concluída, cujo Relato de
desconforto entra como evidência da calibração. Não depende de `F02`, `F03` nem `F04`: com o coach
indisponível, as verificações determinísticas e o plano conservador continuam valendo.

A revisão metodológica está registrada na [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md),
no [HLD](../../hld.md) §6.3 e no [LLD](../../lld.md) §8.3–§8.7 e §8.11.

---

## 8. Questões em aberto

Nenhuma. As decisões de metodologia, limiares, textos, métrica e extração foram fechadas e estão
registradas neste PRD, na [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md), no
[HLD](../../hld.md) e no [LLD](../../lld.md); o detalhamento de implementação e a mecânica de
extração ficam na spec.
