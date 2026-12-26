import { Icon } from '../../icons';
import { daysUntil } from '../../lib/dates';

// Dagens datum i lokal tid som YYYY-MM-DD
function todayIso(): string {
  const date = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function describe(value: string): string {
  const days = daysUntil(value);
  const date = new Date(`${value}T12:00:00`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
  if (days === null) return '';
  if (days < 0) return `${date} (passerat)`;
  if (days === 0) return `Idag, ${date}`;
  return `Om ${days} dagar, ${date}`;
}

/** Datum (förvalt Bäst före) med ett enda datumfält (iOS-datumhjul) och idag förvalt. */
export function ExpiryPicker({
  value, onChange, allowNone = true, label = 'Bäst före', calendar = false,
}: {
  value: string;
  onChange: (value: string) => void;
  allowNone?: boolean;
  label?: string;
  calendar?: boolean;
}) {
  // Knappens text: valt datum eller uppmaning
  const valueText = value
    ? new Date(`${value}T12:00:00`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' })
    : 'Välj datum';

  return (
    <div className="sk-expiry-picker flex flex-col gap-3">
      <div className="flex gap-2">
        {/* Etiketten är knappen; det osynliga datumfältet täcker den så att hjulet öppnas vid tryck */}
        <label className="relative flex min-h-14 min-w-12 flex-1 items-center justify-between gap-2 px-4">
          <span className="sk-small">{label}</span>
          <span>{valueText}</span>
          {calendar && <Icon name="calendar" />}
          <input
            type="date"
            aria-label={label}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={value || todayIso()}
            onFocus={() => { if (!value) onChange(todayIso()); }}
            onChange={(event) => { if (event.target.value) onChange(event.target.value); }}
          />
        </label>
        {allowNone && value && (
          <button type="button" className="min-h-14 min-w-12 px-4" onClick={() => onChange('')}>
            Rensa
          </button>
        )}
      </div>
      {value && <p className="sk-small" role="status">{describe(value)}</p>}
    </div>
  );
}
