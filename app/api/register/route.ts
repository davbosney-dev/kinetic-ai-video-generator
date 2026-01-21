import { NextRequest, NextResponse } from 'next/server';
import { registerUser } from '@/lib/auth';
import { initDatabase } from '@/lib/db';

// Инициализируем базу данных при первом запросе
let dbInitialized = false;
if (!dbInitialized) {
  initDatabase();
  dbInitialized = true;
}

/**
 * POST /api/register
 * Регистрация нового пользователя
 */
export async function POST(request: NextRequest) {
  // Инициализируем базу данных
  initDatabase();

  try {
    const body = await request.json();
    const { email, password } = body;

    // Валидация
    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required' },
        { status: 400 }
      );
    }

    // Проверка формата email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Invalid email format' },
        { status: 400 }
      );
    }

    // Проверка длины пароля
    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    // Регистрация пользователя
    const result = await registerUser(email, password);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: true, message: 'User registered successfully', userId: result.userId },
      { status: 201 }
    );
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
