import { describe, expect, it } from 'vitest';
import { formatDateSv, getISOWeekNumber, getWeekDays, getVisibleMeals, toDateKey } from './week';

describe('week helpers', () => {
  it('returns Monday to Sunday for a date in the middle of the week', () => {
    const days = getWeekDays(new Date(2025, 0, 8));
    expect(days.map(toDateKey)).toEqual([
      '2025-01-06',
      '2025-01-07',
      '2025-01-08',
      '2025-01-09',
      '2025-01-10',
      '2025-01-11',
      '2025-01-12',
    ]);
  });

  it('uses ISO week numbering around a year boundary', () => {
    expect(getISOWeekNumber(new Date(2024, 11, 30))).toBe(1);
    expect(getISOWeekNumber(new Date(2025, 0, 5))).toBe(1);
    expect(getISOWeekNumber(new Date(2025, 0, 6))).toBe(2);
  });

  it('formats Swedish dates and returns selected meals in display order', () => {
    expect(formatDateSv(new Date(2025, 4, 5))).toContain('måndag');
    expect(getVisibleMeals(['snack', 'dinner', 'breakfast'])).toEqual(['breakfast', 'dinner', 'snack']);
    expect(getVisibleMeals([])).toEqual([]);
  });
});
