require('dotenv').config();
const { executeQuery } = require('../config/database');

const testDatabaseConnection = async () => {
  try {
    console.log('🔍 Тестирование подключения к базе данных...');
    
    // Тест 1: Простой запрос
    console.log('\n1. Тест простого запроса...');
    const result1 = await executeQuery('SELECT 1 as test');
    console.log('✅ Простой запрос:', result1);
    
    // Тест 2: Проверка таблиц
    console.log('\n2. Проверка таблиц...');
    const tables = await executeQuery('SHOW TABLES');
    console.log('✅ Таблицы в базе данных:', tables);
    
    // Тест 3: Проверка пользователей
    console.log('\n3. Проверка пользователей...');
    const users = await executeQuery('SELECT user_id FROM users LIMIT 5');
    console.log('✅ Пользователи:', users);
    
    // Тест 4: Проверка файлов
    console.log('\n4. Проверка файлов...');
    const files = await executeQuery('SELECT id, user_id, original_name FROM files LIMIT 5');
    console.log('✅ Файлы:', files);
    
    // Тест 5: Тест с параметрами
    console.log('\n5. Тест запроса с параметрами...');
    if (users.length > 0) {
      const userFiles = await executeQuery(
        'SELECT id, original_name FROM files WHERE user_id = ? LIMIT 5',
        [users[0].user_id]
      );
      console.log('✅ Файлы пользователя:', userFiles);
    }
    
    console.log('\n🎉 Все тесты базы данных прошли успешно!');
    process.exit(0);
    
  } catch (error) {
    console.error('\n❌ Ошибка тестирования базы данных:', error);
    console.error('Детали ошибки:', error.message);
    console.error('Код ошибки:', error.code);
    process.exit(1);
  }
};

testDatabaseConnection();
