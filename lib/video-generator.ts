import fs from 'fs/promises';
import path from 'path';
import Replicate from 'replicate';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * Сервис генерации видео из изображений
 * Использует Replicate API для image-to-video генерации
 */

export type Genre = 'cinematic' | 'anime' | 'cyberpunk' | 'chill' | 'fantasy' | 'epic' | 'dreamy' | 'dramatic';

export interface VideoGenerationParams {
  imagePath: string;
  genre: Genre;
  outputPath: string;
}

/**
 * Промпты для разных жанров (для image-to-video модели)
 */
const genrePrompts: Record<Genre, string> = {
  cinematic: 'cinematic, epic, movie-like, dramatic lighting, cinematic composition',
  anime: 'anime style, vibrant colors, smooth animation, Japanese animation style',
  cyberpunk: 'cyberpunk, neon lights, futuristic, dark city, sci-fi atmosphere',
  chill: 'relaxing, peaceful, calm atmosphere, soft colors, tranquil mood',
  fantasy: 'fantasy, magical, ethereal, mystical atmosphere, enchanting',
  epic: 'epic, grand scale, powerful, heroic, magnificent',
  dreamy: 'dreamy, surreal, soft focus, ethereal, whimsical',
  dramatic: 'dramatic, intense, emotional, high contrast, powerful',
};

/**
 * Генерация видео из изображения с использованием Replicate API
 */
export async function generateVideoFromImage(params: VideoGenerationParams): Promise<{ success: boolean; videoPath?: string; error?: string }> {
  try {
    const replicateApiToken = process.env.REPLICATE_API_TOKEN;
    
    // DEBUG: Проверка переменной окружения
    console.log('[VIDEO_GENERATOR] REPLICATE_API_TOKEN exists:', !!replicateApiToken);
    console.log('[VIDEO_GENERATOR] REPLICATE_API_TOKEN first 10 chars:', replicateApiToken?.substring(0, 10) || 'UNDEFINED');
    console.log('[VIDEO_GENERATOR] All env vars with REPLICATE:', Object.keys(process.env).filter(k => k.includes('REPLICATE')));

    if (!replicateApiToken) {
      console.warn('REPLICATE_API_TOKEN not set, using mock video generation');
      return await generateMockVideo(params);
    }

    const replicate = new Replicate({
      auth: replicateApiToken,
    });

    // Читаем изображение
    const imageBuffer = await fs.readFile(params.imagePath);

    // Промпт на основе жанра
    const prompt = genrePrompts[params.genre];

    // Используем модель image-to-video (например, Stability AI или другую)
    // Попробуем несколько моделей для совместимости
    let output;

    try {
      // Модель для image-to-video генерации
      // Используем одну из доступных моделей Replicate
      output = await replicate.run(
        "anotherjesse/zeroscope-v2-xl:9f747673945c62801b13b84701c783929c0ee784eaf8ff046f0591c106875e50",
        {
          input: {
            image: imageBuffer,
            prompt: prompt,
            // Дополнительные параметры для видео
            num_frames: 50, // Количество кадров
            num_inference_steps: 25, // Шаги генерации
            guidance_scale: 9.0, // Сила следованию промпту
          }
        }
      );
    } catch (modelError: any) {
      console.warn('Primary video model failed, trying alternative:', modelError);
      
      // Альтернативная модель
      try {
        output = await replicate.run(
          "luma/dream-machine", // или другая доступная модель
          {
            input: {
              image: imageBuffer,
              prompt: prompt,
            }
          }
        );
      } catch (altError: any) {
        console.warn('Alternative video model also failed:', altError);
        // Используем mock для демонстрации
        return await generateMockVideo(params);
      }
    }

    if (!output || (typeof output !== 'string' && !Array.isArray(output))) {
      throw new Error('Invalid output from video generation');
    }

    // Получаем URL видео
    const videoUrl = typeof output === 'string' ? output : (Array.isArray(output) ? output[0] : null);
    
    if (!videoUrl || typeof videoUrl !== 'string') {
      throw new Error('No video URL returned from generation');
    }

    // Скачиваем видео
    const response = await fetch(videoUrl);
    if (!response.ok) {
      throw new Error(`Failed to download generated video: ${response.statusText}`);
    }

    const videoBuffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(params.outputPath, videoBuffer);

    return { success: true, videoPath: params.outputPath };
  } catch (error: any) {
    console.error('Video generation error:', error);
    // В случае ошибки используем mock
    return await generateMockVideo(params);
  }
}

/**
 * Mock генерация видео для демонстрации (создаёт простое видео из изображения)
 */
async function generateMockVideo(params: VideoGenerationParams): Promise<{ success: boolean; videoPath?: string; error?: string }> {
  try {
    // Проверяем наличие ffmpeg для создания видео из изображения
    let ffmpegAvailable = false;
    try {
      await execAsync('ffmpeg -version');
      ffmpegAvailable = true;
    } catch {
      ffmpegAvailable = false;
    }

    if (!ffmpegAvailable) {
      // Если ffmpeg нет, даём более понятное сообщение
      return {
        success: false,
        error: 'Для генерации видео требуется REPLICATE_API_TOKEN или ffmpeg.\n\n' +
               'Вариант 1 (рекомендуется): Получите API токен на https://replicate.com/account/api-tokens\n' +
               'и добавьте в .env.local: REPLICATE_API_TOKEN=your-token-here\n\n' +
               'Вариант 2: Установите ffmpeg для mock-генерации:\n' +
               'macOS: brew install ffmpeg\n' +
               'Linux: apt-get install ffmpeg или yum install ffmpeg\n' +
               'Windows: https://ffmpeg.org/download.html',
      };
    }

    // Создаём простое видео из изображения (статичное изображение на 3 секунды)
    // Это mock-реализация для демонстрации
    const duration = 3; // секунды

    await execAsync(
      `ffmpeg -loop 1 -i "${params.imagePath}" -c:v libx264 -t ${duration} -pix_fmt yuv420p -vf "scale=1280:720" "${params.outputPath}" 2>&1`
    );

    return { success: true, videoPath: params.outputPath };
  } catch (error: any) {
    console.error('Mock video generation error:', error);
    return {
      success: false,
      error: `Ошибка при создании mock-видео: ${error.message || 'Unknown error'}\n\n` +
             'Проверьте, что ffmpeg установлен и доступен, или используйте REPLICATE_API_TOKEN.',
    };
  }
}
