import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../Button';
import { useAuth } from '../../features/auth/AuthProvider';
import { isEditableTarget, KEYBOARD_SHORTCUTS, resolveShortcutAction } from '../../lib/keyboardShortcuts';

export function KeyboardShortcutsController() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (!session) return;

    function onKeyDown(event: KeyboardEvent) {
      const action = resolveShortcutAction(event);
      if (!action) return;

      if (action.type === 'escape') {
        if (helpOpen) {
          event.preventDefault();
          setHelpOpen(false);
          return;
        }
        if (isEditableTarget(event.target) && event.target instanceof HTMLElement) {
          event.target.blur();
        }
        return;
      }

      // Trigga inte globala genvägar när en annan modal (t.ex. matlagningsläge/skanner) är öppen.
      if (!helpOpen && document.querySelector('[aria-modal="true"], [data-modal-open="true"]')) {
        return;
      }

      if (action.type === 'toggle-help') {
        event.preventDefault();
        setHelpOpen((open) => !open);
        return;
      }

      if (helpOpen) return;

      if (action.type === 'navigate') {
        event.preventDefault();
        navigate(action.to);
        return;
      }

      if (action.type === 'focus-search') {
        const input = document.querySelector<HTMLInputElement>(
          '[data-shortcut-search], input[type="search"]',
        );
        if (input) {
          event.preventDefault();
          input.focus();
          input.select();
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen, navigate, session]);

  if (!session || !helpOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/50 p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      onClick={() => setHelpOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-lg bg-bg p-6 shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="shortcuts-title" className="sk-title-2">Tangentbordsgenvägar</h2>
          <Button variant="soft" onClick={() => setHelpOpen(false)}>Stäng</Button>
        </div>
        <ul className="flex list-none flex-col gap-2 p-0">
          {KEYBOARD_SHORTCUTS.map((shortcut) => (
            <li key={shortcut.key} className="flex items-center justify-between gap-4 border-b border-border/60 py-1.5 last:border-b-0">
              <span className="text-ink">{shortcut.label}</span>
              <kbd className="rounded bg-surface px-2.5 py-1 text-sm font-bold text-ink shadow-sm">
                {shortcut.key}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
