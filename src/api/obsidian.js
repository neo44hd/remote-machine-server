import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import ObsidianSync from '../integrations/obsidianSync.js';
import { getTemplate, getAllTemplates, getTemplateVariables, createTemplate } from '../templates/noteTemplates.js';
import { getExecutionHistory, getObsidianSyncs } from '../db/history.js';

const router = express.Router();

// Initialize Obsidian sync module
const obsidianSync = new ObsidianSync();

/**
 * POST /api/obsidian/initialize
 * Initialize Obsidian vault connection
 */
router.post('/initialize', async (req, res) => {
  try {
    const { vaultPath } = req.body;

    if (vaultPath) {
      // Create new sync instance with custom path
      const sync = new ObsidianSync({ vaultPath });
      const initialized = await sync.initialize();

      if (!initialized) {
        return res.status(400).json({
          success: false,
          error: 'Vault not found at specified path'
        });
      }

      return res.json({
        success: true,
        message: 'Vault initialized',
        vaultPath
      });
    }

    const initialized = await obsidianSync.initialize();

    res.json({
      success: initialized,
      message: initialized ? 'Vault initialized' : 'Vault not found',
      vaultPath: obsidianSync.vaultPath
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to initialize vault',
      message: err.message
    });
  }
});

/**
 * POST /api/obsidian/execution-note
 * Create an execution note
 */
router.post('/execution-note', async (req, res) => {
  try {
    const { execution, templateName } = req.body;

    if (!execution) {
      return res.status(400).json({ error: 'Execution data required' });
    }

    const template = getTemplate(templateName || 'execution');
    const result = await obsidianSync.createExecutionNote(execution, template);

    res.json({
      success: true,
      result
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to create execution note',
      message: err.message
    });
  }
});

/**
 * POST /api/obsidian/daily-summary
 * Create daily summary note
 */
router.post('/daily-summary', async (req, res) => {
  try {
    const { date } = req.body;

    // Get executions for the day
    const dateStr = date || new Date().toISOString().split('T')[0];
    const dateObj = new Date(dateStr);

    const executions = await getExecutionHistory({
      fromDate: dateStr + 'T00:00:00Z',
      toDate: dateStr + 'T23:59:59Z'
    });

    if (executions.length === 0) {
      return res.status(400).json({
        error: 'No executions found for the specified date'
      });
    }

    const result = await obsidianSync.createDailySummary(executions, dateObj);

    res.json({
      success: true,
      result,
      executionCount: executions.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to create daily summary',
      message: err.message
    });
  }
});

/**
 * POST /api/obsidian/learning-summary
 * Create learning summary note
 */
router.post('/learning-summary', async (req, res) => {
  try {
    const { summary } = req.body;

    if (!summary) {
      return res.status(400).json({ error: 'Learning summary data required' });
    }

    const result = await obsidianSync.createLearningSummary(summary);

    res.json({
      success: true,
      result
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to create learning summary',
      message: err.message
    });
  }
});

/**
 * POST /api/obsidian/diagnosis-note
 * Create diagnosis note
 */
router.post('/diagnosis-note', async (req, res) => {
  try {
    const { diagnosis } = req.body;

    if (!diagnosis) {
      return res.status(400).json({ error: 'Diagnosis data required' });
    }

    const result = await obsidianSync.createDiagnosisNote(diagnosis);

    res.json({
      success: true,
      result
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to create diagnosis note',
      message: err.message
    });
  }
});

/**
 * POST /api/obsidian/index
 * Create or update index note
 */
router.post('/index', async (req, res) => {
  try {
    const result = await obsidianSync.createIndexNote();

    res.json({
      success: true,
      result,
      message: 'Index note created/updated'
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to create index note',
      message: err.message
    });
  }
});

/**
 * GET /api/obsidian/templates
 * Get all available templates
 */
router.get('/templates', (req, res) => {
  try {
    const templates = getAllTemplates();

    res.json({
      success: true,
      templates,
      count: templates.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve templates',
      message: err.message
    });
  }
});

/**
 * GET /api/obsidian/templates/:name
 * Get template details and variables
 */
router.get('/templates/:name', (req, res) => {
  try {
    const { name } = req.params;
    const template = getTemplate(name);
    const variables = getTemplateVariables(name);

    res.json({
      success: true,
      name,
      template,
      variables,
      variableCount: variables.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve template',
      message: err.message
    });
  }
});

/**
 * POST /api/obsidian/templates
 * Create custom template
 */
router.post('/templates', (req, res) => {
  try {
    const { name, content } = req.body;

    if (!name || !content) {
      return res.status(400).json({
        error: 'Template name and content required'
      });
    }

    const template = createTemplate(name, content);
    const variables = getTemplateVariables(name);

    res.json({
      success: true,
      message: 'Template created',
      name,
      variables
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to create template',
      message: err.message
    });
  }
});

/**
 * GET /api/obsidian/syncs
 * Get Obsidian sync history
 */
router.get('/syncs', async (req, res) => {
  try {
    const filters = {
      limit: parseInt(req.query.limit) || 100,
      status: req.query.status,
      executionId: req.query.executionId
    };

    const syncs = await getObsidianSyncs(filters);

    res.json({
      success: true,
      syncs,
      count: syncs.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve sync history',
      message: err.message
    });
  }
});

/**
 * GET /api/obsidian/syncs/status/:status
 * Get syncs by status
 */
router.get('/syncs/status/:status', async (req, res) => {
  try {
    const { status } = req.params;

    const syncs = await getObsidianSyncs({
      status,
      limit: 100
    });

    res.json({
      success: true,
      status,
      syncs,
      count: syncs.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve syncs',
      message: err.message
    });
  }
});

/**
 * POST /api/obsidian/render-template
 * Render a template with data
 */
router.post('/render-template', (req, res) => {
  try {
    const { templateName, data } = req.body;

    if (!templateName || !data) {
      return res.status(400).json({
        error: 'Template name and data required'
      });
    }

    let content = getTemplate(templateName);

    // Replace variables
    for (const [key, value] of Object.entries(data)) {
      content = content.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
    }

    res.json({
      success: true,
      rendered: content
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to render template',
      message: err.message
    });
  }
});

/**
 * GET /api/obsidian/config
 * Get Obsidian configuration
 */
router.get('/config', (req, res) => {
  try {
    const config = {
      vaultPath: obsidianSync.vaultPath,
      notesPath: obsidianSync.notesPath,
      enabled: obsidianSync.enabled,
      autoCreateFolders: obsidianSync.autoCreateFolders
    };

    res.json({
      success: true,
      config
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve configuration',
      message: err.message
    });
  }
});

/**
 * PUT /api/obsidian/config
 * Update Obsidian configuration
 */
router.put('/config', (req, res) => {
  try {
    const { vaultPath, notesPath, enabled, autoCreateFolders } = req.body;

    if (vaultPath) obsidianSync.vaultPath = vaultPath;
    if (notesPath) obsidianSync.notesPath = notesPath;
    if (enabled !== undefined) obsidianSync.enabled = enabled;
    if (autoCreateFolders !== undefined) obsidianSync.autoCreateFolders = autoCreateFolders;

    res.json({
      success: true,
      message: 'Configuration updated',
      config: {
        vaultPath: obsidianSync.vaultPath,
        notesPath: obsidianSync.notesPath,
        enabled: obsidianSync.enabled,
        autoCreateFolders: obsidianSync.autoCreateFolders
      }
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to update configuration',
      message: err.message
    });
  }
});

/**
 * GET /api/obsidian/health
 * Health check for Obsidian integration
 */
router.get('/health', async (req, res) => {
  try {
    const initialized = await obsidianSync.initialize();
    const syncs = await getObsidianSyncs({ limit: 10 });
    const successCount = syncs.filter(s => s.status === 'synced').length;

    res.json({
      success: true,
      status: initialized ? 'healthy' : 'warning',
      vaultInitialized: initialized,
      vaultPath: obsidianSync.vaultPath,
      recentSyncs: syncs.length,
      successfulSyncs: successCount,
      successRate: syncs.length > 0 ? ((successCount / syncs.length) * 100).toFixed(1) + '%' : 'N/A'
    });
  } catch (err) {
    res.status(500).json({
      status: 'unhealthy',
      error: err.message
    });
  }
});

export default router;
