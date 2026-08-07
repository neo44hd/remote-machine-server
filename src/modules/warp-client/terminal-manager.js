import { v4 as uuidv4 } from 'uuid';
import Logger from '../../utils/logger.js';

const logger = new Logger('TerminalManager');

/**
 * TerminalSession - Individual terminal session via WebSocket
 */
class TerminalSession {
  constructor(sessionId, warpClient) {
    this.sessionId = sessionId;
    this.warpClient = warpClient;
    this.createdAt = Date.now();
    this.commandHistory = [];
    this.maxHistorySize = 100;
    this.isActive = true;
    this.lastActivityAt = Date.now();
  }

  /**
   * Execute command and stream output
   */
  async executeAndStream(command, onData, onError) {
    try {
      this.lastActivityAt = Date.now();
      
      // Add to session history
      this.commandHistory.push({
        command,
        executedAt: new Date().toISOString(),
      });

      // Keep history under limit
      if (this.commandHistory.length > this.maxHistorySize) {
        this.commandHistory = this.commandHistory.slice(-this.maxHistorySize);
      }

      // Execute and stream
      return await this.warpClient.streamTerminal(command, onData, onError);
    } catch (error) {
      logger.error(`Session ${this.sessionId} error:`, error.message);
      if (onError) onError({ type: 'error', error: error.message });
      throw error;
    }
  }

  /**
   * Get session info
   */
  getInfo() {
    return {
      sessionId: this.sessionId,
      createdAt: this.createdAt,
      lastActivityAt: this.lastActivityAt,
      isActive: this.isActive,
      commandCount: this.commandHistory.length,
      uptime: Date.now() - this.createdAt,
    };
  }

  /**
   * Close session
   */
  close() {
    this.isActive = false;
    logger.info(`Closed session: ${this.sessionId}`);
  }
}

/**
 * TerminalManager - Manages multiple terminal sessions
 */
export class TerminalManager {
  constructor(warpClient, options = {}) {
    this.warpClient = warpClient;
    this.sessions = new Map();
    this.sessionTimeout = options.sessionTimeout || 30 * 60 * 1000; // 30 minutes
    this.maxSessions = options.maxSessions || 100;
    this.persistedHistory = [];
    this.maxPersistedHistorySize = options.maxPersistedHistorySize || 10000;

    // Cleanup stale sessions periodically
    this.cleanupInterval = setInterval(() => {
      this._cleanupStaleSessions();
    }, 60000); // Every minute
  }

  /**
   * Create a new terminal session
   * @returns {string} Session ID
   */
  createSession() {
    if (this.sessions.size >= this.maxSessions) {
      throw new Error(`Maximum sessions (${this.maxSessions}) reached`);
    }

    const sessionId = uuidv4();
    const session = new TerminalSession(sessionId, this.warpClient);
    this.sessions.set(sessionId, session);

    logger.info(`Created session: ${sessionId}`);

    return sessionId;
  }

  /**
   * Get a session
   * @param {string} sessionId
   * @returns {TerminalSession|null}
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId) || null;
  }

  /**
   * Execute command in a session
   * @param {string} sessionId
   * @param {string} command
   * @param {function} onData
   * @param {function} onError
   * @returns {Promise<object>}
   */
  async executeCommandInSession(sessionId, command, onData, onError) {
    const session = this.getSession(sessionId);

    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    if (!session.isActive) {
      throw new Error(`Session is closed: ${sessionId}`);
    }

    try {
      const result = await session.executeAndStream(command, onData, onError);
      
      // Add to persisted history
      this._addToPersistedHistory({
        sessionId,
        command,
        success: result.success,
        timestamp: result.timestamp,
      });

      return result;
    } catch (error) {
      logger.error(`Command execution failed in session ${sessionId}:`, error.message);
      throw error;
    }
  }

  /**
   * Get session history
   * @param {string} sessionId
   * @returns {array}
   */
  getSessionHistory(sessionId) {
    const session = this.getSession(sessionId);

    if (!session) {
      return [];
    }

    return session.commandHistory;
  }

  /**
   * Get global command history (persisted)
   * @param {object} filters
   * @returns {array}
   */
  getGlobalHistory(filters = {}) {
    let history = this.persistedHistory;

    if (filters.sessionId) {
      history = history.filter(h => h.sessionId === filters.sessionId);
    }

    if (filters.command) {
      history = history.filter(h => h.command.includes(filters.command));
    }

    if (filters.status) {
      history = history.filter(h => 
        (filters.status === 'success' && h.success) ||
        (filters.status === 'failed' && !h.success)
      );
    }

    // Apply limit and offset
    const limit = filters.limit || 100;
    const offset = filters.offset || 0;

    return history.slice(offset, offset + limit);
  }

  /**
   * Clear session history
   * @param {string} sessionId
   */
  clearSessionHistory(sessionId) {
    const session = this.getSession(sessionId);

    if (session) {
      session.commandHistory = [];
      logger.info(`Cleared history for session: ${sessionId}`);
    }
  }

  /**
   * Close a session
   * @param {string} sessionId
   */
  closeSession(sessionId) {
    const session = this.getSession(sessionId);

    if (session) {
      session.close();
      this.sessions.delete(sessionId);
      logger.info(`Closed session: ${sessionId}`);
    }
  }

  /**
   * List all active sessions
   * @returns {array}
   */
  listSessions() {
    return Array.from(this.sessions.values()).map(session => session.getInfo());
  }

  /**
   * Get session stats
   * @returns {object}
   */
  getStats() {
    return {
      activeSessions: this.sessions.size,
      maxSessions: this.maxSessions,
      totalCommands: this.persistedHistory.length,
      maxPersistedHistory: this.maxPersistedHistorySize,
    };
  }

  /**
   * Destroy terminal manager (cleanup)
   */
  destroy() {
    clearInterval(this.cleanupInterval);
    
    // Close all sessions
    for (const [sessionId] of this.sessions) {
      this.closeSession(sessionId);
    }

    logger.info('Terminal manager destroyed');
  }

  // ============= PRIVATE METHODS =============

  /**
   * Add to persisted history
   * @private
   */
  _addToPersistedHistory(entry) {
    this.persistedHistory.push({
      ...entry,
      timestamp: entry.timestamp || new Date().toISOString(),
    });

    // Keep history under limit
    if (this.persistedHistory.length > this.maxPersistedHistorySize) {
      this.persistedHistory = this.persistedHistory.slice(-this.maxPersistedHistorySize);
    }
  }

  /**
   * Clean up stale sessions
   * @private
   */
  _cleanupStaleSessions() {
    const now = Date.now();
    const staleSessionIds = [];

    for (const [sessionId, session] of this.sessions) {
      const inactiveTime = now - session.lastActivityAt;

      if (inactiveTime > this.sessionTimeout) {
        staleSessionIds.push(sessionId);
      }
    }

    for (const sessionId of staleSessionIds) {
      logger.info(`Cleaning up stale session: ${sessionId}`);
      this.closeSession(sessionId);
    }
  }
}

export default TerminalManager;
