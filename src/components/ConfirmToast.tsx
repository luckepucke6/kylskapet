import { Icon } from '../icons';
import { Button } from './Button';

export function ConfirmToast({ text, onUndo, action, failed = false }: {
  action?: { label: string; onRun: () => void };
  text?: string;
  onUndo?: () => void;
  failed?: boolean;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-4 top-[max(var(--space-4),env(safe-area-inset-top))] z-50 flex justify-end">
      <div className={text ? 'pointer-events-auto flex min-w-0 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1 shadow-card' : undefined}>
        {text && !failed && <Icon name="check" className="shrink-0 text-status-ok" />}
        {/* Statusytan finns redan när texten ändras så att skärmläsaren kan läsa upp den. */}
        <div role="status" aria-live="polite" className="min-w-0 [overflow-wrap:anywhere]">
          {text}
        </div>
        {text && action && (
          <Button variant="soft" className="min-w-12 shrink-0" onClick={action.onRun}>{action.label}</Button>
        )}
        {text && onUndo && (
          <Button variant="soft" className="min-w-12 shrink-0" onClick={onUndo}>Ångra</Button>
        )}
      </div>
    </div>
  );
}
