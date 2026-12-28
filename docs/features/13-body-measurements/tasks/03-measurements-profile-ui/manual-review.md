# Roteiro manual — F13-T03

> Registro da revisão humana dos critérios que não têm ponto de teste automatizado. O roteiro é o
> da [spec §8.3](../../spec.md), passos 1–11, com consentimento, estados, validação, edição,
> exclusão, revogação, erro de salvamento, privacidade entre contas, chat e Balanço semanal.
> Ambiente: frontend e backend locais, com duas contas de atleta (uma com Plano aberto na semana
> atual) e os containers do usuário de pé.

## CA1 — client HTTP e tipos

- `veltra-frontend/src/lib/api/body-measurements.ts` expõe `getBodyMeasurements`,
  `saveBodyMeasurement`, `deleteBodyMeasurement`, `acceptBodyMeasurementsConsent` e
  `revokeBodyMeasurementsConsent` usando `api.get`, `api.put`, `api.del` e `api.post` nas rotas de
  `§5.6` (`/body-measurements`, `/body-measurements/:date` com `encodeURIComponent` e
  `/body-measurements/consent`), devolvendo `BodyMeasurementsView` e propagando `ApiError` sem
  capturar nem engolir o erro.
- `veltra-frontend/src/lib/api/types.ts` define `BodyMeasurementField`, `BodyMeasurementValues`,
  `BodyMeasurementInput`, `BodyMeasurementLatestEntry`, `BodyMeasurementsLatest`,
  `BodyMeasurementRecord` e `BodyMeasurementsView`; o payload `PUT` aceita os seis campos opcionais
  e anuláveis em kg/cm.
- Nenhuma página, item de sidebar, Server Action, WebSocket ou SSE novo foi criado.

Resultado: aprovado.

## CA2/CA3/CA4/CA5 — área no Perfil e estados

- `veltra-frontend/src/components/ui/body-measurements-card.tsx` busca a visão em `useEffect` com
  flag `active` e estados `view`, `loading`, `loadError` e `reloadKey` ("Tentar novamente"); usa
  `PerformanceCard`, `Button`, `alert-dialog` e tokens `surface*`/`on-surface*`/`primary*`; datas e
  números usam `formatCalendarDate`, `formatDateInput` e `formatNumber` de `lib/format.ts`.
- `veltra-frontend/src/app/(authenticated)/profile/page.tsx` monta `BodyMeasurementsCard` abaixo da
  grade existente, sem alterar os cartões de dados do atleta e política de idade; a falha de carga
  fica isolada da área e o restante do Perfil continua carregando e utilizável.
- Sem consentimento: texto "Você ainda não aceitou o uso das suas medidas corporais." e botão de
  aceitar, sem formulário; com consentimento e sem registros: "Você ainda não tem medidas corporais
  registradas." junto do formulário; o formulário tem data com máximo hoje (calendário local) e os
  seis campos com os rótulos e unidades do PRD; escolher uma data registrada carrega os valores para
  edição e data sem registro começa vazia; salvar envia o conjunto completo (`""` → `null`).
- Último valor de cada uma das seis medidas com unidade e data e histórico por data decrescente com
  ações de editar e excluir; "Excluir registro" abre o `alert-dialog` "Excluir as medidas desta
  data?" e só chama `DELETE` após confirmar; "Revogar consentimento" abre o `alert-dialog` "Revogar
  o consentimento apaga todas as suas medidas corporais. Deseja continuar?" e só chama `DELETE` de
  consentimento após confirmar, voltando ao estado sem consentimento e limpando o formulário;
  cancelar não altera nada nem chama a API.
- Erro ao salvar exibe a mensagem do servidor em pt-BR (ou fallback fixo), mantém os valores
  digitados e permite nova tentativa sem recarregar a visão; falha ao excluir/revogar mantém a visão
  atual, mostra a mensagem em pt-BR (ou fallback) no diálogo e mantém a ação disponível; a
  interface lê só a visão da sessão atual, sem `localStorage`/`sessionStorage` nem estado global.

Resultado: aprovado na revisão do diff.

## Roteiro manual — spec §8.3, passos 1–11

1. Abrir `/profile` sem consentimento.
   - Esperado: a área **Medidas corporais** mostra "Você ainda não aceitou o uso das suas medidas
     corporais." e a ação de aceitar, sem formulário; o restante do Perfil carrega normalmente.
2. Aceitar o consentimento.
   - Esperado: a área libera o formulário e mostra "Você ainda não tem medidas corporais
     registradas."; recarregar a página mantém o consentimento.
3. Salvar sem nenhum valor ou com data futura e depois salvar um valor positivo na data de hoje.
   - Esperado: mensagem de erro em pt-BR, nenhum registro criado e campos preservados; o valor
     válido cria o registro e exibe o último valor e o histórico com unidades visíveis.
4. Salvar outra data com campos diferentes e depois escolher uma data já registrada.
   - Esperado: o último valor de cada campo combina os registros mais recentes de cada medida e o
     histórico fica em ordem de data decrescente; escolher a data registrada carrega os valores para
     edição e salvar substitui o mesmo registro sem duplicar.
5. Editar um registro limpando um campo e excluir um registro.
   - Esperado: o campo some do registro e o último valor daquela medida volta ao registro anterior
     (ou nulo); "Excluir registro" pede confirmação "Excluir as medidas desta data?" e, confirmado,
     recalcula último valor e histórico; cancelar não altera nada.
6. Simular falha ao salvar (backend indisponível).
   - Esperado: a mensagem de erro aparece em pt-BR, os valores preenchidos continuam no formulário
     e a nova tentativa funciona quando o serviço volta.
7. Revogar o consentimento.
   - Esperado: a confirmação "Revogar o consentimento apaga todas as suas medidas corporais. Deseja
     continuar?" aparece; confirmar apaga todos os registros e volta ao estado sem consentimento;
     uma nova aceitação começa vazia; cancelar não altera nada.
8. Em outra conta, abrir `/profile` e tentar acessar as rotas de medida da primeira conta.
   - Esperado: nenhuma medida aparece; tentar excluir/editar a data da primeira conta pela rota não
     altera os dados dela; sem consentimento, a rota de medida é recusada.
9. No chat do coach, com medidas e consentimento, pedir um comentário sobre as medidas.
   - Esperado: o coach recebe o contexto atual e o histórico com data, comenta em texto e pode
     propor ajuste variado pelos mecanismos existentes, sem diagnóstico/classificação por peso/IMC e
     sem alterar o Plano sozinho; sem medidas/consentimento, não menciona medidas; alterar uma
     medida não muda Plano, Política de idade, Alertas de saúde, Analytics semanal nem Aderência.
10. No **Balanço semanal**, com uma semana aberta (`partial`), mudar uma medida e reabrir o balanço.
    - Esperado: a revisão é regerada com o contexto novo; uma revisão `final` não muda; a leitura
      não bloqueia na IA e o hash/trava existentes continuam valendo.
11. Verificar os estados de carregamento e erro de carga da área (API lenta/fora).
    - Esperado: a área mostra carregamento e erro com "Tentar novamente"; o restante do Perfil
      continua utilizável.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA6 — verificação automática e documentos

- `npx tsc --noEmit` no frontend: passa.
- HLD §5.1 e §11, LLD §17.3, §17.5, §17.6, §18.3 e §20 e `docs/design-system.md` §Componentes
  atualizados com o as-built, sem marcadores `(F13-T03, planejado)`.
