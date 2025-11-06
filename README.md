# AI Agent Tester

Servidor Node.js com Express que implementa um AI Agent conectado à OpenAI para testes de prompts em escala, com armazenamento no Supabase.

## Características

- Servidor Express rodando na porta 3000
- Integração com OpenAI API para AI Agent
- Conexão com Supabase para leitura e escrita de dados
- Sistema de testes com múltiplos system prompts
- Logs detalhados e coloridos em cada etapa
- Testes em escala para otimização de prompts

## Estrutura do Projeto

```
testes-prompt/
├── server.js                          # Entrada principal
├── package.json                       # Dependências
├── .env                               # Variáveis de ambiente (criar)
├── .env.example                       # Template de variáveis
├── src/
│   ├── config/
│   │   ├── config.js                  # Configuração centralizada
│   │   └── logger.js                  # Utilitário de logs com cores
│   ├── clients/
│   │   ├── supabaseClient.js          # Cliente Supabase
│   │   └── openaiClient.js            # Cliente OpenAI
│   ├── routes/
│   │   └── agentRoutes.js             # Rotas da API
│   ├── controllers/
│   │   └── agentController.js         # Lógica de negócio
│   └── middleware/
│       └── errorHandler.js            # Tratamento de erros
```

## Instalação

### 1. Clone ou baixe o projeto

```bash
cd C:\Users\trote\Downloads\site atendefy\testes-prompt
```

### 2. Instale as dependências

```bash
npm install
```

### 3. Configure as variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto baseado no `.env.example`:

```env
# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-anon-key

# OpenAI Configuration
OPENAI_API_KEY=sk-your-openai-api-key
OPENAI_MODEL=gpt-4-turbo

# Server Configuration
PORT=3000
NODE_ENV=development

# Log Configuration
LOG_LEVEL=debug
```

### 4. Configure o banco de dados Supabase

Execute o SQL fornecido no Supabase SQL Editor para criar a tabela `respostas_agente`:

```sql
-- Criar tabela respostas_agente
CREATE TABLE respostas_agente (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  system_prompt_usado TEXT NOT NULL,
  user_prompt_template TEXT NOT NULL,
  mensagem_processada TEXT NOT NULL,
  resposta_agente TEXT NOT NULL,
  modelo_openai VARCHAR(100) NOT NULL,
  data_criacao TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  versao_teste VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Criar índices para melhor performance
CREATE INDEX idx_respostas_versao_teste ON respostas_agente(versao_teste);
CREATE INDEX idx_respostas_data_criacao ON respostas_agente(data_criacao DESC);
CREATE INDEX idx_respostas_modelo ON respostas_agente(modelo_openai);

-- Habilitar Row Level Security
ALTER TABLE respostas_agente ENABLE ROW LEVEL SECURITY;

-- Criar política de acesso
CREATE POLICY "Permitir acesso total" ON respostas_agente
  FOR ALL
  USING (true)
  WITH CHECK (true);
```

### 5. Inicie o servidor

```bash
npm start
```

Ou, para desenvolvimento com auto-reload:

```bash
npm run dev
```

## Endpoints da API

### 1. POST /test-agent

Testa um agente com uma configuração de prompts.

**Request:**
```json
{
  "system_prompt": "Você é um assistente especializado em atendimento ao cliente.",
  "user_prompt": "Analise a seguinte mensagem: {mensagem}",
  "version_label": "v1.0"
}
```

**Response:**
```json
{
  "success": true,
  "processed": 3,
  "results": [
    {
      "id": "uuid-aqui",
      "message_field": "recebido1",
      "response": "Resposta do agente...",
      "tokens": {
        "prompt_tokens": 150,
        "completion_tokens": 200
      }
    }
  ]
}
```

### 2. GET /historico

Recupera o histórico de respostas testadas.

**Query Parameters:**
- `limit` (opcional): Número máximo de resultados (padrão: 50)
- `version` (opcional): Filtrar por versão de teste

**Exemplo:**
```
GET /historico?limit=20&version=v1.0
```

**Response:**
```json
{
  "success": true,
  "count": 20,
  "data": [
    {
      "id": "uuid",
      "system_prompt_usado": "...",
      "user_prompt_template": "...",
      "mensagem_processada": "...",
      "resposta_agente": "...",
      "modelo_openai": "gpt-4-turbo",
      "data_criacao": "2025-01-15T10:30:00Z",
      "versao_teste": "v1.0"
    }
  ]
}
```

### 3. POST /testar-em-escala

Testa múltiplas combinações de system prompts em escala.

**Request:**
```json
{
  "system_prompts": [
    "Você é um assistente formal e profissional.",
    "Você é um assistente amigável e descontraído.",
    "Você é um assistente técnico e objetivo."
  ],
  "user_prompt": "Analise esta mensagem: {mensagem}",
  "iterations": 2
}
```

**Response:**
```json
{
  "success": true,
  "total_processed": 18,
  "system_prompts_count": 3,
  "messages_count": 3,
  "iterations_per_combination": 2,
  "results": [
    {
      "id": "uuid",
      "system_prompt_index": 0,
      "message_index": 0,
      "iteration": 1,
      "version_label": "escala_sp1_msg1_iter1"
    }
  ]
}
```

### 4. GET /health

Verifica o status do servidor.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-01-15T10:30:00.000Z",
  "environment": "development"
}
```

## Funcionamento

### Fluxo de Processamento

1. **Leitura do Supabase**: O sistema lê mensagens da tabela `controle_mensagens` filtradas por `rementente = "contato@maniadascoisas.com"`, extraindo as colunas `recebido1`, `recebido2`, `recebido3`.

2. **Processamento de Prompts**: O placeholder `{mensagem}` no `user_prompt` é substituído pelos textos extraídos do Supabase.

3. **Chamada à OpenAI**: O sistema envia o `system_prompt` e o `user_prompt` processado para a API da OpenAI.

4. **Salvamento de Resultados**: Cada resposta é automaticamente salva na tabela `respostas_agente` com todos os metadados.

### Sistema de Logs

O sistema possui logs detalhados com prefixos visuais e cores:

- `✓` (verde): Sucesso
- `✗` (vermelho): Erro
- `⏳` (ciano): Aguardando/Loading
- `→` (azul): Informação
- `💾` (magenta): Operação de banco de dados
- `📨` (ciano): Requisição recebida
- `📤` (ciano): Resposta enviada
- `🔍` (azul): Busca/Search
- `🔄` (amarelo): Iteração/Loop

Exemplo de log:
```
[14:30:15] 📨 [POST /test-agent] Requisição recebida
[14:30:15] → Validando inputs...
[14:30:16] 🔍 Buscando mensagens de contato@maniadascoisas.com...
[14:30:16] ✓ 3 mensagens recuperadas da tabela controle_mensagens
[14:30:16] → System Prompt: Você é um assistente especializado...
[14:30:16] ⏳ Chamando OpenAI API (modelo: gpt-4-turbo)...
[14:30:18] ✓ Resposta recebida em 2150ms
[14:30:18] ✓ Tokens usados: input=120, output=250
[14:30:18] 💾 Salvando resultado no Supabase...
[14:30:19] ✓ Registro salvo com ID: a1b2c3d4-...
[14:30:19] 📤 Resposta enviada ao cliente
```

## Testes de Prompts em Escala

O endpoint `/testar-em-escala` permite testar múltiplas variações de prompts automaticamente. Isso é útil para:

- Comparar diferentes abordagens de system prompts
- Testar consistência das respostas
- Otimizar prompts para melhores resultados
- Realizar testes A/B em larga escala

Todas as combinações são salvas no banco com labels únicos para fácil análise posterior.

## Dependências

- **express**: Framework web
- **@supabase/supabase-js**: Cliente Supabase
- **openai**: SDK oficial da OpenAI
- **dotenv**: Gerenciamento de variáveis de ambiente
- **cors**: Middleware CORS
- **chalk**: Cores no console

## Tratamento de Erros

O sistema possui tratamento robusto de erros com:

- Validação de inputs
- Logs detalhados de erros
- Stack traces em modo desenvolvimento
- Respostas HTTP apropriadas
- Tratamento de exceções não capturadas

## Ambiente de Desenvolvimento

Para desenvolvimento, é recomendado:

1. Usar `npm run dev` para auto-reload com nodemon
2. Configurar `LOG_LEVEL=debug` no `.env`
3. Usar `NODE_ENV=development` para stack traces completos

## Suporte

Para problemas ou dúvidas, verifique:

1. Se todas as variáveis de ambiente estão configuradas
2. Se as credenciais do Supabase e OpenAI estão corretas
3. Se a tabela `controle_mensagens` possui dados com o remetente correto
4. Os logs detalhados no console

## Licença

ISC
