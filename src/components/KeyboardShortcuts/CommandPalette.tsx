import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useHousehold } from '../../features/auth/useHousehold';
import { useItems, usePlaces } from '../../features/inventory/hooks';
import {
  buildActionEntries,
  buildItemEntries,
  buildPlaceEntries,
  COMMAND_GROUP_LABELS,
  filterPaletteEntries,
  type CommandGroup,
  type PaletteEntry,
} from '../../lib/commandPalette';
import { formatShortcutBinding, type ShortcutBindings } from '../../lib/keyboardShortcuts';
import { useFocusTrap } from '../../lib/useFocusTrap';

interface CommandPaletteProps {
  bindings: ShortcutBindings;
  onClose: () => void;
  onFocusSearch: () => void;
  onFocusNav: () => void;
  onOpenHelp: () => void;
}

const GROUP_DISPLAY_ORDER: readonly CommandGroup[] = ['actions', 'places', 'items'];

export function CommandPalette({ bindings, onClose, onFocusSearch, onFocusNav, onOpenHelp }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { householdId } = useHousehold();
  const { places } = usePlaces(householdId);
  const { items } = useItems(householdId);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const uid = useId();
  const listboxId = `${uid}-listbox`;

  useFocusTrap(dialogRef, {
    active: true,
    focusFirst: true,
    onEscape: onClose,
  });

  const allEntries = useMemo<PaletteEntry[]>(() => {
    return [
      ...buildActionEntries(),
      ...buildPlaceEntries(places),
      ...buildItemEntries(items, places),
    ];
  }, [items, places]);

  const results = useMemo(() => filterPaletteEntries(allEntries, query, 20), [allEntries, query]);

  const safeActiveIndex = results.length ? Math.min(activeIndex, results.length - 1) : -1;

  // Gruppera resultaten med bevarad global indexordning så ↑/↓ följer visningen exakt.
  const grouped = useMemo(() => {
    const sections: { group: CommandGroup; items: { entry: PaletteEntry; flatIndex: number }[] }[] = [];
    for (const group of GROUP_DISPLAY_ORDER) {
      const groupItems = results
        .map((entry, flatIndex) => ({ entry, flatIndex }))
        .filter(({ entry }) => entry.group === group);
      if (groupItems.length) {
        sections.push({ group, items: groupItems });
      }
    }
    return sections;
  }, [results]);

  // Flat lista i exakt den ordning grupperna renderas.
  const orderedResults = useMemo(
    () => grouped.flatMap((section) => section.items.map((item) => item.entry)),
    [grouped],
  );

  const activeEntry = safeActiveIndex >= 0 ? orderedResults[safeActiveIndex] : undefined;
  const activeOptionId = activeEntry ? `${uid}-opt-${safeActiveIndex}` : undefined;

  useEffect(() => {
    if (!activeOptionId || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[id="${activeOptionId}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeOptionId]);

  function execute(entry: PaletteEntry) {
    onClose();
    if (entry.to) {
      navigate(entry.to);
      return;
    }
    if (entry.actionType === 'focus-search') {
      // Vänta ett steg så fokusfällan hunnit släppa fokus innan vi fokuserar sökrutan.
      window.requestAnimationFrame(onFocusSearch);
      return;
    }
    if (entry.actionType === 'focus-nav') {
      window.requestAnimationFrame(onFocusNav);
      return;
    }
    if (entry.actionType === 'toggle-help') {
      onOpenHelp();
    }
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!orderedResults.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % orderedResults.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + orderedResults.length) % orderedResults.length);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(orderedResults.length - 1);
    } else if (event.key === 'Enter' && activeEntry) {
      event.preventDefault();
      execute(activeEntry);
    }
  }

  // Räkna löpande index per sektion så option-ID matchar orderedResults.
  let runningIndex = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/50 px-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Kommandopalett"
        data-no-spatial-nav="true"
        className="flex w-full max-w-lg flex-col overflow-hidden rounded-lg bg-bg shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="border-b border-border/70 p-3">
          <input
            type="search"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            aria-label="Sök åtgärder, platser eller varor"
            placeholder="Sök åtgärder, platser eller varor…"
            className="sk-input w-full"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
          />
        </div>

        <div
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label="Sökresultat"
          className="max-h-[55vh] overflow-y-auto p-2"
        >
          {!orderedResults.length ? (
            <p className="sk-small m-0 px-3 py-6 text-center">Inga träffar för ”{query}”.</p>
          ) : (
            grouped.map((section) => (
              <div key={section.group} className="mb-2 last:mb-0">
                <div className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-ink-muted">
                  {COMMAND_GROUP_LABELS[section.group]}
                </div>
                {section.items.map(({ entry }) => {
                  const index = runningIndex++;
                  const isActive = index === safeActiveIndex;
                  const binding = entry.shortcutId ? bindings[entry.shortcutId] : null;
                  return (
                    <button
                      key={entry.id}
                      id={`${uid}-opt-${index}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      tabIndex={-1}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => execute(entry)}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left transition-colors ${
                        isActive ? 'bg-surface font-semibold text-ink ring-2 ring-ink/20' : 'text-ink hover:bg-surface/70'
                      }`}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{entry.title}</span>
                        {entry.subtitle && (
                          <span className="truncate text-xs font-normal text-ink-muted">{entry.subtitle}</span>
                        )}
                      </span>
                      {binding && (
                        <kbd className="shrink-0 rounded bg-bg px-2 py-0.5 text-xs font-bold text-ink shadow-sm">
                          {formatShortcutBinding(binding)}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-surface/60 px-3 py-2 text-xs text-ink-muted">
          <span>↑↓ välj · Enter öppna · Esc stäng</span>
          <button
            type="button"
            className="font-semibold text-ink underline-offset-2 hover:underline"
            onClick={() => {
              onClose();
              navigate('/installningar');
            }}
          >
            Ändra kortkommandon
          </button>
        </div>
      </div>
    </div>
  );
}
