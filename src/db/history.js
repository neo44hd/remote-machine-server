import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '../../data/history.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let dbInstance = null;

/**
 * Open the underlying sqlite3 Database wrapped with promise-friendly helpers
 * (run/all/exec/close) so callers can keep the same API used previously.
 */
function openDb() {
  return new Promise((resolve, reject) => {
    const raw = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve({
        run(sql, params = []) {
          return new Promise((resolveRun, rejectRun) => {
            raw.run(sql, params, function (err) {
              if (err) rejectRun(err);
              else resolveRun(this);
            });
          });
        },
        all(sql, params = []) {
          return new Promise((resolveAll, rejectAll) => {
            raw.all(sql, params, (err, rows) => {
              if (err) rejectAll(err);
              else resolveAll(rows);
            });
          });
        },
        exec(sql) {
          return new Promise((resolveExec, rejectExec) => {
            raw.exec(sql, (err) => {
              if (err) rejectExec(err);
              else resolveExec();
            });
          });
        },
        close() {
          return new Promise((resolveClose, rejectClose) => {
            raw.close((err) => {
              if (err) rejectClose(err);
              else resolveClose();
            });
          });
        },
      });
    });
  });
}

/**
 * Initialize the database connection and create schema if needed
 */
export async function initDatabase() {
  if (dbInstance) return dbInstance;

  dbInstance = await openDb();

  await dbInstance.exec('PRAGMA journal_mode = WAL');
  await dbInstance.exec('PRAGMA synchronous = NORMAL');

  // Create tables
  await dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS executions (
      id TEXT PRIMARY KEY,
      command_id TEXT NOT NULL,
      command TEXT NOT NULL,
      status TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      duration_ms INTEGER,
      output TEXT,
      error TEXT,
      metadata TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_executions_command_id ON executions(command_id);
    CREATE INDEX IF NOT EXISTS idx_executions_status ON executions(status);
    CREATE INDEX IF NOT EXISTS idx_executions_created_at ON executions(created_at);

    CREATE TABLE IF NOT EXISTS error_patterns (
      id TEXT PRIMARY KEY,
      error_type TEXT NOT NULL,
      error_signature TEXT NOT NULL UNIQUE,
      pattern TEXT NOT NULL,
      frequency INTEGER DEFAULT 1,
      last_seen TEXT NOT NULL,
      first_seen TEXT NOT NULL,
      solutions TEXT,
      metadata TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_error_patterns_type ON error_patterns(error_type);
    CREATE INDEX IF NOT EXISTS idx_error_patterns_frequency ON error_patterns(frequency);

    CREATE TABLE IF NOT EXISTS learning_data (
      id TEXT PRIMARY KEY,
      pattern_type TEXT NOT NULL,
      pattern TEXT NOT NULL,
      success_count INTEGER DEFAULT 0,
      failure_count INTEGER DEFAULT 0,
      last_updated TEXT NOT NULL,
      confidence_score REAL DEFAULT 0.5,
      metadata TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_learning_data_pattern_type ON learning_data(pattern_type);
    CREATE INDEX IF NOT EXISTS idx_learning_data_confidence ON learning_data(confidence_score);

    CREATE TABLE IF NOT EXISTS obsidian_syncs (
      id TEXT PRIMARY KEY,
      execution_id TEXT NOT NULL,
      vault_path TEXT NOT NULL,
      note_path TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      synced_at TEXT,
      error TEXT,
      FOREIGN KEY (execution_id) REFERENCES executions(id)
    );

    CREATE INDEX IF NOT EXISTS idx_obsidian_syncs_execution ON obsidian_syncs(execution_id);
    CREATE INDEX IF NOT EXISTS idx_obsidian_syncs_status ON obsidian_syncs(status);
  `);

  return dbInstance;
}

/**
 * Get database connection
 */
export async function getDatabase() {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

/**
 * Record a command execution
 */
export async function recordExecution(executionData) {
  const db = await getDatabase();
  const {
    id,
    commandId,
    command,
    status,
    startTime,
    endTime,
    durationMs,
    output,
    error,
    metadata = {}
  } = executionData;

  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO executions (
      id, command_id, command, status, start_time, end_time, duration_ms,
      output, error, metadata, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      commandId,
      command,
      status,
      startTime,
      endTime,
      durationMs,
      output,
      error,
      JSON.stringify(metadata),
      now,
      now
    ]
  );

  return id;
}

/**
 * Get execution history
 */
export async function getExecutionHistory(filters = {}) {
  const db = await getDatabase();
  let query = 'SELECT * FROM executions WHERE 1=1';
  const params = [];

  if (filters.commandId) {
    query += ' AND command_id = ?';
    params.push(filters.commandId);
  }

  if (filters.status) {
    query += ' AND status = ?';
    params.push(filters.status);
  }

  if (filters.fromDate) {
    query += ' AND created_at >= ?';
    params.push(filters.fromDate);
  }

  if (filters.toDate) {
    query += ' AND created_at <= ?';
    params.push(filters.toDate);
  }

  query += ' ORDER BY created_at DESC';

  if (filters.limit) {
    query += ' LIMIT ?';
    params.push(filters.limit);
  }

  const executions = await db.all(query, params);

  return executions.map(e => ({
    ...e,
    metadata: e.metadata ? JSON.parse(e.metadata) : {}
  }));
}

/**
 * Record an error pattern
 */
export async function recordErrorPattern(patternData) {
  const db = await getDatabase();
  const {
    id,
    errorType,
    errorSignature,
    pattern,
    solutions = []
  } = patternData;

  const now = new Date().toISOString();

  try {
    await db.run(
      `INSERT INTO error_patterns (
        id, error_type, error_signature, pattern, last_seen, first_seen, solutions
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        errorType,
        errorSignature,
        pattern,
        now,
        now,
        JSON.stringify(solutions)
      ]
    );
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      // Update frequency and last seen
      await db.run(
        `UPDATE error_patterns SET frequency = frequency + 1, last_seen = ?
         WHERE error_signature = ?`,
        [now, errorSignature]
      );
    } else {
      throw err;
    }
  }
}

/**
 * Get error patterns
 */
export async function getErrorPatterns(filters = {}) {
  const db = await getDatabase();
  let query = 'SELECT * FROM error_patterns WHERE 1=1';
  const params = [];

  if (filters.errorType) {
    query += ' AND error_type = ?';
    params.push(filters.errorType);
  }

  query += ' ORDER BY frequency DESC, last_seen DESC';

  if (filters.limit) {
    query += ' LIMIT ?';
    params.push(filters.limit);
  }

  const patterns = await db.all(query, params);

  return patterns.map(p => ({
    ...p,
    solutions: p.solutions ? JSON.parse(p.solutions) : []
  }));
}

/**
 * Record learning data
 */
export async function recordLearning(patternData) {
  const db = await getDatabase();
  const {
    id,
    patternType,
    pattern,
    isSuccess,
    metadata = {}
  } = patternData;

  const now = new Date().toISOString();

  try {
    await db.run(
      `INSERT INTO learning_data (
        id, pattern_type, pattern, success_count, failure_count, last_updated, metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        patternType,
        pattern,
        isSuccess ? 1 : 0,
        isSuccess ? 0 : 1,
        now,
        JSON.stringify(metadata)
      ]
    );
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      // Update counters
      const column = isSuccess ? 'success_count' : 'failure_count';
      await db.run(
        `UPDATE learning_data SET ${column} = ${column} + 1, last_updated = ?
         WHERE id = ?`,
        [now, id]
      );
    } else {
      throw err;
    }
  }
}

/**
 * Get learning data for pattern type
 */
export async function getLearningData(patternType, limit = 100) {
  const db = await getDatabase();
  const patterns = await db.all(
    `SELECT * FROM learning_data WHERE pattern_type = ?
     ORDER BY confidence_score DESC LIMIT ?`,
    [patternType, limit]
  );

  return patterns.map(p => ({
    ...p,
    metadata: p.metadata ? JSON.parse(p.metadata) : {},
    successRate: p.success_count / (p.success_count + p.failure_count)
  }));
}

/**
 * Record Obsidian sync
 */
export async function recordObsidianSync(syncData) {
  const db = await getDatabase();
  const {
    id,
    executionId,
    vaultPath,
    notePath,
    status,
    error
  } = syncData;

  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO obsidian_syncs (
      id, execution_id, vault_path, note_path, status, created_at, error
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, executionId, vaultPath, notePath, status, now, error || null]
  );
}

/**
 * Get Obsidian syncs
 */
export async function getObsidianSyncs(filters = {}) {
  const db = await getDatabase();
  let query = 'SELECT * FROM obsidian_syncs WHERE 1=1';
  const params = [];

  if (filters.executionId) {
    query += ' AND execution_id = ?';
    params.push(filters.executionId);
  }

  if (filters.status) {
    query += ' AND status = ?';
    params.push(filters.status);
  }

  query += ' ORDER BY created_at DESC';

  if (filters.limit) {
    query += ' LIMIT ?';
    params.push(filters.limit);
  }

  return db.all(query, params);
}

/**
 * Close database connection
 */
export async function closeDatabase() {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
  }
}
