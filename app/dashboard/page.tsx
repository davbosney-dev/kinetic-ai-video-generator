'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

type Genre = 'cinematic' | 'anime' | 'cyberpunk' | 'chill' | 'fantasy' | 'epic' | 'dreamy' | 'dramatic';

interface VideoGeneration {
  id: number;
  image_filename: string;
  image_path: string;
  genre: Genre;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  video_path?: string;
  music_path?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

/**
 * Dashboard - главная страница для генерации видео из изображений
 */
export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: number; email: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedGenre, setSelectedGenre] = useState<Genre>('cinematic');
  const [generating, setGenerating] = useState(false);
  const [generations, setGenerations] = useState<VideoGeneration[]>([]);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'generate' | 'history'>('generate');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const genres: { value: Genre; label: string; emoji: string }[] = [
    { value: 'cinematic', label: 'Cinematic', emoji: '🎬' },
    { value: 'anime', label: 'Anime', emoji: '🌸' },
    { value: 'cyberpunk', label: 'Cyberpunk', emoji: '🤖' },
    { value: 'chill', label: 'Chill', emoji: '😌' },
    { value: 'fantasy', label: 'Fantasy', emoji: '✨' },
    { value: 'epic', label: 'Epic', emoji: '⚡' },
    { value: 'dreamy', label: 'Dreamy', emoji: '🌙' },
    { value: 'dramatic', label: 'Dramatic', emoji: '🎭' },
  ];

  // Примеры готовых клипов (для демонстрации)
  const exampleClips = [
    { genre: 'cinematic' as Genre, title: 'Cinematic Landscape', description: 'Epic mountain scenery' },
    { genre: 'anime' as Genre, title: 'Anime Portrait', description: 'Vibrant anime style' },
    { genre: 'cyberpunk' as Genre, title: 'Neon City', description: 'Futuristic cyberpunk vibes' },
  ];

  // Проверяем авторизацию и загружаем историю
  useEffect(() => {
    checkAuth();
    const interval = setInterval(() => {
      if (user) {
        loadGenerations();
      }
    }, 3000); // Обновляем статусы каждые 3 секунды

    return () => clearInterval(interval);
  }, [user]);

  const checkAuth = async () => {
    try {
      const response = await fetch('/api/me');
      const data = await response.json();

      if (data.success) {
        setUser(data.user);
        loadGenerations();
      } else {
        router.push('/login');
      }
    } catch (err) {
      console.error('Auth check error:', err);
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  const loadGenerations = async () => {
    try {
      const response = await fetch('/api/generations');
      const data = await response.json();

      if (data.success) {
        setGenerations(data.generations || []);
      }
    } catch (err) {
      console.error('Load generations error:', err);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    setError('');
    
    // Показываем превью выбранного изображения
    const reader = new FileReader();
    reader.onload = (e) => {
      setSelectedImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);

    // Сохраняем файл для последующей отправки
    (fileInputRef.current as any)._file = file;
  };

  const handleGenerateVideo = async () => {
    const file = (fileInputRef.current as any)?._file;
    if (!file) {
      setError('Please select an image first');
      return;
    }

    setError('');
    setGenerating(true);

    try {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('genre', selectedGenre);

      const response = await fetch('/api/generate-video', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (data.success) {
        setSelectedImage(null);
        setActiveTab('history');
        loadGenerations(); // Перезагружаем историю
      } else {
        setError(data.error || 'Failed to start video generation');
      }
    } catch (err) {
      setError('An error occurred while starting video generation');
      console.error('Video generation error:', err);
    } finally {
      setGenerating(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const useExampleClip = (example: typeof exampleClips[0]) => {
    setSelectedGenre(example.genre);
    setActiveTab('generate');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'processing':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <h1 className="mt-4 text-2xl font-bold">Loading...</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">🎬 Video Generator</h1>
          <div className="flex items-center gap-4">
            {user && (
              <span className="text-sm text-gray-600">Logged in as: {user.email}</span>
            )}
            <button
              onClick={handleLogout}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('generate')}
              className={`${
                activeTab === 'generate'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              Generate Video
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`${
                activeTab === 'history'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              History ({generations.length})
            </button>
          </nav>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}

        {/* Generate Tab */}
        {activeTab === 'generate' && (
          <div>
            {/* Examples Section */}
            <div className="mb-8">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">✨ Example Clips</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {exampleClips.map((example, idx) => (
                  <div
                    key={idx}
                    onClick={() => useExampleClip(example)}
                    className="bg-white rounded-lg shadow p-4 cursor-pointer hover:shadow-lg transition-shadow"
                  >
                    <div className="text-3xl mb-2">{genres.find(g => g.value === example.genre)?.emoji}</div>
                    <h4 className="font-semibold text-gray-900">{example.title}</h4>
                    <p className="text-sm text-gray-600">{example.description}</p>
                    <p className="text-xs text-blue-600 mt-2">Click to use this style →</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Create Your Video Clip</h2>
              <p className="text-gray-600">
                Upload an image and choose a genre to generate a video clip with music
              </p>
            </div>

            {/* Upload Area */}
            <div
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors mb-6 ${
                dragActive
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 bg-white hover:border-gray-400'
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileInputChange}
              />

              {selectedImage ? (
                <div>
                  <img src={selectedImage} alt="Selected" className="max-h-64 mx-auto mb-4 rounded" />
                  <button
                    onClick={() => {
                      setSelectedImage(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-sm text-gray-600 hover:text-gray-800"
                  >
                    Change image
                  </button>
                </div>
              ) : (
                <>
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    stroke="currentColor"
                    fill="none"
                    viewBox="0 0 48 48"
                  >
                    <path
                      d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="mt-4">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Select an image
                    </button>
                    <p className="mt-2 text-sm text-gray-600">
                      or drag and drop an image here
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      PNG, JPG, WEBP up to 10MB
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Genre Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Choose Genre
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {genres.map((genre) => (
                  <button
                    key={genre.value}
                    onClick={() => setSelectedGenre(genre.value)}
                    className={`px-4 py-3 rounded-lg border-2 transition-all ${
                      selectedGenre === genre.value
                        ? 'border-blue-500 bg-blue-50 text-blue-700'
                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <div className="text-2xl mb-1">{genre.emoji}</div>
                    <div className="text-sm font-medium">{genre.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Button */}
            <button
              onClick={handleGenerateVideo}
              disabled={!selectedImage || generating}
              className={`w-full px-6 py-3 rounded-lg font-medium text-white ${
                !selectedImage || generating
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-green-600 hover:bg-green-700'
              } focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500`}
            >
              {generating ? (
                <>
                  <span className="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></span>
                  Starting generation...
                </>
              ) : (
                '🎬 Generate Video'
              )}
            </button>
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div>
            <h2 className="text-3xl font-bold text-gray-900 mb-6">Your Generations</h2>

            {generations.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-lg shadow">
                <p className="text-gray-600">No generations yet. Start creating your first video!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {generations.map((gen) => (
                  <div key={gen.id} className="bg-white rounded-lg shadow p-6">
                    <div className="flex items-center justify-between mb-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(gen.status)}`}>
                        {gen.status}
                      </span>
                      <span className="text-2xl">{genres.find(g => g.value === gen.genre)?.emoji}</span>
                    </div>

                    <img
                      src={gen.image_path}
                      alt={gen.image_filename}
                      className="w-full h-48 object-cover rounded mb-4"
                    />

                    <div className="space-y-2">
                      <p className="text-sm text-gray-600">Genre: <span className="font-medium">{gen.genre}</span></p>
                      <p className="text-xs text-gray-500">
                        Created: {new Date(gen.created_at).toLocaleString()}
                      </p>

                      {gen.status === 'completed' && gen.video_path && (
                        <div className="mt-4 pt-4 border-t">
                          <video
                            src={gen.video_path}
                            controls
                            className="w-full rounded mb-2"
                          />
                          <a
                            href={gen.video_path}
                            download
                            className="block w-full text-center px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                          >
                            Download Video
                          </a>
                        </div>
                      )}

                      {gen.status === 'processing' && (
                        <div className="mt-4 pt-4 border-t">
                          <div className="flex items-center justify-center py-4">
                            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                            <span className="ml-3 text-sm text-gray-600">Processing...</span>
                          </div>
                        </div>
                      )}

                      {gen.status === 'failed' && gen.error_message && (
                        <div className="mt-4 pt-4 border-t">
                          <p className="text-sm text-red-600 font-semibold mb-2">❌ Ошибка генерации:</p>
                          <div className="text-sm text-red-600 whitespace-pre-line bg-red-50 p-3 rounded">
                            {gen.error_message}
                          </div>
                          {gen.error_message.includes('REPLICATE_API_TOKEN') && (
                            <div className="mt-3 text-xs text-gray-600 bg-blue-50 p-3 rounded">
                              💡 <strong>Решение:</strong> Получите API токен на{' '}
                              <a href="https://replicate.com/account/api-tokens" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">
                                replicate.com/account/api-tokens
                              </a>
                              {' '}и добавьте в .env.local как REPLICATE_API_TOKEN=your-token
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
