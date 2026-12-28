# Condição de saúde restringe o Plano sem regra por peso ou IMC

O **Plano** precisa respeitar condições de saúde declaradas pelo atleta sem depender de uma
**Proposta** do coach e sem transformar **Medidas corporais** em diagnóstico. Decidimos que a
**Condição de saúde** declarada com **Consentimento de condição de saúde** próprio aplica uma
restrição determinística de segurança — volume e longão por fator relativo e teto de qualidade por
sessões, podendo zerar a qualidade — na geração, na regeneração e na **Calibração do plano**, e
imediatamente nas sessões futuras do **Plano vigente**, sem IA; ajustes finos continuam por
**Proposta** aplicada pelo atleta. Peso e IMC continuam sem regra automática, como contexto da
`F13`, porque o produto não classifica nem diagnostica o atleta por medidas, e a condição com teto
de qualidade zero dispensa a **Sessão de benchmark** para o **Plano** nascer da base conservadora da
`F07`. Assim o coach segue apenas propondo (`ADR-0002`), a **Política de idade** continua
prevalecendo e a declaração vira dado de segurança rastreável. A lista, o mapeamento e os tetos
ficam no PRD da `F14` e têm validação por profissional de saúde como requisito de liberação.

**Status:** accepted

**Considered Options:**

- Aplicar toda mudança por **Proposta** do coach, como na `F06` — descartado porque uma condição
  declarada precisa valer na geração do **Plano** sem depender de o coach propor;
- Usar peso ou IMC como regra automática — descartado porque o produto não classifica nem diagnostica
  o atleta por medidas e a `F13` mantém as **Medidas corporais** como contexto.
