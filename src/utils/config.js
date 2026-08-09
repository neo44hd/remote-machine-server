import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import yaml from 'js-yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env file
dotenv.config({ path: path.join(__dirname, '../../.env') });

class ConfigManager {
  constructor() {
    this.env = process.env.NODE_ENV || 'development';
    this.port = parseInt(process.env.PORT || '3333', 10);
    this.host = process.env.HOST || 'localhost';
    this.logLevel = process.env.LOG_LEVEL || 'INFO';
    
    // Services configuration
    this.services = {};
    this.commands = {};
    
    this._loadYamlConfigs();
  }

  _loadYamlConfigs() {
    try {
      // Load services config
      const servicesPath = path.join(__dirname, '../../config/services.yaml');
      if (fs.existsSync(servicesPath)) {
        const raw = yaml.load(fs.readFileSync(servicesPath, 'utf8')) || {};
        this.services = raw.services || raw;
      }

      // Load commands config
      const commandsPath = path.join(__dirname, '../../config/commands.yaml');
      if (fs.existsSync(commandsPath)) {
        const raw = yaml.load(fs.readFileSync(commandsPath, 'utf8')) || {};
        this.commands = raw.commands || raw;
      }
    } catch (err) {
      console.warn('Warning: Could not load YAML configs:', err.message);
    }
  }

  /**
   * Get service configuration
   * @param {string} serviceName - Service name (e.g., 'lmstudio', 'ollama')
   * @returns {object} Service configuration
   */
  getService(serviceName) {
    return this.services[serviceName] || null;
  }

  /**
   * Get all service configurations
   * @returns {object} All services
   */
  getAllServices() {
    return this.services;
  }

  /**
   * Get command configuration
   * @param {string} commandId - Command ID
   * @returns {object} Command configuration
   */
  getCommand(commandId) {
    return this.commands[commandId] || null;
  }

  /**
   * Get all commands
   * @returns {object} All commands
   */
  getAllCommands() {
    return this.commands;
  }

  /**
   * Get configuration value with environment override
   * @param {string} key - Config key (e.g., 'PORT', 'LOG_LEVEL')
   * @param {*} defaultValue - Default value if not found
   * @returns {*} Configuration value
   */
  get(key, defaultValue = undefined) {
    return process.env[key] ?? defaultValue;
  }

  /**
   * Check if running in development
   * @returns {boolean}
   */
  isDevelopment() {
    return this.env === 'development';
  }

  /**
   * Check if running in production
   * @returns {boolean}
   */
  isProduction() {
    return this.env === 'production';
  }

  /**
   * Get API base URLs for each service
   * @returns {object} Service URLs
   */
  getServiceUrls() {
    const urls = {};
    for (const [name, config] of Object.entries(this.services)) {
      if (config.url) {
        urls[name] = config.url;
      }
    }
    return urls;
  }
}

export default new ConfigManager();
