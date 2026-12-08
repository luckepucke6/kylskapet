import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';

// Giltigt datum på formen ÅÅÅÅ-MM-DD
export function isValidDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Datumfält för att flytta en post. Flytten sker först vid "Flytta"-klick eller när fältet lämnas
// med ett giltigt, ändrat datum, aldrig vid varje tangenttryck.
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
  // Ref som hindrar dubbel flytt när blur och klick kommer i följd
  const lock = useRef(false);
  // Följ med när posten faktiskt har flyttats eller laddats om
  useEffect(() => { setValue(day); }, [day]);

  async function commit() {
    if (lock.current || !isValidDay(value) || value === day) return;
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
          value={value}
          aria-label={`Flytta ${title} till datum`}
          onChange={(event) => setValue(event.target.value)}
          onBlur={() => void commit()}
          className="min-h-11 rounded-lg border border-border bg-surface px-2 text-ink"
        />
      </label>
      <Button
        variant="secondary"
        disabled={busy || !isValidDay(value) || value === day}
        onClick={() => void commit()}
      >
        Flytta
      </Button>
    </div>
  );
}
