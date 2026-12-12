import { Chips, ExpiryPicker, SegmentedControl, Stepper } from '../../components/Choice';
import { Button } from '../../components/Button';
import { addItem, updateItem } from '../inventory/api';
import type { Item, ItemCategory, Place, QtyType, Staple } from '../inventory/types';
import { expiryTip } from '../inventory/expiryTips';
import { matchPantry } from './match';

export const categories: { value: ItemCategory; label: string }[] = [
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
  qtyType: QtyType;
  amount?: number;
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
  // Batchskanningen har egna antal- och nivåfält, så etiketterna ska inte lova "1 st"/"full".
  qtyLabels?: { count: string; level: string };
  onChange: (change: Partial<PutAwayOptions>) => void;
}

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
      qtyType: existing?.qty_type ?? 'count',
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
  qtyLabels = { count: 'Antal (1 st)', level: 'Nivå (full)' },
  onChange,
}: PutAwayFieldsProps) {
  const detailsDisabled = disabled || Boolean(existing);
  const bestBeforeTip = expiryTip(options.category);

  function applyBestBeforeTip() {
    if (!bestBeforeTip) return;
    const date = new Date();
    date.setDate(date.getDate() + bestBeforeTip.days);
    const pad = (part: number) => String(part).padStart(2, '0');
    onChange({ expiresOn: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` });
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="m-0 border-0 p-0" disabled={detailsDisabled}>
        <legend className="sk-field-label">Plats</legend>
        <Chips
          scroll
          label={`Plats för ${name}`}
          options={places.map((place) => ({ value: place.id, label: place.name }))}
          value={options.placeId}
          onChange={(placeId) => onChange({ placeId })}
        />
      </fieldset>
      <fieldset className="m-0 border-0 p-0" disabled={detailsDisabled}>
        <legend className="sk-field-label">Kategori</legend>
        <Chips
          scroll
          label={`Kategori för ${name}`}
          options={categories}
          value={options.category}
          onChange={(category) => onChange({ category })}
        />
      </fieldset>
      <fieldset className="m-0 border-0 p-0" disabled={detailsDisabled}>
        <legend className="sk-field-label">Mängdtyp</legend>
        <SegmentedControl
          label={`Mängdtyp för ${name}`}
          options={[
            { value: 'count', label: qtyLabels.count },
            { value: 'level', label: qtyLabels.level },
            { value: 'weight', label: 'Vikt (gram)' },
          ]}
          value={options.qtyType}
          onChange={(qtyType) => onChange({ qtyType })}
        />
        {options.qtyType === 'weight' && (
          <Stepper
            label={`Vikt för ${name}`}
            value={options.amount ?? 500}
            min={0}
            step={50}
            onChange={(amount) => onChange({ amount })}
            unit="g"
          />
        )}
      </fieldset>
      <fieldset className="m-0 border-0 p-0" disabled={disabled || expiresLocked}>
        <legend className="sk-field-label">Bäst före</legend>
        <ExpiryPicker value={options.expiresOn} onChange={(expiresOn) => onChange({ expiresOn })} />
        {bestBeforeTip && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="sk-small">Förslag: {bestBeforeTip.days} dagar ({bestBeforeTip.note})</p>
            <Button variant="secondary" className="min-h-10 px-3 text-sm" onClick={applyBestBeforeTip}>Använd</Button>
          </div>
        )}
        {expiresLocked && (
          <span className="sk-small font-normal">Varan har redan bäst före-datum, det ändras inte.</span>
        )}
      </fieldset>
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
    amount: qtyType === 'weight' ? options.amount ?? 500 : null,
    unit: qtyType === 'weight' ? 'g' : null,
    expires_on: options.expiresOn || null,
    barcode: null,
  });
  return created ? [...items, created] : items;
}
