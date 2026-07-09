'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const auth = useAuth();

  if (auth.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent mx-auto" />
          <p className="text-sm text-gray-400">Yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (!auth.token) return null;

  return (
    <div className="min-h-screen bg-[#0f1117]">
      <nav className="border-b border-[#2a2d3a] bg-[#1a1d27]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-6">
            <Link href="/projects" className="text-lg font-bold text-white">DesignBridge</Link>
            <Link href="/projects" className={`text-sm ${pathname === '/projects' ? 'text-white' : 'text-gray-400 hover:text-white'}`}>Projeler</Link>
            {auth.activeWorkspace && (
              <span className="rounded-full border border-[#2a2d3a] px-3 py-0.5 text-xs text-gray-500">
                {auth.activeWorkspace.name} · {auth.activeWorkspace.plan}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500">{auth.user?.email}</span>
            <button onClick={auth.logout} className="text-sm text-gray-400 hover:text-white">Çıkış</button>
          </div>
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-6 py-8">
        {children}
      </main>
    </div>
  );
}

