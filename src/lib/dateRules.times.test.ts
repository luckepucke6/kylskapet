import { describe, expect, it } from 'vitest';
import { validateItemTimes } from './dateRules';

// Fast "nu": 12 dec 2026 kl 12 svensk tid
const NOW = new Date('2026-12-12T11:00:00Z');

describe('validateItemTimes', () => {
  it('godtar tomma och utelämnade tider', () => {
    expect(validateItemTimes({}, NOW)).toBeNull();
    expect(validateItemTimes({ cooked_at: null, chilled_at: null, reminder_on: null }, NOW)).toBeNull();
  });

  it('godtar okänd kyltid när tillagningstid finns', () => {
    expect(validateItemTimes({ cooked_at: '2026-12-12T08:00:00Z', chilled_at: null }, NOW)).toBeNull();
  });

  it('avvisar kyltid före tillagningstid men godtar lika och senare', () => {
    expect(validateItemTimes({ cooked_at: '2026-12-12T08:00:00Z', chilled_at: '2026-12-12T07:59:00Z' }, NOW)).toMatch(/Kyltiden/);
    expect(validateItemTimes({ cooked_at: '2026-12-12T08:00:00Z', chilled_at: '2026-12-12T08:00:00Z' }, NOW)).toBeNull();
    expect(validateItemTimes({ cooked_at: '2026-12-12T08:00:00Z', chilled_at: '2026-12-12T09:00:00Z' }, NOW)).toBeNull();
  });

  it('avvisar tillagningstid i framtiden', () => {
    expect(validateItemTimes({ cooked_at: '2026-12-12T11:00:01Z' }, NOW)).toMatch(/framtiden/);
    expect(validateItemTimes({ cooked_at: '2026-12-12T11:00:00Z' }, NOW)).toBeNull();
  });

  it('avvisar tid utan tidszon eller ogiltig', () => {
    expect(validateItemTimes({ cooked_at: '2026-12-12T08:00:00' }, NOW)).not.toBeNull();
    expect(validateItemTimes({ chilled_at: 'inte en tid' }, NOW)).not.toBeNull();
    expect(validateItemTimes({ reminder_on: '2026-13-40' }, NOW)).not.toBeNull();
  });

  it('avvisar påminnelse före tillagningsdagen men godtar samma dag', () => {
    const cooked_at = '2026-12-10T12:00:00Z';
    expect(validateItemTimes({ cooked_at, reminder_on: '2026-12-09' }, NOW)).toMatch(/Påminnelsedagen/);
    expect(validateItemTimes({ cooked_at, reminder_on: '2026-12-10' }, NOW)).toBeNull();
    expect(validateItemTimes({ cooked_at, reminder_on: '2026-12-11' }, NOW)).toBeNull();
  });

  it('använder svensk kalenderdag över midnatt i sommartid', () => {
    // 22:30Z = 00:30 den 1 juli i Sverige (CEST)
    const cooked_at = '2026-06-30T22:30:00Z';
    const now = new Date('2026-07-05T10:00:00Z');
    expect(validateItemTimes({ cooked_at, reminder_on: '2026-06-30' }, now)).toMatch(/Påminnelsedagen/);
    expect(validateItemTimes({ cooked_at, reminder_on: '2026-07-01' }, now)).toBeNull();
  });

  it('använder svensk kalenderdag i vintertid', () => {
    // 23:30Z = 00:30 den 2 jan i Sverige (CET)
    const cooked_at = '2026-01-01T23:30:00Z';
    const now = new Date('2026-01-05T10:00:00Z');
    expect(validateItemTimes({ cooked_at, reminder_on: '2026-01-01' }, now)).toMatch(/Påminnelsedagen/);
    expect(validateItemTimes({ cooked_at, reminder_on: '2026-01-02' }, now)).toBeNull();
  });

  it('godtar tidszonsoffset', () => {
    expect(validateItemTimes({ cooked_at: '2026-07-01T00:30:00+02:00', reminder_on: '2026-07-01' }, new Date('2026-07-05T10:00:00Z'))).toBeNull();
  });
});
