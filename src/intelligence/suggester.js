import { v4 as uuidv4 } from 'uuid';
import { getExecutionHistory, getLearningData } from '../db/history.js';

/**
 * Suggester - generates intelligent recommendations based on state and history
 */
export class Suggester {
  constructor() {
    this.suggestionCache = new Map();
    this.cacheDurationMs = 60000; // Cache for 60 seconds
  }

  /**
   * Get smart suggestions based on current context
   */
  async getSuggestions(context = {}) {
    const cacheKey = JSON.stringify(context);

    // Check cache
    if (this.suggestionCache.has(cacheKey)) {
      const cached = this.suggestionCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheDurationMs) {
        return cached.data;
      }
    }

    const suggestions = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      suggestions: []
    };

    // Gather suggestions from various sources
    const allSuggestions = [];

    // 1. Frequency-based suggestions
    allSuggestions.push(
      ...await this.frequencyBasedSuggestions(context)
    );

    // 2. Error-based suggestions
    allSuggestions.push(
      ...await this.errorBasedSuggestions(context)
    );

    // 3. Performance-based suggestions
    allSuggestions.push(
      ...await this.performanceBasedSuggestions(context)
    );

    // 4. Timing-based suggestions
    allSuggestions.push(
      ...await this.timingBasedSuggestions(context)
    );

    // De-duplicate and rank suggestions
    suggestions.suggestions = this.rankSuggestions(allSuggestions);

    // Cache result
    this.suggestionCache.set(cacheKey, {
      data: suggestions,
      timestamp: Date.now()
    });

    return suggestions;
  }

  /**
   * Frequency-based suggestions (what commands run often?)
   */
  async frequencyBasedSuggestions(context) {
    const suggestions = [];
    const limit = context.limit || 100;

    try {
      const history = await getExecutionHistory({
        limit,
        status: 'success'
      });

      const commandFreq = {};
      history.forEach(h => {
        commandFreq[h.command] = (commandFreq[h.command] || 0) + 1;
      });

      const topCommands = Object.entries(commandFreq)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      for (const [command, count] of topCommands) {
        if (count >= 2) {
          suggestions.push({
            id: uuidv4(),
            type: 'frequent_command',
            priority: 'medium',
            title: 'Frequently Used Command',
            message: `You often run: "${command}" (${count} times)`,
            action: 'run_command',
            params: { command },
            confidence: Math.min(1, count / 10)
          });
        }
      }
    } catch (err) {
      // Ignore errors
    }

    return suggestions;
  }

  /**
   * Error-based suggestions (avoid known problematic commands)
   */
  async errorBasedSuggestions(context) {
    const suggestions = [];

    try {
      const history = await getExecutionHistory({
        status: 'error',
        limit: 50
      });

      const errorPatterns = {};
      history.forEach(h => {
        if (h.error) {
          errorPatterns[h.command] = (errorPatterns[h.command] || 0) + 1;
        }
      });

      // Commands with high error rates
      Object.entries(errorPatterns)
        .filter(([_, count]) => count >= 2)
        .forEach(([command, count]) => {
          suggestions.push({
            id: uuidv4(),
            type: 'problematic_command',
            priority: 'high',
            title: 'Warning: Problematic Command',
            message: `This command has failed ${count} times: "${command}"`,
            action: 'avoid_or_debug',
            params: { command },
            severity: Math.min(1, count / 5)
          });
        });
    } catch (err) {
      // Ignore errors
    }

    return suggestions;
  }

  /**
   * Performance-based suggestions
   */
  async performanceBasedSuggestions(context) {
    const suggestions = [];

    try {
      const history = await getExecutionHistory({ limit: 50 });

      // Find slow commands
      const slowCommands = history
        .filter(h => h.duration_ms && h.duration_ms > 5000)
        .sort((a, b) => b.duration_ms - a.duration_ms)
        .slice(0, 3);

      for (const cmd of slowCommands) {
        suggestions.push({
          id: uuidv4(),
          type: 'slow_command',
          priority: 'low',
          title: 'Slow Command Detected',
          message: `Command took ${(cmd.duration_ms / 1000).toFixed(1)}s: "${cmd.command}"`,
          action: 'optimize',
          params: { command: cmd.command, duration: cmd.duration_ms }
        });
      }

      // Find commands with variable performance
      const allCommands = {};
      history.forEach(h => {
        if (!allCommands[h.command]) {
          allCommands[h.command] = [];
        }
        if (h.duration_ms) {
          allCommands[h.command].push(h.duration_ms);
        }
      });

      // Calculate variance
      Object.entries(allCommands).forEach(([command, durations]) => {
        if (durations.length >= 3) {
          const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
          const variance = durations.reduce((sum, d) => sum + Math.pow(d - avg, 2), 0) / durations.length;
          const stdDev = Math.sqrt(variance);
          const cv = stdDev / avg; // Coefficient of variation

          if (cv > 0.5) {
            suggestions.push({
              id: uuidv4(),
              type: 'variable_performance',
              priority: 'medium',
              title: 'Variable Performance',
              message: `Command performance varies: ${Math.round(cv * 100)}% variance`,
              action: 'investigate',
              params: { command, variance: cv, avgDuration: avg }
            });
          }
        }
      });
    } catch (err) {
      // Ignore errors
    }

    return suggestions;
  }

  /**
   * Timing-based suggestions
   */
  async timingBasedSuggestions(context) {
    const suggestions = [];

    try {
      const now = new Date();
      const hourAgo = new Date(now - 3600000);

      const recentHistory = await getExecutionHistory({
        fromDate: hourAgo.toISOString(),
        limit: 100
      });

      // Count executions per hour
      const executionCount = recentHistory.length;

      if (executionCount > 10) {
        suggestions.push({
          id: uuidv4(),
          type: 'high_activity',
          priority: 'low',
          title: 'High Activity Detected',
          message: `${executionCount} executions in the last hour`,
          action: 'review_activity'
        });
      }

      // Check for time-based patterns
      const timePatterns = {};
      recentHistory.forEach(h => {
        const hour = new Date(h.created_at).getHours();
        if (!timePatterns[hour]) {
          timePatterns[hour] = 0;
        }
        timePatterns[hour]++;
      });

      const busyHours = Object.entries(timePatterns)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 1);

      if (busyHours.length > 0 && busyHours[0][1] > 5) {
        suggestions.push({
          id: uuidv4(),
          type: 'busy_period',
          priority: 'low',
          title: 'Peak Usage Hours',
          message: `You're most active around hour ${busyHours[0][0]}`,
          action: 'schedule_maintenance'
        });
      }
    } catch (err) {
      // Ignore errors
    }

    return suggestions;
  }

  /**
   * Rank suggestions by priority and confidence
   */
  rankSuggestions(allSuggestions) {
    const priorityScore = { high: 3, medium: 2, low: 1 };
    const typeScore = {
      'problematic_command': 10,
      'error_based': 8,
      'frequent_command': 5,
      'slow_command': 4,
      'variable_performance': 3,
      'high_activity': 2,
      'busy_period': 1
    };

    return allSuggestions
      .map(s => ({
        ...s,
        score: (priorityScore[s.priority] || 1) * (typeScore[s.type] || 1) * (s.confidence || 0.8)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }

  /**
   * Get service-specific suggestions
   */
  async getServiceSuggestions(service) {
    const suggestions = [];

    try {
      const history = await getExecutionHistory({ limit: 100 });
      const serviceHistory = history.filter(h => h.metadata?.service === service);

      if (serviceHistory.length === 0) {
        suggestions.push({
          id: uuidv4(),
          type: 'new_service',
          priority: 'low',
          title: 'Service Not Yet Used',
          message: `No executions for ${service} service yet`,
          action: 'get_started'
        });
        return suggestions;
      }

      const successCount = serviceHistory.filter(h => h.status === 'success').length;
      const successRate = successCount / serviceHistory.length;

      if (successRate < 0.5) {
        suggestions.push({
          id: uuidv4(),
          type: 'service_reliability',
          priority: 'high',
          title: 'Service Reliability Issue',
          message: `${service} has ${Math.round(successRate * 100)}% success rate`,
          action: 'troubleshoot_service'
        });
      }

      // Check for service performance
      const avgDuration = serviceHistory
        .filter(h => h.duration_ms)
        .reduce((sum, h) => sum + h.duration_ms, 0) / serviceHistory.length;

      if (avgDuration > 10000) {
        suggestions.push({
          id: uuidv4(),
          type: 'service_performance',
          priority: 'medium',
          title: 'Slow Service',
          message: `${service} averages ${(avgDuration / 1000).toFixed(1)}s per execution`,
          action: 'optimize_service'
        });
      }
    } catch (err) {
      // Ignore errors
    }

    return suggestions;
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.suggestionCache.clear();
  }

  /**
   * Get cache stats
   */
  getCacheStats() {
    return {
      cacheSize: this.suggestionCache.size,
      cacheItems: Array.from(this.suggestionCache.keys()).length
    };
  }
}

export default Suggester;
