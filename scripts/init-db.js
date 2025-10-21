require('dotenv').config();
const { connectDB, closeDB } = require('../config/database');

const initDatabase = async () => {
  try {
    console.log('Инициализация базы данных...');
    console.log(`Подключение к MySQL: ${process.env.DB_HOST}:${process.env.DB_PORT || 3306}`);
    console.log(`База данных: ${process.env.DB_NAME}`);
    console.log(`Пользователь: ${process.env.DB_USER}`);
    await connectDB();
    console.log('База данных успешно инициализирована!');
    console.log('Созданные таблицы:');
    console.log('- users');
    console.log('- refresh_tokens');
    console.log('- blacklisted_tokens');
    console.log('- files');
  } catch (error) {
    console.error('Ошибка инициализации базы данных:', error);
    process.exit(1);
  } finally {
    await closeDB();
  }
};

initDatabase();
