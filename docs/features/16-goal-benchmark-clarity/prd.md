# PRD — Goal benchmark clarity

> **Status:** rascunho
> **Funcionalidade:** `F16`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)

---

## 1. Problema e objetivo

Hoje o atleta que cria ou regenera a **Meta** encontra textos que não explicam o que vai acontecer
depois de salvar. O campo do dia ainda fala em **Sessão de benchmark**, um termo que um atleta
iniciante não entende, e o botão diz "Salvar Meta e Gerar Plano" mesmo quando o fluxo da
[`F08`](../08-benchmark-before-plan/prd.md) só gera o **Plano** depois de a **Sessão de benchmark**
ser concluída e pareada. Quando o coach está indisponível, a mensagem ainda promete "gerar o plano
com uma base conservadora", reforçando a dúvida sobre se o **Plano** nasce antes ou depois do teste
de 3 km. A pessoa também não entende o que significa "parear" a corrida nem o que precisa fazer
para o **Plano** aparecer.

O objetivo é tornar a criação da **Meta** e a espera pelo teste compreensíveis para um atleta
iniciante, usando linguagem direta em pt-BR na interface — **teste de 3 km** no lugar de
"benchmark" — e textos coerentes com a ordem já definida na `F08`: primeiro a pessoa faz o teste,
depois o **Plano** é gerado. As regras continuam as mesmas: a interface só explica melhor o que já
acontece.

Os termos canônicos do [glossário](../../../GLOSSARY.md) — **Sessão de benchmark**, **Benchmark de
3 km**, **Pareamento**, **Plano vigente** — continuam valendo em documentos, código e contrato de
API. A tradução para linguagem leiga vale apenas para o texto exibido ao atleta; marcas de
**Meta**, **Sessão de benchmark** e **Benchmark de 3 km** continuam sendo as do domínio.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta iniciante entende o que é o teste de 3 km, quando ele acontece e quando o **Plano** será gerado. |
| Proposta de valor › "O plano nasce do histórico real e da meta do atleta, não de um modelo genérico." | A pessoa entende que o **Plano** vem depois do teste de 3 km e que o tempo medido nele define os paces, sem achar que o **Plano** nasceu antes. |
| Proposta de valor › "O coach questiona dados que não batem com o histórico antes de prescrever; quem confirma ou ajusta é o atleta." | A **Avaliação do coach** continua com as verificações e escolhas de sempre; quando o coach está indisponível, o atleta entende o que foi verificado e que pode salvar a **Meta** normalmente. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | Nenhuma regra de decisão muda; só a explicação na interface fica clara para quem está começando. |
| Escopo › "Meta, plano de treino, sessões e edição de sessão" | A criação, a edição e a regeneração da **Meta** passam a explicar o teste de 3 km e a geração posterior do **Plano** em linguagem simples. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta" | A indisponibilidade do coach na **Avaliação do coach** passa a ser explicada sem prometer geração imediata do **Plano**; o chat mantém o comportamento atual. |
| Escopo › "Sincronização de corridas por webhook e por reimportação manual." | A pessoa entende que a corrida do teste chega ao Veltra e que o **Plano** é gerado depois que ela conclui e envia essa corrida, sem precisar entender o termo "parear". |
| Escopo › "Políticas de saúde por idade e alertas de segurança." | A explicação distingue o caso de atleta abaixo de 12 anos, que recebe o **Plano** conservador direto e não precisa informar o dia do teste. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | Os estados de espera, falha e retry do teste de 3 km e do **Plano** aparecem em pt-BR, com o próximo passo explicado. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | Os textos e estados desta funcionalidade só descrevem dados do próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Informar a Meta e o dia do teste de 3 km.** A pessoa abre a criação, a edição que regenera ou
   a regeneração explícita de um **Plano** novo e preenche os dados da **Meta**. No campo do dia,
   vê o rótulo **"Dia do teste de 3 km"** e uma explicação curta: é uma corrida com aquecimento,
   3 km fortes e desaquecimento, cujo tempo define os paces do **Plano**, e o **Plano** só será
   gerado depois que ela concluir e enviar essa corrida. O campo continua obrigatório para atleta a
   partir de 12 anos e opcional abaixo de 12 anos, com o mesmo aviso de **Plano** conservador.
2. **Receber a Avaliação do coach.** Ao pedir a **Avaliação do coach**, a pessoa vê as evidências
   consideradas e as inconsistências com as mesmas escolhas ("usar o valor conservador" ou "manter
   meu valor"). Se o coach estiver disponível, vê o resumo e pode salvar. Se estiver indisponível,
   vê que as verificações de segurança foram aplicadas, que pode salvar a **Meta** normalmente e
   que o **Plano** só será gerado depois do teste de 3 km; os textos não prometem mais gerar o
   **Plano** com base conservadora nesse momento, e ela continua podendo tentar de novo a avaliação.
3. **Salvar a Meta.** O botão principal passa a dizer **"Salvar Meta"**. Ao confirmar, o atleta a
   partir de 12 anos não recebe o **Plano** completo: recebe o teste de 3 km no dia escolhido, como
   treino pendente, e é levado à página do **Plano**, onde entende o que falta fazer. Se já havia um
   **Plano** de outra **Meta**, ele deixa de ser vigente e fica preservado como histórico. Atleta
   abaixo de 12 anos recebe o **Plano** conservador direto, com o aviso coerente de que a idade não
   permite o teste.
4. **Entender a espera pelo Plano.** Na página do **Plano** e nos demais lugares onde o teste
   aparece pendente, a pessoa lê em linguagem simples que o **Plano** será gerado depois que ela
   concluir o teste de 3 km e enviar essa corrida, sem precisar interpretar "Sessão de benchmark" ou
   "parear". O teste aparece como treino pendente, com a orientação de esforço de sempre.
5. **Fazer o teste de 3 km e enviar a corrida.** A pessoa faz a corrida no dia escolhido (ou em
   outro dia, se precisar) e a **Atividade** chega ao Veltra pela sincronização. Quando a corrida é
   vinculada ao teste — automaticamente ou pela ação da pessoa —, a interface explica o resultado
   em linguagem simples. Se a corrida tiver o trecho de 3 km identificável, o tempo vira o
   **Benchmark de 3 km** verificado e o **Plano** completo é gerado automaticamente; se não tiver, a
   pessoa vê a orientação para repetir registrando a volta de 3 km e pode enviar outra corrida
   corrigida à mesma **Meta**.
6. **Ver o estado de falha e tentar de novo.** Se o teste de 3 km ou o **Plano** não puderem ser
   gerados, a pessoa vê o erro em pt-BR, com o próximo passo claro, e pode tentar de novo sem
   perder a **Meta** nem o teste já feito. O botão de retry continua disponível.
7. **Editar ou regenerar a Meta.** Na edição e no diálogo de regeneração da **Meta**, o campo do
   dia, a explicação e os avisos usam a mesma linguagem de teste de 3 km. Editar o dia remarca o
   teste pendente sem duplicar; regenerar inicia um novo ciclo e preserva o **Plano** anterior como
   histórico, como já acontece hoje.
8. **Só o que é meu.** Nenhum texto, teste de 3 km, **Atividade**, resultado ou **Plano** de outra
   pessoa aparece para o atleta, e nenhuma ação dele altera dados de outra pessoa.

---

## 4. Histórias de usuário

- Como atleta iniciante, quero ver "teste de 3 km" no lugar de "Sessão de benchmark", para entender
  o que me espera sem precisar conhecer termos técnicos.
- Como atleta iniciante, quero que o campo do dia explique brevemente o que é o teste de 3 km —
  aquecimento, 3 km fortes e desaquecimento —, para saber o que vou fazer e para que serve.
- Como atleta, quero que a explicação diga que o **Plano** só é gerado depois que eu concluir o
  teste e enviar essa corrida, para não achar que o **Plano** já nasceu ao salvar a **Meta**.
- Como atleta, quero um botão que diga "Salvar Meta", para não ser induzido a achar que o **Plano**
  é gerado naquele momento.
- Como atleta, quero que, com o coach indisponível, a **Avaliação do coach** diga o que foi
  verificado e que posso salvar normalmente, para não ficar na dúvida se perdi alguma coisa ou se
  ganhei um **Plano** conservador sem querer.
- Como atleta, quero conseguir tentar a **Avaliação do coach** de novo quando o coach voltar, sem
  bloquear a criação da **Meta**.
- Como atleta, quero ver na página do **Plano** uma mensagem clara de que o **Plano** será gerado
  depois que eu concluir o teste de 3 km e enviar essa corrida, para saber qual é o próximo passo.
- Como atleta, quero entender o que fazer quando a corrida do teste não tem o trecho de 3 km
  identificável, para poder repetir e enviar de novo sem criar outra **Meta**.
- Como atleta, quero ver os erros de geração do teste ou do **Plano** em pt-BR com uma ação de
  "Tentar novamente", para não perder o que já fiz.
- Como atleta, quero que a edição e a regeneração da **Meta** usem a mesma linguagem simples do
  teste de 3 km, para não reaprender o vocabulário em cada tela.
- Como atleta abaixo de 12 anos, quero entender que não faço o teste de 3 km e recebo o **Plano**
  conservador direto, para não procurar um teste que minha idade não permite.
- Como atleta, quero que meus dados e meu teste só apareçam para mim, para manter minha **Meta** e
  meu treino privados.

---

## 5. Critérios de aceite

1. Ao criar, editar a **Meta** que regenera ou regenerar explicitamente um **Plano** novo, o campo
   do dia é exibido como **"Dia do teste de 3 km"**, com asterisco de obrigatório para atleta a
   partir de 12 anos e opcional abaixo de 12 anos.
2. A explicação do campo do dia informa, em pt-BR, que o teste de 3 km é uma corrida com
   aquecimento, 3 km fortes e desaquecimento, que o tempo nos 3 km define os paces do **Plano** e
   que o **Plano** será gerado depois que a pessoa concluir e enviar essa corrida.
3. O campo do dia continua validando hoje ou futuro e anterior à data alvo da **Meta**; quando
   faltar ou for inválido, a pessoa vê o erro em pt-BR e o teste não é criado.
4. O botão principal de criação da **Meta** passa a dizer **"Salvar Meta"** e não menciona geração
   do **Plano**; o texto de edição continua coerente com salvar alterações.
5. A **Avaliação do coach** mantém as verificações e as escolhas de "usar o valor conservador" ou
   "manter meu valor" já existentes, sem mudar as regras.
6. Com o coach indisponível, a **Avaliação do coach** mostra que as verificações de segurança foram
   aplicadas, que a pessoa pode salvar a **Meta** normalmente e que o **Plano** só será gerado
   depois do teste de 3 km, sem prometer "gerar o plano com uma base conservadora" nem dizer que
   salvar com base conservadora gera o **Plano**.
7. A pessoa continua podendo tentar a **Avaliação do coach** novamente enquanto o coach estiver
   indisponível, sem bloquear a criação da **Meta**.
8. Ao salvar a **Meta** para atleta a partir de 12 anos, a pessoa não recebe o **Plano** completo:
   recebe o teste de 3 km pendente no dia escolhido e é levada à página do **Plano**, onde vê a
   mensagem de que o **Plano** será gerado depois que concluir o teste de 3 km e enviar essa corrida.
9. Um **Plano** de outra **Meta** deixa de ser vigente e fica preservado como histórico quando a
   pessoa inicia um ciclo novo, e volta a ser vigente se a **Meta** nova for excluída antes do
   teste, como já acontece hoje.
10. Atleta abaixo de 12 anos não recebe teste de 3 km, tem o dia opcional e recebe o **Plano**
    conservador direto, com aviso em pt-BR de que a idade não permite o teste de 3 km.
11. Em todas as telas exibidas ao atleta — criação, edição e regeneração da **Meta**, página do
    **Plano**, estados de espera, falha e retry —, a interface usa **"teste de 3 km"** no lugar de
    **Sessão de benchmark** e **Benchmark de 3 km**; os termos canônicos permanecem em documentos,
    código e contrato de API.
12. O teste de 3 km pendente aparece como treino pendente, com a orientação de esforço em pt-BR,
    e pode ser editado e vinculado à **Atividade** como qualquer sessão do gênero.
13. Quando a **Atividade** vinculada tem o trecho de 3 km identificável, o tempo vira o
    **Benchmark de 3 km** verificado e o **Plano** completo é gerado automaticamente; a interface
    informa o resultado em linguagem simples.
14. Quando a **Atividade** vinculada não tem o trecho de 3 km identificável, o vínculo é mantido, o
    **Benchmark de 3 km** não muda, o **Plano** não é gerado e a pessoa vê em pt-BR a orientação
    para repetir registrando a volta de 3 km; uma nova **Atividade** corrigida pode ser vinculada à
    mesma **Meta**, sem criar outra.
15. Se o teste de 3 km não puder ser gerado, a pessoa vê o erro em pt-BR com o próximo passo e
    pode tentar de novo; a **Meta** não é perdida.
16. Se o **Plano** não puder ser gerado depois do teste, a pessoa continua vendo o teste como
    concluído, vê o erro em pt-BR com o próximo passo e pode tentar gerar o **Plano** novamente,
    sem perder a **Meta** nem o teste.
17. Editar a **Meta** em espera mantém o mesmo teste pendente sem duplicar; mudar o dia remarca o
    teste para o novo dia, inclusive se o dia anterior já passou; regenerar a **Meta** usa a mesma
    linguagem de teste de 3 km no diálogo e no aviso.
18. A **Calibração do plano** continua com a regra já existente da **F08** para **Planos** novos e a
    regra legada para **Planos** já existentes, sem mudança.
19. Nenhuma regra da **F08** — obrigatoriedade do teste antes do **Plano**, exceções de idade,
    elegibilidade do vínculo, histórico de **Planos** e restauração da **Meta** anterior — é
    alterada por esta funcionalidade.
20. O comportamento de indisponibilidade do coach, o chat, o failover de IA e as notificações não
    mudam; a **F04** continua dona do failover e o texto desta funcionalidade só explica o estado já
    existente na **Avaliação do coach**.
21. Nenhum teste de 3 km, **Atividade**, resultado, **Meta** ou **Plano** de outra pessoa é exibido
    ou alterado por causa desta funcionalidade.
22. Todos os estados de espera, vazio, falha e retry cobertos por esta funcionalidade aparecem em
    pt-BR, com orientação do que fazer a seguir.

### Textos de referência

Os trechos entre chaves são preenchidos com os dados da pessoa. A spec pode ajustar a redação sem
mudar o sentido.

- **Campo do dia**: "Dia do teste de 3 km"
- **Explicação do campo do dia**: "O teste de 3 km é uma corrida com aquecimento, 3 km fortes e
  desaquecimento. Seu tempo nos 3 km define os paces do Plano. Escolha o dia em que vai fazer; o
  Plano será gerado depois que você concluir e enviar essa corrida."
- **Botão de criação**: "Salvar Meta"
- **Fallback do coach**: "Não consegui analisar sua Meta agora. Apliquei as verificações de
  segurança; o teste de 3 km será criado e o Plano será gerado depois que você concluir e enviar
  essa corrida."
- **Aviso de coach indisponível**: "O coach está indisponível agora. As verificações de segurança
  foram aplicadas e você pode salvar normalmente. O Plano só será gerado depois do teste de 3 km."
- **Espera pelo teste**: "Seu Plano será gerado depois que você concluir o teste de 3 km e enviar
  essa corrida."
- **Teste sem trecho de 3 km**: "Não encontrei o trecho de 3 km na sua corrida. Registre a volta de
  3 km e repita o teste de 3 km para eu gerar seu Plano."
- **Falha ao gerar o teste**: "Não consegui gerar seu teste de 3 km agora. Sua Meta está salva;
  tente novamente."
- **Falha ao gerar o Plano**: "Não consegui gerar seu Plano agora. Sua Meta e seu teste estão
  salvos; tente novamente."
- **Exceção abaixo de 12 anos**: "Como sua idade não permite o teste de 3 km, seu Plano foi gerado
  com a base conservadora da sua faixa de idade."

---

## 6. Fora de escopo

- **Alterar as regras da `F08`** — obrigatoriedade da **Sessão de benchmark** antes do **Plano**,
  exceção abaixo de 12 anos, composição de 4,5 km entre 12 e 13 anos, elegibilidade do pareamento,
  preservação de **Planos** como histórico, restauração da **Meta** anterior e evidência da
  **Calibração do plano** continuam como estão na [`F08`](../08-benchmark-before-plan/prd.md).
- **Alterar a composição ou o protocolo do teste de 3 km** — aquecimento, 3 km fortes,
  desaquecimento, extração do trecho de 3 km e métodos de pareamento continuam definidos na
  [`F07`](../07-critical-plan-coaching/prd.md) e na `F08`.
- **Alterar a metodologia de geração ou de calibração do Plano** — continua na
  [`F07`](../07-critical-plan-coaching/prd.md).
- **Alterar o comportamento do coach indisponível, o chat ou o failover de IA** — o failover e o
  estado de indisponibilidade são da [`F04`](../04-ai-provider-resilience/prd.md); o problema de
  saldo/chaves dos provedores é operacional e não faz parte do produto descrito aqui.
- **Trocar os termos canônicos no glossário, documentos, código ou API** — **Sessão de benchmark**,
  **Benchmark de 3 km** e **Pareamento** permanecem como no [glossário](../../../GLOSSARY.md); só o
  texto exibido ao atleta usa a linguagem de teste de 3 km.
- **Criar etapa, tela, componente ou fluxo novo** — a entrega é de texto e clareza dentro das telas
  existentes.
- **Notificações, lembretes ou avisos fora do produto** — fora do escopo do
  [product brief](../../product-brief.md); o teste e o **Plano** continuam visíveis apenas dentro
  do produto.
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Rotas, contratos de API, nomes de campos, banco de dados ou desenho interno** — pertencem à
  spec e ao [LLD](../../lld.md); este PRD registra só o comportamento observável pelo atleta.

---

## 7. Dependências

Esta funcionalidade depende da [`F08` — Benchmark before plan](../08-benchmark-before-plan/prd.md),
que define a ordem do teste antes do **Plano**, a espera pelo pareamento, os estados de falha e a
exceção de idade cuja interface esta funcionalidade passa a explicar. Pela dependência da própria
`F08`, alcança também a [`F07`](../07-critical-plan-coaching/prd.md), a
[`F01`](../01-backend-business-rule-refactor/prd.md), a
[`F05`](../05-weekly-coach-review/prd.md) e a
[`F06`](../06-health-guidance-alerts/prd.md). Não depende de `F02`, `F03`, `F04` nem `F09`; o estado
de coach indisponível já existe na base e o texto apenas o explica.

---

## 8. Questões em aberto

Nenhuma. As decisões de escopo, vocabulário da interface, textos de referência, manutenção das
regras da **F08** e exclusão do incidente de provedores foram fechadas com o usuário. O
detalhamento de implementação fica na spec.
