'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api-client';

interface Project {
  id: string; name: string; figmaFileKey: string; lastSyncedAt: string | null;
}

export default function ProjectsPage() {
  const auth = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!auth.token || !auth.activeWorkspace) return;
    setLoading(true);
    api.listProjects(auth.activeWorkspace.id, auth.token)
      .then((res) => setProjects(res.projects))
      .catch((err) => setError(err instanceof Error ? err.message : 'Projeler yüklenemedi'))
      .finally(() => setLoading(false));
  }, [auth.token, auth.activeWorkspace]);

  if (auth.isLoading || loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#4F46E5] border-t-transparent" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Projeler</h1>
          {auth.activeWorkspace && (
            <p className="mt-1 text-sm text-gray-400">{auth.activeWorkspace.name}</p>
          )}
        </div>
        <button className="rounded-md bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA]">
          + Yeni Proje
        </button>
      </div>
      {error && (
        <div className="mb-4 rounded-md border border-red-800 bg-red-900/20 p-4">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}
      {projects.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#2a2d3a] p-12 text-center">
          <div className="mb-3 text-3xl">📐</div>
          <p className="text-gray-400">Henüz proje yok.</p>
          <p className="mt-2 text-sm text-gray-500">
            Terminal'de <code className="rounded bg-[#2a2d3a] px-1.5 py-0.5 text-xs text-gray-300">designbridge init</code> çalıştırarak başlayın.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`}
              className="group rounded-lg border border-[#2a2d3a] bg-[#1a1d27] p-5 hover:border-[#4F46E5] transition-all hover:shadow-lg hover:shadow-[#4F46E5]/5">
              <div className="flex items-start justify-between">
                <h3 className="font-semibold text-white group-hover:text-[#818cf8]">{p.name}</h3>
                <span className={`inline-flex h-2 w-2 rounded-full ${p.lastSyncedAt ? 'bg-green-500' : 'bg-gray-600'}`} />
              </div>
              <p className="mt-1 font-mono text-xs text-gray-500 truncate">{p.figmaFileKey}</p>
              <div className="mt-3">
                <span className="text-xs text-gray-500">
                  {p.lastSyncedAt
                    ? `Son sync: ${new Date(p.lastSyncedAt).toLocaleDateString('tr-TR')}`
                    : 'Henüz senkronize edilmedi'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

