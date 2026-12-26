# 02: Prévia da Avaliação do coach

**Status:** em andamento

**Objetivo:** mostrar a Avaliação do coach antes de criar ou editar a Meta e gerar o plano, explicando inconsistências entre o declarado e os dados demonstrados, oferecendo usar o valor conservador ou manter o valor informado e aplicando a escolha no servidor antes de salvar e regenerar o plano.

**Escopo:** entram a prévia sem persistência (`POST /goals/assessment`), as verificações determinísticas de Benchmark, tempo-alvo, maior corrida e dias de treino, os valores conservadores e textos de referência, o resumo opcional de IA `goal_assessment` com fallback, a aplicação de `assessmentChoices` em criar/editar Meta e a etapa de Avaliação na página `/goal`. Ficam de fora a Sessão de benchmark (03), a Calibração do plano (05–06), alterações na metodologia de geração (01) e reescrever a Meta sem a confirmação do atleta.

**Bloqueada por:** 01 — Metodologia de plano baseada em evidência.

**Decisões consumidas de outras tarefas:** 01 — Metodologia de plano baseada em evidência: Melhores tempos recentes (voltas/corrida inteira), VDOT e tempo equivalente de 3 km, nível demonstrado e detecção de Benchmark inconsistente (>5%).

**LLD de origem:** §2 — Convenções transversais; §5.1 — AuthSessionService; §8.3 — Cálculo de paces; §9 — Goals; §12 — AI service; §12.1 — Roteamento de modelos; §12.2 — Onde o custo é consumido; §17.3 — Client HTTP; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado; §19.4 — Nova regra de IA.

**LLD a atualizar:** §3.2 — AppModule (se a injeção do AiModule mudar); §3.3 — Variáveis de ambiente (se nova variável); §9 — Goals; §12 — AI service; §12.1 — Roteamento de modelos; §12.2 — Onde o custo é consumido; §17.3 — Client HTTP; §17.6 — Páginas e dados; §19.1 — Novo endpoint autenticado; §19.4 — Nova regra de IA; §20 — Lacunas e cuidados conhecidos (remover o marcador `(F07, planejado)` do escopo).

## Critérios de aceite

- [ ] **CA1** · `POST /goals/assessment` autenticado recebe os dados da Meta (e `goalId` opcional na edição), não grava nada e devolve `{ coachAvailable, summary, evidence, inconsistencies }`; `goalId` inexistente ou de outro atleta responde `404 ASSESSMENT_GOAL_NOT_FOUND`.
- [ ] **CA2** · As verificações determinísticas cobrem: Benchmark declarado não verificado mais de 5% mais rápido que o tempo equivalente de 3 km dos Melhores tempos recentes; tempo-alvo com veredito `agressiva` ou `improvavel` (com tempo realista conservador); maior corrida declarada mais de 25% acima da maior demonstrada nos últimos 90 dias (com distância e tempo demonstrados); dias de treino acima de `maior(3, corridas por semana recentes + 1)` para iniciante/novice com histórico e acima de 4 dias sem evidência recente (com dias sugeridos ≥3). Cada inconsistência traz código, mensagem de referência em pt-BR, valor declarado e valor conservador.
- [ ] **CA3** · O resumo em pt-BR usa a tarefa `goal_assessment` (`premium`, temperatura 0,2, timeout 20 s, teto 500 tokens) quando há fornecedor; sem fornecedor, falha, timeout ou saída inválida, a resposta traz `coachAvailable: false` e o texto fixo do PRD, mantendo evidências e inconsistências determinísticas.
- [ ] **CA4** · `POST /goals` e `PUT /goals/:id` aceitam `assessmentChoices` (`conservative`/`keep`): escolha conservadora ajusta `threeKmTime`, `targetTime`, `longestRunDistance`/`longestRunTime` ou `daysPerWeek`/`runDays` (preservando o dia do longão e os dias escolhidos) antes de salvar e regenerar; `keep` mantém o valor informado; escolha omitida aplica o conservador; código desconhecido ou escolha inválida devolve `400 INVALID_ASSESSMENT_CHOICE`.
- [ ] **CA5** · A página `/goal` chama a prévia ao confirmar o formulário, mostra resumo, evidências e cada inconsistência com as ações "usar o valor conservador" e "manter meu valor", exibe o estado de coach indisponível em pt-BR com "Tentar novamente" sem bloquear o salvar, envia as escolhas na criação/edição e trata carregamento e erro em pt-BR.
- [ ] **CA6** · Sem inconsistência, a pessoa confirma a Avaliação e a Meta é salva/regenerada normalmente; nenhuma resposta da Avaliação é persistida como rascunho ou snapshot.
- [ ] **CA7** · Os specs de `goal-assessment` (helper puro), `GoalsService`, `AiService` e os utilitários de `goals.ts`/tipos do frontend cobrem limiares, valores conservadores, aplicação/omissão de escolhas, fallback do resumo, escopo e erro de escolha; `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit` passam.
