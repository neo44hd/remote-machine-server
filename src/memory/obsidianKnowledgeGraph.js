import fs from 'fs/promises';
import path from 'path';
import Logger from '../utils/logger.js';

const logger = new Logger('ObsidianKnowledgeGraph');

/**
 * Obsidian Knowledge Graph
 * Persistent memory system for:
 * - Command executions and results
 * - System decisions and repairs
 * - Learned patterns and optimizations
 * - GitHub trends and updates
 * - Performance benchmarks
 */
export class ObsidianKnowledgeGraph {
  constructor(vaultPath) {
    this.vaultPath = vaultPath.replace('~', process.env.HOME);
    this.brainsPath = path.join(this.vaultPath, 'Brain');
    this.initialized = false;
  }

  /**
   * Initialize vault structure
   */
  async initialize() {
    try {
      await this._ensureDirectory(this.brainsPath);
      await this._ensureDirectory(path.join(this.brainsPath, 'Logs'));
      await this._ensureDirectory(path.join(this.brainsPath, 'Decisions'));
      await this._ensureDirectory(path.join(this.brainsPath, 'Learnings'));
      await this._ensureDirectory(path.join(this.brainsPath, 'Trends'));
      await this._ensureDirectory(path.join(this.brainsPath, 'Benchmarks'));
      await this._ensureDirectory(path.join(this.brainsPath, 'Repairs'));

      this.initialized = true;
      logger.info('Obsidian Knowledge Graph initialized');
    } catch (error) {
      logger.error('Failed to initialize Knowledge Graph:', error.message);
      throw error;
    }
  }

  /**
   * Log command execution
   */
  async logCommand(execution) {
    if (!this.initialized) await this.initialize();

    try {
      const date = new Date().toISOString().split('T')[0];
      const filename = `command-${execution.commandId}-${Date.now()}`;
      const filepath = path.join(this.brainsPath, 'Logs', `${filename}.md`);

      const content = this._buildCommandNote(execution);
      await fs.writeFile(filepath, content, 'utf8');

      logger.debug(`Logged command: ${filename}`);
      return { success: true, filepath };
    } catch (error) {
      logger.error('Failed to log command:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Record a system decision
   */
  async recordDecision(decision) {
    if (!this.initialized) await this.initialize();

    try {
      const filename = `decision-${decision.id || Date.now()}`;
      const filepath = path.join(this.brainsPath, 'Decisions', `${filename}.md`);

      const content = this._buildDecisionNote(decision);
      await fs.writeFile(filepath, content, 'utf8');

      logger.info(`Recorded decision: ${decision.title}`);
      return { success: true, filepath };
    } catch (error) {
      logger.error('Failed to record decision:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Record a learned pattern or repair
   */
  async recordLearning(learning) {
    if (!this.initialized) await this.initialize();

    try {
      const filename = `learning-${learning.id || Date.now()}`;
      const filepath = path.join(this.brainsPath, 'Learnings', `${filename}.md`);

      const content = this._buildLearningNote(learning);
      await fs.writeFile(filepath, content, 'utf8');

      logger.info(`Recorded learning: ${learning.topic}`);
      return { success: true, filepath };
    } catch (error) {
      logger.error('Failed to record learning:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Record GitHub trends
   */
  async recordTrends(trends) {
    if (!this.initialized) await this.initialize();

    try {
      const date = new Date().toISOString().split('T')[0];
      const filename = `trends-${date}`;
      const filepath = path.join(this.brainsPath, 'Trends', `${filename}.md`);

      const content = this._buildTrendsNote(trends);
      await fs.writeFile(filepath, content, 'utf8');

      logger.info(`Recorded trends for ${date}`);
      return { success: true, filepath };
    } catch (error) {
      logger.error('Failed to record trends:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Record a repair action
   */
  async recordRepair(repair) {
    if (!this.initialized) await this.initialize();

    try {
      const filename = `repair-${repair.id || Date.now()}`;
      const filepath = path.join(this.brainsPath, 'Repairs', `${filename}.md`);

      const content = this._buildRepairNote(repair);
      await fs.writeFile(filepath, content, 'utf8');

      logger.info(`Recorded repair: ${repair.issue}`);
      return { success: true, filepath };
    } catch (error) {
      logger.error('Failed to record repair:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Record a performance benchmark
   */
  async recordBenchmark(benchmark) {
    if (!this.initialized) await this.initialize();

    try {
      const filename = `benchmark-${benchmark.name}-${Date.now()}`;
      const filepath = path.join(this.brainsPath, 'Benchmarks', `${filename}.md`);

      const content = this._buildBenchmarkNote(benchmark);
      await fs.writeFile(filepath, content, 'utf8');

      logger.info(`Recorded benchmark: ${benchmark.name}`);
      return { success: true, filepath };
    } catch (error) {
      logger.error('Failed to record benchmark:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Search knowledge graph
   */
  async search(query, type = null) {
    if (!this.initialized) await this.initialize();

    try {
      const results = [];
      const logsDir = path.join(this.brainsPath, type || '');

      const entries = await fs.readdir(logsDir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith('.md')) {
          const content = await fs.readFile(
            path.join(logsDir, entry.name),
            'utf8'
          );

          if (content.toLowerCase().includes(query.toLowerCase())) {
            results.push({
              file: entry.name,
              path: path.join(logsDir, entry.name),
            });
          }
        }
      }

      logger.debug(`Found ${results.length} results for query: "${query}"`);
      return { success: true, results };
    } catch (error) {
      logger.error('Search failed:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get all recent notes
   */
  async getRecent(type = null, limit = 10) {
    if (!this.initialized) await this.initialize();

    try {
      const dir = type
        ? path.join(this.brainsPath, type)
        : this.brainsPath;

      const files = await fs.readdir(dir);
      const mdFiles = files
        .filter((f) => f.endsWith('.md'))
        .sort()
        .reverse()
        .slice(0, limit);

      return { success: true, files: mdFiles, count: mdFiles.length };
    } catch (error) {
      logger.error('Failed to get recent notes:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get vault statistics
   */
  async getStats() {
    if (!this.initialized) await this.initialize();

    try {
      const stats = {
        logs: await this._countFiles(path.join(this.brainsPath, 'Logs')),
        decisions: await this._countFiles(path.join(this.brainsPath, 'Decisions')),
        learnings: await this._countFiles(path.join(this.brainsPath, 'Learnings')),
        trends: await this._countFiles(path.join(this.brainsPath, 'Trends')),
        benchmarks: await this._countFiles(path.join(this.brainsPath, 'Benchmarks')),
        repairs: await this._countFiles(path.join(this.brainsPath, 'Repairs')),
      };

      return { success: true, stats };
    } catch (error) {
      logger.error('Failed to get stats:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Build command note markdown
   * @private
   */
  _buildCommandNote(execution) {
    const {
      commandId,
      status,
      output,
      error,
      duration,
      timestamp,
      params,
    } = execution;

    return `---
type: command_execution
command_id: ${commandId}
status: ${status}
timestamp: ${timestamp}
duration_ms: ${duration}
---

# Command: ${commandId}

**Status:** ${status === 'success' ? '✅' : '❌'} ${status}
**Duration:** ${duration}ms
**Time:** ${timestamp}

## Parameters
\`\`\`json
${JSON.stringify(params, null, 2)}
\`\`\`

## Output
${output ? `\`\`\`\n${output}\n\`\`\`` : 'No output'}

${error ? `## Error\n\`\`\`\n${error}\n\`\`\`` : ''}

## Tags
#command #execution #${status}
`;
  }

  /**
   * Build decision note markdown
   * @private
   */
  _buildDecisionNote(decision) {
    const { title, description, rationale, alternatives, timestamp } = decision;

    return `---
type: decision
title: ${title}
timestamp: ${timestamp || new Date().toISOString()}
---

# ${title}

## Description
${description}

## Rationale
${rationale}

## Alternatives Considered
${alternatives?.map((alt) => `- ${alt}`).join('\n') || 'None'}

## Tags
#decision #system
`;
  }

  /**
   * Build learning note markdown
   * @private
   */
  _buildLearningNote(learning) {
    const { topic, content, timestamp, source } = learning;

    return `---
type: learning
topic: ${topic}
timestamp: ${timestamp || new Date().toISOString()}
source: ${source || 'unknown'}
---

# Learning: ${topic}

${content}

## Tags
#learning #pattern
`;
  }

  /**
   * Build trends note markdown
   * @private
   */
  _buildTrendsNote(trends) {
    const { models, tools, releases, security } = trends;

    return `---
type: trends_report
timestamp: ${new Date().toISOString()}
---

# GitHub Trends Report

## Trending Models
${models?.slice(0, 5).map((m) => `- [${m.name}](${m.url}) (⭐ ${m.stars})`).join('\n')}

## Trending Tools
${tools?.slice(0, 5).map((t) => `- [${t.name}](${t.url}) (⭐ ${t.stars})`).join('\n')}

## Recent Releases
${releases?.flatMap((r) =>
  r.releases.map((rel) => `- ${r.repo}: ${rel.tag}`)
).slice(0, 5).join('\n')}

## Security Alerts
${security?.map((s) => `- ${s.repo}: ${s.vulnerabilities} vulnerabilities`).join('\n') || 'None'}

## Tags
#trends #github #monitor
`;
  }

  /**
   * Build repair note markdown
   * @private
   */
  _buildRepairNote(repair) {
    const { issue, solution, success, timestamp } = repair;

    return `---
type: repair
issue: ${issue}
success: ${success}
timestamp: ${timestamp || new Date().toISOString()}
---

# Repair: ${issue}

**Status:** ${success ? '✅ Fixed' : '❌ Failed'}

## Issue
${issue}

## Solution Applied
${solution}

## Tags
#repair #auto-heal #${success ? 'success' : 'failure'}
`;
  }

  /**
   * Build benchmark note markdown
   * @private
   */
  _buildBenchmarkNote(benchmark) {
    const { name, metrics, timestamp } = benchmark;

    return `---
type: benchmark
name: ${name}
timestamp: ${timestamp || new Date().toISOString()}
---

# Benchmark: ${name}

\`\`\`json
${JSON.stringify(metrics, null, 2)}
\`\`\`

## Tags
#benchmark #performance
`;
  }

  /**
   * Ensure directory exists
   * @private
   */
  async _ensureDirectory(dirPath) {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }

  /**
   * Count files in directory
   * @private
   */
  async _countFiles(dirPath) {
    try {
      const files = await fs.readdir(dirPath);
      return files.filter((f) => f.endsWith('.md')).length;
    } catch {
      return 0;
    }
  }
}

export default ObsidianKnowledgeGraph;
