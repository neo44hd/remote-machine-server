import express from 'express';
import { LocalModelsManager } from '../modules/local-models/index.js';
import Logger from '../utils/logger.js';

const router = express.Router();
const logger = new Logger('LocalModelsAPI');

// Initialize LocalModelsManager
let localModelsManager = null;

/**
 * Initialize local models manager
 */
export function initializeLocalModels(options = {}) {
  localModelsManager = new LocalModelsManager(options);
  logger.info('Local Models Manager initialized');
  return localModelsManager;
}

/**
 * GET /local-models/providers
 * Detect available local model providers
 */
router.get('/providers', async (req, res) => {
  try {
    const providers = await localModelsManager.detectProviders();

    res.json({
      success: true,
      providers,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to detect providers:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /local-models
 * Get all available local models
 */
router.get('/', async (req, res) => {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const models = await localModelsManager.getAllModels(forceRefresh);

    res.json({
      success: true,
      models: models.combined,
      counts: {
        ollama: models.ollama.length,
        lmstudio: models.lmstudio.length,
        total: models.combined.length,
      },
      timestamp: models.timestamp,
    });
  } catch (error) {
    logger.error('Failed to get models:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /local-models/:modelName
 * Get specific model info
 */
router.get('/:modelName', async (req, res) => {
  try {
    const { modelName } = req.params;
    const info = await localModelsManager.getModelInfo(modelName);

    res.json({
      success: true,
      model: info,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to get model info for ${req.params.modelName}:`, error.message);
    res.status(404).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /local-models/:modelName/load
 * Load a model
 */
router.post('/:modelName/load', async (req, res) => {
  try {
    const { modelName } = req.params;
    const result = await localModelsManager.loadModel(modelName);

    logger.info(`Loaded model: ${modelName}`);

    res.json({
      success: true,
      message: `Model loaded: ${modelName}`,
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to load model ${req.params.modelName}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /local-models/:modelName/unload
 * Unload a model
 */
router.post('/:modelName/unload', async (req, res) => {
  try {
    const { modelName } = req.params;
    const result = await localModelsManager.unloadModel(modelName);

    logger.info(`Unloaded model: ${modelName}`);

    res.json({
      success: true,
      message: `Model unloaded: ${modelName}`,
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to unload model ${req.params.modelName}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /local-models/:modelName/pull
 * Pull/download a model from Ollama
 */
router.post('/:modelName/pull', async (req, res) => {
  try {
    const { modelName } = req.params;

    logger.info(`Pulling model: ${modelName}...`);

    const result = await localModelsManager.pullModel(modelName);

    logger.info(`Successfully pulled model: ${modelName}`);

    res.json({
      success: true,
      message: `Model pulled: ${modelName}`,
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to pull model ${req.params.modelName}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /local-models/:modelName/infer
 * Run inference with a local model
 */
router.post('/:modelName/infer', async (req, res) => {
  try {
    const { modelName } = req.params;
    const { prompt, temperature, topP, topK, maxTokens } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: 'Prompt is required',
      });
    }

    logger.info(`Running inference with ${modelName}`);

    const result = await localModelsManager.runInference(modelName, prompt, {
      temperature,
      topP,
      topK,
      maxTokens,
    });

    res.json({
      success: true,
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to run inference with ${req.params.modelName}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /local-models/:modelName/stream
 * Stream inference output from a local model
 */
router.post('/:modelName/stream', async (req, res) => {
  try {
    const { modelName } = req.params;
    const { prompt, temperature, topP, topK, maxTokens } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: 'Prompt is required',
      });
    }

    logger.info(`Streaming inference with ${modelName}`);

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Stream the inference
    (async () => {
      try {
        for await (const { token, done } of localModelsManager.streamInference(modelName, prompt, {
          temperature,
          topP,
          topK,
          maxTokens,
        })) {
          res.write(`data: ${JSON.stringify({ token, done })}\n\n`);

          if (done) break;
        }

        res.write('data: [DONE]\n\n');
        res.end();
      } catch (error) {
        logger.error('Streaming error:', error.message);
        res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
        res.end();
      }
    })();
  } catch (error) {
    logger.error(`Failed to stream inference with ${req.params.modelName}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /local-models/ollama/models
 * Get Ollama-specific models
 */
router.get('/ollama/models', async (req, res) => {
  try {
    const models = await localModelsManager.getOllamaModels();

    res.json({
      success: true,
      provider: 'ollama',
      models,
      count: models.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get Ollama models:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /local-models/lmstudio/models
 * Get LM Studio-specific models
 */
router.get('/lmstudio/models', async (req, res) => {
  try {
    const models = await localModelsManager.getLMStudioModels();

    res.json({
      success: true,
      provider: 'lmstudio',
      models,
      count: models.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get LM Studio models:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
