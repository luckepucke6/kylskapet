import { describe, expect, it } from 'vitest';
import { isValidDay } from './MoveEntry';

describe('isValidDay', () => {
  it('godtar bara kompletta, riktiga datum', () => {
    expect(isValidDay('2026-03-09')).toBe(true);
    expect(isValidDay('')).toBe(false);
    expect(isValidDay('2026-3-9')).toBe(false);
    expect(isValidDay('2026-02-30')).toBe(false);
  });
});
