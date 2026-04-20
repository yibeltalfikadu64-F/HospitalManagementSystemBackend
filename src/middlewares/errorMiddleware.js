const { logError, logException } = require('../config/logger');
const mongoose = require('mongoose');

// Error handler middleware
const errorMiddleware = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  
  // Log error
  logError(`Error: ${error.message}`, {
    stack: err.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    query: req.query,
    params: req.params,
    userId: req.user?._id,
    ip: req.ip,
    userAgent: req.get('user-agent')
  });
  
  // Mongoose bad ObjectId
  if (err instanceof mongoose.Types.ObjectId.CastError) {
    const message = `Resource not found with id of ${err.value}`;
    error = new Error(message);
    error.statusCode = 404;
  }
  
  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    const message = `Duplicate field value entered for ${field}. Please use another value.`;
    error = new Error(message);
    error.statusCode = 400;
  }
  
  // Mongoose validation error
  if (err instanceof mongoose.Error.ValidationError) {
    const message = Object.values(err.errors).map(val => val.message).join(', ');
    error = new Error(message);
    error.statusCode = 400;
  }
  
  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = new Error('Invalid token. Please log in again.');
    error.statusCode = 401;
  }
  
  if (err.name === 'TokenExpiredError') {
    error = new Error('Token expired. Please log in again.');
    error.statusCode = 401;
  }
  
  // Send response
  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal Server Error';
  
  // Log exception for 500 errors
  if (statusCode === 500) {
    logException(err, req);
  }
  
  res.status(statusCode).json({
    success: false,
    message,
    status: statusCode,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};

// 404 Not Found handler
const notFoundMiddleware = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  
  logError(`404 Not Found: ${req.method} ${req.originalUrl}`, {
    ip: req.ip,
    userAgent: req.get('user-agent')
  });
  
  res.status(404).json({
    success: false,
    message: `Cannot find ${req.originalUrl} on this server`,
    status: 404
  });
};

// Async handler to catch errors in async routes
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Database error handler
const dbErrorHandler = (err, req, res, next) => {
  if (err.name === 'MongoNetworkError') {
    logError('MongoDB network error', { error: err.message });
    return res.status(503).json({
      success: false,
      message: 'Database connection error. Please try again later.',
      status: 503
    });
  }
  next(err);
};

// Validation error handler for express-validator
const validationErrorHandler = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(err => ({
      field: err.param,
      message: err.msg
    }));
    
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: formattedErrors
    });
  }
  next();
};

module.exports = {
  errorMiddleware,
  notFoundMiddleware,
  asyncHandler,
  dbErrorHandler,
  validationErrorHandler
};