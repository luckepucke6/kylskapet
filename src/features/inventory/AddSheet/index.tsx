import { useState, type ReactNode } from 'react';
import { Chips, ExpiryPicker, LevelPicker, SegmentedControl, Stepper } from '../../../components/Choice';
import { Icon } from '../../../icons';
import { Button } from '../../../components/Button';
import type { Level } from '../../../lib/levels';
import { dateKindLabel, nextDateKind, type DateKind, type ItemCategory, type Place, type QtyType } from '../types';
import { expiryTip } from '../expiryTips';

// I varuformuläret visas platsen före mängden. Skannern har kvar platsen i placement.
export function AddSheet({
  placeTabs, quantity, placement, expiresOn, dateKind, onExpiry, onDateKind, disabled, children, allowNone = true,
}: {
  placeTabs?: ReactNode;
  quantity: ReactNode;
  placement: ReactNode;
  expiresOn: string;
  dateKind?: DateKind | null;
  onExpiry: (date: string) => void;
  onDateKind?: (kind: DateKind | null) => void;
  disabled?: boolean;
  children?: ReactNode;
  allowNone?: boolean;
}) {
  const [expanded, setExpanded] = useState(Boolean(expiresOn));
  const itemForm = Boolean(placeTabs);
  return (
    <div className={itemForm ? 'sk-item-fields' : 'flex min-w-0 flex-col gap-4 [&_button]:min-h-14 [&_button]:min-w-12 [&_select]:min-h-14 [&_select]:min-w-12'}>
      {placeTabs}
      {quantity}
      {placement}
      {expanded || expiresOn ? (
        <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled}>
          <legend className={itemForm ? 'sr-only' : 'sk-field-label'}>Datum (valfritt)</legend>
          <ExpiryPicker calendar={itemForm} value={expiresOn} onChange={onExpiry} allowNone={allowNone} />
          {expiresOn && onDateKind && <DateKindPicker dateKind={dateKind} onChange={onDateKind} />}
          {children}
        </fieldset>
      ) : (
        <Button variant="secondary" disabled={disabled} onClick={() => setExpanded(true)}>
          Lägg till bäst före
          {itemForm && <Icon name="calendar" />}
        </Button>
      )}
    </div>
  );
}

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

export interface AddOptions {
  placeId: string;
  category: ItemCategory;
  qtyType: QtyType;
  count?: number;
  level?: Level;
  amount?: number;
  unit?: 'g' | 'ml';
  expiresOn: string;
  dateKind?: DateKind | null;
}

interface AddFieldsProps {
  name: string;
  options: AddOptions;
  places: Place[];
  disabled: boolean;
  existing: boolean;
  onChange: (change: Partial<AddOptions>) => void;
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

export function AddFields({
  name,
  options,
  places,
  disabled,
  existing,
  onChange,
}: AddFieldsProps) {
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
    <AddSheet
      disabled={disabled}
      expiresOn={options.expiresOn}
      dateKind={options.dateKind}
      onExpiry={changeExpiry}
      onDateKind={hasDateKind ? (dateKind) => onChange({ dateKind }) : undefined}
      quantity={<>
        <fieldset className="m-0 border-0 p-0" disabled={detailsDisabled}>
          <legend className="sk-field-label">Mängdtyp</legend>
          <SegmentedControl
            label={`Mängdtyp för ${name}`}
            options={[
              { value: 'count', label: 'Antal' },
              { value: 'level', label: 'Nivå' },
              { value: 'weight', label: 'Vikt' },
            ]}
            value={options.qtyType}
            onChange={(qtyType) => onChange({ qtyType })}
          />
        </fieldset>
        <fieldset className="m-0 min-w-0 border-0 p-0" disabled={disabled}>
          {options.qtyType === 'count' && (
            <Stepper label={`Antal för ${name}`} value={options.count ?? 1} min={1} max={1000}
              onChange={(count) => onChange({ qtyType: 'count', count })} unit="st" />
          )}
          {options.qtyType === 'level' && (
            <LevelPicker level={options.level ?? 4} onChange={(level) => onChange({ qtyType: 'level', level })} />
          )}
          {options.qtyType === 'weight' && (
            <div className="flex flex-col gap-2">
              <SegmentedControl
                label={`Enhet för ${name}`}
                options={[
                  { value: 'g', label: 'g' },
                  { value: 'ml', label: 'ml' },
                ]}
                value={options.unit ?? 'g'}
                onChange={(unit) => onChange({ qtyType: 'weight', unit })}
              />
              <Stepper label={`Mängd för ${name}`} value={options.amount ?? 500} min={1} max={100000} step={50}
                onChange={(amount) => onChange({ qtyType: 'weight', amount })} unit={options.unit ?? 'g'} />
            </div>
          )}
        </fieldset>
      </>}
      placement={<>
        <fieldset className="m-0 border-0 p-0" disabled={detailsDisabled}>
          <legend className="sk-field-label">Plats</legend>
          <Chips
            scroll
            label={`Plats för ${name}`}
            options={places.map((place) => ({ value: place.id, label: place.name }))}
            value={options.placeId}
            onChange={(placeId) => onChange({ placeId })}
          />
          {!options.placeId && <p className="sk-small">Välj plats</p>}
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
      </>}
    >
      {dateTip && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="sk-small">Förslag på datum om {dateTip.days} dagar ({dateTip.note})</p>
          <Button variant="secondary" className="min-h-14! min-w-12 px-3 text-sm" onClick={applyDateTip}>Använd</Button>
        </div>
      )}
    </AddSheet>
  );
}
