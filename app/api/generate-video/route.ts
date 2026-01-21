import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { validateImageFile, generateUniqueFilename } from '@/lib/image-processor';
import { getDB, initDatabase } from '@/lib/db';
import { jobQueue } from '@/lib/queue';
import { processQueue } from '@/lib/video-worker';
import fs from 'fs/promises';
import path from 'path';

/**
 * POST /api/generate-video
 * Создание задачи генерации видео из изображения
 */
export async function POST(request: NextRequest) {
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

    // Получаем данные формы
    const formData = await request.formData();
    const file = formData.get('image') as File;
    const genre = formData.get('genre') as string;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No image file provided' },
        { status: 400 }
      );
    }

    if (!genre) {
      return NextResponse.json(
        { success: false, error: 'No genre provided' },
        { status: 400 }
      );
    }

    // Валидация жанра
    const validGenres = ['cinematic', 'anime', 'cyberpunk', 'chill', 'fantasy', 'epic', 'dreamy', 'dramatic'];
    if (!validGenres.includes(genre)) {
      return NextResponse.json(
        { success: false, error: `Invalid genre. Valid genres: ${validGenres.join(', ')}` },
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
    const imagesDir = path.join(uploadsDir, 'images');

    await fs.mkdir(imagesDir, { recursive: true });

    // Генерируем уникальное имя файла
    const imageFilename = generateUniqueFilename(file.name);
    const imagePath = path.join(imagesDir, imageFilename);

    // Сохраняем оригинальное изображение
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.writeFile(imagePath, buffer);

    // Создаём запись в БД
    const db = getDB();
    const relativeImagePath = `/uploads/images/${imageFilename}`;

    const insertResult = db.prepare(`
      INSERT INTO video_generations (user_id, image_filename, image_path, genre, status)
      VALUES (?, ?, ?, ?, ?)
    `).run(auth.userId, file.name, relativeImagePath, genre, 'pending');

    const generationId = insertResult.lastInsertRowid.toString();

    // Добавляем задачу в очередь
    jobQueue.addJob({
      id: generationId,
      userId: auth.userId,
      imagePath: imagePath, // Абсолютный путь для обработки
      genre: genre,
      status: 'pending',
    });

    // Запускаем обработку очереди (асинхронно)
    processQueue().catch(error => {
      console.error('Error processing queue:', error);
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Video generation started',
        generation: {
          id: generationId,
          status: 'pending',
          genre: genre,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Video generation request error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
