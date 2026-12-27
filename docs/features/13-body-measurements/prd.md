# PRD — Body measurements

> **Status:** rascunho
> **Funcionalidade:** `F13`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)

---

## 1. Problema e objetivo

Hoje o **Perfil do atleta** guarda data de nascimento, consentimento de saúde e preferências de
treino, mas não guarda as **Medidas corporais**. O atleta que quer acompanhar peso, altura e
circunferências mantém esses números fora do Veltra, e o coach não tem contexto do corpo do atleta
para individualizar a orientação do treino. Sem esse contexto, o coach só enxerga corrida e treino
de força, sem saber se o atleta está em um momento de mudança de composição corporal ou de
adaptação inicial.

O objetivo é permitir que o atleta registre **Medidas corporais** com data — peso, altura,
cintura, quadril, braço e coxa —, edite e exclua registros e veja o último valor de cada medida e o
histórico por data. O coach recebe as medidas no contexto do chat e do **Balanço semanal**, pode
comentá-las e pode usá-las como contexto para **Propostas** no **Plano** pelos mecanismos
existentes, sempre aplicadas pelo atleta. As medidas, por si só, não alteram o **Plano**, a
**Política de idade**, o **Alerta de saúde**, o **Analytics semanal** nem a **Aderência**, e não há
regra automática por peso ou IMC nesta entrega.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Público › "Atleta" | O atleta registra, consulta, edita e exclui as próprias **Medidas corporais** no **Perfil do atleta**. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta." | O coach usa as **Medidas corporais** como contexto e pode sugerir ajustes no **Plano** apenas pelos mecanismos de **Proposta** existentes; nada muda sem ação do atleta. |
| Escopo › "Medidas corporais no Perfil do atleta." | Registro por data de peso, altura e circunferências, com consentimento próprio, histórico, edição, exclusão e revogação. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta." | O chat e o **Balanço semanal** passam a considerar as medidas atuais e o histórico com data, sem mudar a negociação de **Propostas**. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | A área **Medidas corporais** e os estados de carregamento, vazio, erro e sucesso são tratados em pt-BR. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | **Medidas corporais**, consentimento e histórico só alcançam o próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do [product brief](../../product-brief.md).

---

## 3. Fluxos

1. **Consentir.** No **Perfil do atleta**, a área **Medidas corporais** aparece fechada até o atleta
   aceitar o **Consentimento de medidas corporais**, separado do **Consentimento de saúde**. Sem o
   consentimento, a área explica a finalidade e oferece aceitar; nenhum registro é possível.
2. **Registrar.** O atleta informa uma data e preenche qualquer combinação de **Medidas
   corporais** — peso em kg, altura em cm, cintura, quadril, braço e coxa em cm —, com pelo menos um
   valor. Cada data tem no máximo um registro; ao escolher uma data que já tem registro, o atleta
   edita o existente.
3. **Ver o resultado.** A área mostra o último valor de cada medida e o histórico por data. As
   unidades ficam visíveis em cada campo.
4. **Editar ou excluir um registro.** O atleta altera os valores de um registro existente e exclui
   um registro depois de confirmar; o último valor de cada medida e o histórico são recalculados
   sem o registro excluído.
5. **Revogar o consentimento.** O atleta revoga o **Consentimento de medidas corporais** depois de
   confirmar; todas as **Medidas corporais** do atleta são apagadas e a área volta ao estado sem
   consentimento.
6. **Conversar com o coach.** No chat e no **Balanço semanal**, o coach recebe as **Medidas
   corporais** atuais e o histórico com data do atleta, pode comentá-las em texto e pode usá-las
   como contexto para **Propostas** no **Plano**, que só valem depois de aplicadas pelo atleta.
   As medidas sozinhas não mudam o **Plano**, a **Política de idade**, o **Alerta de saúde**, o
   **Analytics semanal** nem a **Aderência**; não há regra automática por peso ou IMC.
7. **Não inferir condição de saúde.** O produto não classifica o atleta por peso, IMC ou medidas
   nem infere condições como obesidade; o atleta vê e controla os próprios números.
8. **Falha ou vazio.** Sem registros, a área mostra o estado vazio em pt-BR; ao carregar, mostra o
   estado de carregamento; se salvar falhar, vê o erro em pt-BR, mantém o que preencheu e pode
   tentar de novo.
9. **Só o que é meu.** Nenhuma **Medida corporal**, consentimento ou histórico de outra pessoa
   aparece para o atleta, e nenhuma ação dele altera dados de outra pessoa.

---

## 4. Histórias de usuário

- Como atleta, quero registrar peso, altura e circunferências no Perfil do atleta, para ter minhas
  medidas no mesmo lugar do meu treino.
- Como atleta, quero informar só as medidas que tenho naquele dia, para não precisar preencher
  tudo sempre.
- Como atleta, quero escolher a data do registro, para lançar medidas de dias anteriores e
  acompanhar a evolução ao longo do tempo.
- Como atleta, quero ver o último valor de cada medida e o histórico por data, para saber como meu
  corpo está mudando.
- Como atleta, quero editar ou excluir um registro, para corrigir um valor errado ou remover um
  dado que não quero mais guardar.
- Como atleta, quero aceitar um consentimento específico antes de registrar medidas, para saber
  como esses dados são usados e separar isso do consentimento de saúde.
- Como atleta, quero revogar o consentimento e apagar todas as medidas, para ter controle sobre os
  meus dados.
- Como atleta, quero que o coach conheça minhas medidas no chat e no Balanço semanal, para receber
  uma orientação mais individualizada.
- Como atleta, quero que o coach só proponha ajustes no plano pelos mecanismos de Proposta que eu
  decido aplicar, para nenhuma medida mudar meu treino sozinha.
- Como atleta, quero que o produto não conclua uma condição de saúde a partir do meu peso, para
  minhas medidas não virarem diagnóstico.
- Como atleta, quero ver os estados de carregamento, vazio e erro em pt-BR, para entender o que
  aconteceu e tentar de novo.
- Como atleta, quero que minhas medidas fiquem só comigo, para minha saúde e meu corpo não
  aparecerem para outra pessoa.

---

## 5. Critérios de aceite

1. O **Perfil do atleta** tem a área **Medidas corporais**.
2. O atleta só registra **Medidas corporais** depois de aceitar o **Consentimento de medidas
   corporais**, separado do **Consentimento de saúde**; sem o consentimento, a área explica e
   oferece aceitar, sem permitir registro.
3. O atleta registra **Medidas corporais** com uma data e pelo menos um valor entre peso em kg,
   altura em cm, cintura, quadril, braço e coxa em cm; valores preenchidos são positivos e cada
   campo mostra sua unidade.
4. Cada data tem no máximo um registro de **Medidas corporais**; ao escolher uma data que já tem
   registro, o atleta edita o existente.
5. A área **Medidas corporais** mostra o último valor de cada medida e o histórico por data.
6. O atleta edita os valores de um registro existente e exclui um registro após confirmação; o
   último valor de cada medida e o histórico são recalculados sem o registro excluído.
7. O atleta revoga o **Consentimento de medidas corporais** após confirmação; todas as suas
   **Medidas corporais** são apagadas e a área volta ao estado sem consentimento.
8. Nesta entrega não há fotos, percentual de gordura, massa muscular, gráficos nem metas de peso; o
   atleta não é classificado por peso, IMC ou medidas e o produto não infere condições de saúde.
9. No chat e no **Balanço semanal**, o coach recebe as **Medidas corporais** atuais e o histórico
   com data do atleta e pode comentá-las em texto.
10. O coach pode usar as **Medidas corporais** como contexto para **Propostas** no **Plano** pelos
    mecanismos existentes, que só valem depois de aplicadas pelo atleta; as medidas sozinhas não
    mudam o **Plano**, a **Política de idade**, o **Alerta de saúde**, o **Analytics semanal** nem
    a **Aderência**.
11. Não existe regra automática por peso ou IMC nesta entrega.
12. Nenhuma **Medida corporal**, consentimento ou histórico de outra pessoa é exibido, e nenhuma
    ação do atleta altera dados de outra pessoa.
13. As telas de **Medidas corporais** tratam carregamento, área vazia, erro e sucesso em pt-BR; um
    erro ao salvar preserva o que foi preenchido e permite tentar de novo.

### Textos de referência

Os valores entre chaves não têm conteúdo variável. A spec pode ajustar a redação sem mudar o
sentido.

- **Área**: "Medidas corporais"
- **Campos**: "Peso (kg)", "Altura (cm)", "Cintura (cm)", "Quadril (cm)", "Braço (cm)", "Coxa (cm)"
- **Consentimento**: "Consentimento de medidas corporais"
- **Sem consentimento**: "Você ainda não aceitou o uso das suas medidas corporais."
- **Área vazia**: "Você ainda não tem medidas corporais registradas."
- **Excluir registro**: "Excluir registro"
- **Confirmação de exclusão**: "Excluir as medidas desta data?"
- **Revogar consentimento**: "Revogar consentimento"
- **Confirmação de revogação**: "Revogar o consentimento apaga todas as suas medidas corporais. Deseja continuar?"

---

## 6. Fora de escopo

- **Ajuste automático do plano por peso ou condição de saúde** — fica na `F14` do roadmap; nesta entrega as medidas são contexto para o coach e para **Propostas** existentes, sem regra automática por peso ou IMC.
- **Progressão correr–caminhar para iniciantes** — fica na `F15` do roadmap.
- **Declaração de condição ou limitação de saúde pelo atleta** — fica para a `F14`; nesta entrega o **Perfil do atleta** não ganha esse campo e o produto não infere condições de saúde pelas medidas.
- **Fotos de progresso, percentual de gordura, massa muscular e bioimpedância** — fora desta entrega.
- **Integração com balanças, relógios ou aplicativos de academia** — as medidas são informadas manualmente pelo atleta.
- **Metas, alertas, gráficos ou conquistas baseados em medidas** — não entram nesta entrega.
- **Compartilhamento externo, exibição no Dashboard ou no Plano** — as medidas aparecem no **Perfil do atleta** e no contexto do coach.
- **Mudar o Plano, a Política de idade, o Alerta de saúde, o Analytics semanal ou a Aderência a partir das medidas** — o coach só propõe pelo mecanismo existente e o atleta decide.
- **Notificações fora do produto** (push, e-mail, aplicativo mobile nativo) — fora do [product brief](../../product-brief.md).
- **Metas numéricas das métricas do product brief** — continuam como questões em aberto do [product brief](../../product-brief.md).
- **Implementação visual, rotas, contratos, estado e armazenamento** — pertencem à spec, ao [LLD](../../lld.md) e ao [design system](../../design-system.md), seguindo o estilo visual vigente do webapp; o PRD registra o comportamento observável.

---

## 7. Dependências

Esta funcionalidade não depende de outra funcionalidade do roadmap; reaproveita o **Perfil do
atleta**, o chat do coach e o **Balanço semanal** já existentes. No roadmap, a `F14` depende desta
(da `F07` e da `F08`); a `F15` não depende desta.

---

## 8. Questões em aberto

Nenhuma. Consentimento próprio, campos e unidades, um registro por data, histórico sem gráficos,
exclusão de registro, revogação com apagamento das medidas, contexto do coach, limite de
**Propostas** existentes e ausência de regra automática por peso ficaram fechados neste PRD e no
[GLOSSARY.md](../../../GLOSSARY.md). O detalhamento de implementação fica na spec.
