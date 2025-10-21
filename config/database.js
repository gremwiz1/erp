const mysql = require('mysql2/promise');

// Конфигурация базы данных
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'erp_database',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Создание пула соединений (без указания базы данных для гибкости)
const poolConfig = { ...dbConfig };
delete poolConfig.database;
const pool = mysql.createPool(poolConfig);

// Тестирование подключения к базе данных
const connectDB = async () => {
  try {
    // Сначала подключаемся без указания базы данных
    const tempConfig = { ...dbConfig };
    delete tempConfig.database;
    
    const tempPool = mysql.createPool(tempConfig);
    const connection = await tempPool.getConnection();
    
    console.log(`Connected to MySQL server at ${dbConfig.host}:${dbConfig.port}`);
    
    // Создание базы данных, если она не существует
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${dbConfig.database}`);
    console.log(`Database '${dbConfig.database}' created or already exists`);
    
    // Переключаемся на созданную базу данных
    await connection.query(`USE ${dbConfig.database}`);
    
    // Создание таблиц
    await createTables(connection);
    
    connection.release();
    await tempPool.end();
    
    console.log(`Connected to MySQL database at ${dbConfig.host}:${dbConfig.port}`);
  } catch (error) {
    console.error('Database connection failed:', error);
    throw error;
  }
};

// Создание таблиц базы данных
const createTables = async (connection) => {
  try {
    // Таблица пользователей
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Таблица refresh токенов
    await connection.query(`
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        token VARCHAR(500) NOT NULL,
        device_id VARCHAR(255),
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
      )
    `);

    // Таблица заблокированных токенов
    await connection.query(`
      CREATE TABLE IF NOT EXISTS blacklisted_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        token VARCHAR(500) NOT NULL,
        user_id VARCHAR(255) NOT NULL,
        blacklisted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_token (token),
        INDEX idx_user_id (user_id)
      )
    `);

    // Таблица активных access токенов
    await connection.query(`
      CREATE TABLE IF NOT EXISTS active_access_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        token VARCHAR(500) NOT NULL,
        user_id VARCHAR(255) NOT NULL,
        device_id VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP NOT NULL,
        INDEX idx_token (token),
        INDEX idx_user_device (user_id, device_id),
        INDEX idx_expires_at (expires_at)
      )
    `);

    // Таблица файлов
    await connection.query(`
      CREATE TABLE IF NOT EXISTS files (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        original_name VARCHAR(255) NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        file_path VARCHAR(500) NOT NULL,
        file_size INT NOT NULL,
        mime_type VARCHAR(100) NOT NULL,
        file_extension VARCHAR(10) NOT NULL,
        uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
        INDEX idx_user_id (user_id),
        INDEX idx_uploaded_at (uploaded_at)
      )
    `);

    console.log('Database tables created successfully');
  } catch (error) {
    console.error('Error creating tables:', error);
    throw error;
  }
};

// Получение соединения с базой данных
const getConnection = async () => {
  return await pool.getConnection();
};

// Выполнение запроса
const executeQuery = async (query, params = []) => {
  try {
    const connection = await pool.getConnection();
    // Убеждаемся, что используем правильную базу данных
    await connection.query(`USE ${dbConfig.database}`);
    
    // Используем query вместо execute для совместимости
    const [rows] = await connection.query(query, params);
    connection.release();
    return rows;
  } catch (error) {
    console.error('Database query error:', error);
    console.error('Query:', query);
    console.error('Params:', params);
    throw error;
  }
};

// Закрытие соединения с базой данных
const closeDB = async () => {
  try {
    await pool.end();
    console.log('Database connection closed');
  } catch (error) {
    console.error('Error closing database connection:', error);
  }
};

module.exports = {
  connectDB,
  getConnection,
  executeQuery,
  closeDB,
  pool
};
