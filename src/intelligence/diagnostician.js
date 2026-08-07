import { v4 as uuidv4 } from 'uuid';
import { recordErrorPattern, getErrorPatterns } from '../db/history.js';

/**
 * Error diagnostician - detects and classifies common service errors
 */
export class Diagnostician {
  constructor() {
    this.patterns = [];
    this.diagnosticRules = this.initializeDiagnosticRules();
  }

  /**
   * Initialize common error patterns for services
   */
  initializeDiagnosticRules() {
    return [
      // Connection errors
      {
        name: 'connection_refused',
        regex: /connection refused|ECONNREFUSED/i,
        errorType: 'connection',
        service: 'any',
        severity: 'high',
        description: 'Service is not running or port is not accessible'
      },
      {
        name: 'timeout',
        regex: /timeout|ETIMEDOUT|request timeout/i,
        errorType: 'timeout',
        service: 'any',
        severity: 'medium',
        description: 'Service request took too long to respond'
      },
      {
        name: 'port_in_use',
        regex: /port.*in use|EADDRINUSE|port already in use/i,
        errorType: 'port_conflict',
        service: 'any',
        severity: 'high',
        description: 'Another process is using the required port'
      },

      // Memory errors
      {
        name: 'out_of_memory',
        regex: /out of memory|OOM|ENOMEM|heap out of memory/i,
        errorType: 'memory',
        service: 'any',
        severity: 'critical',
        description: 'System or process is out of memory'
      },
      {
        name: 'memory_limit_exceeded',
        regex: /memory limit|exceeds limit|VRAM|GPU memory/i,
        errorType: 'memory_limit',
        service: 'lmstudio,ollama',
        severity: 'high',
        description: 'Model or process exceeded memory limit'
      },

      // LM Studio specific
      {
        name: 'model_not_found',
        regex: /model.*not found|cannot find model|no such model/i,
        errorType: 'model_missing',
        service: 'lmstudio',
        severity: 'medium',
        description: 'Model file is missing or not loaded'
      },
      {
        name: 'model_loading_failed',
        regex: /failed to load model|model loading error|cannot initialize model/i,
        errorType: 'model_load_failure',
        service: 'lmstudio',
        severity: 'high',
        description: 'Model failed to load, possibly corrupt or incompatible'
      },

      // Ollama specific
      {
        name: 'ollama_not_running',
        regex: /ollama.*not running|cannot connect to ollama|ollama is not available/i,
        errorType: 'service_down',
        service: 'ollama',
        severity: 'high',
        description: 'Ollama service is not running'
      },

      // Qdrant specific
      {
        name: 'collection_not_found',
        regex: /collection.*not found|no collection|collection does not exist/i,
        errorType: 'collection_missing',
        service: 'qdrant',
        severity: 'medium',
        description: 'Vector collection does not exist'
      },

      // n8n specific
      {
        name: 'workflow_not_found',
        regex: /workflow.*not found|no such workflow|workflow does not exist/i,
        errorType: 'workflow_missing',
        service: 'n8n',
        severity: 'medium',
        description: 'Workflow is not defined or missing'
      },
      {
        name: 'workflow_execution_failed',
        regex: /workflow execution failed|workflow error|execution halted/i,
        errorType: 'workflow_error',
        service: 'n8n',
        severity: 'high',
        description: 'Workflow execution encountered an error'
      },

      // Obsidian specific
      {
        name: 'vault_not_found',
        regex: /vault.*not found|vault does not exist|cannot find vault/i,
        errorType: 'vault_missing',
        service: 'obsidian',
        severity: 'medium',
        description: 'Obsidian vault path does not exist'
      },

      // File system errors
      {
        name: 'file_not_found',
        regex: /ENOENT|file not found|no such file|cannot find file/i,
        errorType: 'file_missing',
        service: 'any',
        severity: 'medium',
        description: 'Required file does not exist'
      },
      {
        name: 'permission_denied',
        regex: /permission denied|EACCES|access denied|permission error/i,
        errorType: 'permission',
        service: 'any',
        severity: 'high',
        description: 'Do not have permission to access resource'
      },

      // Network errors
      {
        name: 'network_unreachable',
        regex: /network unreachable|ENETUNREACH|cannot reach network/i,
        errorType: 'network',
        service: 'any',
        severity: 'high',
        description: 'Network is not reachable'
      },
      {
        name: 'dns_resolution_failed',
        regex: /ENOTFOUND|getaddrinfo|DNS resolution failed|cannot resolve/i,
        errorType: 'dns',
        service: 'any',
        severity: 'medium',
        description: 'DNS resolution failed, cannot reach host'
      }
    ];
  }

  /**
   * Diagnose an error
   */
  async diagnose(error, context = {}) {
    const diagnosis = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      errorMessage: error?.message || String(error),
      errorStack: error?.stack,
      context,
      matches: [],
      primary: null,
      confidence: 0
    };

    const errorText = (error?.message || String(error)).toLowerCase();

    // Match against all diagnostic rules
    for (const rule of this.diagnosticRules) {
      if (rule.regex.test(errorText)) {
        const match = {
          ruleName: rule.name,
          errorType: rule.errorType,
          service: rule.service,
          severity: rule.severity,
          description: rule.description,
          confidence: this.calculateConfidence(rule, errorText)
        };

        diagnosis.matches.push(match);
      }
    }

    // Sort by confidence and set primary diagnosis
    diagnosis.matches.sort((a, b) => b.confidence - a.confidence);
    if (diagnosis.matches.length > 0) {
      diagnosis.primary = diagnosis.matches[0];
      diagnosis.confidence = diagnosis.primary.confidence;
    }

    // Record the error pattern
    if (diagnosis.primary) {
      const errorSignature = `${diagnosis.primary.errorType}:${diagnosis.primary.service}`;
      await recordErrorPattern({
        id: uuidv4(),
        errorType: diagnosis.primary.errorType,
        errorSignature: errorSignature,
        pattern: diagnosis.errorMessage,
        solutions: []
      });
    }

    return diagnosis;
  }

  /**
   * Calculate confidence score for a match
   */
  calculateConfidence(rule, errorText) {
    let confidence = 0.5;

    // Exact match gets higher confidence
    if (rule.regex.test(errorText)) {
      confidence = 0.8;

      // Service context increases confidence
      if (rule.service !== 'any') {
        confidence = 0.9;
      }
    }

    return confidence;
  }

  /**
   * Get most common error patterns
   */
  async getCommonPatterns(limit = 10) {
    const patterns = await getErrorPatterns({ limit });
    return patterns.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Get error patterns by service
   */
  async getServiceErrors(service) {
    const patterns = await getErrorPatterns();
    return patterns.filter(p => p.error_type.includes(service) || p.pattern.includes(service));
  }

  /**
   * Suggest context for an error
   */
  suggestContext(diagnosis) {
    const context = {
      nextSteps: [],
      urgency: diagnosis.primary?.severity || 'unknown'
    };

    if (!diagnosis.primary) {
      context.nextSteps.push('Check the error message for more details');
      return context;
    }

    const { errorType, service, severity } = diagnosis.primary;

    // Add service-specific suggestions
    switch (errorType) {
      case 'connection':
        context.nextSteps = [
          `Verify ${service} is running`,
          'Check network connectivity',
          'Verify port and host configuration'
        ];
        break;

      case 'timeout':
        context.nextSteps = [
          'Check service performance',
          'Verify network latency',
          'Increase timeout value if appropriate'
        ];
        break;

      case 'port_conflict':
        context.nextSteps = [
          `Find process using the port: lsof -i :PORT`,
          'Kill conflicting process or use different port',
          'Verify port configuration'
        ];
        break;

      case 'memory':
      case 'memory_limit':
        context.nextSteps = [
          'Check available system memory: free -h',
          'Check process memory usage',
          `For ${service}: unload unused models or increase limits`
        ];
        break;

      case 'model_missing':
      case 'model_load_failure':
        context.nextSteps = [
          'Verify model file exists',
          'Check model compatibility with service',
          `For LM Studio: ensure model is in correct directory`,
          'Check model file integrity'
        ];
        break;

      case 'service_down':
        context.nextSteps = [
          `Start ${service} service`,
          'Verify service configuration',
          'Check service logs'
        ];
        break;

      case 'collection_missing':
        context.nextSteps = [
          'List available collections',
          'Create required collection',
          'Verify collection name'
        ];
        break;

      case 'workflow_missing':
      case 'workflow_error':
        context.nextSteps = [
          'Check workflow definition',
          'Verify workflow dependencies',
          'Review workflow logs'
        ];
        break;

      case 'vault_missing':
        context.nextSteps = [
          'Verify vault path configuration',
          'Check directory permissions',
          'Initialize vault if needed'
        ];
        break;

      case 'file_missing':
        context.nextSteps = [
          'Verify file path',
          'Check if file was deleted',
          'Check configuration for correct path'
        ];
        break;

      case 'permission':
        context.nextSteps = [
          'Check file/directory ownership',
          'Verify user permissions: ls -la',
          'Fix permissions: chmod',
          'Run with appropriate privileges if needed'
        ];
        break;

      case 'network':
        context.nextSteps = [
          'Check network connectivity',
          'Verify routing',
          'Check firewall rules'
        ];
        break;

      case 'dns':
        context.nextSteps = [
          'Check DNS configuration',
          'Verify DNS servers are reachable',
          'Try alternative DNS servers'
        ];
        break;

      default:
        context.nextSteps.push('Review error logs for more information');
    }

    return context;
  }
}

export default Diagnostician;
