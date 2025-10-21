const axios = require('axios');

const BASE_URL = 'http://localhost:3000';

// Генерация уникальных тестовых данных
const generateTestUser = () => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return {
    id: `test${timestamp}${random}@example.com`,
    password: 'TestPassword123'
  };
};

const testUser = generateTestUser();

let accessToken = '';
let refreshToken = '';
let fileId = '';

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

// Тестовые функции
const testSignup = async () => {
  console.log('\n1. Тестирование регистрации пользователя...');
  const result = await makeRequest('POST', '/auth/signup', testUser);
  accessToken = result.accessToken;
  refreshToken = result.refreshToken;
  console.log('✅ Регистрация успешна');
  return result;
};

const testSignin = async () => {
  console.log('\n2. Тестирование входа пользователя...');
  const result = await makeRequest('POST', '/auth/signin', testUser);
  accessToken = result.accessToken;
  refreshToken = result.refreshToken;
  console.log('✅ Вход успешен');
  return result;
};

const testGetInfo = async () => {
  console.log('\n3. Тестирование получения информации о пользователе...');
  const result = await makeRequest('GET', '/auth/info', null, {
    'Authorization': `Bearer ${accessToken}`
  });
  console.log('✅ Получение информации успешно:', result);
  return result;
};

const testRefreshToken = async () => {
  console.log('\n4. Тестирование обновления токена...');
  const result = await makeRequest('POST', '/auth/signin/new_token', {
    refreshToken: refreshToken
  });
  accessToken = result.accessToken;
  refreshToken = result.refreshToken;
  console.log('✅ Обновление токена успешно');
  return result;
};

const testFileUpload = async () => {
  console.log('\n5. Тестирование загрузки файла...');
  
  // Создание тестового файла
  const FormData = require('form-data');
  const fs = require('fs');
  
  const testContent = 'This is a test file content';
  const testFileName = 'test-file.txt';
  fs.writeFileSync(testFileName, testContent);
  
  const formData = new FormData();
  formData.append('file', fs.createReadStream(testFileName));
  
  try {
    const response = await axios.post(`${BASE_URL}/file/upload`, formData, {
      headers: {
        ...formData.getHeaders(),
        'Authorization': `Bearer ${accessToken}`
      }
    });
    
    fileId = response.data.file.id;
    console.log('✅ Загрузка файла успешна:', response.data);
    
    // Очистка тестового файла
    fs.unlinkSync(testFileName);
    
    return response.data;
  } catch (error) {
    console.error('❌ Загрузка файла не удалась:', error.response?.data || error.message);
    throw error;
  }
};

const testFileList = async () => {
  console.log('\n6. Тестирование списка файлов...');
  const result = await makeRequest('GET', '/file/list?page=1&list_size=10', null, {
    'Authorization': `Bearer ${accessToken}`
  });
  console.log('✅ Список файлов успешно:', result);
  return result;
};

const testFileInfo = async () => {
  console.log('\n7. Тестирование информации о файле...');
  const result = await makeRequest('GET', `/file/${fileId}`, null, {
    'Authorization': `Bearer ${accessToken}`
  });
  console.log('✅ Информация о файле успешно:', result);
  return result;
};

const testLogout = async () => {
  console.log('\n8. Тестирование выхода...');
  const result = await makeRequest('GET', '/auth/logout', null, {
    'Authorization': `Bearer ${accessToken}`
  });
  console.log('✅ Выход успешен');
  return result;
};

// Основная тестовая функция
const runTests = async () => {
  try {
    console.log('🚀 Запуск основных тестов API...');
    
    await testSignup();
    await testSignin();
    await testGetInfo();
    await testRefreshToken();
    await testFileUpload();
    await testFileList();
    await testFileInfo();
    await testLogout();
    
    console.log('\n🎉 Все основные тесты успешно завершены!');
    
  } catch (error) {
    console.error('\n❌ Тест не прошел:', error.message);
    process.exit(1);
  }
};

// Запуск тестов
runTests();
