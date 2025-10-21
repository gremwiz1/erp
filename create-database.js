require('dotenv').config();
const mysql = require('mysql2/promise');

const createDatabase = async () => {
  try {
    console.log('Создание базы данных...');
    console.log(`Подключение к MySQL: ${process.env.DB_HOST}:${process.env.DB_PORT || 3306}`);
    
    // Подключаемся к MySQL серверу без указания базы данных
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || ''
    });
    
    console.log('✅ Подключение к MySQL серверу успешно');
    
    // Создаем базу данных
    const databaseName = process.env.DB_NAME || 'erp_database';
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${databaseName}`);
    console.log(`✅ База данных '${databaseName}' создана или уже существует`);
    
    // Проверяем, что база данных создана
    const [databases] = await connection.query('SHOW DATABASES');
    const dbExists = databases.some(db => db.Database === databaseName);
    
    if (dbExists) {
      console.log(`✅ База данных '${databaseName}' найдена в списке баз данных`);
    } else {
      console.log(`❌ База данных '${databaseName}' не найдена`);
    }
    
    await connection.end();
    console.log('✅ Соединение закрыто');
    
  } catch (error) {
    console.error('❌ Ошибка создания базы данных:', error.message);
    
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('💡 Проверьте логин и пароль в .env файле');
    } else if (error.code === 'ECONNREFUSED') {
      console.log('💡 Убедитесь, что MySQL сервер запущен на порту', process.env.DB_PORT || 3306);
    }
    
    process.exit(1);
  }
};

createDatabase();
