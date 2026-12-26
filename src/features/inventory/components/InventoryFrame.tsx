import type { ReactNode } from 'react';
import { useIsPresent } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { BottomNav, type BottomNavTab } from '../../../components/BottomNav';
import { VersionBadge } from '../../../components/VersionBadge';

const TINT: Record<BottomNavTab, string> = {
  home: 'sage',
  pantry: 'sage',
  list: 'sand',
  recipe: 'blush',
  store: 'sand',
}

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
  // Avgående sida (under sidbyte) ska inte ha id, fokusmål eller skip-länk, och görs inert.
  const isPresent = useIsPresent();
  return (
    <>
      {isPresent && (
        <a href="#main-content" className="sk-skip-link">
          Hoppa till innehåll
        </a>
      )}
      <main
        id={isPresent ? 'main-content' : undefined}
        tabIndex={isPresent ? -1 : undefined}
        inert={!isPresent}
        data-tint={TINT[active]}
        className={`mx-auto min-h-screen max-w-md px-5 pb-32 md:max-w-3xl md:px-8 min-[900px]:max-w-5xl min-[900px]:pb-12 min-[900px]:pl-32 min-[900px]:pr-8 ${
          hero ? 'pt-0' : back ? 'pt-24' : 'pt-8'
        }`}
      >
        {hero ?? (
          <header className="mb-6">
            <h1 className="sk-title-1">{title}</h1>
          </header>
        )}
        <div className="flex flex-col gap-5">{children}</div>
        {/* Använd det befintliga mellanrummet ovanför bottenmenyn. */}
        <VersionBadge className="-mb-6!" />
        <BottomNav active={active} onAdd={() => navigate('/vara/ny')} />
      </main>
    </>
  );
}

export function ErrorMessage({ children }: { children: string }) {
  return <p role="alert" className="rounded-lg bg-status-expired-bg p-4 font-bold text-status-expired">{children}</p>;
}

export function EmptyMessage({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-border bg-surface p-5 text-ink-muted">{children}</p>;
}
