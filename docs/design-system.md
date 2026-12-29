# Design System — Veltra

> **Status:** rascunho
> **Fontes:** `veltra-frontend/src/app/globals.css`, [LLD](./lld.md) §17.5, [AGENTS.md](../AGENTS.md)
> **Papel:** dono dos tokens, dos componentes visuais e das regras de interface. Specs de
> funcionalidade que tocam tela apontam para cá em vez de repetir cores e medidas.

---

## Princípios

- Textos de interface em pt-BR, no tom de treino (o que fazer), não de relatório (o que aconteceu).
- Tokens semânticos, nunca cor literal no componente.
- Toda tela trata carregamento, vazio e erro.
- Uma constante visual mora em um lugar só: se a tela precisa de cor, rótulo ou ícone de treino,
  importa de `lib/training-display.ts`.

---

## Tokens

Definidos em `veltra-frontend/src/app/globals.css`, no bloco `@theme`.

### Cores

| Grupo | Tokens |
|---|---|
| Primária | `primary` `#bb3619`, `primary-container` `#d43f00`, `on-primary`, `on-primary-container`, `primary-fixed`, `primary-fixed-dim`, `on-primary-fixed`, `on-primary-fixed-variant`, `inverse-primary` |
| Secundária | `secondary` `#565e74`, `secondary-container` `#dae2fd`, `on-secondary`, `on-secondary-container`, `secondary-fixed`, `secondary-fixed-dim`, `on-secondary-fixed`, `on-secondary-fixed-variant` |
| Terciária | `tertiary` `#4d5d73`, `tertiary-container` `#66768d`, `on-tertiary`, `on-tertiary-container`, `tertiary-fixed`, `tertiary-fixed-dim`, `on-tertiary-fixed`, `on-tertiary-fixed-variant` |
| Superfície | `surface` `#f7f9fb`, `surface-dim`, `surface-bright`, `surface-container-lowest` `#ffffff`, `surface-container-low`, `surface-container`, `surface-container-high`, `surface-container-highest`, `surface-variant`, `on-surface` `#191c1e`, `on-surface-variant` `#5c4037`, `inverse-surface`, `inverse-on-surface` |
| Fundo | `background` `#f7f9fb`, `on-background` `#191c1e` |
| Erro | `error` `#ba1a1a`, `on-error`, `error-container` `#ffdad6`, `on-error-container` `#93000a` |
| Contorno | `outline` `#916f65`, `outline-variant` `#e6beb2`, `surface-tint` `#ae3200` |

Regra: use `surface-*` para fundo e camadas, `on-surface*` para texto e `primary*` para ação e
destaque. Não introduza cor fora dos tokens.

### Tipografia

| Token | Fonte | Uso |
|---|---|---|
| `font-sora` | Sora | Títulos, números de destaque |
| `font-geist` | Geist | Corpo, rótulos, tabelas |

### Raios

`radius-sm` `0.25rem`, `radius-md` `0.5rem`, `radius-lg` `0.75rem`, `radius-xl` `1rem`,
`radius-2xl` `1.5rem`, `radius-full` `9999px`.

### Espaçamento

`spacing-unit` `8px`, `spacing-gutter` `16px`, `spacing-card-gap` `24px`,
`spacing-container-margin-desktop` `40px`, `spacing-container-margin-mobile` `20px`.

---

## Componentes

Em `veltra-frontend/src/components/ui`:

| Componente | Papel |
|---|---|
| `button` | Ação primária, secundária e destrutiva. |
| `performance-card` | Cartão de destaque com métrica principal e contexto. |
| `data-display` | Valor com unidade e tamanho variável. |
| `stat-item` | Rótulo e valor em grade de estatísticas. |
| `metric-chip` | Métrica compacta em linha. |
| `progress-bar` | Progresso por segmentos, usado em meta e volume. |
| `alert-dialog` | Confirmação de ação destrutiva. |
| `insight-sections` | Renderiza o insight do coach em seções. |
| `health-alerts` | Lista de alertas de saúde e o aviso de consentimento. |
| `weekly-review-card` | Balanço semanal na semana expandida do plano, com métricas, leitura, estados de carregamento, `waiting_anchor`, `pending`, `partial`, `final` e `failed`, a nota de atividade atrasada, as propostas das semanas seguintes com aplicar/rejeitar, o histórico de decisões e as ações de pedir o balanço e tentar de novo. Na F10-T04 (entregue), o rótulo da métrica de aderência é "Aderência" e o valor `completedSessions / plannedSessions` conta Sessões e Treinos de força da semana do Plano vigente. Na F12 (planejado), mostra volume de corrida planejado/realizado e Volume de força em Séries lado a lado, Check-in semanal, Alerta de excesso e Propostas de força. |
| `proposal-card` | Diff de uma proposta com motivo, botões aplicar/rejeitar (ou descartar no chat) e estado `applied`, `discarded`, `rejected` ou `error`; usado pelo chat e pelo balanço. Na F06, também exibe `return_session` (T04, com dia do descanso e cópia de que vira sessão de retorno) e `progression_freeze` (T06, com uma linha por semana e volume antes/depois já com os pisos), aplicando/rejeitando pelo relato. Na F12 (planejado), exibe o ajuste de Treino de força (`strength_workout_change`) com data/nome do treino e diff dos exercícios reduzidos/removidos. |
| `orientation-alert` (F06) | Cartão estático do alerta de orientação, com a ação de abrir o relato no coach. |
| `return-session-card` (F06) | Pergunta fixa no ponto da sessão de retorno concluída, com link para a conversa (`/coach/chat?conversationId=`). |
| `calibration-card` (F07) | Cartão da Calibração do plano na semana 1 e no dashboard, com estados de evidência insuficiente, erro com tentar de novo, proposta (resumo e diff de paces/semanas/sessões), aplicar o pacote inteiro/rejeitar com motivo opcional e decisão registrada. |
| `coach-shortcut` (F09, entregue) | Avatar flutuante no canto inferior direito das páginas autenticadas, exceto `/coach/chat`, com avatar do coach, link para `/coach/chat`, rótulo "Falar com o coach" e indicador único de novidade ("O coach tem uma novidade para você.") como ponto `primary` sem contagem; tokens `surface*`/`primary*`; erro ou ausência de novidade mantém o avatar sem indicador. |
| `body-measurements-card` (F13-T03, entregue) | Área **Medidas corporais** no Perfil do atleta: consentimento próprio com aceitar e revogar confirmado, estado vazio, formulário por data com os seis campos em kg/cm, último valor e histórico por data decrescente com edição e exclusão confirmada, estados de carregamento e erro com "Tentar novamente", feedback de sucesso e erro de salvar preservando os valores, em pt-BR; busca os dados em `useEffect` e não bloqueia o restante do Perfil. |
| `weekly-checkin-card` (F12, planejado) | Cartão do **Check-in semanal** no Dashboard, com ou sem Plano vigente: semana atual editável (quatro níveis e nota curta), congelamento depois do domingo local e histórico compacto das semanas anteriores; carregamento, vazio, erro com "Tentar novamente" e sucesso em pt-BR, isolados do restante da tela. |
| `excess-training-alert` (F12, planejado) | Cartão do **Alerta de excesso de treino** com a mensagem de referência, todos os motivos e menção ao Check-in como agravante; oculto sem alerta, reutilizado no Dashboard e no Balanço semanal. |

Componentes de estrutura ficam fora de `ui`: `sidebar`, `header` e o layout autenticado.

---

## Constantes visuais

| Arquivo | Conteúdo |
|---|---|
| `lib/training-display.ts` | `typeColors`, `typeLabels`, `typeIcons`, `DAY_ORDER`; tipos de treino incluem `benchmark` ("Teste de 3 km") a partir da F07 (texto exibido ajustado na F16-T02). |
| `lib/achievement-display.ts` | Categorias, badges e progresso de conquista |
| `lib/format.ts` | Pace, tempo, distância, datas e números em pt-BR |

Cor, rótulo ou ícone de tipo de treino não se duplica em página: importa daqui.

---

## Regras

- Página nova segue o [LLD](./lld.md) §19.3 — client component, dados em `useEffect`, estados de
  carregamento, vazio e erro, item na sidebar.
- Texto de UI não expõe jargão técnico: "sessão", "atividade", "longão" e "qualidade" são os termos
  do [GLOSSARY.md](../GLOSSARY.md).
- Número, distância e pace sempre formatados por `lib/format.ts`.
- Alertas de saúde usam `health-alerts`, nunca um diálogo próprio.
- Contraste e área de toque seguem os tokens existentes; não crie variação pontual de cor para
  resolver um caso isolado.

---

## Questões em aberto

- [ ] Registrar os estados de foco, hover e desabilitado de cada componente; hoje eles vivem só no
      código.
- [ ] Definir os breakpoints oficiais e o comportamento de cada página em telas pequenas.
