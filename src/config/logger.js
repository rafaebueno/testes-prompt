const chalk = require('chalk');

/**
 * Logger utility with colored output and timestamps
 */
class Logger {
  constructor() {
    this.logLevel = process.env.LOG_LEVEL || 'info';
    this.levels = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3
    };
  }

  getTimestamp() {
    const now = new Date();
    return now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  shouldLog(level) {
    return this.levels[level] >= this.levels[this.logLevel];
  }

  success(message, data = null) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.green('✓');
    console.log(`${timestamp} ${prefix} ${chalk.green(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  error(message, error = null) {
    if (!this.shouldLog('error')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.red('✗');
    console.log(`${timestamp} ${prefix} ${chalk.red(message)}`);
    if (error) {
      if (error.stack) {
        console.log(chalk.red(error.stack));
      } else {
        console.log(chalk.red(JSON.stringify(error, null, 2)));
      }
    }
  }

  warning(message, data = null) {
    if (!this.shouldLog('warn')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.yellow('⚠');
    console.log(`${timestamp} ${prefix} ${chalk.yellow(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  info(message, data = null) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.blue('→');
    console.log(`${timestamp} ${prefix} ${chalk.blue(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  loading(message) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.cyan('⏳');
    console.log(`${timestamp} ${prefix} ${chalk.cyan(message)}`);
  }

  database(message, data = null) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.magenta('💾');
    console.log(`${timestamp} ${prefix} ${chalk.magenta(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  request(message, data = null) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.cyan('📨');
    console.log(`${timestamp} ${prefix} ${chalk.cyan(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  response(message, data = null) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.cyan('📤');
    console.log(`${timestamp} ${prefix} ${chalk.cyan(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  search(message, data = null) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.blue('🔍');
    console.log(`${timestamp} ${prefix} ${chalk.blue(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  iteration(message, data = null) {
    if (!this.shouldLog('info')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    const prefix = chalk.yellow('🔄');
    console.log(`${timestamp} ${prefix} ${chalk.yellow(message)}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }

  debug(message, data = null) {
    if (!this.shouldLog('debug')) return;
    const timestamp = chalk.gray(`[${this.getTimestamp()}]`);
    console.log(`${timestamp} ${chalk.gray('[DEBUG]')} ${message}`);
    if (data) console.log(chalk.gray(JSON.stringify(data, null, 2)));
  }
}

module.exports = new Logger();
