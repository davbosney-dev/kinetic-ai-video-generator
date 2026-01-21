/**
 * Worker для обработки задач генерации видео
 * В production можно вынести в отдельный процесс с Redis/Bull
 */

import { jobQueue, Job } from './queue';
import { generateVideoFromImage } from './video-generator';
import { generateMusic, combineVideoAndMusic } from './music-generator';
import { getDB } from './db';
import fs from 'fs/promises';
import path from 'path';

/**
 * Обработка одной задачи генерации видео
 */
export async function processVideoJob(jobId: string): Promise<void> {
  const job = jobQueue.getJob(jobId);
  if (!job) {
    console.error(`Job ${jobId} not found`);
    return;
  }

  if (job.status !== 'pending') {
    console.warn(`Job ${jobId} is not in pending status: ${job.status}`);
    return;
  }

  try {
    // Обновляем статус на processing
    jobQueue.updateJobStatus(jobId, 'processing');

    // Обновляем статус в БД
    const db = getDB();
    db.prepare('UPDATE video_generations SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run('processing', parseInt(jobId));

    // Создаём директории для результатов
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    const videosDir = path.join(uploadsDir, 'videos');
    const musicDir = path.join(uploadsDir, 'music');
    const finalDir = path.join(uploadsDir, 'final');

    await fs.mkdir(videosDir, { recursive: true });
    await fs.mkdir(musicDir, { recursive: true });
    await fs.mkdir(finalDir, { recursive: true });

    // Пути для файлов
    const videoFilename = `video_${jobId}.mp4`;
    const musicFilename = `music_${jobId}.mp3`;
    const finalFilename = `final_${jobId}.mp4`;

    const videoPath = path.join(videosDir, videoFilename);
    const musicPath = path.join(musicDir, musicFilename);
    const finalPath = path.join(finalDir, finalFilename);

    // Шаг 1: Генерация видео из изображения
    console.log(`[${jobId}] Generating video from image...`);
    const videoResult = await generateVideoFromImage({
      imagePath: job.imagePath,
      genre: job.genre as any,
      outputPath: videoPath,
    });

    if (!videoResult.success) {
      throw new Error(videoResult.error || 'Failed to generate video');
    }

    // Шаг 2: Генерация музыки
    console.log(`[${jobId}] Generating music...`);
    const musicResult = await generateMusic({
      genre: job.genre as any,
      duration: 5, // 5 секунд для MVP
      outputPath: musicPath,
    });

    // Музыка не обязательна, продолжаем даже если она не сгенерировалась
    const actualMusicPath = musicResult.success && musicResult.musicPath ? musicResult.musicPath : undefined;

    // Шаг 3: Объединение видео и музыки
    console.log(`[${jobId}] Combining video and music...`);
    const combineResult = await combineVideoAndMusic(videoPath, actualMusicPath, finalPath);

    if (!combineResult.success) {
      // Если не удалось объединить, используем только видео
      await fs.copyFile(videoPath, finalPath).catch(() => {});
    }

    // Обновляем задачу в очереди
    const relativeVideoPath = `/uploads/final/${finalFilename}`;
    jobQueue.updateJobStatus(jobId, 'completed', {
      videoPath: relativeVideoPath,
      musicPath: actualMusicPath ? `/uploads/music/${musicFilename}` : undefined,
    });

    // Обновляем запись в БД
    db.prepare(`
      UPDATE video_generations 
      SET status = ?, video_path = ?, music_path = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run('completed', relativeVideoPath, actualMusicPath ? `/uploads/music/${musicFilename}` : null, parseInt(jobId));

    console.log(`[${jobId}] Video generation completed successfully`);
  } catch (error: any) {
    console.error(`[${jobId}] Video generation failed:`, error);

    const errorMessage = error.message || 'Failed to generate video';

    // Обновляем задачу на failed
    jobQueue.updateJobStatus(jobId, 'failed', { error: errorMessage });

    // Обновляем запись в БД
    const db = getDB();
    db.prepare('UPDATE video_generations SET status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run('failed', errorMessage, parseInt(jobId));
  }
}

/**
 * Обработка очереди задач (async worker)
 * Для MVP запускается автоматически при добавлении задачи
 */
export async function processQueue(): Promise<void> {
  const pendingJob = jobQueue.getNextPendingJob();
  if (!pendingJob) {
    return; // Нет задач в очереди
  }

  // Обрабатываем задачу асинхронно (не блокируем основной поток)
  processVideoJob(pendingJob.id).catch(error => {
    console.error('Error processing job:', error);
  });
}
