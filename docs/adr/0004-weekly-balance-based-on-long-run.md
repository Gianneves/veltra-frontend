# Balanço semanal nasce no longão e finaliza no domingo

O balanço semanal precisava de um momento previsível para aparecer sem depender de o atleta abrir a
tela, e a semana do plano é segunda a domingo. O longão pode ser qualquer dia, escolhido na criação
do plano, e na semana da prova ele não existe. Decidimos que o balanço nasce na conclusão do longão
— ou da prova, quando não há longão —, é atualizado até o fim do domingo e só então fica final; sem
longão nem prova concluídos, nasce no fim do domingo com a falta. A semana continua seg–dom.

**Considered Options:** gerar sempre no fim do domingo (simples, mas o atleta só recebe depois da
semana); fechar na conclusão da última sessão de corrida (correto para a semana, mas ignora o longão
como âncora e atrasa o retorno quando ele não é o último dia); forçar o longão a ser sempre o último
dia (quebraria a escolha de dia do atleta e a semana da prova).

**Consequences:** o balanço é um artefato vivo durante a semana e um registro final a partir de
segunda; atividade que chega depois do fim do domingo entra nos números da semana com nota e não
reescreve a leitura nem as decisões já tomadas; a semana da prova usa a prova como âncora; a geração
do plano não muda.
