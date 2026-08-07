/**
 * SynOS Access Layer Configuration
 * Supports three access methods: Tailscale (private), Cloudflare (public), Local (development)
 */

export class AccessLayer {
  constructor(config = {}) {
    this.tailscaleHostname = process.env.TAILSCALE_HOSTNAME || config.tailscaleHostname || 'synos.tail[domain].ts.net';
    this.cloudflareHost = process.env.CLOUDFLARE_DOMAIN || config.cloudflareHost || 'synos.tudominio.com';
    this.localHost = config.localHost || 'synos.local';
    this.localPort = process.env.PORT || config.localPort || 3333;
    this.protocol = config.protocol || 'https'; // https for Tailscale and Cloudflare, http for local
  }

  /**
   * Get access URL for a specific mode
   * @param {string} mode - 'tailscale', 'cloudflare', 'local', or 'auto'
   * @returns {object} { url, name, emoji, description }
   */
  getAccessURL(mode = 'auto') {
    const urls = {
      tailscale: {
        url: `https://${this.tailscaleHostname}`,
        name: 'Tailscale Private',
        emoji: '🔐',
        description: 'Private access via Tailscale mesh network',
        type: 'private'
      },
      cloudflare: {
        url: `https://${this.cloudflareHost}`,
        name: 'Cloudflare Public',
        emoji: '☁️',
        description: 'Public access via Cloudflare tunnel',
        type: 'public'
      },
      local: {
        url: `http://${this.localHost}:${this.localPort}`,
        name: 'Local Development',
        emoji: '🏠',
        description: 'Local development access',
        type: 'local'
      }
    };

    if (mode === 'auto') {
      return urls;
    }

    const selected = urls[mode.toLowerCase()];
    if (!selected) {
      throw new Error(`Unknown access mode: ${mode}. Use 'tailscale', 'cloudflare', 'local', or 'auto'.`);
    }

    return selected;
  }

  /**
   * Get all access points
   * @returns {object} Object with all three access methods
   */
  getAllAccessPoints() {
    return this.getAccessURL('auto');
  }

  /**
   * Format access points for console output
   * @returns {string} Formatted string for terminal display
   */
  formatAccessDisplay() {
    const points = this.getAllAccessPoints();
    const lines = [
      '\n🌐 SynOS Access Points:',
      `${points.tailscale.emoji} Tailscale Private:  ${points.tailscale.url}`,
      `${points.cloudflare.emoji} Cloudflare Public:  ${points.cloudflare.url}`,
      `${points.local.emoji} Local Development:  ${points.local.url}`,
      ''
    ];
    return lines.join('\n');
  }

  /**
   * Get access point configuration for API responses
   * @returns {object} JSON-serializable access configuration
   */
  toJSON() {
    const points = this.getAllAccessPoints();
    return {
      timestamp: new Date().toISOString(),
      accessPoints: [
        {
          method: 'tailscale',
          ...points.tailscale
        },
        {
          method: 'cloudflare',
          ...points.cloudflare
        },
        {
          method: 'local',
          ...points.local
        }
      ],
      currentEnvironment: process.env.NODE_ENV || 'development',
      serverPort: this.localPort
    };
  }

  /**
   * Validate that all required environment variables are set
   * @returns {object} { isValid: boolean, warnings: string[] }
   */
  validate() {
    const warnings = [];

    if (this.tailscaleHostname.includes('[domain]')) {
      warnings.push('⚠️  TAILSCALE_HOSTNAME contains placeholder. Update .env with actual Tailscale hostname.');
    }

    if (this.cloudflareHost.includes('tudominio')) {
      warnings.push('⚠️  CLOUDFLARE_DOMAIN contains placeholder. Update .env with actual Cloudflare domain.');
    }

    if (process.env.NODE_ENV === 'production') {
      if (!process.env.TAILSCALE_HOSTNAME) {
        warnings.push('⚠️  In production, TAILSCALE_HOSTNAME should be defined for secure access.');
      }
      if (!process.env.CLOUDFLARE_DOMAIN) {
        warnings.push('⚠️  In production, CLOUDFLARE_DOMAIN should be defined for public access.');
      }
    }

    return {
      isValid: warnings.length === 0,
      warnings
    };
  }
}

// Create singleton instance
export const accessLayer = new AccessLayer();

export default accessLayer;
