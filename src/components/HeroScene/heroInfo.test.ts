import { describe, expect, it } from 'vitest';
import { heroInfo } from '../../illustrations/hero';

describe('heroInfo', () => {
  it.each([
    [4, 'night'],
    [5, 'morning'],
    [9, 'morning'],
    [10, 'day'],
    [16, 'day'],
    [17, 'evening'],
    [20, 'evening'],
    [21, 'night'],
  ] as const)('uses the %s-hour boundary as %s', (hour, time) => {
    expect(heroInfo(new Date(2026, 6, 1, hour)).time).toBe(time);
  });

  it.each([
    [0, 'winter'],
    [1, 'winter'],
    [2, 'spring'],
    [4, 'spring'],
    [5, 'summer'],
    [7, 'summer'],
    [8, 'autumn'],
    [10, 'autumn'],
    [11, 'winter'],
  ] as const)('maps month %s to %s', (month, season) => {
    expect(heroInfo(new Date(2026, month, 15, 12)).season).toBe(season);
  });

  it.each([
    [5, 'God morgon', false],
    [10, 'Hej', false],
    [17, 'God kväll', false],
    [21, 'God natt', true],
  ] as const)('returns the greeting and dark state for hour %s', (hour, greeting, dark) => {
    expect(heroInfo(new Date(2026, 6, 1, hour))).toMatchObject({ greeting, dark });
  });
});
