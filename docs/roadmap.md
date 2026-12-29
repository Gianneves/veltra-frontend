# Roadmap — Veltra

> **Papel:** dono da lista de funcionalidades, da ordem, das dependências e do status.
> PRD, spec e tarefas apontam para cá; nenhum outro documento mantém esta lista.

---

## Funcionalidades

| Nº | Funcionalidade | Status | Depende de | PRD | Spec |
|---|---|---|---|---|---|
| `F01` | Backend business-rule refactor | `concluída` | — | [PRD](./features/01-backend-business-rule-refactor/prd.md) | [Spec](./features/01-backend-business-rule-refactor/spec.md) |
| `F02` | Next workout on the server | `planejada` | `F01` | — | — |
| `F03` | Backend security hardening | `planejada` | `F01` | — | — |
| `F04` | AI provider resilience | `concluída` | — | [PRD](./features/04-ai-provider-resilience/prd.md) | [Spec](./features/04-ai-provider-resilience/spec.md) |
| `F05` | Weekly coach review | `concluída` | `F01` | [PRD](./features/05-weekly-coach-review/prd.md) | [Spec](./features/05-weekly-coach-review/spec.md) |
| `F06` | Health guidance alerts | `concluída` | `F01` | [PRD](./features/06-health-guidance-alerts/prd.md) | [Spec](./features/06-health-guidance-alerts/spec.md) |
| `F07` | Critical plan coaching | `concluída` | `F01`, `F05`, `F06` | [PRD](./features/07-critical-plan-coaching/prd.md) | [Spec](./features/07-critical-plan-coaching/spec.md) |
| `F08` | Benchmark before plan | `concluída` | `F07` | [PRD](./features/08-benchmark-before-plan/prd.md) | [Spec](./features/08-benchmark-before-plan/spec.md) |
| `F09` | Floating coach shortcut | `concluída` | `F05` | [PRD](./features/09-floating-coach-shortcut/prd.md) | [Spec](./features/09-floating-coach-shortcut/spec.md) |
| `F10` | Strength workouts | `concluída` | — | [PRD](./features/10-strength-workouts/prd.md) | [Spec](./features/10-strength-workouts/spec.md) |
| `F13` | Body measurements | `concluída` | — | [PRD](./features/13-body-measurements/prd.md) | [Spec](./features/13-body-measurements/spec.md) |
| `F11` | Exercise catalog | `concluída` | `F10` | [PRD](./features/11-exercise-catalog/prd.md) | [Spec](./features/11-exercise-catalog/spec.md) |
| `F12` | Hybrid coach volume | `PRD pronto` | `F05`, `F10` | [PRD](./features/12-hybrid-coach-volume/prd.md) | — |
| `F14` | Weight and health in plan | `em andamento` | `F07`, `F08`, `F13` | [PRD](./features/14-weight-and-health-in-plan/prd.md) | [Spec](./features/14-weight-and-health-in-plan/spec.md) |
| `F15` | Walk-run progression | `planejada` | `F07`, `F08` | — | — |
| `F16` | Goal benchmark clarity | `concluída` | `F08` | [PRD](./features/16-goal-benchmark-clarity/prd.md) | [Spec](./features/16-goal-benchmark-clarity/spec.md) |

---

## Status

| Status | Significado | Quem muda |
|---|---|---|
| `planejada` | Registrada no roadmap, ainda sem PRD. | Quem cria a funcionalidade |
| `PRD pronto` | PRD escrito e aprovado. | Skill `prd` |
| `spec pronta` | Spec escrita e aprovada, com as tarefas decompostas. | Skill `to-spec` |
| `em andamento` | Primeiro plano de tarefa commitado. | Skill `plan-task` |
| `concluída` | Funcionalidade entregue no PR. | PR que entrega |

O status nunca regride: um comando só avança o status, nunca o traz de volta.

---

## Regras

- O número é global, com dois dígitos, e nunca muda depois de atribuído (`F01`, `F02`…). Uma
  funcionalidade removida deixa o número vago; ele não é reaproveitado.
- A ordem das linhas é a ordem de entrega pretendida, respeitadas as dependências.
- "Depende de" lista apenas funcionalidades deste roadmap, pelos números.
- A pasta de cada funcionalidade é `docs/features/<NN>-<titulo>/`, com o mesmo número e um título
  em kebab-case sem acento (`01-login-com-strava`).
- Antes de acrescentar uma funcionalidade, verifique se ela já existe: o roadmap é a fonte da
  numeração, e duplicar número quebra PRD, spec e tarefas.
