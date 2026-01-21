import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { validateImageFile, processImageToCartoon, generateUniqueFilename } from '@/lib/image-processor';
import { getDB, initDatabase } from '@/lib/db';
import fs from 'fs/promises';
import path from 'path';

/**
 * POST /api/process-image
 * Загрузка и обработка изображения для создания мультяшной версии
 */
export async function POST(request: NextRequest) {
  // Инициализируем базу данных
  initDatabase();

  try {
    // Проверка аутентификации
    const auth = requireAuth(request);
    if (!auth.authenticated || !auth.userId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Получаем данные формы (formData)
    const formData = await request.formData();
    const file = formData.get('image') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No image file provided' },
        { status: 400 }
      );
    }

    // Валидация файла
    const validation = validateImageFile({
      mimetype: file.type,
      size: file.size,
    });

    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    // Создаём директории для загрузок
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    const originalsDir = path.join(uploadsDir, 'originals');
    const processedDir = path.join(uploadsDir, 'processed');

    await fs.mkdir(originalsDir, { recursive: true });
    await fs.mkdir(processedDir, { recursive: true });

    // Генерируем уникальные имена файлов
    const originalFilename = generateUniqueFilename(file.name);
    const processedFilename = `cartoon_${originalFilename}`;

    const originalPath = path.join(originalsDir, originalFilename);
    const processedPath = path.join(processedDir, processedFilename);

    // Сохраняем оригинальное изображение
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.writeFile(originalPath, buffer);

    // Обрабатываем изображение (создаём мультяшную версию)
    const processResult = await processImageToCartoon(originalPath, processedPath);

    if (!processResult.success) {
      // Удаляем оригинальный файл в случае ошибки
      await fs.unlink(originalPath).catch(() => {});
      return NextResponse.json(
        { success: false, error: processResult.error || 'Failed to process image' },
        { status: 500 }
      );
    }

    // Сохраняем информацию в базу данных
    const db = getDB();
    const relativeOriginalPath = `/uploads/originals/${originalFilename}`;
    const relativeProcessedPath = `/uploads/processed/${processedFilename}`;

    const insertResult = db.prepare(`
      INSERT INTO images (user_id, original_filename, original_path, processed_path)
      VALUES (?, ?, ?, ?)
    `).run(auth.userId, file.name, relativeOriginalPath, relativeProcessedPath);

    return NextResponse.json(
      {
        success: true,
        message: 'Image processed successfully',
        image: {
          id: insertResult.lastInsertRowid,
          originalUrl: relativeOriginalPath,
          processedUrl: relativeProcessedPath,
          originalFilename: file.name,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Image processing error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
