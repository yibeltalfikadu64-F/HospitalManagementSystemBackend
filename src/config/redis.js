const Redis = require('redis');
const { logInfo, logError } = require('./logger');

let redisClient = null;

const connectRedis = async () => {
  try {
    redisClient = Redis.createClient({
      url: process.env.REDIS_URL || `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`,
      password: process.env.REDIS_PASSWORD,
    });

    redisClient.on('error', (err) => {
      logError(`Redis Client Error: ${err}`);
      console.error(`❌ Redis Client Error: ${err}`);
    });

    redisClient.on('connect', () => {
      logInfo('Redis connected successfully');
      console.log('✅ Redis connected successfully');
    });

    await redisClient.connect();

    return redisClient;
  } catch (error) {
    logError(`Redis connection failed: ${error.message}`);
    console.warn(`⚠️ Redis connection failed: ${error.message}. Continuing without Redis...`);
    return null;
  }
};

// Cache middleware
const cacheMiddleware = (duration = 300) => {
  return async (req, res, next) => {
    if (!redisClient) {
      return next();
    }

    const key = `cache:${req.originalUrl || req.url}`;
    
    try {
      const cachedData = await redisClient.get(key);
      
      if (cachedData) {
        const data = JSON.parse(cachedData);
        return res.json({
          success: true,
          fromCache: true,
          data
        });
      }
      
      // Store original send function
      const originalSend = res.json;
      
      // Override send function
      res.json = function(data) {
        if (data.success !== false) {
          redisClient.setEx(key, duration, JSON.stringify(data.data));
        }
        originalSend.call(this, data);
      };
      
      next();
    } catch (error) {
      logError(`Cache middleware error: ${error.message}`);
      next();
    }
  };
};

// Clear cache helper
const clearCache = async (pattern) => {
  if (!redisClient) return;
  
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
      logInfo(`Cleared ${keys.length} cache entries matching: ${pattern}`);
    }
  } catch (error) {
    logError(`Clear cache error: ${error.message}`);
  }
};

// Get cached data
const getCached = async (key) => {
  if (!redisClient) return null;
  
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    logError(`Get cached error: ${error.message}`);
    return null;
  }
};

// Set cached data
const setCached = async (key, data, duration = 300) => {
  if (!redisClient) return;
  
  try {
    await redisClient.setEx(key, duration, JSON.stringify(data));
  } catch (error) {
    logError(`Set cached error: ${error.message}`);
  }
};

module.exports = {
  connectRedis,
  redisClient,
  cacheMiddleware,
  clearCache,
  getCached,
  setCached
};