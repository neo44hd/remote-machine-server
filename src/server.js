import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { CommandRegistry } from './engine/commandRegistry.js';
import dashboardRouter from './api/dashboard.js';
import commandRouter from './api/command.js';
import cloudflareRouter from './api/cloudflare.js';
import Logger from './utils/logger.js';
import config from './utils/config.js';

const logger = new Logger('Server');

/**
 * Create and configure Express server
 */
export async function createServer() {
  const app = express();

  // ============= MIDDLEWARE =============

  // Security
  app.use(helmet());
  app.use(cors({
    origin: ['http://localhost:3333', 'http://localhost:8080'],
    credentials: true,
  }));

  // Logging
  app.use(morgan('combined'));

  // Compression
  app.use(compression());

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  // ============= INITIALIZATION =============

  // Initialize Command Registry
  let commandRegistry;
  try {
    commandRegistry = new CommandRegistry('./config');
    await commandRegistry.initialize();
    logger.info('Command Registry initialized');
  } catch (error) {
    logger.error('Failed to initialize Command Registry:', error.message);
  }

  // ============= ERROR HANDLING MIDDLEWARE =============

  app.use((err, req, res, next) => {
    logger.error('Unhandled error:', err.message);
    res.status(err.status || 500).json({
      success: false,
      error: err.message,
      ...(config.isDevelopment() && { stack: err.stack }),
    });
  });

  // ============= ROUTES =============

  // Health check
  app.get('/health', (req, res) => {
    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
    });
  });

  // Dashboard API
  app.use('/api/dashboard', dashboardRouter);

  // Command API
  app.use('/api/command', commandRouter);

  // Cloudflare Infrastructure API
  app.use('/api/cloudflare', cloudflareRouter);

  // API info
  app.get('/api', (req, res) => {
    res.json({
      success: true,
      name: 'Brain Control Center API',
      version: '1.0.0',
      endpoints: {
        dashboard: {
          '/api/dashboard/status': 'GET - Service status',
          '/api/dashboard/widgets': 'GET - Widget information',
          '/api/dashboard/commands': 'GET - Available commands',
          '/api/dashboard/services': 'GET - Service details',
          '/api/dashboard/statistics': 'GET - Execution statistics',
          '/api/dashboard/health': 'GET - Health check',
        },
        commands: {
          'POST /api/command/execute': 'Execute a command',
          'GET /api/command/list': 'List all commands',
          'GET /api/command/:commandId': 'Get command details',
          'GET /api/command/history': 'Get execution history',
          'POST /api/command/validate': 'Validate a command',
          'GET /api/command/stats/all': 'Get statistics',
        },
        cloudflare: {
          'GET /api/cloudflare/status': 'Cloudflare connection status',
          'GET /api/cloudflare/dns': 'List DNS records',
          'POST /api/cloudflare/dns': 'Create DNS record',
          'PUT /api/cloudflare/dns/:id': 'Update DNS record',
          'DELETE /api/cloudflare/dns/:id': 'Delete DNS record',
          'GET /api/cloudflare/tunnels': 'List Cloudflare Tunnels',
          'GET /api/cloudflare/workers': 'List Workers',
          'GET /api/cloudflare/ssl': 'SSL/TLS information',
          'GET /api/cloudflare/waf': 'WAF rules',
          'GET /api/cloudflare/infrastructure': 'Complete infrastructure status',
        },
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Root endpoint
  app.get('/', (req, res) => {
    res.json({
      success: true,
      message: 'Brain Control Center - Intelligent Dashboard for AI Stack Operations',
      documentation: 'Visit /api for endpoint documentation',
      timestamp: new Date().toISOString(),
    });
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: `Endpoint not found: ${req.method} ${req.path}`,
      documentation: 'Visit /api for available endpoints',
    });
  });

  return app;
}

/**
 * Start the server
 */
export async function startServer(app) {
  const port = config.port;
  const host = config.host;

  return new Promise((resolve) => {
    const server = app.listen(port, host, () => {
      logger.info(`🧠 Brain Control Center API listening on http://${host}:${port}`);
      logger.info(`📚 Documentation available at http://${host}:${port}/api`);
      logger.info(`🎯 Dashboard status at http://${host}:${port}/api/dashboard/status`);
      resolve(server);
    });
  });
}

export default { createServer, startServer };
