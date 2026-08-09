import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { recordObsidianSync } from '../db/history.js';

/**
 * Obsidian synchronization - creates and updates notes automatically
 */
function defaultVaultPath() {
  return path.join(os.homedir(), 'Documents', 'Obsidian Vault');
}

export class ObsidianSync {
  constructor(config = {}) {
    this.vaultPath = config.vaultPath || defaultVaultPath();
    this.notesPath = config.notesPath || 'Brain Control Center';
    this.enabled = config.enabled !== false;
    this.autoCreateFolders = config.autoCreateFolders !== false;
  }

  /**
   * Initialize Obsidian vault connection
   */
  async initialize() {
    if (!this.enabled) return true;

    try {
      await fs.access(this.vaultPath);
      return true;
    } catch (err) {
      console.warn(`Obsidian vault not found at ${this.vaultPath}`);
      return false;
    }
  }

  /**
   * Get full note path
   */
  getNotePath(filename) {
    return path.join(this.vaultPath, this.notesPath, filename);
  }

  /**
   * Ensure directory exists
   */
  async ensureDir(dirPath) {
    if (!this.autoCreateFolders) return;

    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (err) {
      console.error(`Failed to create directory: ${dirPath}`, err);
    }
  }

  /**
   * Create execution note
   */
  async createExecutionNote(execution, template) {
    if (!this.enabled) return null;

    try {
      const timestamp = new Date(execution.startTime);
      const dateFolder = timestamp.toISOString().split('T')[0];
      const filename = `${timestamp.toISOString().replace(/[:.]/g, '-')}_${execution.commandId}.md`;
      const notePath = path.join(this.notesPath, dateFolder, filename);
      const fullPath = this.getNotePath(filename);

      // Create date folder
      await this.ensureDir(path.join(this.vaultPath, this.notesPath, dateFolder));

      // Generate note content
      const content = this.renderTemplate(template, execution);

      // Write file
      await fs.writeFile(fullPath, content, 'utf-8');

      // Record sync
      await recordObsidianSync({
        id: uuidv4(),
        executionId: execution.id,
        vaultPath: this.vaultPath,
        notePath,
        status: 'synced'
      });

      return {
        path: notePath,
        fullPath,
        created: true
      };
    } catch (err) {
      await recordObsidianSync({
        id: uuidv4(),
        executionId: execution.id,
        vaultPath: this.vaultPath,
        notePath: '',
        status: 'error',
        error: err.message
      });

      throw err;
    }
  }

  /**
   * Render template with execution data
   */
  renderTemplate(template, execution) {
    let content = template;

    // Replace variables
    const variables = {
      timestamp: new Date(execution.startTime).toISOString(),
      command: execution.command,
      commandId: execution.commandId,
      status: execution.status,
      duration: execution.durationMs ? `${(execution.durationMs / 1000).toFixed(2)}s` : 'N/A',
      output: execution.output || 'No output',
      error: execution.error || 'No errors',
      service: execution.metadata?.service || 'unknown',
      metadata: JSON.stringify(execution.metadata || {}, null, 2)
    };

    for (const [key, value] of Object.entries(variables)) {
      content = content.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
    }

    return content;
  }

  /**
   * Create or update daily summary note
   */
  async createDailySummary(executions, date = new Date()) {
    if (!this.enabled) return null;

    try {
      const dateStr = date.toISOString().split('T')[0];
      const filename = `${dateStr}_Daily_Summary.md`;
      const notePath = path.join(this.notesPath, 'Daily Summaries', filename);
      const fullPath = this.getNotePath(filename);

      // Create summaries folder
      await this.ensureDir(path.join(this.vaultPath, this.notesPath, 'Daily Summaries'));

      // Generate content
      const content = this.generateDailySummaryContent(executions, dateStr);

      // Write file
      await fs.writeFile(fullPath, content, 'utf-8');

      // Record sync
      await recordObsidianSync({
        id: uuidv4(),
        executionId: `daily_${dateStr}`,
        vaultPath: this.vaultPath,
        notePath,
        status: 'synced'
      });

      return {
        path: notePath,
        fullPath,
        created: true
      };
    } catch (err) {
      console.error('Failed to create daily summary:', err);
      throw err;
    }
  }

  /**
   * Generate daily summary content
   */
  generateDailySummaryContent(executions, dateStr) {
    const successCount = executions.filter(e => e.status === 'success').length;
    const errorCount = executions.filter(e => e.status === 'error').length;
    const totalDuration = executions.reduce((sum, e) => sum + (e.duration_ms || 0), 0);

    let content = `# Daily Summary - ${dateStr}\n\n`;
    content += `**Date:** ${dateStr}\n`;
    content += `**Total Executions:** ${executions.length}\n`;
    content += `**Successful:** ${successCount}\n`;
    content += `**Failed:** ${errorCount}\n`;
    content += `**Total Duration:** ${(totalDuration / 1000).toFixed(2)}s\n`;
    content += `**Success Rate:** ${((successCount / executions.length) * 100).toFixed(1)}%\n\n`;

    // Group by service
    const byService = {};
    executions.forEach(e => {
      const service = e.metadata?.service || 'unknown';
      if (!byService[service]) {
        byService[service] = [];
      }
      byService[service].push(e);
    });

    content += '## By Service\n\n';
    for (const [service, items] of Object.entries(byService)) {
      const svcSuccessCount = items.filter(e => e.status === 'success').length;
      content += `### ${service}\n`;
      content += `- Executions: ${items.length}\n`;
      content += `- Success Rate: ${((svcSuccessCount / items.length) * 100).toFixed(1)}%\n\n`;
    }

    // Recent errors
    const errors = executions.filter(e => e.error);
    if (errors.length > 0) {
      content += '## Errors\n\n';
      errors.slice(0, 5).forEach(e => {
        content += `- **${e.command}**: ${e.error}\n`;
      });
    }

    content += `\n---\n*Generated: ${new Date().toISOString()}*\n`;

    return content;
  }

  /**
   * Create learning summary note
   */
  async createLearningSummary(summary) {
    if (!this.enabled) return null;

    try {
      const dateStr = new Date().toISOString().split('T')[0];
      const filename = `Learning_Summary_${dateStr}.md`;
      const notePath = path.join(this.notesPath, 'Learning', filename);
      const fullPath = this.getNotePath(filename);

      // Create learning folder
      await this.ensureDir(path.join(this.vaultPath, this.notesPath, 'Learning'));

      // Generate content
      const content = this.generateLearningSummaryContent(summary);

      // Write file
      await fs.writeFile(fullPath, content, 'utf-8');

      return {
        path: notePath,
        fullPath,
        created: true
      };
    } catch (err) {
      console.error('Failed to create learning summary:', err);
      throw err;
    }
  }

  /**
   * Generate learning summary content
   */
  generateLearningSummaryContent(summary) {
    const dateStr = new Date().toISOString().split('T')[0];

    let content = `# Learning Summary - ${dateStr}\n\n`;
    content += `**Total Patterns:** ${summary.totalPatterns}\n`;
    content += `**Average Success Rate:** ${(summary.averageSuccessRate * 100).toFixed(1)}%\n`;
    content += `**Reliable Patterns:** ${summary.reliablePatterns}\n`;
    content += `**Problematic Patterns:** ${summary.problematicPatterns}\n`;
    content += `**Error Types:** ${summary.errorTypes}\n`;
    content += `**Services Tracked:** ${summary.services}\n\n`;

    content += '## Insights\n\n';

    if (summary.averageSuccessRate > 0.8) {
      content += '✅ System is running reliably\n';
    } else if (summary.averageSuccessRate < 0.5) {
      content += '⚠️ System has reliability issues\n';
    }

    if (summary.problematicPatterns > 0) {
      content += `⚠️ ${summary.problematicPatterns} patterns need attention\n`;
    }

    content += `\n---\n*Generated: ${new Date().toISOString()}*\n`;

    return content;
  }

  /**
   * Create diagnosis note
   */
  async createDiagnosisNote(diagnosis) {
    if (!this.enabled) return null;

    try {
      const timestamp = new Date();
      const dateFolder = timestamp.toISOString().split('T')[0];
      const filename = `Diagnosis_${timestamp.getTime()}.md`;
      const notePath = path.join(this.notesPath, dateFolder, 'Diagnoses', filename);
      const fullPath = path.join(this.vaultPath, this.notesPath, dateFolder, 'Diagnoses', filename);

      // Create diagnoses folder
      await this.ensureDir(path.dirname(fullPath));

      // Generate content
      const content = this.generateDiagnosisContent(diagnosis);

      // Write file
      await fs.writeFile(fullPath, content, 'utf-8');

      return {
        path: notePath,
        fullPath,
        created: true
      };
    } catch (err) {
      console.error('Failed to create diagnosis note:', err);
      throw err;
    }
  }

  /**
   * Generate diagnosis content
   */
  generateDiagnosisContent(diagnosis) {
    let content = `# Error Diagnosis\n\n`;
    content += `**Time:** ${diagnosis.timestamp}\n`;
    content += `**Error:** ${diagnosis.errorMessage}\n`;
    content += `**Confidence:** ${(diagnosis.confidence * 100).toFixed(1)}%\n\n`;

    if (diagnosis.primary) {
      content += `## Primary Issue\n\n`;
      content += `**Type:** ${diagnosis.primary.errorType}\n`;
      content += `**Service:** ${diagnosis.primary.service}\n`;
      content += `**Severity:** ${diagnosis.primary.severity}\n`;
      content += `**Description:** ${diagnosis.primary.description}\n\n`;
    }

    if (diagnosis.matches.length > 0) {
      content += `## Other Possible Causes\n\n`;
      diagnosis.matches.slice(1, 5).forEach(match => {
        content += `- ${match.description} (${(match.confidence * 100).toFixed(0)}%)\n`;
      });
      content += '\n';
    }

    if (diagnosis.context) {
      content += `## Context\n\n`;
      content += '```json\n';
      content += JSON.stringify(diagnosis.context, null, 2);
      content += '\n```\n\n';
    }

    content += `---\n*Generated: ${new Date().toISOString()}*\n`;

    return content;
  }

  /**
   * Create index note
   */
  async createIndexNote() {
    if (!this.enabled) return null;

    try {
      const filename = 'Index.md';
      const fullPath = this.getNotePath(filename);

      // Create index folder
      await this.ensureDir(path.join(this.vaultPath, this.notesPath));

      const content = this.generateIndexContent();

      // Write file
      await fs.writeFile(fullPath, content, 'utf-8');

      return {
        path: path.join(this.notesPath, filename),
        fullPath,
        created: true
      };
    } catch (err) {
      console.error('Failed to create index note:', err);
      throw err;
    }
  }

  /**
   * Generate index content
   */
  generateIndexContent() {
    let content = `# Brain Control Center\n\n`;
    content += `## Navigation\n\n`;
    content += `- [[Daily Summaries/]] - Daily execution summaries\n`;
    content += `- [[Learning/]] - Learning patterns and insights\n`;
    content += `- [[Diagnoses/]] - Error diagnoses and analysis\n\n`;
    content += `## Recent Activity\n\n`;
    content += `See daily summaries for recent execution history.\n\n`;
    content += `---\n*Last updated: ${new Date().toISOString()}*\n`;

    return content;
  }
}

export default ObsidianSync;
