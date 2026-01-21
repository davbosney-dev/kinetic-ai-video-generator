import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/middleware';
import { getDB, initDatabase } from '@/lib/db';
import { jobQueue } from '@/lib/queue';

/**
 * GET /api/generations/[id]
 * Получение статуса конкретной генерации
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id: generationId } = await params;
    const db = getDB();

    // Получаем генерацию из БД
    const generation = db.prepare(`
      SELECT id, user_id, image_filename, image_path, genre, status, 
             video_path, music_path, error_message, created_at, updated_at
      FROM video_generations
      WHERE id = ? AND user_id = ?
    `).get(parseInt(generationId), auth.userId);

    if (!generation) {
      return NextResponse.json(
        { success: false, error: 'Generation not found' },
        { status: 404 }
      );
    }

    // Обогащаем данными из очереди (для актуального статуса)
    const job = jobQueue.getJob(generationId);
    const enrichedGeneration = {
      ...generation,
      status: job?.status || (generation as any).status,
    };

    return NextResponse.json(
      {
        success: true,
        generation: enrichedGeneration,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Get generation error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
