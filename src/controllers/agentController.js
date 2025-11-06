const { getSupabase } = require('../clients/supabaseClient');
const { callOpenAI } = require('../clients/openaiClient');
const config = require('../config/config');
const logger = require('../config/logger');
const { getSystemPrompt, getUserPrompt } = require('../prompts/promptManager');

/**
 * Translate message to Portuguese using translator agent
 * @param {string} message - Message to translate
 * @returns {Promise<string>} - Translated message
 */
async function translateMessage(message) {
  try {
    logger.info('Traduzindo mensagem para português...');
    const translatorPrompt = getSystemPrompt('translator');
    const result = await callOpenAI(translatorPrompt, message);
    const translated = result.response.trim();
    logger.success(`Tradução concluída: "${translated.substring(0, 80)}${translated.length > 80 ? '...' : ''}"`);
    return translated;
  } catch (error) {
    logger.warning('Erro na tradução, usando mensagem original', error);
    return message; // Fallback to original message
  }
}

/**
 * Read messages from Supabase controle_mensagens table
 * @param {number|null} limit - Optional limit for number of messages to fetch
 * @param {string|null} remetente - Optional filter by remetente (sender email)
 */
async function readMessagesFromSupabase(limit = null, remetente = null) {
  const supabase = getSupabase();

  const limitText = limit ? ` (limitado a ${limit})` : '';
  const remetenteText = remetente ? ` de ${remetente}` : ' (todos os remetentes)';
  logger.search(`Buscando mensagens${remetenteText}${limitText}...`);

  try {
    let query = supabase
      .from(config.tables.controleMensagens)
      .select('recebido1, recebido2, recebido3');

    // Optional filter by remetente
    if (remetente) {
      query = query.eq('remetente', remetente);
    }

    if (limit && limit > 0) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) {
      logger.error('Erro ao buscar mensagens do Supabase', error);
      throw error;
    }

    logger.success(`${data.length} mensagens recuperadas da tabela ${config.tables.controleMensagens}`);

    if (data.length > 0) {
      const messages = [];
      data.forEach((row, index) => {
        if (row.recebido1) messages.push({ field: 'recebido1', value: row.recebido1, rowIndex: index });
        if (row.recebido2) messages.push({ field: 'recebido2', value: row.recebido2, rowIndex: index });
        if (row.recebido3) messages.push({ field: 'recebido3', value: row.recebido3, rowIndex: index });
      });

      logger.success(`Processando ${messages.length} mensagens extraídas`);
      return messages;
    }

    logger.warning('Nenhuma mensagem encontrada para processar');
    return [];
  } catch (error) {
    logger.error('Erro ao conectar Supabase', error);
    throw error;
  }
}

/**
 * Save agent response to Supabase
 */
async function saveResponseToSupabase(data) {
  const supabase = getSupabase();

  logger.database('Salvando resultado no Supabase...');

  try {
    const { data: insertedData, error } = await supabase
      .from(config.tables.respostasAgente)
      .insert([{
        system_prompt_usado: data.systemPrompt,
        user_prompt_template: data.userPromptTemplate,
        mensagem_processada: data.mensagemProcessada,
        resposta_agente: data.respostaAgente,
        modelo_openai: data.modelo,
        versao_teste: data.versaoTeste || null
      }])
      .select();

    if (error) {
      logger.error('Erro ao salvar no Supabase', error);
      throw error;
    }

    const savedId = insertedData[0].id;
    logger.success(`Registro salvo com ID: ${savedId}`);
    return savedId;
  } catch (error) {
    logger.error(`Erro ao salvar: ${error.message}`, error);
    throw error;
  }
}

/**
 * Test agent with single configuration
 */
async function testAgent(req, res, next) {
  try {
    logger.request('[POST /test-agent] Requisição recebida');

    const {
      system_prompt,
      user_prompt,
      system_prompt_version,
      user_prompt_version,
      version_label,
      message_limit,
      remetente,
      translate
    } = req.body;

    // Resolve prompts (version takes priority over direct input)
    let finalSystemPrompt, finalUserPrompt;

    try {
      // System prompt: version > direct input
      if (system_prompt_version) {
        logger.info(`Carregando system prompt versão: ${system_prompt_version}`);
        finalSystemPrompt = getSystemPrompt(system_prompt_version);
      } else if (system_prompt) {
        logger.info('Usando system prompt fornecido diretamente');
        finalSystemPrompt = system_prompt;
      } else {
        logger.error('System prompt não fornecido');
        return res.status(400).json({
          success: false,
          error: 'system_prompt ou system_prompt_version é obrigatório'
        });
      }

      // User prompt: version > direct input
      if (user_prompt_version) {
        logger.info(`Carregando user prompt versão: ${user_prompt_version}`);
        finalUserPrompt = getUserPrompt(user_prompt_version);
      } else if (user_prompt) {
        logger.info('Usando user prompt fornecido diretamente');
        finalUserPrompt = user_prompt;
      } else {
        logger.error('User prompt não fornecido');
        return res.status(400).json({
          success: false,
          error: 'user_prompt ou user_prompt_version é obrigatório'
        });
      }
    } catch (promptError) {
      logger.error('Erro ao carregar prompts', promptError);
      return res.status(400).json({
        success: false,
        error: `Erro ao carregar prompts: ${promptError.message}`
      });
    }

    // Read messages from Supabase
    const messages = await readMessagesFromSupabase(message_limit, remetente);

    if (messages.length === 0) {
      logger.warning('Nenhuma mensagem para processar');
      return res.status(404).json({
        success: false,
        error: 'Nenhuma mensagem encontrada para processar'
      });
    }

    const results = [];
    const delayBetweenRequests = 2000; // 2 seconds delay between requests to avoid rate limits

    // Process each message
    for (let i = 0; i < messages.length; i++) {
      const message = messages[i];
      const originalMessage = message.value;

      logger.info(`Mensagem original [${i + 1}/${messages.length}]: ${originalMessage.substring(0, 100)}${originalMessage.length > 100 ? '...' : ''}`);

      // Add delay between requests (except for the first one)
      if (i > 0) {
        logger.info(`Aguardando ${delayBetweenRequests}ms antes da próxima requisição...`);
        await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
      }

      // PIPELINE STEP 1: Translate if requested
      let messageToProcess = originalMessage;
      if (translate === true) {
        messageToProcess = await translateMessage(originalMessage);
        // Small delay after translation
        await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
      }

      // PIPELINE STEP 2: Categorize
      const processedUserPrompt = finalUserPrompt.replace(/{mensagem}/g, messageToProcess);
      const openaiResult = await callOpenAI(finalSystemPrompt, processedUserPrompt);

      // Extract plano_de_roteamento from response
      let respostaParaSalvar;
      try {
        const parsedResponse = JSON.parse(openaiResult.response);
        respostaParaSalvar = JSON.stringify(parsedResponse.plano_de_roteamento || []);
      } catch (parseError) {
        logger.warning('Erro ao parsear resposta JSON, salvando resposta original', parseError);
        respostaParaSalvar = openaiResult.response;
      }

      // Save to Supabase
      // If translated, save the translated version in mensagemProcessada
      const savedId = await saveResponseToSupabase({
        systemPrompt: finalSystemPrompt,
        userPromptTemplate: finalUserPrompt,
        mensagemProcessada: messageToProcess, // Will be translated if translate=true
        respostaAgente: respostaParaSalvar,
        modelo: openaiResult.model,
        versaoTeste: version_label
      });

      results.push({
        id: savedId,
        message_field: message.field,
        response: openaiResult.response,
        tokens: openaiResult.usage
      });
    }

    logger.response('Resposta enviada ao cliente');

    res.json({
      success: true,
      processed: results.length,
      results
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get historical responses
 */
async function getHistorico(req, res, next) {
  try {
    const { limit = 50, version } = req.query;

    logger.request(`[GET /historico] Requisição recebida - limit=${limit}, version=${version || 'all'}`);
    logger.search('Buscando histórico no Supabase...');

    const supabase = getSupabase();

    let query = supabase
      .from(config.tables.respostasAgente)
      .select('*')
      .order('data_criacao', { ascending: false })
      .limit(parseInt(limit));

    if (version) {
      query = query.eq('versao_teste', version);
    }

    const { data, error } = await query;

    if (error) {
      logger.error('Erro ao buscar histórico', error);
      throw error;
    }

    logger.success(`${data.length} registros encontrados`);

    res.json({
      success: true,
      count: data.length,
      data
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Test in scale with multiple system prompts
 */
async function testInScale(req, res, next) {
  try {
    logger.request('[POST /testar-em-escala] Teste em escala iniciado');

    const {
      system_prompts,
      user_prompt,
      system_prompt_version,
      user_prompt_version,
      iterations = 1,
      message_limit,
      remetente,
      translate
    } = req.body;

    // Resolve user prompt (version takes priority)
    let finalUserPrompt;

    try {
      if (user_prompt_version) {
        logger.info(`Carregando user prompt versão: ${user_prompt_version}`);
        finalUserPrompt = getUserPrompt(user_prompt_version);
      } else if (user_prompt) {
        logger.info('Usando user prompt fornecido diretamente');
        finalUserPrompt = user_prompt;
      } else {
        logger.error('User prompt não fornecido');
        return res.status(400).json({
          success: false,
          error: 'user_prompt ou user_prompt_version é obrigatório'
        });
      }
    } catch (promptError) {
      logger.error('Erro ao carregar user prompt', promptError);
      return res.status(400).json({
        success: false,
        error: `Erro ao carregar user prompt: ${promptError.message}`
      });
    }

    // Resolve system prompts (version or direct array)
    let finalSystemPrompts = [];

    if (system_prompt_version) {
      // Single version provided - load it as array with one item
      try {
        logger.info(`Carregando system prompt versão: ${system_prompt_version}`);
        finalSystemPrompts = [getSystemPrompt(system_prompt_version)];
      } catch (promptError) {
        logger.error('Erro ao carregar system prompt', promptError);
        return res.status(400).json({
          success: false,
          error: `Erro ao carregar system prompt: ${promptError.message}`
        });
      }
    } else if (system_prompts && Array.isArray(system_prompts) && system_prompts.length > 0) {
      logger.info(`Usando ${system_prompts.length} system prompts fornecidos diretamente`);
      finalSystemPrompts = system_prompts;
    } else {
      logger.error('System prompts não fornecidos');
      return res.status(400).json({
        success: false,
        error: 'system_prompts (array) ou system_prompt_version é obrigatório'
      });
    }

    // Read messages from Supabase
    const messages = await readMessagesFromSupabase(message_limit, remetente);

    if (messages.length === 0) {
      logger.warning('Nenhuma mensagem para processar');
      return res.status(404).json({
        success: false,
        error: 'Nenhuma mensagem encontrada para processar'
      });
    }

    const totalCombinations = finalSystemPrompts.length * messages.length * iterations;
    logger.iteration(`Processando ${totalCombinations} combinações...`);

    const results = [];
    let currentIteration = 0;
    const delayBetweenRequests = 2000; // 2 seconds delay between requests to avoid rate limits

    // Process each system prompt
    for (let spIndex = 0; spIndex < finalSystemPrompts.length; spIndex++) {
      const systemPrompt = finalSystemPrompts[spIndex];

      // Process each message
      for (let msgIndex = 0; msgIndex < messages.length; msgIndex++) {
        const message = messages[msgIndex];

        // Process iterations
        for (let iter = 0; iter < iterations; iter++) {
          currentIteration++;

          logger.iteration(`[${currentIteration}/${totalCombinations}] Processando system_prompt #${spIndex + 1}, mensagem #${msgIndex + 1}, iteração #${iter + 1}...`);

          // Add delay between requests (except for the first one)
          if (currentIteration > 1) {
            logger.info(`Aguardando ${delayBetweenRequests}ms antes da próxima requisição...`);
            await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
          }

          // PIPELINE STEP 1: Translate if requested
          const originalMessage = message.value;
          let messageToProcess = originalMessage;
          if (translate === true) {
            messageToProcess = await translateMessage(originalMessage);
            // Small delay after translation
            await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
          }

          // PIPELINE STEP 2: Categorize
          const processedUserPrompt = finalUserPrompt.replace(/{mensagem}/g, messageToProcess);
          const openaiResult = await callOpenAI(systemPrompt, processedUserPrompt);

          // Extract plano_de_roteamento from response
          let respostaParaSalvar;
          try {
            const parsedResponse = JSON.parse(openaiResult.response);
            respostaParaSalvar = JSON.stringify(parsedResponse.plano_de_roteamento || []);
          } catch (parseError) {
            logger.warning('Erro ao parsear resposta JSON, salvando resposta original', parseError);
            respostaParaSalvar = openaiResult.response;
          }

          // Save to Supabase
          const versionLabel = `escala_sp${spIndex + 1}_msg${msgIndex + 1}_iter${iter + 1}`;
          const savedId = await saveResponseToSupabase({
            systemPrompt,
            userPromptTemplate: finalUserPrompt,
            mensagemProcessada: messageToProcess, // Will be translated if translate=true
            respostaAgente: respostaParaSalvar,
            modelo: openaiResult.model,
            versaoTeste: versionLabel
          });

          results.push({
            id: savedId,
            system_prompt_index: spIndex,
            message_index: msgIndex,
            iteration: iter + 1,
            version_label: versionLabel
          });

          logger.success(`Iteração ${currentIteration} concluída`);
        }
      }
    }

    logger.success(`Teste em escala finalizado. Total de registros salvos: ${results.length}`);

    res.json({
      success: true,
      total_processed: results.length,
      system_prompts_count: finalSystemPrompts.length,
      messages_count: messages.length,
      iterations_per_combination: iterations,
      results
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List available prompt versions
 */
async function listPrompts(req, res, next) {
  try {
    logger.request('[GET /prompts/available] Requisição recebida');

    const { listAvailablePrompts, getPromptInfo } = require('../prompts/promptManager');
    const prompts = listAvailablePrompts();

    // Get detailed info for each prompt
    const systemPromptsInfo = prompts.system_prompts.map(name => {
      const info = getPromptInfo('system', name);
      return {
        name,
        type: 'system',
        size_chars: info ? info.size_chars : 0,
        last_modified: info ? info.last_modified : null
      };
    });

    const userPromptsInfo = prompts.user_prompts.map(name => {
      const info = getPromptInfo('user', name);
      return {
        name,
        type: 'user',
        size_chars: info ? info.size_chars : 0,
        last_modified: info ? info.last_modified : null
      };
    });

    logger.success(`${systemPromptsInfo.length} system prompts e ${userPromptsInfo.length} user prompts disponíveis`);

    res.json({
      success: true,
      system_prompts: systemPromptsInfo,
      user_prompts: userPromptsInfo
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  testAgent,
  getHistorico,
  testInScale,
  listPrompts
};
