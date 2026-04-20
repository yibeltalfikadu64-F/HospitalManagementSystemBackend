const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const path = require('path');
const fs = require('fs');

// Create logs directory if it doesn't exist
const logDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Custom format for console logging
const consoleFormat = winston.format.printf(({ timestamp, level, message, ...meta }) => {
  let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;
  if (Object.keys(meta).length > 0 && meta.stack) {
    log += `\n${meta.stack}`;
  } else if (Object.keys(meta).length > 0) {
    log += `\n${JSON.stringify(meta, null, 2)}`;
  }
  return log;
});

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
  audit: 5
};

// Define colors for each level
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'blue',
  audit: 'cyan'
};

winston.addColors(colors);

// Create transports for different log files

// 1. Error Logger Transport
const errorTransport = new DailyRotateFile({
  filename: path.join(logDir, 'error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '30d',
  level: 'error',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  )
});

// 2. Combined Logger Transport
const combinedTransport = new DailyRotateFile({
  filename: path.join(logDir, 'combined-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '50m',
  maxFiles: '30d',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.json()
  )
});

// 3. Access Logger Transport
const accessTransport = new DailyRotateFile({
  filename: path.join(logDir, 'access-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '50m',
  maxFiles: '30d',
  level: 'http',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.json()
  )
});

// 4. Exceptions Logger Transport
const exceptionsTransport = new DailyRotateFile({
  filename: path.join(logDir, 'exceptions-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '30d',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  )
});

// 5. Audit Logger Transport
const auditTransport = new DailyRotateFile({
  filename: path.join(logDir, 'audit-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '50m',
  maxFiles: '90d', // Keep audit logs longer
  level: 'audit',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.json()
  )
});

// Console transport for development
const consoleTransport = new winston.transports.Console({
  format: winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    consoleFormat
  )
});

// Create the loggers
const errorLogger = winston.createLogger({
  levels,
  transports: [errorTransport],
  exceptionHandlers: [exceptionsTransport]
});

const combinedLogger = winston.createLogger({
  levels,
  transports: [combinedTransport]
});

const accessLogger = winston.createLogger({
  levels,
  transports: [accessTransport]
});

const exceptionsLogger = winston.createLogger({
  levels,
  transports: [exceptionsTransport],
  exceptionHandlers: [exceptionsTransport]
});

const auditLogger = winston.createLogger({
  levels,
  transports: [auditTransport]
});

// Add console transport in development
if (process.env.NODE_ENV !== 'production') {
  errorLogger.add(consoleTransport);
  combinedLogger.add(consoleTransport);
  accessLogger.add(consoleTransport);
  auditLogger.add(consoleTransport);
}

// Helper functions for different log types
const logError = (message, meta = {}) => {
  errorLogger.error(message, { ...meta, timestamp: new Date().toISOString() });
};

const logInfo = (message, meta = {}) => {
  combinedLogger.info(message, { ...meta, timestamp: new Date().toISOString() });
};

const logDebug = (message, meta = {}) => {
  combinedLogger.debug(message, { ...meta, timestamp: new Date().toISOString() });
};

const logWarn = (message, meta = {}) => {
  combinedLogger.warn(message, { ...meta, timestamp: new Date().toISOString() });
};

const logAccess = (req, res, responseTime) => {
  const logData = {
    method: req.method,
    url: req.url,
    status: res.statusCode,
    responseTime: `${responseTime}ms`,
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('user-agent') || 'unknown',
    userId: req.user?.id || 'anonymous',
    timestamp: new Date().toISOString()
  };
  accessLogger.http('API Access', logData);
};

const logAudit = (action, userId, details = {}) => {
  const auditData = {
    action,
    userId,
    details,
    timestamp: new Date().toISOString(),
    ip: details.ip || 'unknown',
    userAgent: details.userAgent || 'unknown'
  };
  auditLogger.audit('Audit Event', auditData);
};

const logException = (error, req = null) => {
  const exceptionData = {
    message: error.message,
    stack: error.stack,
    url: req?.url,
    method: req?.method,
    body: req?.body,
    query: req?.query,
    params: req?.params,
    userId: req?.user?.id,
    timestamp: new Date().toISOString()
  };
  exceptionsLogger.error('Uncaught Exception', exceptionData);
};

// Function to get all log files
const getLogFiles = () => {
  try {
    const files = fs.readdirSync(logDir);
    return files.map(file => ({
      name: file,
      path: path.join(logDir, file),
      size: fs.statSync(path.join(logDir, file)).size,
      modified: fs.statSync(path.join(logDir, file)).mtime
    }));
  } catch (error) {
    logError(`Failed to get log files: ${error.message}`);
    return [];
  }
};

// Function to clear old logs
const clearOldLogs = (daysToKeep = 30) => {
  try {
    const now = Date.now();
    const files = fs.readdirSync(logDir);
    let deletedCount = 0;

    files.forEach(file => {
      const filePath = path.join(logDir, file);
      const stats = fs.statSync(filePath);
      const daysOld = (now - stats.mtime.getTime()) / (1000 * 60 * 60 * 24);
      
      if (daysOld > daysToKeep) {
        fs.unlinkSync(filePath);
        deletedCount++;
        logInfo(`Deleted old log file: ${file}`);
      }
    });

    return deletedCount;
  } catch (error) {
    logError(`Failed to clear old logs: ${error.message}`);
    return 0;
  }
};

// Schedule automatic log cleanup (run once a day)
if (process.env.NODE_ENV === 'production') {
  setInterval(() => {
    clearOldLogs(30);
  }, 24 * 60 * 60 * 1000);
}

module.exports = {
  errorLogger,
  combinedLogger,
  accessLogger,
  exceptionsLogger,
  auditLogger,
  logError,
  logInfo,
  logDebug,
  logWarn,
  logAccess,
  logAudit,
  logException,
  getLogFiles,
  clearOldLogs
};