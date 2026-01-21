import fs from 'fs/promises';
import path from 'path';
import Replicate from 'replicate';

/**
 * Сервис генерации/подбора музыки для видео
 * Использует Replicate API или готовые треки под жанр
 */

export type Genre = 'cinematic' | 'anime' | 'cyberpunk' | 'chill' | 'fantasy' | 'epic' | 'dreamy' | 'dramatic';

export interface MusicGenerationParams {
  genre: Genre;
  duration: number; // секунды
  outputPath: string;
}

/**
 * Промпты для генерации музыки по жанрам
 */
const musicPrompts: Record<Genre, string> = {
  cinematic: 'cinematic orchestral music, epic, dramatic, movie soundtrack',
  anime: 'anime background music, j-pop inspired, upbeat, energetic',
  cyberpunk: 'cyberpunk electronic music, synthwave, dark ambient, futuristic',
  chill: 'chill ambient music, relaxing, peaceful, lo-fi, calm',
  fantasy: 'fantasy orchestral music, magical, enchanting, mystical',
  epic: 'epic orchestral music, powerful, heroic, grand scale',
  dreamy: 'dreamy ambient music, ethereal, soft, floating',
  dramatic: 'dramatic orchestral music, intense, emotional, powerful',
};

/**
 * Генерация музыки через Replicate API
 */
export async function generateMusic(params: MusicGenerationParams): Promise<{ success: boolean; musicPath?: string; error?: string }> {
  try {
    const replicateApiToken = process.env.REPLICATE_API_TOKEN;

    if (!replicateApiToken) {
      console.warn('REPLICATE_API_TOKEN not set, using placeholder music');
      return await usePlaceholderMusic(params);
    }

    const replicate = new Replicate({
      auth: replicateApiToken,
    });

    const prompt = musicPrompts[params.genre];

    let output;

    try {
      // Используем модель генерации музыки (например, MusicGen)
      output = await replicate.run(
        "meta/musicgen:671ac645ce5e552cc63a54a2bbff63fcf798043055d2dac5fc9e36a837eedcfb",
        {
          input: {
            prompt: prompt,
            duration: params.duration,
            model_version: "stereo-melody",
          }
        }
      );
    } catch (modelError: any) {
      console.warn('Music generation model failed, using placeholder:', modelError);
      return await usePlaceholderMusic(params);
    }

    if (!output || (typeof output !== 'string' && !Array.isArray(output))) {
      return await usePlaceholderMusic(params);
    }

    const musicUrl = typeof output === 'string' ? output : (Array.isArray(output) ? output[0] : null);
    
    if (!musicUrl || typeof musicUrl !== 'string') {
      return await usePlaceholderMusic(params);
    }

    // Скачиваем аудио
    const response = await fetch(musicUrl);
    if (!response.ok) {
      throw new Error(`Failed to download generated music: ${response.statusText}`);
    }

    const audioBuffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(params.outputPath, audioBuffer);

    return { success: true, musicPath: params.outputPath };
  } catch (error: any) {
    console.error('Music generation error:', error);
    return await usePlaceholderMusic(params);
  }
}

/**
 * Использование placeholder музыки (пустой файл или сообщение)
 * В production можно использовать библиотеку готовых треков
 */
async function usePlaceholderMusic(params: MusicGenerationParams): Promise<{ success: boolean; musicPath?: string; error?: string }> {
  try {
    // Для MVP создаём пустой файл или можно использовать готовые треки
    // Здесь просто создаём placeholder файл
    // В production можно скачать готовые royalty-free треки под каждый жанр
    
    // Для демонстрации просто создаём пустой файл
    // В реальном приложении можно использовать библиотеку Freesound, Epidemic Sound API и т.д.
    const placeholderText = `Placeholder music for ${params.genre} genre.\nTo enable music generation, set REPLICATE_API_TOKEN in .env.local`;
    await fs.writeFile(params.outputPath.replace(/\.(mp3|wav|ogg)$/, '.txt'), placeholderText);
    
    // Возвращаем null для musicPath, чтобы показать, что музыка не была сгенерирована
    return { 
      success: true, 
      musicPath: undefined, // Музыка не генерируется без API ключа
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to use placeholder music',
    };
  }
}

/**
 * Объединение видео и музыки в финальный клип
 */
export async function combineVideoAndMusic(videoPath: string, musicPath: string | undefined, outputPath: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Если музыки нет, просто копируем видео
    if (!musicPath || !await fs.access(musicPath).then(() => true).catch(() => false)) {
      await fs.copyFile(videoPath, outputPath);
      return { success: true };
    }

    // Используем ffmpeg для объединения видео и музыки
    const { exec } = require('child_process');
    const { promisify } = require('util');
    const execAsync = promisify(exec);

    // Объединяем видео и аудио
    await execAsync(
      `ffmpeg -i "${videoPath}" -i "${musicPath}" -c:v copy -c:a aac -shortest "${outputPath}"`
    );

    return { success: true };
  } catch (error: any) {
    console.error('Video and music combination error:', error);
    // Если не получилось объединить, возвращаем только видео
    try {
      await fs.copyFile(videoPath, outputPath);
      return { success: true };
    } catch (copyError) {
      return {
        success: false,
        error: error.message || 'Failed to combine video and music',
      };
    }
  }
}
