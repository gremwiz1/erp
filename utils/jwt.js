const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { executeQuery } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_jwt_key_here';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your_super_secret_refresh_key_here';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '10m';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

// Генерация JWT access токена
const generateAccessToken = (userId, deviceId = null) => {
  return jwt.sign(
    { 
      userId,
      deviceId,
      type: 'access'
    },
    JWT_SECRET,
    { 
      expiresIn: JWT_EXPIRES_IN,
      issuer: 'erp-api',
      audience: 'erp-client'
    }
  );
};

// Генерация refresh токена
const generateRefreshToken = (userId, deviceId = null) => {
  const tokenId = crypto.randomUUID();
  const token = jwt.sign(
    { 
      userId,
      tokenId,
      type: 'refresh'
    },
    JWT_REFRESH_SECRET,
    { 
      expiresIn: JWT_REFRESH_EXPIRES_IN,
      issuer: 'erp-api',
      audience: 'erp-client'
    }
  );
  
  return {
    token,
    tokenId
  };
};

// Проверка access токена
const verifyAccessToken = (token) => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'erp-api',
      audience: 'erp-client'
    });
    
    if (decoded.type !== 'access') {
      throw new Error('Invalid token type');
    }
    
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired access token');
  }
};

// Проверка refresh токена
const verifyRefreshToken = (token) => {
  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET, {
      issuer: 'erp-api',
      audience: 'erp-client'
    });
    
    if (decoded.type !== 'refresh') {
      throw new Error('Invalid token type');
    }
    
    return decoded;
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
};

// Сохранение refresh токена в базу данных
const saveRefreshToken = async (userId, token, tokenId, deviceId = null) => {
  try {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 дней
    
    await executeQuery(
      `INSERT INTO refresh_tokens (user_id, token, device_id, expires_at) 
       VALUES (?, ?, ?, ?)`,
      [userId, token, deviceId, expiresAt]
    );
    
    return tokenId;
  } catch (error) {
    console.error('Error saving refresh token:', error);
    throw error;
  }
};

// Получение refresh токена из базы данных
const getRefreshToken = async (token) => {
  try {
    const tokens = await executeQuery(
      `SELECT * FROM refresh_tokens 
       WHERE token = ? AND is_active = TRUE AND expires_at > NOW()`,
      [token]
    );
    
    return tokens[0] || null;
  } catch (error) {
    console.error('Error getting refresh token:', error);
    throw error;
  }
};


// Отзыв refresh токена
const revokeRefreshToken = async (token) => {
  try {
    await executeQuery(
      `UPDATE refresh_tokens SET is_active = FALSE WHERE token = ?`,
      [token]
    );
  } catch (error) {
    console.error('Error revoking refresh token:', error);
    throw error;
  }
};

// Отзыв всех refresh токенов пользователя
const revokeAllUserTokens = async (userId) => {
  try {
    await executeQuery(
      `UPDATE refresh_tokens SET is_active = FALSE WHERE user_id = ?`,
      [userId]
    );
  } catch (error) {
    console.error('Error revoking all user tokens:', error);
    throw error;
  }
};

// Отзыв refresh токенов конкретного устройства
const revokeDeviceTokens = async (userId, deviceId) => {
  try {
    await executeQuery(
      `UPDATE refresh_tokens SET is_active = FALSE WHERE user_id = ? AND device_id = ?`,
      [userId, deviceId]
    );
  } catch (error) {
    console.error('Error revoking device tokens:', error);
    throw error;
  }
};

// Добавление токена в черный список
const blacklistToken = async (token, userId) => {
  try {
    await executeQuery(
      `INSERT INTO blacklisted_tokens (token, user_id) VALUES (?, ?)`,
      [token, userId]
    );
  } catch (error) {
    console.error('Error blacklisting token:', error);
    throw error;
  }
};

// Проверка, находится ли токен в черном списке
const isTokenBlacklisted = async (token) => {
  try {
    const blacklistedTokens = await executeQuery(
      `SELECT id FROM blacklisted_tokens WHERE token = ?`,
      [token]
    );
    
    return blacklistedTokens.length > 0;
  } catch (error) {
    console.error('Error checking blacklisted token:', error);
    throw error;
  }
};

// Очистка истекших токенов
const cleanExpiredTokens = async () => {
  try {
    await executeQuery(
      `DELETE FROM refresh_tokens WHERE expires_at < NOW() OR is_active = FALSE`
    );
    
    // Очистка заблокированных токенов старше 7 дней
    await executeQuery(
      `DELETE FROM blacklisted_tokens WHERE blacklisted_at < DATE_SUB(NOW(), INTERVAL 7 DAY)`
    );
  } catch (error) {
    console.error('Error cleaning expired tokens:', error);
    throw error;
  }
};

// Сохранение активного access токена
const saveActiveAccessToken = async (token, userId, deviceId) => {
  try {
    // Декодируем токен для получения времени истечения
    const decoded = jwt.decode(token);
    const expiresAt = new Date(decoded.exp * 1000);

    await executeQuery(
      `INSERT INTO active_access_tokens (token, user_id, device_id, expires_at) VALUES (?, ?, ?, ?)`,
      [token, userId, deviceId, expiresAt]
    );
  } catch (error) {
    console.error('Error saving active access token:', error);
    throw error;
  }
};

// Удаление активного access токена
const removeActiveAccessToken = async (token) => {
  try {
    await executeQuery(
      `DELETE FROM active_access_tokens WHERE token = ?`,
      [token]
    );
  } catch (error) {
    console.error('Error removing active access token:', error);
    throw error;
  }
};

// Отзыв всех активных access токенов для устройства
const revokeDeviceAccessTokens = async (userId, deviceId) => {
  try {
    // Получаем все активные токены для устройства
    const tokens = await executeQuery(
      `SELECT token FROM active_access_tokens WHERE user_id = ? AND device_id = ?`,
      [userId, deviceId]
    );

    // Добавляем их в черный список
    for (const tokenRow of tokens) {
      await blacklistToken(tokenRow.token, userId);
    }

    // Удаляем из таблицы активных токенов
    await executeQuery(
      `DELETE FROM active_access_tokens WHERE user_id = ? AND device_id = ?`,
      [userId, deviceId]
    );
  } catch (error) {
    console.error('Error revoking device access tokens:', error);
    throw error;
  }
};

// Очистка истекших активных токенов
const cleanExpiredActiveTokens = async () => {
  try {
    await executeQuery(
      `DELETE FROM active_access_tokens WHERE expires_at < NOW()`
    );
  } catch (error) {
    console.error('Error cleaning expired active tokens:', error);
  }
};

// Генерация пары токенов
const generateTokenPair = async (userId, deviceId = null) => {
  try {
    const accessToken = generateAccessToken(userId, deviceId);
    const { token: refreshToken, tokenId } = generateRefreshToken(userId, deviceId);

    await saveRefreshToken(userId, refreshToken, tokenId, deviceId);
    await saveActiveAccessToken(accessToken, userId, deviceId);

    return {
      accessToken,
      refreshToken,
      expiresIn: JWT_EXPIRES_IN
    };
  } catch (error) {
    console.error('Error generating token pair:', error);
    throw error;
  }
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  saveRefreshToken,
  getRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  revokeDeviceTokens,
  blacklistToken,
  isTokenBlacklisted,
  cleanExpiredTokens,
  generateTokenPair,
  saveActiveAccessToken,
  removeActiveAccessToken,
  revokeDeviceAccessTokens,
  cleanExpiredActiveTokens
};
