'use client';

import { useEffect, useState, use } from 'react';
import { api } from '@/lib/api-client';

interface ProjectDetail {
  id: string; name: string; figmaFileKey: string; figmaFileName?: string;
  lastSyncedAt: string | null;
  latestSnapshot: { version: number; createdAt: string; tokenCount: number } | null;
}

interface Snapshot {
  version: number; createdAt: string; tokenCount: number;
}

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    Promise.all([
      api.getProject(id, token),
      api.listSnapshots(id, token),
    ]).then(([proj, snaps]) => {
      setProject(proj as ProjectDetail);
      setSnapshots(snaps.snapshots);
    }).catch((err) => setError(err instanceof Error ? err.message : 'Yüklenemedi'))
    .finally(() => setLoading(false));
  }, [id]);

  const handleSync = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setSyncing(true);
    try {
      await api.triggerSync(id, token);
      alert('Sync başlatıldı! Sonucu görmek için sayfayı yenileyin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync başlatılamadı');
    } finally {
      setSyncing(false);
    }
  };

  if (loading) return <p className="text-gray-400">Yükleniyor...</p>;
  if (error) return <p className="text-red-400">{error}</p>;
  if (!project) return <p className="text-gray-400">Proje bulunamadı.</p>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">{project.name}</h1>
          <p className="mt-1 text-sm text-gray-400">Figma: {project.figmaFileKey}</p>
          {project.figmaFileName && <p className="text-sm text-gray-500">{project.figmaFileName}</p>}
        </div>
        <button onClick={handleSync} disabled={syncing}
          className="rounded-md bg-[#4F46E5] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50">
          {syncing ? 'Başlatılıyor...' : 'Şimdi Sync Et'}
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-[#2a2d3a] bg-[#1a1d27] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Son Snapshot</h3>
          {project.latestSnapshot ? (
            <div>
              <p className="text-2xl font-bold text-white">v{project.latestSnapshot.version}</p>
              <p className="text-sm text-gray-400">{new Date(project.latestSnapshot.createdAt).toLocaleDateString('tr-TR')}</p>
              <p className="text-sm text-gray-500">~{project.latestSnapshot.tokenCount} token</p>
            </div>
          ) : (
            <p className="text-gray-500">Henüz senkronize edilmedi.</p>
          )}
        </div>

        <div className="rounded-lg border border-[#2a2d3a] bg-[#1a1d27] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Versiyon Geçmişi</h3>
          {snapshots.length === 0 ? (
            <p className="text-gray-500">Snapshot yok.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {snapshots.map((s) => (
                <div key={s.version} className="flex items-center justify-between text-sm">
                  <span className="text-white">v{s.version}</span>
                  <span className="text-gray-400">{new Date(s.createdAt).toLocaleDateString('tr-TR')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
