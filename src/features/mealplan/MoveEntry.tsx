import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { toDateKey } from './week';

// Giltigt datum på formen ÅÅÅÅ-MM-DD
export function isValidDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function moveBounds(today: string) {
  const year = Number(today.slice(0, 4));
  // Åren på båda sidor om ett skottår saknar 29 februari.
  const monthDay = today.endsWith('-02-29') ? '02-28' : today.slice(5);
  return {
    min: `${year - 1}-${monthDay}`,
    max: `${year + 1}-${monthDay}`,
  };
}

// Ett halvskrivet årtal kan vara ett giltigt datum långt från dagens datum.
export function isMovableDay(value: string, today: string): boolean {
  if (!isValidDay(value) || !isValidDay(today)) return false;
  const { min, max } = moveBounds(today);
  return value >= min && value <= max;
}

// Flytta först vid klick eller när fältet lämnas, aldrig vid varje tangenttryck.
export function MoveEntry({
  title,
  day,
  onMove,
}: {
  title: string;
  day: string;
  onMove: (day: string) => Promise<boolean>;
}) {
  const [value, setValue] = useState(day);
  const [busy, setBusy] = useState(false);
  const [showError, setShowError] = useState(false);
  const errorId = useId();
  const today = toDateKey(new Date());
  const { min, max } = moveBounds(today);
  // Ref som hindrar dubbel flytt när blur och klick kommer i följd
  const lock = useRef(false);
  // Följ med när posten faktiskt har flyttats eller laddats om
  useEffect(() => {
    setValue(day);
    setShowError(false);
  }, [day]);

  async function commit() {
    if (lock.current || !value || value === day) return;
    if (!isMovableDay(value, today)) {
      setShowError(true);
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      await onMove(value);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm font-bold">
      <label className="flex flex-wrap items-center gap-2">
        Flytta till
        <input
          type="date"
          min={min}
          max={max}
          value={value}
          aria-label={`Flytta ${title} till datum`}
          aria-invalid={showError}
          aria-describedby={showError ? errorId : undefined}
          onChange={(event) => {
            setValue(event.target.value);
            setShowError(false);
          }}
          onBlur={() => void commit()}
          className="min-h-11 rounded-lg border border-border bg-surface px-2 text-ink"
        />
      </label>
      <Button
        variant="secondary"
        disabled={busy || !isMovableDay(value, today) || value === day}
        onClick={() => void commit()}
      >
        Flytta
      </Button>
      {showError && (
        <p id={errorId} role="alert" className="m-0 w-full text-status-expired">
          Välj ett datum inom ett år från idag.
        </p>
      )}
    </div>
  );
}
