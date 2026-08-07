#!/usr/bin/env node

import { createServer, startServer } from './server.js';
import Logger from './utils/logger.js';
import config from './utils/config.js';

const logger = new Logger('Main');

/**
 * Main application entry point
 */
async function main() {
  try {
    logger.info('🧠 Brain Control Center - Starting up...');
    logger.info(`Environment: ${config.env}`);
    logger.info(`Port: ${config.port}`);
    logger.info(`Host: ${config.host}`);
    logger.info(`Log Level: ${config.logLevel}`);

    // Create Express server (which initializes Warp internals)
    const { app, warpClient, terminalManager } = await createServer();
    logger.info('✅ Server configured');

    // Start listening
    const server = await startServer(app, warpClient, terminalManager);

    // Graceful shutdown
    process.on('SIGTERM', () => {
      logger.warn('SIGTERM received, shutting down gracefully...');
      server.close(() => {
        logger.info('🛑 Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      logger.warn('SIGINT received, shutting down gracefully...');
      server.close(() => {
        logger.info('🛑 Server closed');
        process.exit(0);
      });
    });
  } catch (error) {
    logger.error('Failed to start server:', error.message);
    logger.error(error.stack);
    process.exit(1);
  }
}

// Run main
main();
