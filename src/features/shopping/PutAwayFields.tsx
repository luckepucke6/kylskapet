import { Chips, ExpiryPicker, SegmentedControl, Stepper } from '../../components/Choice';
import { Button } from '../../components/Button';
import { addItem, updateItem } from '../inventory/api';
import { isAvailable } from '../inventory/availability';
import { dateKindLabel, nextDateKind, type DateKind, type Item, type ItemCategory, type Place, type QtyType, type Staple } from '../inventory/types';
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
  dateKind?: DateKind | null;
}

interface PutAwayFieldsProps {
  name: string;
  options: PutAwayOptions;
  places: Place[];
  disabled: boolean;
  existing: boolean;
  /** @deprecated Direktinläggningen skickar fortfarande valet. Paketets datum är alltid redigerbart. */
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
      expiresOn: '',
      dateKind: null,
    },
    existing,
    staple: match?.type === 'staple',
  };
}

const dateKindOptions = (['best_before', 'use_by', ''] as const).map((value) => ({
  value,
  label: dateKindLabel(value || null),
}));

export function DateKindPicker({
  dateKind,
  onChange,
}: {
  dateKind?: DateKind | null;
  onChange: (dateKind: DateKind | null) => void;
}) {
  return (
    <div className="sk-date-kind mt-2 [&_button]:min-h-14 [&_button]:min-w-12">
      <Chips
        scroll
        label="Förpackningens datummärkning"
        options={dateKindOptions}
        value={dateKind ?? ''}
        onChange={(value) => onChange(value || null)}
      />
    </div>
  );
}

export function PutAwayFields({
  name,
  options,
  places,
  disabled,
  existing,
  qtyLabels = { count: 'Antal (1 st)', level: 'Nivå (full)' },
  onChange,
}: PutAwayFieldsProps) {
  const detailsDisabled = disabled || Boolean(existing);
  const dateTip = expiryTip(options.category);
  const hasDateKind = options.dateKind !== undefined;

  function changeExpiry(expiresOn: string) {
    onChange({
      expiresOn,
      ...(!expiresOn || hasDateKind
        ? { dateKind: nextDateKind(expiresOn, options.expiresOn, options.dateKind) }
        : {}),
    });
  }

  function applyDateTip() {
    if (!dateTip) return;
    const date = new Date();
    date.setDate(date.getDate() + dateTip.days);
    const pad = (part: number) => String(part).padStart(2, '0');
    // Behåll märkningen om paketet redan har ett datum.
    onChange({
      expiresOn: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      ...(options.expiresOn ? {} : { dateKind: null }),
    });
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
      <fieldset className="m-0 min-w-0 border-0 p-0 [&_button]:min-h-14 [&_button]:min-w-12 [&_select]:min-h-14 [&_select]:min-w-12" disabled={disabled}>
        <legend className="sk-field-label">Datum</legend>
        <ExpiryPicker value={options.expiresOn} onChange={changeExpiry} />
        {options.expiresOn && hasDateKind && (
          <DateKindPicker dateKind={options.dateKind} onChange={(dateKind) => onChange({ dateKind })} />
        )}
        {dateTip && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="sk-small">Förslag på datum om {dateTip.days} dagar ({dateTip.note})</p>
            <Button variant="secondary" className="min-h-14! min-w-12 px-3 text-sm" onClick={applyDateTip}>Använd</Button>
          </div>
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

  const expiresOn = options.expiresOn || null;
  const dateKind = expiresOn ? options.dateKind ?? null : null;
  // Samma vara kan redan ligga på flera rader med olika datum.
  const matchingCount = existing?.qty_type === 'count'
    ? items.find((item) => item.qty_type === 'count'
      && item.name === existing.name
      && item.place_id === existing.place_id
      && isAvailable(item)
      && (item.expires_on || null) === expiresOn
      && (item.date_kind ?? null) === dateKind)
    : undefined;
  if (matchingCount) {
    const update = { count: (matchingCount.count ?? 0) + 1 };
    await updateItem(matchingCount.id, update);
    // Spegla ändringen lokalt så att nästa rad med samma vara räknar vidare.
    return items.map((item) => item.id === matchingCount.id
      ? { ...item, ...update }
      : item);
  }
  const qtyType: QtyType = existing?.qty_type ?? options.qtyType;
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
    expires_on: expiresOn,
    date_kind: dateKind,
    barcode: null,
  });
  return created ? [...items, created] : items;
}
