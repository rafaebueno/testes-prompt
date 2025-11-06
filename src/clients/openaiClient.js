const OpenAI = require('openai');
const config = require('../config/config');
const logger = require('../config/logger');

let openaiClient = null;

/**
 * Initialize OpenAI client
 */
function initOpenAI() {
  try {
    logger.loading('Inicializando cliente OpenAI...');

    openaiClient = new OpenAI({
      apiKey: config.openai.apiKey
    });

    logger.success(`Cliente OpenAI inicializado (modelo: ${config.openai.model})`);
    return openaiClient;
  } catch (error) {
    logger.error('Erro ao inicializar OpenAI', error);
    throw error;
  }
}

/**
 * Get OpenAI client instance
 */
function getOpenAI() {
  if (!openaiClient) {
    return initOpenAI();
  }
  return openaiClient;
}

/**
 * Sleep utility for delays
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Call OpenAI API with prompts, retry logic, and rate limit handling
 * @param {string} systemPrompt - System prompt
 * @param {string} userPrompt - User prompt
 * @param {string|null} model - Model to use
 * @param {number} retryCount - Current retry attempt (for internal use)
 */
async function callOpenAI(systemPrompt, userPrompt, model = null, retryCount = 0) {
  const client = getOpenAI();
  const modelToUse = model || config.openai.model;
  const maxRetries = 3;
  const baseDelay = 1000; // 1 second base delay

  const startTime = Date.now();

  if (retryCount === 0) {
    logger.info(`System Prompt: ${systemPrompt.substring(0, 100)}${systemPrompt.length > 100 ? '...' : ''}`);
    logger.info(`User Prompt Template: ${userPrompt.substring(0, 100)}${userPrompt.length > 100 ? '...' : ''}`);
  }

  logger.loading(`Chamando OpenAI API (modelo: ${modelToUse})${retryCount > 0 ? ` [tentativa ${retryCount + 1}/${maxRetries + 1}]` : ''}...`);

  try {
    const completion = await client.chat.completions.create({
      model: modelToUse,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    });

    const duration = Date.now() - startTime;
    const response = completion.choices[0].message.content;
    const usage = completion.usage;

    logger.success(`Resposta recebida em ${duration}ms`);
    logger.success(`Tokens usados: input=${usage.prompt_tokens}, output=${usage.completion_tokens}`);

    return {
      response,
      usage,
      duration,
      model: modelToUse
    };
  } catch (error) {
    // Handle rate limit errors (429)
    if (error.status === 429 && retryCount < maxRetries) {
      // Extract wait time from error message or use exponential backoff
      const waitTime = baseDelay * Math.pow(2, retryCount); // 1s, 2s, 4s

      logger.warning(`Rate limit atingido. Aguardando ${waitTime}ms antes de tentar novamente...`);
      await sleep(waitTime);

      // Retry recursively
      return callOpenAI(systemPrompt, userPrompt, model, retryCount + 1);
    }

    // Other errors or max retries reached
    logger.error(`Erro OpenAI: ${error.status || 'Unknown'} - ${error.message}`, error);
    throw error;
  }
}

module.exports = {
  initOpenAI,
  getOpenAI,
  callOpenAI
};
