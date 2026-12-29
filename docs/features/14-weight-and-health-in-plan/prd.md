# PRD — Weight and health in plan

> **Status:** pronto
> **Funcionalidade:** `F14`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md),
> [ADR-0005](../../adr/0005-evidence-based-plan-methodology.md),
> [ADR-0010](../../adr/0010-condition-restricts-plan.md)

---

## 1. Problema e objetivo

Hoje o atleta que treina com uma condição ou limitação de saúde — uma lesão em recuperação, uma
condição cardíaca, respiratória ou metabólica, gestação ou pós-parto — não tem onde declarar isso no
Veltra. O **Perfil do atleta** guarda data de nascimento e **Medidas corporais**, e o **Plano** nasce
do histórico, do **Benchmark de 3 km** e da **Política de idade**, sem saber da condição. Quando
muito, a condição aparece no chat se o atleta contar; o coach comenta, mas o **Plano** segue podendo
prescrever volume, **Longão** ou **Qualidade** incompatíveis com o que o atleta tem. Na ponta, o
atleta escolhe entre esconder a condição para não atrapalhar o **Plano** ou abandonar o treino.

As **Medidas corporais** da `F13` já registram peso, altura e circunferências e servem de contexto
para o coach e para **Propostas**, mas não mudam o **Plano** sozinhas. O peso e o IMC não classificam
o atleta nem geram diagnóstico; isso continua valendo aqui.

O objetivo é permitir que o atleta declare, edite e remova **Condições de saúde** no **Perfil do
atleta**, com **Consentimento de condição de saúde** próprio, e que o **Plano** passe a respeitar
essas condições como dado de segurança: na geração, na regeneração e na **Calibração do plano**, e
imediatamente nas sessões futuras do **Plano vigente**, por restrições determinísticas de volume,
**Longão** e **Qualidade**. A restrição é conservadora, calculada por categoria, sem grau escolhido
pelo atleta e sem decisão da IA. O restante do **Plano** continua sob **Propostas** do coach aplicadas
pelo atleta, a **Sessão de benchmark** é dispensada quando a condição zera a qualidade/estímulos
fortes, e o peso e o IMC continuam sem regra automática.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta declara e controla as próprias **Condições de saúde** no **Perfil do atleta** e vê o **Plano** respeitá-las. |
| Proposta de valor › "A condição de saúde declarada pelo atleta orienta o Plano e o contexto do coach, sem diagnóstico nem substituição de profissional." | Declaração com **Consentimento de condição de saúde** próprio, restrição determinística no **Plano** e uso como contexto pelo coach, sem diagnóstico. |
| Proposta de valor › "Os limites de segurança por idade são aplicados mesmo quando o atleta pede mais." | A **Política de idade** e seus limites continuam prevalecendo; a restrição por **Condição de saúde** soma-se a eles sem aumentá-los. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | O coach recebe a condição como contexto e só propõe ajustes finos pelos mecanismos existentes; a IA nunca grava o **Plano**. |
| Proposta de valor › "O plano nasce do histórico real e da meta do atleta, não de um modelo genérico." | O **Plano** novo, regenerado ou calibrado passa a nascer também das **Condições de saúde** declaradas. |
| Escopo › "Condição de saúde declarada no Perfil do atleta, com consentimento próprio, e restrição de segurança do Plano por volume, longão e qualidade." | Declaração de várias condições, texto livre opcional, edição, remoção, consentimento próprio, revogação e efeito no **Plano**, com a exceção da **Sessão de benchmark**. |
| Escopo › "Políticas de saúde por idade e alertas de segurança." | **Política de idade**, **Alerta de saúde**, **Alerta de orientação** e **Relato de desconforto** continuam como estão; a restrição por condição usa as mesmas alavancas de segurança sem mudar essas regras. |
| Escopo › "Medidas corporais no Perfil do atleta." | Peso, altura e circunferências continuam como **Medidas corporais** da `F13`, contexto do coach e das **Propostas**, sem regra automática por peso ou IMC. |
| Escopo › "Meta, plano de treino, sessões e edição de sessão." | O **Plano** gerado, regenerado ou calibrado e as sessões futuras do **Plano vigente** respeitam a restrição; a **Sessão de benchmark** é dispensada quando a condição zera a qualidade/estímulos fortes. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta." | O chat, o **Balanço semanal** e a **Avaliação do coach** recebem a condição como contexto; o coach só propõe pelos mecanismos existentes. |
| Escopo › "Sincronização de corridas por webhook e por reimportação manual." | A **Atividade** e o **Pareamento** continuam como na `F08`; a condição não muda a sincronização nem o pareamento. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | A área **Condições de saúde** e os avisos no **Plano** tratam carregamento, vazio, erro e sucesso em pt-BR. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | **Condições de saúde**, consentimento e efeitos no **Plano** só alcançam o próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Consentir.** No **Perfil do atleta**, a área **Condições de saúde** aparece fechada até o atleta
   aceitar o **Consentimento de condição de saúde**, separado do **Consentimento de saúde** e do
   **Consentimento de medidas corporais**. Sem o consentimento, a área explica que a condição será
   usada para orientar o **Plano** e o contexto do coach e oferece aceitar; nenhuma declaração é
   possível.
2. **Declarar.** O atleta escolhe uma ou mais **Condições de saúde** de uma lista fechada em pt-BR
   de categorias amplas — lesão ou dor musculoesquelética em recuperação, condição cardíaca,
   condição respiratória, gestação ou pós-parto, condição metabólica e outra —, podendo escrever um
   detalhe livre opcional. Cada categoria tem uma restrição conservadora fixa, sem grau escolhido
   pelo atleta e sem decisão do coach ou da IA; o texto livre fica no **Perfil do atleta** e no
   contexto do coach, sem mudar a restrição. O atleta edita e remove cada declaração quando quiser.
3. **Ver o efeito antes de gerar.** Ao criar ou editar a **Meta** que gera ou regenera o **Plano** e
   na **Avaliação do coach**, o atleta vê as **Condições de saúde** ativas e o que elas restringem.
   Se a condição ativa tem teto de qualidade zero, vê que não receberá a **Sessão de benchmark** e
   receberá o **Plano** conservador direto, com aviso em pt-BR; se o teto for 1 ou não houver
   restrição de qualidade — como na condição metabólica e em "outra" —, o fluxo da `F08` continua e
   a **Sessão de benchmark** é obrigatória antes do **Plano**.
4. **Gerar ou regenerar com restrição.** O **Plano** gerado ou regenerado respeita as **Condições de
   saúde** ativas com os tetos do mapeamento das **Condições de saúde** — **Volume planejado** e
   **Longão** por fator relativo, **Qualidade** por teto de sessões de qualidade/estímulos fortes —,
   podendo zerar a **Qualidade**/intervalado conforme a condição. A restrição nunca aumenta o
   **Plano**, preserva a data da **Meta** e o **Dia único**, respeita os pisos da `F07` e a
   **Política de idade** quando ela for mais restritiva, não muda o pace nem cria tipo de sessão novo
   e não altera o **Treino de força**. Quando a condição dispensa a **Sessão de benchmark**, o
   **Plano** parte da base conservadora da `F07` para o nível do atleta e aplica os tetos da condição
   por cima, sem **Benchmark de 3 km** verificado.
5. **Declarar ou alterar com o Plano vigente.** Quando o atleta declara ou altera uma **Condição de
   saúde** com **Plano vigente**, a restrição de segurança passa a valer imediatamente apenas para
   as sessões futuras — inclusive o que resta da **Semana do plano** atual —, nunca em dias passados
   ou já concluídos, preservando a data da **Meta**, o **Dia único** e a **Política de idade**. O
   atleta vê em pt-BR o que mudou. Se houver uma **Sessão de benchmark** pendente e o teto de
   qualidade efetivo for zero, a sessão pendente é removida e o **Plano** conservador é gerado com o
   aviso da exceção; se o teto for 1 ou não houver restrição de qualidade, a **Sessão de benchmark**
   continua pendente. Ajustes finos no **Plano** existente continuam apenas por **Proposta** do
   coach, aplicada pelo atleta.
6. **Calibrar depois da primeira semana.** A **Calibração do plano** da `F07`/`F08` continua sendo
   uma **Proposta** inteira aplicada pelo atleta e respeita as **Condições de saúde** ativas nas
   semanas futuras; quando a restrição mudar algo na calibração, o diff mostra a restrição. A
   semana 1 e o que já passou ou foi concluído não são reescritos.
7. **Remover a condição ou revogar o consentimento.** O atleta remove uma **Condição de saúde**
   individualmente ou revoga o **Consentimento de condição de saúde** depois de confirmar. Revogar
   apaga todas as **Condições de saúde** do atleta e a área volta ao estado sem consentimento. O
   **Plano** existente e os planos históricos não são reescritos; o próximo **Plano** novo, a
   regeneração da **Meta** e a próxima **Calibração do plano** seguem o fluxo normal da `F08`,
   incluindo voltar a exigir a **Sessão de benchmark** para atleta a partir de 12 anos quando for o
   caso, e nenhuma sessão já ajustada é restaurada automaticamente.
8. **Conversar com o coach.** No chat, no **Balanço semanal** e na **Avaliação do coach**, o coach
   recebe as **Condições de saúde** ativas, pode comentá-las em texto e pode usar as **Propostas**
   existentes respeitando a restrição determinística; o coach não cria, não altera e não remove
   **Condição de saúde** nem decide a restrição, e a IA continua sem gravar o **Plano**
   ([ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)).
9. **Condição sem mapeamento.** A categoria "outra" e qualquer condição sem restrição mapeada na
   lista não ajustam o **Plano** automaticamente; ficam como contexto do coach e para **Propostas**,
   e a tela avisa em pt-BR que o **Plano** não foi ajustado automaticamente e orienta avaliar com
   profissional de saúde.
10. **Peso e Medidas corporais.** Peso, altura e circunferências continuam como **Medidas
    corporais** da `F13`, visíveis ao atleta e ao coach e usadas como contexto e para **Propostas**
    existentes. Não há regra automática por peso ou IMC, o atleta não é classificado por peso, IMC ou
    medidas e o produto não infere condição de saúde pelas medidas.
11. **O que não muda.** O **Relato de desconforto**, o **Alerta de orientação**, o **Alerta de
    saúde**, o **Alerta de excesso de treino**, a **Política de idade**, o **Check-in semanal**, o
    **Analytics semanal**, a **Aderência**, o **Próximo treino**, a **Sessão de retorno**, o
    **Treino de força** e o **Catálogo de exercícios** continuam com as regras atuais e não são
    alterados pela **Condição de saúde**; a classificação de risco do **Relato de desconforto** na
    `F06` continua como está.
12. **Falha ou vazio.** Sem declarações, a área mostra o estado vazio em pt-BR; ao carregar, o estado
    de carregamento; se salvar falhar, o atleta vê o erro em pt-BR, mantém o que preencheu e pode
    tentar de novo. Remover condição e revogar consentimento pedem confirmação.
13. **Só o que é meu.** Nenhuma **Condição de saúde**, consentimento ou efeito no **Plano** de outra
    pessoa aparece para o atleta, e nenhuma ação dele altera dados de outra pessoa.

---

## 4. Histórias de usuário

- Como atleta, quero declarar minhas **Condições de saúde** no **Perfil do atleta**, para o
  **Plano** nascer respeitando o que eu tenho.
- Como atleta, quero aceitar um **Consentimento de condição de saúde** próprio, para saber como
  esses dados orientam o **Plano** e o coach, separado dos outros consentimentos.
- Como atleta, quero escolher minha condição de uma lista em pt-BR e detalhar se quiser, para não
  depender só de texto livre nem me autodiagnosticar.
- Como atleta, quero ter mais de uma **Condição de saúde** ativa e remover qualquer uma, para
  refletir minha situação atual.
- Como atleta, quero ver na criação ou regeneração da **Meta** e na **Avaliação do coach** que minha
  condição restringe o **Plano** e como, para entender o que vou receber.
- Como atleta, quero que o **Plano** respeite minha condição reduzindo volume, **Longão** ou
  **Qualidade**, para não receber treino inseguro.
- Como atleta com condição que zera a qualidade/estímulos fortes, quero não fazer a **Sessão de
  benchmark** e receber o **Plano** conservador direto, para não ser testado em um esforço que minha
  condição não permite.
- Como atleta com condição que permite até um estímulo de qualidade ou sem restrição de qualidade,
  quero continuar fazendo a **Sessão de benchmark** como na `F08`, para o **Plano** medir minha
  capacidade real.
- Como atleta, quero que declarar ou mudar minha condição com **Plano vigente** ajuste só o que
  ainda é futuro, para não reescrever o que já fiz.
- Como atleta, quero remover minha condição ou revogar o consentimento sem reescrever meu **Plano**
  já existente, e que o próximo **Plano** siga o fluxo normal, para ter controle sobre meus dados.
- Como atleta, quero que a **Calibração do plano** respeite minha condição e mostre a restrição no
  diff, para o restante do **Plano** continuar seguro.
- Como atleta, quero que o coach conheça minhas **Condições de saúde** no chat, no **Balanço
  semanal** e na **Avaliação do coach**, para receber orientação coerente, sem que ele crie ou
  altere minhas declarações.
- Como atleta, quero que o coach só proponha mudanças e eu decida aplicar, para manter controle
  sobre o meu **Plano**.
- Como atleta, quero que o produto não classifique meu peso ou IMC nem mude meu **Plano**
  automaticamente por peso, para minhas **Medidas corporais** não virarem diagnóstico.
- Como atleta com uma condição sem restrição mapeada, quero saber que o **Plano** não foi ajustado
  automaticamente e que devo avaliar com profissional de saúde, para não achar que estou protegido
  por um ajuste que não existe.
- Como atleta, quero que minha condição não mude meu **Alerta de saúde**, meu **Alerta de
  orientação** nem meu **Relato de desconforto**, para as regras de segurança continuarem
  previsíveis.
- Como atleta, quero ver os estados de carregamento, vazio e erro em pt-BR, para entender o que
  aconteceu e tentar de novo.
- Como atleta, quero que minhas **Condições de saúde** e meu consentimento fiquem só comigo, para
  minha saúde ficar privada.

---

## 5. Critérios de aceite

1. O **Perfil do atleta** tem a área **Condições de saúde**.
2. O atleta só declara **Condições de saúde** depois de aceitar o **Consentimento de condição de
   saúde**, separado do **Consentimento de saúde** e do **Consentimento de medidas corporais**; sem o
   consentimento, a área explica e oferece aceitar, sem permitir declaração.
3. O atleta declara uma ou mais **Condições de saúde** escolhendo categorias de uma lista fechada em
   pt-BR — lesão ou dor musculoesquelética em recuperação, condição cardíaca, condição respiratória,
   gestação ou pós-parto, condição metabólica e outra —, com detalhe livre opcional, e edita e
   remove cada declaração.
4. O produto não infere **Condição de saúde** por peso, medidas, atividades ou conversa; só a
   declaração do atleta, com consentimento, cria a condição.
5. Cada categoria da lista carrega uma restrição conservadora fixa e determinística conforme o
   mapeamento das **Condições de saúde**, sem grau de severidade escolhido pelo atleta e sem decisão
   do coach ou da IA; o texto livre de detalhe não altera a restrição.
6. A restrição por **Condição de saúde** usa **Volume planejado** e **Longão** por fator relativo ao
   **Plano** calculado e **Qualidade** por teto absoluto de sessões de qualidade/estímulos fortes por
   semana, podendo zerar a **Qualidade**/intervalado; com várias **Condições de saúde** ativas, vale o
   teto mais conservador por alavanca. A restrição nunca aumenta o **Plano**, preserva a data da
   **Meta** e o **Dia único**, respeita os pisos da `F07` e a **Política de idade** quando mais
   restritiva, não muda o pace, não cria tipo de sessão novo e não altera o **Treino de força**.
7. A categoria "outra" e qualquer condição sem restrição mapeada não ajustam o **Plano**
   automaticamente; ficam como contexto do coach e para **Propostas**, e a tela informa em pt-BR que
   o **Plano** não foi ajustado automaticamente e orienta avaliar com profissional de saúde.
8. Na criação ou edição da **Meta** que gera ou regenera o **Plano** e na **Avaliação do coach**, o
   atleta vê as **Condições de saúde** ativas e o efeito delas no **Plano**.
9. Quando o teto de qualidade efetivo das **Condições de saúde** ativas é zero, o atleta não recebe
   a **Sessão de benchmark** e recebe o **Plano** conservador direto, com aviso em pt-BR e sem
   **Benchmark de 3 km** verificado, como a exceção abaixo de 12 anos; o **Plano** parte da base
   conservadora da `F07` para o nível do atleta e aplica os tetos da condição por cima. Quando o teto
   é 1 ou não há restrição de qualidade — como na condição metabólica e em "outra" —, o fluxo da
   `F08` continua e a **Sessão de benchmark** é obrigatória antes do **Plano**.
10. Se o atleta declara **Condição de saúde** que zera o teto de qualidade enquanto uma **Sessão de
    benchmark** está pendente, a sessão pendente é removida e o **Plano** conservador é gerado com o
    aviso da exceção; se o teto é 1 ou não há restrição de qualidade, a **Sessão de benchmark**
    continua pendente.
11. Com **Plano vigente**, declarar ou alterar uma **Condição de saúde** aplica a restrição de
    segurança imediatamente apenas às sessões futuras, inclusive o que resta da **Semana do plano**
    atual, nunca em dias passados ou concluídos, preservando a data da **Meta**, o **Dia único** e a
    **Política de idade**; o atleta vê em pt-BR o que mudou.
12. A **Calibração do plano** respeita as **Condições de saúde** ativas nas semanas futuras, mostra
    a restrição no diff quando ela mudar algo e continua seguindo as regras da `F07`/`F08` — pacote
    inteiro aplicado pelo atleta, só o que ainda é futuro, semana 1 preservada e sem escrita
    automática pela IA.
13. Remover uma **Condição de saúde** ou revogar o **Consentimento de condição de saúde** não
    reescreve o **Plano** existente nem planos históricos; revogar, após confirmação, apaga todas as
    **Condições de saúde** e volta ao estado sem consentimento; o próximo **Plano** novo, a
    regeneração da **Meta** e a próxima **Calibração do plano** seguem o fluxo normal da `F08`,
    inclusive voltando a exigir a **Sessão de benchmark** para atleta a partir de 12 anos quando for
    o caso, e nenhuma sessão já ajustada é restaurada automaticamente.
14. No chat, no **Balanço semanal** e na **Avaliação do coach**, o coach recebe as **Condições de
    saúde** ativas como contexto, pode comentá-las e usar as **Propostas** existentes respeitando a
    restrição determinística; o coach não cria, não altera e não remove **Condição de saúde**, não
    decide a restrição e a IA nunca grava ou altera o **Plano**.
15. A **Condição de saúde** não muda a classificação de risco nem a orientação do **Relato de
    desconforto**, o **Alerta de orientação**, o **Alerta de saúde**, o **Alerta de excesso de
    treino**, a **Política de idade**, o **Check-in semanal**, o **Analytics semanal**, a
    **Aderência**, o **Próximo treino**, a **Sessão de retorno**, o **Treino de força** nem o
    **Catálogo de exercícios**.
16. Peso, altura e circunferências continuam como **Medidas corporais** da `F13`, sem regra
    automática por peso ou IMC, sem classificação por peso, IMC ou medidas e sem diagnóstico ou
    inferência de condição de saúde; esta funcionalidade não altera **Medidas corporais** nem o
    **Consentimento de medidas corporais**.
17. Nenhuma **Condição de saúde**, consentimento ou efeito no **Plano** de outra pessoa é exibido, e
    nenhuma ação do atleta altera dados de outra pessoa.
18. A área **Condições de saúde**, o consentimento, os avisos no **Plano** e a **Calibração do
    plano** tratam carregamento, vazio, erro e sucesso em pt-BR; um erro ao salvar preserva o que
    foi preenchido e permite tentar de novo; remover condição e revogar consentimento pedem
    confirmação.
19. Se a geração do **Plano** ou da **Sessão de benchmark** falhar, o atleta vê o erro em pt-BR,
    pode tentar de novo e não perde a **Meta** nem as **Condições de saúde** declaradas.
20. Todos os textos exibidos ao atleta usam em pt-BR **Condição de saúde** / **Condições de saúde**
    e o termo **Medida corporal** onde couber, sem diagnosticar nem classificar o atleta.

### Mapeamento das Condições de saúde

A restrição de segurança de cada categoria usa **Volume planejado** e **Longão** como fatores
relativos ao **Plano** calculado e **Qualidade** como teto absoluto de sessões de qualidade/estímulos
fortes por semana; os percentuais incidem sobre o volume e o longão do **Plano**, respeitando os
pisos da `F07` e a **Política de idade** quando mais restritiva. Quando há mais de uma **Condição de
saúde** ativa, vale o teto mais conservador por alavanca; "outra" e condição sem mapeamento não
alteram nada.

| Categoria | Volume planejado | Longão | Qualidade |
|---|---|---|---|
| Lesão ou dor musculoesquelética em recuperação | −30% | −30% | 0 (sem qualidade/intervalado) |
| Condição cardíaca | −40% | −40% | 0 |
| Condição respiratória | −25% | −25% | 0 |
| Gestação ou pós-parto | −25% | −25% | 0 |
| Condição metabólica | −20% | −20% | 1 (máx. 1 estímulo) |
| Outra | sem restrição | sem restrição | sem teto |

A categoria com teto de qualidade zero dispensa a **Sessão de benchmark**; o **Plano** nasce da base
conservadora da `F07` para o nível do atleta e aplica os tetos da tabela em cima, sem **Benchmark de
3 km** verificado. A condição metabólica, com teto 1, e "outra" mantêm o fluxo da `F08`.

A validação da lista, do mapeamento e dos tetos com profissional de saúde é requisito de liberação
antes da entrega.

### Textos de referência

Os trechos entre chaves são preenchidos com os dados da pessoa. A spec pode ajustar a redação sem
mudar o sentido.

- **Área**: "Condições de saúde"
- **Consentimento**: "Consentimento de condição de saúde"
- **Texto do consentimento**: "Ao aceitar, você permite que as condições de saúde que declarar sejam
  usadas para ajustar os limites de segurança do seu Plano e dar contexto ao coach. Esses dados
  ficam só com você, no seu Perfil, e não são diagnóstico nem substituem avaliação médica. Você pode
  revogar este consentimento a qualquer momento; revogar apaga todas as suas condições de saúde e
  não reescreve o seu Plano atual."
- **Botão do consentimento**: "Aceitar consentimento"
- **Sem consentimento**: "Você ainda não aceitou o uso das suas condições de saúde para orientar o
  Plano."
- **Aviso educativo**: "Estas orientações são educativas e não substituem avaliação médica. Em caso
  de sintomas como dor no peito, desmaio ou falta de ar, interrompa o exercício e procure atendimento
  de emergência (SAMU 192)."
- **Área vazia**: "Você ainda não declarou condições de saúde."
- **Campos**: "Condição", "Detalhe (opcional)"
- **Categoria**: "Condição de saúde"
- **Outra sem mapeamento**: "Esta condição não tem restrição automática no momento. Ela fica
  disponível para o coach como contexto, e seu Plano não foi ajustado automaticamente. Avalie com um
  profissional de saúde."
- **Efeito no Plano**: "Seu Plano respeita a condição de saúde declarada: {condição}. {efeito}"
- **Efeitos**: "volume semanal limitado", "longão limitado", "sem sessões de qualidade"
- **Exceção da Sessão de benchmark**: "Como sua condição de saúde declarada não permite estímulos de
  qualidade, você recebeu um Plano conservador sem a Sessão de benchmark. Converse com um
  profissional de saúde antes de retomar treinos fortes."
- **Ajuste imediato**: "A restrição da sua condição de saúde ajustou apenas as sessões futuras do seu
  Plano. Nada que já passou ou foi concluído foi alterado."
- **Remover condição**: "Remover condição" / "Remover esta condição de saúde? O próximo Plano e a
  próxima Calibração do plano deixam de considerar esta restrição; seu Plano atual não será
  reescrito."
- **Revogar consentimento**: "Revogar consentimento" / "Revogar o consentimento apaga todas as suas
  condições de saúde. Seu Plano atual não será reescrito. Deseja continuar?"

---

## 6. Fora de escopo

- **Regra automática por peso ou IMC** — o peso e o IMC continuam sem regra automática; a
  [`F13`](../13-body-measurements/prd.md) segue dona das **Medidas corporais** como contexto do coach
  e **Propostas**.
- **Diagnóstico, tratamento, prescrição, fisioterapia, nutrição, dieta, medicação, triagem clínica,
  atendimento de emergência, atestado ou liberação médica e compartilhamento com profissionais de
  saúde** — a `F14` orienta segurança e não substitui profissional de saúde; o **Relato de
  desconforto** e o **Alerta de orientação** continuam na
  [`F06`](../06-health-guidance-alerts/prd.md).
- **Substituir ou alterar a Política de idade, o Alerta de saúde, o Alerta de orientação, o Relato
  de desconforto e a Sessão de retorno** — continuam na
  [`F01`](../01-backend-business-rule-refactor/prd.md) e na
  [`F06`](../06-health-guidance-alerts/prd.md); a condição não muda a classificação de risco nem
  essas regras.
- **Alterar a metodologia de geração ou de calibração do Plano além da restrição por condição** —
  metodologia, evidências, progressão conservadora, deload, taper, guarda de salto e **Calibração do
  plano** continuam na [`F07`](../07-critical-plan-coaching/prd.md) e na
  [`F08`](../08-benchmark-before-plan/prd.md); a exceção da **Sessão de benchmark** é desta
  funcionalidade.
- **IA criando, alterando ou removendo Condição de saúde ou restringindo o Plano sozinha** — a
  decisão é do atleta e a IA só propõe
  ([ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)).
- **Aplicar restrição por condição a Planos históricos ou fora do Plano vigente, ou restaurar
  sessões antigas ao remover a condição ou revogar o consentimento** — o **Plano** existente e o
  histórico não são reescritos.
- **Mudar Treino de força, Catálogo de exercícios, Volume de corrida e força ou regras da `F10`,
  `F11` e `F12`** — fora desta funcionalidade.
- **Notificações fora do produto** (push, e-mail, aplicativo mobile nativo) — fora do
  [product brief](../../product-brief.md).
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Validação clínica da lista e dos limiares numéricos** — fica como requisito de liberação antes
  da entrega, não como decisão de produto em aberto; o PRD registra as categorias e alavancas a
  validar.
- **Implementação visual, rotas, contratos, estado e armazenamento** — pertencem à spec, ao
  [LLD](../../lld.md) e ao [design system](../../design-system.md), seguindo o estilo visual vigente
  do webapp; o PRD registra o comportamento observável.

---

## 7. Dependências

Esta funcionalidade depende das funcionalidades listadas no
[roadmap](../../roadmap.md): [`F07` — Critical plan coaching](../07-critical-plan-coaching/prd.md),
que define a metodologia de geração do **Plano**, a progressão conservadora, o deload, o taper, a
guarda de salto e a **Calibração do plano**; [`F08` — Benchmark before plan](../08-benchmark-before-plan/prd.md),
que define a **Sessão de benchmark** obrigatória antes do **Plano** novo e serve de referência para
a exceção por **Condição de saúde**; e [`F13` — Body measurements](../13-body-measurements/prd.md),
que define as **Medidas corporais**, o consentimento próprio e o uso como contexto do coach e para
**Propostas**, sem regra automática por peso ou IMC. Pelas dependências da `F07` e da `F08`, alcança
também a [`F01`](../01-backend-business-rule-refactor/prd.md) (regras de plano e **Política de
idade**), a [`F05`](../05-weekly-coach-review/prd.md) (**Balanço semanal**) e a
[`F06`](../06-health-guidance-alerts/prd.md) (**Relato de desconforto**). Não depende de `F02`,
`F03`, `F04`, `F09`, `F10`, `F11`, `F12` nem `F15`.

Onde esta funcionalidade diverge da `F08` para atleta com **Condição de saúde** com teto de qualidade
zero — dispensar a **Sessão de benchmark** e gerar o **Plano** conservador direto —, prevalece este
PRD; a `F07` e a `F08` continuam donas do restante da metodologia, da extração do **Benchmark de
3 km** e das regras dos **Planos** existentes.

---

## 8. Questões em aberto

Nenhuma. As categorias, o mapeamento, os tetos numéricos, a exceção da **Sessão de benchmark**, a
combinação de várias **Condições de saúde**, o texto do **Consentimento de condição de saúde** e a
reutilização do aviso educativo de saúde foram fechados. A validação da lista, do mapeamento e dos
tetos com profissional de saúde fica registrada como requisito de liberação antes da entrega, não
como decisão de produto em aberto. O detalhamento de implementação fica na spec.
