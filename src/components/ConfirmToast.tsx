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
      {/* Rutan får radbryta så att knapparna hamnar under texten på smala skärmar */}
      <div className={text ? 'pointer-events-auto flex min-w-0 max-w-full flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1 shadow-card' : undefined}>
        {/* Med knappar vill texten ha minst 12rem innan de får dela rad med den */}
        <div className={`flex min-w-0 items-center gap-2 ${text && (action || onUndo) ? 'flex-[1_1_12rem]' : ''}`}>
          {text && !failed && <Icon name="check" className="shrink-0 text-status-ok" />}
          {/* Statusytan finns redan när texten ändras så att skärmläsaren kan läsa upp den. */}
          <div role="status" aria-live="polite" className="min-w-0 [overflow-wrap:anywhere]">
            {text}
          </div>
        </div>
        {text && (action || onUndo) && (
          <div className="ml-auto flex shrink-0 gap-2">
            {action && (
              <Button variant="soft" className="min-w-12 shrink-0" onClick={action.onRun}>{action.label}</Button>
            )}
            {onUndo && (
              <Button variant="soft" className="min-w-12 shrink-0" onClick={onUndo}>Ångra</Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
