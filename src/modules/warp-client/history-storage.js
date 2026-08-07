import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import Logger from '../../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logger = new Logger('HistoryStorage');

/**
 * WarpHistoryStorage - Persist Warp terminal history to SQLite
 */
export class WarpHistoryStorage {
  constructor(options = {}) {
    this.dbPath = options.dbPath || path.join(__dirname, '../../data/warp-history.db');
    this.db = null;
    this.ready = false;
  }

  /**
   * Initialize database connection
   */
  async initialize() {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          logger.error('Failed to open database:', err.message);
          reject(err);
          return;
        }

        logger.info(`Database opened: ${this.dbPath}`);

        // Create tables
        this.db.serialize(() => {
          // Sessions table
          this.db.run(`
            CREATE TABLE IF NOT EXISTS sessions (
              id TEXT PRIMARY KEY,
              createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
              closedAt DATETIME,
              isActive BOOLEAN DEFAULT 1,
              commandCount INTEGER DEFAULT 0,
              metadata TEXT
            )
          `);

          // History table
          this.db.run(`
            CREATE TABLE IF NOT EXISTS history (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              sessionId TEXT NOT NULL,
              command TEXT NOT NULL,
              stdout TEXT,
              stderr TEXT,
              exitCode INTEGER,
              duration INTEGER,
              success BOOLEAN,
              executedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (sessionId) REFERENCES sessions(id)
            )
          `);

          // Create indexes for performance
          this.db.run('CREATE INDEX IF NOT EXISTS idx_history_sessionId ON history(sessionId)');
          this.db.run('CREATE INDEX IF NOT EXISTS idx_history_executedAt ON history(executedAt)');

          this.ready = true;
          logger.info('Database tables initialized');
          resolve();
        });
      });
    });
  }

  /**
   * Save a session
   */
  async saveSession(sessionId, metadata = {}) {
    return new Promise((resolve, reject) => {
      const metadataJson = JSON.stringify(metadata);

      this.db.run(
        `INSERT OR IGNORE INTO sessions (id, metadata) VALUES (?, ?)`,
        [sessionId, metadataJson],
        function (err) {
          if (err) {
            logger.error('Failed to save session:', err.message);
            reject(err);
            return;
          }

          logger.info(`Session saved: ${sessionId}`);
          resolve({ sessionId, createdAt: new Date().toISOString() });
        }
      );
    });
  }

  /**
   * Close a session
   */
  async closeSession(sessionId) {
    return new Promise((resolve, reject) => {
      this.db.run(
        `UPDATE sessions SET isActive = 0, closedAt = CURRENT_TIMESTAMP WHERE id = ?`,
        [sessionId],
        function (err) {
          if (err) {
            logger.error('Failed to close session:', err.message);
            reject(err);
            return;
          }

          logger.info(`Session closed: ${sessionId}`);
          resolve({ sessionId, closedAt: new Date().toISOString() });
        }
      );
    });
  }

  /**
   * Save a command to history
   */
  async saveCommand(sessionId, command, result) {
    return new Promise((resolve, reject) => {
      const { stdout = '', stderr = '', exitCode = 0, duration = 0, success = true } = result;

      this.db.run(
        `INSERT INTO history (sessionId, command, stdout, stderr, exitCode, duration, success)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, command, stdout, stderr, exitCode, duration, success],
        function (err) {
          if (err) {
            logger.error('Failed to save command:', err.message);
            reject(err);
            return;
          }

          // Update session command count
          this.db.run(
            `UPDATE sessions SET commandCount = commandCount + 1 WHERE id = ?`,
            [sessionId],
            (updateErr) => {
              if (updateErr) {
                logger.warn('Failed to update session command count:', updateErr.message);
              }

              logger.debug(`Command saved: ${sessionId} - ${command.substring(0, 50)}`);
              resolve({ id: this.lastID, command, success });
            }
          );
        }
      );
    });
  }

  /**
   * Get history for a session
   */
  async getSessionHistory(sessionId, options = {}) {
    return new Promise((resolve, reject) => {
      const limit = options.limit || 100;
      const offset = options.offset || 0;

      this.db.all(
        `SELECT * FROM history WHERE sessionId = ? ORDER BY executedAt DESC LIMIT ? OFFSET ?`,
        [sessionId, limit, offset],
        (err, rows) => {
          if (err) {
            logger.error('Failed to fetch session history:', err.message);
            reject(err);
            return;
          }

          resolve(rows || []);
        }
      );
    });
  }

  /**
   * Get global history across all sessions
   */
  async getGlobalHistory(filters = {}) {
    return new Promise((resolve, reject) => {
      const limit = filters.limit || 100;
      const offset = filters.offset || 0;
      const command = filters.command || null;
      const sessionId = filters.sessionId || null;

      let query = 'SELECT * FROM history WHERE 1=1';
      const params = [];

      if (sessionId) {
        query += ' AND sessionId = ?';
        params.push(sessionId);
      }

      if (command) {
        query += ' AND command LIKE ?';
        params.push(`%${command}%`);
      }

      if (filters.success !== undefined) {
        query += ' AND success = ?';
        params.push(filters.success ? 1 : 0);
      }

      query += ' ORDER BY executedAt DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      this.db.all(query, params, (err, rows) => {
        if (err) {
          logger.error('Failed to fetch global history:', err.message);
          reject(err);
          return;
        }

        resolve(rows || []);
      });
    });
  }

  /**
   * Get session metadata and statistics
   */
  async getSessionStats(sessionId) {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT 
          id, 
          createdAt, 
          closedAt, 
          isActive,
          commandCount,
          (SELECT COUNT(*) FROM history WHERE sessionId = ? AND success = 1) as successCount,
          (SELECT COUNT(*) FROM history WHERE sessionId = ? AND success = 0) as failureCount,
          (SELECT AVG(duration) FROM history WHERE sessionId = ?) as avgDuration
        FROM sessions WHERE id = ?`,
        [sessionId, sessionId, sessionId, sessionId],
        (err, row) => {
          if (err) {
            logger.error('Failed to fetch session stats:', err.message);
            reject(err);
            return;
          }

          resolve(row || null);
        }
      );
    });
  }

  /**
   * Get all sessions
   */
  async getAllSessions(options = {}) {
    return new Promise((resolve, reject) => {
      const limit = options.limit || 50;
      const offset = options.offset || 0;
      const activeOnly = options.activeOnly || false;

      let query = 'SELECT * FROM sessions';
      const params = [];

      if (activeOnly) {
        query += ' WHERE isActive = 1';
      }

      query += ' ORDER BY createdAt DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      this.db.all(query, params, (err, rows) => {
        if (err) {
          logger.error('Failed to fetch sessions:', err.message);
          reject(err);
          return;
        }

        resolve(rows || []);
      });
    });
  }

  /**
   * Search history
   */
  async searchHistory(query, options = {}) {
    return new Promise((resolve, reject) => {
      const limit = options.limit || 50;
      const offset = options.offset || 0;

      this.db.all(
        `SELECT * FROM history 
         WHERE command LIKE ? OR stdout LIKE ? OR stderr LIKE ?
         ORDER BY executedAt DESC LIMIT ? OFFSET ?`,
        [`%${query}%`, `%${query}%`, `%${query}%`, limit, offset],
        (err, rows) => {
          if (err) {
            logger.error('Failed to search history:', err.message);
            reject(err);
            return;
          }

          resolve(rows || []);
        }
      );
    });
  }

  /**
   * Clear history older than N days
   */
  async clearOldHistory(days = 30) {
    return new Promise((resolve, reject) => {
      const date = new Date();
      date.setDate(date.getDate() - days);

      this.db.run(
        `DELETE FROM history WHERE executedAt < ?`,
        [date.toISOString()],
        function (err) {
          if (err) {
            logger.error('Failed to clear old history:', err.message);
            reject(err);
            return;
          }

          logger.info(`Deleted ${this.changes} old history records`);
          resolve({ deletedRecords: this.changes });
        }
      );
    });
  }

  /**
   * Get database statistics
   */
  async getStats() {
    return new Promise((resolve, reject) => {
      this.db.get(
        `SELECT 
          (SELECT COUNT(*) FROM sessions) as totalSessions,
          (SELECT COUNT(*) FROM sessions WHERE isActive = 1) as activeSessions,
          (SELECT COUNT(*) FROM history) as totalCommands,
          (SELECT COUNT(*) FROM history WHERE success = 1) as successfulCommands,
          (SELECT COUNT(*) FROM history WHERE success = 0) as failedCommands,
          (SELECT AVG(duration) FROM history) as avgCommandDuration,
          (SELECT MAX(executedAt) FROM history) as lastCommandAt
        `,
        (err, row) => {
          if (err) {
            logger.error('Failed to fetch stats:', err.message);
            reject(err);
            return;
          }

          resolve(row || {});
        }
      );
    });
  }

  /**
   * Close database connection
   */
  close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            logger.error('Failed to close database:', err.message);
            reject(err);
            return;
          }

          logger.info('Database closed');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

export default WarpHistoryStorage;
