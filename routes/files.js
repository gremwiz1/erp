const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { body, query, param, validationResult } = require('express-validator');
const { executeQuery } = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Обеспечение существования директории загрузок
const ensureUploadsDir = async () => {
  const uploadsDir = process.env.UPLOAD_DIR || 'uploads';
  try {
    await fs.access(uploadsDir);
  } catch (error) {
    await fs.mkdir(uploadsDir, { recursive: true });
  }
  return uploadsDir;
};

// Настройка multer для загрузки файлов
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadsDir = await ensureUploadsDir();
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Генерация уникального имени файла
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const fileExtension = path.extname(file.originalname);
    const fileName = file.fieldname + '-' + uniqueSuffix + fileExtension;
    cb(null, fileName);
  }
});

const fileFilter = (req, file, cb) => {
  // Разрешить все типы файлов пока, но можно добавить ограничения здесь
  cb(null, true);
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB по умолчанию
    files: 1 // Только один файл за раз
  }
});

// Middleware валидации
const validateInput = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      message: 'Invalid input data',
      details: errors.array()
    });
  }
  next();
};

// Вспомогательная функция для получения информации о файле
const getFileInfo = async (fileId, userId) => {
  const files = await executeQuery(
    `SELECT * FROM files WHERE id = ? AND user_id = ?`,
    [fileId, userId]
  );
  return files[0] || null;
};

// POST /file/upload - Загрузка нового файла
router.post('/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'No file uploaded',
        message: 'Please select a file to upload'
      });
    }

    const { userId } = req.user;
    const { originalname, filename, path: filePath, size, mimetype } = req.file;
    const fileExtension = path.extname(originalname);

    // Сохранение информации о файле в базу данных
    const result = await executeQuery(
      `INSERT INTO files (user_id, original_name, file_name, file_path, file_size, mime_type, file_extension) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, originalname, filename, filePath, size, mimetype, fileExtension]
    );

    const fileId = result.insertId;

    res.status(201).json({
      message: 'File uploaded successfully',
      file: {
        id: fileId,
        originalName: originalname,
        fileName: filename,
        fileSize: size,
        mimeType: mimetype,
        fileExtension: fileExtension,
        uploadedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('File upload error:', error);
    
    // Очистка загруженного файла, если операция с базой данных не удалась
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Error cleaning up uploaded file:', unlinkError);
      }
    }

    res.status(500).json({
      error: 'File upload failed',
      message: 'An error occurred while uploading the file'
    });
  }
});

// GET /file/list - Получение списка файлов с пагинацией
router.get('/list', 
  authenticateToken,
  [
    query('list_size').optional().isInt({ min: 1, max: 100 }).withMessage('list_size must be between 1 and 100'),
    query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer')
  ],
  validateInput,
  async (req, res) => {
    try {
      const { userId } = req.user;
      const listSize = parseInt(req.query.list_size) || 10;
      const page = parseInt(req.query.page) || 1;
      const offset = (page - 1) * listSize;

      // Получение общего количества
      const countResult = await executeQuery(
        'SELECT COUNT(*) as total FROM files WHERE user_id = ?',
        [userId]
      );
      const totalFiles = countResult[0].total;
      const totalPages = Math.ceil(totalFiles / listSize);

      // Получение файлов для текущей страницы
      const files = await executeQuery(
        `SELECT id, original_name, file_name, file_size, mime_type, file_extension, uploaded_at, updated_at 
         FROM files 
         WHERE user_id = ? 
         ORDER BY uploaded_at DESC 
         LIMIT ? OFFSET ?`,
        [userId, listSize, offset]
      );

      res.json({
        message: 'Files retrieved successfully',
        pagination: {
          currentPage: page,
          totalPages: totalPages,
          totalFiles: totalFiles,
          listSize: listSize,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        },
        files: files.map(file => ({
          id: file.id,
          originalName: file.original_name,
          fileName: file.file_name,
          fileSize: file.file_size,
          mimeType: file.mime_type,
          fileExtension: file.file_extension,
          uploadedAt: file.uploaded_at,
          updatedAt: file.updated_at
        }))
      });

    } catch (error) {
      console.error('Get files list error:', error);
      res.status(500).json({
        error: 'Failed to retrieve files',
        message: 'An error occurred while retrieving the files list'
      });
    }
  }
);

// GET /file/:id - Получение информации о файле
router.get('/:id', 
  authenticateToken,
  [param('id').isInt({ min: 1 }).withMessage('File ID must be a positive integer')],
  validateInput,
  async (req, res) => {
    try {
      const { userId } = req.user;
      const fileId = req.params.id;

      const file = await getFileInfo(fileId, userId);
      if (!file) {
        return res.status(404).json({
          error: 'File not found',
          message: 'The requested file does not exist or you do not have access to it'
        });
      }

      res.json({
        message: 'File information retrieved successfully',
        file: {
          id: file.id,
          originalName: file.original_name,
          fileName: file.file_name,
          fileSize: file.file_size,
          mimeType: file.mime_type,
          fileExtension: file.file_extension,
          uploadedAt: file.uploaded_at,
          updatedAt: file.updated_at
        }
      });

    } catch (error) {
      console.error('Get file info error:', error);
      res.status(500).json({
        error: 'Failed to retrieve file information',
        message: 'An error occurred while retrieving file information'
      });
    }
  }
);

// GET /file/download/:id - Скачивание файла
router.get('/download/:id', 
  authenticateToken,
  [param('id').isInt({ min: 1 }).withMessage('File ID must be a positive integer')],
  validateInput,
  async (req, res) => {
    try {
      const { userId } = req.user;
      const fileId = req.params.id;

      const file = await getFileInfo(fileId, userId);
      if (!file) {
        return res.status(404).json({
          error: 'File not found',
          message: 'The requested file does not exist or you do not have access to it'
        });
      }

      // Проверка, существует ли файл на диске
      try {
        await fs.access(file.file_path);
      } catch (error) {
        return res.status(404).json({
          error: 'File not found',
          message: 'The file exists in database but not on disk'
        });
      }

      // Установка заголовков для скачивания файла
      res.setHeader('Content-Disposition', `attachment; filename="${file.original_name}"`);
      res.setHeader('Content-Type', file.mime_type);
      res.setHeader('Content-Length', file.file_size);

      // Отправка файла
      res.sendFile(path.resolve(file.file_path));

    } catch (error) {
      console.error('File download error:', error);
      res.status(500).json({
        error: 'File download failed',
        message: 'An error occurred while downloading the file'
      });
    }
  }
);

// PUT /file/update/:id - Обновление файла
router.put('/update/:id', 
  authenticateToken,
  [param('id').isInt({ min: 1 }).withMessage('File ID must be a positive integer')],
  validateInput,
  upload.single('file'),
  async (req, res) => {
    try {
      const { userId } = req.user;
      const fileId = req.params.id;

      if (!req.file) {
        return res.status(400).json({
          error: 'No file uploaded',
          message: 'Please select a file to replace the existing one'
        });
      }

      // Проверка, существует ли файл и есть ли у пользователя доступ
      const existingFile = await getFileInfo(fileId, userId);
      if (!existingFile) {
        // Очистка загруженного файла
        try {
          await fs.unlink(req.file.path);
        } catch (unlinkError) {
          console.error('Error cleaning up uploaded file:', unlinkError);
        }
        
        return res.status(404).json({
          error: 'File not found',
          message: 'The requested file does not exist or you do not have access to it'
        });
      }

      const { originalname, filename, path: newFilePath, size, mimetype } = req.file;
      const fileExtension = path.extname(originalname);

      // Обновление информации о файле в базе данных
      await executeQuery(
        `UPDATE files 
         SET original_name = ?, file_name = ?, file_path = ?, file_size = ?, mime_type = ?, file_extension = ?, updated_at = CURRENT_TIMESTAMP 
         WHERE id = ? AND user_id = ?`,
        [originalname, filename, newFilePath, size, mimetype, fileExtension, fileId, userId]
      );

      // Удаление старого файла с диска
      try {
        await fs.unlink(existingFile.file_path);
      } catch (unlinkError) {
        console.error('Error deleting old file:', unlinkError);
      }

      res.json({
        message: 'File updated successfully',
        file: {
          id: fileId,
          originalName: originalname,
          fileName: filename,
          fileSize: size,
          mimeType: mimetype,
          fileExtension: fileExtension,
          updatedAt: new Date().toISOString()
        }
      });

    } catch (error) {
      console.error('File update error:', error);
      
      // Очистка загруженного файла, если операция с базой данных не удалась
      if (req.file) {
        try {
          await fs.unlink(req.file.path);
        } catch (unlinkError) {
          console.error('Error cleaning up uploaded file:', unlinkError);
        }
      }

      res.status(500).json({
        error: 'File update failed',
        message: 'An error occurred while updating the file'
      });
    }
  }
);

// DELETE /file/delete/:id - Удаление файла
router.delete('/delete/:id', 
  authenticateToken,
  [param('id').isInt({ min: 1 }).withMessage('File ID must be a positive integer')],
  validateInput,
  async (req, res) => {
    try {
      const { userId } = req.user;
      const fileId = req.params.id;

      // Получение информации о файле
      const file = await getFileInfo(fileId, userId);
      if (!file) {
        return res.status(404).json({
          error: 'File not found',
          message: 'The requested file does not exist or you do not have access to it'
        });
      }

      // Удаление из базы данных
      await executeQuery(
        'DELETE FROM files WHERE id = ? AND user_id = ?',
        [fileId, userId]
      );

      // Удаление файла с диска
      try {
        await fs.unlink(file.file_path);
      } catch (unlinkError) {
        console.error('Error deleting file from disk:', unlinkError);
        // Продолжить, даже если удаление файла с диска не удалось
      }

      res.json({
        message: 'File deleted successfully',
        deletedFile: {
          id: file.id,
          originalName: file.original_name
        }
      });

    } catch (error) {
      console.error('File deletion error:', error);
      res.status(500).json({
        error: 'File deletion failed',
        message: 'An error occurred while deleting the file'
      });
    }
  }
);

module.exports = router;
