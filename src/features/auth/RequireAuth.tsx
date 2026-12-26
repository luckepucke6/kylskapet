import type { ReactNode } from 'react';
import { SkeletonCard } from '../../components/Skeleton/SkeletonCard';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { VersionBadge } from '../../components/VersionBadge';
import { useAuth } from './AuthProvider';
import { LoginPage } from './LoginPage';

/** Visar laddningsvy, inloggning eller innehållet beroende på sessionen. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const showSkeleton = useDelayedFlag(loading);
  if (loading) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center">
        <div className="w-full max-w-sm px-5" aria-busy="true">
          <SkeletonCard visible={showSkeleton} lines={3} />
        </div>
        <VersionBadge className="w-full max-w-sm" />
      </main>
    );
  }
  if (!session) return <LoginPage />;
  return <>{children}</>;
}
