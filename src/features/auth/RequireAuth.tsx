import type { ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import { LoginPage } from './LoginPage';

/** Visar laddningsvy, inloggning eller innehållet beroende på sessionen. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-ink-muted">Laddar…</p>
      </main>
    );
  }
  if (!session) return <LoginPage />;
  return <>{children}</>;
}
