const express = require('express');
const router = express.Router();
const agentController = require('../controllers/agentController');

// Test single agent configuration
router.post('/test-agent', agentController.testAgent);

// Get historical responses
router.get('/historico', agentController.getHistorico);

// Test in scale with multiple system prompts
router.post('/testar-em-escala', agentController.testInScale);

// List available prompt versions
router.get('/prompts/available', agentController.listPrompts);

module.exports = router;
