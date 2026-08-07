import { EventEmitter } from 'events';
import path from 'path';
import fs from 'fs/promises';

/**
 * Giphify Connector
 * Generates GIFs and animations for visual documentation and sharing
 * Used as visual layer for SynOS: proof, tutorials, trending, error diagnosis
 */
export class GiphifyConnector extends EventEmitter {
  constructor(config = {}) {
    super();
    this.templates = new Map();
    this.outputDir = config.outputDir || './gifs';
    this.quality = config.quality || 'high'; // low, medium, high
    this.animationSpeed = config.animationSpeed || 100; // milliseconds per frame
    this.formats = config.formats || ['gif']; // gif, mp4, webp
    this.obsidianEmbedding = config.obsidianEmbedding || true;
    this.frameBuffer = [];
    this.isProcessing = false;
    this.lastError = null;

    this.initializeTemplates();
  }

  /**
   * Initialize built-in templates for common GIF types
   */
  initializeTemplates() {
    // Workflow execution template
    this.templates.set('workflow', {
      type: 'workflow',
      title: 'Workflow Execution',
      frames: [
        { label: 'Start', color: '#00ff88', icon: '▶️' },
        { label: 'Running', color: '#00d4ff', icon: '⏳' },
        { label: 'Complete', color: '#51cf66', icon: '✓' },
      ],
      duration: 3000,
    });

    // Error diagnosis template
    this.templates.set('error', {
      type: 'error',
      title: 'Error Diagnosis',
      frames: [
        { label: 'Error Detected', color: '#ff6b6b', icon: '⚠️' },
        { label: 'Diagnosing', color: '#ffa500', icon: '🔍' },
        { label: 'Solution Found', color: '#51cf66', icon: '💡' },
        { label: 'Repaired', color: '#00ff88', icon: '✓' },
      ],
      duration: 4000,
    });

    // Performance metrics template
    this.templates.set('metrics', {
      type: 'metrics',
      title: 'Performance Metrics',
      frames: [
        { label: 'CPU: 20%', bar: 20, color: '#00ff88' },
        { label: 'CPU: 45%', bar: 45, color: '#00d4ff' },
        { label: 'CPU: 60%', bar: 60, color: '#ffa500' },
        { label: 'CPU: 35%', bar: 35, color: '#00ff88' },
      ],
      duration: 2000,
    });

    // Dashboard status template
    this.templates.set('dashboard', {
      type: 'dashboard',
      title: 'Dashboard Status Update',
      frames: [
        { label: 'Services Loading', icon: '⏳', count: 0 },
        { label: 'Services Checking', icon: '🔍', count: 3 },
        { label: 'Services Online', icon: '✓', count: 7 },
      ],
      duration: 3000,
    });

    // GitHub trends template
    this.templates.set('trends', {
      type: 'trends',
      title: 'GitHub Trending',
      frames: [
        { label: 'Stars: 1.5K', bar: 30, color: '#ffd700' },
        { label: 'Stars: 2.3K', bar: 46, color: '#ffd700' },
        { label: 'Stars: 3.1K', bar: 62, color: '#00d4ff' },
        { label: 'Stars: 4.2K', bar: 84, color: '#00ff88' },
      ],
      duration: 3000,
    });
  }

  /**
   * Get available templates
   */
  getTemplates() {
    return Array.from(this.templates.entries()).map(([id, template]) => ({
      id,
      ...template,
    }));
  }

  /**
   * Generate GIF from frames
   */
  async generateGIF(data) {
    const {
      templateId,
      title = 'SynOS Animation',
      frames = [],
      duration = 3000,
      outputName = `synos_${Date.now()}`,
    } = data;

    try {
      this.isProcessing = true;

      // Get template or use provided frames
      let gifFrames = frames;
      if (templateId && this.templates.has(templateId)) {
        const template = this.templates.get(templateId);
        gifFrames = template.frames;
      }

      // Build frame data
      const frameData = this.buildFrameData(gifFrames, title, duration);

      // Generate GIF (simulate - in real implementation would use imagemagick/ffmpeg)
      const gifPath = path.join(this.outputDir, `${outputName}.gif`);
      await this.ensureOutputDir();

      // For now, store frame metadata as JSON representation
      await fs.writeFile(
        gifPath,
        JSON.stringify(frameData, null, 2),
        'utf8'
      );

      this.emit('gif:generated', {
        path: gifPath,
        name: outputName,
        template: templateId,
        frames: gifFrames.length,
        duration,
        timestamp: new Date(),
      });

      return {
        success: true,
        path: gifPath,
        name: outputName,
        frames: gifFrames.length,
        size: frameData.totalSize,
      };
    } catch (error) {
      this.lastError = error.message;
      this.emit('error', { operation: 'generateGIF', error: error.message });
      throw error;
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Build frame data structure
   */
  buildFrameData(frames, title, duration) {
    const frameCount = frames.length;
    const frameDuration = duration / frameCount;

    return {
      metadata: {
        title,
        created: new Date().toISOString(),
        duration,
        frameCount,
        frameDuration: Math.round(frameDuration),
        quality: this.quality,
      },
      frames: frames.map((frame, index) => ({
        number: index + 1,
        delay: Math.round(frameDuration),
        ...frame,
      })),
      totalSize: JSON.stringify(frames).length,
    };
  }

  /**
   * Generate workflow execution GIF
   */
  async generateWorkflowGIF(workflowData) {
    const {
      name = 'Workflow',
      steps = [],
      status = 'completed',
      duration = 3000,
    } = workflowData;

    const frames = steps.map((step, index) => ({
      label: step.name || `Step ${index + 1}`,
      description: step.description || '',
      status: step.status || 'completed',
      duration: step.duration || 0,
      icon: step.status === 'error' ? '❌' : '✓',
      color: step.status === 'error' ? '#ff6b6b' : '#00ff88',
    }));

    return this.generateGIF({
      templateId: 'workflow',
      title: `Workflow: ${name}`,
      frames,
      duration,
      outputName: `workflow_${name.replace(/\s+/g, '_')}_${Date.now()}`,
    });
  }

  /**
   * Generate error diagnosis GIF
   */
  async generateErrorDiagnosisGIF(errorData) {
    const {
      errorMessage = 'Unknown Error',
      diagnosis = 'Diagnosing...',
      solution = 'Solution',
      repaired = false,
    } = errorData;

    const frames = [
      {
        label: 'Error Detected',
        description: errorMessage,
        color: '#ff6b6b',
        icon: '⚠️',
      },
      {
        label: 'Diagnosing',
        description: diagnosis,
        color: '#ffa500',
        icon: '🔍',
      },
      {
        label: 'Solution Found',
        description: solution,
        color: '#51cf66',
        icon: '💡',
      },
    ];

    if (repaired) {
      frames.push({
        label: 'Repaired',
        description: 'Error auto-healed',
        color: '#00ff88',
        icon: '✓',
      });
    }

    return this.generateGIF({
      templateId: 'error',
      title: 'Error Diagnosis & Repair',
      frames,
      duration: frames.length * 1000,
      outputName: `error_diagnosis_${Date.now()}`,
    });
  }

  /**
   * Generate metrics animation GIF
   */
  async generateMetricsGIF(metricsData) {
    const {
      metricName = 'Metric',
      values = [],
      labels = [],
      duration = 3000,
    } = metricsData;

    const frames = values.map((value, index) => ({
      label: labels[index] || `Data Point ${index + 1}`,
      bar: Math.min(value, 100),
      color: value > 80 ? '#ff6b6b' : value > 50 ? '#ffa500' : '#00ff88',
      value: value.toFixed(1),
    }));

    return this.generateGIF({
      templateId: 'metrics',
      title: `Metrics: ${metricName}`,
      frames,
      duration,
      outputName: `metrics_${metricName.replace(/\s+/g, '_')}_${Date.now()}`,
    });
  }

  /**
   * Generate dashboard snapshot GIF
   */
  async generateDashboardSnapshotGIF(dashboardState) {
    const { title = 'Dashboard Snapshot', services = [], timestamp = new Date() } = dashboardState;

    const onlineCount = services.filter((s) => s.status === 'online').length;

    const frames = [
      {
        label: 'Dashboard Loading',
        icon: '⏳',
        services: 0,
        percentage: 0,
      },
      {
        label: `Services Checking (${Math.floor((onlineCount / services.length) * 50)}%)`,
        icon: '🔍',
        services: Math.floor((onlineCount / services.length) * 50),
        percentage: 50,
      },
      {
        label: `Services Online (${onlineCount}/${services.length})`,
        icon: '✓',
        services: onlineCount,
        percentage: 100,
      },
    ];

    return this.generateGIF({
      templateId: 'dashboard',
      title,
      frames,
      duration: 3000,
      outputName: `dashboard_snapshot_${Date.now()}`,
    });
  }

  /**
   * Generate GitHub trends animation
   */
  async generateTrendsGIF(trendsData) {
    const { repos = [], period = '24h', duration = 4000 } = trendsData;

    // Animate star count growth
    const frames = repos.slice(0, 5).map((repo, index) => ({
      label: `${repo.name}: ${repo.stars}⭐`,
      bar: Math.min(Math.floor((repo.stars / 10000) * 100), 100),
      color: index % 2 === 0 ? '#ffd700' : '#00d4ff',
      repo: repo.name,
      stars: repo.stars,
    }));

    return this.generateGIF({
      templateId: 'trends',
      title: `GitHub Trending (${period})`,
      frames,
      duration,
      outputName: `trends_${period}_${Date.now()}`,
    });
  }

  /**
   * Export GIF to multiple formats
   */
  async exportToFormats(gifPath, formats = ['gif']) {
    const exports = {};

    for (const format of formats) {
      const exportPath = gifPath.replace('.gif', `.${format}`);
      try {
        // In real implementation, convert using ffmpeg/imagemagick
        // For now, copy file with new extension
        const content = await fs.readFile(gifPath, 'utf8');
        await fs.writeFile(exportPath, content, 'utf8');

        exports[format] = {
          path: exportPath,
          success: true,
        };

        this.emit('gif:exported', {
          format,
          path: exportPath,
          timestamp: new Date(),
        });
      } catch (error) {
        exports[format] = {
          error: error.message,
          success: false,
        };
      }
    }

    return exports;
  }

  /**
   * Create Obsidian markdown embed
   */
  createObsidianEmbed(gifPath, title = 'Animation') {
    const fileName = path.basename(gifPath);
    return `![${title}](${fileName})\n\n> Generated by SynOS Giphify at ${new Date().toISOString()}`;
  }

  /**
   * List generated GIFs
   */
  async listGeneratedGIFs() {
    try {
      await this.ensureOutputDir();
      const files = await fs.readdir(this.outputDir);
      const gifFiles = files.filter((f) => f.endsWith('.gif'));

      return gifFiles.map((file) => ({
        name: file,
        path: path.join(this.outputDir, file),
      }));
    } catch (error) {
      this.lastError = error.message;
      return [];
    }
  }

  /**
   * Clean up old GIFs
   */
  async cleanupOldGIFs(maxAgeHours = 24) {
    try {
      await this.ensureOutputDir();
      const files = await fs.readdir(this.outputDir);
      const now = Date.now();
      const maxAge = maxAgeHours * 60 * 60 * 1000;

      let deleted = 0;
      for (const file of files) {
        const filePath = path.join(this.outputDir, file);
        const stats = await fs.stat(filePath);
        if (now - stats.mtimeMs > maxAge) {
          await fs.unlink(filePath);
          deleted++;
        }
      }

      this.emit('cleanup:completed', {
        deleted,
        timestamp: new Date(),
      });

      return { deleted, total: files.length };
    } catch (error) {
      this.lastError = error.message;
      throw error;
    }
  }

  /**
   * Ensure output directory exists
   */
  async ensureOutputDir() {
    try {
      await fs.mkdir(this.outputDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }

  /**
   * Get connector health status
   */
  async getHealth() {
    try {
      await this.ensureOutputDir();
      const gifs = await this.listGeneratedGIFs();

      return {
        status: 'online',
        generatedGIFs: gifs.length,
        outputDirectory: this.outputDir,
        quality: this.quality,
        templates: this.templates.size,
        isProcessing: this.isProcessing,
      };
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
      };
    }
  }

  /**
   * Validate configuration
   */
  async validate() {
    const errors = [];

    if (!this.outputDir) {
      errors.push('Output directory not configured');
    }

    if (!['low', 'medium', 'high'].includes(this.quality)) {
      errors.push(`Invalid quality setting: ${this.quality}`);
    }

    try {
      await this.ensureOutputDir();
    } catch (error) {
      errors.push(`Cannot create output directory: ${error.message}`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

export default GiphifyConnector;
