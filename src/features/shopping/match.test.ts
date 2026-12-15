import { describe, expect, it } from 'vitest';
import { isAvailable } from '../inventory/availability';
import type { Staple } from '../inventory/types';
import {
  isGroupLow,
  lowStockSuggestions,
  matchPantry,
  matchShoppingItems,
  restockAfterDeletion,
  searchItems,
  shouldAskRestock,
  suggestRestock,
  type PantryItem,
} from './match';

const item = (name: string, values: Partial<PantryItem> = {}): PantryItem => ({
  id: name,
  household_id: 'household',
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
  ...values,
});

const staple = (name: string): Staple => ({ id: name, household_id: 'household', name });

describe('matchPantry', () => {
  it('matches names without case or accent differences and returns the item', () => {
    expect(matchPantry('CREME FRAICHE', [item('Crème fraîche')], [])).toEqual({
      type: 'item',
      item: item('Crème fraîche'),
    });
  });

  it('matches partial names and ignores items that are out', () => {
    expect(matchPantry('havremjölk', [
      item('Mjölk', { level: 0 }),
      item('Havremjölk', { level: 3 }),
    ], [])).toMatchObject({ type: 'item', item: { name: 'Havremjölk' } });
  });

  it('recognizes count and weight items only when a positive amount remains', () => {
    expect(matchPantry('ägg', [item('Ägg', { qty_type: 'count', count: 0, level: null })], [])).toBeNull();
    expect(matchPantry('ost', [item('Ost', { qty_type: 'weight', amount: 120, unit: 'g', level: null })], []))
      .toMatchObject({ type: 'item', item: { name: 'Ost' } });
  });

  it('returns a staple match as always available', () => {
    expect(matchPantry('olivolja', [], [staple('Olivolja')])).toEqual({
      type: 'staple',
      staple: staple('Olivolja'),
    });
  });

  it('returns null when no pantry match exists', () => {
    expect(matchPantry('Pasta', [item('Mjölk')], [])).toBeNull();
  });

  it('matches whole words and useful word starts without matching inside words', () => {
    expect(matchPantry('Ris', [item('Sparris'), item('Grissini')], [])).toBeNull();
    expect(matchPantry('mjöl', [item('mjölk')], [])).toBeNull();
    expect(matchPantry('tomat', [item('Tomater')], []))
      .toMatchObject({ type: 'item', item: { name: 'Tomater' } });
    expect(matchPantry('Te', [item('Tomater')], [])).toBeNull();
  });

  it('prefers an exact name before a longer partial match', () => {
    expect(matchPantry('äpple', [item('äppelmos'), item('äpple')], []))
      .toMatchObject({ type: 'item', item: { name: 'äpple' } });
  });
});

describe('suggestRestock', () => {
  it('suggests items that are out of stock', () => {
    const milk = item('Mjölk', { level: 0 });
    const eggs = item('Ägg', { qty_type: 'count', count: 0, level: null });
    const flour = item('Mjöl', { qty_type: 'weight', amount: 0, unit: 'g', level: null });

    expect(suggestRestock([milk, eggs, flour], [], [])).toEqual([flour, milk, eggs]);
  });

  it('ignores items that are still available', () => {
    const items = [
      item('Mjölk', { level: 2 }),
      item('Ägg', { qty_type: 'count', count: 2, level: null }),
      item('Ost', { qty_type: 'weight', amount: 120, unit: 'g', level: null }),
    ];

    expect(suggestRestock(items, [], [])).toEqual([]);
  });

  it('ignores out-of-stock items that match a staple', () => {
    // Staples are assumed to always be kept at home, so they should not be suggested.
    const items = [item('Olivolja', { level: 0 })];

    expect(suggestRestock(items, [staple('olivolja')], [])).toEqual([]);
  });

  it('ignores out-of-stock items already on the shopping list', () => {
    const items = [item('Havremjölk', { level: 0 })];

    expect(suggestRestock(items, [], ['havremjölk'])).toEqual([]);
  });

  it('deduplicates out-of-stock items with the same normalized name', () => {
    // Case, accent, and punctuation differences normalize to the same token string.
    const first = item('Crème fraîche', { id: 'first', level: 0 });
    const duplicate = item('CREME FRAICHE!', { id: 'second', level: 0 });

    const result = suggestRestock([first, duplicate], [], []);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(first);
  });

  it('ignores an out-of-stock item when another matching item is available', () => {
    // E.g. an empty package next to an opened/full one means the item is not out overall.
    const emptyMilk = item('Mjölk', { id: 'empty', level: 0 });
    const fullMilk = item('Mjölk', { id: 'full', level: 2 });

    expect(suggestRestock([emptyMilk, fullMilk], [], [])).toEqual([]);
  });

  it('sorts suggestions by name using Swedish locale order (å, ä, ö last)', () => {
    const items = [
      item('Ägg', { level: 0 }),
      item('Ål', { level: 0 }),
      item('Öl', { level: 0 }),
      item('Banan', { level: 0 }),
      item('Smör', { level: 0 }),
    ];

    const names = suggestRestock(items, [], []).map((entry) => entry.name);
    expect(names).toEqual(['Banan', 'Smör', 'Ål', 'Ägg', 'Öl']);
  });
});

describe('searchItems and searchTerms matching', () => {
  it('matches "kabanos" against "Findus korv kabanos" by name and via searchTerms', () => {
    const byName = item('Findus korv kabanos');
    const byTerm = item('Kryddig korv', { searchTerms: ['Findus korv kabanos'] });
    const byTermPrefix = item('Rökt korv', { searchTerms: ['kabanosser'] });

    expect(searchItems('kabanos', [byName])).toEqual([byName]);
    expect(matchPantry('kabanos', [byName], [])).toEqual({ type: 'item', item: byName });

    // Matches whole word and word-prefix (>= 3 chars and >= 2 chars shorter) in searchTerms.
    expect(searchItems('kabanos', [byTerm, byTermPrefix])).toEqual([byTerm, byTermPrefix]);
    expect(matchPantry('kabanos', [byTerm], [])).toEqual({ type: 'item', item: byTerm });
  });

  it('ranks searchTerms matches below name matches', () => {
    const exactTermMatch = item('Kryddig korv', { id: 'term', searchTerms: ['kabanos'] });
    const prefixNameMatch = item('Kabanosser', { id: 'prefix-name' });
    const wordNameMatch = item('Findus korv kabanos', { id: 'word-name' });

    // Even an exact searchTerms match ranks below a word-prefix match in item.name.
    expect(searchItems('kabanos', [exactTermMatch, prefixNameMatch, wordNameMatch])).toEqual([
      wordNameMatch,
      prefixNameMatch,
      exactTermMatch,
    ]);
    expect(matchPantry('kabanos', [exactTermMatch, prefixNameMatch], []))
      .toMatchObject({ type: 'item', item: { id: 'prefix-name' } });
  });

  it('keeps items without searchTerms behaving unchanged', () => {
    const plain = item('Mjölk');
    const nullTerms = item('Smör', { searchTerms: null, search_terms: null });

    expect(searchItems('mjölk', [plain, nullTerms])).toEqual([plain]);
    expect(searchItems('mejeri', [plain, nullTerms])).toEqual([]);
    expect(matchPantry('mejeri', [plain, nullTerms], [])).toBeNull();
  });

  it('ignores case and non-Swedish diacritics in both names and searchTerms', () => {
    const kabanosByTerm = item('Kryddig korv', { searchTerms: ['Kabanós'] });
    const cremeByTerm = item('Syrad grädde', { searchTerms: ['Crème fraîche'] });
    const oItem = item('Korv', { searchTerms: ['korv'] });

    expect(searchItems('KABANOS', [kabanosByTerm])).toEqual([kabanosByTerm]);
    expect(searchItems('kabanós', [item('Findus korv kabanos')])).toHaveLength(1);
    expect(matchPantry('CREME FRAICHE', [cremeByTerm], []))
      .toMatchObject({ type: 'item', item: cremeByTerm });

    // Swedish å/ä/ö are preserved rather than folded to a/o.
    expect(searchItems('körv', [oItem])).toEqual([]);
  });
});

describe('matchShoppingItems', () => {
  const shopping = (id: string, name: string) => ({ id, name });

  it('returns a single matching shopping item', () => {
    const matches = matchShoppingItems(
      { name: 'Tomat' },
      [shopping('1', 'Tomater'), shopping('2', 'Gurka')],
    );

    expect(matches).toEqual([shopping('1', 'Tomater')]);
  });

  it('returns multiple matching shopping items', () => {
    const matches = matchShoppingItems(
      { name: 'Mjölk' },
      [shopping('1', 'Mjölk'), shopping('2', 'Mjölkprodukter'), shopping('3', 'Bröd')],
    );

    expect(matches).toEqual([shopping('1', 'Mjölk'), shopping('2', 'Mjölkprodukter')]);
  });

  it('returns an empty list when nothing matches or input has no words', () => {
    expect(
      matchShoppingItems({ name: 'Kaffe' }, [shopping('1', 'Mjölk'), shopping('2', 'Bröd')]),
    ).toEqual([]);
    expect(matchShoppingItems({ name: '   ' }, [shopping('1', 'Mjölk')])).toEqual([]);
  });

  it('ignores case and non-Swedish diacritics while preserving å/ä/ö', () => {
    expect(
      matchShoppingItems({ name: 'CRÈME FRAÎCHE' }, [shopping('1', 'creme fraiche')]),
    ).toEqual([shopping('1', 'creme fraiche')]);

    expect(
      matchShoppingItems({ name: 'MJÖLK' }, [shopping('1', 'mjölk')]),
    ).toEqual([shopping('1', 'mjölk')]);

    // Svenska å/ä/ö bevaras i words() och viks inte ihop till a/o.
    expect(
      matchShoppingItems({ name: 'Mjölk' }, [shopping('1', 'mjolk')]),
    ).toEqual([]);
  });

  it('matches word prefixes in both directions when both words are at least 3 characters', () => {
    // Skannat ord är prefix till ordet på inköpslistan.
    expect(
      matchShoppingItems({ name: 'havre' }, [shopping('1', 'Havremjölk')]),
    ).toEqual([shopping('1', 'Havremjölk')]);

    // Ordet på inköpslistan är prefix till det skannade ordet.
    expect(
      matchShoppingItems({ name: 'Havremjölk' }, [shopping('1', 'havre')]),
    ).toEqual([shopping('1', 'havre')]);

    // Exakt 3 tecken räcker i båda riktningarna.
    expect(
      matchShoppingItems({ name: 'tom' }, [shopping('1', 'Tomater')]),
    ).toEqual([shopping('1', 'Tomater')]);
    expect(
      matchShoppingItems({ name: 'Tomater' }, [shopping('1', 'tom')]),
    ).toEqual([shopping('1', 'tom')]);

    // Delsträng mitt i eller i slutet av ett ord ska inte ge träff.
    expect(
      matchShoppingItems({ name: 'mjölk' }, [shopping('1', 'Havremjölk')]),
    ).toEqual([]);
  });

  it('matches via searchTerms against shopping list names', () => {
    expect(
      matchShoppingItems(
        { name: 'Kryddig produkt', searchTerms: ['kabanos'] },
        [shopping('1', 'korv kabanos'), shopping('2', 'Pasta')],
      ),
    ).toEqual([shopping('1', 'korv kabanos')]);

    expect(
      matchShoppingItems(
        { name: 'Kryddig produkt', searchTerms: ['korv kabanos'] },
        [shopping('1', 'kabanos')],
      ),
    ).toEqual([shopping('1', 'kabanos')]);
  });

  it('does not match words shorter than 3 characters', () => {
    expect(
      matchShoppingItems({ name: 'te' }, [shopping('1', 'te'), shopping('2', 'tepåse')]),
    ).toEqual([]);
    expect(
      matchShoppingItems({ name: 'öl' }, [shopping('1', 'öl')]),
    ).toEqual([]);
    expect(
      matchShoppingItems({ name: 'nyponsoppa' }, [shopping('1', 'ny')]),
    ).toEqual([]);
  });
});

describe('search_terms med null', () => {
  it('kraschar inte på ARRAY[NULL] eller icke-strängar', () => {
    const bad = item('Mjölk', { search_terms: [null, 5, 'mjölk'] as unknown as string[] });
    expect(() => matchPantry('Havregryn', [bad], [])).not.toThrow();
    expect(() => matchShoppingItems(
      { name: 'x', searchTerms: [null] as unknown as string[] }, [{ id: '1', name: 'x' }],
    )).not.toThrow();
  });
});

describe('lowStockSuggestions', () => {
  it('matchar basvarans normaliserade namn och föreslår nivå 1 eller ett styck', () => {
    const milk = item('  MJO\u0308LK\t naturell  ', { level: 1 });
    const eggs = item('Ägg', { qty_type: 'count', count: 1, level: null });
    const items = [
      milk,
      eggs,
      item('Ris', { level: 2 }),
      item('Päron', { qty_type: 'count', count: 2, level: null }),
      item('Smör', { level: 1 }),
      item('Mjölk', { level: 1 }),
    ];
    expect(lowStockSuggestions(items, [], [], new Set(['mjölk naturell', 'ägg', 'ris', 'päron'])))
      .toEqual([milk, eggs]);
  });

  it.each([
    { packageSize: 500, amount: 124, expected: true },
    { packageSize: 500, amount: 125, expected: false },
    { packageSize: undefined, amount: 99, expected: true },
    { packageSize: undefined, amount: 100, expected: false },
    { packageSize: undefined, amount: 0, expected: false },
  ])('bedömer om $amount g är snart slut med förpackningsvikt $packageSize', ({ packageSize, amount, expected }) => {
    const cheese = item('Ost', { qty_type: 'weight', amount, unit: 'g', level: null, barcode: '500' });
    const weights = packageSize ? new Map([['500', packageSize]]) : new Map<string, number>();
    expect(lowStockSuggestions([cheese], [], [], new Set(['ost']), weights)).toEqual(expected ? [cheese] : []);
  });

  it('sorterar efter senaste lagerändringen med den äldsta först', () => {
    const oldest = item('Te', { level: 1, updated_at: '2026-12-01T10:00:00Z' });
    const newest = item('Apelsin', { level: 1, updated_at: '2026-12-09T10:00:00Z' });
    expect(lowStockSuggestions([newest, oldest], [], [], new Set(['te', 'apelsin']))).toEqual([oldest, newest]);
  });

  it('ger inte "snart slut" när två nivå-1-varor med samma namn summerar till 2', () => {
    // Två öppnade förpackningar på nivå 1 motsvarar tillsammans nivå 2.
    const first = item('Mjölk', { id: 'mjolk-1', level: 1 });
    const second = item('Mjölk', { id: 'mjolk-2', level: 1 });

    expect(lowStockSuggestions([first, second], [], [], new Set(['mjölk']))).toEqual([]);
  });

  it('ger inte "snart slut" när en nivå-1-vara kombineras med en nivå-4-vara', () => {
    const lowMilk = item('Mjölk', { id: 'mjolk-low', level: 1 });
    const fullMilk = item('Mjölk', { id: 'mjolk-full', level: 4 });

    expect(lowStockSuggestions([lowMilk, fullMilk], [], [], new Set(['mjölk']))).toEqual([]);
  });

  it('filtrerar bort varor i Alltid hemma och på inköpslistan', () => {
    const oil = item('Olivolja', { level: 1 });
    const oatMilk = item('Havremjölk', { level: 1 });
    const butter = item('Smör', { level: 1 });

    expect(
      lowStockSuggestions([oil, oatMilk, butter], [staple('olivolja')], ['havremjölk'], new Set(['olivolja', 'havremjölk', 'smör'])),
    ).toEqual([butter]);
  });

  it('räknar inte en ensam slut-vara (nivå 0) som snart slut', () => {
    // Slut-varor hanteras av suggestRestock, inte lowStockSuggestions.
    const emptyMilk = item('Mjölk', { level: 0 });

    expect(lowStockSuggestions([emptyMilk], [], [], new Set(['mjölk']))).toEqual([]);
  });
});

describe('shouldAskRestock', () => {
  it('returnerar true för slut-vara utan andra varor', () => {
    const emptyMilk = item('Mjölk', { id: 'mjolk-1', level: 0 });

    expect(shouldAskRestock(emptyMilk, [emptyMilk], [], [])).toBe(true);
  });

  it('returnerar false för slut-vara när en annan vara finns på nivå 4', () => {
    const emptyMilk = item('Mjölk', { id: 'mjolk-empty', level: 0 });
    const fullMilk = item('Mjölk', { id: 'mjolk-full', level: 4 });

    expect(shouldAskRestock(emptyMilk, [emptyMilk, fullMilk], [], [])).toBe(false);
  });

  it('returnerar true för slut-vara när en annan vara bara är på nivå 1', () => {
    // Kvarvarande lager är lågt (nivå 1), så användaren bör ändå få frågan om påfyllning.
    const emptyMilk = item('Mjölk', { id: 'mjolk-empty', level: 0 });
    const lowMilk = item('Mjölk', { id: 'mjolk-low', level: 1 });

    expect(shouldAskRestock(emptyMilk, [emptyMilk, lowMilk], [], [])).toBe(true);
  });

  it('returnerar false när namnet redan finns på inköpslistan', () => {
    const emptyMilk = item('Mjölk', { id: 'mjolk-1', level: 0 });

    expect(shouldAskRestock(emptyMilk, [emptyMilk], [], ['mjölk'])).toBe(false);
  });

  it('returnerar false när den uppdaterade varan fortfarande är tillgänglig', () => {
    const availableMilk = item('Mjölk', { id: 'mjolk-1', level: 1 });

    expect(shouldAskRestock(availableMilk, [availableMilk], [], [])).toBe(false);
  });
});

describe('restockAfterDeletion', () => {
  it.each([
    item('Mjölk'),
    item('Ägg', { qty_type: 'count', count: 1, level: null }),
    item('Mjöl', { qty_type: 'weight', amount: 250, unit: 'g', level: null }),
  ])('ger inköpsfrågan när sista exemplaret av $name raderas', (deleted) => {
    const other = item('Smör');
    const before = [deleted, other];
    const after = restockAfterDeletion(before, deleted);
    if (!after) throw new Error('Förväntade lagret efter radering');
    const [depleted, remaining] = after;

    expect(isAvailable(deleted)).toBe(true);
    expect(depleted.id).toBe(deleted.id);
    expect(isAvailable(depleted)).toBe(false);
    expect(remaining).toBe(other);
    expect(shouldAskRestock(depleted, after, [], [])).toBe(true);
  });

  it.each([4, 1] as const)('hoppar över frågan när ett annat exemplar finns kvar på nivå %i', (level) => {
    const remaining = item('Mjölk', { id: 'mjolk-1', level });
    const deleted = item('Mjölk', { id: 'mjolk-2' });

    expect(restockAfterDeletion([remaining, deleted], deleted)).toBeNull();
  });
});

describe('isGroupLow', () => {
  it('summerar nivåer inom samma mängdtyp', () => {
    expect(isGroupLow([item('Mjölk', { level: 1 })])).toBe(true);
    expect(isGroupLow([item('Mjölk', { level: 1 }), item('Mjölk 2', { level: 1 })])).toBe(false);
  });
  it('är inte låg utan tillgängliga varor', () => {
    expect(isGroupLow([])).toBe(false);
  });
});
