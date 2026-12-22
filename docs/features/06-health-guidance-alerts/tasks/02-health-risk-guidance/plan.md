# Plano da F06-T02: Classificação de risco e orientação de segurança

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um relato de desconforto com sinal de urgência, quando o atleta envia a mensagem, então o relato fica com `risk = emergency` e `status = closed`, o prompt do coach recebe a orientação de parar, não continuar o treino e procurar atendimento de emergência, e nenhuma proposta de plano é validada, persistida ou devolvida, mesmo que o modelo tenha gerado o bloco `<proposta>`.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, caso "fecha o relato de urgência com risco emergency"; em `src/coach/coach.service.spec.ts`, caso "suprime propostas e orienta emergência no relato de urgência". Complemento no roteiro da spec §8.3, passo 3, que confere o texto real em pt-BR.

### CA2

**Marca:** teste de unidade

**Cenário:** Dado um relato que pede avaliação profissional, quando o atleta envia a mensagem, então o relato fica com `risk = professional` e `status = closed`, o prompt do coach recebe a orientação de procurar ajuda profissional antes de voltar a treinar, e nenhuma proposta de plano é exibida.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, caso "fecha o relato de avaliação com risco professional"; em `src/coach/coach.service.spec.ts`, caso "suprime propostas e orienta avaliação no relato professional". Complemento no roteiro da spec §8.3, passo 3.

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um relato classificado como `self_care`, quando o atleta envia a mensagem, então o relato permanece aberto em `guidance`, o prompt do coach recebe a instrução de que pode ajustar o plano sem diagnóstico, prescrição ou tratamento, e a proposta validada chega ao atleta.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, caso "mantém o relato leve em guidance e permite propostas"; em `src/coach/coach.service.spec.ts`, caso "expõe a proposta validada quando o relato é cuidado leve". Complemento no roteiro da spec §8.3, passo 2.

### CA4

**Marca:** teste de unidade

**Cenário:** Dado que a classificação falha, estoura o timeout, devolve JSON inválido, traz um valor fora de `emergency|professional|self_care`, ou que não há fornecedor configurado, quando o atleta envia a mensagem, então o relato recebe `professional`, fecha, e nenhuma proposta é exibida.

**Teste previsto:** unidade em `src/ai/ai.service.spec.ts`, caso "devolve null quando a classificação não traz um risco conhecido" e o caso existente "segue sem IA quando nenhum fornecedor está configurado" ampliado para a classificação; em `src/health-guidance/health-guidance.service.spec.ts`, caso "usa professional quando a classificação devolve null".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um relato leve aberto com `risk = self_care`, quando uma nova mensagem é classificada como `professional` ou `emergency`, então o relato guarda o maior risco observado, fecha, e a mesma consulta que liberava propostas passa a bloqueá-las, de modo que o relato não volta a aceitar ajuste de plano.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, caso "mantém o maior risco e fecha o relato quando o risco escala"; em `src/coach/coach.service.spec.ts`, caso "não expõe propostas quando o relato escala para professional".

### CA6

**Marca:** teste de unidade

**Cenário:** Dado um relato de urgência ou avaliação fechado e um relato leve em `guidance`, quando chega uma nova mensagem com sinal de saúde depois do relato fechado, então um novo relato é criado e classificado; enquanto o relato é leve e aberto, a mensagem seguinte continua o mesmo relato e pode receber propostas.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "cria outro relato depois de um relato fechado pela classificação" e "mantém o relato leve em guidance e permite propostas".

### CA7

**Marca:** teste de unidade

**Cenário:** Dado o diff da tarefa, quando a suíte roda, então os casos de parser, tarefa, classificação e supressão passam, e os comandos de verificação do backend terminam sem erro.

**Teste previsto:** `npx jest src/ai/ai.service.spec.ts src/ai/model-router.spec.ts src/health-guidance/health-guidance.service.spec.ts src/coach/coach.service.spec.ts`; `npx eslint` nos arquivos TS alterados; `npm run build`.

## Contrato

O contrato não muda. A T02 não cria, altera ou remove rota, evento nem tabela: as três rotas de Health guidance continuam planejadas para a T03, o chat e o SSE mantêm a forma atual, e `discomfort_reports.risk` já nasceu na T01 como `varchar` nullable — a T02 só passa a preenchê-la. O bloco de segurança do prompt e o default `professional` são regra de negócio, provados pelos critérios.

## Verificação do contrato

| Item | Prova |
| --- | --- |
| Nenhuma rota, evento ou tabela nova, alterada ou removida | Revisão do diff contra a tabela de rotas do HLD §8 e o modelo do LLD §4.1: nenhuma linha entra ou muda; a T02 só preenche `risk`. |
| `risk` recebe `emergency`/`professional`/`self_care` e o maior observado | `CA1`, `CA2`, `CA3` e `CA5`. |
| O default conservador é `professional` | `CA4`. |
| O relato de urgência/avaliação fica `closed` e o leve fica `guidance` | `CA1`, `CA2`, `CA3` e `CA6`. |

## Decisões

- **Classificação antes da resposta.** O `CoachService` anexa o relato, monta o contexto, classifica a mensagem e só então chama o `coach_reply`, porque a faixa de risco entra no prompt dessa chamada; a classificação nunca roda em paralelo nem depois do texto.
- **Default no domínio.** `AiService.assessHealthRisk` devolve `HealthRisk | null`; `HealthGuidanceService` converte `null` em `professional`. A IA não decide a regra conservadora; o serviço do relato decide, e o mesmo vale para timeout, falha e ausência de fornecedor, que chegam como `null`.
- **Enum no domínio.** `src/health-guidance/health-risk.ts` exporta `HealthRisk` (`self_care` < `professional` < `emergency`), o guard `isHealthRisk`, a ordem e `maxRisk`; o `AiService` importa o tipo (somente tipo, sem ciclo de módulo) e o reuso chega nas T03–T06, como a spec §7 declara.
- **Parser tolerante, sem chute.** O parser extrai do primeiro `{` ao último `}`, aceita texto ao redor e code fence, e devolve `null` para JSON inválido ou valor fora das três faixas; nunca infere `self_care`.
- **Entrada da classificação em builder puro.** `src/health-guidance/health-risk-context.ts` monta o JSON em pt-BR com a mensagem, as últimas mensagens do relato e o treino de referência; o contexto completo do coach (perfil, três planos, dez atividades) não é enviado, para não pagar tokens que a classificação não usa.
- **Janela de histórico.** O classificador recebe as últimas 6 mensagens da conversa; o relato não guarda texto nem vínculo de mensagem, então a conversa é o histórico do relato.
- **Treino de referência.** O contexto do chat passa a devolver a próxima sessão não-descanso a partir de hoje (dia, data, tipo, distância e pace) e ela vai como `treinoDeReferencia` na classificação; não há parser de “sessão citada” — o modelo recebe a sessão mais próxima como referência.
- **Risco recalculado em cada mensagem.** Enquanto o relato está aberto, toda mensagem é classificada; o risco persistido é `maxRisk(anterior, novo)`, e a escalada nunca reduz o valor.
- **Transição de estado.** `self_care` mantém `guidance`; `professional` e `emergency` levam a `closed` na mesma gravação do risco. Fechar em T02 vale só para o relato em `guidance`; `awaiting_return` e `awaiting_follow_up` entram nas T04–T05.
- **Supressão centralizada.** `HealthGuidanceService.allowsPlanProposals(report)` devolve verdadeiro só para relato ausente ou `risk = self_care`; relato presente com `risk` nulo continua bloqueando, preservando a regra da T01 até a primeira classificação. O `CoachService` consulta esse método em vez de repetir a comparação.
- **Sem retentativa e sem rejeição na faixa bloqueada.** Quando `allowsPlanProposals` é falso, o `CoachService` não valida as propostas brutas, não persiste propostas nem rejeições, não dispara a retentativa silenciosa e não anexa o aviso “não gerei nenhuma mudança”, que convidaria a pedir ajuste em um caso em que o ajuste é proibido.
- **Faixa no prompt.** O `CoachService` anexa ao `COACH_SYSTEM_PROMPT`, antes do contexto, um bloco vindo de `src/health-guidance/health-guidance-prompt.ts`: urgência (parar, não continuar, procurar atendimento de emergência, sem proposta de plano), avaliação (procurar ajuda profissional antes de voltar a treinar, sem proposta) e cuidado leve (pode propor ajuste, sem diagnóstico, prescrição ou tratamento). A seção de segurança atual do prompt continua valendo para o chat sem relato e para o restante das regras.
- **Cópia do bloco de segurança.** Emergência: “O relato desta conversa foi classificado como urgência. Nesta resposta, oriente o atleta a parar, não continuar o treino e procurar atendimento de emergência (SAMU 192). Não proponha mudança no plano, não faça diagnóstico nem prescreva tratamento e não minimize o relato.” Avaliação: troca a primeira e a segunda frases por “classificado como caso que pede avaliação profissional” e “oriente procurar ajuda profissional antes de voltar a treinar”. Cuidado leve: “classificado como cuidado leve ou excesso de treino; você pode propor ajuste no plano, sempre em pt-BR e sem diagnóstico, prescrição ou tratamento”, mantendo os limites de volume, pace e idade do contexto.
- **Tarefa e roteamento.** `AiTask` ganha `health_guidance`, `MAX_TOKENS_BY_TASK` recebe `300` e `decide` devolve `premium` com motivo próprio; `OPENAI_MODEL_ROUTING=cheap|premium` continua forçando o tier como nas demais tarefas. `assessHealthRisk` chama `invokeParsed` com temperatura `0` e timeout de `20 s`, sem escalonamento (a tarefa já é premium).
- **Módulo.** `HealthGuidanceModule` importa `AiModule` para injetar `AiService`; `CoachModule` já importa os dois, então não há ciclo novo.
- **Sem API nova.** A T02 não cria controller, DTO nem cliente de frontend; a rota do relato e o `guidanceMessageId` chegam na T03.
- **Risco por relato.** Um novo relato recomeça a classificação, como o CA6 e a spec §6.1 determinam; não há risco acumulado por conversa.
- **Aviso local omitido na faixa bloqueada.** O aviso “_Mostrei seu plano acima, mas não gerei nenhuma mudança…_” da T01 não é anexado quando a faixa bloqueia as propostas: ele convida o atleta a pedir ajuste em urgência/avaliação, onde o ajuste é proibido. A mensagem de orientação continua em `message.content`.
- **Histórico do classificador em seis mensagens.** A classificação recebe as últimas 6 mensagens da conversa, não todas as mensagens desde a criação do relato: o relato não guarda texto nem vínculo de mensagem, a janela fixa limita custo e latência por mensagem e a spec §5.3 pede só as “últimas mensagens do relato”, sem número.

## Arquivos e interfaces

- `veltra-backend/src/health-guidance/health-risk.ts` (novo): `HealthRisk = 'self_care' | 'professional' | 'emergency'`, `isHealthRisk(value: unknown): value is HealthRisk`, ordem de gravidade e `maxRisk(anterior: HealthRisk | null | undefined, novo: HealthRisk): HealthRisk`.
- `veltra-backend/src/health-guidance/health-risk-context.ts` (novo): `buildHealthRiskContext(input: { message, history, session? }): string`, JSON em pt-BR com `mensagem`, `ultimasMensagens` e `treinoDeReferencia`; limite de 6 mensagens e de tamanho por mensagem.
- `veltra-backend/src/health-guidance/health-guidance-prompt.ts` (novo): `safetyInstructions(risk: HealthRisk): string`, o bloco de orientação por faixa anexado ao prompt do coach.
- `veltra-backend/src/health-guidance/entities/discomfort-report.entity.ts`: `risk` passa de `string | null` para `HealthRisk | null`; coluna, nulabilidade e índices não mudam.
- `veltra-backend/src/health-guidance/health-guidance.service.ts`: injeta `AiService`; novos `classifyReport(userId, report, message, history, session?): Promise<DiscomfortReport>` (classifica, aplica o maior risco, fecha fora de `self_care`, grava e devolve o relato) e `allowsPlanProposals(report: DiscomfortReport | null): boolean`.
- `veltra-backend/src/health-guidance/health-guidance.module.ts`: importa `AiModule`.
- `veltra-backend/src/ai/ai.service.ts`: `assessHealthRisk(context: string): Promise<HealthRisk | null>`, parser privado de `{ risk }`, timeout de 20 s e log de uso pela tarefa `health_guidance`.
- `veltra-backend/src/ai/model-router.ts`: `AiTask` ganha `'health_guidance'`; `MAX_TOKENS_BY_TASK.health_guidance = 300`; `decide` devolve `premium` para a tarefa.
- `veltra-backend/src/coach/coach.service.ts`: classifica o relato antes da resposta, consulta `allowsPlanProposals`, anexa `safetyInstructions(risk)` ao prompt e amplia `buildContext` para devolver a próxima sessão de referência.
- `veltra-backend/src/health/health-alerts.service.ts`: sem mudança; o alerta de saúde da política de idade continua independente do relato.

## Testes existentes que mudam

- `veltra-backend/src/ai/ai.service.spec.ts`: `textForTask` ganha o caso `health_guidance`; o caso "pede cada tarefa ao fornecedor com o prompt, a temperatura, o teto e o timeout do LLD" ganha a asserção da classificação (tarefa, temperatura `0`, `300` tokens, `20 s`); o caso "segue sem IA quando nenhum fornecedor está configurado" passa a cobrir também `assessHealthRisk`; o caso de failover "atende pelo alternativo… em cada caminho de texto" passa a incluir a classificação e a contagem de chamadas do alternativo; a saída inválida com tier `cheap` no dublê dispara o escalonamento existente, então o caso de inválido fixa o tier `premium` no dublê para provar o `null` sem escalar.
- `veltra-backend/src/health-guidance/health-guidance.service.spec.ts`: o módulo de teste ganha o dublê de `AiService` (nova dependência do construtor); os casos da T01 continuam iguais, porque `attachReport` não muda.
- `veltra-backend/src/coach/coach.service.spec.ts`: o dublê de `HealthGuidanceService` ganha `classifyReport` e `allowsPlanProposals`; os casos da T01 "não expõe propostas enquanto o relato está sem classificação" e "mantém a resposta sem proposta em uma mensagem de continuação do relato, mesmo sem palavra-chave" passam a usar relato classificado e os novos métodos, porque a decisão de suprimir deixa de ser `risk === null` no `CoachService`.
- `veltra-backend/src/ai/model-router.spec.ts`: ganha o caso da tarefa `health_guidance` no tier `premium`; nenhum caso existente muda.

## Mudança de dados

Nenhuma. `discomfort_reports.risk` já existe desde a T01 e passa a ser preenchida; não há seed, backfill nem migration nova (`LLD §20`).

## Documentos atualizados

Nenhum. O delta `(F06, planejado)` do HLD (`§6.10`, `§8`, `§10`, `§11`) e do LLD (`§11.10`, `§12`, `§12.1`, `§12.2`, `§19.4`, `§20`) já foi commitado com a spec; a implementação só remove o marcador das seções que entregar, como pede a spec §9.
