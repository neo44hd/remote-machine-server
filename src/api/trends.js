/**
 * GET /api/trends — Unified trend feed
 * GET /api/trends/stats — Aggregation statistics
 * GET /api/trends/cache — Raw cached data
 */

import express from 'express';
import Logger from '../utils/logger.js';
import UnifiedTrendAggregator from '../monitors/unifiedTrendAggregator.js';

const router = express.Router();
const logger = new Logger('TrendsAPI');
const aggregator = new UnifiedTrendAggregator();

// Initial scan on startup (non-blocking)
aggregator.aggregateAll().then(() => {
  logger.info('Initial trend scan complete');
}).catch(e => logger.error('Initial scan failed:', e.message));

// Re-scan every hour
setInterval(() => {
  aggregator.aggregateAll().catch(e => logger.error('Scheduled scan failed:', e.message));
}, 3600000);

/**
 * GET /api/trends
 * Returns trend items with filters
 * Query: source, category, minRelevance, limit, offset
 */
router.get('/', (req, res) => {
  try {
    const { source, category, minRelevance, limit = 50, offset = 0 } = req.query;
    let items = aggregator.getCache().items || [];

    if (source) {
      items = items.filter(i => i.source === source);
    }
    if (category) {
      items = items.filter(i => i.category === category);
    }
    if (minRelevance) {
      items = items.filter(i => (i.relevance || 0) >= parseInt(minRelevance));
    }

    const total = items.length;
    const page = items.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

    res.json({
      success: true,
      items: page,
      total,
      offset: parseInt(offset),
      limit: parseInt(limit),
      lastScan: aggregator.getCache().lastScan,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Trends list error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/trends/stats
 */
router.get('/stats', (req, res) => {
  try {
    const stats = aggregator.getStats();
    res.json({
      success: true,
      stats,
      lastScan: aggregator.getCache().lastScan,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Trends stats error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/trends/magazine
 * Serve the visual magazine UI
 */
router.get('/magazine', (req, res) => {
  res.sendFile(new URL('../../public/trends-magazine.html', import.meta.url).pathname);
});

/**
 * POST /api/trends/scan
 * Trigger a manual scan
 */
router.post('/scan', async (req, res) => {
  try {
    logger.info('Manual trend scan requested');
    const cache = await aggregator.aggregateAll();
    res.json({
      success: true,
      total: cache.items.length,
      duration: cache.scanDurationMs,
      stats: cache.stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Manual scan failed:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
