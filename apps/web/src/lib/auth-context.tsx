'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

interface User {
  id: string;
  email: string;
  fullName: string;
}

interface Workspace {
  id: string;
  name: string;
  slug: string;
  plan: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  isLoading: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
  setActiveWorkspace: (ws: Workspace) => void;
  refreshWorkspaces: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);
export const useAuth = () => useContext(AuthContext)!;

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspace, setActiveWs] = useState<Workspace | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const login = useCallback(async (newToken: string) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/v1'}/auth/me`, {
        headers: { Authorization: `Bearer ${newToken}` },
      });
      if (res.ok) {
        const userData = await res.json() as User;
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
      }
    } catch { /* gracefully handle */ }
    router.push('/projects');
  }, [router]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setWorkspaces([]);
    setActiveWs(null);
    router.push('/login');
  }, [router]);

  const refreshWorkspaces = useCallback(async () => {
    if (!token) return;
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/v1';
      const res = await fetch(`${apiBase}/workspaces`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json() as { workspaces: Workspace[] };
        setWorkspaces(data.workspaces);
        if (data.workspaces.length > 0 && !activeWorkspace) {
          const saved = localStorage.getItem('activeWorkspace');
          const found = saved ? data.workspaces.find((w) => w.id === saved) : null;
          setActiveWs(found ?? data.workspaces[0]!);
        }
      }
    } catch { /* skip */ }
  }, [token, activeWorkspace]);

  const setActiveWorkspace = useCallback((ws: Workspace) => {
    setActiveWs(ws);
    localStorage.setItem('activeWorkspace', ws.id);
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (!savedToken) { setIsLoading(false); router.push('/login'); return; }
    setToken(savedToken);
    if (savedUser) {
      try { setUser(JSON.parse(savedUser) as User); } catch { /* skip */ }
    }
    refreshWorkspaces().finally(() => setIsLoading(false));
  }, [router, refreshWorkspaces]);

  return (
    <AuthContext.Provider value={{ user, token, workspaces, activeWorkspace, isLoading, login, logout, setActiveWorkspace, refreshWorkspaces }}>
      {children}
    </AuthContext.Provider>
  );
}
