# 01: Condições de saúde no backend

**Status:** em andamento

**Objetivo:** permitir que o atleta aceite o **Consentimento de condição de saúde** e declare, edite, leia e remova suas **Condições de saúde** de uma lista fechada em pt-BR, com o consentimento próprio, a visão das condições ativas e a restrição efetiva combinada, e disponibilizar o snapshot interno que o coach consumirá nas tarefas seguintes.

**Escopo:** entram a coluna `users.healthConditionConsentAt`, a entidade `health_conditions` (UUID v7, índice por `userId`, sem FK explícita), o módulo `health-conditions` com controller, service, DTOs e o helper puro de categorias/restrição/snapshot, as rotas `GET /health-conditions`, `POST /health-conditions/consent`, `DELETE /health-conditions/consent`, `POST /health-conditions`, `PUT /health-conditions/:id` e `DELETE /health-conditions/:id`, a validação de categoria/detalhe, a revogação transacional, o escopo por usuário, a ausência de log de dado de saúde e o spec único do service. As mutações de condição respondem com `planAdjustment: null` nesta tarefa; o ajuste do **Plano**, a exceção da **Sessão de benchmark**, a integração no coach e a interface ficam nas tarefas seguintes. Ficam de fora migrations versionadas, regra por peso/IMC e alteração de `PATCH /users/me`.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**Decisões consumidas de outras tarefas:** Nenhuma.

**LLD de origem:** §2 — Convenções transversais; §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §5.5 — UsersService / UsersController; §5.6 — Medidas corporais; §13.2 — Ajustes de plano; §18 — Verificação, scripts e testes; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade.

**LLD a atualizar:** §3.2 — AppModule; §4.1 — Entidades e colunas (`users`, `health_conditions`); §4.2 — Observações de modelagem; nova subseção do módulo `health-conditions`; §19.1/§19.2; §20 — Lacunas e cuidados conhecidos; HLD §5.2, §7, §8 e §11.

## Critérios de aceite

- [ ] **CA1** · `users.healthConditionConsentAt` (timestamptz nullable) e `health_conditions` existem com `id` UUID v7 em `@BeforeInsert`, `userId` sem FK explícita, `category` na lista fechada, `detail` opcional com `trim` e limite de 500 caracteres, auditoria e índice em `userId`; o módulo registra as entidades e importa `SessionModule`, e o `AppModule` importa o módulo.
- [ ] **CA2** · `GET /health-conditions` devolve `consent`, `categories` na ordem do PRD, `conditions` com a restrição fixa de cada categoria e `restriction` combinada pelo mais conservador por alavanca; sem consentimento devolve `consent: false`, `conditions: []` e restrição padrão, sem expor linhas; `automatic` é verdadeiro só com categoria não `other` e `benchmarkDispensed` é verdadeiro quando o teto de qualidade efetivo é zero.
- [ ] **CA3** · `POST /health-conditions/consent` é idempotente e mantém o instante original; `DELETE /health-conditions/consent` limpa o consentimento e apaga todas as condições do atleta na mesma transação, aborta sem resíduo em falha e é idempotente; `POST`/`PUT`/`DELETE` de condição sem consentimento devolvem `400 CONDITION_CONSENT_REQUIRED` sem escrita.
- [ ] **CA4** · Categoria fora da lista ou detalhe inválido devolve `400 INVALID_HEALTH_CONDITION`; `PUT`/`DELETE` de id malformado, inexistente ou de outro atleta devolve `404 HEALTH_CONDITION_NOT_FOUND`; `PUT` aceita campos parciais e `detail: null`/vazio limpa o detalhe; remover apaga só a condição; toda leitura/escrita filtra por `userId`, nenhum valor de categoria/detalhe é logado e os outros consentimentos/medidas não mudam.
- [ ] **CA5** · `getSnapshot` é `null` sem consentimento ou sem condição e, com dados, devolve condições (categoria, rótulo, detalhe) e restrição efetiva; o helper puro cobre todas as combinações do mapeamento do PRD §5; `src/health-conditions/health-conditions.service.spec.ts` prova consentimento, revogação transacional, CRUD, validação, combinação, snapshot, escopo, erros e ausência de efeito em plano; `npx jest src/health-conditions/health-conditions.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam; HLD/LLD são atualizados com o as-built.
