import express from 'express';
import { GiphifyConnector } from '../connectors/giphify.js';
import Logger from '../utils/logger.js';

const router = express.Router();
const logger = new Logger('GiphifyAPI');

// Initialize Giphify connector
const giphify = new GiphifyConnector({
  outputDir: process.env.GIPHIFY_OUTPUT_DIR || './gifs',
  quality: process.env.GIPHIFY_QUALITY || 'high',
  animationSpeed: parseInt(process.env.GIPHIFY_SPEED || '100'),
});

/**
 * GET /api/giphify/templates
 * Get available GIF templates
 */
router.get('/templates', (req, res) => {
  try {
    const templates = giphify.getTemplates();

    res.json({
      success: true,
      templates,
      count: templates.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get templates:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/giphify/generate
 * Generate a GIF animation
 */
router.post('/generate', async (req, res) => {
  try {
    const {
      templateId,
      title,
      frames,
      duration,
      outputName,
    } = req.body;

    if (!templateId && (!frames || frames.length === 0)) {
      return res.status(400).json({
        success: false,
        error: 'Either templateId or frames array is required',
      });
    }

    logger.info(`Generating GIF: ${title || outputName || templateId}`);

    const result = await giphify.generateGIF({
      templateId,
      title: title || 'SynOS Animation',
      frames,
      duration: duration || 3000,
      outputName: outputName || `synos_${Date.now()}`,
    });

    res.status(201).json({
      success: true,
      gif: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to generate GIF:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/giphify/workflow
 * Generate workflow execution GIF
 */
router.post('/workflow', async (req, res) => {
  try {
    const {
      name,
      steps,
      status,
      duration,
    } = req.body;

    logger.info(`Generating workflow GIF: ${name}`);

    const result = await giphify.generateWorkflowGIF({
      name: name || 'Workflow Execution',
      steps: steps || [],
      status: status || 'completed',
      duration: duration || 3000,
    });

    res.status(201).json({
      success: true,
      workflow: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to generate workflow GIF:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/giphify/error
 * Generate error diagnosis GIF
 */
router.post('/error', async (req, res) => {
  try {
    const {
      errorType,
      diagnostic,
      solution,
    } = req.body;

    logger.info(`Generating error diagnosis GIF: ${errorType}`);

    const result = await giphify.generateErrorGIF({
      type: errorType || 'Unknown Error',
      diagnostic: diagnostic || 'Investigating...',
      solution: solution || 'Analyzing patterns...',
    });

    res.status(201).json({
      success: true,
      error: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to generate error GIF:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/giphify/metrics
 * Generate performance metrics GIF
 */
router.post('/metrics', async (req, res) => {
  try {
    const {
      title,
      metrics,
      duration,
    } = req.body;

    if (!metrics || metrics.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'metrics array is required',
      });
    }

    logger.info(`Generating metrics GIF: ${title}`);

    const result = await giphify.generateMetricsGIF({
      title: title || 'Performance Metrics',
      metrics,
      duration: duration || 3000,
    });

    res.status(201).json({
      success: true,
      metrics: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to generate metrics GIF:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/giphify/dashboard
 * Generate dashboard status change GIF
 */
router.post('/dashboard', async (req, res) => {
  try {
    const {
      title,
      services,
    } = req.body;

    logger.info(`Generating dashboard GIF: ${title}`);

    const result = await giphify.generateDashboardGIF({
      title: title || 'Dashboard Update',
      services: services || [],
    });

    res.status(201).json({
      success: true,
      dashboard: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to generate dashboard GIF:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/giphify/trends
 * Generate GitHub trends visualization GIF
 */
router.post('/trends', async (req, res) => {
  try {
    const {
      title,
      repositories,
      trendType,
    } = req.body;

    logger.info(`Generating trends GIF: ${title}`);

    const result = await giphify.generateTrendsGIF({
      title: title || 'GitHub Trends',
      repositories: repositories || [],
      trendType: trendType || 'stars',
    });

    res.status(201).json({
      success: true,
      trends: result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to generate trends GIF:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/giphify/command
 * Generate command execution GIF
 */
router.post('/command', async (req, res) => {
  try {
    const {
      commandId,
      steps,
      result,
    } = req.body;

    logger.info(`Generating command GIF: ${commandId}`);

    const gifResult = await giphify.generateCommandGIF({
      command: commandId || 'Command Execution',
      steps: steps || [],
      result: result || 'Success',
    });

    res.status(201).json({
      success: true,
      command: gifResult,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to generate command GIF:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/giphify/status
 * Get Giphify service status
 */
router.get('/status', (req, res) => {
  try {
    const status = {
      status: 'online',
      processing: giphify.isProcessing,
      lastError: giphify.lastError,
      templates: giphify.getTemplates().length,
      quality: giphify.quality,
      animationSpeed: giphify.animationSpeed,
    };

    res.json({
      success: true,
      giphify: status,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get status:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
