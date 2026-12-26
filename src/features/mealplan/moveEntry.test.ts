import { describe, expect, it } from 'vitest';
import { isMovableDay, isValidDay } from './MoveEntry';

describe('isValidDay', () => {
  it('godtar bara kompletta, riktiga datum', () => {
    expect(isValidDay('2026-03-09')).toBe(true);
    expect(isValidDay('')).toBe(false);
    expect(isValidDay('2026-3-9')).toBe(false);
    expect(isValidDay('2026-02-30')).toBe(false);
  });
});

describe('isMovableDay', () => {
  const today = '2026-12-26';

  it('godtar datum inom ett år bakåt och framåt, gränserna inräknade', () => {
    for (const day of ['2025-12-26', '2027-12-26', '2026-12-27']) {
      expect(isMovableDay(day, today), day).toBe(true);
    }
  });

  it('nekar datum utanför ett år, halvskrivna årtal och ogiltiga datum', () => {
    for (const day of ['2025-12-25', '2027-12-27', '0002-12-23', '0202-12-23', '', '2026-02-30']) {
      expect(isMovableDay(day, today), day).toBe(false);
    }
  });

  it('räknar 28 februari som gräns när idag är skottdagen', () => {
    expect(isMovableDay('2027-02-28', '2028-02-29')).toBe(true);
    expect(isMovableDay('2029-02-28', '2028-02-29')).toBe(true);
    expect(isMovableDay('2027-02-27', '2028-02-29')).toBe(false);
    expect(isMovableDay('2029-03-01', '2028-02-29')).toBe(false);
  });
});
