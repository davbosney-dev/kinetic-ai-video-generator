import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { getDB, initDatabase } from '@/lib/db';
import { jobQueue } from '@/lib/queue';

/**
 * GET /api/generations
 * Получение списка генераций пользователя
 */
export async function GET(request: NextRequest) {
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

    const db = getDB();

    // Получаем все генерации пользователя из БД
    const generations = db.prepare(`
      SELECT id, image_filename, image_path, genre, status, video_path, music_path, 
             error_message, created_at, updated_at
      FROM video_generations
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(auth.userId);

    // Обогащаем данными из очереди (для актуального статуса)
    const enrichedGenerations = generations.map((gen: any) => {
      const job = jobQueue.getJob(gen.id.toString());
      if (job) {
        return {
          ...gen,
          status: job.status, // Используем статус из очереди
        };
      }
      return gen;
    });

    return NextResponse.json(
      {
        success: true,
        generations: enrichedGenerations,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Get generations error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
