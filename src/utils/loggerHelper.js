const fs = require('fs');
const path = require('path');
const { logInfo, logError, logWarn, logDebug, logAudit } = require('../config/logger');

// Log levels
const LOG_LEVELS = {
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug',
  AUDIT: 'audit'
};

// Logger Helper Class
class LoggerHelper {
  constructor() {
    this.logsDirectory = path.join(__dirname, '../logs');
    this.ensureLogsDirectory();
  }

  // Ensure logs directory exists
  ensureLogsDirectory() {
    if (!fs.existsSync(this.logsDirectory)) {
      fs.mkdirSync(this.logsDirectory, { recursive: true });
      logInfo(`Logs directory created at: ${this.logsDirectory}`);
    }
  }

  // Format log message
  formatMessage(level, message, metadata = {}) {
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...metadata,
      pid: process.pid,
      hostname: require('os').hostname()
    };
  }

  // Log error with stack trace
  logErrorWithStack(error, context = {}) {
    const errorMessage = error.message || 'Unknown error';
    const stackTrace = error.stack;
    
    logError(errorMessage, {
      ...context,
      stack: stackTrace,
      name: error.name,
      code: error.code
    });
    
    // Also log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error(`[ERROR] ${errorMessage}`);
      console.error(stackTrace);
    }
  }

  // Log API request/response
  logAPIRequest(req, res, responseTime) {
    const logData = {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      responseTime: `${responseTime}ms`,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
      userId: req.user?._id || 'anonymous',
      userRole: req.user?.role || 'anonymous'
    };
    
    if (res.statusCode >= 400 && res.statusCode < 500) {
      logWarn('Client Error Response', logData);
    } else if (res.statusCode >= 500) {
      logError('Server Error Response', logData);
    } else {
      logInfo('API Request', logData);
    }
  }

  // Log database operation
  logDatabaseOperation(operation, collection, filter = {}, duration = 0) {
    const logData = {
      operation,
      collection,
      filter: JSON.stringify(filter),
      duration: `${duration}ms`,
      timestamp: new Date().toISOString()
    };
    
    if (duration > 1000) {
      logWarn(`Slow Database Query: ${operation} on ${collection}`, logData);
    } else {
      logDebug(`Database Operation: ${operation} on ${collection}`, logData);
    }
  }

  // Log user action
  logUserAction(userId, action, details = {}) {
    logAudit(action, userId, {
      ...details,
      timestamp: new Date().toISOString(),
      userAgent: details.userAgent || 'unknown',
      ip: details.ip || 'unknown'
    });
  }

  // Log system event
  logSystemEvent(event, status, details = {}) {
    const logData = {
      event,
      status,
      ...details,
      timestamp: new Date().toISOString()
    };
    
    if (status === 'success') {
      logInfo(`System Event: ${event}`, logData);
    } else if (status === 'failure') {
      logError(`System Event Failed: ${event}`, logData);
    } else {
      logWarn(`System Event: ${event}`, logData);
    }
  }

  // Log security event
  logSecurityEvent(event, userId, details = {}) {
    logAudit(`SECURITY_${event}`, userId, {
      ...details,
      eventType: 'security',
      timestamp: new Date().toISOString()
    });
  }

  // Log performance metric
  logPerformance(metric, value, unit = 'ms', tags = {}) {
    const logData = {
      metric,
      value,
      unit,
      tags,
      timestamp: new Date().toISOString()
    };
    
    logDebug(`Performance Metric: ${metric}`, logData);
  }

  // Create audit trail entry
  createAuditTrail(userId, action, resourceType, resourceId, changes = {}, previousState = null) {
    const auditEntry = {
      userId,
      action,
      resourceType,
      resourceId,
      changes,
      previousState,
      timestamp: new Date().toISOString(),
      ip: this.getCurrentIP(),
      userAgent: this.getCurrentUserAgent()
    };
    
    logAudit(`AUDIT_TRAIL: ${action} on ${resourceType}`, userId, auditEntry);
    return auditEntry;
  }

  // Get current IP (to be used in middleware)
  getCurrentIP() {
    // This would be set by middleware
    return global.currentRequestIP || 'unknown';
  }

  // Get current User Agent
  getCurrentUserAgent() {
    return global.currentRequestUserAgent || 'unknown';
  }

  // Log batch operation
  async logBatchOperation(operationName, items, processFunction) {
    const startTime = Date.now();
    let successCount = 0;
    let failureCount = 0;
    const errors = [];
    
    logInfo(`Starting batch operation: ${operationName}`, { totalItems: items.length });
    
    for (const item of items) {
      try {
        await processFunction(item);
        successCount++;
      } catch (error) {
        failureCount++;
        errors.push({ item: item.id || item, error: error.message });
        this.logErrorWithStack(error, { operation: operationName, item });
      }
    }
    
    const duration = Date.now() - startTime;
    
    const summary = {
      operationName,
      totalItems: items.length,
      successCount,
      failureCount,
      duration: `${duration}ms`,
      errors: errors.slice(0, 10) // Limit errors in log
    };
    
    if (failureCount > 0) {
      logWarn(`Batch operation completed with errors: ${operationName}`, summary);
    } else {
      logInfo(`Batch operation completed: ${operationName}`, summary);
    }
    
    return summary;
  }

  // Log scheduled job execution
  logScheduledJob(jobName, status, details = {}) {
    const logData = {
      jobName,
      status,
      ...details,
      timestamp: new Date().toISOString()
    };
    
    if (status === 'success') {
      logInfo(`Scheduled Job: ${jobName}`, logData);
    } else if (status === 'failed') {
      logError(`Scheduled Job Failed: ${jobName}`, logData);
    } else {
      logWarn(`Scheduled Job: ${jobName}`, logData);
    }
  }

  // Log configuration change
  logConfigChange(changedBy, configKey, oldValue, newValue) {
    const logData = {
      changedBy,
      configKey,
      oldValue,
      newValue,
      timestamp: new Date().toISOString()
    };
    
    logAudit('CONFIG_CHANGE', changedBy, logData);
  }

  // Log file upload/download
  logFileOperation(operation, fileName, fileSize, userId, status) {
    const logData = {
      operation,
      fileName,
      fileSize: `${fileSize} bytes`,
      userId,
      status,
      timestamp: new Date().toISOString()
    };
    
    if (status === 'success') {
      logInfo(`File ${operation}: ${fileName}`, logData);
    } else {
      logError(`File ${operation} failed: ${fileName}`, logData);
    }
  }

  // Log external API call
  logExternalAPICall(service, endpoint, method, statusCode, duration, requestData = null, responseData = null) {
    const logData = {
      service,
      endpoint,
      method,
      statusCode,
      duration: `${duration}ms`,
      timestamp: new Date().toISOString()
    };
    
    // Add request/response data in development only
    if (process.env.NODE_ENV === 'development') {
      if (requestData) logData.requestData = this.sanitizeData(requestData);
      if (responseData) logData.responseData = this.sanitizeData(responseData);
    }
    
    if (statusCode >= 400) {
      logError(`External API Call Failed: ${service}`, logData);
    } else {
      logDebug(`External API Call: ${service}`, logData);
    }
  }

  // Sanitize sensitive data from logs
  sanitizeData(data) {
    if (!data) return data;
    
    const sanitized = { ...data };
    const sensitiveFields = [
      'password', 'token', 'apiKey', 'secret', 'creditCard',
      'cvv', 'ssn', 'authorization', 'cookie'
    ];
    
    sensitiveFields.forEach(field => {
      if (sanitized[field]) {
        sanitized[field] = '***REDACTED***';
      }
    });
    
    return sanitized;
  }

  // Get log statistics
  getLogStatistics() {
    try {
      const files = fs.readdirSync(this.logsDirectory);
      const stats = {
        totalFiles: files.length,
        totalSize: 0,
        filesByType: {}
      };
      
      files.forEach(file => {
        const filePath = path.join(this.logsDirectory, file);
        const fileStats = fs.statSync(filePath);
        stats.totalSize += fileStats.size;
        
        const extension = path.extname(file);
        const baseName = file.replace(extension, '').split('-')[0];
        stats.filesByType[baseName] = (stats.filesByType[baseName] || 0) + 1;
      });
      
      stats.totalSizeMB = (stats.totalSize / (1024 * 1024)).toFixed(2);
      
      return stats;
    } catch (error) {
      this.logErrorWithStack(error, { context: 'getLogStatistics' });
      return null;
    }
  }

  // Rotate logs manually
  rotateLogs() {
    try {
      const files = fs.readdirSync(this.logsDirectory);
      const now = new Date();
      const currentDate = now.toISOString().split('T')[0];
      
      files.forEach(file => {
        const filePath = path.join(this.logsDirectory, file);
        const fileStats = fs.statSync(filePath);
        const fileDate = fileStats.mtime.toISOString().split('T')[0];
        
        // Rotate if file is from a different day and not already rotated
        if (fileDate !== currentDate && !file.includes(currentDate)) {
          const newFileName = file.replace('.log', `-${fileDate}.log`);
          const newFilePath = path.join(this.logsDirectory, newFileName);
          fs.renameSync(filePath, newFilePath);
          logInfo(`Log file rotated: ${file} -> ${newFileName}`);
        }
      });
      
      return { success: true, message: 'Logs rotated successfully' };
    } catch (error) {
      this.logErrorWithStack(error, { context: 'rotateLogs' });
      return { success: false, error: error.message };
    }
  }
}

module.exports = new LoggerHelper();