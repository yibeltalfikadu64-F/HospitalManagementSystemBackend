const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { logInfo, logError } = require('../config/logger');

class TokenGenerator {
  constructor() {
    this.jwtSecret = process.env.JWT_SECRET;
    this.jwtRefreshSecret = process.env.JWT_REFRESH_SECRET;
    this.jwtExpire = process.env.JWT_EXPIRE || '30d';
    this.jwtRefreshExpire = process.env.JWT_REFRESH_EXPIRE || '7d';
  }

  // Generate JWT access token
  generateAccessToken(userId, email, role, additionalData = {}) {
    try {
      const payload = {
        id: userId,
        email,
        role,
        ...additionalData,
        iat: Math.floor(Date.now() / 1000)
      };
      
      const token = jwt.sign(payload, this.jwtSecret, {
        expiresIn: this.jwtExpire
      });
      
      logInfo(`Access token generated for user: ${email}`, { userId, role });
      return token;
    } catch (error) {
      logError(`Access token generation failed: ${error.message}`);
      throw error;
    }
  }

  // Generate refresh token
  generateRefreshToken(userId, email) {
    try {
      const payload = {
        id: userId,
        email,
        type: 'refresh',
        iat: Math.floor(Date.now() / 1000)
      };
      
      const token = jwt.sign(payload, this.jwtRefreshSecret, {
        expiresIn: this.jwtRefreshExpire
      });
      
      logInfo(`Refresh token generated for user: ${email}`, { userId });
      return token;
    } catch (error) {
      logError(`Refresh token generation failed: ${error.message}`);
      throw error;
    }
  }

  // Generate both tokens
  generateTokens(userId, email, role, additionalData = {}) {
    const accessToken = this.generateAccessToken(userId, email, role, additionalData);
    const refreshToken = this.generateRefreshToken(userId, email);
    
    return {
      accessToken,
      refreshToken,
      expiresIn: this.getTokenExpirySeconds(this.jwtExpire)
    };
  }

  // Verify access token
  verifyAccessToken(token) {
    try {
      const decoded = jwt.verify(token, this.jwtSecret);
      logDebug('Access token verified successfully', { userId: decoded.id });
      return { valid: true, decoded };
    } catch (error) {
      let message = 'Invalid token';
      if (error.name === 'TokenExpiredError') {
        message = 'Token expired';
      } else if (error.name === 'JsonWebTokenError') {
        message = 'Malformed token';
      }
      
      logWarn(`Access token verification failed: ${message}`, { error: error.message });
      return { valid: false, error: message };
    }
  }

  // Verify refresh token
  verifyRefreshToken(token) {
    try {
      const decoded = jwt.verify(token, this.jwtRefreshSecret);
      
      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }
      
      logDebug('Refresh token verified successfully', { userId: decoded.id });
      return { valid: true, decoded };
    } catch (error) {
      let message = 'Invalid refresh token';
      if (error.name === 'TokenExpiredError') {
        message = 'Refresh token expired';
      }
      
      logWarn(`Refresh token verification failed: ${message}`, { error: error.message });
      return { valid: false, error: message };
    }
  }

  // Generate password reset token
  generatePasswordResetToken(userId, email) {
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1); // 1 hour expiry
    
    logInfo(`Password reset token generated for user: ${email}`, { userId });
    
    return {
      token: resetToken,
      tokenHash: resetTokenHash,
      expiresAt
    };
  }

  // Verify password reset token
  verifyPasswordResetToken(token, storedHash) {
    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');
    
    const isValid = tokenHash === storedHash;
    
    if (isValid) {
      logInfo('Password reset token verified successfully');
    } else {
      logWarn('Password reset token verification failed');
    }
    
    return isValid;
  }

  // Generate email verification token
  generateEmailVerificationToken(userId, email) {
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationTokenHash = crypto
      .createHash('sha256')
      .update(verificationToken)
      .digest('hex');
    
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry
    
    logInfo(`Email verification token generated for user: ${email}`, { userId });
    
    return {
      token: verificationToken,
      tokenHash: verificationTokenHash,
      expiresAt
    };
  }

  // Generate API key for external integrations
  generateAPIKey(name, userId, permissions = []) {
    const apiKey = crypto.randomBytes(32).toString('hex');
    const apiKeyHash = crypto
      .createHash('sha256')
      .update(apiKey)
      .digest('hex');
    
    const expiresAt = new Date();
    expiresAt.setFullYear(expiresAt.getFullYear() + 1); // 1 year expiry
    
    logInfo(`API key generated: ${name}`, { userId, permissions });
    
    return {
      apiKey,
      apiKeyHash,
      name,
      permissions,
      expiresAt,
      createdAt: new Date()
    };
  }

  // Generate OTP (One-Time Password)
  generateOTP(length = 6, expiryMinutes = 10) {
    const otp = crypto
      .randomInt(Math.pow(10, length - 1), Math.pow(10, length))
      .toString();
    
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + expiryMinutes);
    
    logInfo(`OTP generated: ${otp}`, { length, expiryMinutes });
    
    return {
      otp,
      expiresAt
    };
  }

  // Generate session token
  generateSessionToken(userId, sessionData = {}) {
    const sessionToken = crypto.randomBytes(64).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 days session
    
    logInfo(`Session token generated for user: ${userId}`);
    
    return {
      sessionToken,
      expiresAt,
      sessionData
    };
  }

  // Decode token without verification (for debugging)
  decodeToken(token) {
    try {
      const decoded = jwt.decode(token);
      return { success: true, decoded };
    } catch (error) {
      logError(`Token decode failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Get token expiry in seconds
  getTokenExpirySeconds(expireString) {
    const units = {
      s: 1,
      m: 60,
      h: 3600,
      d: 86400,
      w: 604800
    };
    
    const match = expireString.match(/^(\d+)([smhdw])$/);
    if (match) {
      const value = parseInt(match[1]);
      const unit = match[2];
      return value * (units[unit] || 1);
    }
    
    // Default to 30 days
    return 30 * 86400;
  }

  // Blacklist token (for logout)
  blacklistToken(token, expirySeconds) {
    // This would typically store in Redis
    logInfo(`Token blacklisted`, { token: token.substring(0, 20) + '...' });
    return true;
  }

  // Check if token is blacklisted
  isTokenBlacklisted(token) {
    // This would check Redis
    return false;
  }

  // Generate unique request ID
  generateRequestId() {
    return crypto.randomBytes(16).toString('hex');
  }

  // Generate correlation ID for distributed tracing
  generateCorrelationId() {
    return `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  }

  // Hash sensitive data
  hashData(data) {
    return crypto
      .createHash('sha256')
      .update(data)
      .digest('hex');
  }

  // Compare hashed data
  compareHash(data, hash) {
    const dataHash = this.hashData(data);
    return dataHash === hash;
  }
}

// Helper function to extract token from request
const extractTokenFromRequest = (req) => {
  let token = null;
  
  // Check Authorization header
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  
  // Check cookie
  if (!token && req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }
  
  // Check query parameter (less secure, for specific cases)
  if (!token && req.query && req.query.token) {
    token = req.query.token;
  }
  
  return token;
};

// Middleware to extract and validate token
const tokenMiddleware = (req, res, next) => {
  const token = extractTokenFromRequest(req);
  
  if (token) {
    const result = tokenGenerator.verifyAccessToken(token);
    if (result.valid) {
      req.user = result.decoded;
    }
  }
  
  next();
};

const tokenGenerator = new TokenGenerator();

module.exports = {
  tokenGenerator,
  extractTokenFromRequest,
  tokenMiddleware,
  TokenGenerator
};