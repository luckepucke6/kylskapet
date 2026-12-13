import { dateKindLabel, type DateKind, type ItemTimes, type PlaceKind } from '../features/inventory/types';

export interface DateAssessmentInput {
  name?: string | null;
  category?: string | null;
  placeKind?: PlaceKind | null;
  storage?: PlaceKind | null;
  expiresOn?: string | Date | null;
  dateKind?: DateKind | null;
  now?: Date;
}

export type DateLevel = 'none' | 'quiet' | 'notice' | 'warn' | 'check' | 'expired_use_by';

export interface DateAssessment {
  level: DateLevel;
  term: string;
  label: string;
  daysLeft: number | null;
  includeInEatSoon: boolean;
  excludeFromSuggestions: boolean;
  explanation: string;
}

const DAY_MS = 86_400_000;
const stockholmDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const stockholmHour = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Stockholm',
  hour: '2-digit',
  hourCycle: 'h23',
});
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const zonedTime = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.(\d{1,6}))?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

export function stockholmCalendarDay(value: string | Date | null | undefined): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && dateOnly.test(value)) {
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value
      ? timestamp / DAY_MS
      : null;
  }
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return null;
  const [year, month, day] = stockholmDate.format(instant).split('-').map(Number);
  const midnight = new Date(0).setUTCFullYear(year, month - 1, day);
  return Number.isFinite(midnight) ? midnight / DAY_MS : null;
}

function parseItemTime(value: string) {
  const match = zonedTime.exec(value);
  if (!match || stockholmCalendarDay(match[1]) === null) return null;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return null;
  // PostgreSQL kan returnera mikrosekunder som Date avrundar ned till millisekunder.
  const microseconds = Number((match[2] ?? '').padEnd(6, '0').slice(3));
  return { milliseconds, microseconds };
}

export function validateItemTimes({ cooked_at, chilled_at, reminder_on }: ItemTimes, now: Date): string | null {
  const cooked = cooked_at == null ? null : parseItemTime(cooked_at);
  const chilled = chilled_at == null ? null : parseItemTime(chilled_at);
  const reminder = reminder_on != null && dateOnly.test(reminder_on) ? stockholmCalendarDay(reminder_on) : null;

  if (cooked_at != null && !cooked) return 'Ange en giltig tillagningstid med tidszon.';
  if (chilled_at != null && !chilled) return 'Ange en giltig kyltid med tidszon.';
  if (reminder_on != null && reminder === null) return 'Ange en giltig påminnelsedag.';

  if (cooked && chilled && (
    chilled.milliseconds < cooked.milliseconds
    || (chilled.milliseconds === cooked.milliseconds && chilled.microseconds < cooked.microseconds)
  )) {
    return 'Kyltiden får inte vara före tillagningstiden.';
  }
  const nowMilliseconds = now.getTime();
  if (cooked && (
    cooked.milliseconds > nowMilliseconds
    || (cooked.milliseconds === nowMilliseconds && cooked.microseconds > 0)
  )) {
    return 'Tillagningstiden får inte ligga i framtiden.';
  }
  const cookedDay = cooked ? stockholmCalendarDay(new Date(cooked.milliseconds)) : null;
  if (reminder !== null && cookedDay !== null && reminder < cookedDay) {
    return 'Påminnelsedagen får inte vara före tillagningsdagen.';
  }
  return null;
}

export function nextStockholmMidnight(now: Date): Date {
  const today = stockholmCalendarDay(now);
  if (today === null) return new Date(NaN);
  const utcMidnight = new Date((today + 1) * DAY_MS);
  return new Date(utcMidnight.getTime() - Number(stockholmHour.format(utcMidnight)) * 3_600_000);
}

const milkPowderName = /^(?:mjölkpulver|torrmjölk)$/u;
const dryName = /^(?:(?:tomat)?ketchup|\p{L}*mjöl|\p{L}*gryn|\p{L}*buljong(?:tärningar?|pulver)?|pasta|ris)$/u;
// Matcha styckdetaljer i singular och plural utan att fånga kycklingbuljong.
const rawChickenName = /^kyckling(?:filé(?:er)?|bröst|lår(?:filé(?:er)?)?|innerfilé(?:er)?|ben|vinge|vingar|klubba|klubbor|färs)?$/u;
const rawMeatName = /^(?:(?:nöt|fläsk|lamm|kalv|vilt|gris)?kött|(?:nöt|bland|fläsk|lamm|kalv|vilt|taco)?färs|köttfärs|fläskfilé|ytterfilé|oxfilé|entrecôte|kotlett(?:er)?|lövbiff|ryggbiff|råbiff|fläskkarré|grytbitar)$/u;
const preparedMeatName = /^(?:grillad|stekt|kokt|tillagad|rökt|färdiglagad)\p{L}*$/u;
const dairyName = /^(?:mjölk|(?:lätt|mellan|standard|hel)mjölk|ost|hårdost|mjukost|färskost|rivenost|prästost|hushållsost|cheddar|mozzarella|fetaost|parmesan|halloumi)$/u;

function productType(name: string | null | undefined, category: string | null | undefined) {
  const words: string[] = name?.normalize('NFC').toLocaleLowerCase('sv-SE').match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.some((word) => milkPowderName.test(word))) return 'milk_powder';
  if (words.some((word) => dryName.test(word))) return 'dry';
  const rawMeat = words.some((word) => rawChickenName.test(word) || rawMeatName.test(word))
    || (category === 'meat' && words.includes('rå'));
  if (rawMeat && !words.some((word) => preparedMeatName.test(word))) {
    return 'raw_meat';
  }
  if (words.some((word) => dairyName.test(word))) return 'chilled_dairy';
  if (category === 'dry' || category === 'spice') return 'dry';
  if (category === 'dairy') return 'chilled_dairy';
  return 'unknown';
}

function relativeDate(days: number): string {
  if (days === 0) return 'idag';
  if (days === -1) return 'igår';
  if (days > 0) return `om ${days} ${days === 1 ? 'dag' : 'dagar'}`;
  return `för ${-days} dagar sedan`;
}

export function assessDate({
  name,
  category,
  placeKind,
  storage,
  expiresOn,
  dateKind,
  now = new Date(),
}: DateAssessmentInput): DateAssessment {
  const targetDay = stockholmCalendarDay(expiresOn);
  const today = stockholmCalendarDay(now);
  const daysLeft = targetDay === null || today === null ? null : targetDay - today;
  const term = dateKindLabel(dateKind);
  const startsSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;
  const label = daysLeft === null ? '' : `${term} ${relativeDate(daysLeft)}`;
  const base = { term, label, daysLeft, includeInEatSoon: false, excludeFromSuggestions: false };

  if (dateKind === 'use_by') {
    if (targetDay === null || daysLeft === null) {
      return {
        ...base, level: 'check', label: 'Kontrollera märkningen', excludeFromSuggestions: true,
        explanation: 'Kontrollera vilket datum som står vid sista förbrukningsdag.',
      };
    }
    if (daysLeft < 0) {
      return {
        ...base, level: 'expired_use_by', label: 'Sista förbrukningsdag passerad', excludeFromSuggestions: true,
        explanation: label,
      };
    }
    return {
      ...base, level: startsSoon ? 'warn' : 'quiet', includeInEatSoon: startsSoon,
      label: startsSoon ? label : `${term} ${stockholmDate.format(new Date(targetDay * DAY_MS))}`,
      explanation: 'Datumet är märkt som sista förbrukningsdag.',
    };
  }

  const place = placeKind ?? storage;
  const product = productType(name, category);
  if (place === 'fridge' && product === 'raw_meat' && dateKind == null) {
    return {
      ...base, level: 'check', label: 'Kontrollera märkningen', excludeFromSuggestions: true,
      explanation: 'Kontrollera förpackningens datummärkning innan varan används.',
    };
  }

  if (daysLeft === null) {
    return { ...base, level: 'none', explanation: '' };
  }
  if (dateKind === 'best_before' && (product === 'dry' || product === 'milk_powder')
    && (place === 'pantry' || place === 'spice')) {
    return { ...base, level: 'quiet', explanation: 'Bäst före visas som en kvalitetspåminnelse för torrvaror.' };
  }
  if (product === 'milk_powder' && place === 'fridge') {
    return { ...base, level: 'quiet', explanation: '' };
  }
  if (dateKind === 'best_before' && product === 'chilled_dairy' && place === 'fridge') {
    return {
      ...base, level: startsSoon || daysLeft < 0 ? 'notice' : 'quiet', includeInEatSoon: startsSoon,
      explanation: 'Bäst före gäller varans kvalitet.',
    };
  }

  return {
    ...base, level: 'check', label: 'Kontrollera märkningen',
    explanation: 'Kontrollera datum och märkning på förpackningen.',
  };
}
