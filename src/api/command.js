import express from 'express';
import { getRegistry } from '../engine/commandRegistry.js';
import Logger from '../utils/logger.js';

const router = express.Router();
const logger = new Logger('CommandAPI');
const commandRegistry = await getRegistry();

/**
 * POST /api/command/execute
 * Execute a command with optional parameters
 * Body: { commandId: string, params?: object }
 */
router.post('/execute', async (req, res) => {
  try {
    const { commandId, params } = req.body;

    if (!commandId) {
      return res.status(400).json({
        success: false,
        error: 'commandId is required',
      });
    }

    logger.info(`Executing command: ${commandId}`, { params });

    // Check if command exists
    const command = commandRegistry.getCommand(commandId);
    if (!command) {
      return res.status(404).json({
        success: false,
        error: `Command not found: ${commandId}`,
      });
    }

    // Security check: don't allow dangerous commands
    if (!command.safe && !req.query.force) {
      return res.status(403).json({
        success: false,
        error: 'Command is not safe. Use ?force=true to override (not recommended).',
      });
    }

    // Execute the command
    const result = await commandRegistry.execute(commandId, params || {});

    res.json({
      success: result.success,
      executionId: result.executionId,
      commandId,
      status: result.status,
      output: result.output || null,
      error: result.error || null,
      duration: result.duration,
      timestamp: result.timestamp,
    });
  } catch (error) {
    logger.error('Command execution error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/command/history
 * Get command execution history
 * Query params: commandId, status, limit, offset
 */
router.get('/history', (req, res) => {
  try {
    const { commandId, status, limit = 50, offset = 0 } = req.query;

    const filters = {
      commandId,
      status,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    };

    const history = commandRegistry.getHistory(filters);

    res.json({
      success: true,
      history,
      count: history.length,
      filters,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Command history error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/command/list
 * List all available commands with optional filters
 * Query params: service, category
 */
router.get('/list', (req, res) => {
  try {
    const { service, category } = req.query;
    let commands = commandRegistry.getAllCommands();

    // Apply filters
    if (service) {
      commands = commandRegistry.getCommandsByService(service);
    } else if (category) {
      commands = commandRegistry.getCommandsByCategory(category);
    }

    // Transform to summary format
    const commandsList = Object.entries(commands).map(([id, cmd]) => ({
      id,
      label: cmd.label || id,
      category: cmd.category || 'general',
      service: cmd.service || 'system',
      safe: cmd.safe !== false,
      documentation: cmd.documentation || '',
    }));

    res.json({
      success: true,
      commands: commandsList,
      count: commandsList.length,
      filters: { service, category },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('List commands error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/command/:commandId
 * Get command details
 */
router.get('/:commandId', (req, res) => {
  try {
    const { commandId } = req.params;
    const command = commandRegistry.getCommand(commandId);

    if (!command) {
      return res.status(404).json({
        success: false,
        error: `Command not found: ${commandId}`,
      });
    }

    res.json({
      success: true,
      command: {
        id: commandId,
        label: command.label || commandId,
        description: command.documentation || '',
        category: command.category || 'general',
        service: command.service || null,
        safe: command.safe !== false,
        executor: command.executor,
        params: command.params || [],
        validators: command.validators || [],
        documentation: command.documentation || '',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Get command error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/command/validate
 * Validate a command without executing it
 * Body: { commandId: string, params?: object }
 */
router.post('/validate', async (req, res) => {
  try {
    const { commandId, params } = req.body;

    if (!commandId) {
      return res.status(400).json({
        success: false,
        error: 'commandId is required',
      });
    }

    const command = commandRegistry.getCommand(commandId);
    if (!command) {
      return res.status(404).json({
        success: false,
        error: `Command not found: ${commandId}`,
      });
    }

    // Run validators
    const validation = await commandRegistry.validateCommand(commandId, params || {});

    res.json({
      success: validation.valid,
      commandId,
      valid: validation.valid,
      errors: validation.errors,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Validation error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/command/statistics
 * Get command execution statistics
 */
router.get('/stats/all', (req, res) => {
  try {
    const stats = commandRegistry.getStatistics();

    res.json({
      success: true,
      statistics: stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Statistics error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
