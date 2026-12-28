# 03: Área de Medidas corporais no Perfil do atleta

**Status:** em andamento

**Objetivo:** exibir a área **Medidas corporais** no **Perfil do atleta** com consentimento próprio, registro por data, último valor de cada medida, histórico, edição, exclusão e revogação com confirmação, tratando carregamento, vazio, erro e sucesso em pt-BR e preservando o formulário quando o salvamento falha.

**Escopo:** entram o client HTTP e os tipos de Medidas corporais, o componente reutilizável da área em `src/components/ui` montado em `/profile`, o consumo das rotas `GET /body-measurements`, `PUT /body-measurements/:date`, `DELETE /body-measurements/:date`, `POST /body-measurements/consent` e `DELETE /body-measurements/consent`, o formulário com os seis campos e unidades, carregamento/erro com tentar novamente, estado sem consentimento, estado vazio, último valor e histórico por data, edição por data, confirmação de exclusão e de revogação com os textos de referência do PRD, o tratamento de erro de salvamento sem perder os valores e o roteiro manual. Ficam de fora o backend/rotas (01), o contexto do coach/Balanço (02), página nova, item de sidebar, Server Action, WebSocket/SSE, runner de testes de frontend, fotos, percentual de gordura, massa muscular, gráficos, metas de peso e qualquer classificação ou inferência de saúde.

**Bloqueada por:** 01 — Medidas corporais no backend.

**Decisões consumidas de outras tarefas:** 01 — Medidas corporais no backend: contrato das rotas, forma da visão (`consent`, `latest`, `measurements`), códigos de erro, data real não futura, `PUT` de conjunto completo e revogação com apagamento.

**LLD de origem:** §17.1 — App Router; §17.3 — Client HTTP; §17.5 — Design system; §17.6 — Páginas e dados; §18 — Verificação, scripts e testes; `docs/design-system.md`.

**LLD a atualizar:** §17.3 — Client HTTP (`body-measurements.ts` e tipos); §17.5 — Design system (`body-measurements-card`); §17.6 — Páginas e dados (área no Perfil); §18.3 — Testes existentes (se o roteiro/verificação mudar); §20 — Lacunas e cuidados conhecidos; HLD §5.1 e §11; `docs/design-system.md` §Componentes.

## Critérios de aceite

- [ ] **CA1** · `src/lib/api/body-measurements.ts` expõe `getBodyMeasurements`, `saveBodyMeasurement`, `deleteBodyMeasurement`, `acceptBodyMeasurementsConsent` e `revokeBodyMeasurementsConsent` usando o client existente e os tipos novos de `types.ts`, devolvendo `BodyMeasurementsView` e propagando `ApiError` sem engolir erro.
- [ ] **CA2** · A área **Medidas corporais** aparece em `/profile` sem página, item de sidebar, Server Action, WebSocket ou SSE novo, usando tokens e componentes do design system e helpers de `lib/format.ts`; ela busca a visão em `useEffect` com flag `active` e trata carregamento, erro com "Tentar novamente", estado sem consentimento, estado vazio e feedback de sucesso em pt-BR, sem bloquear o restante do Perfil quando falha.
- [ ] **CA3** · Sem consentimento, a área mostra "Você ainda não aceitou o uso das suas medidas corporais." e a ação de aceitar, sem formulário; aceitar libera a área e exibe o estado vazio "Você ainda não tem medidas corporais registradas." quando não há registros; o formulário tem data com máximo hoje e os campos "Peso (kg)", "Altura (cm)", "Cintura (cm)", "Quadril (cm)", "Braço (cm)" e "Coxa (cm)", escolher uma data já registrada carrega os valores para edição e salvar envia o conjunto completo.
- [ ] **CA4** · A área exibe o último valor de cada medida e o histórico por data (mais recente primeiro), com unidades visíveis; editar um registro atualiza o mesmo registro; "Excluir registro" pede confirmação "Excluir as medidas desta data?" e só depois chama a exclusão, atualizando último valor e histórico; "Revogar consentimento" pede confirmação "Revogar o consentimento apaga todas as suas medidas corporais. Deseja continuar?" e só depois chama a revogação, voltando ao estado sem consentimento; cancelar não altera nada.
- [ ] **CA5** · Erro ao salvar exibe a mensagem do servidor em pt-BR (ou fallback fixo), mantém os valores digitados no formulário e permite nova tentativa; erro de carga não apaga o restante do Perfil; excluir/revogar falhando mantém o estado atual e permite nova tentativa; a interface não exibe medidas de outra conta.
- [ ] **CA6** · `npx tsc --noEmit` passa no frontend e o roteiro manual da spec §8.3 é executado com os resultados esperados (consentimento, estados, validação, edição, exclusão, revogação, erro de salvamento, privacidade entre contas, chat e Balanço semanal); HLD/LLD e `docs/design-system.md` são atualizados com o as-built.
