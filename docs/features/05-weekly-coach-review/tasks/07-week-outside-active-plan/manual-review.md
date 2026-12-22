# Roteiro manual — F05-T07

> Registro da revisão humana do CA3, derivado da [spec §8.3](../../spec.md), passo 14. Ambiente:
> frontend e backend locais, com um atleta que tenha uma meta ativa e um plano órfão já no banco
> (plano de meta antiga/inativa, com `goalId` nulo ou sem meta ativa), além de outra conta ou meta
> para conferir o escopo.

## CA3 — plano órfão oculto e semana atual sem plano vigente

1. Abrir `/training-plan` com o plano órfão presente no banco.
   - Esperado: o plano órfão não aparece na lista, inclusive nas semanas passadas; nenhum treino ou
     cartão de balanço dele é exibido e nenhuma requisição de balanço é disparada para a semana
     órfã.
2. Abrir `/dashboard` no mesmo cenário.
   - Esperado: o órfão não aparece em "Esta Semana" nem em "Próximo Treino", não exibe cartão de
     balanço e não gera erro.
3. Conferir a semana atual sem plano vigente em `/training-plan` e `/dashboard`.
   - Esperado: o bloco vazio aparece com o caminho para definir a meta (`/goal`) e para regerar o
     plano (diálogo existente), inclusive quando a lista filtrada fica vazia; nenhum cartão de
     balanço é inventado.
4. Conferir o registro órfão no banco.
   - Esperado: o plano e suas revisões continuam no banco, sem limpeza única e sem UI nova.

## Resultado

- Verificação completa: passa — `npx eslint` nos arquivos TS alterados do backend sem erros (48
  avisos `no-unsafe-argument` do padrão de dublês do spec), `npm run build` no backend, `npx jest`
  com 33 suítes/355 testes ignorando as 3 suítes de DI conhecidas e `npx tsc --noEmit` no frontend.
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
