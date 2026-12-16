import { describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/supabase', () => ({ supabase: {} }));

import type { Item } from '../inventory/types';
import { buildRecipePrompt, DATE_CHECK_MESSAGE, EMPTY_PANTRY_MESSAGE, type PromptInput } from './promptExport';

const now = new Date('2026-06-10T10:00:00Z');
const places = [{ id: 'p1', name: 'Kylskåp', kind: 'fridge' as const }];
const base = {
  household_id: 'h', place_id: 'p1', category: 'dairy', qty_type: 'count', level: null, count: 2,
  amount: null, unit: null, expires_on: null, date_kind: null, barcode: null, image_url: null,
  nutrition: null, created_at: '', updated_at: '',
} as const;
const item = (over: Partial<Item>): Item => ({ ...base, id: 'x', name: 'Mjölk', ...over }) as Item;

function input(over: Partial<PromptInput> = {}): PromptInput {
  return {
    items: [item({ id: 'a', name: 'Mjölk', expires_on: '2026-06-20', date_kind: 'best_before' }),
      item({ id: 'b', name: 'Ägg', expires_on: '2026-06-12', date_kind: 'best_before' })],
    places,
    staples: [{ id: 's', household_id: 'h', name: 'Salt' }],
    profile: { allergies: ['nötter'], diets: ['vegetarisk'], dislikes: ['koriander'], tools: ['ugn'] },
    options: { category: 'lunch', portions: 2, count: 3, maxMissing: 1, healthLevel: 'healthy', useAll: true },
    now,
    ...over,
  };
}

describe('buildRecipePrompt', () => {
  it('shows choices, pantry, staples and profile', () => {
    const text = buildRecipePrompt(input());
    expect(text).toContain('Måltid: lunch');
    expect(text).toContain('Portioner: 2');
    expect(text).toContain('Antal förslag: 3');
    expect(text).toContain('Nyttighet: hälsosamt');
    expect(text).toContain('Högst 1 saknade varor per recept');
    expect(text).toContain('Salt');
    expect(text).toContain('Allergier: nötter');
    expect(text).toContain('Ogillar: koriander');
    expect(text.indexOf('Ägg')).toBeLessThan(text.indexOf('Mjölk'));
  });

  it('changes with options and profile', () => {
    const text = buildRecipePrompt(input({
      profile: { allergies: [], diets: [], dislikes: [], tools: [] },
      options: { category: 'dinner', portions: 4, count: 5, maxMissing: 0, healthLevel: 'indulgent', mustUse: ['Ägg'] },
    }));
    expect(text).toContain('Måltid: middag');
    expect(text).toContain('Portioner: 4');
    expect(text).toContain('Recepten ska använda dessa varor: Ägg');
    expect(text).toContain('Allergier: inga');
  });

  it('omits items that need date check', () => {
    const text = buildRecipePrompt(input({
      items: [item({ id: 'a', name: 'Mjölk' }),
        item({ id: 'c', name: 'Kyckling', category: 'meat', expires_on: '2026-06-01', date_kind: 'use_by' })],
    }));
    expect(text).toContain('Mjölk');
    expect(text).not.toContain('Kyckling');
  });

  it('throws on empty pantry', () => {
    expect(() => buildRecipePrompt(input({ items: [] }))).toThrow(EMPTY_PANTRY_MESSAGE);
  });

  it('throws when every item needs a date check', () => {
    expect(() => buildRecipePrompt(input({
      items: [item({ id: 'c', name: 'Kyckling', category: 'meat', expires_on: '2026-06-01', date_kind: 'use_by' })],
    }))).toThrow(DATE_CHECK_MESSAGE);
  });
});
