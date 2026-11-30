export type ExpiryStatus = 'expired' | 'soon' | 'ok' | null;

type DateInput = string | Date | null | undefined;

function dateParts(value: Date): [number, number, number] {
  return [value.getFullYear(), value.getMonth(), value.getDate()];
}

function parseParts(value: DateInput): [number, number, number] | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : dateParts(value);
  }

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    const parts: [number, number, number] = [
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
    ];
    const parsed = new Date(parts[0], parts[1], parts[2]);
    if (
      parsed.getFullYear() !== parts[0] ||
      parsed.getMonth() !== parts[1] ||
      parsed.getDate() !== parts[2]
    ) {
      return null;
    }
    return parts;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : dateParts(parsed);
}

function dayNumber(parts: [number, number, number]): number {
  // Jämför kalenderdagar i stället för tidsstämplar för att undvika tidszonsfel.
  return Math.floor(Date.UTC(parts[0], parts[1], parts[2]) / 86_400_000);
}

export function daysUntil(date: DateInput, now: Date = new Date()): number | null {
  const targetParts = parseParts(date);
  const todayParts = parseParts(now);
  if (!targetParts || !todayParts) return null;
  return dayNumber(targetParts) - dayNumber(todayParts);
}

export function expiryStatus(date: DateInput, now: Date = new Date()): ExpiryStatus {
  const remainingDays = daysUntil(date, now);
  if (remainingDays === null) return null;
  if (remainingDays < 0) return 'expired';
  return remainingDays <= 3 ? 'soon' : 'ok';
}
