import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../Button';
import { useAuth } from '../../features/auth/AuthProvider';
import {
  formatShortcutBinding,
  isEditableTarget,
  resolveShortcutAction,
  SHORTCUT_DEFINITIONS,
} from '../../lib/keyboardShortcuts';
import { canArrowEscapeInput, keyToDirection, moveSpatialFocus } from '../../lib/spatialNav';
import { isInert } from '../../lib/focus';
import { useFocusTrap } from '../../lib/useFocusTrap';
import { CommandPalette } from './CommandPalette';
import { useShortcutBindings } from './useShortcutBindings';

const SHORTCUT_DISPATCH_EVENT = 'iskafferi:dispatch-shortcut';
type ShortcutInput = Parameters<typeof resolveShortcutAction>[0] & Pick<KeyboardEvent, 'preventDefault'>;

export function dispatchShortcut(key: string): void {
  window.dispatchEvent(new CustomEvent(SHORTCUT_DISPATCH_EVENT, { detail: key }));
}

export function KeyboardShortcutsController() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigateTo = useCallback((to: string) => {
    if (to === '/vara/ny') {
      if (location.pathname !== to) navigate(to, { state: { backgroundLocation: location } });
      return;
    }
    navigate(to);
  }, [location, navigate]);
  const { session } = useAuth();
  const { bindings } = useShortcutBindings();
  const [helpOpen, setHelpOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const helpDialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(helpDialogRef, {
    active: Boolean(session && helpOpen),
    focusFirst: true,
    onEscape: () => setHelpOpen(false),
  });

  const focusPageSearch = useCallback(() => {
    const input = document.querySelector<HTMLInputElement>(
      '[data-shortcut-search], input[type="search"]',
    );
    if (input) {
      input.focus();
      input.select();
      return true;
    }
    return false;
  }, []);

  const focusMainNav = useCallback(() => {
    // Under sidbyten finns två menyer; den avgående är inert.
    const nav = Array.from(document.querySelectorAll<HTMLElement>('[data-main-nav="true"]')).find(
      (el) => !isInert(el),
    );
    if (!nav) return false;
    const target =
      nav.querySelector<HTMLElement>('[aria-current]') ??
      nav.querySelector<HTMLElement>('a[href], button:not([disabled])');
    if (target) {
      target.focus();
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!session) return;

    function onKeyDown(event: KeyboardEvent) {
      if (document.querySelector('[data-shortcut-recording="true"]')) return;

      // Mellanslag öppnar även fokuserade länkar (t.ex. platskort och inställningslänkar).
      if (
        event.key === ' ' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey &&
        !isEditableTarget(event.target) &&
        document.activeElement instanceof HTMLAnchorElement
      ) {
        event.preventDefault();
        document.activeElement.click();
        return;
      }

      // 2D-pilnavigering över sidans kort, knappar, länkar och formulärfält.
      const direction = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey
        ? keyToDirection(event.key)
        : null;
      if (direction && !event.defaultPrevented) {
        const inMainNav = event.target instanceof Element && Boolean(event.target.closest('[data-main-nav="true"]'));
        const editable = isEditableTarget(event.target);
        if (!inMainNav && (!editable || canArrowEscapeInput(event.target, direction))) {
          if (moveSpatialFocus(direction)) {
            event.preventDefault();
            return;
          }
        }
      }

      handleShortcut(event);
    }

    function onShortcut(event: Event) {
      if (document.querySelector('[data-shortcut-recording="true"]')) return;

      const { detail: key } = event as CustomEvent<string>;
      handleShortcut({
        key,
        target: document.activeElement,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        shiftKey: false,
        preventDefault: () => event.preventDefault(),
      });
    }

    function handleShortcut(event: ShortcutInput) {
      const action = resolveShortcutAction(event, bindings);
      if (!action) return;

      if (action.type === 'escape') {
        if (paletteOpen) {
          event.preventDefault();
          setPaletteOpen(false);
          return;
        }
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

      const ownModalOpen = helpOpen || paletteOpen;
      // Trigga inte globala genvägar när en annan modal (t.ex. matlagningsläge/skanner) är öppen.
      if (!ownModalOpen && document.querySelector('[aria-modal="true"], [data-modal-open="true"]')) {
        return;
      }

      if (action.type === 'toggle-palette') {
        event.preventDefault();
        setHelpOpen(false);
        setPaletteOpen((open) => !open);
        return;
      }

      if (action.type === 'toggle-help') {
        event.preventDefault();
        setPaletteOpen(false);
        setHelpOpen((open) => !open);
        return;
      }

      if (ownModalOpen) return;

      if (action.type === 'navigate') {
        event.preventDefault();
        navigateTo(action.to);
        return;
      }

      if (action.type === 'focus-search') {
        if (focusPageSearch()) {
          event.preventDefault();
        }
        return;
      }

      if (action.type === 'focus-nav') {
        if (focusMainNav()) {
          event.preventDefault();
        }
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(SHORTCUT_DISPATCH_EVENT, onShortcut);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(SHORTCUT_DISPATCH_EVENT, onShortcut);
    };
  }, [bindings, focusMainNav, focusPageSearch, helpOpen, navigateTo, paletteOpen, session]);

  if (!session) return null;

  return (
    <>
      {paletteOpen && (
        <CommandPalette
          bindings={bindings}
          onNavigate={navigateTo}
          onClose={() => setPaletteOpen(false)}
          onFocusSearch={() => {
            focusPageSearch();
          }}
          onFocusNav={() => {
            focusMainNav();
          }}
          onOpenHelp={() => setHelpOpen(true)}
        />
      )}

      {helpOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-ink/50 p-5"
          onClick={() => setHelpOpen(false)}
        >
          <div
            ref={helpDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-title"
            data-no-spatial-nav="true"
            className="w-full max-w-md rounded-lg bg-bg p-6 shadow-card"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="shortcuts-title" className="sk-title-2">Tangentbordsgenvägar</h2>
              <Button variant="soft" onClick={() => setHelpOpen(false)}>Stäng</Button>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {SHORTCUT_DEFINITIONS.map((shortcut) => (
                <li key={shortcut.id} className="flex items-center justify-between gap-4 border-b border-border/60 py-1.5">
                  <span className="text-ink">{shortcut.label}</span>
                  <kbd className="rounded bg-surface px-2.5 py-1 text-sm font-bold text-ink shadow-sm">
                    {formatShortcutBinding(bindings[shortcut.id])}
                  </kbd>
                </li>
              ))}
              <li className="flex items-center justify-between gap-4 border-b border-border/60 py-1.5">
                <span className="text-ink">Navigera på sidan / ändra antal</span>
                <kbd className="rounded bg-surface px-2.5 py-1 text-sm font-bold text-ink shadow-sm">
                  ↑ ↓ ← →
                </kbd>
              </li>
              <li className="flex items-center justify-between gap-4 border-b border-border/60 py-1.5">
                <span className="text-ink">Öppna eller välj markerat</span>
                <kbd className="rounded bg-surface px-2.5 py-1 text-sm font-bold text-ink shadow-sm">
                  Mellanslag / Enter
                </kbd>
              </li>
              <li className="flex items-center justify-between gap-4 py-1.5">
                <span className="text-ink">Stäng panel eller lämna textfält</span>
                <kbd className="rounded bg-surface px-2.5 py-1 text-sm font-bold text-ink shadow-sm">
                  Esc
                </kbd>
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
