# Plano da F13-T03: Área de Medidas corporais no Perfil do atleta

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa, quando quem revisa confere `src/lib/api/body-measurements.ts` e `src/lib/api/types.ts`, então encontra `getBodyMeasurements`, `saveBodyMeasurement`, `deleteBodyMeasurement`, `acceptBodyMeasurementsConsent` e `revokeBodyMeasurementsConsent` usando `api.get`, `api.put`, `api.del` e `api.post` do client existente nas rotas de `§5.6` (`/body-measurements`, `/body-measurements/:date` e `/body-measurements/consent`, com `:date` codificado no caminho), devolvendo `BodyMeasurementsView` e propagando `ApiError` sem capturar nem engolir o erro; os tipos novos de `types.ts` cobrem a visão (`consent`, `latest`, `measurements`), o último valor (`value`, `date`), o registro por data e o payload `PUT` com os seis campos em kg/cm aceitando `null`; `saveBodyMeasurement` envia o conjunto completo da data e não existe outro módulo de client, página, item de sidebar, Server Action, WebSocket ou SSE novo.

### CA2

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual da spec §8.3, passos 1, 2 e 11, quando quem revisa confere `src/components/ui/body-measurements-card.tsx` e `src/app/(authenticated)/profile/page.tsx`, então a área **Medidas corporais** é um componente reutilizável em `src/components/ui` montado em `/profile` sem alterar os cartões existentes, usando tokens e componentes do design system (`PerformanceCard`, `Button`, `alert-dialog`, tokens `surface*`/`on-surface*`/`primary*`) e helpers de `src/lib/format.ts` (incluindo data de calendário local); ela busca a visão em `useEffect` com flag `active` e trata carregamento, erro com "Tentar novamente", estado sem consentimento, estado vazio e feedback de sucesso em pt-BR; falha ao carregar a área não bloqueia nem apaga o restante do Perfil (dados do atleta e política de idade continuam carregando e utilizáveis), e a área não reprova o restante do Perfil por um `Promise.all`.

### CA3

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual da spec §8.3, passos 1 a 4, quando quem revisa confere o estado sem consentimento e o formulário, então sem consentimento a área mostra exatamente "Você ainda não aceitou o uso das suas medidas corporais." e a ação de aceitar, sem formulário nem campos de medida; aceitar chama `POST /body-measurements/consent`, atualiza a visão e, sem registros, exibe "Você ainda não tem medidas corporais registradas." junto do formulário; o formulário tem data com máximo hoje (data local) e os campos "Peso (kg)", "Altura (cm)", "Cintura (cm)", "Quadril (cm)", "Braço (cm)" e "Coxa (cm)"; escolher uma data já registrada carrega os valores desse registro para edição e data sem registro começa vazia; salvar envia o conjunto completo (campo vazio vira `null`).

### CA4

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual da spec §8.3, passos 4, 5 e 7, quando quem revisa confere o último valor, o histórico e as confirmações, então a área exibe o último valor de cada uma das seis medidas com unidade e data e o histórico por data (mais recente primeiro) com unidades visíveis, formatação pt-BR e ações de editar e excluir por registro; editar (na linha do histórico ou escolhendo a data) carrega o registro no formulário e salvar substitui o mesmo registro sem duplicar; "Excluir registro" abre o `alert-dialog` com "Excluir as medidas desta data?" e só depois de confirmar chama `DELETE /body-measurements/:date`, atualizando último valor e histórico; "Revogar consentimento" abre o `alert-dialog` com "Revogar o consentimento apaga todas as suas medidas corporais. Deseja continuar?" e só depois de confirmar chama `DELETE /body-measurements/consent`, voltando ao estado sem consentimento e limpando o formulário; cancelar em qualquer uma das confirmações não altera estado nem chama a API.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e o roteiro manual da spec §8.3, passos 3, 6 e 8, quando quem revisa confere os erros e a privacidade, então erro ao salvar exibe a mensagem do servidor em pt-BR (ou fallback fixo em pt-BR quando não houver mensagem utilizável), mantém todos os valores digitados no formulário e permite nova tentativa, sem limpar os campos nem recarregar a visão; erro de carga é restrito à área e não apaga o restante do Perfil; falha ao excluir ou ao revogar mantém a visão atual, exibe a mensagem em pt-BR (ou fallback fixo) e permite nova tentativa sem mudar o estado; a interface lê apenas a visão da sessão atual, não guarda medidas em cache persistente (`localStorage`/`sessionStorage`) nem exibe dados de outra conta, e respostas antigas depois do unmount são ignoradas pela flag `active`.

### CA6

**Marca:** revisão humana

**Cenário:** Dado o resumo de verificação da implementação, quando quem revisa confere, então `npx tsc --noEmit` passou no frontend; o roteiro manual da spec §8.3 foi executado e registra os resultados esperados nos onze passos (consentimento, estados, validação, edição, exclusão, revogação, erro de salvamento, privacidade entre contas, chat, Balanço semanal e carregamento/erro de carga); e os documentos do escopo estão atualizados com o as-built e sem os marcadores `(F13-T03, planejado)` — HLD §5.1 e §11, LLD §17.3, §17.5, §17.6, §18.3 e §20, e `docs/design-system.md` §Componentes.

## Contrato

O contrato não muda. As rotas `GET /api/v1/body-measurements`, `PUT /api/v1/body-measurements/:date`, `DELETE /api/v1/body-measurements/:date`, `POST /api/v1/body-measurements/consent` e `DELETE /api/v1/body-measurements/consent` já foram criadas e documentadas na F13-T01 e são apenas consumidas por esta tarefa; nenhum evento ou tabela é criado, alterado ou removido.

## Verificação do contrato

Nenhum item novo de contrato a provar: a tarefa não cria, altera nem remove rota, evento ou tabela. O consumo das rotas existentes pelo client é conferido em `CA1`, o tratamento dos estados e erros das respostas é conferido em `CA2`–`CA5`, e o roteiro manual de `CA6` confere o comportamento observável das cinco operações na tela.

## Decisões

- Os tipos novos ficam em `src/lib/api/types.ts`: `BodyMeasurementField`, `BodyMeasurementValues`, `BodyMeasurementLatestEntry`, `BodyMeasurementsLatest`, `BodyMeasurementRecord`, `BodyMeasurementsView` e `BodyMeasurementInput` (seis campos opcionais anuláveis para o `PUT`), derivados de `LLD §5.6` e da forma real da resposta. Motivo: `CA1` e `LLD §17.3`; o client converte `snake_case` → `camelCase` nas respostas e o payload `PUT` já usa os nomes em camelCase do DTO.
- `src/lib/api/body-measurements.ts` expõe `getBodyMeasurements(): Promise<BodyMeasurementsView>`, `saveBodyMeasurement(date, values): Promise<BodyMeasurementsView>`, `deleteBodyMeasurement(date): Promise<BodyMeasurementsView>`, `acceptBodyMeasurementsConsent(): Promise<BodyMeasurementsView>` e `revokeBodyMeasurementsConsent(): Promise<BodyMeasurementsView>`, chamando `api.get`, `api.put`, `api.del`, `api.post` e `api.del` nas rotas de `§5.6` e codificando `date` com `encodeURIComponent`; nenhuma função captura o erro. Motivo: `CA1` e spec §5.3; o componente decide o estado de erro e a mensagem em pt-BR.
- `src/lib/format.ts` ganha `formatCalendarDate(value: string): string`, que interpreta `YYYY-MM-DD` com `parseDateInput` (calendário local) e formata em pt-BR (`dd/mm/aaaa`), devolvendo "-" para vazio/inválido; o formulário usa `formatDateInput(new Date())` para o máximo do campo de data e `formatNumber(value, 2)` para números com até duas casas decimais. Motivo: `CA2` e spec §2.6/§6.4; reutiliza os helpers de data de calendário local sem deslocar o dia em fusos negativos e evita arredondar valores decimais na exibição.
- O componente `BodyMeasurementsCard` em `src/components/ui/body-measurements-card.tsx` é montado em `/profile` abaixo da grade existente, dentro do retorno da página, sem alterar os dois cartões atuais; ele tem o próprio `useEffect` com flag `active` e estados `view`, `loading`, `loadError` e `reloadKey` (botão "Tentar novamente" incrementa a chave). A falha de carga fica isolada da página, que continua carregando perfil e política de idade em paralelo. Motivo: `CA2`, `CA5` e spec §2.6/§6.4.
- O formulário guarda `date` (inicialmente o dia local de hoje via `formatDateInput(new Date())`) e os seis campos como strings; `handleDateChange` e a ação "Editar" de um registro do histórico preenchem os campos com o registro correspondente de `view.measurements` (convertendo números para texto) ou limpam os campos quando a data não tem registro. Salvar monta o payload completo dos seis campos (`""` → `null`, demais → `Number(valor)`) e chama `saveBodyMeasurement(date, payload)` sem pré-validar vazio ou data futura no cliente, deixando a validação do servidor devolver `400 EMPTY_BODY_MEASUREMENTS` ou `400 INVALID_MEASUREMENT_DATE`; a mensagem do servidor é exibida em pt-BR (fallback fixo quando ausente) e os valores digitados permanecem no formulário. Motivo: `CA3` e `CA5`, spec §6.4 e roteiro §8.3 passos 3 e 6; a tela não inventa regra paralela à do servidor.
- As ações de consentimento, exclusão e revogação substituem a visão pelo `BodyMeasurementsView` devolvido pela rota e exibem feedback de sucesso em pt-BR ("Consentimento de medidas corporais aceito.", "Medidas corporais salvas com sucesso.", "Registro de medidas excluído.", "Consentimento de medidas corporais revogado."); "Excluir registro" e "Revogar consentimento" abrem `alert-dialog` com os textos de referência do PRD e só chamam a API após confirmar; cancelar fecha sem chamar a API. Falha em exclusão/revogação mantém a visão atual, mostra a mensagem em pt-BR (ou fallback fixo) e mantém a ação disponível para nova tentativa. Motivo: `CA4`, `CA5` e spec §6.4/§6.1/§6.2.
- Sem consentimento, a área mostra o texto "Você ainda não aceitou o uso das suas medidas corporais." e o botão de aceitar, sem renderizar formulário; com consentimento e `measurements` vazio, mostra "Você ainda não tem medidas corporais registradas." junto do formulário; com registros, mostra o último valor de cada campo com unidade (`kg` para `weightKg` e `cm` para os demais) e a data, e o histórico em ordem de data decrescente (ordem recebida do servidor) com as ações de editar e excluir. Motivo: `CA3`, `CA4` e spec §6.4/§5.1.
- A área não cria página, item de sidebar, Server Action, WebSocket ou SSE; não persiste medidas em `localStorage`/`sessionStorage` nem em estado global, e toda leitura/escrita passa pelo client que usa a sessão via cookie. Motivo: `CA2`, `CA5` e spec §2.6/§2.7; a privacidade entre contas é garantida pelo servidor e o componente não mantém resíduo de outra conta.
- Nenhum runner de testes de frontend é introduzido e nenhum spec de backend é tocado: a prova do frontend é `npx tsc --noEmit`, revisão do diff e o roteiro manual da spec §8.3. Motivo: `CA6`, `LLD §18.3` e `.opencode/rules/tests.md`.
- Os documentos recebem o delta com o marcador `(F13-T03, planejado)` no commit deste plano; a implementação troca o marcador pelo as-built. Motivo: os donos do contrato descrevem a regra antes do código e `CA6` confere o as-built.

## Arquivos e interfaces

- `veltra-frontend/src/lib/api/types.ts` (alterado): tipos `BodyMeasurementField`, `BodyMeasurementValues`, `BodyMeasurementLatestEntry`, `BodyMeasurementsLatest`, `BodyMeasurementRecord`, `BodyMeasurementsView` e `BodyMeasurementInput`.
- `veltra-frontend/src/lib/api/body-measurements.ts` (novo): `getBodyMeasurements`, `saveBodyMeasurement`, `deleteBodyMeasurement`, `acceptBodyMeasurementsConsent` e `revokeBodyMeasurementsConsent`, propagando `ApiError`.
- `veltra-frontend/src/lib/format.ts` (alterado): novo helper `formatCalendarDate(value: string): string` para formatar `YYYY-MM-DD` como data de calendário local em pt-BR.
- `veltra-frontend/src/components/ui/body-measurements-card.tsx` (novo): componente `BodyMeasurementsCard` com consentimento, estado vazio, formulário por data, último valor, histórico, edição, exclusão e revogação com `alert-dialog`, tratando carregamento, erro com "Tentar novamente", falha ao salvar preservando o formulário, feedback de sucesso e privacidade da sessão.
- `veltra-frontend/src/app/(authenticated)/profile/page.tsx` (alterado): monta `BodyMeasurementsCard` abaixo da grade existente, sem alterar os cartões de dados do atleta e política de idade.
- `docs/features/13-body-measurements/tasks/03-measurements-profile-ui/task.md` (alterado): status para "em andamento".
- `docs/hld.md`, `docs/lld.md` e `docs/design-system.md`: delta desta tarefa (ver "Documentos atualizados").

## Testes existentes que mudam

Nenhum. O frontend não tem suíte automatizada; `npx tsc --noEmit` continua sendo a verificação automática e nenhum spec de backend é tocado.

## Mudança de dados

Nenhuma. Nenhuma tabela, coluna, seed ou backfill muda; a tarefa apenas consome as rotas e a visão já entregues na F13-T01.

## Documentos atualizados

- `docs/hld.md`, §5.1 "Frontend": a linha do Perfil passa a incluir a área **Medidas corporais** com consentimento próprio, registro por data, último valor, histórico, edição, exclusão e revogação (F13-T03, planejado).
- `docs/hld.md`, §11 "Limitações e dívidas conhecidas": nova linha de Medidas corporais no Perfil com o componente em `components/ui`, montagem em `/profile` sem página/sidebar/Server Action/WebSocket/SSE novo, isolamento de carregamento/erro, estados e confirmações, formulário e histórico, validação pelo servidor e prova por `npx tsc --noEmit` e roteiro manual.
- `docs/lld.md`, §17.3 "Client HTTP": novo módulo `body-measurements.ts` com as cinco funções que propagam `ApiError`, rotas de `§5.6`, payload `PUT` completo e tipos novos em `types.ts` (F13-T03, planejado).
- `docs/lld.md`, §17.5 "Design system": novo componente `body-measurements-card` com estados, formulário, último valor, histórico, confirmações e mensagens; `format.ts` inclui `formatCalendarDate` para data de calendário local.
- `docs/lld.md`, §17.6 "Páginas e dados": linha do Perfil com os métodos de Medidas corporais e parágrafo de as-built planejado da área em `/profile` (consentimento, estados, formulário, edição, exclusão/revogação confirmadas, erro isolado e privacidade).
- `docs/lld.md`, §18.3 "Testes existentes": a prova de frontend da F13-T03 é `npx tsc --noEmit` e o roteiro manual da spec §8.3, sem runner novo.
- `docs/lld.md`, §20 "Lacunas e cuidados conhecidos": nova linha de Medidas corporais no Perfil com a cobertura por typecheck e roteiro manual, validação pelo servidor, preservação do formulário em falha e datas de calendário local; ajusta a pendência de tarefas 02/03 na linha do backend.
- `docs/design-system.md`, §Componentes: nova linha de `body-measurements-card` (F13-T03, planejado) com o papel da área no Perfil.
