const axios = require('axios');

const BASE_URL = 'http://localhost:3000';

// Генерация уникальных тестовых данных
const generateTestUser = () => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return {
    id: `multidevice${timestamp}${random}@example.com`,
    password: 'TestPassword123'
  };
};

const testUser = generateTestUser();

let device1Tokens = { accessToken: '', refreshToken: '' };
let device2Tokens = { accessToken: '', refreshToken: '' };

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
  device1Tokens = {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken
  };
  console.log('✅ Регистрация успешна');
  return result;
};

// Тест 2: Вход с другого устройства (симуляция)
const testSigninDevice2 = async () => {
  console.log('\n2. Вход с другого устройства...');
  
  // Симулируем другое устройство, изменив User-Agent
  const result = await axios.post(`${BASE_URL}/auth/signin`, testUser, {
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 DifferentDevice'
    }
  });
  
  device2Tokens = {
    accessToken: result.data.accessToken,
    refreshToken: result.data.refreshToken
  };
  
  console.log('✅ Вход с другого устройства успешен');
  return result.data;
};

// Тест 3: Проверка работы первого устройства
const testDevice1Access = async () => {
  console.log('\n3. Проверка доступа первого устройства...');
  const result = await makeRequest('GET', '/auth/info', null, {
    'Authorization': `Bearer ${device1Tokens.accessToken}`
  });
  console.log('✅ Первое устройство работает:', result);
  return result;
};

// Тест 4: Проверка работы второго устройства
const testDevice2Access = async () => {
  console.log('\n4. Проверка доступа второго устройства...');
  const result = await makeRequest('GET', '/auth/info', null, {
    'Authorization': `Bearer ${device2Tokens.accessToken}`
  });
  console.log('✅ Второе устройство работает:', result);
  return result;
};

// Тест 5: Выход с первого устройства
const testDevice1Logout = async () => {
  console.log('\n5. Выход с первого устройства...');
  const result = await makeRequest('GET', '/auth/logout', null, {
    'Authorization': `Bearer ${device1Tokens.accessToken}`
  });
  console.log('✅ Выход с первого устройства успешен:', result);
  return result;
};

// Тест 6: Проверка, что первое устройство больше не работает
const testDevice1Blocked = async () => {
  console.log('\n6. Проверка, что первое устройство заблокировано...');
  try {
    await makeRequest('GET', '/auth/info', null, {
      'Authorization': `Bearer ${device1Tokens.accessToken}`
    });
    console.log('❌ ОШИБКА: Первое устройство все еще работает!');
    return false;
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Первое устройство корректно заблокировано');
      return true;
    } else {
      console.log('❌ Неожиданная ошибка:', error.response?.data);
      return false;
    }
  }
};

// Тест 7: Проверка, что второе устройство все еще работает
const testDevice2StillWorks = async () => {
  console.log('\n7. Проверка, что второе устройство все еще работает...');
  try {
    const result = await makeRequest('GET', '/auth/info', null, {
      'Authorization': `Bearer ${device2Tokens.accessToken}`
    });
    console.log('✅ Второе устройство продолжает работать:', result);
    return true;
  } catch (error) {
    console.log('❌ ОШИБКА: Второе устройство заблокировано!', error.response?.data);
    return false;
  }
};

// Тест 8: Обновление токена второго устройства
const testDevice2Refresh = async () => {
  console.log('\n8. Обновление токена второго устройства...');
  
  // Добавляем задержку перед обновлением токена
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  try {
    const result = await makeRequest('POST', '/auth/signin/new_token', {
      refreshToken: device2Tokens.refreshToken
    });
    
    device2Tokens = {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken
    };
    
    console.log('✅ Токен второго устройства обновлен');
    return result;
  } catch (error) {
    console.log('❌ ОШИБКА: Не удалось обновить токен второго устройства!', error.response?.data);
    return false;
  }
};

// Основная тестовая функция
const runMultiDeviceTests = async () => {
  try {
    console.log('🚀 Запуск тестов множественных устройств...');
    
    await testSignup();
    await new Promise(resolve => setTimeout(resolve, 500));
    await testSigninDevice2();
    await new Promise(resolve => setTimeout(resolve, 500));
    await testDevice1Access();
    await new Promise(resolve => setTimeout(resolve, 500));
    await testDevice2Access();
    await new Promise(resolve => setTimeout(resolve, 500));
    await testDevice1Logout();
    
    const device1Blocked = await testDevice1Blocked();
    const device2Works = await testDevice2StillWorks();
    await testDevice2Refresh();
    
    if (device1Blocked && device2Works) {
      console.log('\n🎉 Все тесты множественных устройств прошли успешно!');
      console.log('✅ Требование выполнено: после выхода одного устройства, остальные продолжают работать');
    } else {
      console.log('\n❌ Тесты множественных устройств не прошли!');
      console.log('❌ Требование НЕ выполнено');
    }
    
  } catch (error) {
    console.error('\n❌ Тест не прошел:', error.message);
    process.exit(1);
  }
};

// Запуск тестов
runMultiDeviceTests();
