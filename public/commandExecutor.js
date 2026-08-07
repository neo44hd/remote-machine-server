/**
 * Command Executor - Handles API communication for command execution
 * Bridge between frontend and backend command registry
 */

class CommandExecutor {
  constructor() {
    this.baseUrl = '';
    this.commandRegistry = null;
    this.isInitialized = false;
  }

  /**
   * Initialize executor
   */
  async init() {
    try {
      await this.loadRegistry();
      this.isInitialized = true;
    } catch (error) {
      console.error('Failed to initialize command executor:', error);
    }
  }

  /**
   * Load command registry from backend
   */
  async loadRegistry() {
    const response = await fetch(`${this.baseUrl}/api/commands`);
    if (!response.ok) {
      throw new Error('Failed to load command registry');
    }
    this.commandRegistry = await response.json();
  }

  /**
   * Execute command via API
   */
  async execute(commandId, params = {}) {
    try {
      const response = await fetch(`${this.baseUrl}/api/command/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          commandId,
          params,
          timestamp: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || `Command execution failed: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Command execution error (${commandId}):`, error);
      throw error;
    }
  }

  /**
   * Get command details
   */
  getCommand(commandId) {
    if (!this.commandRegistry) return null;
    return this.commandRegistry.commands?.find((c) => c.id === commandId) || null;
  }

  /**
   * Get all commands
   */
  getCommands(filter = {}) {
    if (!this.commandRegistry) return [];
    let commands = this.commandRegistry.commands || [];

    if (filter.category) {
      commands = commands.filter((c) => c.category === filter.category);
    }
    if (filter.service) {
      commands = commands.filter((c) => c.service === filter.service);
    }

    return commands;
  }

  /**
   * Get command execution history
   */
  async getHistory(limit = 20) {
    try {
      const response = await fetch(`${this.baseUrl}/api/command/history?limit=${limit}`);
      return await response.json();
    } catch (error) {
      console.error('Failed to fetch command history:', error);
      return [];
    }
  }

  /**
   * Get command suggestions
   */
  async getSuggestions() {
    try {
      const response = await fetch(`${this.baseUrl}/api/command/suggestions`);
      return await response.json();
    } catch (error) {
      console.error('Failed to fetch suggestions:', error);
      return [];
    }
  }

  /**
   * Validate command
   */
  async validate(commandId) {
    try {
      const response = await fetch(`${this.baseUrl}/api/command/validate/${commandId}`);
      return await response.json();
    } catch (error) {
      console.error('Failed to validate command:', error);
      return { valid: false, errors: [error.message] };
    }
  }
}

// Initialize executor
const executor = new CommandExecutor();
executor.init().catch(console.error);

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CommandExecutor;
}
