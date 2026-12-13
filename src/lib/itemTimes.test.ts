import { describe, expect, it } from 'vitest';
import { describeChilledAge, describeCookedAge, describeReminder, formatItemTimestamp, hasItemTimes, tomorrowReminderDate } from './itemTimes';

const now = new Date('2026-12-13T12:00:00Z'); // 13:00 i Stockholm

describe('itemTimes', () => {
  it('hasItemTimes', () => {
    expect(hasItemTimes({})).toBe(false);
    expect(hasItemTimes({ cooked_at: null, chilled_at: null, reminder_on: null })).toBe(false);
    expect(hasItemTimes({ reminder_on: '2026-12-14' })).toBe(true);
    expect(hasItemTimes({ chilled_at: '2026-12-13T10:00:00Z' })).toBe(true);
  });

  it('formatItemTimestamp använder Stockholmstid', () => {
    expect(formatItemTimestamp('2026-12-13T12:00:00Z')).toContain('13:00');
    expect(formatItemTimestamp('2026-07-01T12:00:00Z')).toContain('14:00');
  });

  it('okända tider', () => {
    expect(describeChilledAge(null, now)).toBe('Kyltid okänd');
    expect(describeChilledAge(undefined, now)).toBe('Kyltid okänd');
    expect(describeCookedAge(null, now)).toBe('Tillagningstid okänd');
    expect(describeReminder(null, now)).toBe('Ingen påminnelse');
  });

  it('igår med timmar', () => {
    expect(describeChilledAge('2026-12-12T18:00:00Z', now)).toBe('I kylen sedan igår · 18 timmar');
    expect(describeCookedAge('2026-12-12T18:00:00Z', now)).toBe('Tillagad igår · 18 timmar');
  });

  it('idag och timmar/minuter', () => {
    expect(describeChilledAge('2026-12-13T11:30:00Z', now)).toBe('I kylen sedan idag · mindre än en timme');
    expect(describeChilledAge('2026-12-13T10:30:00Z', now)).toBe('I kylen sedan idag · 1 timme');
  });

  it('äldre än igår visar datum; framtida tid blir okänd', () => {
    expect(describeChilledAge('2026-12-10T12:00:00Z', now)).toContain('2026-12-10');
    expect(describeChilledAge('2026-12-14T12:00:00Z', now)).toBe('Kyltid okänd');
  });

  it('två matlådor ger olika åldrar', () => {
    expect(describeChilledAge('2026-12-13T09:00:00Z', now)).not.toBe(describeChilledAge('2026-12-12T09:00:00Z', now));
  });

  it('påminnelse: passerad, idag, i morgon, senare', () => {
    expect(describeReminder('2026-12-12', now)).toBe('Påminnelsen har passerat · 2026-12-12');
    expect(describeReminder('2026-12-13', now)).toBe('Påminnelse idag');
    expect(describeReminder('2026-12-14', now)).toBe('Påminnelse i morgon · 1 dag kvar');
    expect(describeReminder('2026-12-16', now)).toBe('Påminnelse 2026-12-16 · 3 dagar kvar');
    expect(describeReminder('skräp', now)).toBe('Ingen påminnelse');
  });

  it('tomorrowReminderDate', () => {
    expect(tomorrowReminderDate(now)).toBe('2026-12-14');
    expect(tomorrowReminderDate(new Date('2026-12-31T22:30:00Z'))).toBe('2027-01-01'); // 23:30 i Stockholm
  });

  describe('sommartid', () => {
    it('dygnsgräns följer Stockholm vid vårens omställning', () => {
      // 2026-03-29 02:00 CET -> 03:00 CEST
      const n = new Date('2026-03-29T10:00:00Z');
      // 23:30 CET lördag = igår, 00:30 CEST söndag = idag
      expect(describeChilledAge('2026-03-28T22:30:00Z', n)).toContain('igår');
      expect(describeChilledAge('2026-03-28T23:30:00Z', n)).toContain('idag');
    });
    it('timmar är verkligt förflutna timmar över omställningen', () => {
      const start = '2026-03-28T20:00:00Z'; // 21:00 CET
      const n = new Date('2026-03-29T08:00:00Z'); // 10:00 CEST
      expect(describeChilledAge(start, n)).toContain('12 timmar');
    });
    it('tomorrowReminderDate vid omställning', () => {
      expect(tomorrowReminderDate(new Date('2026-03-28T12:00:00Z'))).toBe('2026-03-29');
      expect(tomorrowReminderDate(new Date('2026-10-24T12:00:00Z'))).toBe('2026-10-25');
    });
  });
});
