const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { body, validationResult } = require('express-validator');
const crypto = require('crypto');
const { executeQuery } = require('../config/database');
const {
  generateTokenPair,
  verifyRefreshToken,
  getRefreshToken,
  revokeRefreshToken,
  revokeAllUserTokens,
  revokeDeviceTokens,
  revokeDeviceAccessTokens,
  blacklistToken,
  cleanExpiredTokens,
  cleanExpiredActiveTokens
} = require('../utils/jwt');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Ограничение частоты запросов для endpoints аутентификации
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 20, // увеличен лимит для тестов
  message: {
    error: 'Too many authentication attempts',
    message: 'Please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware валидации
const validateSignup = [
  body('id')
    .isLength({ min: 3, max: 255 })
    .withMessage('ID must be between 3 and 255 characters')
    .custom((value) => {
      // Проверка, является ли это email или номером телефона
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
      
      if (!emailRegex.test(value) && !phoneRegex.test(value)) {
        throw new Error('ID must be a valid email or phone number');
      }
      return true;
    }),
  body('password')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number')
];

const validateSignin = [
  body('id')
    .notEmpty()
    .withMessage('ID is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

const validateRefreshToken = [
  body('refreshToken')
    .notEmpty()
    .withMessage('Refresh token is required')
];

// Вспомогательная функция для валидации входных данных
const validateInput = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      message: 'Invalid input data',
      details: errors.array()
    });
  }
  next();
};

// Генерация уникального ID устройства
const generateDeviceId = (req) => {
  // Используем комбинацию IP адреса, User-Agent и случайного числа
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const userAgent = req.get('User-Agent') || 'unknown';
  const random = crypto.randomBytes(16).toString('hex');
  
  return crypto.createHash('sha256')
    .update(`${ip}-${userAgent}-${random}`)
    .digest('hex')
    .substring(0, 32);
};

// POST /auth/signup - Регистрация нового пользователя
router.post('/signup', authLimiter, validateSignup, validateInput, async (req, res) => {
  try {
    const { id, password } = req.body;

    // Проверка, существует ли пользователь
    const existingUsers = await executeQuery(
      'SELECT user_id FROM users WHERE user_id = ?',
      [id]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        error: 'User already exists',
        message: 'A user with this ID already exists'
      });
    }

    // Хеширование пароля
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Создание пользователя
    await executeQuery(
      'INSERT INTO users (user_id, password) VALUES (?, ?)',
      [id, hashedPassword]
    );

    // Генерация deviceId и пары токенов
    const deviceId = generateDeviceId(req);
    const tokens = await generateTokenPair(id, deviceId);

    // Периодическая очистка истекших токенов
    await cleanExpiredTokens();

    res.status(201).json({
      message: 'User registered successfully',
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn
    });

  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      error: 'Registration failed',
      message: 'An error occurred during registration'
    });
  }
});

// POST /auth/signin - Вход пользователя
router.post('/signin', authLimiter, validateSignin, validateInput, async (req, res) => {
  try {
    const { id, password } = req.body;

    // Поиск пользователя
    const users = await executeQuery(
      'SELECT user_id, password FROM users WHERE user_id = ?',
      [id]
    );

    if (users.length === 0) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid credentials'
      });
    }

    const user = users[0];

    // Проверка пароля
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Invalid credentials'
      });
    }

    // Генерация deviceId и новой пары токенов
    const deviceId = generateDeviceId(req);
    const tokens = await generateTokenPair(id, deviceId);

    // Периодическая очистка истекших токенов
    await cleanExpiredTokens();
    await cleanExpiredActiveTokens();

    res.json({
      message: 'Login successful',
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn
    });

  } catch (error) {
    console.error('Signin error:', error);
    res.status(500).json({
      error: 'Authentication failed',
      message: 'An error occurred during authentication'
    });
  }
});

// POST /auth/signin/new_token - Обновление access токена
router.post('/signin/new_token', authLimiter, validateRefreshToken, validateInput, async (req, res) => {
  try {
    const { refreshToken } = req.body;

    // Проверка refresh токена
    const decoded = verifyRefreshToken(refreshToken);

    // Проверка, существует ли refresh токен в базе данных и активен ли он
    const dbToken = await getRefreshToken(refreshToken);
    if (!dbToken) {
      return res.status(401).json({
        error: 'Invalid refresh token',
        message: 'Refresh token not found or expired'
      });
    }

    // Отзыв старого refresh токена
    await revokeRefreshToken(refreshToken);

    // Генерация новой пары токенов с сохранением deviceId
    const deviceId = dbToken.device_id; // Сохраняем deviceId из старого токена
    const tokens = await generateTokenPair(decoded.userId, deviceId);

    res.json({
      message: 'Token refreshed successfully',
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn
    });

  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(401).json({
      error: 'Token refresh failed',
      message: error.message || 'Invalid refresh token'
    });
  }
});

// GET /auth/info - Получение информации о пользователе
router.get('/info', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.user;

    res.json({
      message: 'User information retrieved successfully',
      userId: userId
    });

  } catch (error) {
    console.error('Get user info error:', error);
    res.status(500).json({
      error: 'Failed to get user information',
      message: 'An error occurred while retrieving user information'
    });
  }
});

// GET /auth/logout - Выход пользователя
router.get('/logout', authenticateToken, async (req, res) => {
  try {
    const { userId, deviceId } = req.user;
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    // Добавление текущего access токена в черный список
    if (token) {
      await blacklistToken(token, userId);
    }

    // Отзыв всех access токенов для этого устройства
    if (deviceId) {
      await revokeDeviceAccessTokens(userId, deviceId);
    }

    // Отзыв refresh токенов только для этого устройства
    if (deviceId) {
      await revokeDeviceTokens(userId, deviceId);
    }

    res.json({
      message: 'Logout successful',
      details: 'All device tokens have been revoked'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: 'Logout failed',
      message: 'An error occurred during logout'
    });
  }
});

module.exports = router;
