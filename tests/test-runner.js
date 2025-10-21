const { spawn } = require('child_process');
const path = require('path');

// Список всех тестов для запуска
const tests = [
  {
    name: 'Основные тесты API',
    file: 'test-api-simple.js',
    description: 'Тестирование базовой функциональности API'
  },
  {
    name: 'Тесты множественных устройств',
    file: 'test-multi-device.js',
    description: 'Тестирование поддержки нескольких устройств'
  },
  {
    name: 'Тесты безопасности токенов',
    file: 'test-token-security.js',
    description: 'Тестирование безопасности и блокировки токенов'
  },
  {
    name: 'Тесты базы данных',
    file: 'test-db-connection.js',
    description: 'Тестирование подключения к базе данных'
  }
];

// Функция для запуска одного теста
const runTest = (test) => {
  return new Promise((resolve, reject) => {
    console.log(`\n🧪 Запуск: ${test.name}`);
    console.log(`📝 ${test.description}`);
    console.log('─'.repeat(50));
    
    const testPath = path.join(__dirname, test.file);
    const child = spawn('node', [testPath], {
      stdio: 'inherit',
      cwd: path.join(__dirname, '..')
    });
    
    child.on('close', (code) => {
      if (code === 0) {
        console.log(`✅ ${test.name} - ПРОЙДЕН`);
        resolve({ name: test.name, status: 'passed', code });
      } else {
        console.log(`❌ ${test.name} - НЕ ПРОЙДЕН (код: ${code})`);
        resolve({ name: test.name, status: 'failed', code });
      }
    });
    
    child.on('error', (error) => {
      console.log(`💥 ${test.name} - ОШИБКА: ${error.message}`);
      resolve({ name: test.name, status: 'error', error: error.message });
    });
  });
};

// Основная функция запуска всех тестов
const runAllTests = async () => {
  console.log('🚀 Запуск всех тестов ERP API');
  console.log('═'.repeat(60));
  
  const startTime = Date.now();
  const results = [];
  
  // Проверяем, что сервер запущен
  console.log('🔍 Проверка сервера...');
  try {
    const axios = require('axios');
    await axios.get('http://localhost:3000/health');
    console.log('✅ Сервер запущен и доступен');
  } catch (error) {
    console.log('❌ Сервер не запущен! Запустите сервер командой: npm run dev');
    process.exit(1);
  }
  
  // Запускаем все тесты последовательно
  for (const test of tests) {
    const result = await runTest(test);
    results.push(result);
    
    // Небольшая пауза между тестами
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  const endTime = Date.now();
  const duration = ((endTime - startTime) / 1000).toFixed(2);
  
  // Выводим итоговый отчет
  console.log('\n' + '═'.repeat(60));
  console.log('📊 ИТОГОВЫЙ ОТЧЕТ');
  console.log('═'.repeat(60));
  
  const passed = results.filter(r => r.status === 'passed').length;
  const failed = results.filter(r => r.status === 'failed').length;
  const errors = results.filter(r => r.status === 'error').length;
  
  console.log(`⏱️  Время выполнения: ${duration} сек`);
  console.log(`✅ Пройдено: ${passed}`);
  console.log(`❌ Не пройдено: ${failed}`);
  console.log(`💥 Ошибок: ${errors}`);
  console.log(`📈 Общий результат: ${passed}/${results.length} тестов пройдено`);
  
  console.log('\n📋 Детали:');
  results.forEach(result => {
    const icon = result.status === 'passed' ? '✅' : result.status === 'failed' ? '❌' : '💥';
    console.log(`  ${icon} ${result.name}`);
  });
  
  if (failed > 0 || errors > 0) {
    console.log('\n💡 Для очистки тестовых данных запустите: npm run cleanup');
    console.log('🏁 Тесты завершены с ошибками');
    process.exit(1);
  } else {
    console.log('\n🎉 Все тесты успешно пройдены!');
    console.log('🏁 Тесты завершены успешно');
    process.exit(0);
  }
};

// Запуск тестов
runAllTests().catch(error => {
  console.error('💥 Критическая ошибка:', error);
  process.exit(1);
});
