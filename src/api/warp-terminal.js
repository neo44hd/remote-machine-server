import express from 'express';
import Logger from '../utils/logger.js';

const router = express.Router();
const logger = new Logger('WarpTerminalAPI');

/**
 * Initialize Warp API routes
 * @param {WarpClient} warpClient
 * @param {TerminalManager} terminalManager
 */
export function initializeWarpRoutes(warpClient, terminalManager) {
  /**
   * GET /warp/status
   * Get Warp status and configuration
   */
  router.get('/status', async (req, res) => {
    try {
      const status = await warpClient.getStatus();
      
      res.json({
        success: true,
        status,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Failed to get status:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * POST /warp/command
   * Execute a Warp command (non-streaming)
   * Body: { cmd: string, timeout?: number }
   */
  router.post('/command', async (req, res) => {
    try {
      const { cmd, timeout } = req.body;

      if (!cmd) {
        return res.status(400).json({
          success: false,
          error: 'Command (cmd) is required',
        });
      }

      logger.info(`Executing command: ${cmd}`);

      const result = await warpClient.executeCommand(cmd, { timeout });

      res.json({
        success: result.success,
        result: {
          executionId: result.executionId,
          command: result.command,
          status: result.status,
          stdout: result.stdout,
          stderr: result.stderr,
          duration: result.duration,
          timestamp: result.timestamp,
          error: result.error || null,
        },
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
   * GET /warp/agents
   * List active Warp agents
   */
  router.get('/agents', async (req, res) => {
    try {
      const agents = await warpClient.listAgents();

      res.json({
        success: true,
        agents,
        count: agents.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Failed to list agents:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * POST /warp/agents/run
   * Run a cloud agent
   * Body: { prompt: string, agentName?: string, agentType?: string }
   */
  router.post('/agents/run', async (req, res) => {
    try {
      const { prompt, agentName, agentType } = req.body;

      if (!prompt) {
        return res.status(400).json({
          success: false,
          error: 'Prompt is required',
        });
      }

      logger.info(`Running cloud agent with prompt: ${prompt.substring(0, 50)}...`);

      const agentInfo = await warpClient.runCloudAgent(prompt, {
        agentName,
        agentType,
      });

      res.json({
        success: true,
        agent: agentInfo,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Cloud agent execution failed:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /warp/history
   * Get command history
   * Query: executionId?, command?, status?, limit?, offset?
   */
  router.get('/history', (req, res) => {
    try {
      const { executionId, command, status, limit, offset } = req.query;

      const filters = {
        executionId,
        command,
        status,
        limit: limit ? parseInt(limit, 10) : 50,
        offset: offset ? parseInt(offset, 10) : 0,
      };

      const history = warpClient.getHistory(filters);

      res.json({
        success: true,
        history,
        count: history.length,
        filters,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('History error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * DELETE /warp/history
   * Clear command history
   */
  router.delete('/history', (req, res) => {
    try {
      warpClient.clearHistory();

      res.json({
        success: true,
        message: 'Command history cleared',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Clear history error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * POST /warp/terminal/session
   * Create a new terminal session
   */
  router.post('/terminal/session', (req, res) => {
    try {
      const sessionId = terminalManager.createSession();

      res.json({
        success: true,
        sessionId,
        message: `Terminal session created: ${sessionId}`,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Session creation error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /warp/terminal/sessions
   * List all active terminal sessions
   */
  router.get('/terminal/sessions', (req, res) => {
    try {
      const sessions = terminalManager.listSessions();
      const stats = terminalManager.getStats();

      res.json({
        success: true,
        sessions,
        stats,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('List sessions error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /warp/terminal/sessions/:sessionId
   * Get session info
   */
  router.get('/terminal/sessions/:sessionId', (req, res) => {
    try {
      const { sessionId } = req.params;
      const session = terminalManager.getSession(sessionId);

      if (!session) {
        return res.status(404).json({
          success: false,
          error: `Session not found: ${sessionId}`,
        });
      }

      res.json({
        success: true,
        session: session.getInfo(),
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Get session error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * DELETE /warp/terminal/sessions/:sessionId
   * Close a terminal session
   */
  router.delete('/terminal/sessions/:sessionId', (req, res) => {
    try {
      const { sessionId } = req.params;
      terminalManager.closeSession(sessionId);

      res.json({
        success: true,
        message: `Session closed: ${sessionId}`,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Close session error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /warp/terminal/sessions/:sessionId/history
   * Get terminal session history
   */
  router.get('/terminal/sessions/:sessionId/history', (req, res) => {
    try {
      const { sessionId } = req.params;
      const history = terminalManager.getSessionHistory(sessionId);

      if (!history) {
        return res.status(404).json({
          success: false,
          error: `Session not found: ${sessionId}`,
        });
      }

      res.json({
        success: true,
        history,
        count: history.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Session history error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * DELETE /warp/terminal/sessions/:sessionId/history
   * Clear session history
   */
  router.delete('/terminal/sessions/:sessionId/history', (req, res) => {
    try {
      const { sessionId } = req.params;
      terminalManager.clearSessionHistory(sessionId);

      res.json({
        success: true,
        message: `Session history cleared: ${sessionId}`,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Clear session history error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /warp/terminal/history
   * Get global terminal history (persisted across sessions)
   * Query: sessionId?, command?, status?, limit?, offset?
   */
  router.get('/terminal/history', (req, res) => {
    try {
      const { sessionId, command, status, limit, offset } = req.query;

      const filters = {
        sessionId,
        command,
        status,
        limit: limit ? parseInt(limit, 10) : 100,
        offset: offset ? parseInt(offset, 10) : 0,
      };

      const history = terminalManager.getGlobalHistory(filters);

      res.json({
        success: true,
        history,
        count: history.length,
        filters,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Terminal history error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  return router;
}

export default router;
