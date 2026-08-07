import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logsDir = path.join(__dirname, '../../logs');

// Ensure logs directory exists
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const levels = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3,
};

class Logger {
  constructor(name, level = 'INFO') {
    this.name = name;
    this.level = levels[level] ?? levels.INFO;
    this.logFile = path.join(logsDir, `${new Date().toISOString().split('T')[0]}.log`);
  }

  _formatMessage(level, message, data) {
    const timestamp = new Date().toISOString();
    const levelStr = level.padEnd(5);
    const context = `[${timestamp}] [${this.name}] [${levelStr}]`;
    
    let dataStr = '';
    if (data) {
      dataStr = typeof data === 'string' ? ` ${data}` : ` ${JSON.stringify(data, null, 2)}`;
    }

    return { context, message: `${message}${dataStr}`, timestamp };
  }

  _writeToFile(formatted) {
    const logLine = `${formatted.context} ${formatted.message}\n`;
    try {
      fs.appendFileSync(this.logFile, logLine, 'utf8');
    } catch (err) {
      console.error('Failed to write log file:', err);
    }
  }

  _log(levelName, message, data) {
    if (levels[levelName] > this.level) return;

    const formatted = this._formatMessage(levelName, message, data);
    const colorizedOutput = this._colorize(levelName, formatted);
    
    console.log(colorizedOutput);
    this._writeToFile(formatted);
  }

  _colorize(level, formatted) {
    const colors = {
      ERROR: chalk.red,
      WARN: chalk.yellow,
      INFO: chalk.cyan,
      DEBUG: chalk.gray,
    };

    const colorFn = colors[level] || chalk.white;
    return colorFn(`${formatted.context} ${formatted.message}`);
  }

  error(message, data) {
    this._log('ERROR', message, data);
  }

  warn(message, data) {
    this._log('WARN', message, data);
  }

  info(message, data) {
    this._log('INFO', message, data);
  }

  debug(message, data) {
    this._log('DEBUG', message, data);
  }
}

export default Logger;
