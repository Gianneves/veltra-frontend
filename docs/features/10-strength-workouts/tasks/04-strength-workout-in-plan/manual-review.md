# Roteiro manual — F10-T04

> Registro da revisão humana dos critérios e do roteiro manual derivado da [spec §8.3](../../spec.md),
> itens 1, 4, 9 e 13. Ambiente: frontend e backend locais, com Plano vigente e Treinos de força em
> datas de mais de uma semana do Plano.

## CA1 — leitura única e dia do Plano com "Ver treino"

- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx` ganha estado próprio
  (`strengthWorkouts`, `strengthError`, `strengthReloadKey`) e um `useEffect` com flag `active` e
  cleanup que chama `getStrengthWorkouts()` uma vez na montagem e só de novo quando "Tentar
  novamente" incrementa a chave de recarga; `loadPlansData` não espera nem depende dessa leitura.
- Os Treinos de força são indexados em um `Map` por `workout.date`; cada Sessão tem sua data
  calculada por `sessionDateInput`, que usa `parseWeekStart(plan.weekStart)`, soma
  `session.dayOrder ?? DAY_ORDER[session.day] ?? 0` com `setDate` local e formata com
  `formatDateInput`, sem `new Date("YYYY-MM-DD")` nem `toISOString`.
- O dia cuja data tem Treino de força renderiza, no mesmo item da grade da Sessão, o bloco local
  `DayStrengthWorkout` com rótulo "Treino de força", nome, situação "Feito"/"Planejado" e o botão
  "Ver treino" navegando para `/strength-workouts/[id]` pelo `id` do treino retornado na leitura.

Resultado: aprovado.

## CA2 — coexistência com qualquer Sessão

- O bloco do treino é renderizado ao lado do `SessionCard` para qualquer tipo de Sessão, sem
  filtrar por tipo: `rest`, `benchmark` e prova recebem o mesmo tratamento; o `SessionCard` não foi
  alterado (descanso continua sem concluir, candidatos e vínculo de `benchmark`/prova permanecem).
- O dia sem Treino de força devolve o `SessionCard` em `Fragment` com a mesma marcação de antes,
  sem placeholder, espaço vazio nem wrapper visual extra.
- A exibição é apenas de leitura: não grava nem altera Sessão, Plano ou atividades, nem chama
  rotas de mutação de Treino de força.

Resultado: aprovado.

## CA3 — falha não bloqueante ao carregar Treinos de força

- Falha em `getStrengthWorkouts` (capturada no `catch` do efeito próprio) liga `strengthError` sem
  tocar `loadError` nem `loadPlansData`; o erro aparece como aviso não bloqueante no conteúdo
  normal da página, com `role="alert"`, tokens `error*`/`surface*`, texto em pt-BR "Não foi possível
  carregar os treinos de força. O Plano de corrida continua disponível; tente novamente." e o botão
  "Tentar novamente".
- "Tentar novamente" incrementa apenas `strengthReloadKey`, refazendo só a leitura dos Treinos de
  força sem resetar o Plano nem alterar `loadError`; o aviso só some quando a leitura tem sucesso
  e permanece enquanto a nova tentativa falha.
- Como a leitura é isolada da carga de planos, metas, atividades e orientação, atraso ou falha dos
  treinos não impede o Plano de corrida de renderizar e continuar interativo.

Resultado: aprovado.

## CA4 — rótulo "Aderência" no `weekly-review-card`

- `veltra-frontend/src/components/ui/weekly-review-card.tsx` altera só o rótulo do `StatItem` de
  "Sessões" para "Aderência"; o valor continua `completedSessions / plannedSessions`, sem mudar a
  forma da resposta nem o cálculo no frontend.
- Dashboard, Análises, Atividades, chat e demais telas não chamam `getStrengthWorkouts` (fora
  `/training-plan` e as rotas `/strength-workouts*`) e continuam sem exibir Treino de força.

Resultado: aprovado.

## CA5 — design system, as-built e verificação

- A página reutiliza `Button` e tokens `surface*`/`on-surface*`/`primary*`/`error*`, sem
  componente novo em `components/ui`, sem token novo em `globals.css` e sem cor literal no bloco
  do treino; ícone `Dumbbell` do `lucide-react`, no mesmo padrão da lista de Treinos de força.
- `veltra-frontend/src/lib/api/types.ts` recebeu a correção pontual do fechamento do interface
  `BodyMeasurementsView`, quebrado por merge anterior e impedia o `tsc`; nenhum tipo do Treino de
  força mudou.
- `npx tsc --noEmit` no frontend: passa.
- HLD, LLD e `docs/design-system.md` atualizados com o as-built e sem os marcadores
  `(F10, planejado)` do dia do Plano e do rótulo "Aderência" (commit de registros da tarefa).

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 1, 4, 9 e 13

1. Sem Meta ou Plano vigente, abrir a sidebar e `/strength-workouts`.
   - Esperado: "Treinos de força" leva à área; a primeira abertura mostra carregamento e depois
     "Você ainda não tem treinos de força.".
4. Com Plano vigente, abrir `/training-plan` com Treinos de força em datas de mais de uma semana.
   - Esperado: cada dia com Treino de força mostra o bloco compacto com nome, situação
     "Feito"/"Planejado" e "Ver treino" ao lado da Sessão da data (inclusive descanso),
     navegando para `/strength-workouts/[id]`; o dia sem treino fica como antes; a Sessão de
     descanso continua sem ação de concluir e não muda; com falha simulada em
     `GET /strength-workouts`, o aviso não bloqueante com "Tentar novamente" aparece, o Plano de
     corrida continua carregando e "Tentar novamente" refaz só a leitura dos treinos.
9. Com Plano vigente e semana com Treino de força, abrir o Balanço semanal (`weekly-review`).
   - Esperado: a métrica exibe o rótulo "Aderência" e o valor `cumpridos / planejados` somando
     Sessões e Treinos de força; "Aderência" conta o treino planejado e, após marcado como feito,
     o cumprido; `rest` não é contado como feito; o `final` não muda o texto, só as métricas.
13. Conferir Dashboard, Próximo treino, Analytics semanal, Volume planejado, alertas de saúde e de
    orientação e Política de idade com um Treino de força criado/concluído.
    - Esperado: todas essas telas continuam sem considerar nem exibir Treino de força, e o
      Dashboard/Análises/Atividades não chamam `getStrengthWorkouts`.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.
