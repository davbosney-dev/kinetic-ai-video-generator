import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import Replicate from 'replicate';

/**
 * Обработка изображения для создания мультяшного эффекта
 * 
 * Стиль обработки вдохновлен мультфильмом "Пингвины Мадагаскара":
 * - Яркие, насыщенные цвета
 * - Четкие края и контуры
 * - Упрощенные цвета (постеризация)
 * - Высокий контраст
 * - Четкость и резкость
 * 
 * Использует AI обработчик Replicate API для трансформации изображения
 */

/**
 * Обработка изображения в мультяшный стиль с помощью AI
 * Использует Replicate API для создания мультяшного стиля "Пингвины Мадагаскара"
 */
export async function processImageToCartoon(imagePath: string, outputPath: string): Promise<{ success: boolean; error?: string }> {
  try {
    const replicateApiToken = process.env.REPLICATE_API_TOKEN;
    
    // Если API ключ не установлен, используем fallback обработку через sharp
    if (!replicateApiToken) {
      console.warn('REPLICATE_API_TOKEN not set, using fallback processing with sharp');
      return await processImageToCartoonFallback(imagePath, outputPath);
    }

    // Инициализируем Replicate клиент
    const replicate = new Replicate({
      auth: replicateApiToken,
    });

    // Читаем изображение и конвертируем для Replicate API
    // Replicate API принимает Buffer, File или URL
    const imageBuffer = await fs.readFile(imagePath);
    
    // Используем модель для мультяшной стилизации
    // Модель fofr/cartoon создает мультяшный стиль похожий на "Пингвины Мадагаскара"
    // Replicate SDK автоматически обрабатывает Buffer
    let output;
    
    try {
      // Пробуем использовать основную модель для мультяшной стилизации
      // Модель fofr/cartoon создает мультяшный стиль с четкими контурами
      output = await replicate.run(
        "fofr/cartoon:6a0d873b2c02983f35817818724202a1b33e20067d3b12d58e026a5734284f56",
        {
          input: {
            image: imageBuffer, // Replicate SDK поддерживает Buffer
            // Параметры для усиления мультяшного эффекта (если модель их поддерживает)
            // Некоторые модели поддерживают параметры для контроля силы эффекта
          }
        }
      );
    } catch (modelError) {
      // Если модель не доступна, пробуем альтернативную модель
      console.warn('Primary model failed, trying alternative:', modelError);
      try {
        output = await replicate.run(
          "lucataco/anime-style-transfer:8c5c5095e5fcd8838decaa0a06ba3faecb16eccc",
          {
            input: {
              image: imageBuffer,
            }
          }
        );
      } catch (altError) {
        // Если обе модели не работают, пробуем самую простую модель для стилизации
        console.warn('Alternative model also failed, trying simple cartoon model:', altError);
        throw new Error('All AI models failed. Please check REPLICATE_API_TOKEN and model availability.');
      }
    }

    if (!output || output.length === 0) {
      throw new Error('AI processing returned no output');
    }

    // Получаем URL обработанного изображения
    // Replicate возвращает либо строку (URL), либо массив URL-ов
    let processedImageUrl: string;
    
    if (typeof output === 'string') {
      processedImageUrl = output;
    } else if (Array.isArray(output) && output.length > 0) {
      processedImageUrl = output[0] as string;
    } else {
      throw new Error('Invalid output format from AI processing');
    }
    
    if (!processedImageUrl || typeof processedImageUrl !== 'string') {
      throw new Error('Invalid output format from AI processing');
    }

    // Загружаем обработанное изображение
    const response = await fetch(processedImageUrl);
    if (!response.ok) {
      throw new Error(`Failed to download processed image: ${response.statusText}`);
    }

    const processedImageBuffer = Buffer.from(await response.arrayBuffer());

    // Применяем дополнительную постобработку для создания эффекта "Пингвины Мадагаскара"
    // Цель: четкие темные контуры, упрощенное затенение (cel-shading), яркие плоские цвета
    let image = sharp(processedImageBuffer);

    // 1. Усиливаем яркость и насыщенность для ярких мультяшных цветов
    image = image.modulate({
      brightness: 1.15,   // Увеличиваем яркость на 15% для яркости
      saturation: 1.6,    // Значительно увеличиваем насыщенность на 60% для ярких цветов
      hue: 0
    });

    // 2. Сильно увеличиваем контраст для создания резких переходов и блоков цвета (cel-shading эффект)
    // Высокий контраст создает эффект блоков теней вместо градиентов
    image = image.linear(1.7, -(128 * 0.7)); // Высокий контраст для блоков теней

    // 3. Упрощаем палитру цветов для создания плоских цветов (как в мультфильме)
    // Гамма-коррекция помогает упростить цветовую палитру
    image = image.gamma(1.4); // Гамма-коррекция для упрощения палитры

    // 4. Применяем сильное усиление краев для создания четких темных контуров
    image = image.sharpen({
      sigma: 2.0,    // Больший радиус для более заметных краев
      flat: 1.3,     // Усиление плоских областей
      jagged: 2.0    // Сильное усиление резких переходов (контуров) - ключевой момент!
    });

    // 5. Edge enhancement для подчеркивания контуров (темные линии как в мультфильме)
    image = image.convolve({
      width: 3,
      height: 3,
      kernel: [
        -0.8, -0.8, -0.8,
        -0.8,  7.2, -0.8,
        -0.8, -0.8, -0.8
      ]
    });

    // 6. Дополнительное упрощение цветов через нормализацию и контраст
    image = image.normalise(); // Нормализуем яркость и контраст

    // 7. Финальная корректировка для ярких мультяшных цветов и четких контуров
    image = image.modulate({
      brightness: 1.08,   // Финальная яркость
      saturation: 1.3,    // Дополнительная насыщенность для яркости
      hue: 0
    });

    // Сохраняем финальное изображение
    const metadata = await image.metadata();
    const format = metadata.format;
    const outputExtension = path.extname(outputPath).toLowerCase();

    if (outputExtension === '.png' || format === 'png') {
      await image
        .png({ 
          quality: 100,
          compressionLevel: 6,
          adaptiveFiltering: true
        })
        .toFile(outputPath);
    } else if (outputExtension === '.webp' || format === 'webp') {
      await image
        .webp({ 
          quality: 95,
          effort: 6
        })
        .toFile(outputPath);
    } else {
      await image
        .jpeg({ 
          quality: 95, 
          mozjpeg: true,
          progressive: true
        })
        .toFile(outputPath);
    }

    return { success: true };
  } catch (error) {
    console.error('AI image processing error:', error);
    // В случае ошибки AI обработки, используем fallback
    console.log('Falling back to sharp processing...');
    return await processImageToCartoonFallback(imagePath, outputPath);
  }
}

/**
 * Fallback обработка изображения в мультяшный стиль через sharp (без AI)
 * Используется если AI обработчик недоступен
 */
async function processImageToCartoonFallback(imagePath: string, outputPath: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Открываем изображение с помощью sharp
    let image = sharp(imagePath);
    
    // Получаем метаданные изображения для сохранения формата
    const metadata = await image.metadata();
    const format = metadata.format;
    
    // 1. Увеличиваем насыщенность цветов (стиль "Пингвины Мадагаскара" - яркие, живые цвета)
    // modulate: увеличиваем насыщенность до 150% для яркого мультяшного вида
    image = image.modulate({
      brightness: 1.08,    // Немного увеличиваем яркость (8%)
      saturation: 1.6,     // Значительно увеличиваем насыщенность (60%) для ярких цветов
      hue: 0               // Без изменения оттенка
    });
    
    // 2. Постеризация-эффект - упрощаем палитру цветов (мультяшный стиль)
    // Так как sharp не имеет метода posterize, используем альтернативный подход:
    // Создаем эффект упрощенных цветов через комбинацию фильтров
    
    // Сначала сильно увеличиваем контраст для создания резких переходов между цветами
    image = image.linear(1.5, -(128 * 0.5)); // Увеличиваем контраст на 50% для резких границ
    
    // Затем применяем гамма-коррекцию для усиления эффекта упрощения цветов
    image = image.gamma(1.2); // Гамма-коррекция создает эффект постеризации
    
    // 3. Усиливаем края для четкости (edge enhancement) - важный элемент мультяшного стиля
    // Используем sharpen с параметрами для четких контуров
    image = image.sharpen({
      sigma: 1.2,          // Радиус размытия для unsharp mask
      flat: 1.1,           // Усиление плоских областей
      jagged: 1.3          // Усиление резких переходов (контуров)
    });
    
    // 5. Применяем edge enhancement для подчеркивания контуров (стиль анимации)
    // Используем дополнительное повышение резкости через convolve для четких границ
    image = image.convolve({
      width: 3,
      height: 3,
      kernel: [
        -0.3, -0.3, -0.3,
        -0.3,  4.2, -0.3,
        -0.3, -0.3, -0.3
      ]
    });
    
    // 6. Легкая нормализация для финальной полировки (не слишком агрессивная)
    image = image.normalise();
    
    // 7. Сохраняем обработанное изображение в исходном формате
    // Сохраняем в том же формате, что и исходный файл, но с высоким качеством
    const outputExtension = path.extname(outputPath).toLowerCase();
    
    if (outputExtension === '.png' || format === 'png') {
      await image
        .png({ 
          quality: 100,
          compressionLevel: 6,
          adaptiveFiltering: true
        })
        .toFile(outputPath);
    } else if (outputExtension === '.webp' || format === 'webp') {
      await image
        .webp({ 
          quality: 95,
          effort: 6
        })
        .toFile(outputPath);
    } else {
      // По умолчанию сохраняем как JPEG (для jpg/jpeg)
      await image
        .jpeg({ 
          quality: 95, 
          mozjpeg: true,
          progressive: true
        })
        .toFile(outputPath);
    }
    
    return { success: true };
  } catch (error) {
    console.error('Fallback image processing error:', error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to process image' 
    };
  }
}

/**
 * Валидация загруженного файла
 */
export function validateImageFile(file: { mimetype: string; size: number }): { valid: boolean; error?: string } {
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const maxSize = 10 * 1024 * 1024; // 10MB

  if (!allowedMimeTypes.includes(file.mimetype)) {
    return { valid: false, error: 'Invalid file type. Only JPEG, PNG, and WebP are allowed.' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'File size exceeds 10MB limit.' };
  }

  return { valid: true };
}

/**
 * Генерация уникального имени файла
 */
export function generateUniqueFilename(originalFilename: string): string {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 15);
  const ext = path.extname(originalFilename);
  return `${timestamp}_${randomString}${ext}`;
}
