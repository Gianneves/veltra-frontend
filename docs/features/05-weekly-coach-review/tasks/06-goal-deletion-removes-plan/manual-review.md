# Roteiro manual — F05-T06

> Registro da revisão humana do CA6, derivado da [spec §8.3](../../spec.md), passo 13. Ambiente:
> frontend e backend locais, com um atleta que tenha uma meta ativa com semanas passadas e futuras,
> pelo menos um balanço gerado nessas semanas e outra meta ou conta para conferir o escopo.

## CA6 — excluir a meta remove as semanas e os balanços da tela

1. Abrir `/training-plan` e `/dashboard` antes de excluir, anotando as semanas do plano da meta e o
   balanço mais recente apontado pelo dashboard.
2. Excluir a meta pela tela de metas.
   - Esperado: a tela confirma que a meta e o plano associado foram removidos.
3. Abrir `/training-plan`.
   - Esperado: nenhuma semana do plano excluído aparece na lista, inclusive as semanas passadas; os
     balanços, propostas e decisões daquelas semanas não são exibidos e não há erro nem tentativa de
     gerar balanço para elas.
4. Abrir `/dashboard`.
   - Esperado: o cartão de balanço não aponta para uma semana removida; se não houver outro plano
     nem outro balanço, o dashboard não mostra revisão daquela meta.
5. Conferir a interface.
   - Esperado: nenhuma tela, cartão ou ação nova foi adicionada para a exclusão; a lista do plano e o
     dashboard refletem apenas a leitura existente após a remoção. Outra meta do mesmo atleta e os
     dados de outro atleta permanecem visíveis para as respectivas contas.

## Resultado

- Verificação completa: passa (`npx eslint` nos arquivos TS alterados do backend sem erros, `npm run
  build`, `npx jest` com 33 suítes/345 testes ignorando as 3 suítes de DI conhecidas, e `npx tsc
  --noEmit` no frontend).
- Roteiro acima: pendente de execução em ambiente com os servidores do usuário.
