declare const __APP_VERSION__: string;

export function VersionBadge({ className = '' }: { className?: string }) {
  return (
    <span
      aria-label={`Version ${__APP_VERSION__}`}
      className={`sk-small pointer-events-none block px-3 pt-1 text-right tabular-nums print:hidden ${className}`}
    >
      v.{__APP_VERSION__}
    </span>
  );
}
