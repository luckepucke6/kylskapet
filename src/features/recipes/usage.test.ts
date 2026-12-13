import { describe, expect, it } from 'vitest';
import type { Item, Staple } from '../inventory/types';
import type { ParsedIngredient } from './saved';
import { buildSavedUsage, buildUsage, buildUsageOptions, hasSufficientStock, ingredientFromLine, usageForItem, type Recipe } from './usage';

const items: Item[] = [
  {
    id: 'level-item',
    household_id: 'home',
    place_id: 'fridge',
    name: 'Mjölk',
    category: 'dairy',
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
  },
  {
    id: 'count-item',
    household_id: 'home',
    place_id: 'pantry',
    name: 'Ägg',
    category: 'other',
    qty_type: 'count',
    level: null,
    count: 6,
    amount: null,
    unit: null,
    expires_on: null,
    barcode: null,
    image_url: null,
    nutrition: null,
    created_at: '',
    updated_at: '',
  },
  {
    id: 'weight-item',
    household_id: 'home',
    place_id: 'pantry',
    name: 'Mjöl',
    category: 'dry',
    qty_type: 'weight',
    level: null,
    count: null,
    amount: 500,
    unit: 'g',
    expires_on: null,
    barcode: null,
    image_url: null,
    nutrition: null,
    created_at: '',
    updated_at: '',
  },
];

const recipe: Recipe = {
  title: 'Pannkakor',
  minutes: 20,
  category: 'dinner',
  portions: 2,
  uses: [
    { item_id: 'level-item', name: 'Mjölk', amount_note: 'En skvätt' },
    { item_id: 'count-item', name: 'Ägg', amount_note: '2 st' },
    { item_id: 'weight-item', name: 'Mjöl', amount_note: '100 g' },
    { item_id: 'unknown-item', name: 'Okänd', amount_note: '1 st' },
  ],
  missing: [],
  steps: ['Blanda och stek.'],
};

describe('buildUsage', () => {
  it('creates consumption values for each quantity type and ignores unknown item IDs', () => {
    expect(buildUsage(recipe, items)).toEqual([
      { item_id: 'level-item', steps: 1 },
      { item_id: 'count-item', count: 2 },
      { item_id: 'weight-item', amount: 100 },
    ]);
  });

  it('gives unclear count quantities count 0 and leaves unknown weight amounts untouched', () => {
    const withUnclearAmounts: Recipe = {
      ...recipe,
      uses: [
        { item_id: 'count-item', name: 'Ägg', amount_note: 'några stycken' },
        { item_id: 'weight-item', name: 'Mjöl', amount_note: 'en näve' },
      ],
    };

    expect(buildUsage(withUnclearAmounts, items)).toEqual([
      { item_id: 'count-item', count: 0 },
      { item_id: 'weight-item', amount: 0 },
    ]);
  });

  it('only accepts count notes with an allowed unit', () => {
    const withUnits: Recipe = {
      ...recipe,
      uses: [
        { item_id: 'count-item', name: 'Ägg', amount_note: '1,5 stycken' },
        { item_id: 'count-item', name: 'Ägg', amount_note: '2 stk' },
        { item_id: 'count-item', name: 'Ägg', amount_note: '400 g' },
        { item_id: 'count-item', name: 'Ägg', amount_note: '2 dl' },
        { item_id: 'count-item', name: 'Ägg', amount_note: '3 st' },
      ],
    };

    expect(buildUsage(withUnits, items)).toEqual([
      { item_id: 'count-item', count: 1.5 },
      { item_id: 'count-item', count: 2 },
      { item_id: 'count-item', count: 0 },
      { item_id: 'count-item', count: 0 },
      { item_id: 'count-item', count: 3 },
    ]);
  });

  it('parses notes with trailing text, ranges and unit conversions', () => {
    const r: Recipe = {
      ...recipe,
      uses: [
        { item_id: 'count-item', name: 'Tomater', amount_note: '2 förpackningar' },
        { item_id: 'count-item', name: 'Lök', amount_note: '1–2 st, hackad' },
        { item_id: 'weight-item', name: 'Mjöl', amount_note: '500 g, skuren i bitar' },
        { item_id: 'weight-item', name: 'Mjöl', amount_note: 'ca 300 g' },
        { item_id: 'weight-item', name: 'Mjöl', amount_note: '1,5 kg' },
      ],
    };
    // buildUsage bekräftar id:t mot ingrediensens kandidater, så lagerpostens namn måste matcha.
    const named = items.map((item) => (item.id === 'count-item' ? { ...item, name: 'Tomater lök' } : item));
    expect(buildUsage(r, named)).toEqual([
      { item_id: 'count-item', count: 2 },
      { item_id: 'count-item', count: 1 },
      { item_id: 'weight-item', amount: 500 },
      { item_id: 'weight-item', amount: 300 },
      { item_id: 'weight-item', amount: 1500 },
    ]);
  });
});

describe('buildUsage med item_id', () => {
  const eggs: Item[] = [
    { ...items[1], id: 'egg-a' },
    { ...items[1], id: 'egg-b' },
  ];
  const withId = (item_id: string | null, name = 'Ägg'): Recipe => ({
    ...recipe,
    uses: [{ item_id, name, amount_note: '2 st' } as Recipe['uses'][number]],
  });

  it('förväljer posten som item_id pekar på när den är en tillåten kandidat', () => {
    expect(buildUsage(withId('egg-b'), eggs)).toEqual([{ item_id: 'egg-b', count: 2 }]);
  });

  it('ger inget förval när item_id saknas i lagret eller inte matchar namnet', () => {
    expect(buildUsage(withId('finns-inte'), eggs)).toEqual([]);
    // Mjöl-posten matchar inte ingrediensen Ägg.
    expect(buildUsage(withId('weight-item'), [...eggs, items[2]])).toEqual([]);
  });
});

const staples: Staple[] = [
  { id: 'staple-salt', household_id: 'home', name: 'Salt' },
];

describe('buildSavedUsage', () => {
  it('använder aktuella fritextrader med och utan enhet', () => {
    const parsed = ['2 ägg', '200 g mjöl, siktat', '1½ kg mjöl'].map(ingredientFromLine);

    expect(buildSavedUsage(parsed, items, [])).toEqual([
      { item_id: 'count-item', count: 2 },
      { item_id: 'weight-item', amount: 200 },
      { item_id: 'weight-item', amount: 0 },
    ]);
  });

  it('counts matching count items from raw note', () => {
    const parsed: ParsedIngredient[] = [
      { name: 'ägg', amount: 3, unit: 'st', raw: '3 st ägg' },
    ];

    expect(buildSavedUsage(parsed, items, staples)).toEqual([
      { item_id: 'count-item', count: 3 },
    ]);
  });

  it('parses amount in grams for matching weight items', () => {
    const parsed: ParsedIngredient[] = [
      { name: 'mjöl', amount: 200, unit: 'g', raw: '200 g mjöl' },
    ];

    expect(buildSavedUsage(parsed, items, staples)).toEqual([
      { item_id: 'weight-item', amount: 200 },
    ]);
  });

  it('reduces matching level items by one step', () => {
    const parsed: ParsedIngredient[] = [
      { name: 'mjölk', amount: 2, unit: 'dl', raw: '2 dl mjölk' },
    ];

    expect(buildSavedUsage(parsed, items, staples)).toEqual([
      { item_id: 'level-item', steps: 1 },
    ]);
  });

  it('skips ingredients that only match a staple', () => {
    const parsed: ParsedIngredient[] = [
      { name: 'salt', amount: 1, unit: 'tsk', raw: '1 tsk salt' },
    ];

    expect(buildSavedUsage(parsed, items, staples)).toEqual([]);
  });

  it('skips ingredients with no pantry match', () => {
    const parsed: ParsedIngredient[] = [
      { name: 'saffran', amount: 1, unit: 'g', raw: '1 g saffran' },
    ];

    expect(buildSavedUsage(parsed, items, staples)).toEqual([]);
  });

  it('falls back to amount and unit when raw note is empty', () => {
    // Tom raw gör att buildSavedUsage bygger anteckningen från amount och unit.
    const parsed: ParsedIngredient[] = [
      { name: 'ägg', amount: 2, unit: 'st', raw: '' },
    ];

    expect(buildSavedUsage(parsed, items, staples)).toEqual([
      { item_id: 'count-item', count: 2 },
    ]);
  });

  it('returns amount 0 when weight quantity cannot be parsed', () => {
    const parsed: ParsedIngredient[] = [
      { name: 'mjöl', amount: null, unit: null, raw: 'en näve mjöl' },
    ];

    expect(buildSavedUsage(parsed, items, staples)).toEqual([
      { item_id: 'weight-item', amount: 0 },
    ]);
  });
});

describe('usageForItem', () => {
  it('matches buildUsage output for the same items and notes', () => {
    const cases: Array<{ item: Item; note: string }> = [
      { item: items[0], note: 'En skvätt' },
      { item: items[1], note: '2 st' },
      { item: items[2], note: '150 g' },
    ];

    const viaUsageForItem = cases.map(({ item, note }) => usageForItem(item, note));
    const viaBuildUsage = buildUsage(
      {
        ...recipe,
        uses: cases.map(({ item, note }) => ({
          item_id: item.id,
          name: item.name,
          amount_note: note,
        })),
      },
      items,
    );

    expect(viaUsageForItem).toEqual(viaBuildUsage);
  });
});

describe('buildUsageOptions', () => {
  const pack = (id: string, expires_on: string): Item => ({
    ...items[2], id, name: 'Mjöl', amount: 500, unit: 'g', expires_on, date_kind: 'best_before',
  });

  it('ger två kandidater när två förpackningar matchar', () => {
    const two = [pack('a', '2099-01-01'), pack('b', '2099-06-01')];
    const [option] = buildUsageOptions([{ name: 'mjöl', amount: 100, unit: 'g', raw: '100 g mjöl' }], two);
    expect(option.candidates.map(({ item }) => item.id).sort()).toEqual(['a', 'b']);
    expect(option.amountNote).toBe('100 g mjöl');
  });

  it('sorterar needsReview-förpackningar sist även när receptet pekar ut dem', () => {
    const old = { ...pack('old', '2000-01-01') } as Item;
    const fresh = pack('fresh', '2099-01-01');
    const [option] = buildUsageOptions(
      [{ name: 'mjöl', amount: 100, unit: 'g', raw: '100 g mjöl' }], [old, fresh],
    );
    expect(option.candidates.map(({ item }) => item.id)).toEqual(['fresh', 'old']);
    const recipeOld: Recipe = {
      ...recipe,
      uses: [{ item_id: 'old', name: 'Mjöl', amount_note: '100 g' } as Recipe['uses'][number]],
    };
    const [fromRecipe] = buildUsageOptions(recipeOld, [old, fresh]);
    expect(fromRecipe.candidates.map(({ item }) => item.id)).toEqual(['fresh', 'old']);
    expect(fromRecipe.candidates[1].needsReview).toBe(true);
  });

  it('ger inga kandidater för grundvara', () => {
    const [option] = buildUsageOptions(
      [{ name: 'salt', amount: null, unit: null, raw: 'salt' }],
      [{ ...items[2], id: 's', name: 'Salt' }],
      staples,
    );
    expect(option.candidates).toEqual([]);
  });
});

describe('antal och mängd från amount_note', () => {
  it.each([
    ['Brödlimpa', '3 skivor bröd'],
    ['Vitlökar', '2 klyftor vitlök'],
  ])('lämnar avdraget för %s öppet när receptet räknar delar av varan', (name, raw) => {
    const whole = { ...items[1], name };
    expect(buildSavedUsage([ingredientFromLine(raw)], [whole], [])).toEqual([{ item_id: whole.id, count: 0 }]);
  });

  it('ryms i lagret när 0,07 dl omvandlas till exakt 7 ml', () => {
    const milk: Item = { ...items[2], name: 'Mjölk', amount: 7, unit: 'ml' };
    const usage = usageForItem(milk, '0,07 dl');

    expect(usage).toEqual({ item_id: milk.id, amount: 7 });
    expect(hasSufficientStock(milk, usage)).toBe(true);
    expect(hasSufficientStock({ ...milk, amount: 6.99 }, usage)).toBe(false);
  });

  it('ger count 0 för styckevara när noten är vikt, volym eller bråk', () => {
    expect(usageForItem(items[1], '400 gram')).toEqual({ item_id: 'count-item', count: 0 });
    expect(usageForItem(items[1], '2 matskedar')).toEqual({ item_id: 'count-item', count: 0 });
    expect(usageForItem(items[1], '1/2 st')).toEqual({ item_id: 'count-item', count: 0 });
  });

  it('räknar enhetslöst antal med ingrediensnamnet och "st" som antal', () => {
    expect(usageForItem(items[1], '2 ägg', 'Ägg')).toEqual({ item_id: 'count-item', count: 2 });
    expect(usageForItem(items[1], '2 st')).toEqual({ item_id: 'count-item', count: 2 });
  });

  it('ger amount 0 för enhetslöst tal på viktvara', () => {
    expect(usageForItem(items[2], '2')).toEqual({ item_id: 'weight-item', amount: 0 });
  });
});

describe('förval via search_terms och needsReview', () => {
  const pasta = { ...items[2], id: 'pasta', name: 'Spaghetti', search_terms: ['pasta'] } as Item;
  const r = (item_id: string): Recipe => ({
    ...recipe,
    uses: [{ item_id, name: 'Pasta', amount_note: '100 g' } as Recipe['uses'][number]],
  });

  it('förväljer receptets item_id när posten bara matchar via search_terms', () => {
    expect(buildUsage(r('pasta'), [pasta])).toEqual([{ item_id: 'pasta', amount: 100 }]);
  });

  it('förväljer aldrig en needsReview-kandidat', () => {
    const old = { ...items[2], id: 'old', expires_on: '2000-01-01', date_kind: 'best_before' } as Item;
    const recipeOld: Recipe = {
      ...recipe,
      uses: [{ item_id: 'old', name: 'Mjöl', amount_note: '100 g' } as Recipe['uses'][number]],
    };
    expect(buildUsage(recipeOld, [old])).toEqual([]);
  });
});
