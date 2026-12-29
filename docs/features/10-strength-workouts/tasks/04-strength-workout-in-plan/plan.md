# Plano da F10-T04: Treino de força no dia do Plano e rótulo de Aderência

Tarefa: [task.md](task.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** revisão humana

**Cenário:** Dado um atleta com Plano vigente e Treinos de força em datas de mais de uma semana do Plano, quando abre `/training-plan` e expande as semanas, então `getStrengthWorkouts()` é chamado uma única vez na montagem (e de novo apenas por "Tentar novamente"), cada dia cuja data tem Treino de força mostra junto da Sessão daquele dia um bloco compacto com o nome, a situação do Treino de força e a ação "Ver treino" que abre `/strength-workouts/[id]`, e a data de cada dia é calculada a partir de `parseWeekStart(plan.weekStart)` somando `session.dayOrder ?? DAY_ORDER[session.day] ?? 0` com `setDate`/getters locais e `formatDateInput`, sem `new Date("YYYY-MM-DD")` nem `toISOString`, então o Treino de força aparece no dia correspondente do calendário local sem deslocamento por UTC.

### CA2

**Marca:** revisão humana

**Cenário:** Dado um Plano com Sessões de tipos variados (incluindo `rest`, `benchmark` e prova) e um Treino de força na mesma data, quando o atleta abre o dia no `/training-plan`, então o bloco do Treino de força aparece junto de qualquer Sessão, inclusive `rest` e `benchmark`/prova, sem substituir nem alterar o cartão da Sessão: a Sessão de descanso continua sem ação de concluir e sem alteração, `benchmark`/prova mantém seus candidatos e comportamento sem colisão, e o dia sem Treino de força renderiza o cartão da Sessão exatamente como antes, sem placeholder ou espaço vazio; a exibição do treino não grava nem altera Sessão, Plano ou atividades.

### CA3

**Marca:** revisão humana

**Cenário:** Dado o Plano vigente e uma falha simulada em `GET /strength-workouts`, quando `/training-plan` carrega, então o Plano de corrida continua carregando e interativo (semanas, Sessões, edição, vínculo, regeneração e demais ações), um aviso não bloqueante em pt-BR com `role="alert"` aparece com o botão "Tentar novamente", clicar nele refaz apenas a leitura dos Treinos de força sem resetar o Plano nem alterar `loadError`, e o aviso permanece se a nova tentativa falhar e some quando a leitura tiver sucesso; falha ou atraso da leitura dos treinos não impede carregar Plano, Meta, atividades nem outros dados.

### CA4

**Marca:** revisão humana

**Cenário:** Dado o Balanço semanal com `metrics.plannedSessions` e `metrics.completedSessions`, quando o `weekly-review-card` renderiza, então a métrica exibe o rótulo "Aderência" no lugar de "Sessões" mantendo o valor `completedSessions / plannedSessions`, sem mudar a forma da resposta nem o cálculo no frontend; Dashboard, Análises, Atividades, chat e demais telas continuam sem chamar `getStrengthWorkouts` (fora `/training-plan` e as rotas `/strength-workouts*`) e sem exibir Treino de força.

### CA5

**Marca:** revisão humana

**Cenário:** Dado o diff da tarefa e a execução da verificação, quando quem revisa confere, então `npx tsc --noEmit` passa no frontend; o roteiro manual da spec §8.3 (itens 1, 4, 9 e 13) foi executado e registrado em `manual-review.md` da tarefa com o resultado esperado; `docs/hld.md` (§5.1 e §6.14), `docs/lld.md` (§8.18, §17.1, §17.5, §17.6, §18.3 e §20) e `docs/design-system.md` (`weekly-review-card`) descrevem o as-built e não restam marcadores `(F10, planejado)` do escopo do dia do Plano e do rótulo do cartão.

## Contrato

O contrato não muda. A tarefa não cria, altera nem remove rota de API, evento ou tabela: só consome `GET /strength-workouts` já entregue na F10-T01 por meio de `getStrengthWorkouts` da F10-T03, exibe o dado na tela `/training-plan` e altera um rótulo no `weekly-review-card`. A tabela de rotas do `docs/hld.md` §8, o modelo de dados do `docs/lld.md` §4 e as seções de endpoint do LLD não recebem delta.

## Verificação do contrato

Nenhum item novo de contrato a provar: não há rota, evento ou tabela criada, alterada ou removida por esta tarefa. O consumo das rotas existentes é conferido no fluxo de `CA1`/`CA2`/`CA3`, o rótulo sem mudança de resposta ou cálculo em `CA4`, e a ausência de mudança de contrato no diff em `CA5`.

## Decisões

- `/training-plan` carrega os Treinos de força em um `useEffect` próprio, com flag `active` e cleanup, estado dedicado (`strengthWorkouts`, `strengthError`, chave de recarga) e `getStrengthWorkouts()` chamado uma vez na montagem; o botão "Tentar novamente" incrementa apenas a chave de recarga. Motivo: `CA1` e `CA3`; isolar a leitura dos treinos de `loadPlansData` garante que falha ou lentidão não derrubem o Plano nem entrem em `loadError`, e uma única leitura atende todas as semanas/dias renderizados.
- O estado de erro dos Treinos de força é renderizado como aviso não bloqueante no conteúdo normal da página (banner em pt-BR com tokens `error*`/`surface*`, `role="alert"` e botão "Tentar novamente"), sem substituir a tela do Plano; enquanto a leitura carrega ou falha, o Plano de corrida e suas ações continuam visíveis. Motivo: `CA3` e `spec §5.3`/§6.2/§8.3 item 11.
- A data de cada Sessão no calendário local é calculada por helper local a partir de `parseWeekStart(plan.weekStart)` (já existente na página e compatível com `weekStart` em data local ou ISO), somando `session.dayOrder ?? DAY_ORDER[session.day] ?? 0` com `setDate` e getters locais e formatando com `formatDateInput`; não se usa `new Date("YYYY-MM-DD")` nem `toISOString().slice(0, 10)`. Motivo: `CA1`, `HLD §6.14` e `spec §5.3`; evita deslocamento por UTC e reutiliza `DAY_ORDER` de `lib/training-display.ts` e `formatDateInput` de `lib/format.ts`.
- Os Treinos de força carregados são indexados em um `Map` por `workout.date` e consultados para cada Sessão pela data local do dia; o bloco do treino é renderizado no mesmo item da grade da Sessão daquela data, sem filtrar por tipo de Sessão e sem modificar o `SessionCard` existente. Motivo: `CA1` e `CA2`; o mapa garante associação por data mesmo com várias semanas exibidas e cobre `rest`, `benchmark` e prova sem criar regra de colisão ou alterar o Plano.
- O bloco compacto do treino é um componente local de `training-plan/page.tsx` (sem novo componente em `components/ui` nem token novo), com o nome do treino, situação "Feito"/"Planejado" e a ação "Ver treino" navegando para `/strength-workouts/[id]`, usando os tokens e componentes já existentes; não há edição, conclusão ou exclusão no Plano. Motivo: `CA1`, `CA2`, `LLD §17.5`/§17.6 e `docs/design-system.md`; o dia sem treino não renderiza nada além do `SessionCard` de antes.
- A ação "Ver treino" usa navegação de rota para `/strength-workouts/[id]` com o `id` do Treino de força retornado por `getStrengthWorkouts` (tipos da F10-T03), sem chamada adicional à API no Plano. Motivo: `CA1`, `spec §5.3` e `LLD §17.6`; reaproveita a rota de detalhe já entregue na F10-T03.
- No `weekly-review-card`, só o rótulo passado ao `StatItem` muda de `"Sessões"` para `"Aderência"`; o valor continua `completedSessions / plannedSessions` e o componente, o client e o backend do Balanço não mudam. Motivo: `CA4`, `LLD §11.9` e `spec §2.4`; o cálculo das métricas já inclui Treinos de força desde a F10-T02.
- A prova de interface continua manual (`manual-review.md` da tarefa com os itens 1, 4, 9 e 13 da spec §8.3) mais `npx tsc --noEmit`, sem introduzir runner de testes no frontend. Motivo: `CA5`, `LLD §18.3` e `.opencode/rules/tests.md`; o projeto não tem suíte automatizada de UI.
- Os documentos do HLD/LLD/design system já receberam o delta planejado da F10 no commit da spec; nesta tarefa, a implementação remove os marcadores `(F10, planejado)` do escopo do Plano/cartão e registra o as-built, sem nova regra de contrato. Motivo: `CA5` e precedente das F10-T01–T03.
- Não há decisão em aberto.

## Arquivos e interfaces

- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx` (alterado): `TrainingPlanContent` ganha estado e efeito próprios para carregar `getStrengthWorkouts()` com `active`/cleanup e retry, aviso não bloqueante de erro com "Tentar novamente", helper local de data da Sessão (`parseWeekStart` + `dayOrder`/`DAY_ORDER` em calendário local) e bloco compacto local do Treino de força com "Ver treino" para `/strength-workouts/[id]`, renderizado junto do `SessionCard` do dia sem alterar `SessionCard`.
- `veltra-frontend/src/components/ui/weekly-review-card.tsx` (alterado): rótulo da métrica de `plannedSessions`/`completedSessions` passa de "Sessões" para "Aderência".
- `docs/features/10-strength-workouts/tasks/04-strength-workout-in-plan/task.md` (alterado): status para "em andamento".
- `docs/features/10-strength-workouts/tasks/04-strength-workout-in-plan/manual-review.md` (novo, criado na implementação): registro da execução dos itens 1, 4, 9 e 13 da spec §8.3.

## Testes existentes que mudam

Nenhum. O frontend não tem suíte automatizada de testes; `npx tsc --noEmit` continua sendo a verificação automática mínima e nenhum spec ou teste de backend é tocado.

## Mudança de dados

Nenhuma. Sem seed, backfill ou migration; esta tarefa só consome `GET /strength-workouts` e altera duas telas/componentes do frontend.

## Documentos atualizados

Nenhum neste commit de plano. O `docs/hld.md` (§5.1 e §6.14), o `docs/lld.md` (§8.18, §17.1, §17.5, §17.6, §18.3 e §20) e o `docs/design-system.md` (`weekly-review-card`) já receberam o delta da F10 marcado como `(F10, planejado)` no commit da spec; a implementação desta tarefa remove os marcadores do escopo do dia do Plano e do rótulo "Aderência" e registra o as-built conforme o "LLD a atualizar" da tarefa, sem alterar o texto dos critérios.
