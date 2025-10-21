require('dotenv').config();
const { executeQuery } = require('./config/database');

const cleanupTestData = async () => {
  try {
    console.log('🧹 Очистка тестовых данных...');
    
    // Удаляем тестовых пользователей (по email паттерну)
    const testUsers = await executeQuery(
      "SELECT user_id FROM users WHERE user_id LIKE 'test%@example.com' OR user_id LIKE 'multidevice%@example.com'"
    );
    
    if (testUsers.length > 0) {
      console.log(`Найдено ${testUsers.length} тестовых пользователей для удаления`);
      
      for (const user of testUsers) {
        // Удаляем связанные данные
        await executeQuery('DELETE FROM files WHERE user_id = ?', [user.user_id]);
        await executeQuery('DELETE FROM refresh_tokens WHERE user_id = ?', [user.user_id]);
        await executeQuery('DELETE FROM blacklisted_tokens WHERE user_id = ?', [user.user_id]);
        await executeQuery('DELETE FROM users WHERE user_id = ?', [user.user_id]);
        
        console.log(`✅ Удален пользователь: ${user.user_id}`);
      }
    } else {
      console.log('✅ Тестовые пользователи не найдены');
    }
    
    console.log('🎉 Очистка завершена!');
    
  } catch (error) {
    console.error('❌ Ошибка при очистке:', error.message);
  }
};

cleanupTestData();
