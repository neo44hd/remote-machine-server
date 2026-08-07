import { EventEmitter } from 'events';

/**
 * Cloudflare Connector
 * Manages DNS records, tunnels, workers, and infrastructure
 */
export class CloudflareConnector extends EventEmitter {
  constructor(config = {}) {
    super();
    this.apiToken = config.apiToken || process.env.CF_API_TOKEN;
    this.zoneId = config.zoneId || process.env.CF_ZONE_ID;
    this.accountId = config.accountId || process.env.CF_ACCOUNT_ID;
    this.baseUrl = 'https://api.cloudflare.com/client/v4';
    this.rateLimit = { max: 5, window: 60000 }; // 5 per minute
    this.requestCount = 0;
    this.lastReset = Date.now();
    this.isInitialized = false;
    this.lastError = null;

    if (!this.apiToken) {
      this.lastError = 'CF_API_TOKEN not configured';
    }
  }

  /**
   * Check if connector is online and configured
   */
  async isOnline() {
    try {
      if (!this.apiToken) {
        return false;
      }

      const response = await this.request('GET', '/user/tokens/verify');
      this.isInitialized = response.success;
      return response.success;
    } catch (error) {
      this.lastError = error.message;
      return false;
    }
  }

  /**
   * Make authenticated request to Cloudflare API
   */
  async request(method, endpoint, body = null) {
    // Rate limiting
    const now = Date.now();
    if (now - this.lastReset > this.rateLimit.window) {
      this.requestCount = 0;
      this.lastReset = now;
    }

    if (this.requestCount >= this.rateLimit.max) {
      throw new Error(`Rate limit exceeded: ${this.rateLimit.max} requests per minute`);
    }

    this.requestCount++;

    const headers = {
      'Authorization': `Bearer ${this.apiToken}`,
      'Content-Type': 'application/json',
    };

    const options = {
      method,
      headers,
      timeout: 10000,
    };

    if (body && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
      options.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, options);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(`Cloudflare API error: ${data.errors?.[0]?.message || response.statusText}`);
      }

      return data;
    } catch (error) {
      this.emit('error', { endpoint, method, error: error.message });
      throw error;
    }
  }

  /**
   * ============ DNS RECORDS ============
   */

  /**
   * List all DNS records in zone
   */
  async listDNSRecords(filters = {}) {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const params = new URLSearchParams();
    if (filters.type) params.append('type', filters.type);
    if (filters.name) params.append('name', filters.name);
    if (filters.match) params.append('match', filters.match);

    const response = await this.request('GET', `/zones/${this.zoneId}/dns_records?${params}`);
    return response.result || [];
  }

  /**
   * Get specific DNS record
   */
  async getDNSRecord(recordId) {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const response = await this.request('GET', `/zones/${this.zoneId}/dns_records/${recordId}`);
    return response.result;
  }

  /**
   * Create new DNS record
   */
  async createDNSRecord(record) {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const payload = {
      type: record.type, // A, AAAA, CNAME, MX, TXT, etc
      name: record.name,
      content: record.content,
      ttl: record.ttl || 3600,
      proxied: record.proxied || false,
      priority: record.priority || null,
    };

    const response = await this.request('POST', `/zones/${this.zoneId}/dns_records`, payload);

    this.emit('dns:created', {
      record: response.result,
      timestamp: new Date(),
    });

    return response.result;
  }

  /**
   * Update DNS record
   */
  async updateDNSRecord(recordId, updates) {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const response = await this.request('PUT', `/zones/${this.zoneId}/dns_records/${recordId}`, updates);

    this.emit('dns:updated', {
      recordId,
      updates,
      timestamp: new Date(),
    });

    return response.result;
  }

  /**
   * Delete DNS record
   */
  async deleteDNSRecord(recordId) {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const response = await this.request('DELETE', `/zones/${this.zoneId}/dns_records/${recordId}`);

    this.emit('dns:deleted', {
      recordId,
      timestamp: new Date(),
    });

    return response.result;
  }

  /**
   * Create CNAME record (convenience method)
   */
  async createCNAME(subdomain, target) {
    return this.createDNSRecord({
      type: 'CNAME',
      name: subdomain,
      content: target,
      ttl: 1, // Auto
      proxied: true,
    });
  }

  /**
   * ============ CLOUDFLARE TUNNELS ============
   */

  /**
   * List all Cloudflare Tunnels
   */
  async listTunnels() {
    if (!this.accountId) {
      throw new Error('CF_ACCOUNT_ID not configured');
    }

    const response = await this.request('GET', `/accounts/${this.accountId}/cfd_tunnel`);
    return response.result || [];
  }

  /**
   * Get tunnel status
   */
  async getTunnelStatus(tunnelId) {
    if (!this.accountId) {
      throw new Error('CF_ACCOUNT_ID not configured');
    }

    const response = await this.request('GET', `/accounts/${this.accountId}/cfd_tunnel/${tunnelId}/connections`);
    return response.result || [];
  }

  /**
   * Create new tunnel
   */
  async createTunnel(name) {
    if (!this.accountId) {
      throw new Error('CF_ACCOUNT_ID not configured');
    }

    const response = await this.request('POST', `/accounts/${this.accountId}/cfd_tunnel`, { name });

    this.emit('tunnel:created', {
      tunnel: response.result,
      timestamp: new Date(),
    });

    return response.result;
  }

  /**
   * Delete tunnel
   */
  async deleteTunnel(tunnelId) {
    if (!this.accountId) {
      throw new Error('CF_ACCOUNT_ID not configured');
    }

    const response = await this.request('DELETE', `/accounts/${this.accountId}/cfd_tunnel/${tunnelId}`);

    this.emit('tunnel:deleted', {
      tunnelId,
      timestamp: new Date(),
    });

    return response.result;
  }

  /**
   * ============ SSL/TLS ============
   */

  /**
   * Get SSL/TLS settings
   */
  async getSSLSettings() {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const response = await this.request('GET', `/zones/${this.zoneId}/settings/ssl`);
    return response.result;
  }

  /**
   * List certificates
   */
  async listCertificates() {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const response = await this.request('GET', `/zones/${this.zoneId}/ssl/certificate_packs`);
    return response.result || [];
  }

  /**
   * Check SSL expiration
   */
  async checkSSLExpiration() {
    const certs = await this.listCertificates();
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

    return certs
      .map((cert) => ({
        id: cert.id,
        status: cert.status,
        expiresAt: cert.expires_on,
        daysUntilExpiry: Math.floor((new Date(cert.expires_on) - now) / (24 * 60 * 60 * 1000)),
        isExpiringSoon: new Date(cert.expires_on) - now < thirtyDaysMs,
      }))
      .filter((c) => c.isExpiringSoon);
  }

  /**
   * ============ WORKERS ============
   */

  /**
   * List all Workers
   */
  async listWorkers() {
    if (!this.accountId) {
      throw new Error('CF_ACCOUNT_ID not configured');
    }

    const response = await this.request('GET', `/accounts/${this.accountId}/workers/scripts`);
    return response.result || [];
  }

  /**
   * Get Worker details
   */
  async getWorker(scriptName) {
    if (!this.accountId) {
      throw new Error('CF_ACCOUNT_ID not configured');
    }

    const response = await this.request('GET', `/accounts/${this.accountId}/workers/scripts/${scriptName}`);
    return response.result;
  }

  /**
   * Deploy Worker
   */
  async deployWorker(scriptName, scriptContent) {
    if (!this.accountId) {
      throw new Error('CF_ACCOUNT_ID not configured');
    }

    const response = await this.request('PUT', `/accounts/${this.accountId}/workers/scripts/${scriptName}`, {
      script: scriptContent,
    });

    this.emit('worker:deployed', {
      scriptName,
      timestamp: new Date(),
    });

    return response.result;
  }

  /**
   * ============ FIREWALL / WAF ============
   */

  /**
   * List WAF rules
   */
  async listWAFRules() {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const response = await this.request('GET', `/zones/${this.zoneId}/waf/rules`);
    return response.result || [];
  }

  /**
   * Update WAF rule
   */
  async updateWAFRule(ruleId, mode) {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const response = await this.request('PATCH', `/zones/${this.zoneId}/waf/rules/${ruleId}`, { mode });
    return response.result;
  }

  /**
   * ============ ANALYTICS & METRICS ============
   */

  /**
   * Get zone analytics
   */
  async getAnalytics(since, until) {
    if (!this.zoneId) {
      throw new Error('CF_ZONE_ID not configured');
    }

    const params = new URLSearchParams({
      since,
      until,
    });

    const response = await this.request('GET', `/zones/${this.zoneId}/analytics/dashboard?${params}`);
    return response.result;
  }

  /**
   * ============ UTILITY METHODS ============
   */

  /**
   * Validate configuration
   */
  async validate() {
    const errors = [];

    if (!this.apiToken) {
      errors.push('CF_API_TOKEN not configured');
    }

    if (!this.zoneId) {
      errors.push('CF_ZONE_ID not configured');
    }

    if (!this.accountId) {
      errors.push('CF_ACCOUNT_ID not configured');
    }

    if (errors.length === 0) {
      const isOnline = await this.isOnline();
      if (!isOnline) {
        errors.push('Unable to authenticate with Cloudflare API');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get connector health status
   */
  async getHealth() {
    const isOnline = await this.isOnline();

    if (!isOnline) {
      return {
        status: 'offline',
        error: this.lastError,
        initialized: this.isInitialized,
      };
    }

    try {
      const tunnels = await this.listTunnels();
      const certs = await this.checkSSLExpiration();

      return {
        status: 'online',
        initialized: this.isInitialized,
        tunnels: tunnels.length,
        certificatesExpiringSoon: certs.length,
        alerts: certs.length > 0 ? [`${certs.length} SSL certificate(s) expiring soon`] : [],
      };
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        initialized: this.isInitialized,
      };
    }
  }
}

export default CloudflareConnector;
