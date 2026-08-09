import express from 'express';
import { CommandRegistry, getRegistry } from '../engine/commandRegistry.js';
import Logger from '../utils/logger.js';
import config from '../utils/config.js';
import { ServiceConnectorFactory } from '../connectors/index.js';

const router = express.Router();
const logger = new Logger('DashboardAPI');
let commandRegistry = null;  // Will be initialized on module load

// Initialize command registry from singleton
async function initializeRegistry() {
  if (!commandRegistry) {
    commandRegistry = await getRegistry();
    console.log('✓ CommandRegistry initialized');
  }
  return commandRegistry;
}

// Initialize on import
initializeRegistry().catch(err => console.error('Failed to initialize registry:', err));

/**
 * GET /api/dashboard/status
 * Returns the health status of all configured services
 */
router.get('/status', async (req, res) => {
  try {
    const connectors = ServiceConnectorFactory.getAllConnectors();
    const status = {};

    for (const [serviceName, connector] of Object.entries(connectors)) {
      let isOnline = false;
      try {
        if (typeof connector?.isOnline === 'function') {
          isOnline = await connector.isOnline();
        }
      } catch (e) {
        logger.warn(`Health check failed for ${serviceName}: ${e.message}`);
      }
      const serviceConfig = config.getService(serviceName);

      status[serviceName] = {
        name: serviceConfig?.name || serviceName,
        icon: serviceConfig?.icon || '⚙️',
        online: isOnline,
        url: serviceConfig?.url || serviceConfig?.vaultPath || 'N/A',
        timestamp: new Date().toISOString(),
      };

      logger.debug(`${serviceName} status: ${isOnline ? 'ONLINE' : 'OFFLINE'}`);
    }

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      services: status,
      summary: {
        total: Object.keys(status).length,
        online: Object.values(status).filter((s) => s.online).length,
        offline: Object.values(status).filter((s) => !s.online).length,
      },
    });
  } catch (error) {
    logger.error('Dashboard status error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/dashboard/widgets
 * Returns widget information for the dashboard UI
 */
router.get('/widgets', async (req, res) => {
  try {
    const connectors = ServiceConnectorFactory.getAllConnectors();
    const widgets = [];

    for (const [serviceName, connector] of Object.entries(connectors)) {
      const serviceConfig = config.getService(serviceName);
      let isOnline = false;
      try {
        if (typeof connector?.isOnline === 'function') {
          isOnline = await connector.isOnline();
        }
      } catch (e) {
        logger.warn(`Widget health check failed for ${serviceName}: ${e.message}`);
      }
      const commands = commandRegistry.getCommandsByService(serviceName);

      const widget = {
        id: serviceName,
        name: serviceConfig?.name || serviceName,
        icon: serviceConfig?.icon || '⚙️',
        category: serviceConfig?.category || 'other',
        description: serviceConfig?.description || '',
        status: isOnline ? 'online' : 'offline',
        url: serviceConfig?.url || null,
        commands: Object.keys(commands),
        metrics: serviceConfig?.metrics || [],
        timestamp: new Date().toISOString(),
      };

      widgets.push(widget);
    }

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      widgets,
      count: widgets.length,
    });
  } catch (error) {
    logger.error('Dashboard widgets error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/dashboard/commands
 * Returns available commands grouped by service/category
 */
router.get('/commands', (req, res) => {
  try {
    const allCommands = commandRegistry.getAllCommands();
    const grouped = {};

    // Group by service
    for (const [id, cmd] of Object.entries(allCommands)) {
      const service = cmd.service || 'system';
      if (!grouped[service]) {
        grouped[service] = [];
      }
      grouped[service].push({
        id,
        label: cmd.label || id,
        category: cmd.category || 'general',
        safe: cmd.safe !== false,
        documentation: cmd.documentation || '',
      });
    }

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      commands: grouped,
      total: Object.keys(allCommands).length,
    });
  } catch (error) {
    logger.error('Dashboard commands error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/dashboard/statistics
 * Returns command execution statistics
 */
router.get('/statistics', (req, res) => {
  try {
    const stats = commandRegistry.getStatistics();

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      statistics: stats,
    });
  } catch (error) {
    logger.error('Dashboard statistics error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/dashboard/services
 * Returns detailed service configuration
 */
router.get('/services', (req, res) => {
  try {
    const allServices = config.getAllServices();
    const services = {};

    for (const [serviceName, serviceConfig] of Object.entries(allServices)) {
      services[serviceName] = {
        name: serviceConfig?.name || serviceName,
        icon: serviceConfig?.icon || '⚙️',
        description: serviceConfig?.description || '',
        url: serviceConfig?.url || serviceConfig?.vaultPath || null,
        category: serviceConfig?.category || 'other',
        enabled: serviceConfig?.enabled !== false,
        commands: Object.keys(commandRegistry.getCommandsByService(serviceName)),
      };
    }

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      services,
      count: Object.keys(services).length,
    });
  } catch (error) {
    logger.error('Dashboard services error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/dashboard/health
 * Simple health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

export default router;
