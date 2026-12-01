import { useState } from 'react';
import { daysUntil } from '../../lib/dates';
import { Chips, Stepper } from './Choice';

function isoIn(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const presets = [
  { value: '3', label: '3 dagar' },
  { value: '7', label: '1 vecka' },
  { value: '14', label: '2 veckor' },
  { value: '30', label: '1 månad' },
  { value: 'custom', label: 'Välj datum' },
  { value: 'none', label: 'Inget datum' },
];

function describe(value: string): string {
  const days = daysUntil(value);
  const date = new Date(`${value}T12:00:00`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
  if (days === null) return '';
  if (days < 0) return `${date} (passerat)`;
  if (days === 0) return `Idag, ${date}`;
  return `Om ${days} dagar, ${date}`;
}

/** Bäst före utan systemets datumfält: snabbval plus stepper i dagar. */
export function ExpiryPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [custom, setCustom] = useState(false);
  const days = value ? daysUntil(value) : null;
  const selected = !value ? 'none' : custom ? 'custom' : presets.find((p) => p.value === String(days))?.value ?? 'custom';

  function pick(choice: string) {
    if (choice === 'none') { setCustom(false); onChange(''); return; }
    if (choice === 'custom') { setCustom(true); if (!value) onChange(isoIn(7)); return; }
    setCustom(false);
    onChange(isoIn(Number(choice)));
  }

  return (
    <div className="flex flex-col gap-3">
      <Chips scroll label="Bäst före" options={presets} value={selected} onChange={pick} />
      {value && (selected === 'custom') && (
        <Stepper label="Dagar till bäst före" value={Math.max(0, days ?? 0)} onChange={(n) => onChange(isoIn(n))} unit="dagar" />
      )}
      {value && <p className="sk-small" role="status">{describe(value)}</p>}
    </div>
  );
}
