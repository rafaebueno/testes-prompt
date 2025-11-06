const { createClient } = require('@supabase/supabase-js');
const config = require('../config/config');
const logger = require('../config/logger');

let supabaseClient = null;

/**
 * Initialize Supabase client
 */
function initSupabase() {
  try {
    logger.loading('Conectando ao Supabase...');

    supabaseClient = createClient(
      config.supabase.url,
      config.supabase.key
    );

    logger.success('Conectado ao Supabase');
    return supabaseClient;
  } catch (error) {
    logger.error('Erro ao conectar Supabase', error);
    throw error;
  }
}

/**
 * Get Supabase client instance
 */
function getSupabase() {
  if (!supabaseClient) {
    return initSupabase();
  }
  return supabaseClient;
}

module.exports = {
  initSupabase,
  getSupabase
};
