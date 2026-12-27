# Cadeia de fornecedores de IA e embeddings

O Veltra passou a ter mais de um fornecedor de IA disponível: OpenCode Go, DeepSeek e OpenAI. A `F04` já tinha uma porta de texto com um fornecedor principal e um alternativo; com saldos e contratos diferentes, a continuidade do coach passou a depender de uma cadeia explícita em vez de um único par. O OpenCode Go é o principal por concentrar o modelo `deepseek-v4.1-flash` e o endpoint compatível de embeddings; o DeepSeek continua como segundo fornecedor de texto e o OpenAI como último recurso de texto (com o roteamento cheap/premium) e de embeddings.

A porta de embeddings nasce separada da porta de texto porque o DeepSeek não oferece embedding. O OpenCode Go gera o vetor primeiro e o OpenAI só assume se ele falhar, usando o mesmo `text-embedding-3-small` para preservar a compatibilidade dos vetores já armazenados; trocar o modelo de embedding exige revisar dimensão e fallback.

**Considered Options:** manter OpenAI como principal e só trocar a chave (não resolvia o saldo zerado); usar o endpoint OpenAI-compatible do OpenCode Go para texto e manter embeddings no OpenAI (deixava a indexação parada com o saldo zero); usar um modelo de embedding diferente no OpenCode Go (quebraria a compatibilidade com os vetores existentes e com o fallback).

**Consequences:** o failover de texto passa a percorrer três fornecedores e o cooldown continua marcando o principal (OpenCode Go); o aviso único do chat vale para qualquer resposta de fornecedor que não o principal. O `AiModule` registra três adaptadores de texto e um serviço de failover próprio para embeddings; a configuração nova é `OPENCODE_GO_API_KEY`, `OPENCODE_GO_MODEL` e `OPENCODE_GO_EMBEDDING_MODEL`. O DeepSeek e o OpenAI seguem sem mudança de contrato de saída.
