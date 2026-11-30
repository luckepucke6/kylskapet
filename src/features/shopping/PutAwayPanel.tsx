import { useState } from 'react';
import { Button } from '../../components/Button';
import { addItem, updateItem } from '../inventory/api';
import type { Item, ItemCategory, Place, QtyType, Staple } from '../inventory/types';
import { matchPantry } from './match';
import type { ShoppingItem } from './api';

const categories: { value: ItemCategory; label: string }[] = [
  { value: 'dairy', label: 'Mejeri' },
  { value: 'meat', label: 'Kött & fisk' },
  { value: 'produce', label: 'Frukt & grönt' },
  { value: 'dry', label: 'Torrvaror' },
  { value: 'spice', label: 'Kryddor & såser' },
  { value: 'frozen', label: 'Fryst' },
  { value: 'bread', label: 'Bröd & bakat' },
  { value: 'drink', label: 'Dryck' },
  { value: 'other', label: 'Övrigt' },
];

interface Props {
  householdId: string;
  done: ShoppingItem[];
  items: Item[];
  places: Place[];
  staples: Staple[];
  onFinished: () => Promise<void>;
}

interface Row {
  checked: boolean;
  placeId: string;
  category: ItemCategory;
  qtyType: 'count' | 'level';
}

const selectClass = 'min-h-11 rounded-lg border border-border bg-surface px-3 text-ink';

export function PutAwayPanel({ householdId, done, items, places, staples, onFinished }: Props) {
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const describe = (shopping: ShoppingItem) => {
    const match = matchPantry(shopping.name, items, staples);
    const existing = match?.type === 'item' ? match.item : null;
    const row: Row = rows[shopping.id] ?? {
      checked: true,
      placeId: existing?.place_id ?? places[0]?.id ?? '',
      category: existing?.category ?? 'other',
      qtyType: existing?.qty_type === 'level' ? 'level' : 'count',
    };
    let note = 'Läggs till som ny vara';
    if (match?.type === 'staple') note = 'Alltid hemma – läggs inte in';
    else if (existing?.qty_type === 'level') note = `Läggs till som en ny, full ${existing.name} bredvid den du har`;
    else if (existing?.qty_type === 'count') note = `Lägger till 1 st på ${existing.name}`;
    else if (existing) note = `${existing.name} finns redan – uppdatera mängden själv`;
    return { row, existing, staple: match?.type === 'staple', note };
  };

  const patch = (id: string, current: Row, change: Partial<Row>) =>
    setRows((all) => ({ ...all, [id]: { ...current, ...change } }));

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      for (const shopping of done) {
        const { row, existing, staple } = describe(shopping);
        if (!row.checked || staple) continue;
        if (existing?.qty_type === 'count') {
          await updateItem(existing.id, { count: (existing.count ?? 0) + 1 });
        } else if (!existing || existing.qty_type === 'level') {
          const qtyType: QtyType = existing ? 'level' : row.qtyType;
          await addItem({
            household_id: householdId,
            place_id: existing?.place_id ?? row.placeId,
            name: existing?.name ?? shopping.name,
            category: existing?.category ?? row.category,
            qty_type: qtyType,
            level: qtyType === 'level' ? 4 : null,
            count: qtyType === 'count' ? 1 : null,
            amount: null,
            unit: null,
            expires_on: null,
            barcode: null,
          });
        }
      }
      await onFinished();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte lägga in varorna.');
    } finally {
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
              {row.checked && !existing && !staple && (
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label={`Plats för ${shopping.name}`}
                    className={selectClass}
                    value={row.placeId}
                    disabled={busy}
                    onChange={(event) => patch(shopping.id, row, { placeId: event.target.value })}
                  >
                    {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
                  </select>
                  <select
                    aria-label={`Kategori för ${shopping.name}`}
                    className={selectClass}
                    value={row.category}
                    disabled={busy}
                    onChange={(event) => patch(shopping.id, row, { category: event.target.value as ItemCategory })}
                  >
                    {categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                  <select
                    aria-label={`Mängdtyp för ${shopping.name}`}
                    className={selectClass}
                    value={row.qtyType}
                    disabled={busy}
                    onChange={(event) => patch(shopping.id, row, { qtyType: event.target.value as Row['qtyType'] })}
                  >
                    <option value="count">Antal (1 st)</option>
                    <option value="level">Nivå (full)</option>
                  </select>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="sk-small">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => void onFinished()}>Hoppa över</Button>
        <Button disabled={busy || !places.length} onClick={() => void confirm()}>
          {busy ? 'Lägger in…' : 'Lägg in valda'}
        </Button>
      </div>
    </section>
  );
}
