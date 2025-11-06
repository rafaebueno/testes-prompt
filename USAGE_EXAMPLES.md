# Exemplos de Uso - Sistema de Prompts Versionados

## Estrutura de Arquivos Criados

```
src/prompts/
├── system-prompts/
│   ├── classifier-v1-full.txt       # Versão completa (original)
│   ├── classifier-v2-optimized.txt  # Versão otimizada (70% menos tokens)
│   └── classifier-v3-concise.txt    # Versão ultra-concisa
├── user-prompts/
│   ├── default.txt                  # <contexto>{mensagem}</contexto>
│   ├── with-instructions.txt        # Template com instruções completas
│   └── minimal.txt                  # Apenas {mensagem}
└── promptManager.js                 # Gerenciador de prompts
```

## Novos Endpoints

### GET /prompts/available
Lista todas as versões de prompts disponíveis.

```bash
curl http://localhost:3000/prompts/available
```

**Resposta:**
```json
{
  "success": true,
  "system_prompts": [
    {
      "name": "classifier-v1-full",
      "type": "system",
      "size_chars": 12450,
      "last_modified": "2025-01-15T10:30:00.000Z"
    },
    {
      "name": "classifier-v2-optimized",
      "type": "system",
      "size_chars": 3780,
      "last_modified": "2025-01-15T10:30:00.000Z"
    },
    {
      "name": "classifier-v3-concise",
      "type": "system",
      "size_chars": 890,
      "last_modified": "2025-01-15T10:30:00.000Z"
    }
  ],
  "user_prompts": [
    {
      "name": "default",
      "type": "user",
      "size_chars": 45,
      "last_modified": "2025-01-15T10:30:00.000Z"
    },
    {
      "name": "with-instructions",
      "type": "user",
      "size_chars": 3250,
      "last_modified": "2025-01-15T10:30:00.000Z"
    },
    {
      "name": "minimal",
      "type": "user",
      "size_chars": 10,
      "last_modified": "2025-01-15T10:30:00.000Z"
    }
  ]
}
```

---

## POST /test-agent (com versões)

### Exemplo 1: Usando versões de prompts (RECOMENDADO)

```bash
curl -X POST http://localhost:3000/test-agent \
  -H "Content-Type: application/json" \
  -d '{
    "system_prompt_version": "classifier-v2-optimized",
    "user_prompt_version": "default",
    "version_label": "test_optimized_v1",
    "message_limit": 10
  }'
```

**Vantagens:**
- Requisição limpa e pequena
- Prompts versionados no código
- Fácil de testar diferentes versões
- Reduz tráfego de rede

---

### Exemplo 2: Backward compatible (ainda funciona)

Você ainda pode enviar prompts diretamente (modo antigo):

```bash
curl -X POST http://localhost:3000/test-agent \
  -H "Content-Type: application/json" \
  -d '{
    "system_prompt": "You are a classifier...",
    "user_prompt": "<contexto>{mensagem}</contexto>",
    "version_label": "test_direct",
    "message_limit": 5
  }'
```

---

### Exemplo 3: Prioridade - versão sobrescreve direto

Se você enviar ambos, a **versão tem prioridade**:

```bash
curl -X POST http://localhost:3000/test-agent \
  -H "Content-Type: application/json" \
  -d '{
    "system_prompt": "Este será ignorado",
    "system_prompt_version": "classifier-v2-optimized",
    "user_prompt": "Este também será ignorado",
    "user_prompt_version": "default",
    "message_limit": 3
  }'
```

O sistema usará `classifier-v2-optimized` e `default`, **ignorando** os prompts diretos.

---

## POST /testar-em-escala (com versões)

### Exemplo 1: Usando uma versão de system prompt

```bash
curl -X POST http://localhost:3000/testar-em-escala \
  -H "Content-Type: application/json" \
  -d '{
    "system_prompt_version": "classifier-v2-optimized",
    "user_prompt_version": "default",
    "iterations": 2,
    "message_limit": 5
  }'
```

**Comportamento:**
- Usa **1 system prompt** (carregado do arquivo)
- Testa com todas as mensagens (limitado a 5)
- 2 iterações por combinação
- Total: 1 × 5 × 2 = **10 chamadas OpenAI**

---

### Exemplo 2: Usando array de prompts (modo antigo)

Ainda funciona enviar array de prompts:

```bash
curl -X POST http://localhost:3000/testar-em-escala \
  -H "Content-Type: application/json" \
  -d '{
    "system_prompts": [
      "Prompt 1 completo...",
      "Prompt 2 completo...",
      "Prompt 3 completo..."
    ],
    "user_prompt": "<contexto>{mensagem}</contexto>",
    "iterations": 1,
    "message_limit": 10
  }'
```

**Total:** 3 × 10 × 1 = **30 chamadas OpenAI**

---

## Comparação de Tokens e Custos

### Teste com 10 mensagens no banco

| Versão | Tokens/msg | Total tokens | Custo (gpt-4-turbo) |
|--------|-----------|-------------|---------------------|
| classifier-v1-full | ~4500 input | 45,000 | $0.45 |
| classifier-v2-optimized | ~1400 input | 14,000 | $0.14 |
| classifier-v3-concise | ~350 input | 3,500 | $0.04 |

**Economia usando v2:** 69%
**Economia usando v3:** 92%

---

## Adicionando Novos Prompts

### 1. Criar novo system prompt:

```bash
# Criar arquivo
nano src/prompts/system-prompts/classifier-v4-custom.txt

# Cole seu prompt
# Salve e feche
```

### 2. Criar novo user prompt:

```bash
# Criar arquivo
nano src/prompts/user-prompts/custom-template.txt

# Cole seu template (use {mensagem} como placeholder)
# Salve e feche
```

### 3. Usar imediatamente:

```bash
curl -X POST http://localhost:3000/test-agent \
  -H "Content-Type: application/json" \
  -d '{
    "system_prompt_version": "classifier-v4-custom",
    "user_prompt_version": "custom-template",
    "message_limit": 5
  }'
```

**Sem necessidade de reiniciar o servidor!**

---

## Dicas de Uso

### 1. Desenvolvimento/Testes
Use versão concisa para economizar:
```json
{
  "system_prompt_version": "classifier-v3-concise",
  "user_prompt_version": "minimal",
  "message_limit": 3
}
```

### 2. Produção
Use versão otimizada (balanço custo/qualidade):
```json
{
  "system_prompt_version": "classifier-v2-optimized",
  "user_prompt_version": "default",
  "message_limit": 50
}
```

### 3. Máxima Qualidade
Use versão completa:
```json
{
  "system_prompt_version": "classifier-v1-full",
  "user_prompt_version": "with-instructions",
  "message_limit": 10
}
```

---

## Logs no Console

Quando você usa versões, o sistema loga:

```
[14:30:15] 📨 [POST /test-agent] Requisição recebida
[14:30:15] → Carregando system prompt versão: classifier-v2-optimized
[14:30:15] → Carregando user prompt versão: default
[14:30:15] → Prompt loaded: classifier-v2-optimized (3780 characters)
[14:30:15] → Prompt loaded: default (45 characters)
[14:30:15] 🔍 Buscando mensagens de contato@maniadascoisas.com (limitado a 10)...
```

---

## Erros Comuns

### 1. Versão não existe
```json
{
  "success": false,
  "error": "Erro ao carregar prompts: Prompt file not found: classifier-v99"
}
```

**Solução:** Verifique versões disponíveis em `GET /prompts/available`

### 2. Nenhum prompt fornecido
```json
{
  "success": false,
  "error": "system_prompt ou system_prompt_version é obrigatório"
}
```

**Solução:** Forneça pelo menos um dos dois parâmetros

---

## Versionamento Recomendado

```
classifier-v1-full           -> Versão inicial completa
classifier-v2-optimized      -> Otimização de tokens (70% redução)
classifier-v3-concise        -> Versão minimalista (92% redução)
classifier-v4-portuguese     -> Versão focada em português
classifier-v5-experimental   -> Testes de novas abordagens
```

Sempre mantenha versões antigas para comparação!
