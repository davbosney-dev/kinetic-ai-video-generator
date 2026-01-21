import { NextRequest, NextResponse } from 'next/server';
import { loginUser } from '@/lib/auth';
import { initDatabase } from '@/lib/db';

/**
 * POST /api/login
 * Авторизация пользователя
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

    // Авторизация
    const result = await loginUser(email, password);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 401 }
      );
    }

    // Создаём response с токеном
    const response = NextResponse.json(
      { 
        success: true, 
        message: 'Login successful',
        user: result.user,
        token: result.token
      },
      { status: 200 }
    );

    // Устанавливаем токен в cookie для удобства
    response.cookies.set('token', result.token!, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 дней
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
