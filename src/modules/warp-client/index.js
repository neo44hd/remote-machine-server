import { spawn } from 'child_process';
import { promisify } from 'util';
import { exec } from 'child_process';
import Logger from '../../utils/logger.js';
import config from '../../utils/config.js';

const execAsync = promisify(exec);
const logger = new Logger('WarpClient');

/**
 * WarpClient - Wrapper for Warp CLI
 * Manages Warp command execution, terminal streaming, and agent operations
 */
export class WarpClient {
  constructor(options = {}) {
    this.warpCliPath = options.warpCliPath || process.env.WARP_CLI_PATH || '/usr/local/bin/warp';
    this.apiKey = options.apiKey || process.env.WARP_API_KEY;
    this.maxCommandTimeout = options.maxCommandTimeout || 30000;
    this.commandHistory = [];
    this.maxHistorySize = options.maxHistorySize || 1000;
    this.agents = new Map();
  }

  /**
   * Execute a Warp CLI command
   * @param {string} command - Command to execute (e.g., 'warp --version')
   * @param {object} options - Execution options
   * @returns {Promise<object>} - Command result
   */
  async executeCommand(command, options = {}) {
    const startTime = Date.now();
    const executionId = this._generateId();

    try {
      logger.info(`Executing Warp command: ${command}`);

      // Add API key if available
      const env = {
        ...process.env,
        ...(this.apiKey && { WARP_API_KEY: this.apiKey }),
      };

      const { stdout, stderr } = await execAsync(command, {
        timeout: options.timeout || this.maxCommandTimeout,
        env,
        maxBuffer: 1024 * 1024 * 10, // 10MB buffer
      });

      const result = {
        success: true,
        executionId,
        command,
        status: 'completed',
        stdout,
        stderr,
        duration: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };

      this._addToHistory(executionId, command, result);
      logger.info(`Command executed successfully: ${executionId}`);

      return result;
    } catch (error) {
      const result = {
        success: false,
        executionId,
        command,
        status: 'failed',
        error: error.message,
        stdout: error.stdout || '',
        stderr: error.stderr || '',
        duration: Date.now() - startTime,
        timestamp: new Date().toISOString(),
      };

      this._addToHistory(executionId, command, result);
      logger.error(`Command failed: ${executionId}`, error.message);

      return result;
    }
  }

  /**
   * Stream a Warp CLI command output in real-time
   * @param {string} command - Command to stream
   * @param {function} onData - Callback for data chunks
   * @param {function} onError - Callback for errors
   * @param {object} options - Stream options
   * @returns {Promise<object>} - Streaming result
   */
  async streamTerminal(command, onData, onError, options = {}) {
    const executionId = this._generateId();
    const startTime = Date.now();

    return new Promise((resolve, reject) => {
      try {
        logger.info(`Streaming Warp command: ${command}`);

        // Prepare environment
        const env = {
          ...process.env,
          ...(this.apiKey && { WARP_API_KEY: this.apiKey }),
          TERM: 'xterm-256color',
        };

        // Parse command
        const [cmd, ...args] = command.split(' ');

        // Spawn child process
        const child = spawn(cmd, args, {
          env,
          stdio: ['pipe', 'pipe', 'pipe'],
          timeout: options.timeout || this.maxCommandTimeout,
        });

        let stdout = '';
        let stderr = '';
        let exitCode = null;

        // Handle stdout
        child.stdout.on('data', (data) => {
          const chunk = data.toString();
          stdout += chunk;
          if (onData) onData({ type: 'stdout', data: chunk });
        });

        // Handle stderr
        child.stderr.on('data', (data) => {
          const chunk = data.toString();
          stderr += chunk;
          if (onData) onData({ type: 'stderr', data: chunk });
        });

        // Handle process exit
        child.on('exit', (code) => {
          exitCode = code;
        });

        // Handle process close (all streams closed)
        child.on('close', (code) => {
          const result = {
            success: code === 0,
            executionId,
            command,
            status: code === 0 ? 'completed' : 'failed',
            exitCode: code,
            stdout,
            stderr,
            duration: Date.now() - startTime,
            timestamp: new Date().toISOString(),
          };

          this._addToHistory(executionId, command, result);
          resolve(result);
        });

        // Handle errors
        child.on('error', (error) => {
          if (onError) onError({ type: 'error', error: error.message });
          
          const result = {
            success: false,
            executionId,
            command,
            status: 'error',
            error: error.message,
            stdout,
            stderr,
            duration: Date.now() - startTime,
            timestamp: new Date().toISOString(),
          };

          this._addToHistory(executionId, command, result);
          reject(error);
        });

        // Store reference for potential termination
        this.agents.set(executionId, { process: child, command });
      } catch (error) {
        if (onError) onError({ type: 'error', error: error.message });
        reject(error);
      }
    });
  }

  /**
   * Get Warp status and configuration
   * @returns {Promise<object>} - Status information
   */
  async getStatus() {
    try {
      const versionResult = await this.executeCommand('warp --version');
      
      const status = {
        version: this._parseVersion(versionResult.stdout),
        apiKeyConfigured: !!this.apiKey,
        cliPath: this.warpCliPath,
        agentCount: this.agents.size,
        uptime: Date.now(),
        timestamp: new Date().toISOString(),
      };

      // Try to get agent list if API key is available
      if (this.apiKey) {
        try {
          const agentsResult = await this.executeCommand('warp /agents list');
          status.agents = this._parseAgentList(agentsResult.stdout);
        } catch (error) {
          status.agents = [];
          logger.warn('Could not fetch agent list:', error.message);
        }
      }

      return status;
    } catch (error) {
      logger.error('Failed to get status:', error.message);
      throw error;
    }
  }

  /**
   * List active Warp agents
   * @returns {Promise<array>} - List of agents
   */
  async listAgents() {
    try {
      if (!this.apiKey) {
        logger.warn('No API key configured, cannot list agents');
        return [];
      }

      const result = await this.executeCommand('warp /agents list');
      
      if (result.success) {
        return this._parseAgentList(result.stdout);
      }

      return [];
    } catch (error) {
      logger.error('Failed to list agents:', error.message);
      return [];
    }
  }

  /**
   * Run a cloud agent with a prompt
   * @param {string} prompt - Prompt for the agent
   * @param {object} options - Agent options
   * @returns {Promise<object>} - Agent execution result
   */
  async runCloudAgent(prompt, options = {}) {
    try {
      if (!this.apiKey) {
        throw new Error('API key required to run cloud agents');
      }

      const agentName = options.agentName || `agent-${this._generateId().slice(0, 8)}`;
      const agentType = options.agentType || 'claude';

      // Build command: warp /cloud-agent "prompt text"
      const command = `warp /cloud-agent "${prompt.replace(/"/g, '\\"')}"`;
      
      logger.info(`Running cloud agent: ${agentName}`);

      const result = await this.executeCommand(command);

      if (result.success) {
        const agentInfo = {
          id: this._generateId(),
          name: agentName,
          type: agentType,
          prompt,
          status: 'running',
          createdAt: new Date().toISOString(),
          result,
        };

        this.agents.set(agentInfo.id, agentInfo);
        logger.info(`Cloud agent created: ${agentInfo.id}`);

        return agentInfo;
      }

      throw new Error(`Failed to create cloud agent: ${result.error}`);
    } catch (error) {
      logger.error('Cloud agent execution failed:', error.message);
      throw error;
    }
  }

  /**
   * Get command history
   * @param {object} filters - History filters
   * @returns {array} - Filtered command history
   */
  getHistory(filters = {}) {
    let history = this.commandHistory;

    if (filters.executionId) {
      history = history.filter(h => h.executionId === filters.executionId);
    }

    if (filters.command) {
      history = history.filter(h => h.command.includes(filters.command));
    }

    if (filters.status) {
      history = history.filter(h => h.status === filters.status);
    }

    // Apply limit and offset
    const limit = filters.limit || 50;
    const offset = filters.offset || 0;

    return history.slice(offset, offset + limit);
  }

  /**
   * Clear command history
   */
  clearHistory() {
    this.commandHistory = [];
    logger.info('Command history cleared');
  }

  /**
   * Terminate a running agent/process
   * @param {string} executionId - Execution ID to terminate
   * @returns {Promise<boolean>} - Success status
   */
  async terminateAgent(executionId) {
    try {
      const agent = this.agents.get(executionId);
      
      if (!agent) {
        logger.warn(`Agent not found: ${executionId}`);
        return false;
      }

      if (agent.process) {
        agent.process.kill('SIGTERM');
        logger.info(`Terminated agent: ${executionId}`);
      }

      this.agents.delete(executionId);
      return true;
    } catch (error) {
      logger.error(`Failed to terminate agent: ${executionId}`, error.message);
      return false;
    }
  }

  // ============= PRIVATE METHODS =============

  /**
   * Generate a unique ID
   * @returns {string}
   */
  _generateId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Add command to history
   * @private
   */
  _addToHistory(executionId, command, result) {
    this.commandHistory.push({
      executionId,
      command,
      status: result.status,
      success: result.success,
      timestamp: result.timestamp,
    });

    // Keep history size under limit
    if (this.commandHistory.length > this.maxHistorySize) {
      this.commandHistory = this.commandHistory.slice(-this.maxHistorySize);
    }
  }

  /**
   * Parse Warp version from output
   * @private
   */
  _parseVersion(stdout) {
    const match = stdout.match(/warp version (.+?)(?:\n|$)/i);
    return match ? match[1] : 'unknown';
  }

  /**
   * Parse agent list from Warp output
   * @private
   */
  _parseAgentList(stdout) {
    try {
      // Try to parse as JSON first
      if (stdout.trim().startsWith('[') || stdout.trim().startsWith('{')) {
        return JSON.parse(stdout);
      }

      // Otherwise, return as lines
      return stdout.split('\n').filter(line => line.trim());
    } catch (error) {
      logger.warn('Failed to parse agent list:', error.message);
      return [];
    }
  }
}

export default WarpClient;
