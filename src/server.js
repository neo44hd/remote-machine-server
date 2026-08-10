import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { WebSocketServer } from 'ws';
import { CommandRegistry } from './engine/commandRegistry.js';
import dashboardRouter from './api/dashboard.js';
import commandRouter from './api/command.js';
import cloudflareRouter from './api/cloudflare.js';
import giphifyRouter from './api/giphify.js';
import trendsRouter from './api/trends.js';
import intelligenceRouter from './api/intelligence.js';
import obsidianRouter from './api/obsidian.js';
import { vaultRouter } from './vault/secretsVault.js';
import { initializeLocalModels } from './api/local-models.js';
import { WarpClient } from './modules/warp-client/index.js';
import { TerminalManager } from './modules/warp-client/terminal-manager.js';
import { initializeWarpRoutes } from './api/warp-terminal.js';
import { createAuthRoutes, warpAuthMiddleware } from './middleware/warp-auth.js';
import Logger from './utils/logger.js';
import config from './utils/config.js';
import accessLayer from './config/access.js';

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

  // Static files (dashboard, magazine, CSS, JS from public/)
  app.use(express.static(new URL('../public', import.meta.url).pathname));

  // ============= INITIALIZATION =============

  // Initialize Warp Client
  const warpClient = new WarpClient({
    warpCliPath: process.env.WARP_CLI_PATH || '/usr/local/bin/warp',
    apiKey: process.env.WARP_API_KEY,
    maxCommandTimeout: process.env.MAX_COMMAND_TIMEOUT || 30000,
  });
  logger.info('Warp Client initialized');

  // Initialize Terminal Manager
  const terminalManager = new TerminalManager(warpClient, {
    sessionTimeout: 30 * 60 * 1000, // 30 minutes
    maxSessions: 100,
    maxPersistedHistorySize: 10000,
  });
  logger.info('Terminal Manager initialized');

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

  // Access Layer endpoint
  app.get('/access', (req, res) => {
    const validation = accessLayer.validate();
    res.json(accessLayer.toJSON());
  });

  // Serve access.html if it exists
  app.get('/access.html', (req, res) => {
    res.sendFile(new URL('../public/access.html', import.meta.url).pathname, (err) => {
      if (err) {
        res.status(404).json({
          success: false,
          error: 'Access landing page not found'
        });
      }
    });
  });

  // Dashboard API
  app.use('/api/dashboard', dashboardRouter);

  // Command API
  app.use('/api/command', commandRouter);

  // Cloudflare Infrastructure API
  app.use('/api/cloudflare', cloudflareRouter);

  // Giphify Animation API
  app.use('/api/giphify', giphifyRouter);

  // Trends & Discovery API
  app.use('/api/trends', trendsRouter);

  // Intelligence API (diagnosis, healing, learning)
  app.use('/api/intelligence', intelligenceRouter);

  // Obsidian Sync API
  app.use('/api/obsidian', obsidianRouter);

  // Secrets Vault API (encrypted)
  app.use('/api/vault', vaultRouter);

  // Local Models API (Hub as central provider)
  const localModelsManager = initializeLocalModels({
    hubEndpoint: process.env.HUB_ENDPOINT || 'http://localhost:18791',
  });
  const localModelsRouter = (await import('./api/local-models.js')).default;
  app.use('/local-models', warpAuthMiddleware());
  app.use('/local-models', localModelsRouter);

  // Warp Terminal API
  app.use('/warp/auth', createAuthRoutes(express));
  app.use('/warp', warpAuthMiddleware({ allowPublicStatus: true }));
  const warpRouter = initializeWarpRoutes(warpClient, terminalManager);
  app.use('/warp', warpRouter);

  // Serve Warp Terminal UI
  app.get('/warp-terminal', (req, res) => {
    res.sendFile(new URL('../public/warp-terminal.html', import.meta.url).pathname, (err) => {
      if (err) {
        res.status(404).json({
          success: false,
          error: 'Warp terminal UI not found',
        });
      }
    });
  });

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
        giphify: {
          'GET /api/giphify/templates': 'Get available GIF templates',
          'POST /api/giphify/generate': 'Generate custom GIF',
          'POST /api/giphify/workflow': 'Generate workflow execution GIF',
          'POST /api/giphify/error': 'Generate error diagnosis GIF',
          'POST /api/giphify/metrics': 'Generate performance metrics GIF',
          'POST /api/giphify/dashboard': 'Generate dashboard status GIF',
          'POST /api/giphify/trends': 'Generate GitHub trends visualization GIF',
          'POST /api/giphify/command': 'Generate command execution GIF',
          'GET /api/giphify/status': 'Giphify service status',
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

  return { app, warpClient, terminalManager };
}

/**
 * Start the server
 */
export async function startServer(app, warpClient, terminalManager) {
  const port = config.port;
  const host = config.host;

  return new Promise((resolve) => {
    const server = app.listen(port, host, () => {
      logger.info(`🧠 Brain Control Center API listening on http://${host}:${port}`);
      logger.info(`📚 Documentation available at http://${host}:${port}/api`);
      logger.info(`🎯 Dashboard status at http://${host}:${port}/api/dashboard/status`);
      logger.info(`🔮 Warp Terminal at http://${host}:${port}/warp-terminal`);
      
      // Display access points
      console.log(accessLayer.formatAccessDisplay());
      
      // Check for validation warnings
      const validation = accessLayer.validate();
      if (validation.warnings.length > 0) {
        console.log('⚠️  Configuration Warnings:');
        validation.warnings.forEach(warning => console.log('  ' + warning));
        console.log('');
      }
      
      // Setup WebSocket server for terminal streaming
      const wss = new WebSocketServer({ server, path: '/warp/terminal/ws' });
      
      wss.on('connection', (ws, req) => {
        const clientIp = req.socket.remoteAddress;
        logger.info(`WebSocket client connected from ${clientIp}`);

        let sessionId = null;

        ws.on('message', async (message) => {
          try {
            const data = JSON.parse(message.toString());
            
            switch (data.type) {
              case 'init':
                // Create or use existing session
                sessionId = data.sessionId || terminalManager.createSession();
                ws.send(JSON.stringify({
                  type: 'init',
                  sessionId,
                  message: `Connected to session ${sessionId}`,
                }));
                break;

              case 'command':
                if (!sessionId) {
                  ws.send(JSON.stringify({
                    type: 'error',
                    error: 'No session initialized',
                  }));
                  break;
                }

                // Execute command and stream output
                const command = data.command;
                logger.info(`Executing terminal command: ${command}`);

                try {
                  await terminalManager.executeCommandInSession(
                    sessionId,
                    command,
                    (output) => {
                      // Stream data to client
                      ws.send(JSON.stringify({
                        type: 'data',
                        dataType: output.type, // 'stdout' or 'stderr'
                        data: output.data,
                      }));
                    },
                    (error) => {
                      // Handle errors
                      ws.send(JSON.stringify({
                        type: 'error',
                        error: error.error,
                      }));
                    }
                  );

                  // Send completion message
                  ws.send(JSON.stringify({
                    type: 'complete',
                    message: 'Command execution completed',
                  }));
                } catch (error) {
                  ws.send(JSON.stringify({
                    type: 'error',
                    error: error.message,
                  }));
                }
                break;

              case 'ping':
                ws.send(JSON.stringify({ type: 'pong' }));
                break;

              default:
                ws.send(JSON.stringify({
                  type: 'error',
                  error: `Unknown message type: ${data.type}`,
                }));
            }
          } catch (error) {
            logger.error('WebSocket message error:', error.message);
            ws.send(JSON.stringify({
              type: 'error',
              error: error.message,
            }));
          }
        });

        ws.on('close', () => {
          logger.info(`WebSocket client disconnected from ${clientIp}`);
        });

        ws.on('error', (error) => {
          logger.error('WebSocket error:', error.message);
        });
      });

      logger.info('WebSocket server for terminal streaming initialized');
      
      resolve(server);
    });
  });
}

export default { createServer, startServer };
