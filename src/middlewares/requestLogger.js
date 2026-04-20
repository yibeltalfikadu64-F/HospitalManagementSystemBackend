const { logAccess } = require('../config/logger');
const moment = require('moment');

// Request logging middleware
const requestLogger = (req, res, next) => {
  const start = Date.now();
  const startTime = moment();
  
  // Store original end function
  const originalEnd = res.end;
  
  // Track if response has been logged
  let responseLogged = false;
  
  // Override end function to log after response is sent
  res.end = function(...args) {
    if (!responseLogged) {
      const responseTime = Date.now() - start;
      const endTime = moment();
      
      // Log request details
      const logData = {
        method: req.method,
        url: req.url,
        status: res.statusCode,
        responseTime: `${responseTime}ms`,
        ip: req.ip || req.connection.remoteAddress || req.socket.remoteAddress,
        userAgent: req.get('user-agent') || 'unknown',
        userId: req.user?.id || 'anonymous',
        userRole: req.user?.role || 'anonymous',
        startTime: startTime.format('YYYY-MM-DD HH:mm:ss'),
        endTime: endTime.format('YYYY-MM-DD HH:mm:ss'),
        contentLength: res.get('content-length') || 0,
        referer: req.get('referer') || 'direct'
      };
      
      // Add query params for GET requests (excluding sensitive data)
      if (req.method === 'GET' && req.query) {
        const safeQuery = { ...req.query };
        // Remove sensitive information
        delete safeQuery.password;
        delete safeQuery.token;
        delete safeQuery.apiKey;
        logData.query = safeQuery;
      }
      
      // Add request body for non-GET requests (excluding sensitive data)
      if (req.method !== 'GET' && req.body) {
        const safeBody = { ...req.body };
        // Remove sensitive information
        delete safeBody.password;
        delete safeBody.currentPassword;
        delete safeBody.newPassword;
        delete safeBody.token;
        delete safeBody.apiKey;
        delete safeBody.creditCard;
        delete safeBody.cvv;
        logData.body = safeBody;
      }
      
      // Log based on status code
      if (res.statusCode >= 400) {
        logAccess(req, res, responseTime, 'error');
      } else {
        logAccess(req, res, responseTime, 'info');
      }
      
      responseLogged = true;
    }
    
    originalEnd.apply(this, args);
  };
  
  next();
};

// Detailed request logger for debugging
const detailedRequestLogger = (req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.log('\n========================================');
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    console.log('Headers:', JSON.stringify(req.headers, null, 2));
    console.log('Query:', JSON.stringify(req.query, null, 2));
    console.log('Params:', JSON.stringify(req.params, null, 2));
    if (req.body && Object.keys(req.body).length > 0) {
      console.log('Body:', JSON.stringify(req.body, null, 2));
    }
    console.log('========================================\n');
  }
  next();
};

// Skip logging for certain routes (like health checks)
const skipLogging = (paths = ['/health', '/metrics']) => {
  return (req, res, next) => {
    if (paths.includes(req.path)) {
      // Don't log these routes
      return next();
    }
    requestLogger(req, res, next);
  };
};

// Log only errors middleware
const errorLogger = (err, req, res, next) => {
  const logData = {
    method: req.method,
    url: req.url,
    status: err.statusCode || 500,
    message: err.message,
    stack: err.stack,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    userId: req.user?.id || 'anonymous'
  };
  
  console.error('Error Log:', JSON.stringify(logData, null, 2));
  next(err);
};

module.exports = {
  requestLogger,
  detailedRequestLogger,
  skipLogging,
  errorLogger
};