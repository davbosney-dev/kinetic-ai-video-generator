import { NextRequest } from 'next/server';
import { verifyToken } from './auth';

/**
 * Извлечение токена из запроса
 */
export function getTokenFromRequest(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  
  // Также проверяем cookies (для web-клиента)
  const token = request.cookies.get('token')?.value;
  return token || null;
}

/**
 * Middleware для проверки аутентификации
 */
export function requireAuth(request: NextRequest): { authenticated: boolean; userId?: number; error?: string } {
  const token = getTokenFromRequest(request);
  
  if (!token) {
    return { authenticated: false, error: 'No authentication token provided' };
  }

  const verification = verifyToken(token);
  
  if (!verification.valid) {
    return { authenticated: false, error: 'Invalid or expired token' };
  }

  return { authenticated: true, userId: verification.userId };
}
