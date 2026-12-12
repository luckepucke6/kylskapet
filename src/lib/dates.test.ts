import { describe, expect, it } from 'vitest';
import { daysUntil, expiryStatus } from './dates';

describe('daysUntil', () => {
  const today = new Date(2026, 10, 30, 12);

  it('räknar idag som noll dagar, oberoende av klockslag', () => {
    expect(daysUntil('2026-11-30', today)).toBe(0);
  });

  it('räknar +3 och +4 kalenderdagar korrekt', () => {
    expect(daysUntil('2026-12-03', today)).toBe(3);
    expect(daysUntil('2026-12-04', today)).toBe(4);
  });

  it('räknar gårdagen som en dag passerad', () => {
    expect(daysUntil('2026-11-29', today)).toBe(-1);
  });

  it('räknar nästa kalenderdag rätt sent på kvällen lokal tid', () => {
    const lateTonight = new Date(2026, 10, 30, 23, 30);
    expect(daysUntil('2026-12-01', lateTonight)).toBe(1);
  });

  it('returnerar null för datum som saknas', () => {
    expect(daysUntil(null, today)).toBeNull();
    expect(expiryStatus(null, today)).toBeNull();
  });
});

describe('expiryStatus', () => {
  it('skiljer passerade, snart utgående och senare datum strax före midnatt', () => {
    const now = new Date(2026, 10, 30, 23, 59);

    expect(expiryStatus('2026-11-29', now)).toBe('expired');
    expect(expiryStatus('2026-11-30', now)).toBe('soon');
    expect(expiryStatus('2026-12-03', now)).toBe('soon');
    expect(expiryStatus('2026-12-04', now)).toBe('ok');
    expect(expiryStatus(null, now)).toBeNull();
  });

  it('flyttar gränserna när den lokala kalenderdagen ändras vid midnatt', () => {
    const now = new Date(2026, 11, 1, 0, 1);

    expect(expiryStatus('2026-11-30', now)).toBe('expired');
    expect(expiryStatus('2026-12-01', now)).toBe('soon');
    expect(expiryStatus('2026-12-04', now)).toBe('soon');
    expect(expiryStatus('2026-12-05', now)).toBe('ok');
  });
});
