import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import Diagnostician from '../intelligence/diagnostician.js';
import RepairAgent from '../intelligence/repairAgent.js';
import Learner from '../intelligence/learner.js';
import Suggester from '../intelligence/suggester.js';
import { recordExecution, getExecutionHistory } from '../db/history.js';

const router = express.Router();

// Initialize intelligence modules
const diagnostician = new Diagnostician();
const repairAgent = new RepairAgent({ enableAutoRepair: false });
const learner = new Learner();
const suggester = new Suggester();

/**
 * POST /api/intelligence/diagnose
 * Diagnose an error
 */
router.post('/diagnose', async (req, res) => {
  try {
    const { error, context } = req.body;

    if (!error) {
      return res.status(400).json({ error: 'Error message required' });
    }

    const diagnosis = await diagnostician.diagnose(new Error(error), context || {});

    res.json({
      success: true,
      diagnosis
    });
  } catch (err) {
    res.status(500).json({
      error: 'Diagnosis failed',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/diagnose/history
 * Get diagnosis history
 */
router.get('/diagnose/history', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const patterns = await diagnostician.getCommonPatterns(limit);

    res.json({
      success: true,
      patterns,
      count: patterns.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve diagnosis history',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/diagnose/service/:service
 * Get errors for specific service
 */
router.get('/diagnose/service/:service', async (req, res) => {
  try {
    const { service } = req.params;
    const errors = await diagnostician.getServiceErrors(service);

    res.json({
      success: true,
      service,
      errors,
      count: errors.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve service errors',
      message: err.message
    });
  }
});

/**
 * POST /api/intelligence/repair/suggest
 * Get repair suggestions for a diagnosis
 */
router.post('/repair/suggest', (req, res) => {
  try {
    const { diagnosis } = req.body;

    if (!diagnosis) {
      return res.status(400).json({ error: 'Diagnosis required' });
    }

    const suggestions = repairAgent.suggestRepairs(diagnosis);

    res.json({
      success: true,
      suggestions,
      repairCount: suggestions.repairs.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to generate repair suggestions',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/repair/history
 * Get repair history
 */
router.get('/repair/history', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const history = repairAgent.getRepairHistory(limit);

    res.json({
      success: true,
      history,
      count: history.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve repair history',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/repair/category/:category
 * Get repairs by category (safe, approval-needed, dangerous)
 */
router.get('/repair/category/:category', (req, res) => {
  try {
    const { category } = req.params;
    const repairs = repairAgent.getRepairsByCategory(category);

    res.json({
      success: true,
      category,
      repairs,
      count: repairs.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve repairs',
      message: err.message
    });
  }
});

/**
 * POST /api/intelligence/learn
 * Record learning from execution
 */
router.post('/learn', async (req, res) => {
  try {
    const { execution } = req.body;

    if (!execution) {
      return res.status(400).json({ error: 'Execution data required' });
    }

    const learning = await learner.learnFromExecution(execution);

    res.json({
      success: true,
      learning
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to record learning',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/learn/patterns/:command
 * Get learned patterns for a command
 */
router.get('/learn/patterns/:command', async (req, res) => {
  try {
    const { command } = req.params;
    const patterns = await learner.getCommandPatterns(decodeURIComponent(command));

    res.json({
      success: true,
      command,
      patterns,
      count: patterns.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve patterns',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/learn/reliability
 * Predict command reliability
 */
router.get('/learn/reliability', async (req, res) => {
  try {
    const { command } = req.query;

    if (!command) {
      return res.status(400).json({ error: 'Command required' });
    }

    const reliability = await learner.predictReliability(decodeURIComponent(command));

    res.json({
      success: true,
      reliability
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to predict reliability',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/learn/summary
 * Get learning summary
 */
router.get('/learn/summary', async (req, res) => {
  try {
    const summary = await learner.getSummary();

    res.json({
      success: true,
      summary
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to generate summary',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/learn/reliable
 * Get high-confidence patterns
 */
router.get('/learn/reliable', async (req, res) => {
  try {
    const minConfidence = parseFloat(req.query.minConfidence) || 0.8;
    const patterns = await learner.getReliablePatterns(minConfidence);

    res.json({
      success: true,
      patterns,
      count: patterns.length,
      minConfidence
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve reliable patterns',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/learn/problematic
 * Get problematic patterns
 */
router.get('/learn/problematic', async (req, res) => {
  try {
    const maxSuccessRate = parseFloat(req.query.maxSuccessRate) || 0.5;
    const patterns = await learner.getProblematicPatterns(maxSuccessRate);

    res.json({
      success: true,
      patterns,
      count: patterns.length,
      maxSuccessRate
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve problematic patterns',
      message: err.message
    });
  }
});

/**
 * POST /api/intelligence/suggest
 * Get intelligent suggestions
 */
router.post('/suggest', async (req, res) => {
  try {
    const context = req.body.context || {};
    const suggestions = await suggester.getSuggestions(context);

    res.json({
      success: true,
      suggestions
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to generate suggestions',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/suggest/service/:service
 * Get suggestions for a specific service
 */
router.get('/suggest/service/:service', async (req, res) => {
  try {
    const { service } = req.params;
    const suggestions = await suggester.getServiceSuggestions(service);

    res.json({
      success: true,
      service,
      suggestions,
      count: suggestions.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to generate service suggestions',
      message: err.message
    });
  }
});

/**
 * POST /api/intelligence/execution
 * Record command execution
 */
router.post('/execution', async (req, res) => {
  try {
    const {
      commandId,
      command,
      status,
      startTime,
      endTime,
      durationMs,
      output,
      error,
      metadata
    } = req.body;

    if (!command || !status) {
      return res.status(400).json({ error: 'Command and status required' });
    }

    const executionId = await recordExecution({
      id: uuidv4(),
      commandId: commandId || uuidv4(),
      command,
      status,
      startTime: startTime || new Date().toISOString(),
      endTime: endTime || new Date().toISOString(),
      durationMs: durationMs || 0,
      output,
      error,
      metadata
    });

    // Learn from execution
    if (status === 'success' || status === 'error') {
      await learner.learnFromExecution({
        id: executionId,
        command,
        status,
        durationMs,
        error,
        metadata
      });
    }

    res.json({
      success: true,
      executionId
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to record execution',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/execution/history
 * Get execution history
 */
router.get('/execution/history', async (req, res) => {
  try {
    const filters = {
      limit: parseInt(req.query.limit) || 100,
      status: req.query.status,
      commandId: req.query.commandId
    };

    const history = await getExecutionHistory(filters);

    res.json({
      success: true,
      history,
      count: history.length
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to retrieve execution history',
      message: err.message
    });
  }
});

/**
 * GET /api/intelligence/health
 * Health check for intelligence layer
 */
router.get('/health', async (req, res) => {
  try {
    const summary = await learner.getSummary();
    const patterns = await diagnostician.getCommonPatterns(5);

    res.json({
      success: true,
      status: 'healthy',
      components: {
        diagnostician: 'ready',
        repairAgent: 'ready',
        learner: 'ready',
        suggester: 'ready'
      },
      learningStatus: {
        totalPatterns: summary.totalPatterns,
        averageSuccessRate: (summary.averageSuccessRate * 100).toFixed(1) + '%'
      },
      commonErrors: patterns.slice(0, 3).map(p => p.error_type)
    });
  } catch (err) {
    res.status(500).json({
      status: 'unhealthy',
      error: err.message
    });
  }
});

export default router;
