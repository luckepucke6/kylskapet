import { beforeEach, describe, expect, it, vi } from 'vitest';

const { maybeSingle, eq, select, from, upsert } = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const upsert = vi.fn();
  const from = vi.fn(() => ({ select, upsert }));
  return { maybeSingle, eq, select, from, upsert };
});

vi.mock('../../lib/supabase', () => ({
  supabase: { from },
}));

import { fetchSettings, normalizeList, saveSettings } from './api';
import { EMPTY_SETTINGS } from './types';

describe('normalizeList', () => {
  it('trimmar blanksteg och tar bort tomma samt ogiltiga värden', () => {
    const input = ['  mjölk  ', '', '   ', '\tgluten\n', 42 as unknown as string];
    expect(normalizeList(input)).toEqual(['mjölk', 'gluten']);
  });

  it('deduplicerar skiftlägesokänsligt och behåller första förekomsten', () => {
    expect(normalizeList(['Mjölk', 'mjölk', 'MJÖLK', '  mjölk ', 'Gluten', 'gluten'])).toEqual([
      'Mjölk',
      'Gluten',
    ]);
  });

  it('kapar varje post till högst 60 tecken och trimmar efter kapning', () => {
    const longValue = 'a'.repeat(80);
    const spaceAtCut = 'b'.repeat(58) + '   ' + 'c'.repeat(10);

    const result = normalizeList([longValue, spaceAtCut]);
    expect(result[0]).toHaveLength(60);
    expect(result[0]).toBe('a'.repeat(60));
    expect(result[1]).toBe('b'.repeat(58));
  });

  it('deduplicerar även när två poster blir lika efter trim och kapning till 60 tecken', () => {
    const first = 'X'.repeat(60) + '1';
    const second = 'x'.repeat(60) + '2';
    expect(normalizeList([first, second])).toEqual(['X'.repeat(60)]);
  });

  it('begränsar listan till högst 30 poster efter filtrering och deduplicering', () => {
    const input = [
      '',
      'Vara 1',
      'vara 1',
      ...Array.from({ length: 40 }, (_, i) => `Vara ${i + 2}`),
    ];

    const result = normalizeList(input);
    expect(result).toHaveLength(30);
    expect(result[0]).toBe('Vara 1');
    expect(result[29]).toBe('Vara 30');
  });
});

describe('fetchSettings och saveSettings', () => {
  beforeEach(() => {
    from.mockClear();
    select.mockClear();
    eq.mockClear();
    maybeSingle.mockReset();
    upsert.mockReset();
  });

  it('returnerar tomma inställningar när ingen rad finns i databasen', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });

    await expect(fetchSettings('hh-1')).resolves.toEqual(EMPTY_SETTINGS);
    expect(from).toHaveBeenCalledWith('household_settings');
    expect(eq).toHaveBeenCalledWith('household_id', 'hh-1');
  });

  it('normaliserar alla listor vid saveSettings och skickar dem till upsert', async () => {
    upsert.mockResolvedValue({ error: null });

    const saved = await saveSettings('hh-1', {
      allergies: [' Mjölk ', 'mjölk'],
      diets: ['Vegetarisk', ''],
      dislikes: ['  selleri  '],
      tools: ['Ugn', 'ugn'],
    });

    expect(saved).toEqual({
      allergies: ['Mjölk'],
      diets: ['Vegetarisk'],
      dislikes: ['selleri'],
      tools: ['Ugn'],
    });
    expect(upsert).toHaveBeenCalledWith(
      { household_id: 'hh-1', ...saved },
      { onConflict: 'household_id' },
    );
  });

  it('kastar fel i stället för att tyst kapa fler än 30 poster', async () => {
    const many = Array.from({ length: 31 }, (_, i) => `Vara ${i}`);
    await expect(saveSettings('hh-1', { ...EMPTY_SETTINGS, allergies: many })).rejects.toThrow('Högst 30 poster');
    expect(upsert).not.toHaveBeenCalled();
  });
});
