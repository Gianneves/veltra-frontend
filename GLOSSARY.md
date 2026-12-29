# Glossário — Veltra

Vocabulário do domínio de treinamento de corrida e força do Veltra. É a referência de termos para PRDs,
specs, tarefas e código. Não descreve implementação: estrutura, tabelas e algoritmos vivem no
[LLD](./docs/lld.md).

## Linguagem

### Pessoas e papéis

**Atleta**:
A pessoa que usa o Veltra para organizar o treino de corrida, o treino de força ou os dois.
_Avoid_: usuário, corredor, cliente, conta

**Atleta sem evidência recente**:
O atleta que não tem pelo menos três corridas registradas nas três semanas anteriores à semana atual.
_Avoid_: novato, usuário sem dados, atleta sem histórico

**Coach**:
O agente conversacional de IA que analisa o treino do atleta e sugere mudanças.
_Avoid_: treinador, assistente, bot, IA do plano

**Nível do atleta**:
A classificação do atleta em iniciante, novice, intermediário ou avançado, derivada do volume
recente e do Benchmark de 3 km.
_Avoid_: categoria, ranking, perfil de nível

**Proposta**:
Uma mudança concreta no plano sugerida pelo coach, que só existe depois de validada no servidor.
_Avoid_: sugestão, recomendação, alteração automática

**Rejeição**:
O registro de uma proposta que o atleta recusou, com o motivo.
_Avoid_: cancelamento, descarte

### Treino

**Atividade**:
Uma corrida importada do Strava, com as métricas medidas pelo relógio ou aplicativo.
_Avoid_: treino, sessão, workout

**Treino de força**:
O conjunto de Exercícios que o atleta registra manualmente para uma data, com séries, repetições e
carga; não é uma Sessão nem uma Atividade e pode dividir o dia com uma Sessão.
_Avoid_: atividade da academia, sessão de academia, treino de musculação, workout

**Exercício**:
Um movimento de um Treino de força, identificado por nome livre ou do catálogo, com séries,
repetições e carga.
_Avoid_: movimento, item, máquina

**Catálogo de exercícios**:
O conjunto curado de Exercícios em pt-BR, com imagem estática, atribuição, crédito do autor e
licença, usado para escolher um Exercício no Treino de força; não é editado pelo atleta.
_Avoid_: biblioteca de exercícios, base de exercícios, catálogo de movimentos

**Série**:
Cada conjunto de repetições de um Exercício.
_Avoid_: set, rodada

**Carga**:
O peso em kg de um Exercício; zero representa o peso corporal.
_Avoid_: peso, load

**Sessão**:
Um treino de corrida prescrito em um dia do plano, com distância e pace planejados.
_Avoid_: atividade, treino do dia, workout, treino de força

**Plano**:
O conjunto de semanas de treino de um atleta até uma meta.
_Avoid_: cronograma, programação, planilha

**Plano vigente**:
O Plano associado à Meta ativa mais recente do atleta; semanas fora dele não aparecem no plano nem
têm balanço. Enquanto um novo Plano aguarda a Sessão de benchmark, o atleta não tem Plano vigente.
_Avoid_: plano atual, plano ativo, plano principal

**Semana do plano**:
O bloco de segunda a domingo ao qual as sessões pertencem.
_Avoid_: semana, ciclo

**Dia único**:
A regra de que cada semana tem no máximo uma Sessão de corrida por dia; um Treino de força não
conta como Sessão e pode dividir o dia com uma Sessão.
_Avoid_: um treino por dia, exclusividade de dia

**Sessão de descanso**:
A sessão que ocupa um dia sem treino e nunca é marcada como concluída.
_Avoid_: folga, off, rest day

**Sessão de retorno**:
A sessão proposta depois de um relato de desconforto para o atleta sentir como o corpo responde
antes de retomar o plano.
_Avoid_: treino de teste, volta de teste, treino de retorno

**Sessão de benchmark**:
A sessão que mede o Benchmark de 3 km antes da geração do Plano, no dia escolhido pelo atleta ao
informar a Meta, obrigatória para todo atleta que inicia um novo Plano, mesmo com histórico recente;
abaixo de 12 anos o atleta recebe o Plano conservador sem a sessão.
_Avoid_: teste de 3 km, time trial, treino de teste

**Longão**:
A sessão mais longa da semana, que sustenta a resistência para a meta.
_Avoid_: long run, corrida longa, treino longo

**Qualidade**:
As sessões de intensidade da semana — intervalado, tempo e fartlek.
_Avoid_: treino forte, intensidade, speedwork

**Volume planejado**:
A soma das distâncias das Sessões de corrida que não são de descanso em uma semana; não inclui
Treino de força.
_Avoid_: quilometragem, carga

**Volume de força**:
O total de Séries concluídas em Treinos de força marcados como feitos em uma semana; não inclui
Séries de treinos não concluídos.
_Avoid_: volume de musculação, tonelagem, carga semanal

**Ajuste de volume**:
A redução automática do volume de uma semana que passaria do limite seguro do atleta.
_Avoid_: corte, diminuição, correção de carga

**Congelamento do plano**:
A suspensão da progressão das semanas seguintes do plano até o atleta retomar, sem apagar sessões
já planejadas.
_Avoid_: pausa, freeze, bloqueio

**Calibração do plano**:
A proposta de revisão das semanas seguintes do Plano depois da primeira Semana do plano, com base no
que foi realizado na primeira semana e nos dados recentes do Strava, exigindo pelo menos duas
sessões concluídas. Só vale depois de aplicada pelo atleta.
_Avoid_: recalibração automática, ajuste automático, correção do plano

**Pareamento**:
O vínculo entre uma atividade realizada e a sessão que ela cumpriu.
_Avoid_: match, vinculação, associação

**Aderência**:
A relação entre o que foi planejado e o que foi realizado em um período, somando Sessões de corrida
e Treinos de força planejados.
_Avoid_: cumprimento, performance, execução

**Padrão de treino**:
Os dias e horários em que o atleta costuma treinar, usados para montar o plano.
_Avoid_: rotina, disponibilidade, agenda

**Check-in semanal**:
O registro semanal opcional em que o atleta informa como se sentiu com o volume de treinos — leve,
adequado, pesado ou muito pesado —, com nota livre curta; é lido pelo Coach junto dos volumes e não
substitui o Relato de desconforto.
_Avoid_: feedback semanal, review do atleta, percepção de esforço

**Foco**:
O tema que orienta uma semana do plano.
_Avoid_: objetivo da semana, tema

**Insight**:
A leitura em linguagem de treino que o coach faz de uma atividade, no detalhe da corrida e no feed
de insights.
_Avoid_: análise, comentário, feedback

### Meta e progresso

**Meta**:
A prova que o atleta quer correr, com distância e data alvo.
_Avoid_: objetivo, target, prova

**Avaliação do coach**:
A leitura crítica que o coach faz dos dados da Meta e do atleta antes de gerar o plano, apontando
inconsistências e oferecendo um valor conservador.
_Avoid_: validação, checagem, diagnóstico

**Marco**:
Um ponto de progresso da meta, em 25%, 50% e 75% da distância alvo.
_Avoid_: milestone, etapa, checkpoint

**Benchmark de 3 km**:
O tempo de referência do atleta em 3 km, usado para calcular os paces do plano.
_Avoid_: teste de 3 km, time trial, referência de pace

**Melhor tempo recente**:
O melhor desempenho do atleta em uma distância de referência dentro dos últimos 90 dias, usado como
evidência para os paces, o volume e a meta do plano. Não confundir com **Melhor tempo**, que é uma
Conquista.
_Avoid_: PR, RP, recorde pessoal, best effort

**Conquista**:
Um resultado notável do histórico do atleta — troféu, melhor tempo ou previsão.
_Avoid_: badge, medalha, prêmio

**Troféu**:
A conquista por um feito alcançado, como um recorde pessoal.
_Avoid_: medalha, badge

**Melhor tempo**:
A conquista pelo menor tempo do atleta em uma distância.
_Avoid_: recorde pessoal, PR, best effort

**Previsão**:
A conquista que estima o tempo do atleta em outra distância a partir do histórico.
_Avoid_: projeção, estimativa

**Próximo treino**:
A próxima Sessão de corrida a cumprir, ignorando as de descanso e avançando para a semana seguinte
quando necessário; não considera Treino de força.
_Avoid_: próximo, treino de hoje, agenda

**Analytics semanal**:
O resumo de distância, pace e tempo da semana atual do atleta.
_Avoid_: estatísticas, relatório, dashboard

**Balanço semanal**:
A leitura do coach sobre uma semana do plano, do planejado contra o realizado até as propostas para
as semanas seguintes.
_Avoid_: relatório, resumo semanal, review, feedback

### Saúde e segurança

**Perfil do atleta**:
Os dados que o atleta declara sobre si — data de nascimento, consentimento, preferências de treino
e medidas corporais.
_Avoid_: conta, cadastro, usuário

**Medida corporal**:
Um dado do corpo do atleta informado por ele com data — peso, altura ou circunferência —, visível
ao atleta e ao coach.
_Avoid_: shape, físico, medidas do corpo

**Condição de saúde**:
A condição ou limitação de saúde declarada pelo próprio atleta no Perfil do atleta, usada como dado
de segurança que o Plano respeita; não é diagnóstico nem Relato de desconforto.
_Avoid_: doença, condição médica, diagnóstico, limitação de treino

**Política de idade**:
O conjunto de limites de distância, volume e qualidade que varia com a idade do atleta.
_Avoid_: restrição, limite de idade, regra de segurança

**Alerta de saúde**:
O aviso gerado quando o treino do atleta passa de um limite da política de idade.
_Avoid_: aviso, warning, notificação

**Alerta de orientação**:
O aviso que orienta o atleta a parar ao sentir dor ou desconforto e a relatar ao coach antes de
continuar o treino.
_Avoid_: alerta de saúde, aviso, notificação

**Alerta de excesso de treino**:
O aviso gerado quando o treino concluído do atleta passa do limite de volume de corrida, de Volume
de força ou de frequência semanal; é distinto do Alerta de saúde e do Alerta de orientação.
_Avoid_: alerta de saúde, aviso de sobrecarga, notificação de excesso

**Relato de desconforto**:
A comunicação do atleta ao coach sobre dor ou desconforto sentido antes, durante ou depois do
treino.
_Avoid_: queixa, sintoma, reclamação

**Consentimento de saúde**:
O registro de que o atleta está ciente do uso dos seus dados de saúde.
_Avoid_: aceite, termo, autorização

**Consentimento de medidas corporais**:
O registro de que o atleta aceita o uso das suas Medidas corporais para o acompanhamento do treino;
revogá-lo apaga todas as Medidas corporais do atleta.
_Avoid_: aceite de medidas, autorização de peso

**Consentimento de condição de saúde**:
O registro de que o atleta aceita o uso das suas Condições de saúde para orientar o Plano e o contexto
do coach; revogá-lo apaga todas as Condições de saúde do atleta.
_Avoid_: aceite de condição, autorização de saúde

### Integração

**Resync**:
A reimportação manual do histórico de atividades do atleta a partir do Strava.
_Avoid_: sincronização, importação, refresh

**Webhook**:
O aviso que o Strava envia ao Veltra quando uma atividade nova aparece.
_Avoid_: callback, evento, notificação

### Planejamento

**Funcionalidade (F)**:
A unidade de entrega de produto, com número global que nunca muda.
_Avoid_: feature, épico, iniciativa

**PRD**:
O documento que descreve o problema, os fluxos e os critérios de aceite de uma funcionalidade.
_Avoid_: requisitos, briefing

**Spec**:
O documento que descreve como uma funcionalidade será construída, com as decisões de
implementação e as tarefas.
_Avoid_: especificação técnica, design doc

**Tarefa**:
A unidade de trabalho de uma funcionalidade, numerada dentro dela e com critérios de aceite.
_Avoid_: item, subtarefa, ticket

**Plano de tarefa**:
O documento que descreve, antes do código, o contrato que uma tarefa cria e como cada critério de
aceite será aprovado.
_Avoid_: plano de implementação, plano de execução
