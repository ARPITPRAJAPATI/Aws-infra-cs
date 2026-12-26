const LOG_LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const configuredLevel = LOG_LEVELS[process.env.LOG_LEVEL?.toLowerCase()] ?? LOG_LEVELS.info;

function write(level, message, meta = {}) {
  if (LOG_LEVELS[level] < configuredLevel) return;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: 'booking-engine',
    message,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === 'error' || level === 'warn') {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
}

export const logger = {
  debug: (message, meta) => write('debug', message, meta),
  info: (message, meta) => write('info', message, meta),
  warn: (message, meta) => write('warn', message, meta),
  error: (message, meta) => write('error', message, meta),
};
