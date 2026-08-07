import Logger from '../utils/logger.js';

const logger = new Logger('WarpAuth');

/**
 * Generate a secure token for Warp Terminal access
 */
export function generateWarpToken() {
  return `wt_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
}

/**
 * Middleware to protect Warp endpoints
 * Checks for Authorization header with Bearer token
 */
// Store valid tokens in memory
const validTokens = new Set();

export function warpAuthMiddleware(options = {}) {
  const allowPublicStatus = options.allowPublicStatus || false;
  const tokenEnvVar = options.tokenEnvVar || 'WARP_AUTH_TOKEN';
  const expectedToken = process.env[tokenEnvVar];

  return (req, res, next) => {
    // Allow public status endpoint if configured
    if (allowPublicStatus && req.path === '/status') {
      return next();
    }

    // Get token from Authorization header
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/);
    const token = match ? match[1] : null;

    // Validate token
    if (!token) {
      logger.warn(`Unauthorized access attempt to ${req.path} from ${req.ip}`);
      return res.status(401).json({
        success: false,
        error: 'Unauthorized - Missing authorization token',
        hint: 'Use: Authorization: Bearer <token>',
      });
    }

    // Check if token is valid (either env token or generated token)
    const isValid = token === expectedToken || validTokens.has(token);

    if (!isValid) {
      logger.warn(`Invalid token used from ${req.ip}`);
      return res.status(403).json({
        success: false,
        error: 'Forbidden - Invalid token',
      });
    }

    // Token is valid, proceed
    req.warpAuth = { token, isAuthenticated: true };
    next();
  };
}

export function addValidToken(token) {
  validTokens.add(token);
  // Clean up tokens after 24 hours
  setTimeout(() => validTokens.delete(token), 24 * 60 * 60 * 1000);
}

/**
 * Middleware to validate WebSocket connections for Warp Terminal
 */
export function validateWarpWebSocket(expectedToken) {
  return (ws, req, next) => {
    // Extract token from query parameter
    const url = new URL(req.url, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token || token !== expectedToken) {
      logger.warn(`WebSocket connection rejected - invalid token from ${req.socket.remoteAddress}`);
      ws.close(4001, 'Unauthorized');
      return;
    }

    ws.isAuthenticated = true;
    next();
  };
}

/**
 * Create auth routes for token management
 */
export function createAuthRoutes(express, options = {}) {
  const router = express.Router();
  const secretKey = options.secretKey || process.env.WARP_SECRET_KEY || 'default-warp-secret';
  const expectedToken = process.env.WARP_AUTH_TOKEN;

  /**
   * POST /warp/auth/login
   * Get authentication token
   * Body: { secretKey: string }
   */
  router.post('/login', (req, res) => {
    try {
      const { secretKey: providedKey } = req.body;

      if (!providedKey) {
        return res.status(400).json({
          success: false,
          error: 'Missing secretKey in request body',
        });
      }

      // Simple validation - in production use bcrypt
      if (providedKey !== secretKey) {
        logger.warn('Failed login attempt with invalid secret key');
        return res.status(403).json({
          success: false,
          error: 'Invalid secret key',
        });
      }

      // Generate token
      const token = expectedToken || generateWarpToken();
      
      // Register token for future use
      if (!expectedToken) {
        addValidToken(token);
      }

      logger.info('Warp Terminal authentication token issued');

      res.json({
        success: true,
        token,
        type: 'Bearer',
        expiresIn: '24h',
        usage: 'Include in Authorization header: Authorization: Bearer <token>',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Auth error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  /**
   * GET /warp/auth/validate
   * Validate current token (requires authentication)
   */
  router.get('/validate', (req, res) => {
    res.json({
      success: true,
      isAuthenticated: true,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /warp/auth/refresh
   * Refresh token (requires authentication)
   */
  router.post('/refresh', (req, res) => {
    try {
      const token = expectedToken || generateWarpToken();

      logger.info('Warp Terminal token refreshed');

      res.json({
        success: true,
        token,
        type: 'Bearer',
        expiresIn: '24h',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Token refresh error:', error.message);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  });

  return router;
}

export default {
  generateWarpToken,
  warpAuthMiddleware,
  validateWarpWebSocket,
  createAuthRoutes,
};
