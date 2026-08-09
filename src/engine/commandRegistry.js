import fs from 'fs/promises';
import path from 'path';
import yaml from 'js-yaml';
import { EventEmitter } from 'events';

/**
 * CommandRegistry - Central registry for all executable commands
 * Loads commands from YAML config and manages execution
 */
export class CommandRegistry extends EventEmitter {
  constructor(configPath = './config') {
    super();
    this.commands = new Map();
    this.configPath = configPath;
    this.services = new Map();
    this.healingPatterns = new Map();
    this.validators = new Map();
    this.executors = new Map();
  }

  /**
   * Initialize registry by loading config files
   */
  async initialize() {
    try {
      // Load services config
      const servicesConfig = await this.loadYamlFile('services.yaml');
      if (servicesConfig.services) {
        Object.entries(servicesConfig.services).forEach(([key, config]) => {
          this.services.set(key, config);
        });
      }
      if (servicesConfig.global) {
        this.globalConfig = servicesConfig.global;
      }

      // Load commands config
      const commandsConfig = await this.loadYamlFile('commands.yaml');
      if (commandsConfig.commands) {
        Object.entries(commandsConfig.commands).forEach(([key, cmdDef]) => {
          this.registerCommand(key, cmdDef);
        });
      }

      // Load healing patterns
      if (commandsConfig.healingPatterns) {
        Object.entries(commandsConfig.healingPatterns).forEach(([key, pattern]) => {
          this.healingPatterns.set(key, pattern);
        });
      }

      // Register default validators
      this.registerDefaultValidators();

      // Register default executors
      this.registerDefaultExecutors();

      this.emit('initialized', {
        commands: this.commands.size,
        services: this.services.size,
        patterns: this.healingPatterns.size,
      });
    } catch (error) {
      this.emit('error', { stage: 'initialization', error });
      throw error;
    }
  }

  /**
   * Load YAML configuration file
   */
  async loadYamlFile(filename) {
    try {
      const filePath = path.join(this.configPath, filename);
      const content = await fs.readFile(filePath, 'utf8');
      return yaml.load(content) || {};
    } catch (error) {
      console.error(`Failed to load ${filename}:`, error.message);
      return {};
    }
  }

  /**
   * Register a command in the registry
   */
  registerCommand(id, definition) {
    const command = {
      id,
      ...definition,
      registered: new Date(),
    };
    this.commands.set(id, command);
    this.emit('command:registered', { commandId: id });
  }

  /**
   * Register a custom executor
   */
  registerExecutor(type, executorFn) {
    this.executors.set(type, executorFn);
    this.emit('executor:registered', { type });
  }

  /**
   * Register a custom validator
   */
  registerValidator(name, validatorFn) {
    this.validators.set(name, validatorFn);
  }

  /**
   * Register default validators
   */
  registerDefaultValidators() {
    this.registerValidator('lmstudio_online', async (context) => {
      try {
        const response = await fetch('http://localhost:1234/api/health', {
          timeout: 3000,
        });
        return response.ok;
      } catch {
        return false;
      }
    });

    this.registerValidator('ollama_online', async (context) => {
      try {
        const response = await fetch('http://localhost:11434/api/tags', {
          timeout: 3000,
        });
        return response.ok;
      } catch {
        return false;
      }
    });

    this.registerValidator('memory_available', async (context) => {
      const os = await import('os');
      const freeMem = os.freemem();
      const totalMem = os.totalmem();
      const percentFree = (freeMem / totalMem) * 100;
      return percentFree > 20; // At least 20% free
    });

    this.registerValidator('disk_space_available', async (context) => {
      // Placeholder - would implement disk space check
      return true;
    });

    this.registerValidator('searxng_online', async (context) => {
      try {
        const response = await fetch('http://localhost:8888/', {
          timeout: 3000,
        });
        return response.ok;
      } catch {
        return false;
      }
    });

    this.registerValidator('qdrant_online', async (context) => {
      try {
        const response = await fetch('http://localhost:6333/health', {
          timeout: 3000,
        });
        return response.ok;
      } catch {
        return false;
      }
    });

    this.registerValidator('n8n_online', async (context) => {
      try {
        const response = await fetch('http://localhost:5678/api/health', {
          timeout: 3000,
        });
        return response.ok;
      } catch {
        return false;
      }
    });

    this.registerValidator('github_token_configured', async (context) => {
      return !!process.env.GITHUB_TOKEN;
    });

    this.registerValidator('cloudflare_configured', async (context) => {
      const hasToken = !!process.env.CF_API_TOKEN;
      const hasZoneId = !!process.env.CF_ZONE_ID;
      const hasAccountId = !!process.env.CF_ACCOUNT_ID;
      return hasToken && hasZoneId && hasAccountId;
    });

    this.registerValidator('model_loaded', async (context) => {
      try {
        const response = await fetch('http://localhost:1234/api/status', {
          timeout: 3000,
        });
        const data = await response.json();
        return data.modelLoaded === true;
      } catch {
        return false;
      }
    });
  }

  /**
   * Register default executors
   */
  registerDefaultExecutors() {
    this.registerExecutor('http', async (command, params, context) => {
      return this.executeHttpCommand(command, params, context);
    });

    this.registerExecutor('file', async (command, params, context) => {
      return this.executeFileCommand(command, params, context);
    });

    this.registerExecutor('composite', async (command, params, context) => {
      return this.executeCompositeCommand(command, params, context);
    });

    this.registerExecutor('shell', async (command, params, context) => {
      return this.executeShellCommand(command, params, context);
    });
  }

  /**
   * Execute an HTTP command
   */
  async executeHttpCommand(command, params, context) {
    const config = command.httpConfig;
    const url = this.interpolateString(config.url, params);
    const method = config.method || 'GET';

    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...this.interpolateObject(config.headers || {}, params),
      },
      timeout: command.timeout || this.globalConfig?.timeout || 10000,
    };

    if (config.body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      options.body = JSON.stringify(this.interpolateObject(config.body, params));
    }

    if (config.params) {
      const queryParams = new URLSearchParams(
        this.interpolateObject(config.params, params)
      );
      const urlObj = new URL(url);
      urlObj.search = queryParams.toString();
      return fetch(urlObj.toString(), options);
    }

    return fetch(url, options);
  }

  /**
   * Execute a file-based command
   */
  async executeFileCommand(command, params, context) {
    const config = command.fileConfig;
    const action = config.action;

    if (action === 'create') {
      return this.createFile(command, params, config);
    } else if (action === 'search') {
      return this.searchFiles(command, params, config);
    }

    throw new Error(`Unknown file action: ${action}`);
  }

  /**
   * Execute a composite command (multiple steps)
   */
  async executeCompositeCommand(command, params, context) {
    const results = [];
    for (const stepId of command.steps) {
      const stepCommand = this.commands.get(stepId);
      if (!stepCommand) {
        throw new Error(`Step command not found: ${stepId}`);
      }
      const result = await this.execute(stepId, params, context);
      results.push({
        stepId,
        result,
        success: true,
      });
    }
    return {
      steps: results,
      success: results.every((r) => r.success),
    };
  }

  /**
   * Execute a shell command
   */
  async executeShellCommand(command, params, context) {
    const { execSync } = await import('child_process');
    const cmdString = this.interpolateString(command.command, params);
    try {
      const output = execSync(cmdString, {
        timeout: command.timeout || this.globalConfig?.timeout || 10000,
      }).toString();
      return { output, success: true };
    } catch (error) {
      return { error: error.message, success: false };
    }
  }

  /**
   * Create a file (for Obsidian notes, etc)
   */
  async createFile(command, params, config) {
    const basePath = config.basePath.replace('~', process.env.HOME);
    const filename = this.interpolateString(config.filename, params);
    const filePath = path.join(basePath, filename);

    // Ensure directory exists
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });

    // Create frontmatter
    const variables = this.interpolateObject(config.variables || {}, params);
    const frontmatter = { ...config.frontmatter, ...variables };
    const content = this.buildFileContent(frontmatter, config.body, variables);

    await fs.writeFile(filePath, content, 'utf8');
    return { filePath, success: true };
  }

  /**
   * Search files (for Obsidian, etc)
   */
  async searchFiles(command, params, config) {
    const basePath = config.basePath.replace('~', process.env.HOME);
    const query = this.interpolateString(config.query, params);

    // Simple file search implementation
    const files = await this.searchDirectory(basePath, query);
    return { files, query, success: true };
  }

  /**
   * Recursively search directory for files matching query
   */
  async searchDirectory(dir, query) {
    const results = [];
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          results.push(...(await this.searchDirectory(fullPath, query)));
        } else if (entry.name.includes(query)) {
          results.push(fullPath);
        }
      }
    } catch (error) {
      console.error(`Error searching ${dir}:`, error.message);
    }
    return results;
  }

  /**
   * Build file content with frontmatter and body
   */
  buildFileContent(frontmatter, bodyTemplate, variables) {
    let content = '---\n';
    Object.entries(frontmatter).forEach(([key, value]) => {
      if (typeof value === 'string') {
        content += `${key}: "${value}"\n`;
      } else {
        content += `${key}: ${JSON.stringify(value)}\n`;
      }
    });
    content += '---\n\n';
    content += this.interpolateString(bodyTemplate || '', variables);
    return content;
  }

  /**
   * Run validators for a command
   */
  async validateCommand(commandId, context) {
    const command = this.commands.get(commandId);
    if (!command || !command.validators) {
      return { valid: true, errors: [] };
    }

    const errors = [];
    for (const validatorName of command.validators) {
      const validator = this.validators.get(validatorName);
      if (!validator) {
        console.warn(`Validator not found: ${validatorName}`);
        continue;
      }
      try {
        const valid = await validator(context);
        if (!valid) {
          errors.push(validatorName);
        }
      } catch (error) {
        console.error(`Validator error (${validatorName}):`, error);
        errors.push(validatorName);
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Execute a command
   */
  async execute(commandId, params = {}, context = {}) {
    const command = this.commands.get(commandId);
    if (!command) {
      throw new Error(`Command not found: ${commandId}`);
    }

    const startTime = Date.now();
    const executionId = `${commandId}_${Date.now()}`;

    try {
      // Validate command
      const validation = await this.validateCommand(commandId, context);
      if (!validation.valid) {
        const error = new Error(
          `Command validation failed: ${validation.errors.join(', ')}`
        );
        this.emit('command:failed', {
          commandId,
          executionId,
          error: error.message,
          validators: validation.errors,
          duration: Date.now() - startTime,
        });
        return {
          success: false,
          error: error.message,
          validators: validation.errors,
        };
      }

      // Get executor
      const executor = this.executors.get(command.executor);
      if (!executor) {
        throw new Error(`Executor not found: ${command.executor}`);
      }

      // Execute command
      const result = await executor(command, params, context);

      const duration = Date.now() - startTime;
      this.emit('command:executed', {
        commandId,
        executionId,
        duration,
        success: true,
      });

      // Run success handlers
      if (command.onSuccess) {
        for (const handler of command.onSuccess) {
          await this.runHandler(handler, {
            command,
            result,
            params,
            commandId,
            executionId,
          });
        }
      }

    const execution = {
        success: true,
        result,
        executionId,
        commandId,
        duration,
        status: 'success',
        output: typeof result === 'string' ? result : JSON.stringify(result),
        timestamp: new Date().toISOString(),
      };
      this._recordExecution(execution);
      return execution;
    } catch (error) {
      const duration = Date.now() - startTime;

      this.emit('command:failed', {
        commandId,
        executionId,
        error: error.message,
        duration,
      });

      // Run failure handlers
      if (command.onFailure) {
        for (const handler of command.onFailure) {
          await this.runHandler(handler, {
            command,
            error,
            params,
            commandId,
            executionId,
          });
        }
      }

    const execution = {
        success: false,
        error: error.message,
        executionId,
        commandId,
        duration,
        status: 'error',
        timestamp: new Date().toISOString(),
      };
      this._recordExecution(execution);
      return execution;
    }
  }

  /**
   * Run a handler (log, auto-repair, etc)
   */
  async runHandler(handlerName, context) {
    // Implement handler logic
    if (handlerName === 'log_to_obsidian') {
      this.emit('handler:log_to_obsidian', context);
    } else if (handlerName === 'update_dashboard_state') {
      this.emit('handler:update_dashboard_state', context);
    } else if (handlerName === 'diagnose_error') {
      this.emit('handler:diagnose_error', context);
    } else if (handlerName === 'attempt_auto_repair') {
      this.emit('handler:attempt_auto_repair', context);
    } else if (handlerName === 'document_failure') {
      this.emit('handler:document_failure', context);
    }
  }

  /**
   * Interpolate template strings with parameters
   */
  interpolateString(template, params) {
    let result = template;
    Object.entries(params).forEach(([key, value]) => {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      result = result.replace(regex, value);
    });

    // Replace environment variables
    Object.entries(process.env).forEach(([key, value]) => {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      result = result.replace(regex, value || '');
    });

    return result;
  }

  /**
   * Interpolate object values with parameters
   */
  interpolateObject(obj, params) {
    const result = {};
    Object.entries(obj).forEach(([key, value]) => {
      if (typeof value === 'string') {
        result[key] = this.interpolateString(value, params);
      } else if (typeof value === 'object' && value !== null) {
        result[key] = this.interpolateObject(value, params);
      } else {
        result[key] = value;
      }
    });
    return result;
  }

  /**
   * Get all commands
   */
  getCommands(filter = {}) {
    let commands = Array.from(this.commands.values());

    if (filter.category) {
      commands = commands.filter((c) => c.category === filter.category);
    }
    if (filter.service) {
      commands = commands.filter((c) => c.service === filter.service);
    }

    return commands;
  }

  /**
   * Get all commands as a Map/object keyed by id
   */
  getAllCommands() {
    return Object.fromEntries(this.commands);
  }

  /**
   * Get commands filtered by service
   */
  getCommandsByService(serviceName) {
    const result = {};
    for (const [id, cmd] of this.commands) {
      if (cmd.service === serviceName) {
        result[id] = cmd;
      }
    }
    return result;
  }

  /**
   * Get commands filtered by category
   */
  getCommandsByCategory(category) {
    const result = {};
    for (const [id, cmd] of this.commands) {
      if (cmd.category === category) {
        result[id] = cmd;
      }
    }
    return result;
  }

  /**
   * Get execution statistics
   */
  getStatistics() {
    const history = this._executionHistory || [];
    const total = history.length;
    const success = history.filter(e => e.status === 'success').length;
    const errors = history.filter(e => e.status === 'error').length;
    const avgDuration = total > 0
      ? Math.round(history.reduce((sum, e) => sum + (e.duration || 0), 0) / total)
      : 0;

    const byService = {};
    const byCategory = {};
    for (const entry of history) {
      const cmd = this.commands.get(entry.commandId);
      const svc = cmd?.service || 'unknown';
      const cat = cmd?.category || 'unknown';
      byService[svc] = (byService[svc] || 0) + 1;
      byCategory[cat] = (byCategory[cat] || 0) + 1;
    }

    return {
      totalCommands: this.commands.size,
      totalExecutions: total,
      successCount: success,
      errorCount: errors,
      averageDuration: avgDuration,
      byService,
      byCategory,
    };
  }

  /**
   * Get execution history
   */
  getHistory(filters = {}) {
    let history = this._executionHistory || [];

    if (filters.commandId) {
      history = history.filter(e => e.commandId === filters.commandId);
    }
    if (filters.status) {
      history = history.filter(e => e.status === filters.status);
    }

    const limit = filters.limit || 50;
    const offset = filters.offset || 0;
    return history.slice(offset, offset + limit);
  }

  /**
   * Get command details
   */
  getCommand(id) {
    return this.commands.get(id);
  }

  /**
   * Get service details
   */
  getService(id) {
    return this.services.get(id);
  }

  /**
   * Get all services
   */
  getServices() {
    return Array.from(this.services.values());
  }

  /**
   * Record execution to history
   */
  _recordExecution(execution) {
    if (!this._executionHistory) {
      this._executionHistory = [];
    }
    this._executionHistory.unshift(execution);
    // Cap at 1000 entries
    if (this._executionHistory.length > 1000) {
      this._executionHistory = this._executionHistory.slice(0, 1000);
    }
  }
}

// Module-level singleton — shared by all API routers
let _singleton = null;
export async function getRegistry() {
  if (!_singleton) {
    _singleton = new CommandRegistry('./config');
    await _singleton.initialize();
  }
  return _singleton;
}

export default CommandRegistry;
