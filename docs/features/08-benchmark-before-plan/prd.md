# PRD — Benchmark before plan

> **Status:** rascunho
> **Funcionalidade:** `F08`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md)

---

## 1. Problema e objetivo

Hoje o **Plano** é gerado antes de o atleta demonstrar sua capacidade real em 3 km. O **Benchmark
de 3 km** pode ser apenas um valor declarado na **Meta**, ou um teste que só acontece depois de o
**Plano** já estar montado, na primeira semana. Com isso, o atleta recebe primeiro um plano baseado
em uma estimativa e só depois descobre se paces e volume correspondem ao que realmente consegue
correr. Até o atleta com histórico recente pode ter mudado de condição desde as últimas corridas.

O objetivo é inverter essa ordem para todo atleta que inicia um **Plano** novo, mesmo com histórico
recente: antes de gerar o **Plano** completo, o coach prescreve a **Sessão de benchmark** para o dia
escolhido pelo atleta. Quando a **Atividade** da sessão é pareada — pelo próprio atleta ou
automaticamente pelo sistema —, o resultado vira o **Benchmark de 3 km** verificado e só então o
coach gera o **Plano**, usando esse resultado, os **Melhores tempos recentes** e o histórico recente
quando existir, conforme a [`F07`](../07-critical-plan-coaching/prd.md). Atleta abaixo de 12 anos é
exceção: a política de idade impede a **Sessão de benchmark** e ele recebe o **Plano** conservador
direto. O coach continua sem alterar o **Plano** sozinho; quem faz o teste e confirma o pareamento é
o atleta.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta que cria, edita ou regenera a **Meta** passa a medir sua capacidade real antes de receber o **Plano** novo. |
| Proposta de valor › "O plano nasce do histórico real e da meta do atleta, não de um modelo genérico." | O **Plano** passa a nascer também do **Benchmark de 3 km** medido no teste, e não de um valor declarado ou de uma estimativa anterior. |
| Proposta de valor › "O coach questiona dados que não batem com o histórico antes de prescrever; quem confirma ou ajusta é o atleta." | A **Avaliação do coach** mantém as verificações de coerência da **F07** e o resultado do teste é a evidência que o coach usa antes de prescrever; sem o teste pareado, o **Plano** completo não é gerado. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | A **Sessão de benchmark** é prescrita para o dia escolhido e o pareamento pode ser feito pelo atleta; nenhuma sessão ou **Plano** muda sem a ação dele ou do pareamento automático. |
| Escopo › "Meta, plano de treino, sessões e edição de sessão" | O formulário da **Meta** passa a incluir o dia da **Sessão de benchmark**, e o **Plano** só é gerado depois do teste. |
| Escopo › "Sincronização de corridas por webhook e por reimportação manual." | A **Atividade** da **Sessão de benchmark** chega pela sincronização do Strava e é pareada à sessão. |
| Escopo › "Analytics da semana atual, conquistas, melhores tempos e previsões." | O **Plano** gerado depois do teste usa os **Melhores tempos recentes** da **F07**, sem criar conquista nova. |
| Escopo › "Políticas de saúde por idade e alertas de segurança." | A **Sessão de benchmark** e o **Plano** gerado depois dela respeitam a política de idade, inclusive a exceção abaixo de 12 anos. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | Enquanto o teste não é pareado ou se o coach não conseguir gerar a sessão ou o **Plano**, a pessoa vê o estado em pt-BR e pode continuar ou tentar de novo. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | **Sessão de benchmark**, **Atividade**, resultado e **Plano** só alcançam o próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas continuam
sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Informar a Meta e o dia da Sessão de benchmark.** A pessoa abre a criação, a edição que
   regenera ou a regeneração explícita de um **Plano** novo e informa os dados de sempre —
   incluindo distância, data alvo e tempo-alvo —, além do dia em que pretende fazer a **Sessão de
   benchmark**. O formulário de **Plano** novo não pede mais um tempo de 3 km declarado. A pessoa vê
   a **Avaliação do coach** com as demais verificações — tempo-alvo, maior corrida declarada e dias
   de treino — e confirma. Nesse momento o **Plano** novo começa: o **Plano** anterior deixa de ser
   vigente e fica preservado como histórico, e a pessoa ainda não recebe o **Plano** completo.
2. **Exceção abaixo de 12 anos.** Quando a política de idade impede a **Sessão de benchmark**, a
   pessoa é exceção à obrigatoriedade: não recebe a sessão e recebe o **Plano** conservador direto,
   respeitando a política de idade e sem **Benchmark de 3 km** verificado. Entre 12 e 13 anos a
   sessão é gerada na composição reduzida da **F07**.
3. **Receber a Sessão de benchmark.** O coach gera a **Sessão de benchmark** para o dia escolhido,
   com a composição da **F07** — aquecimento, 3 km fortes e desaquecimento, ajustada pela política de
   idade —, sem pace prescrito do **Plano** e com orientação por esforço em pt-BR. A sessão fica
   visível como treino pendente da pessoa, mesmo sem **Plano** gerado, e pode ser editada e pareada
   como as demais sessões. Se o coach não puder gerá-la, a pessoa vê o erro em pt-BR e pode tentar de
   novo.
4. **Remarcar ou editar a Meta.** Enquanto não houver resultado válido, a pessoa pode remarcar o dia
   da **Sessão de benchmark**, inclusive depois de o dia escolhido passar. Editar a **Meta** mantém
   a mesma sessão pendente, sem criar uma duplicada; mudar o dia é uma remarcação. Se a pessoa nunca
   fizer o teste, a sessão continua pendente e o **Plano** não é gerado, sem fallback automático.
   Excluir a **Meta** remove a sessão pendente e cancela a espera; se for uma **Meta** nova excluída
   antes do teste, a **Meta** e o **Plano** anteriores voltam a ser vigentes.
5. **Fazer a Sessão de benchmark.** A pessoa realiza a **Sessão de benchmark** no dia escolhido, ou
   em outro dia depois de a sessão ter sido gerada. A corrida chega ao Veltra pela sincronização do
   Strava como uma **Atividade**.
6. **Parear a Atividade.** A **Atividade** é pareada à **Sessão de benchmark** pelo sistema,
   automaticamente, ou pela ação da pessoa. O pareamento manual aceita qualquer **Atividade** de
   corrida do atleta a partir do momento em que a **Sessão de benchmark** foi gerada; **Atividades**
   anteriores à sessão não podem ser pareadas.
7. **Verificar o resultado do teste.** Quando a **Atividade** pareada contém o trecho de 3 km
   identificável, o resultado vira o **Benchmark de 3 km** verificado da pessoa. Se a **Atividade**
   não tiver o trecho identificável, o pareamento é mantido, o **Benchmark de 3 km** não muda, o
   **Plano** não é gerado e a pessoa vê a orientação para repetir registrando a volta de 3 km. Uma
   nova **Atividade** corrigida pode ser pareada à mesma **Sessão de benchmark**, sem criar outra
   **Meta**.
8. **Gerar o Plano completo.** Verificado o **Benchmark de 3 km** do teste, o coach gera o **Plano**
   completo automaticamente, sem exigir nova ação da pessoa além do pareamento, usando esse
   resultado, os **Melhores tempos recentes** e o histórico recente quando existir, com a mesma
   metodologia e as mesmas regras de segurança da [`F07`](../07-critical-plan-coaching/prd.md).
   Quando não há histórico recente, usa o **Benchmark de 3 km** verificado e a base conservadora da
   **F07**. O **Plano** novo vira o **Plano** vigente e substitui o histórico anterior. Se a geração
   falhar, a pessoa continua vendo o teste como concluído, vê o erro em pt-BR e pode tentar de novo.
9. **Calibrar depois da primeira semana.** Depois da primeira **Semana do plano** do **Plano** novo,
   a **Calibração do plano** da **F07** continua valendo, mas passa a exigir pelo menos duas sessões
   não-descanso concluídas na primeira semana; o teste feito antes do **Plano** não conta como
   evidência da primeira semana.
10. **Novo Plano depois de um Plano gerado.** Depois de já existir um **Plano** gerado, uma nova
    edição da **Meta** que dispara regeneração, ou uma regeneração explícita, inicia outro **Plano**
    novo e exige novo teste. O **Plano** anterior fica como histórico e não volta sozinho na
    regeneração explícita da mesma **Meta**.
11. **Planos já existentes.** **Planos** que já existiam não mudam sozinhos, não recebem **Sessão de
    benchmark** retroativa e não ganham calibração automática; esta funcionalidade vale para a
    criação de uma **Meta**, a edição que regenera e a regeneração explícita.
12. **Só o que é meu.** Nenhuma **Sessão de benchmark**, **Atividade**, resultado ou **Plano** de
    outra pessoa aparece para a pessoa, e nenhuma ação dela altera dados de outra pessoa.

---

## 4. Histórias de usuário

- Como atleta que vai iniciar um **Plano** novo, quero fazer a **Sessão de benchmark** antes de
  receber o **Plano** completo, para o plano partir da minha capacidade real em 3 km.
- Como atleta com histórico recente, quero ainda assim fazer o teste antes do **Plano** novo, para o
  coach considerar minha condição atual e não só o que eu corri antes.
- Como atleta, quero escolher o dia da **Sessão de benchmark** no formulário da **Meta**, para
  encaixar o teste na minha semana.
- Como atleta, quero ver a **Avaliação do coach** antes de confirmar a **Meta**, sem precisar
  informar um tempo de 3 km declarado, para revisar as demais incoerências com o meu histórico.
- Como atleta, quero receber a **Sessão de benchmark** como treino pendente mesmo sem **Plano**
  gerado, com orientação de esforço e sem pace prescrito, para saber o que fazer no dia escolhido.
- Como atleta, quero remarcar o teste enquanto não houver resultado válido, inclusive depois do dia
  escolhido, para não ficar travado se algo mudar na minha semana.
- Como atleta, quero que a **Atividade** do teste seja pareada automaticamente ou por minha ação,
  podendo usar qualquer corrida a partir da criação da sessão, para resolver o pareamento sem
  depender de um único caminho.
- Como atleta, quero que o resultado dos 3 km vire meu **Benchmark de 3 km** verificado e gere o
  **Plano** automaticamente, para não precisar repetir a confirmação.
- Como atleta, quero ser orientado a repetir o teste quando o trecho de 3 km não for identificável e
  poder parear outra **Atividade** na mesma sessão, para não gerar um **Plano** com evidência
  duvidosa nem criar outra **Meta**.
- Como atleta, quero que o **Plano** use meu **Benchmark de 3 km** verificado, meus **Melhores
  tempos recentes** e meu histórico recente quando existir, para começar com paces e volume
  coerentes com o que eu demonstrei.
- Como atleta sem histórico recente, quero que o **Plano** use o resultado do teste e a base
  conservadora da **F07**, para não treinar em cima de um tempo inventado.
- Como atleta, quero que meu **Plano** anterior fique preservado como histórico quando eu iniciar um
  **Plano** novo e volte a ser vigente se eu excluir a **Meta** nova antes do teste, para não perder
  o que eu já tinha.
- Como atleta abaixo de 12 anos, quero receber o **Plano** conservador sem a **Sessão de benchmark**,
  para minha idade continuar respeitada.
- Como atleta, quero ver em pt-BR o que falta enquanto o **Plano** aguarda o teste e o que deu
  errado se o coach não conseguir gerar a sessão ou o **Plano**, para entender o próximo passo.
- Como atleta, quero que a **Calibração do plano** depois da primeira semana olhe minhas sessões
  concluídas nessa semana, sem contar o teste feito antes, para a calibração refletir o que eu fiz
  no **Plano**.
- Como atleta, quero que a **Sessão de benchmark** respeite minha idade e o dia único, para não
  receber uma sessão insegura.
- Como atleta, quero que ninguém veja meu teste, minha **Atividade** ou meu **Plano**, para meus
  dados ficarem só comigo.

---

## 5. Critérios de aceite

1. Ao criar, editar a **Meta** que regenera ou regenerar explicitamente um **Plano** novo, a pessoa
   informa no mesmo formulário a data alvo e o dia em que pretende fazer a **Sessão de benchmark**;
   o formulário de **Plano** novo não pede tempo de 3 km declarado.
2. O dia da **Sessão de benchmark** precisa ser hoje ou futuro e anterior à data alvo da **Meta**; se
   faltar ou for inválido, o formulário informa em pt-BR o que falta e não gera a sessão.
3. Ao confirmar a **Meta** de um **Plano** novo, a pessoa não recebe o **Plano** completo; recebe a
   **Sessão de benchmark** no dia escolhido, visível como treino pendente mesmo sem **Plano** gerado.
4. Ao iniciar um **Plano** novo, o **Plano** anterior deixa de ser vigente e fica preservado como
   histórico; se a pessoa excluir a **Meta** nova antes do teste, a **Meta** e o **Plano** anteriores
   voltam a ser vigentes. Na regeneração explícita da mesma **Meta**, o **Plano** anterior fica como
   histórico e não volta sozinho.
5. A **Avaliação do coach** continua aparecendo ao salvar a **Meta** para tempo-alvo, maior corrida
   declarada e dias de treino, e não mostra mais verificação de **Benchmark de 3 km** declarado; com
   o coach indisponível, as verificações que não dependem dele continuam e a sessão é gerada.
6. Abaixo de 12 anos, a pessoa é exceção à obrigatoriedade: não recebe a **Sessão de benchmark** e
   recebe o **Plano** conservador direto, respeitando a política de idade e sem **Benchmark de 3 km**
   verificado; entre 12 e 13 anos, a sessão é gerada na composição reduzida da **F07**.
7. A **Sessão de benchmark** mantém a composição da **F07** — aquecimento, 3 km fortes e
   desaquecimento, ajustada pela política de idade —, sem pace prescrito do **Plano**, com orientação
   por esforço em pt-BR, e pode ser editada e pareada como as demais sessões; ela não vira **Sessão
   de descanso** e respeita o dia único.
8. A pessoa pode remarcar o dia da **Sessão de benchmark** enquanto não houver resultado válido,
   inclusive depois de o dia escolhido passar; editar a **Meta** mantém a mesma sessão pendente, sem
   duplicar; se a pessoa nunca fizer o teste, a sessão continua pendente e o **Plano** não é gerado,
   sem fallback automático.
9. Excluir a **Meta** com **Sessão de benchmark** pendente remove a sessão e cancela a espera pelo
   **Plano**.
10. A **Atividade** da **Sessão de benchmark** pode ser pareada automaticamente pelo sistema ou por
    ação da pessoa; o pareamento manual aceita qualquer **Atividade** de corrida do atleta a partir
    do momento em que a **Sessão de benchmark** foi gerada, e recusa **Atividades** anteriores.
11. Quando a **Atividade** é pareada e tem o trecho de 3 km identificável, o resultado vira o
    **Benchmark de 3 km** verificado da pessoa.
12. Quando a **Atividade** pareada não tem o trecho de 3 km identificável, o pareamento é mantido, o
    **Benchmark de 3 km** não muda, o **Plano** não é gerado e a pessoa vê em pt-BR a orientação
    para repetir registrando a volta de 3 km; uma nova **Atividade** corrigida pode ser pareada à
    mesma **Sessão de benchmark**, sem criar outra **Meta**.
13. Verificado o **Benchmark de 3 km** do teste, o coach gera o **Plano** completo automaticamente,
    sem exigir nova ação da pessoa além do pareamento, usando esse resultado, os **Melhores tempos
    recentes** e o histórico recente quando existir, com a mesma metodologia e as mesmas regras de
    segurança da [`F07`](../07-critical-plan-coaching/prd.md).
14. Quando não há histórico recente, o **Plano** usa o **Benchmark de 3 km** verificado e a base
    conservadora da **F07**; o tempo de 3 km declarado não é usado para acelerar paces acima do
    demonstrado.
15. O **Plano** novo vira o **Plano** vigente e substitui o histórico anterior quando é gerado.
16. Se a geração do **Plano** falhar depois do pareamento, a pessoa continua vendo o teste como
    concluído, vê o erro em pt-BR e pode tentar gerar o **Plano** novamente.
17. Se o coach não puder gerar a **Sessão de benchmark** ou o **Plano**, a pessoa vê o erro em pt-BR,
    pode tentar de novo e não perde a **Meta** nem o teste já pareado.
18. O **Plano** novo respeita o dia único, a política de idade, a progressão conservadora, o deload,
    o taper e a guarda de salto de sessão única da **F07**; os tipos de sessão continuam os de corrida
    existentes.
19. Depois da primeira **Semana do plano** do **Plano** novo, a **Calibração do plano** segue a
    **F07**, mas exige pelo menos duas sessões não-descanso concluídas na primeira semana; o teste
    feito antes do **Plano** não conta como evidência da primeira semana.
20. Depois de já existir um **Plano** gerado, uma nova edição da **Meta** que dispara regeneração ou
    uma regeneração explícita inicia outro **Plano** novo e exige novo teste.
21. **Planos** já existentes não mudam sozinhos, não recebem **Sessão de benchmark** retroativa e não
    ganham calibração automática.
22. Nenhuma **Sessão de benchmark**, **Atividade**, resultado ou **Plano** de outra pessoa é exibido,
    e nenhuma ação da pessoa altera dados de outra pessoa.
23. A **Sessão de benchmark**, o **Plano** e seus estados de espera, vazio e erro aparecem em pt-BR.

### Textos de referência

Os valores entre chaves são preenchidos com os dados da pessoa. A spec pode ajustar a redação sem
mudar o sentido.

- **Plano aguardando o teste**: "Seu Plano será gerado depois que você concluir e parear a Sessão de
  benchmark."
- **Orientação da Sessão de benchmark**: "Corra os 3 km em ritmo forte, mas sustentável, sem pace
  prescrito. Seu resultado define os paces do Plano."
- **Teste sem trecho de 3 km**: "Não encontrei o trecho de 3 km na sua atividade. Registre a volta
  de 3 km e repita a Sessão de benchmark para eu gerar seu Plano."
- **Falha ao gerar o Plano**: "Não consegui gerar seu Plano agora. Sua Meta e seu teste estão
  salvos; tente novamente."
- **Exceção abaixo de 12 anos**: "Como sua idade não permite a Sessão de benchmark, seu Plano foi
  gerado com a base conservadora da sua faixa de idade."

---

## 6. Fora de escopo

- **Gerar o Plano completo antes de a Sessão de benchmark ser concluída e pareada com resultado
  identificável** — é exatamente a ordem que esta funcionalidade muda, inclusive para atleta com
  histórico recente.
- **Criar a Sessão de benchmark ou flexibilizar a política de idade abaixo de 12 anos** — a exceção
  é receber o **Plano** conservador sem teste.
- **Redefinir a metodologia de evidências, os Melhores tempos recentes, o contexto rico do coach ou
  o restante da Calibração do plano** — continuam definidos na
  [`F07`](../07-critical-plan-coaching/prd.md); esta funcionalidade antecipa a **Sessão de
  benchmark**, condiciona a geração do **Plano** e ajusta a evidência da **Calibração** para duas
  sessões concluídas na primeira semana.
- **Benchmark em outras distâncias ou outro protocolo de teste** — a referência continua sendo o
  **Benchmark de 3 km** com a composição da **F07**.
- **Entrada manual de tempo de 3 km como substituto do teste no Plano novo** — o campo declarado sai
  do formulário de **Plano** novo; a evidência vem da **Atividade** pareada. Planos antigos preservam
  o valor existente como histórico.
- **Atualizar ou recalcular Planos já existentes sem regeneração explícita da Meta** — a mesma regra
  de planos antigos da **F07**.
- **Voltar automaticamente ao Plano anterior depois de uma regeneração explícita da mesma Meta** —
  o Plano anterior fica como histórico; excluir a Meta nova antes do teste é o caminho que devolve a
  Meta e o Plano anteriores.
- **Alterar o Plano automaticamente sem ação do atleta ou sem o pareamento** — o coach só prescreve;
  mudanças de plano seguem a regra de **Proposta** da
  [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md) e o invariante da IA no
  [HLD](../../hld.md).
- **Aplicativo mobile nativo, notificações fora do produto, treinador humano com painel, times,
  multiusuário, cobrança e assinaturas** — fora do [product brief](../../product-brief.md).
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Implementação de fórmulas, extração do trecho de 3 km, rotas e contratos** — pertencem à spec e
  ao [LLD](../../lld.md); o PRD registra o comportamento observável.

---

## 7. Dependências

Esta funcionalidade depende da [`F07` — Critical plan coaching](../07-critical-plan-coaching/prd.md),
que define a **Sessão de benchmark**, a extração do resultado do **Benchmark de 3 km**, os
**Melhores tempos recentes**, a **Avaliação do coach**, a metodologia de geração do **Plano** e a
**Calibração do plano**. Pelas dependências da própria **F07**, alcança também a
[`F01`](../01-backend-business-rule-refactor/prd.md) (regras de plano, edição e política de idade),
a [`F05`](../05-weekly-coach-review/prd.md) (leitura da semana) e a
[`F06`](../06-health-guidance-alerts/prd.md) (evidência de saúde). Não depende de `F02`, `F03` nem
`F04`; com o coach indisponível vale o estado tratado em pt-BR.

Onde esta funcionalidade diverge do fluxo original da **F07** para **Planos** novos — **Sessão de
benchmark** antes do **Plano**, obrigatória inclusive com histórico recente, e **Calibração**
exigindo duas sessões concluídas na primeira semana —, prevalece este PRD; a **F07** continua sendo
a fonte da metodologia, da extração do resultado e das regras dos **Planos** já existentes.

---

## 8. Questões em aberto

Nenhuma. As decisões de obrigatoriedade, conciliação com a **F07**, remoção do Benchmark declarado,
regras de data e remarcação, composição da sessão, pareamento, comportamento sem trecho de 3 km,
exceção abaixo de 12 anos, **Plano** vigente durante o teste, **Avaliação do coach** e evidência da
**Calibração** foram fechadas. O detalhamento de implementação e a mecânica de extração ficam na
spec.
