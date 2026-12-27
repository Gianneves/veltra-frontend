# Treino de força não é Sessão e pode dividir o dia com a corrida

O atleta que também treina força precisava registrar o treino de academia sem distorcer as regras
da corrida. Decidimos que um **Treino de força** é uma entidade própria, ligada a uma data e não à
Semana do plano: pode dividir o dia com uma Sessão (inclusive a Sessão de descanso), existe mesmo
sem Plano vigente e é concluído manualmente, sem Strava nem pareamento com Atividade. O Dia único
continua valendo para as Sessões de corrida, o Volume planejado continua só de corrida e a
Política de idade não muda nesta entrega.

**Considered Options:** modelar o treino de força como uma Sessão dentro do Plano (quebraria Dia
único, Volume planejado e a geração do plano); tratá-lo como Atividade manual (misturaria com as
corridas do Strava e o pareamento); exigir Meta e Plano vigente para registrar (deixaria de fora o
atleta sem plano, justamente o caso que motivou a funcionalidade).

**Consequences:** o Treino de força entra na Aderência semanal como item separado, convive com
qualquer Sessão no mesmo dia e não altera Analytics semanal, Próximo treino, Dashboard, alertas de
saúde nem Política de idade; o catálogo de exercícios (`F11`) e a leitura de volume pelo coach
(`F12`) partem dessa separação; as regras de corrida seguem intactas no HLD.
