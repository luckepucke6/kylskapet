import { describe, expect, it } from 'vitest';
import {
  buildActionEntries,
  buildItemEntries,
  buildPlaceEntries,
  filterPaletteEntries,
  type PaletteEntry,
} from './commandPalette';

describe('buildActionEntries', () => {
  it('includes all expected main actions with routes/actionTypes and shortcutIds', () => {
    const actions = buildActionEntries();

    expect(actions.every((entry) => entry.group === 'actions')).toBe(true);
    expect(new Set(actions.map((entry) => entry.id)).size).toBe(actions.length);

    const byTitle = new Map(actions.map((entry) => [entry.title, entry]));

    expect(byTitle.get('Ny vara')).toMatchObject({
      to: '/vara/ny',
      shortcutId: 'new-item',
    });
    expect(byTitle.get('Matsedel')).toMatchObject({ to: '/matsedel' });
    expect(filterPaletteEntries(actions, 'skanna')).toMatchObject([
      { title: 'Skanna flera', to: '/skanna' },
    ]);
    expect(byTitle.get('Hem')).toMatchObject({
      to: '/',
      shortcutId: 'nav-home',
    });
    expect(byTitle.get('Lager')).toMatchObject({
      to: '/lager',
      shortcutId: 'nav-inventory',
    });
    expect(byTitle.get('Inköpslista')).toMatchObject({
      to: '/lista',
      shortcutId: 'nav-shopping',
    });
    expect(byTitle.get('Recept')).toMatchObject({
      to: '/recept',
      shortcutId: 'nav-recipes',
    });
    expect(byTitle.get('Inställningar')).toMatchObject({
      to: '/installningar',
      shortcutId: 'nav-settings',
    });
    expect(byTitle.get('Fokusera sökfält')).toMatchObject({
      actionType: 'focus-search',
      shortcutId: 'focus-search',
    });
    expect(byTitle.get('Visa tangentbordsgenvägar')).toMatchObject({
      actionType: 'toggle-help',
      shortcutId: 'toggle-help',
    });
  });
});

describe('buildPlaceEntries', () => {
  it('maps places to /plats/:id in the places group', () => {
    const entries = buildPlaceEntries([
      { id: 'kyl-1', name: 'Kylskåp' },
      { id: 'frys-2', name: 'Frys' },
    ]);

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      group: 'places',
      title: 'Kylskåp',
      to: '/plats/kyl-1',
    });
    expect(entries[1]).toMatchObject({
      group: 'places',
      title: 'Frys',
      to: '/plats/frys-2',
    });
  });

  it('returns an empty array for empty input', () => {
    expect(buildPlaceEntries([])).toEqual([]);
  });
});

describe('buildItemEntries', () => {
  it('maps items to /vara/:id with place name subtitle and fallback for unknown place', () => {
    const places = [
      { id: 'p1', name: 'Kyl' },
      { id: 'p2', name: 'Skafferi' },
    ];
    const items = [
      { id: 'i1', name: 'Mjölk', place_id: 'p1', search_terms: ['mejeri', 'dryck'] },
      { id: 'i2', name: 'Pasta', place_id: 'missing-place', search_terms: ['spaghetti'] },
    ];

    const entries = buildItemEntries(items, places);

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      group: 'items',
      title: 'Mjölk',
      subtitle: 'Kyl',
      keywords: ['mejeri', 'dryck'],
      to: '/vara/i1',
    });
    expect(entries[1]).toMatchObject({
      group: 'items',
      title: 'Pasta',
      subtitle: 'Lagervara',
      keywords: ['spaghetti'],
      to: '/vara/i2',
    });
  });

  it('filters out non-string values in search_terms and handles missing search_terms', () => {
    const items = [
      {
        id: 'i1',
        name: 'Ost',
        place_id: 'p1',
        search_terms: ['cheddar', null, 42, undefined, 'lagrad'] as unknown as string[],
      },
      {
        id: 'i2',
        name: 'Smör',
        place_id: 'p1',
        search_terms: undefined as unknown as string[],
      },
    ];

    const entries = buildItemEntries(items, [{ id: 'p1', name: 'Kyl' }]);

    expect(entries[0].keywords).toEqual(['cheddar', 'lagrad']);
    expect(entries[1].keywords).toBeUndefined();
  });
});

describe('filterPaletteEntries', () => {
  const samplePlaces = [
    { id: 'p1', name: 'Kyl' },
    { id: 'p2', name: 'Frys' },
    { id: 'p3', name: 'Skafferi' },
  ];

  const sampleItems = [
    { id: 'i1', name: 'Mjölk', place_id: 'p1', search_terms: ['mejeri', 'mellanmjölk'] },
    { id: 'i2', name: 'Havremjölk', place_id: 'p3', search_terms: ['havre', 'växtbaserat'] },
    { id: 'i3', name: 'Ärtor', place_id: 'p2', search_terms: ['grönsaker', 'fryst'] },
  ];

  const allEntries: PaletteEntry[] = [
    ...buildActionEntries(),
    ...buildPlaceEntries(samplePlaces),
    ...buildItemEntries(sampleItems, samplePlaces),
  ];

  it('returns a mix of actions, places, and items limited by maxTotal on empty query', () => {
    const results = filterPaletteEntries(allEntries, '', 14);
    const groups = new Set(results.map((entry) => entry.group));

    expect(results.length).toBeLessThanOrEqual(14);
    expect(groups.has('actions')).toBe(true);
    expect(groups.has('places')).toBe(true);
    expect(groups.has('items')).toBe(true);

    const capped = filterPaletteEntries(allEntries, '   ', 5);
    expect(capped).toHaveLength(5);
  });

  it('matches case-insensitively across title, subtitle, and keywords', () => {
    const byTitle = filterPaletteEntries(allEntries, 'MJÖLK');
    expect(byTitle.some((e) => e.id === 'item:i1')).toBe(true);

    const bySubtitle = filterPaletteEntries(allEntries, 'skafferi');
    expect(bySubtitle.some((e) => e.id === 'item:i2')).toBe(true);

    const byKeyword = filterPaletteEntries(allEntries, 'VÄXTBASERAT');
    expect(byKeyword.some((e) => e.id === 'item:i2')).toBe(true);
  });

  it('requires all words to match in multi-word queries', () => {
    const results = filterPaletteEntries(allEntries, 'mjölk kyl');
    expect(results.map((e) => e.id)).toEqual(['item:i1']);

    const noMatch = filterPaletteEntries(allEntries, 'mjölk frys');
    expect(noMatch).toEqual([]);
  });

  it('ranks exact title > prefix title > substring title > keyword/subtitle match', () => {
    const rankingEntries: PaletteEntry[] = [
      { id: 'subtitle', group: 'items', title: 'Yoghurt', subtitle: 'Mjölkprodukter' },
      { id: 'kw', group: 'items', title: 'Dryck', subtitle: 'Skafferi', keywords: ['mjölk'] },
      { id: 'contains', group: 'items', title: 'Havremjölk', subtitle: 'Skafferi' },
      { id: 'prefix', group: 'items', title: 'Mjölkchoklad', subtitle: 'Skafferi' },
      { id: 'exact', group: 'items', title: 'Mjölk', subtitle: 'Kyl' },
    ];

    const ranked = filterPaletteEntries(rankingEntries, 'mjölk');
    expect(ranked.slice(0, 3).map((e) => e.id)).toEqual(['exact', 'prefix', 'contains']);
    expect(new Set(ranked.slice(3).map((e) => e.id))).toEqual(new Set(['kw', 'subtitle']));
  });

  it('respects maxTotal when filtering with a non-empty query', () => {
    const manyEntries: PaletteEntry[] = Array.from({ length: 15 }, (_, idx) => ({
      id: `item:${idx}`,
      group: 'items',
      title: `Tomat ${idx}`,
      subtitle: 'Kyl',
    }));

    const limited = filterPaletteEntries(manyEntries, 'tomat', 4);
    expect(limited).toHaveLength(4);
  });
});
