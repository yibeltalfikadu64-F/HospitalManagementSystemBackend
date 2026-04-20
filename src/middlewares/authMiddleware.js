const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { logError, logAudit } = require('../config/logger');

// Protect routes - verify JWT token
exports.protect = async (req, res, next) => {
  try {
    let token;
    
    // Check for token in headers
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    
    // Check for token in cookies (optional)
    if (!token && req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }
    
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to access this route. Please login.'
      });
    }
    
    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token has expired. Please login again.'
        });
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid token. Please login again.'
      });
    }
    
    // Get user from database
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found. Please login again.'
      });
    }
    
    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.'
      });
    }
    
    // Attach user to request
    req.user = user;
    req.userId = user._id;
    req.userRole = user.role;
    
    // Log successful authentication
    logAudit('AUTH_SUCCESS', user._id, { 
      ip: req.ip, 
      userAgent: req.get('user-agent'),
      method: req.method,
      url: req.url
    });
    
    next();
  } catch (error) {
    logError(`Auth middleware error: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Server error during authentication'
    });
  }
};

// Optional auth - doesn't require authentication but attaches user if available
exports.optionalAuth = async (req, res, next) => {
  try {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (user && user.isActive) {
        req.user = user;
      }
    }
    
    next();
  } catch (error) {
    // Don't fail on optional auth errors
    next();
  }
};

// Authorize by roles
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    
    if (!roles.includes(req.user.role)) {
      logAudit('UNAUTHORIZED_ACCESS', req.user._id, {
        requiredRoles: roles,
        userRole: req.user.role,
        url: req.url,
        method: req.method
      });
      
      return res.status(403).json({
        success: false,
        message: `Access denied. ${req.user.role} role does not have permission to access this resource.`,
        requiredRoles: roles
      });
    }
    
    next();
  };
};

// Check if user owns the resource
exports.checkOwnership = (getResourceUserId) => {
  return async (req, res, next) => {
    try {
      const resourceUserId = await getResourceUserId(req);
      
      if (!resourceUserId) {
        return res.status(404).json({
          success: false,
          message: 'Resource not found'
        });
      }
      
      // Admin can access any resource
      if (req.user.role === 'admin') {
        return next();
      }
      
      // Check ownership
      if (req.user._id.toString() === resourceUserId.toString()) {
        return next();
      }
      
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this resource'
      });
    } catch (error) {
      logError(`Ownership check error: ${error.message}`);
      res.status(500).json({
        success: false,
        message: 'Server error during authorization'
      });
    }
  };
};

// Check permission for specific actions
exports.hasPermission = (permission) => {
  return async (req, res, next) => {
    try {
      // Admin has all permissions
      if (req.user.role === 'admin') {
        return next();
      }
      
      // Check user permissions (if implemented in user model)
      const userPermissions = req.user.permissions || [];
      
      if (userPermissions.includes(permission)) {
        return next();
      }
      
      return res.status(403).json({
        success: false,
        message: `Missing required permission: ${permission}`
      });
    } catch (error) {
      logError(`Permission check error: ${error.message}`);
      res.status(500).json({
        success: false,
        message: 'Server error during permission check'
      });
    }
  };
};

// Rate limiting for sensitive operations
exports.sensitiveRateLimit = (req, res, next) => {
  // This would be implemented with express-rate-limit
  // For now, just pass through
  next();
};

// Check if email is verified (for protected routes that require verification)
exports.isEmailVerified = (req, res, next) => {
  if (!req.user.isEmailVerified) {
    return res.status(403).json({
      success: false,
      message: 'Please verify your email address before accessing this resource'
    });
  }
  next();
};