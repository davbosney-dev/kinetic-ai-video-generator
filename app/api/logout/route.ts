import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/logout
 * Выход пользователя (удаление токена из cookie)
 */
export async function POST(request: NextRequest) {
  const response = NextResponse.json(
    { success: true, message: 'Logged out successfully' },
    { status: 200 }
  );

  // Удаляем токен из cookie
  response.cookies.delete('token');

  return response;
}
