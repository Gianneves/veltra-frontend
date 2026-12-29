# 06: Área Condições de saúde no Perfil

**Status:** a fazer

**Objetivo:** permitir que o atleta, no **Perfil do atleta**, aceite ou revogue o **Consentimento de condição de saúde** e declare, edite e remova suas **Condições de saúde** em pt-BR, com estados de carregamento, vazio, erro e sucesso, avisos de restrição/exceção e confirmações de remoção/revogação.

**Escopo:** entram o client `src/lib/api/health-conditions.ts`, os tipos em `src/lib/api/types.ts` (categoria, condição, visão, restrição, `planAdjustment`), o helper `src/lib/health-condition-display.ts`, o componente `src/components/ui/health-conditions-card.tsx` e sua montagem em `/profile`; tratam consentimento, lista fechada vinda da API, detalhe opcional, edição, exclusão e revogação com `alert-dialog`, textos de referência do PRD §5, aviso de "outra sem mapeamento", aviso da exceção da **Sessão de benchmark**, feedback de **Ajuste imediato**/`planFailed`, falha preservando o formulário, isolamento de erro do restante do Perfil e `npx tsc --noEmit` + roteiro manual. Ficam de fora página/item de sidebar novos, `/goal`, `/training-plan`, `calibration-card`, `CONDITION_CAP`/`CalibrationContent` e qualquer regra de backend.

**Bloqueada por:** `01 — Condições de saúde no backend`, `03 — Restrição imediata no Plano vigente e guardas`.

**Decisões consumidas de outras tarefas:** `01 — Condições de saúde no backend`: rotas, visão, lista fechada, restrição e regra de consentimento; `03 — Restrição imediata no Plano vigente e guardas`: formato de `planAdjustment` nas mutações.

**LLD de origem:** §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §19.3 — Nova página no frontend (molde de componente, sem rota nova); §18.1 — Frontend.

**LLD a atualizar:** §17.3 (novo client e tipos); §17.5 (`health-conditions-card`); §17.6 (Perfil); §20 — Lacunas e cuidados conhecidos (prova de frontend); HLD §5.1 e §11 (UX).

## Critérios de aceite

- [ ] **CA1** · `src/lib/api/health-conditions.ts` expõe leitura, consentimento (aceitar/revogar) e CRUD de condição usando o client existente, com `ApiError` propagado; `types.ts` tipa a visão/mutação/restrição/`planAdjustment`; o helper de exibição deriva rótulos de efeito e textos em pt-BR da restrição/categorias devolvidas pelo servidor, sem repetir os números do mapeamento.
- [ ] **CA2** · A área **Condições de saúde** no `/profile` busca a visão em `useEffect` com flag `active`, isola carregamento/erro (com "Tentar novamente") do restante do Perfil e não altera dados do atleta, política de idade nem Medidas corporais; sem consentimento mostra o texto de referência e "Aceitar consentimento" sem formulário; com consentimento mostra o aviso educativo, o formulário "Condição"/"Detalhe (opcional)" e o estado vazio de referência.
- [ ] **CA3** · A lista mostra cada condição com categoria, detalhe, efeitos e ações de editar/remover; editar carrega a condição no formulário e salva via `PUT`; remover exige confirmação com o texto do PRD e apaga só a condição; revogar consentimento exige confirmação com o texto do PRD, apaga todas as condições e volta ao estado sem consentimento; cancelar não chama a API; `other` exibe o aviso de ausência de restrição automática; `benchmarkDispensed` exibe o aviso de exceção; mutação com `planAdjustment.immediate` exibe **Ajuste imediato** e `planFailed` avisa em pt-BR sem perder a visão.
- [ ] **CA4** · Falha ao salvar exibe mensagem em pt-BR do servidor (ou fallback) mantendo os campos preenchidos e permitindo tentar de novo; falha ao carregar/remover/revogar mantém a visão atual e permite nova tentativa; sucesso exibe feedback em pt-BR; usar tokens/componentes do design system (`PerformanceCard`, `Button`, `AlertDialog`, `surface*`/`on-surface*`/`primary*`/`error*`), sem cor literal, sem Server Action/WebSocket/SSE e sem runner de teste novo.
- [ ] **CA5** · `npx tsc --noEmit` passa; o roteiro manual da spec §8.3 passos 1–3, 6 e 12–13 é executado e registra o resultado esperado (consentimento, CRUD, confirmações, falha preservando dados, escopo entre contas e não alteração de medidas/peso/IMC); HLD/LLD são atualizados com o as-built.
