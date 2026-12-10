# Plano da F06-T01: Alerta de orientação e relato no coach

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado um atleta que nunca relatou desconforto, quando abre uma semana do plano e expande uma sessão qualquer — inclusive descanso — e, em outro momento, abre o detalhe de uma atividade, então vê o alerta de orientação em pt-BR nos dois lugares, como cartão no fluxo da página, sem modal, overlay ou qualquer bloqueio da tela.

**Teste previsto:** roteiro manual da spec §8.3, passos 1 e 2; a revisão procura o mesmo cartão nas duas telas e confere que ele não depende de resposta da API.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o alerta em uma sessão do plano ou no detalhe de uma atividade, quando o atleta aciona "Relatar ao coach", então o chat abre com o campo de mensagem contendo o texto inicial do relato e com o texto de apoio visível, nenhuma mensagem é enviada sozinha e o campo continua editável.

**Teste previsto:** roteiro manual da spec §8.3, passo 2; a revisão confere o foco no campo, o texto de apoio, a ausência de envio automático e a edição antes de enviar.

### CA3

**Marca:** teste de unidade

**Cenário:** Dado um atleta em uma conversa do coach, quando envia uma mensagem com sinal de saúde, então um relato não fechado é criado para o usuário e para a conversa; mensagens seguintes enquanto o relato está aberto são anexadas a ele e uma mensagem com sinal depois de um relato fechado cria outro.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "cria um relato para a mensagem com sinal de saúde", "anexa a mensagem seguinte ao relato não fechado" e "cria outro relato depois de um relato fechado"; em `src/coach/coach.service.spec.ts`, caso "registra o relato ao enviar a mensagem".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado um relato criado para um atleta, quando a implementação grava a linha, então ela contém só os metadados do ciclo — sem o texto da mensagem nem o texto da orientação — e uma consulta feita por outro `userId` não devolve o relato.

**Teste previsto:** unidade em `src/health-guidance/health-guidance.service.spec.ts`, casos "grava só metadados, sem o texto do relato" e "escopa o relato pelo usuário e pela conversa".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado um relato ativo e ainda sem `risk`, quando o coach gera uma resposta que contém bloco de proposta, então a mensagem persistida e a resposta devolvida não expõem proposta alguma, o texto da orientação é gravado e não há segunda chamada de IA para buscar propostas.

**Teste previsto:** unidade em `src/coach/coach.service.spec.ts`, casos "não expõe propostas enquanto o relato está sem classificação" e "mantém a resposta sem proposta em uma mensagem de continuação do relato, mesmo sem palavra-chave".

### CA6

**Marca:** teste de unidade

**Cenário:** Dado um atleta com conversas, mensagens, relatos e plano, quando apaga as conversas do coach, então conversas, mensagens e relatos do usuário são removidos e nenhuma escrita acontece no plano.

**Teste previsto:** unidade em `src/coach/coach.service.spec.ts`, caso "apaga conversas, mensagens e relatos do usuário e mantém o plano"; em `src/health-guidance/health-guidance.service.spec.ts`, caso "apaga os relatos das conversas do usuário".

### CA7

**Marca:** teste de unidade

**Cenário:** Dado o diff da tarefa, quando a suíte roda, então os casos novos e alterados passam, e os comandos de verificação do backend e do frontend terminam sem erro.

**Teste previsto:** `npx jest src/health-guidance/health-guidance.service.spec.ts src/coach/coach.service.spec.ts`; `npx eslint` nos arquivos alterados; `npm run build`; `npx tsc --noEmit` no `veltra-frontend`.

## Contrato

Rotas e eventos: nenhum é criado, alterado ou removido. A resposta do chat e do streaming continua com a mesma forma; a supressão de propostas é regra de negócio, provada por CA5.

### `discomfort_reports` · postgres · nova

| Coluna | Tipo | Nulo | Padrão | Observação |
| --- | --- | --- | --- | --- |
| `id` | uuid | não | — | PK; UUID v7 no `@BeforeInsert`. |
| `userId` | uuid | não | — | Escopo do atleta; sem FK explícita, como `training_plans.userId` (`LLD §4.2`). |
| `conversationId` | uuid | não | — | FK `coach_conversations`; o texto do relato fica em `coach_messages`. |
| `status` | varchar | não | — | `guidance`, `awaiting_return`, `awaiting_follow_up` ou `closed`; validado no serviço. Na T01 nasce `guidance`. |
| `risk` | varchar | sim | `NULL` | `self_care`, `professional` ou `emergency`; guarda o maior observado. Na T01 permanece `NULL` (classificação é da T02). |
| `returnSessionId` | uuid | sim | `NULL` | FK `training_sessions`; preenchido na T04. |
| `guidanceMessageId` | uuid | sim | `NULL` | FK `coach_messages`; última resposta do coach com as propostas vigentes (T03). |
| `followUpMessageId` | uuid | sim | `NULL` | FK `coach_messages`; pergunta fixa da sessão de retorno (T05). |
| `decisions` | jsonb | sim | `NULL` | Lista append-only `{ proposalKey, kind, decision, changes, reason: { proposal, athlete? }, decidedAt }` (T03). |
| `followUpAskedAt` | timestamptz | sim | `NULL` | Controle de idempotência da pergunta (T05). |
| `followUpAnsweredAt` | timestamptz | sim | `NULL` | Controle de resposta do atleta (T05). |
| `createdAt` | timestamptz | não | `now()` | Auditoria. |
| `updatedAt` | timestamptz | não | `now()` | Auditoria. |

Chaves e relações:

- PK em `id`.
- `conversationId` → `coach_conversations(id)` com `ON DELETE CASCADE`.
- `returnSessionId` → `training_sessions(id)` com `ON DELETE SET NULL`.
- `guidanceMessageId` → `coach_messages(id)` com `ON DELETE SET NULL`.
- `followUpMessageId` → `coach_messages(id)` com `ON DELETE SET NULL`.
- `userId` sem FK, como as demais entidades escopadas por atleta.
- Sem único em `conversationId`: a conversa pode acumular relatos ao longo do tempo.

Índices:

- `(userId, status)`.
- `(conversationId)`.

Restrições e observações:

- Não há `CHECK` no banco; `status` e `risk` são `varchar` validados no serviço, como registra a spec §4.1.
- Sem migration versionada: em desenvolvimento a tabela nasce por `synchronize`; produção continua bloqueada pela lacuna de migrations (`LLD §20`).

## Verificação do contrato

| Item | Prova |
| --- | --- |
| Tabela criada com as colunas e o relato nasce em `status = guidance` e `risk = NULL` | `CA3` |
| `userId` e `conversationId` escopam o relato; nenhuma coluna guarda o texto livre | `CA4` |
| FK de `conversationId` com cascade e remoção conjunta no `DELETE /coach/chat` | `CA6` |
| Índices `(userId, status)` e `(conversationId)` | Nenhum critério os prova: são desempenho das consultas do serviço e a forma é conferida na revisão da entidade contra `LLD §4.1`. |
| FKs `returnSessionId`, `guidanceMessageId` e `followUpMessageId` com `SET NULL` | Nenhum critério da T01 as escreve; a forma é conferida na revisão da entidade e o uso chega em T03–T05. |
| Colunas `decisions`, `followUpAskedAt` e `followUpAnsweredAt` | Nenhum critério da T01 as preenche; a forma é conferida na revisão e o uso chega em T03–T05. |
| Ausência de `CHECK` e de migration | Documento: a conferência do fim da tarefa olha a entidade e a configuração de `synchronize`, conforme `spec §4.1` e `LLD §20`. |

## Decisões

- **Detecção do sinal.** Reuso `hasHealthSignal` de `src/ai/model-router.ts` e acrescento `desconfort\w*` ao padrão existente. Uma lista só serve ao roteamento premium e à abertura do relato, e "desconforto" passa a escalar o chat para premium, coerente com o sinal de saúde já descrito no `LLD §12.1`.
- **Regra de abertura.** `HealthGuidanceService.attachReport(userId, conversationId, text)` devolve o relato aberto da conversa quando existe, independentemente de a mensagem atual ter palavra-chave; só abre um relato novo quando não há relato aberto e o texto tem sinal de saúde. A continuação do relato é a conversa aberta, como no follow-up da spec §2.6, e não uma nova mensagem classificada.
- **Momento da criação.** O relato é criado logo depois de a mensagem do atleta ser gravada e antes da chamada de IA, para que falha do fornecedor não perca o relato e a mensagem seguinte continue o mesmo ciclo.
- **Supressão na T01.** Enquanto o relato ativo tem `risk` nulo, o `CoachService` não valida as propostas brutas, não persiste propostas/rejeições e não dispara a retentativa silenciosa; a resposta em texto continua. O aviso de fallback existente ("não gerei nenhuma mudança") é mantido, porque só informa que nada mudou e não expõe proposta. A T02 troca essa condição pela faixa de risco.
- **Sem `risk` tipado ainda.** A coluna nasce `string | null` e sempre nula na T01; o enum e os valores `self_care`/`professional`/`emergency` são da T02, como a decomposição da spec §7 declara.
- **Cascade testável.** `CoachService.deleteConversations` chama `HealthGuidanceService.deleteReportsForConversations(userId, ids)` antes de apagar mensagens e conversas, além da FK em cascata. É o mesmo padrão já usado para mensagens e permite provar CA6 sem Postgres; a FK continua como defesa no banco.
- **Módulo sem ciclo.** `CoachModule` importa `HealthGuidanceModule`; o caminho inverso não existe na T01, então não há `forwardRef`. `AppModule` também registra o módulo, como o `LLD §3.2` já descreve. Controller, `SessionModule` e dependências de edição de sessão entram na T03.
- **Sem API no frontend.** A T01 não consome relato pela API; o alerta é estático e o modo de relato é só de interface. Tipos e cliente `health-guidance.ts` chegam na T03, quando existem as rotas.
- **Cópia do alerta.** Cartão `orientation-alert` com título "Dor ou desconforto?", texto "Se sentir dor ou desconforto, pare e não force. Avise o coach antes de continuar o treino." e ação "Relatar ao coach", no vocabulário do `GLOSSARY.md` (alerta de orientação e relato de desconforto; sem "sintoma").
- **Cópia do modo de relato.** `?report=discomfort` pré-preenche o campo com "Quero relatar um desconforto: " e mostra o apoio "Conte onde e quando sentiu, se foi durante ou depois do treino, se passou ou continua e o que você estava fazendo. O coach orienta com segurança, mas não faz diagnóstico nem substitui uma avaliação profissional." Nada é enviado automaticamente.
- **Posição na interface.** Na sessão expandida, o alerta entra no `SessionCard`, depois do conteúdo da sessão, e aparece em qualquer tipo, inclusive descanso. No detalhe da atividade, entra em um cartão "Orientação" antes de "Saúde & Segurança", sempre visível, sem depender de `health.alerts`.

## Arquivos e interfaces

- `veltra-backend/src/health-guidance/entities/discomfort-report.entity.ts`: entidade `DiscomfortReport` com as colunas do contrato, tipo `DiscomfortReportStatus = "guidance" | "awaiting_return" | "awaiting_follow_up" | "closed"` e as relações de cascade/`SET NULL`.
- `veltra-backend/src/health-guidance/health-guidance.service.ts`: `HealthGuidanceService.attachReport(userId: string, conversationId: string, text: string): Promise<DiscomfortReport | null>` e `deleteReportsForConversations(userId: string, conversationIds: string[]): Promise<void>`.
- `veltra-backend/src/health-guidance/health-guidance.module.ts`: registra a entidade e provê/exporta `HealthGuidanceService`.
- `veltra-backend/src/ai/model-router.ts`: `HEALTH_SIGNAL_PATTERN` ganha `desconfort\w*`; assinatura de `hasHealthSignal` não muda.
- `veltra-backend/src/coach/coach.service.ts`: injeta `HealthGuidanceService`; `streamMessage` anexa o relato depois de gravar a mensagem do atleta e suprime propostas quando o relato ativo está sem `risk`; `deleteConversations` remove os relatos antes das mensagens.
- `veltra-backend/src/coach/coach.module.ts`: importa `HealthGuidanceModule`.
- `veltra-backend/src/app.module.ts`: importa `HealthGuidanceModule`.
- `veltra-frontend/src/components/ui/orientation-alert.tsx`: `OrientationAlert({ className }: { className?: string })`, cartão estático com link para `/coach/chat?report=discomfort`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: `SessionCard` renderiza `OrientationAlert`.
- `veltra-frontend/src/app/(authenticated)/activities/[id]/page.tsx`: cartão "Orientação" com `OrientationAlert`.
- `veltra-frontend/src/app/(authenticated)/coach/chat/page.tsx`: envolve o conteúdo em `Suspense`, lê `report=discomfort` com `useSearchParams`, pré-preenche o campo e exibe o texto de apoio.

## Testes existentes que mudam

- `veltra-backend/src/coach/coach.service.spec.ts`: o módulo de teste ganha o dublê de `HealthGuidanceService` (nova dependência do construtor) e o caso de `deleteConversations` passa a exigir a remoção dos relatos. Os demais casos continuam iguais porque as mensagens dos fixtures não têm sinal de saúde.
- `veltra-backend/src/ai/model-router.spec.ts`: nenhuma mudança necessária; o caso de sinal de saúde existente continua passando e a palavra nova é provada na especificação de `HealthGuidanceService`.

## Mudança de dados

Nenhuma. A tabela nasce vazia, sem seed ou backfill; em desenvolvimento é criada por `synchronize` e produção continua sem migration (`LLD §20`).

## Documentos atualizados

Nenhum. O delta `(F06, planejado)` do HLD (`§5.1`, `§5.2`, `§6.10`, `§7`, `§8`, `§10`, `§11`), do LLD (`§3.2`, `§4.1`, `§4.2`, `§11.10`, `§17.3`–`§17.6`, `§20`) e do design system já foi commitado com a spec; a implementação só remove o marcador das seções que entregar, como pede a spec §9.
