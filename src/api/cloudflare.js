import express from 'express';
import { CloudflareConnector } from '../connectors/cloudflare.js';
import Logger from '../utils/logger.js';
import config from '../utils/config.js';

const router = express.Router();
const logger = new Logger('CloudflareAPI');

// Initialize Cloudflare connector
const cfConfig = {
  apiToken: process.env.CF_API_TOKEN,
  zoneId: process.env.CF_ZONE_ID,
  accountId: process.env.CF_ACCOUNT_ID,
};
const cloudflare = new CloudflareConnector(cfConfig);

/**
 * GET /api/cloudflare/status
 * Check Cloudflare connection status
 */
router.get('/status', async (req, res) => {
  try {
    const health = await cloudflare.getHealth();
    res.json({
      success: true,
      cloudflare: health,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Cloudflare status check failed:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/dns
 * List DNS records
 */
router.get('/dns', async (req, res) => {
  try {
    const { type, name } = req.query;
    const records = await cloudflare.listDNSRecords({ type, name });

    res.json({
      success: true,
      records,
      count: records.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to list DNS records:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/dns/:recordId
 * Get specific DNS record
 */
router.get('/dns/:recordId', async (req, res) => {
  try {
    const { recordId } = req.params;
    const record = await cloudflare.getDNSRecord(recordId);

    res.json({
      success: true,
      record,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to get DNS record ${req.params.recordId}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/cloudflare/dns
 * Create DNS record
 */
router.post('/dns', async (req, res) => {
  try {
    const { type, name, content, ttl, proxied } = req.body;

    if (!type || !name || !content) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: type, name, content',
      });
    }

    const record = await cloudflare.createDNSRecord({
      type,
      name,
      content,
      ttl: ttl || 3600,
      proxied: proxied || false,
    });

    logger.info(`Created DNS record: ${name} (${type})`);

    res.status(201).json({
      success: true,
      record,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to create DNS record:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * PUT /api/cloudflare/dns/:recordId
 * Update DNS record
 */
router.put('/dns/:recordId', async (req, res) => {
  try {
    const { recordId } = req.params;
    const updates = req.body;

    const record = await cloudflare.updateDNSRecord(recordId, updates);

    logger.info(`Updated DNS record: ${recordId}`);

    res.json({
      success: true,
      record,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to update DNS record ${req.params.recordId}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * DELETE /api/cloudflare/dns/:recordId
 * Delete DNS record (requires confirmation)
 */
router.delete('/dns/:recordId', async (req, res) => {
  try {
    const { recordId } = req.params;
    const { confirm } = req.query;

    if (confirm !== 'true') {
      return res.status(400).json({
        success: false,
        error: 'Destructive operation requires ?confirm=true',
      });
    }

    const result = await cloudflare.deleteDNSRecord(recordId);

    logger.warn(`Deleted DNS record: ${recordId}`);

    res.json({
      success: true,
      deletedId: result.id,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to delete DNS record ${req.params.recordId}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * POST /api/cloudflare/dns/cname
 * Create CNAME record (convenience endpoint)
 */
router.post('/dns/cname', async (req, res) => {
  try {
    const { subdomain, target } = req.body;

    if (!subdomain || !target) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: subdomain, target',
      });
    }

    const record = await cloudflare.createCNAME(subdomain, target);

    logger.info(`Created CNAME: ${subdomain} → ${target}`);

    res.status(201).json({
      success: true,
      record,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to create CNAME:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/tunnels
 * List Cloudflare Tunnels
 */
router.get('/tunnels', async (req, res) => {
  try {
    const tunnels = await cloudflare.listTunnels();

    res.json({
      success: true,
      tunnels,
      count: tunnels.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to list tunnels:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/tunnels/:tunnelId/status
 * Get tunnel status
 */
router.get('/tunnels/:tunnelId/status', async (req, res) => {
  try {
    const { tunnelId } = req.params;
    const status = await cloudflare.getTunnelStatus(tunnelId);

    res.json({
      success: true,
      tunnelId,
      connections: status,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Failed to get tunnel status ${req.params.tunnelId}:`, error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/workers
 * List Cloudflare Workers
 */
router.get('/workers', async (req, res) => {
  try {
    const workers = await cloudflare.listWorkers();

    res.json({
      success: true,
      workers,
      count: workers.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to list workers:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/ssl
 * Get SSL/TLS information
 */
router.get('/ssl', async (req, res) => {
  try {
    const [settings, certs, expiring] = await Promise.all([
      cloudflare.getSSLSettings(),
      cloudflare.listCertificates(),
      cloudflare.checkSSLExpiration(),
    ]);

    res.json({
      success: true,
      ssl: {
        settings,
        certificates: certs,
        expiringSoon: expiring,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get SSL info:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/waf
 * List WAF rules
 */
router.get('/waf', async (req, res) => {
  try {
    const rules = await cloudflare.listWAFRules();

    res.json({
      success: true,
      rules,
      count: rules.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to list WAF rules:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/cloudflare/infrastructure
 * Get complete infrastructure status
 */
router.get('/infrastructure', async (req, res) => {
  try {
    const [dns, tunnels, workers, ssl, waf] = await Promise.all([
      cloudflare.listDNSRecords({ per_page: 1 }),
      cloudflare.listTunnels(),
      cloudflare.listWorkers(),
      cloudflare.checkSSLExpiration(),
      cloudflare.listWAFRules(),
    ]);

    res.json({
      success: true,
      infrastructure: {
        dnsRecords: dns.length,
        tunnels: tunnels.length,
        workers: workers.length,
        sslCertificatesExpiring: ssl.length,
        wafRules: waf.length,
      },
      alerts: {
        sslExpiring: ssl.length > 0 ? ssl.map((c) => c.expiresAt) : [],
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get infrastructure status:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
