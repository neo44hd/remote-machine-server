import axios from 'axios';
import Logger from '../utils/logger.js';

const logger = new Logger('GitHubTrendMonitor');

/**
 * GitHub Trend Monitor
 * Monitors repositories, models, tools, security updates, and innovations
 * Useful for the SynK-IA stack
 */
export class GitHubTrendMonitor {
  constructor(config = {}) {
    this.config = {
      token: process.env.GITHUB_TOKEN,
      baseUrl: 'https://api.github.com',
      updateInterval: config.updateInterval || 3600000, // 1 hour
      ...config,
    };

    this.monitored = [];
    this.trends = [];
    this.client = axios.create({
      baseURL: this.config.baseUrl,
      headers: {
        'Authorization': `token ${this.config.token}`,
        'Accept': 'application/vnd.github.v3+json',
      },
    });

    this.monitoringActive = false;
  }

  /**
   * Add a repository or organization to monitor
   */
  addMonitoredRepo(owner, repo) {
    const key = `${owner}/${repo}`;
    if (!this.monitored.find((m) => m.key === key)) {
      this.monitored.push({ owner, repo, key });
      logger.info(`Added monitoring: ${key}`);
    }
  }

  /**
   * Get trending models relevant to AI stack
   */
  async getTrendingModels() {
    try {
      const response = await this.client.get('/search/repositories', {
        params: {
          q: 'language:python stars:>1000 topic:llm OR topic:language-model sort:stars',
          sort: 'stars',
          order: 'desc',
          per_page: 10,
        },
      });

      return {
        success: true,
        models: response.data.items.map((repo) => ({
          name: repo.name,
          owner: repo.owner.login,
          url: repo.html_url,
          stars: repo.stargazers_count,
          description: repo.description,
          language: repo.language,
          updatedAt: repo.updated_at,
        })),
      };
    } catch (error) {
      logger.error('Failed to fetch trending models:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get security alerts for monitored repositories
   */
  async getSecurityAlerts() {
    const alerts = [];

    for (const { owner, repo } of this.monitored) {
      try {
        const response = await this.client.get(
          `/repos/${owner}/${repo}/vulnerability-alerts`
        );

        if (response.data && response.data.length > 0) {
          alerts.push({
            repo: `${owner}/${repo}`,
            vulnerabilities: response.data.length,
            details: response.data,
          });
        }
      } catch (error) {
        logger.warn(`Could not fetch alerts for ${owner}/${repo}:`, error.message);
      }
    }

    return {
      success: alerts.length >= 0,
      alerts,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Get recent releases for monitored repositories
   */
  async getRecentReleases() {
    const releases = [];

    for (const { owner, repo } of this.monitored) {
      try {
        const response = await this.client.get(
          `/repos/${owner}/${repo}/releases`,
          { params: { per_page: 5 } }
        );

        releases.push({
          repo: `${owner}/${repo}`,
          releases: response.data.map((release) => ({
            name: release.name,
            tag: release.tag_name,
            published: release.published_at,
            url: release.html_url,
            prerelease: release.prerelease,
          })),
        });
      } catch (error) {
        logger.warn(`Could not fetch releases for ${owner}/${repo}:`, error.message);
      }
    }

    return {
      success: releases.length >= 0,
      releases,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Get repository statistics
   */
  async getRepoStats(owner, repo) {
    try {
      const [repoData, issuesData, prData] = await Promise.all([
        this.client.get(`/repos/${owner}/${repo}`),
        this.client.get(`/repos/${owner}/${repo}/issues`, {
          params: { state: 'open', per_page: 1 },
        }),
        this.client.get(`/repos/${owner}/${repo}/pulls`, {
          params: { state: 'open', per_page: 1 },
        }),
      ]);

      return {
        success: true,
        repo: `${owner}/${repo}`,
        stats: {
          stars: repoData.data.stargazers_count,
          forks: repoData.data.forks_count,
          watchers: repoData.data.watchers_count,
          openIssues: repoData.data.open_issues_count,
          language: repoData.data.language,
          lastUpdate: repoData.data.updated_at,
          description: repoData.data.description,
          url: repoData.data.html_url,
        },
      };
    } catch (error) {
      logger.error(`Failed to fetch stats for ${owner}/${repo}:`, error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Check for interesting new tools/libraries
   */
  async getTrendingTools() {
    try {
      const response = await this.client.get('/search/repositories', {
        params: {
          q: 'language:javascript OR language:python stars:>500 created:>2024-01-01 sort:stars',
          sort: 'stars',
          order: 'desc',
          per_page: 15,
        },
      });

      return {
        success: true,
        tools: response.data.items.map((repo) => ({
          name: repo.name,
          owner: repo.owner.login,
          url: repo.html_url,
          stars: repo.stargazers_count,
          description: repo.description,
          language: repo.language,
          createdAt: repo.created_at,
        })),
      };
    } catch (error) {
      logger.error('Failed to fetch trending tools:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Start continuous monitoring
   */
  startMonitoring() {
    if (this.monitoringActive) {
      logger.warn('Monitoring already active');
      return;
    }

    this.monitoringActive = true;
    logger.info('GitHub trend monitoring started');

    // Run initial check
    this._performMonitoring();

    // Schedule periodic checks
    this.monitoringInterval = setInterval(
      () => this._performMonitoring(),
      this.config.updateInterval
    );
  }

  /**
   * Stop monitoring
   */
  stopMonitoring() {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    this.monitoringActive = false;
    logger.info('GitHub trend monitoring stopped');
  }

  /**
   * Perform monitoring checks
   * @private
   */
  async _performMonitoring() {
    try {
      logger.debug('Performing trend analysis...');

      const [models, tools, releases, security] = await Promise.all([
        this.getTrendingModels(),
        this.getTrendingTools(),
        this.getRecentReleases(),
        this.getSecurityAlerts(),
      ]);

      this.trends = {
        timestamp: new Date().toISOString(),
        models: models.success ? models.models : [],
        tools: tools.success ? tools.tools : [],
        releases: releases.success ? releases.releases : [],
        security: security.success ? security.alerts : [],
      };

      logger.info('Trend analysis complete', {
        models: this.trends.models.length,
        tools: this.trends.tools.length,
        releases: this.trends.releases.length,
        alerts: this.trends.security.length,
      });
    } catch (error) {
      logger.error('Monitoring check failed:', error.message);
    }
  }

  /**
   * Get current trends
   */
  getTrends() {
    return this.trends;
  }

  /**
   * Get monitoring status
   */
  getStatus() {
    return {
      active: this.monitoringActive,
      monitored: this.monitored.length,
      repositories: this.monitored,
      lastUpdate: this.trends.timestamp || null,
      trendCount: {
        models: this.trends.models?.length || 0,
        tools: this.trends.tools?.length || 0,
        releases: this.trends.releases?.length || 0,
        securityAlerts: this.trends.security?.length || 0,
      },
    };
  }
}

export default GitHubTrendMonitor;
