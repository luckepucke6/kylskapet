import { useEffect, useState } from 'react';
import { daysUntil } from '../../lib/dates';
import { Chips } from './Choice';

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

const monthNames = [
  'januari', 'februari', 'mars', 'april', 'maj', 'juni',
  'juli', 'augusti', 'september', 'oktober', 'november', 'december',
];

function describe(value: string): string {
  const days = daysUntil(value);
  const date = new Date(`${value}T12:00:00`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
  if (days === null) return '';
  if (days < 0) return `${date} (passerat)`;
  if (days === 0) return `Idag, ${date}`;
  return `Om ${days} dagar, ${date}`;
}

/** Datum med snabbval och separata rullistor för ett eget datum. */
export function ExpiryPicker({ value, onChange, allowNone = true }: { value: string; onChange: (value: string) => void; allowNone?: boolean }) {
  const [custom, setCustom] = useState(false);
  const [draftDate, setDraftDate] = useState(value);
  useEffect(() => setDraftDate(value), [value]);

  const days = value ? daysUntil(value) : null;
  const selected = !value && !custom ? 'none' : custom ? 'custom' : presets.find((p) => p.value === String(days))?.value ?? 'custom';

  function pick(choice: string) {
    if (choice === 'none') { setCustom(false); setDraftDate(''); onChange(''); return; }
    if (choice === 'custom') { setCustom(true); return; }
    setCustom(false);
    onChange(isoIn(Number(choice)));
  }

  function changeDate(part: 'day' | 'month' | 'year', nextValue: string) {
    const [currentYear = '', currentMonth = '', currentDay = ''] = draftDate.split('-');
    let year = currentYear;
    let month = currentMonth;
    let day = currentDay;
    if (part === 'day') day = nextValue;
    if (part === 'month') month = nextValue;
    if (part === 'year') year = nextValue;

    if (year && month && day) {
      const maxDay = new Date(Number(year), Number(month), 0).getDate();
      day = String(Math.min(Number(day), maxDay)).padStart(2, '0');
    }

    // Fyll bara på nollor för delar som har ett värde (tom sträng ska förbli tom)
    const pad2 = (part: string) => (part ? part.padStart(2, '0') : '');
    const nextDate = `${year}-${pad2(month)}-${pad2(day)}`;
    setDraftDate(nextDate);
    // Datumet skickas först när alla tre rullistorna har ett giltigt värde.
    if (year && month && day) {
      const parsed = new Date(Number(year), Number(month) - 1, Number(day));
      if (
        parsed.getFullYear() === Number(year)
        && parsed.getMonth() === Number(month) - 1
        && parsed.getDate() === Number(day)
      ) onChange(nextDate);
    }
  }

  const [year = '', month = '', day = ''] = draftDate.split('-');
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 17 }, (_, index) => String(currentYear - 6 + index));
  if (year && !years.includes(year)) years.push(year);
  // Delvis ifyllt datum: förra giltiga värdet behålls, men användaren ska se att valet inte är klart
  const incomplete = selected === 'custom' && !(year && month && day);
  const maxDay = year && month ? new Date(Number(year), Number(month), 0).getDate() : 31;

  return (
    <div className="sk-expiry-picker flex flex-col gap-3 [&_button]:min-h-14 [&_button]:min-w-12">
      <Chips scroll label="Datum" options={allowNone ? presets : presets.filter((p) => p.value !== 'none')} value={selected} onChange={pick} />
      {selected === 'custom' && (
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Välj datum">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="sk-small">Dag</span>
            <select
              aria-label="Dag"
              className="min-h-14 min-w-12 rounded-xl border border-border bg-surface px-3 font-semibold text-ink"
              value={day}
              onChange={(event) => changeDate('day', event.target.value)}
            >
              <option value="">Dag</option>
              {Array.from({ length: maxDay }, (_, index) => String(index + 1).padStart(2, '0')).map((option) => (
                <option key={option} value={option}>{Number(option)}</option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="sk-small">Månad</span>
            <select
              aria-label="Månad"
              className="min-h-14 min-w-12 rounded-xl border border-border bg-surface px-3 font-semibold text-ink"
              value={month}
              onChange={(event) => changeDate('month', event.target.value)}
            >
              <option value="">Månad</option>
              {monthNames.map((name, index) => (
                <option key={name} value={String(index + 1).padStart(2, '0')}>{name}</option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="sk-small">År</span>
            <select
              aria-label="År"
              className="min-h-14 min-w-12 rounded-xl border border-border bg-surface px-3 font-semibold text-ink"
              value={year}
              onChange={(event) => changeDate('year', event.target.value)}
            >
              <option value="">År</option>
              {years.sort().map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
        </div>
      )}
      {incomplete && (
        <p className="sk-small" role="alert">
          Välj dag, månad och år{value ? ' (tidigare datum gäller tills alla tre är valda)' : ''}
        </p>
      )}
      {value && <p className="sk-small" role="status">{describe(value)}</p>}
    </div>
  );
}
