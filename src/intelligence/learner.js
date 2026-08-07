import { v4 as uuidv4 } from 'uuid';
import { recordLearning, getLearningData } from '../db/history.js';

/**
 * Learner - analyzes patterns and learns from successes/failures
 */
export class Learner {
  constructor() {
    this.patterns = new Map();
    this.successThreshold = 0.7; // 70% success rate to be considered reliable
  }

  /**
   * Learn from execution result
   */
  async learnFromExecution(execution) {
    if (!execution || !execution.status) {
      return null;
    }

    const isSuccess = execution.status === 'success';

    // Extract patterns from command
    const commandPattern = this.extractCommandPattern(execution.command);

    // Record learning data
    const patternId = `pattern:${commandPattern}`;
    await recordLearning({
      id: patternId,
      patternType: 'command_success',
      pattern: commandPattern,
      isSuccess,
      metadata: {
        command: execution.command,
        service: execution.metadata?.service,
        duration: execution.durationMs
      }
    });

    // Learn from error patterns
    if (!isSuccess && execution.error) {
      const errorPattern = this.extractErrorPattern(execution.error);
      await recordLearning({
        id: `pattern:error:${errorPattern}`,
        patternType: 'error_frequency',
        pattern: errorPattern,
        isSuccess: false,
        metadata: {
          errorMessage: execution.error,
          service: execution.metadata?.service
        }
      });
    }

    // Learn timing patterns
    if (execution.durationMs) {
      const timingPattern = this.classifyExecutionTime(execution.durationMs);
      await recordLearning({
        id: `pattern:timing:${execution.command}:${timingPattern}`,
        patternType: 'execution_speed',
        pattern: `${execution.command}:${timingPattern}`,
        isSuccess,
        metadata: {
          duration: execution.durationMs
        }
      });
    }

    return {
      id: uuidv4(),
      patterns: [commandPattern, errorPattern].filter(Boolean),
      learned: true
    };
  }

  /**
   * Extract command pattern (generalize command)
   */
  extractCommandPattern(command) {
    if (!command) return 'unknown';

    // Replace specific values with placeholders
    let pattern = command
      .replace(/[\d]{1,5}/g, ':NUM')
      .replace(/0x[a-f0-9]{8,}/gi, ':HEX')
      .replace(/\/[^\s]+/g, ':PATH')
      .replace(/https?:\/\/[^\s]+/g, ':URL');

    return pattern;
  }

  /**
   * Extract error pattern (generalize error message)
   */
  extractErrorPattern(error) {
    const errorText = String(error).toLowerCase();

    // Extract error type
    const patterns = [
      /connection.*refused|econnrefused/,
      /timeout|etimedout/,
      /not found|enoent/,
      /permission denied|eacces/,
      /out of memory|oom/,
      /port.*in use|eaddrinuse/
    ];

    for (const pattern of patterns) {
      if (pattern.test(errorText)) {
        return pattern.toString().slice(1, -1);
      }
    }

    return 'unknown_error';
  }

  /**
   * Classify execution time
   */
  classifyExecutionTime(durationMs) {
    if (durationMs < 100) return 'very_fast';
    if (durationMs < 500) return 'fast';
    if (durationMs < 2000) return 'moderate';
    if (durationMs < 10000) return 'slow';
    return 'very_slow';
  }

  /**
   * Get learned patterns for a command
   */
  async getCommandPatterns(command) {
    const pattern = this.extractCommandPattern(command);
    const learningData = await getLearningData('command_success');

    return learningData.filter(d => d.pattern.includes(pattern));
  }

  /**
   * Get success rate for a pattern
   */
  async getSuccessRate(pattern) {
    const learningData = await getLearningData('command_success');
    const matching = learningData.filter(d => d.pattern === pattern);

    if (matching.length === 0) {
      return { pattern, successRate: 0.5, confidence: 0 };
    }

    const data = matching[0];
    const successRate = data.successRate || 0.5;

    return {
      pattern,
      successRate,
      confidence: Math.min(1, data.success_count / 10), // Confidence grows with samples
      successCount: data.success_count,
      failureCount: data.failure_count
    };
  }

  /**
   * Predict command reliability
   */
  async predictReliability(command) {
    const pattern = this.extractCommandPattern(command);
    const { successRate, confidence } = await this.getSuccessRate(pattern);

    return {
      command,
      pattern,
      isReliable: successRate >= this.successThreshold,
      successRate,
      confidence,
      recommendation: successRate >= this.successThreshold
        ? 'Safe to use'
        : successRate >= 0.5
        ? 'Use with caution'
        : 'Avoid if possible'
    };
  }

  /**
   * Find similar successful commands
   */
  async findSimilarSuccessful(command) {
    const pattern = this.extractCommandPattern(command);
    const learningData = await getLearningData('command_success');

    return learningData
      .filter(d => d.pattern === pattern && d.success_count > 0)
      .sort((a, b) => b.success_count - a.success_count);
  }

  /**
   * Learn service behavior patterns
   */
  async learnServiceBehavior(service, execution) {
    if (!execution || !execution.metadata?.service) {
      return null;
    }

    const isSuccess = execution.status === 'success';
    const servicePattern = `service:${service}:${this.classifyExecutionTime(execution.durationMs || 1000)}`;

    await recordLearning({
      id: `pattern:${servicePattern}`,
      patternType: 'service_behavior',
      pattern: servicePattern,
      isSuccess,
      metadata: {
        service,
        duration: execution.durationMs,
        outputSize: execution.output?.length || 0
      }
    });

    return servicePattern;
  }

  /**
   * Analyze trend (is pattern improving or degrading?)
   */
  async analyzeTrend(pattern, windowSize = 10) {
    const learningData = await getLearningData('command_success', windowSize);
    const matching = learningData.filter(d => d.pattern === pattern);

    if (matching.length < 2) {
      return { trend: 'insufficient_data', pattern };
    }

    const data = matching[0];
    const recentSuccessRate = data.success_count / (data.success_count + data.failure_count);
    const historicalRate = recentSuccessRate; // Would need more historical data for true comparison

    return {
      pattern,
      trend: recentSuccessRate > historicalRate ? 'improving' : 'degrading',
      currentRate: recentSuccessRate,
      samples: data.success_count + data.failure_count
    };
  }

  /**
   * Get high-confidence patterns
   */
  async getReliablePatterns(minConfidence = 0.8) {
    const learningData = await getLearningData('command_success');

    return learningData
      .filter(d => d.confidence_score >= minConfidence)
      .sort((a, b) => b.confidence_score - a.confidence_score);
  }

  /**
   * Get problematic patterns
   */
  async getProblematicPatterns(maxSuccessRate = 0.5) {
    const learningData = await getLearningData('command_success');

    return learningData
      .filter(d => {
        const total = d.success_count + d.failure_count;
        return total > 0 && d.success_count / total <= maxSuccessRate;
      })
      .sort((a, b) => (a.success_count / (a.success_count + a.failure_count)) - 
                       (b.success_count / (b.success_count + b.failure_count)));
  }

  /**
   * Generate optimization suggestions
   */
  async getOptimizations(command) {
    const pattern = this.extractCommandPattern(command);
    const successRate = await this.getSuccessRate(pattern);
    const trend = await this.analyzeTrend(pattern);
    const similar = await this.findSimilarSuccessful(command);

    const suggestions = [];

    if (successRate.successRate < 0.5) {
      suggestions.push({
        type: 'avoid',
        message: 'This command has low success rate, consider using alternatives',
        severity: 'high'
      });
    }

    if (trend.trend === 'degrading') {
      suggestions.push({
        type: 'investigate',
        message: 'Success rate is degrading, check for environmental changes',
        severity: 'medium'
      });
    }

    if (similar.length > 0) {
      suggestions.push({
        type: 'use_alternative',
        message: 'Similar commands with higher success rates available',
        alternatives: similar.map(s => ({ pattern: s.pattern, rate: s.success_count / (s.success_count + s.failure_count) })),
        severity: 'low'
      });
    }

    return suggestions;
  }

  /**
   * Create learning summary
   */
  async getSummary() {
    const commandPatterns = await getLearningData('command_success');
    const errorPatterns = await getLearningData('error_frequency');
    const servicePatterns = await getLearningData('service_behavior');

    const summary = {
      totalPatterns: commandPatterns.length,
      averageSuccessRate: commandPatterns.length > 0
        ? commandPatterns.reduce((sum, p) => sum + p.successRate, 0) / commandPatterns.length
        : 0,
      reliablePatterns: commandPatterns.filter(p => p.successRate >= this.successThreshold).length,
      problematicPatterns: commandPatterns.filter(p => p.successRate < 0.5).length,
      errorTypes: errorPatterns.length,
      services: new Set(servicePatterns.map(p => p.pattern.split(':')[1])).size,
      lastUpdated: new Date().toISOString()
    };

    return summary;
  }
}

export default Learner;
