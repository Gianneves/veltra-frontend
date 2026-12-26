# Roteiro manual — F07-T03

> Registro da revisão humana do CA6 e do roteiro manual derivado da [spec §8.3](../../spec.md),
> itens 3 e 5. Ambiente: frontend e backend locais, com uma conta de atleta sem corridas recentes
> no Strava.

## CA6 — revisão do diff

- `veltra-frontend/src/lib/training-display.ts`: `benchmark` tem rótulo "Sessão de benchmark", cor
  por tokens (`secondary-container` / `on-secondary-container` / `secondary-fixed-dim`) e ícone.
- `veltra-frontend/src/lib/api/types.ts`: `TrainingSessionType` inclui `benchmark`; `Goal` expõe
  `threeKmVerifiedAt` e `benchmarkRetryAt`.
- `veltra-frontend/src/app/(authenticated)/training-plan/page.tsx`: as sessões já renderizam
  `typeLabels`, `typeColors`, `typeIcons` e `session.notes`; a nota fixa de repetição anexada pelo
  backend aparece na sessão.
- `veltra-frontend/src/app/(authenticated)/goal/page.tsx`: o estado "Benchmark de 3 km" mostra
  "verificado em ..." quando `threeKmVerifiedAt` existe e "declarado" caso contrário; o aviso de
  repetição aparece quando `benchmarkRetryAt` está preenchido.
- Sem página, item de sidebar ou componente novo.

Resultado: aprovado.

## Roteiro manual — spec §8.3, itens 3 e 5

1. Criar uma Meta sem atividades recentes no Strava (item 3).
   - Esperado: o plano nasce conservador com uma Sessão de benchmark na semana 1, no lugar da
     qualidade principal, mesmo com tempo de 3 km informado; o volume total entra na semana.
2. Concluir a Sessão de benchmark vinculando uma atividade com volta de 3 km (item 5).
   - Esperado: a Meta passa a mostrar o Benchmark verificado com a data; a sessão fica concluída e
     vinculada.
3. Repetir com uma atividade sem trecho de 3 km identificável.
   - Esperado: o Benchmark anterior permanece (declarado ou verificado), a Meta e as notas da
     sessão mostram a orientação para registrar a volta de 3 km, e a sessão continua concluída e
     vinculada.
4. Concluir depois uma nova Sessão de benchmark com trecho de 3 km.
   - Esperado: o Benchmark verificado é atualizado, o aviso de repetição some da Meta e a orientação
     some das notas das sessões `benchmark` do plano.

Status: roteiro registrado; execução manual fica para o ambiente com os servidores do usuário.

## CA7 — verificação automática

- Backend: `npx jest` nos specs tocados (`plan-methodology`, `recent-evidence`,
  `athlete-profile.service`, `training-plans.service`, `activity-matcher.service`,
  `volume-adjustment.service`, `weekly-review-context`), `npx eslint` nos arquivos TypeScript
  alterados e `npm run build`.
- Frontend: `npx tsc --noEmit` e `npm run build` em cópia em `/tmp/opencode`, fora do diretório
  com dev server ativo.
