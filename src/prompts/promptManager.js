const fs = require('fs');
const path = require('path');
const logger = require('../config/logger');

const PROMPTS_DIR = path.join(__dirname);
const SYSTEM_PROMPTS_DIR = path.join(PROMPTS_DIR, 'system-prompts');
const USER_PROMPTS_DIR = path.join(PROMPTS_DIR, 'user-prompts');

/**
 * List all available prompt files in a directory
 */
function listPromptsInDirectory(directory) {
  try {
    const files = fs.readdirSync(directory);
    return files
      .filter(file => file.endsWith('.txt'))
      .map(file => file.replace('.txt', ''));
  } catch (error) {
    logger.error(`Erro ao listar prompts em ${directory}`, error);
    return [];
  }
}

/**
 * Read prompt content from file
 */
function readPromptFile(directory, promptName) {
  const filePath = path.join(directory, `${promptName}.txt`);

  try {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Prompt file not found: ${promptName}`);
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    logger.debug(`Prompt loaded: ${promptName} (${content.length} characters)`);
    return content;
  } catch (error) {
    logger.error(`Erro ao ler prompt ${promptName}`, error);
    throw error;
  }
}

/**
 * Get system prompt by version name
 */
function getSystemPrompt(version) {
  logger.info(`Carregando system prompt: ${version}`);
  return readPromptFile(SYSTEM_PROMPTS_DIR, version);
}

/**
 * Get user prompt by version name
 */
function getUserPrompt(version) {
  logger.info(`Carregando user prompt: ${version}`);
  return readPromptFile(USER_PROMPTS_DIR, version);
}

/**
 * List all available prompt versions
 */
function listAvailablePrompts() {
  const systemPrompts = listPromptsInDirectory(SYSTEM_PROMPTS_DIR);
  const userPrompts = listPromptsInDirectory(USER_PROMPTS_DIR);

  return {
    system_prompts: systemPrompts,
    user_prompts: userPrompts
  };
}

/**
 * Check if a prompt version exists
 */
function promptExists(type, version) {
  const directory = type === 'system' ? SYSTEM_PROMPTS_DIR : USER_PROMPTS_DIR;
  const filePath = path.join(directory, `${version}.txt`);
  return fs.existsSync(filePath);
}

/**
 * Get prompt info (name, size, last modified)
 */
function getPromptInfo(type, version) {
  const directory = type === 'system' ? SYSTEM_PROMPTS_DIR : USER_PROMPTS_DIR;
  const filePath = path.join(directory, `${version}.txt`);

  try {
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const stats = fs.statSync(filePath);
    const content = fs.readFileSync(filePath, 'utf-8');

    return {
      name: version,
      type: type,
      size_bytes: stats.size,
      size_chars: content.length,
      last_modified: stats.mtime,
      path: filePath
    };
  } catch (error) {
    logger.error(`Erro ao obter info do prompt ${version}`, error);
    return null;
  }
}

module.exports = {
  getSystemPrompt,
  getUserPrompt,
  listAvailablePrompts,
  promptExists,
  getPromptInfo
};
