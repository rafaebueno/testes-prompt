const express = require('express');
const cors = require('cors');
const config = require('./src/config/config');
const logger = require('./src/config/logger');
const { initSupabase } = require('./src/clients/supabaseClient');
const { initOpenAI } = require('./src/clients/openaiClient');
const agentRoutes = require('./src/routes/agentRoutes');
const errorHandler = require('./src/middleware/errorHandler');

// Initialize Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  logger.request(`${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/', agentRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv
  });
});

// Error handler (must be last)
app.use(errorHandler);

// Initialize connections and start server
async function startServer() {
  try {
    logger.info('='.repeat(60));
    logger.info('Iniciando servidor AI Agent Tester...');
    logger.info('='.repeat(60));

    // Initialize Supabase
    initSupabase();

    // Initialize OpenAI
    initOpenAI();

    // Start listening
    app.listen(config.port, () => {
      logger.success(`Servidor rodando na porta ${config.port}`);
      logger.info(`Ambiente: ${config.nodeEnv}`);
      logger.info(`Log Level: ${config.logLevel}`);
      logger.info('='.repeat(60));
      logger.info('Endpoints disponíveis:');
      logger.info(`  POST   http://localhost:${config.port}/test-agent`);
      logger.info(`  GET    http://localhost:${config.port}/historico`);
      logger.info(`  POST   http://localhost:${config.port}/testar-em-escala`);
      logger.info(`  GET    http://localhost:${config.port}/health`);
      logger.info('='.repeat(60));
    });
  } catch (error) {
    logger.error('Erro ao iniciar servidor:', error);
    process.exit(1);
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Exceção não capturada:', error);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Promise rejeitada não tratada:', reason);
  process.exit(1);
});

// Start the server
startServer();
