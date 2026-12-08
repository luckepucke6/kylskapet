import { useState, type RefObject } from 'react';
import { Button } from '../../components/Button';
import { Stepper } from '../../components/Choice';
import type { Item } from '../inventory/types';
import type { ItemUsage } from './usage';

interface CookConfirmDialogProps {
  titleId: string;
  initial: ItemUsage[];
  items: Item[];
  busy: boolean;
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: (usage: ItemUsage[]) => void;
  dialogRef: RefObject<HTMLElement | null>;
}

function usageValue(usage: ItemUsage): number {
  if ('steps' in usage) return usage.steps;
  if ('count' in usage) return usage.count;
  return usage.amount;
}

// Ett recept kan nämna samma vara flera gånger (t.ex. smör till stekning och sås).
// Slå ihop dem till en rad per vara så att varje rad har en unik nyckel.
function mergeUsage(entries: ItemUsage[]): ItemUsage[] {
  const merged = new Map<string, ItemUsage>();
  for (const entry of entries) {
    const prev = merged.get(entry.item_id);
    if (!prev) {
      merged.set(entry.item_id, entry);
    } else if ('steps' in prev && 'steps' in entry) {
      merged.set(entry.item_id, { item_id: entry.item_id, steps: prev.steps + entry.steps });
    } else if ('count' in prev && 'count' in entry) {
      merged.set(entry.item_id, { item_id: entry.item_id, count: prev.count + entry.count });
    } else if ('amount' in prev && 'amount' in entry) {
      merged.set(entry.item_id, { item_id: entry.item_id, amount: prev.amount + entry.amount });
    }
  }
  return [...merged.values()];
}

function stockDescription(item: Item): string {
  if (item.qty_type === 'level') return `Finns i lagret nu: ${item.level ?? 0} nivåsteg.`;
  if (item.qty_type === 'count') return `Finns i lagret nu: ${item.count ?? 0} st.`;
  return `Finns i lagret nu: ${item.amount ?? 0} ${item.unit ?? ''}.`;
}

export function CookConfirmDialog({
  titleId,
  initial,
  items,
  busy,
  disabled = false,
  onCancel,
  onConfirm,
  dialogRef,
}: CookConfirmDialogProps) {
  const availableIds = new Set(items.map((item) => item.id));
  const unknownAmountIds = new Set(initial.flatMap((entry) => (
    'amount' in entry && entry.amount === 0 ? [entry.item_id] : []
  )));
  const [usage, setUsage] = useState<ItemUsage[]>(() => mergeUsage(
    initial.filter((entry) => availableIds.has(entry.item_id)),
  ));
  const itemById = new Map(items.map((item) => [item.id, item]));
  const rows = usage.flatMap((entry) => {
    const item = itemById.get(entry.item_id);
    return item ? [{ entry, item }] : [];
  });
  const positiveUsage = usage.filter((entry) => {
    const value = usageValue(entry);
    return Number.isFinite(value) && value > 0;
  });

  function changeValue(item: Item, value: number) {
    setUsage((current) => current.map((entry) => {
      if (entry.item_id !== item.id) return entry;
      if (item.qty_type === 'level') return { item_id: item.id, steps: value };
      if (item.qty_type === 'count') return { item_id: item.id, count: value };
      return { item_id: item.id, amount: value };
    }));
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-ink/50 p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-lg bg-bg p-5 shadow-card"
      >
        <h2 id={titleId} className="sk-title-2">Bekräfta tillagning</h2>
        <p>Ändra mängden eller ta bort varor du inte använde.</p>
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {rows.map(({ entry, item }) => {
            const value = usageValue(entry);
            return (
              <li key={item.id} className="flex flex-col gap-2 rounded-lg bg-surface p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold">{item.name}</span>
                  <Button
                    variant="secondary"
                    className="min-h-11 min-w-11 px-3"
                    aria-label={`Ta bort ${item.name}`}
                    disabled={busy}
                    onClick={() => setUsage((current) => current.filter((candidate) => candidate.item_id !== item.id))}
                  >
                    Ta bort
                  </Button>
                </div>
                {item.qty_type === 'level' ? (
                  <>
                    <Stepper
                      value={value}
                      onChange={(next) => changeValue(item, next)}
                      min={0}
                      max={item.level ?? 4}
                      step={1}
                      unit="nivåsteg"
                      label={`Mängd ${item.name}`}
                    />
                    <p className="sk-small m-0 text-ink-muted">Nuvarande nivå: {item.level ?? 0} av 4.</p>
                  </>
                ) : item.qty_type === 'count' ? (
                  <Stepper
                    value={value}
                    onChange={(next) => changeValue(item, next)}
                    min={0}
                    step={1}
                    unit="st"
                    label={`Mängd ${item.name}`}
                  />
                ) : (
                  <>
                    <Stepper
                      value={value}
                      onChange={(next) => changeValue(item, next)}
                      min={0}
                      step={10}
                      unit={item.unit ?? ''}
                      label={`Mängd ${item.name}`}
                    />
                    {unknownAmountIds.has(item.id) && usageValue(entry) === 0 && (
                      <p className="sk-small m-0 text-ink-muted">
                        Mängden kunde inte läsas från receptet – ange själv.
                      </p>
                    )}
                  </>
                )}
                <p className="sk-small m-0 text-ink-muted">{stockDescription(item)}</p>
              </li>
            );
          })}
        </ul>
        {positiveUsage.length === 0 && <p>Inget dras från lagret.</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>Avbryt</Button>
          <Button
            onClick={() => onConfirm(positiveUsage)}
            disabled={busy || disabled || positiveUsage.length === 0}
          >
            {busy ? 'Uppdaterar lagret…' : 'Bekräfta'}
          </Button>
        </div>
      </section>
    </div>
  );
}
