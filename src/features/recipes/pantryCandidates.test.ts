import { describe, expect, it } from 'vitest';
import type { Item, Staple } from '../inventory/types';
import { pantryCandidates, summarizeCandidates } from './pantryCandidates';

// Fast tid så att datumen inte beror på körningsdagen (2026-06-10 i Stockholm).
const NOW = new Date('2026-06-10T10:00:00Z');
const TODAY = '2026-06-10';
const TOMORROW = '2026-06-11';
const IN_3_DAYS = '2026-06-13';
const YESTERDAY = '2026-06-09';

// Hjälpare för att bygga testvaror med standardvärden som kan skrivas över vid behov.
const makeItem = (id: string, name: string, overrides: Partial<Item> = {}): Item => ({
  id,
  household_id: 'household-1',
  place_id: 'fridge',
  name,
  category: 'other',
  qty_type: 'level',
  level: 2,
  count: null,
  amount: null,
  unit: null,
  expires_on: null,
  barcode: null,
  image_url: null,
  nutrition: null,
  created_at: '',
  updated_at: '',
  ...overrides,
});

const makeStaple = (name: string): Staple => ({
  id: `staple-${name}`,
  household_id: 'household-1',
  name,
});

const ids = (name: string, items: Item[], staples: Staple[] = []) =>
  pantryCandidates(name, items, staples, NOW).map((candidate) => candidate.item.id);

describe('pantryCandidates', () => {
  it('sorterar närmast datum först, även när den med närmast datum har mest kvar', () => {
    const full = makeItem('a', 'Mjölk', { level: 3, expires_on: TOMORROW });
    const quarter = makeItem('b', 'Mjölk', { level: 1, expires_on: IN_3_DAYS });

    const result = pantryCandidates('Mjölk', [quarter, full], [], NOW);

    expect(result.map((c) => c.item.id)).toEqual(['a', 'b']);
    expect(result[0]).toMatchObject({ dateStatus: 'upcoming', needsReview: false, reason: 'Närmast datum' });
  });

  it('ger minst kvar först vid samma datum och samma enhet', () => {
    const full = makeItem('a', 'Mjölk', { level: 3, expires_on: TOMORROW });
    const quarter = makeItem('b', 'Mjölk', { level: 1, expires_on: TOMORROW });

    const result = pantryCandidates('Mjölk', [full, quarter], [], NOW);

    expect(result.map((c) => c.item.id)).toEqual(['b', 'a']);
    expect(result[0].reason).toBe('Minst kvar');
    expect(result[1].reason).toBe('Närmast datum');
  });

  it('jämför inte mängd mellan olika enheter, då avgör stabilt id', () => {
    const grams = makeItem('a', 'Mjölk', { qty_type: 'weight', amount: 500, unit: 'g', expires_on: TOMORROW });
    const millilitres = makeItem('b', 'Mjölk', { qty_type: 'weight', amount: 100, unit: 'ml', expires_on: TOMORROW });
    expect(ids('Mjölk', [millilitres, grams])).toEqual(['a', 'b']);

    const level = makeItem('a', 'Mjölk', { qty_type: 'level', level: 3, expires_on: TOMORROW });
    const count = makeItem('b', 'Mjölk', { qty_type: 'count', level: null, count: 1, expires_on: TOMORROW });
    const result = pantryCandidates('Mjölk', [count, level], [], NOW);
    expect(result.map((c) => c.item.id)).toEqual(['a', 'b']);
    // Ingen jämförelse betyder ingen "Minst kvar".
    expect(result.every((c) => c.reason !== 'Minst kvar')).toBe(true);
  });

  it('lägger odaterad efter daterad', () => {
    const undated = makeItem('a', 'Mjölk');
    const dated = makeItem('b', 'Mjölk', { expires_on: IN_3_DAYS });

    const result = pantryCandidates('Mjölk', [undated, dated], [], NOW);

    expect(result.map((c) => c.item.id)).toEqual(['b', 'a']);
    expect(result[1]).toMatchObject({ dateStatus: 'undated', reason: 'Inget datum', needsReview: false });
  });

  it('behandlar okänt eller ogiltigt datum som odaterat', () => {
    const invalid = makeItem('a', 'Mjölk', { expires_on: '2026-13-45', date_kind: 'best_before' });
    const garbage = makeItem('b', 'Mjölk', { expires_on: 'inte ett datum' });

    const result = pantryCandidates('Mjölk', [invalid, garbage], [], NOW);

    expect(result.map((c) => c.dateStatus)).toEqual(['undated', 'undated']);
  });

  it('utesluter tomma rader', () => {
    const empty = makeItem('a', 'Mjölk', { qty_type: 'weight', amount: 0, unit: 'g' });
    const full = makeItem('b', 'Mjölk');

    expect(ids('Mjölk', [empty, full])).toEqual(['b']);
  });

  it('utesluter torkad basilika för färsk och tvärtom', () => {
    const dried = makeItem('a', 'Torkad basilika');
    const fresh = makeItem('b', 'Färsk basilika');

    expect(ids('färsk basilika', [dried, fresh])).toEqual(['b']);
    expect(ids('torkad basilika', [dried, fresh])).toEqual(['a']);
  });

  it('kräver att huvudordet matchar namnet eller ett alternativt sökord', () => {
    const coriander = makeItem('coriander', 'Färsk koriander');
    const basil = makeItem('basil', 'Basilika');
    const alias = { ...makeItem('alias', 'Örter i kruka'), search_terms: ['Basilika'] };
    const unrelatedAlias = { ...makeItem('unrelated', 'Persilja'), search_terms: ['Färsk koriander'] };

    expect(ids('färsk basilika', [coriander, unrelatedAlias, alias, basil])).toEqual(['basil', 'alias']);
    expect(ids('hackad basilika', [makeItem('onion', 'Hackad lök')])).toEqual([]);
    expect(ids('rökt skinka', [makeItem('salmon', 'Rökt lax')])).toEqual([]);
    expect(ids('färsk basilika', [basil], [makeStaple('Färsk koriander')])).toEqual(['basil']);
  });

  it('behåller form på bara ena sidan och markerar den som ej bekräftad', () => {
    const dried = makeItem('a', 'Torkad basilika');

    const fromPlain = pantryCandidates('basilika', [dried], [], NOW);
    expect(fromPlain).toHaveLength(1);
    expect(fromPlain[0].reason).toContain('ej bekräftad');

    const plain = makeItem('b', 'Basilika');
    const fromDried = pantryCandidates('torkad basilika', [plain], [], NOW);
    expect(fromDried).toHaveLength(1);
    expect(fromDried[0].reason).toContain('ej bekräftad');
  });

  it('utesluter use_by som passerat men tar med use_by som går ut idag', () => {
    const expired = makeItem('a', 'Mjölk', { expires_on: YESTERDAY, date_kind: 'use_by' });
    const today = makeItem('b', 'Mjölk', { expires_on: TODAY, date_kind: 'use_by' });

    expect(ids('Mjölk', [expired, today])).toEqual(['b']);
  });

  it('lägger passerad best_before sist med needsReview', () => {
    const expired = makeItem('a', 'Mjölk', { expires_on: YESTERDAY, date_kind: 'best_before' });
    const undated = makeItem('b', 'Mjölk');
    const upcoming = makeItem('c', 'Mjölk', { expires_on: IN_3_DAYS, date_kind: 'best_before' });

    const result = pantryCandidates('Mjölk', [expired, undated, upcoming], [], NOW);

    expect(result.map((c) => c.item.id)).toEqual(['c', 'b', 'a']);
    expect(result[0].reason).toBe('Närmast bäst före');
    expect(result[2]).toMatchObject({
      dateStatus: 'expired_best_before',
      needsReview: true,
      reason: 'Bäst före passerat, bedöm själv',
    });
  });

  it('ger tom lista för grundvaror', () => {
    expect(ids('Mjölk', [makeItem('a', 'Mjölk')], [makeStaple('mjölk')])).toEqual([]);
  });

  it('ger tom lista när ingen vara matchar', () => {
    expect(ids('Smör', [makeItem('a', 'Mjölk')])).toEqual([]);
    expect(ids('Mjölk', [])).toEqual([]);
  });
});

describe('summarizeCandidates', () => {
  it('ger tom text utan kandidater', () => {
    expect(summarizeCandidates([])).toBe('');
  });

  it('skriver en förpackning i singular', () => {
    const result = pantryCandidates('Mjölk', [makeItem('a', 'Mjölk')], [], NOW);
    expect(summarizeCandidates(result)).toBe('Mjölk · 1 förpackning');
  });

  it('skriver två förpackningar i plural', () => {
    const result = pantryCandidates('Mjölk', [makeItem('a', 'Mjölk'), makeItem('b', 'Mjölk')], [], NOW);
    expect(summarizeCandidates(result)).toBe('Mjölk · 2 förpackningar');
  });
});
