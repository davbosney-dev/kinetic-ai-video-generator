'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Главная страница - редирект на login
 */
export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Проверяем, авторизован ли пользователь
    const token = document.cookie.split('; ').find(row => row.startsWith('token='));
    
    if (token) {
      router.push('/dashboard');
    } else {
      router.push('/login');
    }
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-4">Loading...</h1>
      </div>
    </div>
  );
}
