const { verifyAccessToken, isTokenBlacklisted, removeActiveAccessToken } = require('../utils/jwt');

// JWT Middleware аутентификации
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer ТОКЕН

    if (!token) {
      return res.status(401).json({
        error: 'Access denied',
        message: 'No token provided'
      });
    }

    // Проверка, находится ли токен в черном списке
    const isBlacklisted = await isTokenBlacklisted(token);
    if (isBlacklisted) {
      return res.status(401).json({
        error: 'Access denied',
        message: 'Token has been revoked'
      });
    }

    // Проверка токена
    const decoded = verifyAccessToken(token);
    
    // Удаляем токен из активных (он уже использован)
    await removeActiveAccessToken(token);
    
    // Добавление информации о пользователе в запрос
    req.user = {
      userId: decoded.userId,
      deviceId: decoded.deviceId
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(401).json({
      error: 'Access denied',
      message: error.message || 'Invalid token'
    });
  }
};

// Опциональный middleware аутентификации (для маршрутов, которые могут работать с аутентификацией или без неё)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const isBlacklisted = await isTokenBlacklisted(token);
      if (!isBlacklisted) {
        const decoded = verifyAccessToken(token);
        req.user = {
          userId: decoded.userId,
          deviceId: decoded.deviceId
        };
      }
    }

    next();
  } catch (error) {
    // Продолжить без аутентификации для опциональной аутентификации
    next();
  }
};

// Ограничение частоты запросов для endpoints аутентификации
const authRateLimit = (req, res, next) => {
  // Это будет реализовано с express-rate-limit в маршруте
  next();
};

module.exports = {
  authenticateToken,
  optionalAuth,
  authRateLimit
};
