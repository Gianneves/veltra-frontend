# PRD — Health guidance alerts

> **Status:** rascunho
> **Funcionalidade:** `F06`
> **Roadmap:** [docs/roadmap.md](../../roadmap.md)
> **Product brief:** [docs/product-brief.md](../../product-brief.md)
> **Glossário:** [GLOSSARY.md](../../../GLOSSARY.md)
> **ADRs:** [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md)

---

## 1. Problema e objetivo

Hoje o coach lê o que o Strava registra: distância, pace, frequência cardíaca e voltas. Dor e
desconforto não entram nesses números. O atleta que sente dor no meio da semana escolhe entre
continuar para não atrapalhar o plano, parar sem saber o que fazer com as sessões seguintes ou sumir
até melhorar. Nenhuma dessas escolhas é orientada pelo produto, e todas terminam no mesmo lugar que
o [product brief](../../product-brief.md) descreve: excesso de treino, semana perdida e meta
abandonada.

O objetivo é dar ao atleta um **alerta de orientação** claro — parar ao sentir dor ou desconforto e
avisar o coach — e transformar o **relato de desconforto** em uma resposta do coach. Em casos que
pedem ajuda, o coach orienta procurar ajuda profissional e não propõe mudança no treino nem no
plano. Em casos leves ou de excesso de treino, ele pode propor ajustes no **plano**: reduzir o
volume, congelar a progressão ou incluir uma **sessão de retorno**. Depois que a sessão de retorno é
concluída, o coach pergunta como o atleta se sentiu e usa a resposta para decidir o próximo passo.

O coach não diagnostica, não trata e não altera o plano sozinho. Ele orienta, propõe e pergunta;
quem aplica a mudança é o atleta. O alerta de orientação complementa o **alerta de saúde** da
política de idade, que continua existindo e olhando distância, volume, frequência cardíaca e
intensidade.

---

## 2. Rastreabilidade

| Item do [product brief](../../product-brief.md) | O que esta funcionalidade entrega |
|---|---|
| Problema › "excesso de treino, semanas perdidas e metas abandonadas" | O atleta tem um caminho para parar e relatar dor antes de transformar um desconforto em lesão ou em semana perdida. |
| Escopo › "Políticas de saúde por idade e alertas de segurança" | Acrescenta o alerta de orientação por dor ou desconforto e o encaminhamento a ajuda profissional, sem substituir o alerta de saúde da política de idade. |
| Escopo › "Chat com o coach, com propostas de mudança negociadas e aplicadas pelo atleta" | O relato acontece na conversa com o coach, e cada ajuste de plano continua sendo proposto e aplicado pelo atleta. |
| Escopo › "Meta, plano de treino, sessões e edição de sessão" | O coach pode propor redução de volume, congelamento da progressão e sessão de retorno, com as mesmas regras de edição do plano. |
| Proposta de valor › "O coach conversa sobre o treino e **propõe** mudanças; quem decide é o atleta" | Nenhuma sessão ou semana muda sem o aceite do atleta, inclusive depois de um relato de desconforto. |
| Proposta de valor › "Os limites de segurança por idade são aplicados mesmo quando o atleta pede mais" | As propostas respeitam a política de idade e o dia único, mesmo quando o atleta pede para continuar treinando. |
| Requisitos não funcionais › "telas com carregamento, vazio e erro tratados, em pt-BR" | Relato sem resposta, coach indisponível e ausência de histórico têm estado tratados em pt-BR. |
| Requisitos não funcionais › "nenhuma tela mostra dado de outro atleta" | O relato, a conversa e as propostas só alcançam o plano e o histórico do próprio atleta. |

Métricas e requisitos não funcionais do produto não são repetidos aqui; as metas numéricas
continuam sendo as questões em aberto do product brief.

---

## 3. Fluxos

1. **Encontrar a orientação.** Ao abrir uma sessão do plano ou o detalhe de uma atividade, o atleta
   vê o alerta de orientação: ao sentir dor ou desconforto, pare, não force e avise o coach. O
   alerta fica disponível o tempo todo, sem bloquear a tela, e aparece mesmo para quem nunca
   relatou nada.
2. **Sentir e parar.** Durante ou depois da corrida, o atleta sente dor ou desconforto. Ele
   interrompe o treino e abre o coach a partir do alerta para começar o relato.
3. **Relatar.** O atleta conta o que sentiu — onde, quando, se foi durante ou depois, se passou ou
   continua e o que estava fazendo. O coach faz as perguntas necessárias para entender o caso antes
   de orientar.
4. **Receber a orientação de segurança.** O coach responde em pt-BR:
   - diante de sinal de urgência, orienta parar, não continuar o treino e procurar atendimento de
     emergência;
   - diante de sinal que pede avaliação profissional, orienta procurar ajuda profissional antes de
     voltar a treinar;
   - diante de desconforto leve ou sinal de excesso de treino, diz que pode ajustar o plano.
   Em qualquer caso, o coach não afirma diagnóstico e, em dúvida, trata como caso que pede
   avaliação profissional.
5. **Propor um ajuste leve.** Nos casos leves ou de excesso de treino, o coach pode propor reduzir o
   volume das sessões futuras, congelar a progressão do plano — para as semanas seguintes não
   avançarem enquanto o atleta se recupera, sem apagar sessões — ou incluir uma sessão de retorno.
   Cada proposta diz o que muda e por quê.
6. **Aplicar ou rejeitar.** O atleta vê o que muda e aplica ou rejeita cada proposta. Aplicada, a
   mudança vale no plano; rejeitada, o plano continua como estava e a recusa fica registrada com o
   motivo.
7. **Fazer a sessão de retorno.** O atleta cumpre a sessão de retorno para sentir como o corpo
   responde antes de retomar o plano.
8. **Contar como foi a sessão de retorno.** Quando a sessão de retorno é concluída, o coach
   pergunta como o atleta se sentiu. A pergunta fica na conversa e no ponto da sessão concluída,
   para o atleta responder quando voltar ao produto.
9. **Decidir o próximo passo.** Com a resposta, o coach recomenda retomar o plano, ajustar de novo
   ou procurar ajuda profissional, conforme o que o atleta sentiu. Se recomendar ajuda, não propõe
   novo treino até a avaliação; se a resposta indicar piora ou sinal de urgência, orienta procurar
   ajuda profissional.
10. **Seguir sem resposta.** Se o atleta não responde à pergunta, o coach não insiste repetidamente;
    o plano continua como está e o alerta de orientação segue disponível.
11. **Coach indisponível.** Se o coach não responder, o atleta vê o erro em pt-BR, pode tentar de
    novo e continua com acesso ao alerta de orientação, ao plano e à conversa anterior.
12. **Voltar ao relato.** O atleta reencontra o relato, a orientação recebida e o que decidiu em
    cada proposta ao voltar à conversa.

---

## 4. Histórias de usuário

- Como atleta, quero ver o alerta de parar ao sentir dor ou desconforto onde vejo meu treino, para
  não continuar por impulso.
- Como atleta, quero avisar o coach quando sinto dor ou desconforto, para não decidir sozinho se
  devo parar.
- Como atleta, quero que o coach me diga quando procurar ajuda profissional, para não tratar um
  sinal sério como cansaço.
- Como atleta, quero que o coach não faça diagnóstico, para saber que a orientação é de segurança e
  não substitui um profissional.
- Como atleta, quero que, em caso leve, o coach proponha reduzir o volume, congelar a progressão ou
  incluir uma sessão de retorno, para não perder o plano inteiro por causa de um desconforto.
- Como atleta, quero aplicar ou rejeitar cada ajuste, para nenhuma sessão mudar sem minha decisão.
- Como atleta, quero que os ajustes respeitem minha idade e o dia único, para não receber um plano
  inseguro.
- Como atleta, quero que o coach pergunte como foi a sessão de retorno, para ele saber se posso
  voltar ao plano.
- Como atleta, quero responder como foi a sessão de retorno e receber o próximo passo, para não
  ficar na dúvida.
- Como atleta, quero que o coach pare de perguntar se eu não responder, para a conversa não virar
  cobrança.
- Como atleta, quero reencontrar o relato e as decisões depois, para entender o que mudou no plano.
- Como atleta, quero que ninguém veja meu relato, para minha saúde ficar só comigo.

---

## 5. Critérios de aceite

1. A pessoa vê o alerta de orientação na sessão do plano e no detalhe da atividade, com a orientação
   de parar ao sentir dor ou desconforto e de avisar o coach, sem que a tela fique bloqueada.
2. A pessoa vê o alerta mesmo sem nunca ter relatado dor ou desconforto.
3. A pessoa relata dor ou desconforto ao coach e recebe resposta em pt-BR, com as perguntas
   necessárias para entender o que aconteceu.
4. Quando o relato tem sinal de urgência, o coach orienta parar, não continuar o treino e procurar
   atendimento de emergência, e não apresenta proposta de mudança no plano.
5. Quando o relato pede avaliação profissional, o coach orienta procurar ajuda profissional antes de
   voltar a treinar e não apresenta proposta de mudança no plano.
6. Quando o relato é de desconforto leve ou de excesso de treino, o coach pode propor reduzir o
   volume, congelar a progressão do plano ou incluir uma sessão de retorno, explicando o motivo.
7. Em qualquer relato, o coach não afirma diagnóstico, não prescreve tratamento ou medicação e, em
   dúvida, trata o caso como pedido de avaliação profissional.
8. Uma proposta de congelamento mantém as sessões do plano e impede que as semanas seguintes avancem
   enquanto o atleta não retomar.
9. Uma proposta de redução de volume altera apenas sessões futuras, inclusive o que resta da semana
   atual, e nunca sessões passadas ou já concluídas.
10. Nenhuma sessão muda de distância, pace, dia, tipo ou conclusão, e nenhuma semana avança ou
    recua, até a pessoa aplicar a proposta.
11. A pessoa aplica uma proposta e a mudança aparece no plano; se a proposta violar as regras de
    edição do plano, como o dia único ou a política de idade, ela vê o motivo em pt-BR e nada muda.
12. A pessoa rejeita uma proposta e o plano continua como estava, com a rejeição registrada e o
    motivo.
13. A pessoa conclui a sessão de retorno e o coach pergunta como ela se sentiu, em pt-BR, no mesmo
    fio da conversa.
14. A pessoa responde como foi a sessão de retorno e o coach recomenda retomar o plano, ajustar de
    novo ou procurar ajuda profissional, conforme a resposta.
15. Quando a resposta indica piora ou sinal de urgência, o coach orienta procurar ajuda profissional
    e não propõe novo treino até a avaliação.
16. Se a pessoa não responde à pergunta, o coach não repete a cobrança e o plano permanece como
    estava.
17. A pessoa reencontra o relato, a orientação recebida e o que decidiu em cada proposta ao voltar à
    conversa.
18. Nenhuma pessoa vê o relato, a conversa, a proposta ou a rejeição de outra.
19. Se o coach não responder, a pessoa vê o erro em pt-BR, pode tentar de novo e continua com acesso
    ao alerta de orientação e ao plano.
20. O alerta, o relato e a orientação aparecem em pt-BR, inclusive nos estados de vazio e de erro.

---

## 6. Fora de escopo

- **Diagnóstico, tratamento, prescrição, fisioterapia e triagem clínica** — o coach orienta e
  encaminha; não substitui profissional de saúde nem define conduta médica.
- **Atendimento de emergência ou acionamento do SAMU** — a orientação indica procurar ajuda; o
  produto não chama, não monitora e não acompanha o atendimento.
- **Alteração automática do plano** — o coach só propõe; a pessoa aplica (ver
  [ADR-0002](../../adr/0002-ai-annotations-are-not-plan-changes.md) e o invariante da IA no
  [HLD](../../hld.md)).
- **Notificação fora do produto** (push, e-mail, SMS, telefone) — fora do
  [product brief](../../product-brief.md); a pergunta e a orientação ficam no produto.
- **Monitoramento contínuo de sinais do corpo** (frequência cardíaca, HRV, sensores e wearables) —
  o produto não coleta esses dados; a base é o relato do atleta.
- **Perguntar como o atleta se sentiu em toda corrida** — a pergunta é só depois da sessão de
  retorno; o insight por corrida e o balanço semanal da
  [`F05`](../05-weekly-coach-review/prd.md) continuam como estão.
- **Prontuário médico, compartilhamento com profissionais e armazenamento de diagnóstico** — o
  relato é do atleta no produto; não vira prontuário nem é compartilhado.
- **Substituir o alerta de saúde da política de idade** — ele continua existindo e olhando distância,
  volume, frequência cardíaca e intensidade.
- **Criar, trocar ou redefinir a meta, regenerar o plano inteiro e editar sessão manualmente** —
  continuam nos fluxos existentes; esta funcionalidade só acrescenta as propostas do coach ligadas
  ao relato.
- **Programa de prevenção de lesão, fortalecimento, mobilidade, nutrição e sono** — sem fonte e fora
  do escopo do [product brief](../../product-brief.md).
- **Treinador humano, painel administrativo e compartilhamento do relato com terceiros** — fora do
  [product brief](../../product-brief.md); o relato é do atleta e lido por ele.
- **Metas numéricas de segurança e de aceite de proposta** — continuam como questões em aberto do
  [product brief](../../product-brief.md).
- **Indisponibilidade do coach e troca de fornecedor** — tratada pela
  [`F04`](../04-ai-provider-resilience/prd.md).

---

## 7. Dependências

Esta funcionalidade depende da [`F01` — Backend business-rule refactor](../01-backend-business-rule-refactor/prd.md),
já concluída: o relato e as propostas usam as mesmas regras de edição, dia único, pareamento e
política de idade que a `F01` unificou. Não depende de `F02` (Next workout on the server), `F03`
(Backend security hardening), `F04` (AI provider resilience) nem `F05` (Weekly coach review). Se o
coach estiver indisponível antes da `F04`, vale o erro tratado do critério 19.

---

## 8. Questões em aberto

- [ ] **Canal e formato do relato** — se o relato é texto livre no chat, um atalho com perguntas
      guiadas ou os dois; trava os fluxos 2 e 3 e os critérios 3 e 4.
- [ ] **Sinais de urgência e sinais que pedem avaliação profissional** — lista clínica a validar com
      profissional de saúde, incluindo o texto de emergência e o disclaimer; sem ela, os critérios
      4, 5, 7 e 15 ficam subjetivos.
- [ ] **Significado de congelar a progressão** — por quantas semanas, o que acontece com as datas e
      as sessões já planejadas, como o atleta retoma e se o congelamento pode ser desfeito; trava os
      fluxos 5 e 6 e os critérios 8 e 11.
- [ ] **O que é a sessão de retorno** — repetir uma sessão passada, criar uma sessão mais leve ou
      usar a próxima sessão do plano; trava os fluxos 5 e 7 e os critérios 6 e 13.
- [ ] **Como e quando o coach pergunta como foi a sessão de retorno** — mensagem assim que a
      atividade é registrada, pergunta no ponto da sessão concluída ou só quando o atleta abre o
      chat; push está fora; trava os fluxos 8 e 10 e os critérios 13 e 16.
- [ ] **Persistência e privacidade do relato** — se o relato vira histórico de saúde, quem pode
      vê-lo, por quanto tempo e como é apagado; trava o critério 17 e o desenho das telas.
- [ ] **Aplicação a menores e a quem não registrou consentimento de saúde** — se a orientação e o
      relato mudam de regra por idade ou consentimento; trava os critérios 4 a 6.
- [ ] **Frequência e dispensa do alerta** — se o alerta fica sempre visível ou pode ser dispensado,
      e se reaparece depois de um relato; trava o critério 1 e o risco de ruído.
- [ ] **Limite de propostas por relato e por conversa** — quantas propostas o coach pode apresentar e
      se o relato aceita mais de um ciclo de ajuste; trava os fluxos 5 a 9.
- [ ] **O que o coach pode propor em caso de urgência** — se apenas o congelamento do plano é
      permitido ou se nenhuma mudança no plano é apresentada; trava os critérios 4 e 8.
