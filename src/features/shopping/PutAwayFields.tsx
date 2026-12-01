import { addItem, updateItem } from '../inventory/api';
import type { Item, ItemCategory, Place, QtyType, Staple } from '../inventory/types';
import { matchPantry } from './match';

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

export interface PutAwayOptions {
  placeId: string;
  category: ItemCategory;
  qtyType: 'count' | 'level';
  expiresOn: string;
}

interface PutAwayFieldsProps {
  name: string;
  options: PutAwayOptions;
  places: Place[];
  disabled: boolean;
  existing: boolean;
  // Bäst före är låst när en befintlig antalsvara redan har datum (ändringen ignoreras vid sparning).
  expiresLocked?: boolean;
  onChange: (change: Partial<PutAwayOptions>) => void;
}

const selectClass = 'min-h-11 rounded-lg border border-border bg-surface px-3 text-ink';

export function getPutAwayOptions(
  name: string,
  items: Item[],
  places: Place[],
  staples: Staple[],
): { options: PutAwayOptions; existing: Item | null; staple: boolean } {
  const match = matchPantry(name, items, staples);
  const existing = match?.type === 'item' ? match.item : null;
  return {
    options: {
      placeId: existing?.place_id ?? places[0]?.id ?? '',
      category: existing?.category ?? 'other',
      qtyType: existing?.qty_type === 'level' ? 'level' : 'count',
      // Ny förpackning av en nivåvara ärver inte datum från den öppnade.
      expiresOn: existing && existing.qty_type !== 'level' ? existing.expires_on ?? '' : '',
    },
    existing,
    staple: match?.type === 'staple',
  };
}

export function PutAwayFields({
  name,
  options,
  places,
  disabled,
  existing,
  expiresLocked = false,
  onChange,
}: PutAwayFieldsProps) {
  const detailsDisabled = disabled || Boolean(existing);
  return (
    <div className="flex flex-wrap gap-2">
      <label className="flex flex-col gap-1 font-bold">
        <span className="sk-small">Plats</span>
        <select
          aria-label={`Plats för ${name}`}
          className={selectClass}
          value={options.placeId}
          disabled={detailsDisabled}
          onChange={(event) => onChange({ placeId: event.target.value })}
        >
          {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 font-bold">
        <span className="sk-small">Kategori</span>
        <select
          aria-label={`Kategori för ${name}`}
          className={selectClass}
          value={options.category}
          disabled={detailsDisabled}
          onChange={(event) => onChange({ category: event.target.value as ItemCategory })}
        >
          {categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 font-bold">
        <span className="sk-small">Mängdtyp</span>
        <select
          aria-label={`Mängdtyp för ${name}`}
          className={selectClass}
          value={options.qtyType}
          disabled={detailsDisabled}
          onChange={(event) => onChange({ qtyType: event.target.value as PutAwayOptions['qtyType'] })}
        >
          <option value="count">Antal (1 st)</option>
          <option value="level">Nivå (full)</option>
        </select>
      </label>
      <label className="flex flex-col gap-1 font-bold">
        <span className="sk-small">Bäst före</span>
        <input
          aria-label={`Bäst före för ${name}`}
          type="date"
          className={selectClass}
          value={options.expiresOn}
          disabled={disabled || expiresLocked}
          onChange={(event) => onChange({ expiresOn: event.target.value })}
        />
        {expiresLocked && (
          <span className="sk-small font-normal">Varan har redan bäst före-datum, det ändras inte.</span>
        )}
      </label>
    </div>
  );
}

// Lägger in en vara i skafferiet. Returnerar den uppdaterade varulistan,
// eller null om varan inte kunde läggas in (t.ex. viktvara) så att anroparen behåller den på listan.
export async function putAwayShoppingItem(
  householdId: string,
  name: string,
  options: PutAwayOptions,
  items: Item[],
  staples: Staple[],
): Promise<Item[] | null> {
  const { existing, staple } = getPutAwayOptions(name, items, [], staples);
  if (staple) return items;
  // Viktvaror hanteras inte här: användaren uppdaterar mängden själv.
  if (existing && existing.qty_type !== 'count' && existing.qty_type !== 'level') return null;

  if (existing?.qty_type === 'count') {
    const expires = existing.expires_on == null && options.expiresOn ? options.expiresOn : null;
    await updateItem(existing.id, {
      count: (existing.count ?? 0) + 1,
      ...(expires ? { expires_on: expires } : {}),
    });
    // Spegla ändringen lokalt så att nästa rad med samma vara räknar vidare.
    return items.map((item) => item.id === existing.id
      ? { ...item, count: (existing.count ?? 0) + 1, expires_on: expires ?? item.expires_on }
      : item);
  }
  const qtyType: QtyType = existing ? 'level' : options.qtyType;
  const created = await addItem({
    household_id: householdId,
    place_id: existing?.place_id ?? options.placeId,
    name: existing?.name ?? name,
    category: existing?.category ?? options.category,
    qty_type: qtyType,
    level: qtyType === 'level' ? 4 : null,
    count: qtyType === 'count' ? 1 : null,
    amount: null,
    unit: null,
    expires_on: options.expiresOn || null,
    barcode: null,
  });
  return created ? [...items, created] : items;
}
