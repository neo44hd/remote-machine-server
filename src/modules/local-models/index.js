import axios from 'axios';
import Logger from '../../utils/logger.js';

const logger = new Logger('LocalModels');

/**
 * LocalModelsManager - Manage local LLM instances (Ollama, LM Studio)
 */
export class LocalModelsManager {
  constructor(options = {}) {
    // Hub como proveedor centralizado y unicom
    this.hubEndpoint = options.hubEndpoint || 'http://localhost:18791';
    
    // Proveedores locales (legacy, para casos específicos)
    this.ollamaEndpoint = options.ollamaEndpoint || 'http://localhost:11434';
    this.lmStudioEndpoint = options.lmStudioEndpoint || 'http://localhost:1234';
    this.defaultTimeout = options.timeout || 5000;
    this.modelCache = null;
    this.lastCacheTime = 0;
    this.cacheDuration = 30000; // 30 seconds
  }

  /**
   * Detect available local model providers
   * Hub is the primary unicom provider that handles everything
   */
  async detectProviders() {
    const providers = {
      hub: { available: false, endpoint: this.hubEndpoint, type: 'unicom' },
      ollama: { available: false, endpoint: this.ollamaEndpoint },
      lmstudio: { available: false, endpoint: this.lmStudioEndpoint },
    };

    // Check Hub (primary provider)
    try {
      await axios.get(`${this.hubEndpoint}/api/health`, { timeout: this.defaultTimeout });
      providers.hub.available = true;
      logger.info('✅ Hub (Central Unicom Provider) detected at ' + this.hubEndpoint);
    } catch (error) {
      logger.debug('Hub not available at ' + this.hubEndpoint);
    }

    // Check Ollama (fallback)
    try {
      await axios.get(`${this.ollamaEndpoint}/api/tags`, { timeout: this.defaultTimeout });
      providers.ollama.available = true;
      logger.info('✓ Ollama detected at ' + this.ollamaEndpoint);
    } catch (error) {
      logger.debug('Ollama not available at ' + this.ollamaEndpoint);
    }

    // Check LM Studio (fallback)
    try {
      await axios.get(`${this.lmStudioEndpoint}/api/models`, { timeout: this.defaultTimeout });
      providers.lmstudio.available = true;
      logger.info('✓ LM Studio detected at ' + this.lmStudioEndpoint);
    } catch (error) {
      logger.debug('LM Studio not available at ' + this.lmStudioEndpoint);
    }

    return providers;
  }

  /**
   * Get available models from Ollama
   */
  async getOllamaModels() {
    try {
      const response = await axios.get(`${this.ollamaEndpoint}/api/tags`, {
        timeout: this.defaultTimeout,
      });

      return (response.data.models || []).map((model) => ({
        name: model.name,
        provider: 'ollama',
        size: model.size,
        digest: model.digest,
        modifiedAt: model.modified_at,
        quantization: this._parseQuantization(model.name),
      }));
    } catch (error) {
      logger.warn('Failed to fetch Ollama models:', error.message);
      return [];
    }
  }

  /**
   * Get available models from LM Studio
   */
  async getLMStudioModels() {
    try {
      const response = await axios.get(`${this.lmStudioEndpoint}/api/models`, {
        timeout: this.defaultTimeout,
      });

      return (response.data.models || []).map((model) => ({
        name: model.name || model.id,
        provider: 'lmstudio',
        loaded: model.loaded === true,
        size: model.size,
        arch: model.architecture,
        quantization: model.quantization,
      }));
    } catch (error) {
      logger.warn('Failed to fetch LM Studio models:', error.message);
      return [];
    }
  }

  /**
   * Get available models from Hub (Central Unicom Provider)
   * Hub handles all models: local, cloud, tools, skills, prompts
   */
  async getHubModels() {
    try {
      const response = await axios.get(`${this.hubEndpoint}/api/models`, {
        timeout: this.defaultTimeout,
      });

      // Hub returns models with health status
      return (response.data.models || []).map((model) => ({
        name: model.name,
        provider: 'hub',
        type: model.type, // 'local', 'cloud', 'task-specialized'
        model: model.model,
        apiBase: model.api_base,
        healthy: model.healthy,
        details: model.details,
      }));
    } catch (error) {
      logger.warn('Failed to fetch Hub models:', error.message);
      return [];
    }
  }

  /**
   * Get all available local models (cached)
   * Fetches from Hub first (primary), then fallback to Ollama/LM Studio
   */
  async getAllModels(forceRefresh = false) {
    const now = Date.now();

    // Return cache if valid and not forced
    if (!forceRefresh && this.modelCache && now - this.lastCacheTime < this.cacheDuration) {
      return this.modelCache;
    }

    const [hubModels, ollamaModels, lmstudioModels] = await Promise.all([
      this.getHubModels(),
      this.getOllamaModels(),
      this.getLMStudioModels(),
    ]);

    // Combine all models with Hub as primary provider
    const allModels = [
      ...hubModels,
      ...ollamaModels,
      ...lmstudioModels,
    ];

    this.modelCache = {
      hub: hubModels,
      ollama: ollamaModels,
      lmstudio: lmstudioModels,
      combined: allModels.sort(
        (a, b) => {
          // Hub models first, then by modification date
          if (a.provider === 'hub' && b.provider !== 'hub') return -1;
          if (a.provider !== 'hub' && b.provider === 'hub') return 1;
          return new Date(b.modifiedAt || b.loadedAt || 0) - new Date(a.modifiedAt || a.loadedAt || 0);
        }
      ),
      timestamp: new Date().toISOString(),
    };

    this.lastCacheTime = now;
    return this.modelCache;
  }

  /**
   * Get model by name
   */
  async getModel(modelName) {
    const allModels = await this.getAllModels();
    return allModels.combined.find((m) => m.name === modelName);
  }

  /**
   * Run inference with a local model
   * Routes to Hub for orchestration (primary), or direct providers (fallback)
   */
  async runInference(modelName, prompt, options = {}) {
    const model = await this.getModel(modelName);

    if (!model) {
      throw new Error(`Model not found: ${modelName}`);
    }

    if (model.provider === 'hub') {
      return this._runHubInference(modelName, prompt, options);
    } else if (model.provider === 'ollama') {
      return this._runOllamaInference(modelName, prompt, options);
    } else if (model.provider === 'lmstudio') {
      return this._runLMStudioInference(modelName, prompt, options);
    }

    throw new Error(`Unknown provider: ${model.provider}`);
  }

  /**
   * Stream inference output
   * Routes to Hub for orchestration (primary), or direct providers (fallback)
   */
  async *streamInference(modelName, prompt, options = {}) {
    const model = await this.getModel(modelName);

    if (!model) {
      throw new Error(`Model not found: ${modelName}`);
    }

    if (model.provider === 'hub') {
      yield* this._streamHubInference(modelName, prompt, options);
    } else if (model.provider === 'ollama') {
      yield* this._streamOllamaInference(modelName, prompt, options);
    } else if (model.provider === 'lmstudio') {
      yield* this._streamLMStudioInference(modelName, prompt, options);
    } else {
      throw new Error(`Unknown provider: ${model.provider}`);
    }
  }

  /**
   * Load a model in LM Studio
   */
  async loadModel(modelName) {
    const model = await this.getModel(modelName);

    if (!model) {
      throw new Error(`Model not found: ${modelName}`);
    }

    if (model.provider === 'lmstudio') {
      try {
        const response = await axios.post(
          `${this.lmStudioEndpoint}/api/models/load`,
          { name: modelName },
          { timeout: this.defaultTimeout }
        );

        logger.info(`Loaded model: ${modelName}`);
        return response.data;
      } catch (error) {
        logger.error(`Failed to load model: ${modelName}`, error.message);
        throw error;
      }
    }

    // Ollama auto-loads models
    return { message: 'Ollama models are automatically managed' };
  }

  /**
   * Unload a model from memory
   */
  async unloadModel(modelName) {
    const model = await this.getModel(modelName);

    if (!model) {
      throw new Error(`Model not found: ${modelName}`);
    }

    if (model.provider === 'lmstudio') {
      try {
        await axios.post(
          `${this.lmStudioEndpoint}/api/models/unload`,
          { name: modelName },
          { timeout: this.defaultTimeout }
        );

        logger.info(`Unloaded model: ${modelName}`);
        return { message: 'Model unloaded' };
      } catch (error) {
        logger.error(`Failed to unload model: ${modelName}`, error.message);
        throw error;
      }
    }

    return { message: 'Ollama does not support unloading' };
  }

  /**
   * Pull/download a model from Ollama
   */
  async pullModel(modelName) {
    try {
      const response = await axios.post(
        `${this.ollamaEndpoint}/api/pull`,
        { name: modelName, stream: false },
        { timeout: 300000 } // 5 minute timeout for pulling
      );

      logger.info(`Pulled model: ${modelName}`);
      this.modelCache = null; // Invalidate cache
      return response.data;
    } catch (error) {
      logger.error(`Failed to pull model: ${modelName}`, error.message);
      throw error;
    }
  }

  /**
   * Get model info and capabilities
   */
  async getModelInfo(modelName) {
    const model = await this.getModel(modelName);

    if (!model) {
      throw new Error(`Model not found: ${modelName}`);
    }

    return {
      name: modelName,
      provider: model.provider,
      size: model.size,
      quantization: model.quantization,
      loaded: model.loaded || true,
      capabilities: this._getModelCapabilities(modelName),
      timestamp: new Date().toISOString(),
    };
  }

  // ============= PRIVATE METHODS =============

  /**
   * Run Ollama inference
   * @private
   */
  async _runOllamaInference(modelName, prompt, options) {
    try {
      const response = await axios.post(
        `${this.ollamaEndpoint}/api/generate`,
        {
          model: modelName,
          prompt,
          stream: false,
          temperature: options.temperature || 0.7,
          top_p: options.topP || 0.95,
          top_k: options.topK || 40,
        },
        { timeout: this.defaultTimeout * 10 }
      );

      return {
        model: modelName,
        provider: 'ollama',
        response: response.data.response,
        metadata: {
          loadDuration: response.data.load_duration,
          promptEvalCount: response.data.prompt_eval_count,
          promptEvalDuration: response.data.prompt_eval_duration,
          evalCount: response.data.eval_count,
          evalDuration: response.data.eval_duration,
        },
      };
    } catch (error) {
      logger.error('Ollama inference error:', error.message);
      throw error;
    }
  }

  /**
   * Stream Ollama inference
   * @private
   */
  async *_streamOllamaInference(modelName, prompt, options) {
    try {
      const response = await axios.post(
        `${this.ollamaEndpoint}/api/generate`,
        {
          model: modelName,
          prompt,
          stream: true,
          temperature: options.temperature || 0.7,
          top_p: options.topP || 0.95,
          top_k: options.topK || 40,
        },
        {
          timeout: this.defaultTimeout * 10,
          responseType: 'stream',
        }
      );

      for await (const chunk of response.data) {
        try {
          const lines = chunk.toString().split('\n').filter((l) => l);
          for (const line of lines) {
            const data = JSON.parse(line);
            yield {
              token: data.response,
              done: data.done || false,
            };
          }
        } catch (e) {
          // Skip invalid JSON lines
        }
      }
    } catch (error) {
      logger.error('Ollama streaming error:', error.message);
      throw error;
    }
  }

  /**
   * Run LM Studio inference
   * @private
   */
  async _runLMStudioInference(modelName, prompt, options) {
    try {
      const response = await axios.post(
        `${this.lmStudioEndpoint}/api/chat/completions`,
        {
          model: modelName,
          messages: [{ role: 'user', content: prompt }],
          temperature: options.temperature || 0.7,
          top_p: options.topP || 0.95,
          max_tokens: options.maxTokens || 2048,
        },
        { timeout: this.defaultTimeout * 10 }
      );

      return {
        model: modelName,
        provider: 'lmstudio',
        response: response.data.choices[0].message.content,
        metadata: {
          tokens: response.data.usage.total_tokens,
          promptTokens: response.data.usage.prompt_tokens,
          completionTokens: response.data.usage.completion_tokens,
        },
      };
    } catch (error) {
      logger.error('LM Studio inference error:', error.message);
      throw error;
    }
  }

  /**
   * Stream LM Studio inference
   * @private
   */
  async *_streamLMStudioInference(modelName, prompt, options) {
    try {
      const response = await axios.post(
        `${this.lmStudioEndpoint}/api/chat/completions`,
        {
          model: modelName,
          messages: [{ role: 'user', content: prompt }],
          stream: true,
          temperature: options.temperature || 0.7,
          top_p: options.topP || 0.95,
          max_tokens: options.maxTokens || 2048,
        },
        {
          timeout: this.defaultTimeout * 10,
          responseType: 'stream',
        }
      );

      for await (const chunk of response.data) {
        try {
          const lines = chunk.toString().split('\n').filter((l) => l.startsWith('data: '));
          for (const line of lines) {
            const data = JSON.parse(line.replace('data: ', ''));
            if (data.choices[0].delta.content) {
              yield {
                token: data.choices[0].delta.content,
                done: data.choices[0].finish_reason === 'stop',
              };
            }
          }
        } catch (e) {
          // Skip invalid lines
        }
      }
    } catch (error) {
      logger.error('LM Studio streaming error:', error.message);
      throw error;
    }
  }

  /**
   * Run Hub inference (Central Unicom Provider)
   * Hub orchestrates all models, tools, skills, and prompts
   * @private
   */
  async _runHubInference(modelName, prompt, options) {
    try {
      const response = await axios.post(
        `${this.hubEndpoint}/api/ai/chat`,
        {
          model: modelName,
          messages: [{ role: 'user', content: prompt }],
          temperature: options.temperature || 0.7,
          maxTokens: options.maxTokens || 2048,
        },
        { timeout: this.defaultTimeout * 10 }
      );

      return {
        model: modelName,
        provider: 'hub',
        response: response.data.choices?.[0]?.message?.content || response.data,
        metadata: {
          tokens: response.data.usage?.total_tokens,
          promptTokens: response.data.usage?.prompt_tokens,
          completionTokens: response.data.usage?.completion_tokens,
        },
      };
    } catch (error) {
      logger.error('Hub inference error:', error.message);
      throw error;
    }
  }

  /**
   * Stream Hub inference (Central Unicom Provider)
   * @private
   */
  async *_streamHubInference(modelName, prompt, options) {
    try {
      // Hub supports streaming through Server-Sent Events (SSE)
      const response = await axios.post(
        `${this.hubEndpoint}/api/ai/chat`,
        {
          model: modelName,
          messages: [{ role: 'user', content: prompt }],
          stream: true,
          temperature: options.temperature || 0.7,
          maxTokens: options.maxTokens || 2048,
        },
        {
          timeout: this.defaultTimeout * 10,
          responseType: 'stream',
        }
      );

      for await (const chunk of response.data) {
        try {
          const text = chunk.toString();
          if (text.startsWith('data: ')) {
            const jsonStr = text.replace('data: ', '').trim();
            if (jsonStr && jsonStr !== '[DONE]') {
              const data = JSON.parse(jsonStr);
              if (data.choices?.[0]?.delta?.content) {
                yield {
                  token: data.choices[0].delta.content,
                  done: data.choices[0].finish_reason === 'stop',
                };
              }
            }
          }
        } catch (e) {
          // Skip invalid lines
        }
      }
    } catch (error) {
      logger.error('Hub streaming error:', error.message);
      throw error;
    }
  }

  /**
   * Parse quantization info from model name
   * @private
   */
  _parseQuantization(modelName) {
    const match = modelName.match(/:(.*?)(?:-|$)/);
    return match ? match[1] : 'unknown';
  }

  /**
   * Get model capabilities based on name/size
   * @private
   */
  _getModelCapabilities(modelName) {
    const lower = modelName.toLowerCase();

    return {
      chat: true,
      completion: true,
      embedding: lower.includes('embed'),
      vision: lower.includes('vision') || lower.includes('llava'),
      codeGeneration: lower.includes('code') || lower.includes('deepseek'),
      reasoning: lower.includes('reasoning') || lower.includes('mistral'),
      toolUse: lower.includes('tool') || lower.includes('function'),
    };
  }
}

export default LocalModelsManager;
