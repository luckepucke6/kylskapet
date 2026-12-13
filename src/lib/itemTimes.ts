import type { ItemTimes } from '../features/inventory/types';
import { stockholmCalendarDay } from './dateRules';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const timestampFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  dateStyle: 'short',
  timeStyle: 'medium',
});

export function hasItemTimes({ cooked_at, chilled_at, reminder_on }: ItemTimes): boolean {
  return Boolean(cooked_at || chilled_at || reminder_on);
}

export function formatItemTimestamp(timestamp: string): string {
  return timestampFormat.format(new Date(timestamp));
}

function describeAge(timestamp: string | null | undefined, now: Date) {
  if (!timestamp) return null;
  const start = new Date(timestamp);
  const elapsed = now.getTime() - start.getTime();
  const today = stockholmCalendarDay(now);
  const startDay = stockholmCalendarDay(start);
  if (today === null || startDay === null || elapsed < 0) return null;

  const day = today - startDay;
  const date = day === 0 ? 'idag' : day === 1 ? 'igår' : formatItemTimestamp(timestamp);
  const hours = Math.floor(elapsed / HOUR_MS);
  const duration = hours < 1 ? 'mindre än en timme' : hours === 1 ? '1 timme' : `${hours} timmar`;
  return `${date} · ${duration}`;
}

export function describeCookedAge(cookedAt: string | null | undefined, now: Date): string {
  const age = describeAge(cookedAt, now);
  return age ? `Tillagad ${age}` : 'Tillagningstid okänd';
}

export function describeChilledAge(chilledAt: string | null | undefined, now: Date): string {
  const age = describeAge(chilledAt, now);
  return age ? `I kylen sedan ${age}` : 'Kyltid okänd';
}

export function describeReminder(reminderOn: string | null | undefined, now: Date): string {
  const reminder = stockholmCalendarDay(reminderOn);
  const today = stockholmCalendarDay(now);
  if (reminder === null || today === null) return 'Ingen påminnelse';

  const days = reminder - today;
  if (days < 0) return `Påminnelsen har passerat · ${reminderOn}`;
  if (days === 0) return 'Påminnelse idag';
  return days === 1 ? 'Påminnelse i morgon · 1 dag kvar' : `Påminnelse ${reminderOn} · ${days} dagar kvar`;
}

export function tomorrowReminderDate(now: Date): string {
  const today = stockholmCalendarDay(now);
  return today === null ? '' : new Date((today + 1) * DAY_MS).toISOString().slice(0, 10);
}
