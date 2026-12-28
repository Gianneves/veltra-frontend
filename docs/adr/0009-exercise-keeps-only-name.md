# Exercício salvo guarda só o nome, sem vínculo com o catálogo

A `F11` precisava usar o catálogo para busca e seleção sem mudar as regras do **Treino de força**
da `F10`. Decidimos que o catálogo ajuda apenas na escolha: o **Exercício** salvo guarda só o nome,
sem referência persistente à entrada do catálogo, e imagem, atribuição, crédito do autor e licença
aparecem somente na busca e seleção. Isso preserva o histórico por nome exato da `F10`, evita que
remoções ou renomeações na curadoria alterem treinos já salvos e mantém a escolha do catálogo como
ação explícita do atleta.

**Considered Options:** guardar referência persistente à entrada do catálogo (permitiria mostrar
imagem e atribuição no treino aberto e propagar atualizações, mas mudaria o modelo de dados e o
histórico por nome exato e faria remoções na curadoria afetarem treinos salvos); copiar imagem e
atribuição no momento da escolha (sem propagação, mas com cópia de dados de licença e imagem por
exercício e risco de ficar desatualizada); guardar só o nome (escolhida, menor superfície e
compatível com a `F10`).

**Consequences:** o treino aberto e o histórico não exibem imagem nem atribuição do catálogo; nome
livre igual ao nome de um item do catálogo coincide pela regra de nome exato, sem associação
automática; remover ou renomear no catálogo vale só para buscas e seleções futuras; exibir imagem
ou vínculo no treino depois exige nova decisão e mudança de contrato.
