# Plano da F07-T03: Sessão de benchmark e resultado

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste de unidade

**Cenário:** Dado um atleta sem forma recente, ou iniciante/novice com Benchmark declarado inconsistente mantido, quando o plano é gerado, então a semana 1 troca a qualidade principal por uma sessão `benchmark` sem criar sessão extra e, se havia duas qualidades, a secundária permanece.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "gera benchmark na semana 1 no lugar da qualidade principal sem sessão extra" e "mantém a qualidade secundária quando o benchmark substitui a principal".

### CA2

**Marca:** teste de unidade

**Cenário:** Dado o perfil e a idade, quando a Sessão de benchmark é composta, então a versão padrão tem 2 km + 3 km + 1,5 km (6,5 km) no pace de `interval` com notas dos três blocos e zona/FC quando há; para idade que não permite 6,5 km usa 1 + 3 + 0,5 (4,5 km); abaixo de 12 anos não é criada e o plano segue conservador; o volume total entra em `plannedWeeklyKm`, conta como qualidade e a sessão não é cortada pelo ajuste de volume.

**Teste previsto:** unidade, `src/training-plans/plan-methodology.spec.ts`, "compõe a Sessão de benchmark por idade"; `src/training-plans/training-plans.service.spec.ts`, "compõe benchmark com 6,5 km ou 4,5 km por idade e soma em plannedWeeklyKm"; `src/training-plans/volume-adjustment.service.spec.ts`, "não corta a Sessão de benchmark e corta as demais".

### CA3

**Marca:** teste de unidade

**Cenário:** Dado uma sessão `benchmark`, quando o atleta a edita ou uma atividade é vinculada, então ela é editável e pareável como as demais, pode ser concluída e vinculada, nunca vira `rest`, não quebra o dia único e o ajuste de volume determine pisos/cortes nas demais.

**Teste previsto:** unidade, `src/training-plans/training-plans.service.spec.ts`, "aceita tipo benchmark na edição e mantém dia único"; `src/training-plans/activity-matcher.service.spec.ts`, "vincula atividade à sessão benchmark por vínculo manual e automático".

### CA4

**Marca:** teste de unidade

**Cenário:** Dado uma atividade vinculada à sessão `benchmark` por qualquer caminho, quando há um trecho contíguo de voltas (ou a atividade inteira sem voltas) com soma entre 2,85 e 3,15 km e pace válido, então o backend escolhe o menor tempo, normaliza para 3.000 m e grava `threeKmTime`, `threeKmVerifiedAt = agora` e limpa `benchmarkRetryAt`.

**Teste previsto:** unidade, `src/training-plans/recent-evidence.spec.ts`, "extrai o trecho de 3 km da Sessão de benchmark entre 2,85 e 3,15 km"; `src/training-plans/activity-matcher.service.spec.ts`, "extrai o trecho de 3 km ao vincular benchmark e grava o Benchmark verificado".

### CA5

**Marca:** teste de unidade

**Cenário:** Dado uma atividade vinculada à sessão `benchmark` sem trecho de 3 km identificável, quando a extração roda, então `threeKmTime` e `threeKmVerifiedAt` não mudam, `benchmarkRetryAt = agora` é gravado, a sessão continua concluída e vinculada com a nota fixa de repetição nas notas; uma nova sessão concluída com sucesso limpa `benchmarkRetryAt` e a orientação.

**Teste previsto:** unidade, `src/training-plans/activity-matcher.service.spec.ts`, "sem trecho de 3 km preserva o Benchmark, grava retry e anexa a nota fixa" e "sucesso posterior limpa benchmarkRetryAt e a orientação".

### CA6

**Marca:** revisão humana

**Cenário:** Quem revisa o diff de `training-display.ts`, `types.ts`, `training-plan/page.tsx` e `goal/page.tsx` vê o tipo `benchmark` com rótulo/cor/ícone, as notas/orientação nas sessões e o estado de Benchmark verificado/repetição na Meta, sem página, sidebar ou componente novo.

**Teste previsto:** revisão humana do diff e roteiro manual da spec (§8.3, itens 3 e 5), sem runner de frontend.

### CA7

**Marca:** documento

**Cenário:** Quem revisa confere os specs de `plan-methodology`, `recent-evidence`, `AthleteProfileService`, `TrainingPlansService` e `ActivityMatcherService` e a saída verde de `npx jest <paths>`, `npx eslint <paths>`, `npm run build` e `npx tsc --noEmit`.

**Teste previsto:** documento e verificação pelos comandos indicados.

## Contrato

### `PUT /api/v1/training-plans/:planId/sessions/:sessionId` · alterado

| Item | O que descreve |
| --- | --- |
| Corpo da requisição | `UpdateTrainingSessionDto.type` passa a aceitar também `benchmark` (além dos tipos existentes). |

### `PUT /api/v1/training-plans/:planId/sessions/batch` · alterado

| Item | O que descreve |
| --- | --- |
| Corpo da requisição | `BatchUpdateSessionsDto.items[].type` herda o mesmo domínio e aceita `benchmark`. |

### `goals` · postgres · alterada (já existente no código da T01)

| Coluna | Tipo | Observação |
| --- | --- | --- |
| `threeKmVerifiedAt` | timestamptz nullable | Passa a ser gravado pela extração da Sessão de benchmark com o instante da verificação; limpo/tratado como declarado quando o tempo é editado manualmente. |
| `benchmarkRetryAt` | timestamptz nullable | Gravado quando a Sessão de benchmark é concluída sem trecho de 3 km; limpo no sucesso. |

## Verificação do contrato

- `type: benchmark` aceito na edição individual e em lote: `CA3`.
- `goals.threeKmVerifiedAt` e `benchmarkRetryAt` gravados/limpos pela extração: `CA4` e `CA5`.
- Sem migration versionada (`LLD §4.5`); as colunas já existem na entidade.

## Decisões

- A composição da Sessão de benchmark vive em `plan-methodology.ts` (`benchmarkCompositionForAge`), pura, usando `assessDistanceForAge` e o teto de longão da idade; abaixo de 12 anos devolve `null` e a geração mantém o layout normal.
- A Sessão de benchmark ocupa o papel `quality1` do layout da semana 1 (o dia já escolhido), herda o pace de `interval` e entra no cálculo de `plannedWeeklyKm`; o ajuste de volume a exclui do corte como `race`.
- A extração do trecho de 3 km vive em `recent-evidence.ts` (`extractBenchmarkThreeKm`), pura, usada por `ActivityMatcherService.linkSession` em todos os caminhos de vínculo.
- A sessão `benchmark` conta como qualidade em `QUALITY_SESSION_TYPES`; o `zoneForSessionType('benchmark')` devolve `Z4` e as notas incluem os três blocos, pace e zona/FC quando há FC.
- O serviço busca a Meta do plano por `planId` + `userId` antes de gravar o resultado, mantendo o escopo por usuário; falha de extração não impede o vínculo concluído.

## Arquivos e interfaces

- `veltra-backend/src/training-plans/plan-methodology.ts`: `BenchmarkComposition`, `BENCHMARK_FULL_COMPOSITION`, `BENCHMARK_SHORT_COMPOSITION`, `benchmarkCompositionForAge`.
- `veltra-backend/src/training-plans/recent-evidence.ts`: `BENCHMARK_RETRY_NOTE`, `BenchmarkExtractionResult`, `extractBenchmarkThreeKm`.
- `veltra-backend/src/training-plans/training-plans.service.ts`: gera benchmark na semana 1; `buildWeekSessions` recebe a composição; `zoneForSessionType`/notas; cálculo de inconsistência reutilizado.
- `veltra-backend/src/training-plans/training-zones.ts`: `benchmark` → `Z4`.
- `veltra-backend/src/training-plans/training-session-state.ts`: `benchmark` em `QUALITY_SESSION_TYPES`.
- `veltra-backend/src/training-plans/activity-matcher.service.ts`: injeta repositório de `Goal`, aceita `benchmark` no pareamento (`SHAPE_COMPAT`) e aplica a extração no vínculo.
- `veltra-backend/src/training-plans/volume-adjustment.service.ts`: exclui `benchmark` do corte como `race`.
- `veltra-backend/src/training-plans/dto/update-training-session.dto.ts`: `TRAINING_SESSION_TYPES` inclui `benchmark`.
- `veltra-backend/src/training-plans/plan-methodology.spec.ts`, `recent-evidence.spec.ts`, `training-plans.service.spec.ts`, `activity-matcher.service.spec.ts`, `volume-adjustment.service.spec.ts`, `weekly-review-context.spec.ts`: cobertura.
- `veltra-frontend/src/lib/training-display.ts`: rótulo/cor/ícone de `benchmark`.
- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: estado de Benchmark verificado/repetição na Meta.

## Testes existentes que mudam

- `src/training-plans/activity-matcher.service.spec.ts`: `createService` ganha mock de `Goal` no novo argumento do construtor.
- `src/training-plans/training-plans.service.spec.ts`: fixtures que geram plano sem forma recente passam a esperar uma sessão `benchmark` na semana 1; `weekVolume` e filtros de qualidade podem precisar considerar o novo tipo.
- `src/training-plans/volume-adjustment.service.spec.ts`: novos casos com benchmark.
- Nenhum teste de frontend existe; a prova de UI é a revisão humana e o roteiro manual.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, seções §4.1 (colunas de `goals` já existentes), §4.2, §8.7, §8.9, §8.10, §8.15, §13.2, §17.5, §17.6 e §20: remover `(F07, planejado)` do escopo da T03 e registrar o as-built.
- `docs/hld.md`, seção §6.11 e §11: ajustar o texto as-built do benchmark/extração (se necessário) e a data.
- `docs/design-system.md`, §Constantes visuais: registrar `benchmark` em `training-display` (se ainda marcado planejado).
