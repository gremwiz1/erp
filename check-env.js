require('dotenv').config();

console.log('=== Проверка переменных окружения ===');
console.log('DB_HOST:', process.env.DB_HOST);
console.log('DB_PORT:', process.env.DB_PORT);
console.log('DB_USER:', process.env.DB_USER);
console.log('DB_NAME:', process.env.DB_NAME);
console.log('DB_PASSWORD:', process.env.DB_PASSWORD ? '***установлен***' : 'НЕ УСТАНОВЛЕН');
console.log('=====================================');

if (!process.env.DB_PORT) {
  console.log('⚠️  ВНИМАНИЕ: DB_PORT не установлен, будет использован порт по умолчанию 3306');
}

if (!process.env.DB_PASSWORD) {
  console.log('⚠️  ВНИМАНИЕ: DB_PASSWORD не установлен');
}
