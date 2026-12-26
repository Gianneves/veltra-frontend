# Roteiro manual — F07-T02

> Registro da revisão humana do CA5, derivado da [spec §8.3](../../spec.md), passos 1–4. Ambiente:
> frontend e backend locais, com um atleta que tenha corridas recentes no Strava para os passos 1–3
> e outra conta para conferir o escopo da prévia; no passo 4, o fornecedor de IA desligado.

## CA5 — etapa de Avaliação do coach

1. Abrir `/goal`, preencher a criação da Meta com um Benchmark de 3 km muito mais rápido que o
   histórico recente do Strava e confirmar o formulário até a etapa 4.
   - Esperado: a tela mostra carregamento em pt-BR ("Avaliando..."), depois o resumo, as evidências
     consideradas (nível, forma recente, Benchmark declarado/verificado, maior corrida e Melhores
     tempos recentes) e o cartão de inconsistência com as ações "usar o valor conservador" e
     "manter meu valor"; escolher "manter meu valor" e salvar mantém o tempo informado na Meta e
     regenera o plano.
2. Repetir com uma Meta que tenha tempo-alvo agressivo ou improvável, maior corrida declarada mais
   de 25% acima da demonstrada e dias de treino acima do padrão.
   - Esperado: cada inconsistência aparece em um cartão próprio, com motivo em pt-BR e as duas
     ações; a escolha de cada cartão é enviada no `create`/`update` e aplicada no servidor.
3. Abrir a edição de uma Meta existente, alterar um dado e confirmar a Avaliação; com outra conta,
   chamar a prévia com o `goalId` da primeira.
   - Esperado: na edição a prévia recebe o `goalId` da Meta, recalcula com os dados atuais e envia
     as escolhas no `update`; a Meta de outro atleta responde erro em pt-BR, sem expor dados.
4. Desligar o fornecedor de IA e abrir a Avaliação.
   - Esperado: o resumo fixo do PRD ("Não consegui analisar sua Meta agora...") e o aviso de coach
     indisponível aparecem em pt-BR com "Tentar novamente"; as evidências e inconsistências
     determinísticas continuam visíveis e o botão de salvar permanece habilitado.
5. Simular erro de rede ou 500 em `POST /goals/assessment`.
   - Esperado: a tela mostra mensagem de erro em pt-BR e "Tentar novamente", sem perder o
     formulário; o salvar continua disponível e envia as escolhas padrão conservadoras.
6. Conferir no código do frontend que a prévia não é persistida em Meta, rascunho, `localStorage`
   ou snapshot: reabrir a edição recalcula a Avaliação a partir dos dados atuais.

## CA7 — verificação automática

- Backend: `npx jest src/goals/goal-assessment.spec.ts src/goals/goals.service.spec.ts
  src/goals/goals.controller.spec.ts src/ai/ai.service.spec.ts src/ai/model-router.spec.ts`,
  `npx eslint` nos arquivos TypeScript alterados e `npm run build`.
- Frontend: `npx tsc --noEmit` e `npm run build` fora do diretório com dev server ativo.

## Resultado

- Revisão humana do diff de `goal/page.tsx`, `goals.ts` e `types.ts`: aprovada — o fluxo chama
  `assessGoal`, exibe resumo/evidências/inconsistências, oferece as duas ações por cartão, trata
  carregamento/erro/coach indisponível em pt-BR e envia `assessmentChoices` no salvar.
- Verificação completa: passa — backend com `npm run build` e `npx jest --runInBand` ignorando
  as 4 suítes de DI conhecidas (`auth.service.spec`, `auth.controller.spec`, `users.service.spec`,
  `insights.service.spec`) em 36 suítes/402 testes; `npx eslint` nos arquivos alterados sem erros
  (18 avisos `no-unsafe-argument` do padrão de dublês do spec); frontend com `npx tsc --noEmit` e
  `npm run build` em cópia em `/tmp/opencode`.
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
