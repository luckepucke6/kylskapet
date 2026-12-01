import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomNav, type BottomNavTab } from '../../../components/BottomNav';

export function InventoryFrame({
  title,
  active,
  hero,
  back = false,
  children,
}: {
  title: string;
  /** Illustrerad toppbild i stället för rubriken (Hem). */
  hero?: ReactNode;
  active: BottomNavTab;
  /** Sidan har en fast BackButton: lämna plats så rubriken inte hamnar under den. */
  back?: boolean;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <main className={`mx-auto min-h-screen max-w-md px-5 pb-32 ${hero ? 'pt-0' : back ? 'pt-24' : 'pt-8'}`}>
      {hero ?? (
        <header className="mb-6">
          <h1 className="sk-title-1">{title}</h1>
        </header>
      )}
      <div className="flex flex-col gap-5">{children}</div>
      <BottomNav active={active} onAdd={() => navigate('/vara/ny')} />
    </main>
  );
}

export function ErrorMessage({ children }: { children: string }) {
  return <p role="alert" className="rounded-lg bg-status-expired-bg p-4 font-bold text-status-expired">{children}</p>;
}

export function EmptyMessage({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-surface p-5 text-ink-muted">{children}</p>;
}
