const axios = require('axios');

const BASE_URL = 'http://localhost:3000';

// Генерация уникальных тестовых данных
const generateTestUser = () => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return {
    id: `security${timestamp}${random}@example.com`,
    password: 'TestPassword123'
  };
};

const testUser = generateTestUser();

let firstAccessToken = '';
let secondAccessToken = '';
let refreshToken = '';

// Вспомогательная функция для выполнения запросов
const makeRequest = async (method, url, data = null, headers = {}) => {
  try {
    const config = {
      method,
      url: `${BASE_URL}${url}`,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };
    
    if (data) {
      config.data = data;
    }
    
    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error(`Ошибка ${method} ${url}:`, error.response?.data || error.message);
    throw error;
  }
};

// Тест 1: Регистрация пользователя
const testSignup = async () => {
  console.log('\n1. Регистрация пользователя...');
  const result = await makeRequest('POST', '/auth/signup', testUser);
  firstAccessToken = result.accessToken;
  refreshToken = result.refreshToken;
  console.log('✅ Регистрация успешна');
  return result;
};

// Тест 2: Получение новой пары токенов
const testRefreshToken = async () => {
  console.log('\n2. Получение новой пары токенов...');
  const result = await makeRequest('POST', '/auth/signin/new_token', {
    refreshToken: refreshToken
  });
  secondAccessToken = result.accessToken;
  refreshToken = result.refreshToken;
  console.log('✅ Новая пара токенов получена');
  return result;
};

// Тест 3: Проверка работы первого токена
const testFirstTokenWorks = async () => {
  console.log('\n3. Проверка работы первого токена...');
  try {
    const result = await makeRequest('GET', '/auth/info', null, {
      'Authorization': `Bearer ${firstAccessToken}`
    });
    console.log('✅ Первый токен работает:', result);
    return true;
  } catch (error) {
    console.log('❌ Первый токен не работает:', error.response?.data);
    return false;
  }
};

// Тест 4: Проверка работы второго токена
const testSecondTokenWorks = async () => {
  console.log('\n4. Проверка работы второго токена...');
  try {
    const result = await makeRequest('GET', '/auth/info', null, {
      'Authorization': `Bearer ${secondAccessToken}`
    });
    console.log('✅ Второй токен работает:', result);
    return true;
  } catch (error) {
    console.log('❌ Второй токен не работает:', error.response?.data);
    return false;
  }
};

// Тест 5: Выход с использованием второго токена
const testLogoutWithSecondToken = async () => {
  console.log('\n5. Выход с использованием второго токена...');
  const result = await makeRequest('GET', '/auth/logout', null, {
    'Authorization': `Bearer ${secondAccessToken}`
  });
  console.log('✅ Выход успешен:', result);
  return result;
};

// Тест 6: Проверка, что первый токен заблокирован
const testFirstTokenBlocked = async () => {
  console.log('\n6. Проверка, что первый токен заблокирован...');
  try {
    await makeRequest('GET', '/auth/info', null, {
      'Authorization': `Bearer ${firstAccessToken}`
    });
    console.log('❌ ОШИБКА: Первый токен все еще работает!');
    return false;
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Первый токен корректно заблокирован');
      return true;
    } else {
      console.log('❌ Неожиданная ошибка:', error.response?.data);
      return false;
    }
  }
};

// Тест 7: Проверка, что второй токен заблокирован
const testSecondTokenBlocked = async () => {
  console.log('\n7. Проверка, что второй токен заблокирован...');
  try {
    await makeRequest('GET', '/auth/info', null, {
      'Authorization': `Bearer ${secondAccessToken}`
    });
    console.log('❌ ОШИБКА: Второй токен все еще работает!');
    return false;
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Второй токен корректно заблокирован');
      return true;
    } else {
      console.log('❌ Неожиданная ошибка:', error.response?.data);
      return false;
    }
  }
};

// Основная тестовая функция
const runSecurityTests = async () => {
  try {
    console.log('🚀 Запуск тестов безопасности токенов...');
    
    await testSignup();
    await testRefreshToken();
    
    const firstWorks = await testFirstTokenWorks();
    const secondWorks = await testSecondTokenWorks();
    
    if (!firstWorks || !secondWorks) {
      console.log('\n❌ Один из токенов не работает до logout!');
      process.exit(1);
    }
    
    await testLogoutWithSecondToken();
    
    const firstBlocked = await testFirstTokenBlocked();
    const secondBlocked = await testSecondTokenBlocked();
    
    if (firstBlocked && secondBlocked) {
      console.log('\n🎉 Все тесты безопасности токенов прошли успешно!');
      console.log('✅ Уязвимость исправлена: все токены устройства блокируются при logout');
    } else {
      console.log('\n❌ Тесты безопасности не прошли!');
      console.log('❌ Уязвимость НЕ исправлена');
      process.exit(1);
    }
    
  } catch (error) {
    console.error('\n❌ Тест не прошел:', error.message);
    process.exit(1);
  }
};

// Запуск тестов
runSecurityTests();
