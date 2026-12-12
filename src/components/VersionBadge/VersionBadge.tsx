declare const __APP_VERSION__: string;

export function VersionBadge() {
  return (
    <span
      aria-label={`Version ${__APP_VERSION__}`}
      className="sk-small pointer-events-none fixed right-3 z-10 tabular-nums"
      style={{ top: 'max(8px, env(safe-area-inset-top))', color: 'var(--color-ink-muted)' }}
    >
      v.{__APP_VERSION__}
    </span>
  );
}
