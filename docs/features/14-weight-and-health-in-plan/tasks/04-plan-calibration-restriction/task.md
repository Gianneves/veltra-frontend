# 04: Restrição de condição na Calibração do plano

**Status:** a fazer

**Objetivo:** fazer a **Calibração do plano** respeitar as **Condições de saúde** ativas nas semanas futuras, incluir a restrição no hash e no diff e recalcular o pacote com a condição na aplicação, mantendo o fluxo de proposta aplicada pelo atleta e a semana 1/passado/congelado intactos.

**Escopo:** entram a restrição efetiva na geração da proposta de calibração (mesmas alavancas/pisos/idade da geração, semanas futuras alvo fora da semana 1, passado, concluídas e congeladas), o hash canônico com a restrição e as categorias ativas ordenadas, o campo opcional `content.changes.restriction` (`volumeFactor`, `longRunFactor`, `maxQualitySessions`, `categories`) só quando altera a proposta, o `summary` em pt-BR podendo citar a restrição, a atualização de `partial` vs congelamento de `final` e o recálculo na aplicação (`decision = "applied"`). Ficam de fora geração/regeneração base (02), ajuste imediato (03), contexto do coach (05) e a exibição no `calibration-card` (07).

**Bloqueada por:** `02 — Restrição de condição na geração do Plano`.

**Decisões consumidas de outras tarefas:** `01 — Condições de saúde no backend`: restrição combinada; `02 — Restrição de condição na geração do Plano`: regras de aplicação da restrição.

**LLD de origem:** §8.16 — Calibração do plano; §8.4 — Volume e longão; §8.6 — Quantidade de qualidade e layout; §8.10 — Ajuste de volume por excesso; §13.2 — Ajustes de plano; §19.1 — Novo endpoint autenticado.

**LLD a atualizar:** §8.16 — Calibração do plano (hash, `content.changes.restriction`, aplicação); §4.1/§4.2 se necessário descrever o shape de `content`; §13.2; §20 — Lacunas e cuidados conhecidos; HLD §6.11 e §9 (item 7).

## Critérios de aceite

- [ ] **CA1** · A geração da **Calibração do plano** aplica a restrição efetiva nas semanas futuras alvo (fora da semana 1, passado, concluídas e congeladas) com as mesmas alavancas, pisos e precedência da **Política de idade** da geração; nenhuma sessão aumenta; dias/tipos são preservados salvo o necessário para o teto de qualidade; `race`/`rest` ficam intactos.
- [ ] **CA2** · O hash canônico do insumo inclui a restrição efetiva e as categorias ativas ordenadas; mudar condição/categoria que altere a restrição ou as categorias muda o hash e atualiza a calibração `partial` na próxima leitura; mudar só o detalhe não muda o hash; `final` permanece congelada; `failed`/retry e o restante do fluxo da `F07`/`F08` não mudam.
- [ ] **CA3** · `content.changes.restriction` só é incluído quando há restrição automática ativa e ela altera ao menos uma sessão/semana da proposta; `summary` pode citar a restrição em pt-BR; sem restrição ou sem efeito, o campo fica omitido/nulo e a proposta/regressão existente permanece.
- [ ] **CA4** · A aplicação (`POST /training-plans/calibration/:calibrationId/decision`) recalcula o pacote no estado atual incluindo a restrição efetiva e revalida pisos/idade no estado final, preservando `content` como auditoria e os estados/erros existentes (`CALIBRATION_*`); semana 1/passado/concluídas/congeladas continuam fora.
- [ ] **CA5** · Asserções em `src/training-plans/plan-calibration.spec.ts` e `src/training-plans/training-plans.service.spec.ts` provam geração, hash, diff, `partial`/`final`, aplicação e regressão da `F07`/`F08`; `npx jest` nos specs tocados, `npx eslint` nos arquivos TS alterados e `npm run build` passam; HLD/LLD são atualizados com o as-built.
