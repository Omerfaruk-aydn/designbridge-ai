'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api.register(email, password, name);
      localStorage.setItem('token', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      router.push('/projects');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt başarısız');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f1117]">
      <div className="w-full max-w-sm rounded-lg border border-[#2a2d3a] bg-[#1a1d27] p-8">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-white">DesignBridge</h1>
          <p className="mt-2 text-sm text-gray-400">Yeni hesap oluştur</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="name">Ad Soyad</label>
            <input id="name" type="text" value={name} onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-[#2a2d3a] bg-[#0f1117] px-3 py-2 text-white focus:border-[#4F46E5] focus:outline-none" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="email">E-posta</label>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-[#2a2d3a] bg-[#0f1117] px-3 py-2 text-white focus:border-[#4F46E5] focus:outline-none" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1" htmlFor="password">Şifre</label>
            <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-[#2a2d3a] bg-[#0f1117] px-3 py-2 text-white focus:border-[#4F46E5] focus:outline-none" required minLength={8} />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full rounded-md bg-[#4F46E5] px-3 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50">
            {loading ? 'Kayıt yapılıyor...' : 'Kayıt Ol'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-gray-400">
          Zaten hesabınız var mı? <a href="/login" className="text-[#4F46E5] hover:underline">Giriş Yap</a>
        </p>
      </div>
    </div>
  );
}
