# Catálogo de exercícios curado a partir do wger

A `F11` precisava de exercícios com imagem e busca em pt-BR sem criar um catálogo próprio do zero
nem depender de um serviço de terceiros em tempo real. Decidimos importar um subconjunto curado do
catálogo do wger, com atribuição e licença registradas por exercício e por imagem, imagem estática
(sem GIF) e nomes em pt-BR, servido pelo próprio Veltra; o nome livre do exercício continua como
alternativa para o que não estiver no catálogo.

**Considered Options:** usar o free-exercise-db (dados em Unlicense, mas as imagens têm origem
incerta, risco para produto público); usar o ExerciseDB ou o espelho OSS (GIFs prontos, mas
serviço de terceiros sem SLA e licença de mídia e termos incertos); chamar a API pública do wger
em tempo real (sem curadoria, dependente de disponibilidade externa e de tradução); montar um
catálogo 100% próprio (controle total, custo alto de conteúdo e imagem).

**Consequences:** a importação precisa manter a atribuição e os termos CC-BY-SA por entrada e o
crédito de autor; o catálogo é atualizado de forma curada, sem chamada a API de terceiros em
tempo de execução; a busca em pt-BR e o nome livre continuam no mesmo fluxo; trocar de fonte de
dados exige nova ADR ou atualização desta.
