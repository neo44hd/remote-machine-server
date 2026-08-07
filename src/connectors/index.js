import axios from 'axios';
import Logger from '../utils/logger.js';
import config from '../utils/config.js';
import { CloudflareConnector } from './cloudflare.js';
import { GiphifyConnector } from './giphify.js';

const logger = new Logger('ServiceConnectors');

/**
 * Base connector class for all services
 */
export class BaseConnector {
  constructor(serviceName, serviceConfig) {
    this.serviceName = serviceName;
    this.serviceConfig = serviceConfig;
    this.baseURL = serviceConfig?.url || serviceConfig?.api || '';
    this.timeout = serviceConfig?.timeout || 10000;
    this.maxRetries = serviceConfig?.maxRetries || 2;
    this.retryCount = 0;

    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: this.timeout,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Check if service is online
   */
  async isOnline() {
    try {
      const healthEndpoint = this.serviceConfig?.healthCheck?.endpoint;
      if (!healthEndpoint) return true;

      const response = await this.client.get(healthEndpoint, {
        timeout: this.serviceConfig?.healthCheck?.timeout || 5000,
      });
      return response.status === 200;
    } catch (error) {
      logger.warn(`${this.serviceName} health check failed:`, error.message);
      return false;
    }
  }

  /**
   * Perform a GET request
   */
  async get(endpoint, params = {}) {
    try {
      const response = await this.client.get(endpoint, { params });
      return { success: true, data: response.data };
    } catch (error) {
      logger.error(`GET ${endpoint} failed:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Perform a POST request
   */
  async post(endpoint, data = {}) {
    try {
      const response = await this.client.post(endpoint, data);
      return { success: true, data: response.data };
    } catch (error) {
      logger.error(`POST ${endpoint} failed:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Perform a PUT request
   */
  async put(endpoint, data = {}) {
    try {
      const response = await this.client.put(endpoint, data);
      return { success: true, data: response.data };
    } catch (error) {
      logger.error(`PUT ${endpoint} failed:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Perform a DELETE request
   */
  async delete(endpoint) {
    try {
      const response = await this.client.delete(endpoint);
      return { success: true, data: response.data };
    } catch (error) {
      logger.error(`DELETE ${endpoint} failed:`, error.message);
      return { success: false, error: error.message };
    }
  }
}

/**
 * LM Studio Connector
 */
export class LMStudioConnector extends BaseConnector {
  async getStatus() {
    return this.get('/api/system/status');
  }

  async getModels() {
    return this.get('/api/models');
  }

  async loadModel(modelId) {
    return this.post('/api/models/load', { model: modelId });
  }

  async unloadModel(modelId) {
    return this.post('/api/models/unload', { model: modelId });
  }
}

/**
 * Ollama Connector
 */
export class OllamaConnector extends BaseConnector {
  async listModels() {
    return this.get('/api/tags');
  }

  async pullModel(modelName) {
    return this.post('/api/pull', { name: modelName });
  }

  async runModel(modelName, prompt) {
    return this.post('/api/generate', { model: modelName, prompt });
  }

  async deleteModel(modelName) {
    return this.delete(`/api/delete/${modelName}`);
  }
}

/**
 * SearXNG Connector
 */
export class SearXNGConnector extends BaseConnector {
  async search(query, format = 'json') {
    return this.get('/search', { q: query, format });
  }

  async getEngines() {
    return this.get('/engines');
  }

  async clearCache() {
    return this.get('/admin/clearcache');
  }
}

/**
 * Qdrant Connector
 */
export class QdrantConnector extends BaseConnector {
  async getHealth() {
    return this.get('/health');
  }

  async listCollections() {
    return this.get('/collections');
  }

  async createCollection(name, vectorSize) {
    return this.put(`/collections/${name}`, {
      vectors: { size: vectorSize, distance: 'Cosine' },
    });
  }

  async searchVectors(collection, vector, limit = 10) {
    return this.post(`/collections/${collection}/points/search`, {
      vector,
      limit,
    });
  }
}

/**
 * n8n Connector
 */
export class N8NConnector extends BaseConnector {
  constructor(serviceName, serviceConfig) {
    super(serviceName, serviceConfig);
    // Add API key header if configured
    const apiKey = process.env.N8N_API_KEY || serviceConfig?.apiKey;
    if (apiKey) {
      this.client.defaults.headers.common['X-N8N-API-KEY'] = apiKey;
    }
  }

  async getHealth() {
    return this.get('/api/health');
  }

  async listWorkflows(limit = 10) {
    return this.get('/rest/workflows', { limit });
  }

  async executeWorkflow(workflowId) {
    return this.post(`/api/workflows/${workflowId}/execute`);
  }

  async getWorkflowStatus(executionId) {
    return this.get(`/api/executions/${executionId}`);
  }
}

/**
 * OpenWebUI Connector
 */
export class OpenWebUIConnector extends BaseConnector {
  async getHealth() {
    return this.get('/api/v1/health');
  }

  async listModels() {
    return this.get('/api/v1/models');
  }

  async listChats(userId) {
    return this.get(`/api/v1/chats/${userId}`);
  }

  async getStatus() {
    return this.get('/api/v1/status');
  }
}

/**
 * GitHub Connector
 */
export class GitHubConnector extends BaseConnector {
  constructor(serviceName, serviceConfig) {
    super(serviceName, serviceConfig);
    const token = process.env.GITHUB_TOKEN;
    if (token) {
      this.client.defaults.headers.common['Authorization'] = `token ${token}`;
    }
  }

  async getRepositories(username) {
    return this.get(`/users/${username}/repos`);
  }

  async createIssue(owner, repo, title, body) {
    return this.post(`/repos/${owner}/${repo}/issues`, { title, body });
  }

  async listIssues(owner, repo) {
    return this.get(`/repos/${owner}/${repo}/issues`);
  }
}

/**
 * Obsidian Connector
 */
export class ObsidianConnector {
  constructor(serviceName, serviceConfig) {
    this.serviceName = serviceName;
    this.serviceConfig = serviceConfig;
    this.vaultPath = (
      serviceConfig?.vaultPath || process.env.OBSIDIAN_VAULT_PATH || ''
    ).replace('~', process.env.HOME);
    this.logger = new Logger('ObsidianConnector');
  }

  async isOnline() {
    const fs = await import('fs');
    return fs.existsSync(this.vaultPath);
  }

  async createNote(folderPath, title, content) {
    const fs = await import('fs/promises');
    const path = await import('path');

    try {
      const notePath = path.join(this.vaultPath, folderPath, `${title}.md`);
      const dir = path.dirname(notePath);

      // Create directory if it doesn't exist
      await fs.mkdir(dir, { recursive: true });

      // Write note
      await fs.writeFile(notePath, content, 'utf8');

      this.logger.info(`Created note: ${notePath}`);
      return { success: true, path: notePath };
    } catch (error) {
      this.logger.error(`Failed to create note:`, error.message);
      return { success: false, error: error.message };
    }
  }

  async readNote(notePath) {
    const fs = await import('fs/promises');

    try {
      const fullPath = `${this.vaultPath}/${notePath}`;
      const content = await fs.readFile(fullPath, 'utf8');
      return { success: true, content };
    } catch (error) {
      this.logger.error(`Failed to read note:`, error.message);
      return { success: false, error: error.message };
    }
  }

  async listNotes(folderPath = '') {
    const fs = await import('fs/promises');
    const path = await import('path');

    try {
      const dir = path.join(this.vaultPath, folderPath);
      const files = await fs.readdir(dir, { recursive: true });
      const mdFiles = files.filter((f) => f.endsWith('.md'));
      return { success: true, notes: mdFiles };
    } catch (error) {
      this.logger.error(`Failed to list notes:`, error.message);
      return { success: false, error: error.message };
    }
  }
}

/**
 * Service Connector Factory
 */
export class ServiceConnectorFactory {
  static connectorMap = {
    lmstudio: LMStudioConnector,
    ollama: OllamaConnector,
    searxng: SearXNGConnector,
    qdrant: QdrantConnector,
    n8n: N8NConnector,
    openweb: OpenWebUIConnector,
    github: GitHubConnector,
    obsidian: ObsidianConnector,
    cloudflare: CloudflareConnector,
    giphify: GiphifyConnector,
  };

  static createConnector(serviceName) {
    const serviceConfig = config.getService(serviceName);
    if (!serviceConfig) {
      logger.warn(`Service configuration not found: ${serviceName}`);
      return null;
    }

    const ConnectorClass = this.connectorMap[serviceName];
    if (!ConnectorClass) {
      logger.warn(`No connector implementation for: ${serviceName}`);
      return null;
    }

    return new ConnectorClass(serviceName, serviceConfig);
  }

  static getConnector(serviceName) {
    return this.createConnector(serviceName);
  }

  static getAllConnectors() {
    const connectors = {};
    for (const [serviceName] of Object.entries(config.getAllServices())) {
      const connector = this.createConnector(serviceName);
      if (connector) {
        connectors[serviceName] = connector;
      }
    }
    return connectors;
  }
}

export default ServiceConnectorFactory;
