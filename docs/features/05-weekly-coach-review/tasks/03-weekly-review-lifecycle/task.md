# 03: Ciclo de vida do balanço

**Status:** em andamento

**Objetivo:** O balanço acompanha a semana: atualiza quando o insumo muda, nasce pelo pedido antes do longão, fica final no fim do domingo e mostra a atividade que chega depois com nota, sem reescrever texto nem decisões.

**Escopo:** Atualização por hash de insumo (atividade, pareamento, edição, ajuste de volume, meta, perfil e semanas seguintes); `POST /weekly-reviews/generate` e botão de pedir o balanço; finalização na primeira leitura depois de `weekEnd`, com `finalizedAt`; retrato de `includedActivityIds` e nota de atividade atrasada; estado `failed` com nova tentativa respeitando a trava; uma revisão por plano mesmo sob leitura concorrente. Ficam de fora: propostas, decisões e dashboard.

**Bloqueada por:** 02 — Balanço da semana na leitura.

**Decisões consumidas de outras tarefas:** 02 — Balanço da semana na leitura: contrato do payload, vocabulário de estados, janela da semana e hash de insumo.

**LLD de origem:** §8.1 — Endpoints; §8.2 — Geração do plano (padrão de disparo na leitura e trava); §14 — Analytics; §16 — Redis e processamento assíncrono; ADR-0004.

**LLD a atualizar:** §11 — subseção do balanço semanal (ciclo de vida); §16 — chave `weekly-review:attempt`; §20 — lacunas mantidas.

## Critérios de aceite

- [ ] **CA1** · Mudança em atividade, pareamento, sessão, meta, perfil ou semana seguinte faz o hash mudar e a próxima leitura regerar a mesma revisão; duas leituras com o mesmo insumo não chamam a IA de novo.
- [ ] **CA2** · Pedido explícito antes do longão cria ou atualiza a mesma revisão parcial, sem tratar o que falta como perdido; semana futura devolve `not_started` sem gerar; semana sem plano devolve `400 NO_PLAN`.
- [ ] **CA3** · Depois de `weekEnd`, a primeira leitura produz o final e grava `finalizedAt`; a segunda não chama IA; atividade fora do retrato aparece em `lateActivities` e nas métricas, com a nota em pt-BR, sem mudar `content`, `proposals` ou `decisions`.
- [ ] **CA4** · Falha de IA fica em `failed`, com mensagem em pt-BR e nova tentativa permitida depois da trava; com Redis fora, a geração segue sem trava e não corrompe dado.
- [ ] **CA5** · A revisão não regride de `final` para `partial`; desfazer a âncora ou editar a semana não faz o balanço desaparecer.
- [ ] **CA6** · `weekly-reviews.service.spec.ts` cobre os cenários acima; `npx jest` no spec tocado, `npx eslint` nos arquivos alterados, `npm run build` e `npx tsc --noEmit` no frontend passam.
- [ ] **CA7** · Pedido explícito com `weekStart` ausente, inválido ou que não é segunda-feira devolve `400 INVALID_WEEK` sem chamar a IA.
