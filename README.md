# ERP REST API

REST API сервис с JWT аутентификацией и управлением файлами, поддерживающий работу с множественными устройствами.

## 🚀 Быстрый старт

### 1. Установка зависимостей
```bash
npm install
```

### 2. Настройка базы данных
1. Убедитесь, что MySQL запущен
2. Создайте файл `.env` на основе `config.env.example`:
   ```bash
   copy config.env.example .env
   ```
3. Настройте переменные окружения в `.env`:
   ```env
   # Database Configuration
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=ваш_пароль_mysql
   DB_NAME=erp_database
   DB_PORT=3308

   # JWT Configuration
   JWT_SECRET=ваш_супер_секретный_jwt_ключ_измените_в_продакшене
   JWT_REFRESH_SECRET=ваш_супер_секретный_refresh_ключ_измените_в_продакшене
   JWT_EXPIRES_IN=10m
   JWT_REFRESH_EXPIRES_IN=7d

   # Server Configuration
   PORT=3000
   NODE_ENV=development

   # File Upload Configuration
   UPLOAD_DIR=uploads
   MAX_FILE_SIZE=10485760
   ```

### 3. Инициализация базы данных
```bash
npm run init-db
```

### 4. Запуск сервера
```bash
# Для разработки
npm run dev

# Для продакшена
npm start
```

### 5. Тестирование API
```bash
npm test
```

### 6. Проверка работоспособности
Откройте в браузере: http://localhost:3000/health

## 📋 API Endpoints

### Авторизация
- `POST /auth/signup` - Регистрация пользователя
- `POST /auth/signin` - Вход в систему
- `POST /auth/signin/new_token` - Обновление access токена
- `GET /auth/info` - Информация о пользователе
- `GET /auth/logout` - Выход из системы

### Управление файлами
- `POST /file/upload` - Загрузка файла
- `GET /file/list` - Список файлов (с пагинацией)
- `GET /file/:id` - Информация о файле
- `GET /file/download/:id` - Скачивание файла
- `PUT /file/update/:id` - Обновление файла
- `DELETE /file/delete/:id` - Удаление файла

## 🔐 Примеры использования API

### Регистрация пользователя
```bash
curl -X POST http://localhost:3000/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "id": "user@example.com",
    "password": "Password123"
  }'
```

**Ответ:**
```json
{
  "message": "User registered successfully",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": "10m"
}
```

### Вход в систему
```bash
curl -X POST http://localhost:3000/auth/signin \
  -H "Content-Type: application/json" \
  -d '{
    "id": "user@example.com",
    "password": "Password123"
  }'
```

### Загрузка файла
```bash
curl -X POST http://localhost:3000/file/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "file=@/path/to/your/file.pdf"
```

### Список файлов
```bash
curl -X GET "http://localhost:3000/file/list?page=1&list_size=10" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### JavaScript/Node.js примеры
```javascript
// Регистрация
const signup = async (id, password) => {
  const response = await fetch('http://localhost:3000/auth/signup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ id, password })
  });
  
  return await response.json();
};

// Загрузка файла
const uploadFile = async (file, accessToken) => {
  const formData = new FormData();
  formData.append('file', file);
  
  const response = await fetch('http://localhost:3000/file/upload', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`
    },
    body: formData
  });
  
  return await response.json();
};
```

## 🧪 Тестирование

### Запуск всех тестов
```bash
npm test
```

**Результат:**
```
🚀 Запуск всех тестов ERP API
════════════════════════════════════════════════════════════
🔍 Проверка сервера...
✅ Сервер запущен и доступен

🧪 Запуск: Основные тесты API
📝 Тестирование базовой функциональности API
──────────────────────────────────────────────────
✅ Основные тесты API - ПРОЙДЕН

🧪 Запуск: Тесты множественных устройств
📝 Тестирование поддержки нескольких устройств
──────────────────────────────────────────────────
✅ Тесты множественных устройств - ПРОЙДЕН

🧪 Запуск: Тесты базы данных
📝 Тестирование подключения к базе данных
──────────────────────────────────────────────────
✅ Тесты базы данных - ПРОЙДЕН

════════════════════════════════════════════════════════════
📊 ИТОГОВЫЙ ОТЧЕТ
════════════════════════════════════════════════════════════
⏱️  Время выполнения: 15.23 сек
✅ Пройдено: 3
❌ Не пройдено: 0
💥 Ошибок: 0
📈 Общий результат: 3/3 тестов пройдено

🎉 Все тесты успешно пройдены!
🏁 Тесты завершены успешно
```

### Запуск отдельных тестов
```bash
# Основные тесты API
npm run test:api

# Тесты множественных устройств
npm run test:multi-device

# Тесты безопасности токенов
npm run test:security

# Тесты базы данных
npm run test:db

# Очистка тестовых данных
npm run cleanup
```

### Что тестируется
- ✅ **Основные тесты API**: Регистрация, аутентификация, JWT токены, загрузка файлов
- ✅ **Тесты множественных устройств**: Поддержка нескольких устройств, изолированный logout
- ✅ **Тесты безопасности токенов**: Проверка блокировки всех токенов устройства при logout
- ✅ **Тесты базы данных**: Подключение к MySQL, выполнение запросов, работа с таблицами

## 📱 Поддержка множественных устройств

API поддерживает работу пользователя с нескольких устройств одновременно:

- **Уникальный ID устройства**: Каждое устройство получает уникальный идентификатор на основе IP, User-Agent и случайных данных
- **Независимые токены**: Каждое устройство имеет свои access и refresh токены
- **Изолированный logout**: Выход с одного устройства не влияет на работу других устройств того же пользователя
- **Сохранение сессий**: При обновлении токенов сохраняется привязка к устройству

### Пример работы:
1. Пользователь входит с телефона → получает токены для устройства A
2. Пользователь входит с компьютера → получает токены для устройства B  
3. Пользователь выходит с телефона → только устройство A блокируется
4. Компьютер продолжает работать с токенами устройства B

## 🗄️ Структура проекта

```
├── config/
│   └── database.js          # Конфигурация базы данных
├── middleware/
│   └── auth.js              # JWT middleware
├── routes/
│   ├── auth.js              # Роуты авторизации
│   └── files.js             # Роуты для работы с файлами
├── tests/                   # Папка с тестами
│   ├── test-runner.js       # Запуск всех тестов
│   ├── test-api-simple.js   # Основные тесты API
│   ├── test-multi-device.js # Тесты множественных устройств
│   ├── test-db-connection.js # Тесты базы данных
│   └── README.md            # Документация тестов
├── utils/
│   └── jwt.js               # Утилиты для работы с JWT
├── uploads/                 # Директория для загруженных файлов
├── server.js                # Основной файл сервера
├── package.json
└── README.md
```

## 🔧 Доступные команды

```bash
# Основные команды
npm start                    # Запуск сервера
npm run dev                  # Запуск в режиме разработки
npm run init-db              # Инициализация базы данных
npm run create-db            # Создание базы данных

# Тестирование
npm test                     # Запуск всех тестов
npm run test:api             # Основные тесты API
npm run test:multi-device    # Тесты множественных устройств
npm run test:security        # Тесты безопасности токенов
npm run test:db              # Тесты базы данных
npm run test:all             # Альтернатива для всех тестов

# Утилиты
npm run cleanup              # Очистка тестовых данных
npm run check-env            # Проверка переменных окружения
```

## 🔒 Безопасность

- JWT токены действительны 10 минут
- Refresh токены действительны 7 дней
- Пароли хешируются с помощью bcrypt
- Rate limiting для защиты от брутфорс атак
- CORS настроен для доступа с любого домена
- Валидация входных данных
- Изоляция устройств при logout
- **Полная блокировка токенов**: При logout блокируются ВСЕ access токены устройства
- **Отслеживание активных токенов**: Система отслеживает все активные access токены
- **Автоматическая очистка**: Истекшие токены автоматически удаляются

## 🐛 Отладка

### Если тесты не проходят:

1. **Проверьте, что сервер запущен:**
   ```bash
   npm run dev
   ```

2. **Проверьте подключение к базе данных:**
   ```bash
   npm run test:db
   ```

3. **Очистите тестовые данные:**
   ```bash
   npm run cleanup
   ```

4. **Проверьте переменные окружения:**
   ```bash
   npm run check-env
   ```

### Если тесты зависают:

1. **Проверьте, что порт 3000 свободен:**
   ```bash
   netstat -an | findstr :3000
   ```

2. **Перезапустите сервер:**
   ```bash
   # Остановите сервер (Ctrl+C)
   npm run dev
   ```

## 📊 Коды ошибок

- `400` - Неверные данные запроса
- `401` - Не авторизован или неверный токен
- `404` - Ресурс не найден
- `409` - Конфликт (например, пользователь уже существует)
- `429` - Слишком много запросов (rate limit)
- `500` - Внутренняя ошибка сервера


## 📋 Требования

- Node.js 16+
- MySQL 8.0+
- npm или yarn
