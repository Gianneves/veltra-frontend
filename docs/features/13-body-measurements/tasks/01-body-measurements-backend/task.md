# 01: Medidas corporais no backend

**Status:** em andamento

**Objetivo:** persistir o **Consentimento de medidas corporais** e as **Medidas corporais** por data do atleta e expor as rotas autenticadas de consentimento, registro, edição, exclusão e leitura do último valor/histórico, com o snapshot de contexto (atual + últimos 20 registros) disponível para o coach e o Balanço semanal.

**Escopo:** entram a coluna `users.bodyMeasurementsConsentAt`, a entidade `body_measurements` com único `(userId, date)` e UUID v7, o módulo `body-measurements` com controller, service, DTOs e helper puro de snapshot, as rotas `GET /body-measurements`, `PUT /body-measurements/:date`, `DELETE /body-measurements/:date`, `POST /body-measurements/consent` e `DELETE /body-measurements/consent`, a validação de data e valores no servidor, o último valor por campo e o histórico calculados na leitura, a revogação transacional, o escopo por usuário e o spec unitário do service. Ficam de fora a injeção do snapshot no chat e no Balanço semanal (02), a área no frontend (03), migrations versionadas, qualquer regra automática por peso/IMC e qualquer mudança em plano, política de idade, alerta de saúde, analytics, aderência, conquistas ou insights.

**Bloqueada por:** Nenhuma (pode começar imediatamente).

**Decisões consumidas de outras tarefas:** Nenhuma.

**LLD de origem:** §2 — Convenções transversais; §4.1 — Entidades e colunas; §4.2 — Observações de modelagem; §5.5 — UsersService / UsersController; §18 — Verificação, scripts e testes; §19.1 — Novo endpoint autenticado; §19.2 — Nova entidade.

**LLD a atualizar:** §3.2 — AppModule; §4.1 — Entidades e colunas (`users`, `body_measurements`); §4.2 — Observações de modelagem; nova seção do módulo `body-measurements` (rotas, consentimento, último valor/histórico, snapshot e erros); §20 — Lacunas e cuidados conhecidos (registrar a entidade/coluna sem migration e a cobertura do spec); HLD §5.2, §7, §8 e §11.

## Critérios de aceite

- [ ] **CA1** · `users.bodyMeasurementsConsentAt` (timestamptz nullable) e `body_measurements` existem: `id` UUID v7 em `@BeforeInsert`, `userId` sem FK explícita, `date` em `YYYY-MM-DD`, os seis campos de medida (`weightKg`, `heightCm`, `waistCm`, `hipCm`, `armCm`, `thighCm` em kg/cm) nulos ou preenchidos com ao menos um positivo por linha, auditoria e índice único `(userId, date)`; o módulo é registrado no `AppModule` e importa `SessionModule`.
- [ ] **CA2** · `GET /body-measurements` devolve a visão com `consent`, `latest` (último valor e data de cada um dos seis campos, ou `null`) e `measurements` (histórico por data decrescente); sem consentimento devolve `consent: false`, `latest` todo nulo e `measurements: []`, sem expor linhas; `PUT` e `DELETE` preservam o `id` do registro existente e recalculam a visão na resposta.
- [ ] **CA3** · `PUT /body-measurements/:date` grava o conjunto completo da data (campo omitido ou `null` é limpo), exige ao menos um valor finito positivo, valida data real não futura no calendário local e faz upsert por `(userId, date)` sem duplicar; `DELETE /body-measurements/:date` remove o registro do próprio atleta e devolve a visão recalculada. Os erros `CONSENT_REQUIRED` (400), `INVALID_MEASUREMENT_DATE` (400), `EMPTY_BODY_MEASUREMENTS` (400) e `BODY_MEASUREMENT_NOT_FOUND` (404) são aplicados no servidor, com mensagem em pt-BR.
- [ ] **CA4** · `POST /body-measurements/consent` aceita o consentimento de forma idempotente sem criar medida; `DELETE /body-measurements/consent` limpa `bodyMeasurementsConsentAt` e apaga todas as medidas do atleta na mesma transação, de forma idempotente, abortando sem resíduo em falha no meio. Sem consentimento, `GET` não expõe dados e `PUT`/`DELETE` de medida são recusados.
- [ ] **CA5** · Toda leitura, mutação e snapshot filtram por `userId`; registro de outro atleta não aparece, não é alterado nem excluído, e `DELETE` de data inexistente ou de outro atleta responde `404 BODY_MEASUREMENT_NOT_FOUND`; o snapshot expõe o último valor por campo calculado sobre o histórico inteiro e no máximo 20 registros mais recentes por data decrescente, sendo `null` sem consentimento ou sem registros; valores de medidas não são logados.
- [ ] **CA6** · `src/body-measurements/body-measurements.service.spec.ts` prova consentimento, CRUD por data, validação, substituição/limpeza, último valor/histórico, exclusão, revogação transacional, escopo por usuário, erros e snapshot; `npx jest src/body-measurements/body-measurements.service.spec.ts`, `npx eslint` nos arquivos TS alterados e `npm run build` passam; HLD/LLD são atualizados com o as-built.
