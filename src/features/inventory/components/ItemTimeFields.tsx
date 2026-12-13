import { useEffect, useState } from 'react';
import { Button } from '../../../components/Button';
import { getChilledFoodAdvice } from '../../../lib/chilledFoodAdvice';
import { describeChilledAge, describeCookedAge, describeReminder, tomorrowReminderDate } from '../../../lib/itemTimes';
import type { ItemTimes, PlaceKind } from '../types';

function localMinute(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function DateTimeField({ label, value, now, shortcut, onChange }: {
  label: string;
  value?: string | null;
  now: Date;
  shortcut: string;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label>
        <span className="sk-field-label">{label}</span>
        <span className="sk-input focus-within:outline">
          <input
            type="datetime-local"
            className="min-h-14!"
            value={value ? localMinute(new Date(value)) : ''}
            max={localMinute(now)}
            onChange={(event) => {
              const time = event.target.value;
              const date = new Date(time);
              if (!time || Number.isFinite(date.getTime())) onChange(time ? date.toISOString() : null);
            }}
          />
        </span>
      </label>
      <Button
        variant="secondary"
        className="min-h-14! min-w-12 self-start"
        onClick={() => onChange(new Date().toISOString())}
      >
        {shortcut}
      </Button>
    </div>
  );
}

export function ItemTimeFields({ times, placeKind, itemName, returningToFridge, onChange }: {
  times: ItemTimes;
  placeKind?: PlaceKind;
  itemName?: string;
  returningToFridge: boolean;
  onChange: (change: ItemTimes) => void;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const { cooked_at, chilled_at, reminder_on } = times;
  const { advice, explanation } = getChilledFoodAdvice(placeKind, chilled_at ?? null, itemName);

  function changeTime(change: ItemTimes) {
    setNow(new Date());
    onChange(change);
  }

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="sk-title-2">Matens ålder</h2>
        <DateTimeField label="När lagades maten?" value={cooked_at} now={now} shortcut="Tillagad nu"
          onChange={(value) => changeTime({ cooked_at: value })} />
        <p className="sk-small">{describeCookedAge(cooked_at, now)}</p>
        {placeKind === 'fridge' && (
          <>
            <DateTimeField label="När ställdes maten in i kylen?" value={chilled_at} now={now} shortcut="Ställdes in nu"
              onChange={(value) => changeTime({ chilled_at: value })} />
            {returningToFridge && <p className="sk-small">Ange starten för den senaste perioden i kylen.</p>}
            <p className="sk-small">{describeChilledAge(chilled_at, now)}</p>
            {chilled_at && (
              <Button variant="secondary" className="min-h-14! min-w-12 self-start" onClick={() => changeTime({ chilled_at: null })}>
                Ange att kyltiden är okänd
              </Button>
            )}
          </>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="sk-title-2">Påminnelse</h2>
        {advice && (
          <p className="sk-small">
            {advice.conditions.cooling} och ställ den sedan i kyl vid cirka {advice.conditions.temperatureCelsius} °C.
            {' '}<a className="sk-text-link inline-flex min-h-14 min-w-12 items-center" href={advice.url} target="_blank" rel="noreferrer">{advice.source}</a>
          </p>
        )}
        <p className="sk-small">{explanation}</p>
        <label>
          <span className="sk-field-label">Vilken dag vill du bli påmind?</span>
          <span className="sk-input focus-within:outline">
            <input
              type="date"
              className="min-h-14!"
              value={reminder_on ?? ''}
              onChange={(event) => changeTime({ reminder_on: event.target.value || null })}
            />
          </span>
        </label>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            className="min-h-14! min-w-12"
            onClick={() => changeTime({ reminder_on: tomorrowReminderDate(new Date()) })}
          >
            Påminn mig i morgon
          </Button>
          {reminder_on && (
            <Button variant="secondary" className="min-h-14! min-w-12" onClick={() => changeTime({ reminder_on: null })}>
              Ta bort påminnelse
            </Button>
          )}
        </div>
        <p className="sk-small">{describeReminder(reminder_on, now)}</p>
      </section>
    </>
  );
}
