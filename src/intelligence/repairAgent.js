import { v4 as uuidv4 } from 'uuid';

/**
 * Repair agent - suggests and validates repairs for errors
 * IMPORTANT: Only suggests repairs, never auto-executes dangerous operations
 */
export class RepairAgent {
  constructor(config = {}) {
    this.config = {
      enableAutoRepair: false, // Disabled by default for safety
      safeRepairsOnly: true,
      logRepairs: true,
      ...config
    };

    this.repairPatterns = this.initializeRepairPatterns();
    this.repairHistory = [];
  }

  /**
   * Initialize common repair patterns
   * Each repair is marked as safe/dangerous
   */
  initializeRepairPatterns() {
    return [
      // Connection errors - SAFE
      {
        errorType: 'connection',
        severity: 'high',
        isDangerous: false,
        name: 'verify_service_running',
        suggestions: [
          {
            action: 'check_service',
            command: 'systemctl status {{service}}',
            description: 'Check if service is running',
            needsApproval: false
          },
          {
            action: 'restart_service',
            command: 'systemctl restart {{service}}',
            description: 'Restart the service',
            needsApproval: true
          },
          {
            action: 'check_port',
            command: 'lsof -i :{{port}}',
            description: 'Check if port is in use',
            needsApproval: false
          }
        ]
      },

      // Timeout errors - SAFE
      {
        errorType: 'timeout',
        severity: 'medium',
        isDangerous: false,
        name: 'check_performance',
        suggestions: [
          {
            action: 'check_system_load',
            command: 'top -b -n 1 | head -20',
            description: 'Check system load and running processes',
            needsApproval: false
          },
          {
            action: 'check_memory',
            command: 'free -h',
            description: 'Check available memory',
            needsApproval: false
          },
          {
            action: 'check_network',
            command: 'ping -c 1 {{host}}',
            description: 'Check network connectivity',
            needsApproval: false
          }
        ]
      },

      // Port conflict - DANGEROUS (requires approval)
      {
        errorType: 'port_conflict',
        severity: 'high',
        isDangerous: true,
        name: 'resolve_port_conflict',
        suggestions: [
          {
            action: 'find_process',
            command: 'lsof -i :{{port}} | grep LISTEN',
            description: 'Find process using the port',
            needsApproval: false,
            dangerous: false
          },
          {
            action: 'kill_process',
            command: 'kill -9 {{pid}}',
            description: 'Kill the process using the port',
            needsApproval: true,
            dangerous: true
          },
          {
            action: 'use_different_port',
            description: 'Change configuration to use a different port',
            needsApproval: false,
            dangerous: false
          }
        ]
      },

      // Memory errors - SEMI-DANGEROUS
      {
        errorType: 'memory',
        severity: 'critical',
        isDangerous: true,
        name: 'free_memory',
        suggestions: [
          {
            action: 'check_memory_usage',
            command: 'ps aux --sort=-%mem | head -10',
            description: 'List top memory-consuming processes',
            needsApproval: false,
            dangerous: false
          },
          {
            action: 'clear_cache',
            command: 'sync; echo 3 > /proc/sys/vm/drop_caches',
            description: 'Clear system caches (safe)',
            needsApproval: true,
            dangerous: false
          },
          {
            action: 'kill_memory_hog',
            command: 'kill -9 {{pid}}',
            description: 'Kill process consuming excessive memory',
            needsApproval: true,
            dangerous: true
          }
        ]
      },

      // Memory limit (models) - SAFE
      {
        errorType: 'memory_limit',
        severity: 'high',
        isDangerous: false,
        name: 'manage_model_memory',
        suggestions: [
          {
            action: 'unload_model',
            description: 'Unload unused models to free memory',
            needsApproval: false
          },
          {
            action: 'reduce_model_size',
            description: 'Use a smaller model variant',
            needsApproval: false
          },
          {
            action: 'increase_limit',
            description: 'Increase memory allocation in configuration',
            needsApproval: false
          }
        ]
      },

      // Model missing - SAFE
      {
        errorType: 'model_missing',
        severity: 'medium',
        isDangerous: false,
        name: 'resolve_model',
        suggestions: [
          {
            action: 'list_available_models',
            description: 'List available models',
            needsApproval: false
          },
          {
            action: 'download_model',
            description: 'Download missing model',
            needsApproval: false
          },
          {
            action: 'update_configuration',
            description: 'Update configuration to use available model',
            needsApproval: false
          }
        ]
      },

      // Service down - SAFE
      {
        errorType: 'service_down',
        severity: 'high',
        isDangerous: false,
        name: 'restart_service',
        suggestions: [
          {
            action: 'start_service',
            description: 'Start the stopped service',
            needsApproval: false
          },
          {
            action: 'check_logs',
            description: 'Check service logs for errors',
            needsApproval: false
          },
          {
            action: 'verify_configuration',
            description: 'Verify service configuration',
            needsApproval: false
          }
        ]
      },

      // File/Permission errors - SEMI-DANGEROUS
      {
        errorType: 'permission',
        severity: 'high',
        isDangerous: true,
        name: 'fix_permissions',
        suggestions: [
          {
            action: 'check_ownership',
            command: 'ls -la {{path}}',
            description: 'Check file ownership and permissions',
            needsApproval: false,
            dangerous: false
          },
          {
            action: 'fix_permissions',
            command: 'chmod 755 {{path}}',
            description: 'Fix file permissions',
            needsApproval: true,
            dangerous: false
          },
          {
            action: 'change_ownership',
            command: 'chown {{user}}:{{group}} {{path}}',
            description: 'Change file ownership',
            needsApproval: true,
            dangerous: true
          }
        ]
      },

      // File missing - SAFE
      {
        errorType: 'file_missing',
        severity: 'medium',
        isDangerous: false,
        name: 'resolve_file',
        suggestions: [
          {
            action: 'find_file',
            command: 'find / -name {{filename}} 2>/dev/null',
            description: 'Search for the file',
            needsApproval: false
          },
          {
            action: 'update_path',
            description: 'Update configuration with correct path',
            needsApproval: false
          },
          {
            action: 'create_file',
            description: 'Create missing file if template available',
            needsApproval: true
          }
        ]
      },

      // Network/DNS - SAFE
      {
        errorType: 'dns',
        severity: 'medium',
        isDangerous: false,
        name: 'fix_dns',
        suggestions: [
          {
            action: 'check_dns',
            command: 'nslookup {{host}}',
            description: 'Check DNS resolution',
            needsApproval: false
          },
          {
            action: 'flush_dns_cache',
            command: 'systemd-resolve --flush-caches',
            description: 'Flush DNS cache',
            needsApproval: false
          },
          {
            action: 'check_dns_config',
            command: 'cat /etc/resolv.conf',
            description: 'Check DNS configuration',
            needsApproval: false
          }
        ]
      }
    ];
  }

  /**
   * Suggest repairs for a diagnosis
   */
  suggestRepairs(diagnosis) {
    const suggestions = {
      id: uuidv4(),
      diagnosisId: diagnosis.id,
      errorType: diagnosis.primary?.errorType,
      service: diagnosis.primary?.service,
      repairs: [],
      timestamp: new Date().toISOString()
    };

    if (!diagnosis.primary) {
      suggestions.message = 'No primary error diagnosed';
      return suggestions;
    }

    // Find matching repair patterns
    for (const pattern of this.repairPatterns) {
      if (pattern.errorType === diagnosis.primary.errorType) {
        const repairs = pattern.suggestions.map(suggestion => ({
          id: uuidv4(),
          action: suggestion.action,
          description: suggestion.description,
          command: suggestion.command,
          needsApproval: suggestion.needsApproval || suggestion.dangerous,
          isDangerous: suggestion.dangerous || false,
          category: this.categorizeRepair(suggestion)
        }));

        suggestions.repairs.push(...repairs);
      }
    }

    // Mark auto-executable repairs
    suggestions.repairs.forEach(repair => {
      repair.canAutoExecute = this.canAutoExecute(repair);
    });

    return suggestions;
  }

  /**
   * Categorize repair by risk level
   */
  categorizeRepair(repair) {
    if (repair.dangerous) return 'dangerous';
    if (repair.needsApproval) return 'safe_with_approval';
    return 'safe';
  }

  /**
   * Check if repair can be auto-executed
   */
  canAutoExecute(repair) {
    return (
      this.config.enableAutoRepair &&
      repair.category === 'safe' &&
      !repair.isDangerous
    );
  }

  /**
   * Execute a repair (with safety checks)
   */
  async executeRepair(repair, approved = false) {
    const execution = {
      id: uuidv4(),
      repairId: repair.id,
      status: 'pending',
      timestamp: new Date().toISOString(),
      output: null,
      error: null
    };

    // Safety checks
    if (repair.isDangerous && !approved) {
      execution.status = 'blocked';
      execution.error = 'Dangerous repair requires explicit approval';
      this.repairHistory.push(execution);
      return execution;
    }

    if (!this.config.enableAutoRepair && repair.needsApproval && !approved) {
      execution.status = 'pending_approval';
      execution.error = 'Repair requires approval';
      this.repairHistory.push(execution);
      return execution;
    }

    // Mark as not executed for safety (return suggestion only)
    execution.status = 'suggestion_only';
    execution.message = 'Repair suggested - use API or approval to execute';

    this.repairHistory.push(execution);
    return execution;
  }

  /**
   * Get repair history
   */
  getRepairHistory(limit = 100) {
    return this.repairHistory.slice(-limit);
  }

  /**
   * Validate repair parameters
   */
  validateRepair(repair, parameters = {}) {
    const errors = [];

    if (!repair.command) {
      return { valid: true, errors: [] };
    }

    // Check for required parameters in command
    const paramMatches = repair.command.match(/\{\{(\w+)\}\}/g) || [];
    const requiredParams = paramMatches.map(m => m.slice(2, -2));

    for (const param of requiredParams) {
      if (!parameters[param]) {
        errors.push(`Missing required parameter: ${param}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      requiredParams
    };
  }

  /**
   * Interpolate parameters into repair command
   */
  interpolateCommand(command, parameters = {}) {
    let result = command;

    for (const [key, value] of Object.entries(parameters)) {
      result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value));
    }

    return result;
  }

  /**
   * Get repair by category
   */
  getRepairsByCategory(category) {
    const allRepairs = [];
    for (const pattern of this.repairPatterns) {
      allRepairs.push(...pattern.suggestions);
    }
    return allRepairs.filter(r => this.categorizeRepair(r) === category);
  }

  /**
   * Create repair plan from multiple diagnostics
   */
  createRepairPlan(diagnostics) {
    const plan = {
      id: uuidv4(),
      diagnosticsCount: diagnostics.length,
      repairs: [],
      estimatedTime: 0,
      riskLevel: 'low'
    };

    const allRepairs = [];
    for (const diagnosis of diagnostics) {
      const suggestions = this.suggestRepairs(diagnosis);
      allRepairs.push(...suggestions.repairs);
    }

    // De-duplicate repairs
    const uniqueRepairs = Array.from(
      new Map(allRepairs.map(r => [r.action, r])).values()
    );

    plan.repairs = uniqueRepairs;

    // Calculate risk level
    const dangerousCount = uniqueRepairs.filter(r => r.isDangerous).length;
    if (dangerousCount > 0) {
      plan.riskLevel = 'high';
    } else if (uniqueRepairs.some(r => r.needsApproval)) {
      plan.riskLevel = 'medium';
    }

    return plan;
  }
}

export default RepairAgent;
