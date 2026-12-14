import { useState } from 'react';
import { track } from '../../lib/track';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/Button';
import { keys } from '../../lib/queryKeys';
import type { Item, Place, Staple } from '../inventory/types';
import type { ShoppingItem } from './api';
import {
  getPutAwayOptions,
  putAwayShoppingItem,
  PutAwayFields,
  type PutAwayOptions,
} from './PutAwayFields';

interface Props {
  householdId: string;
  done: ShoppingItem[];
  items: Item[];
  places: Place[];
  staples: Staple[];
  // keepIds: avbockade varor som inte lades in och därför ska stanna kvar på listan.
  onFinished: (keepIds: string[]) => Promise<void>;
}

interface Row {
  checked: boolean;
  options: PutAwayOptions;
}

export function PutAwayPanel({ householdId, done, items, places, staples, onFinished }: Props) {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hoppa över: behåll viktvaror på listan, med felhantering och spärr
  async function skip() {
    setBusy(true);
    setError(null);
    try {
      await onFinished(done.filter((d) => describe(d).existing?.qty_type === 'weight' && describe(d).row.checked).map((d) => d.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte stänga.');
    } finally {
      setBusy(false);
    }
  }

  const describe = (shopping: ShoppingItem) => {
    const defaults = getPutAwayOptions(shopping.name, items, places, staples);
    const row: Row = rows[shopping.id] ?? { checked: true, options: defaults.options };
    let note = 'Läggs till som ny vara';
    if (defaults.staple) note = 'Alltid hemma – läggs inte in';
    else if (defaults.existing?.qty_type === 'level') {
      note = `Läggs till som en ny, full ${defaults.existing.name} bredvid den du har`;
    } else if (defaults.existing?.qty_type === 'count') {
      note = 'Lägger till 1 st på en befintlig rad om datum och märkning matchar, annars på en ny rad';
    } else if (defaults.existing) {
      note = `${defaults.existing.name} finns redan – uppdatera mängden själv`;
    }
    return { row, existing: defaults.existing, staple: defaults.staple, note };
  };

  function patch(id: string, current: Row, change: Partial<Row>) {
    setRows((all) => ({ ...all, [id]: { ...current, ...change } }));
  }

  async function confirm() {
    let itemsChanged = false;
    setBusy(true);
    setError(null);
    try {
      // Arbetslista som uppdateras efter varje rad, så dubbletter räknas rätt.
      let working = items;
      const keepIds: string[] = [];
      for (const shopping of done) {
        const { row, staple } = describe(shopping);
        if (!row.checked || staple || shopping.id.startsWith('temp-')) continue;
        const next = await putAwayShoppingItem(householdId, shopping.name, row.options, working, staples);
        if (next) {
          working = next;
          itemsChanged = true;
          track('item_added', 'shopping');
          // Avmarkera bara lyckade rader så ett nytt försök efter ett mittfel inte lägger in dem igen
          patch(shopping.id, row, { checked: false });
        } else keepIds.push(shopping.id);
      }
      await onFinished(keepIds);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte lägga in varorna.');
    } finally {
      if (itemsChanged) {
        void queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
        void queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
      }
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="putaway-title" className="flex flex-col gap-4 rounded-lg bg-surface p-4 shadow-card">
      <h2 id="putaway-title" className="sk-title-2">Vill du lägga in dessa i skafferiet?</h2>
      <p className="sk-small">Bocka ur de som inte ska läggas in.</p>
      <ul className="flex list-none flex-col gap-3 p-0">
        {done.map((shopping) => {
          const { row, existing, staple, note } = describe(shopping);
          return (
            <li key={shopping.id} className="flex flex-col gap-2">
              <label className="flex items-center gap-3 font-bold">
                <input
                  type="checkbox"
                  className="h-6 w-6"
                  checked={row.checked}
                  disabled={busy || staple}
                  onChange={(event) => patch(shopping.id, row, { checked: event.target.checked })}
                />
                {shopping.name}
              </label>
              <p className="sk-small">{note}</p>
              {row.checked && !staple && (
                <PutAwayFields
                  name={shopping.name}
                  options={row.options}
                  places={places}
                  disabled={busy}
                  existing={Boolean(existing)}
                  onChange={(change) => patch(shopping.id, row, { options: { ...row.options, ...change } })}
                />
              )}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="sk-small">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => void skip()}>Hoppa över</Button>
        <Button disabled={busy || !places.length} onClick={() => void confirm()}>
          {busy ? 'Lägger in…' : 'Lägg in valda'}
        </Button>
      </div>
    </section>
  );
}
