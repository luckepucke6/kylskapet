import { describe, expect, it } from 'vitest';
import { formatInventoryJson, formatInventoryText } from './exportInventory';
import type { Item, Place, Staple } from './types';

const HOUSEHOLD_ID = 'secret-household-id-999';

const makePlace = (id: string, name: string): Place => ({
  id,
  household_id: HOUSEHOLD_ID,
  name,
  kind: 'custom',
  sort_order: 0,
});

const makeItem = (name: string, overrides: Partial<Item> = {}): Item => ({
  id: `secret-item-id-${name}`,
  household_id: HOUSEHOLD_ID,
  place_id: 'place-fridge-secret',
  name,
  category: 'other',
  qty_type: 'level',
  level: 2,
  count: null,
  amount: null,
  unit: null,
  expires_on: null,
  barcode: '7310865001234',
  image_url: null,
  nutrition: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

const makeStaple = (id: string, name: string): Staple => ({
  id,
  household_id: HOUSEHOLD_ID,
  name,
});

describe('formatInventoryText', () => {
  const now = new Date(2026, 11, 1, 12, 0, 0);

  it('exporterar platser, varor, utgångsdatum och Alltid hemma i svensk sorteringsordning', () => {
    const places: Place[] = [
      makePlace('place-skafferi-id', 'Övre skåp'),
      makePlace('place-kyl-id', 'Kylskåp'),
      makePlace('place-frys-id', 'Återvinning'),
    ];
    const items: Item[] = [
      makeItem('Ägg', {
        id: 'item-id-egg',
        place_id: 'place-kyl-id',
        qty_type: 'count',
        level: null,
        count: 6,
        expires_on: '2026-11-30',
      }),
      makeItem('Mjölk', {
        id: 'item-id-milk',
        place_id: 'place-kyl-id',
        qty_type: 'level',
        level: 3,
        expires_on: '2026-12-05',
      }),
      makeItem('Pasta', {
        id: 'item-id-pasta',
        place_id: 'place-skafferi-id',
        qty_type: 'weight',
        level: null,
        amount: 500,
        unit: 'g',
      }),
    ];
    const staples: Staple[] = [
      makeStaple('staple-id-2', 'Ättika'),
      makeStaple('staple-id-1', 'Salt'),
    ];

    const output = formatInventoryText(places, items, staples, now);

    expect(output).toBe(
      [
        'Kylskåp\n- Mjölk: Mycket kvar (Datum 2026-12-05)\n- Ägg: 6 st (Datum 2026-11-30, passerat)',
        'Återvinning\n',
        'Övre skåp\n- Pasta: 500 g',
        'Alltid hemma\n- Salt\n- Ättika',
      ].join('\n\n'),
    );
  });

  it('utelämnar id:n, barcode och household_id ur textexporten', () => {
    const places = [makePlace('place-secret-123', 'Kyl')];
    const items = [
      makeItem('Smör', {
        id: 'item-secret-456',
        place_id: 'place-secret-123',
        barcode: '7310865009999',
      }),
    ];
    const staples = [makeStaple('staple-secret-789', 'Peppar')];

    const output = formatInventoryText(places, items, staples, now);

    expect(output).not.toContain('place-secret-123');
    expect(output).not.toContain('item-secret-456');
    expect(output).not.toContain('staple-secret-789');
    expect(output).not.toContain('7310865009999');
    expect(output).not.toContain(HOUSEHOLD_ID);
  });

  it('bevarar stabil sortering vid lika namn och sorterar å, ä, ö sist', () => {
    const places = [makePlace('p1', 'Skafferi')];
    // Två poster med samma namn men olika mängd ska behålla inbördes ordning.
    const items = [
      makeItem('Äpple', { id: 'i1', place_id: 'p1', qty_type: 'count', level: null, count: 2 }),
      makeItem('Äpple', { id: 'i2', place_id: 'p1', qty_type: 'count', level: null, count: 5 }),
      makeItem('Ål', { id: 'i3', place_id: 'p1', qty_type: 'count', level: null, count: 1 }),
      makeItem('Öl', { id: 'i4', place_id: 'p1', qty_type: 'count', level: null, count: 3 }),
      makeItem('Banan', { id: 'i5', place_id: 'p1', qty_type: 'count', level: null, count: 4 }),
    ];

    const output = formatInventoryText(places, items, [], now);

    expect(output).toContain(
      [
        'Skafferi',
        '- Banan: 4 st',
        '- Ål: 1 st',
        '- Äpple: 2 st',
        '- Äpple: 5 st',
        '- Öl: 3 st',
      ].join('\n'),
    );
    expect(output).toContain('Alltid hemma\n');
  });
});

describe('formatInventoryJson', () => {
  const now = new Date('2026-12-01T10:30:00.000Z');

  it('exporterar giltig JSON med sorterade platser, varor och staples utan känsliga fält', () => {
    const places = [
      makePlace('place-b', 'Övrigt'),
      makePlace('place-a', 'Kyl'),
    ];
    const items = [
      makeItem('Ägg', {
        id: 'item-secret-1',
        place_id: 'place-a',
        category: 'dairy',
        qty_type: 'count',
        level: null,
        count: 4,
        expires_on: '2026-12-10',
        date_kind: 'use_by',
        barcode: '1234567890123',
      }),
      makeItem('Mjölk', {
        id: 'item-secret-2',
        place_id: 'place-a',
        category: 'dairy',
        qty_type: 'level',
        level: 4,
        barcode: '9876543210987',
      }),
      makeItem('Mjöl', {
        id: 'item-secret-3',
        place_id: 'place-b',
        category: 'dry',
        qty_type: 'weight',
        level: null,
        amount: 750,
        unit: 'g',
      }),
    ];
    const staples = [
      makeStaple('staple-secret-2', 'Örtagårdssalt'),
      makeStaple('staple-secret-1', 'Olivolja'),
    ];

    const raw = formatInventoryJson(places, items, staples, now);

    // Rå JSON-text får inte innehålla några id:n, barcode eller household_id.
    expect(raw).not.toContain('place-a');
    expect(raw).not.toContain('place-b');
    expect(raw).not.toContain('item-secret-1');
    expect(raw).not.toContain('staple-secret-1');
    expect(raw).not.toContain('1234567890123');
    expect(raw).not.toContain('9876543210987');
    expect(raw).not.toContain(HOUSEHOLD_ID);

    const parsed = JSON.parse(raw) as {
      exported_at: string;
      places: Array<{ name: string; items: Array<Record<string, unknown>> }>;
      staples: Array<Record<string, unknown>>;
    };

    expect(parsed).toEqual({
      exported_at: '2026-12-01T10:30:00.000Z',
      places: [
        {
          name: 'Kyl',
          items: [
            {
              name: 'Mjölk',
              category: 'dairy',
              quantity: { type: 'level', level: 4 },
              expires_on: null,
              date_kind: null,
            },
            {
              name: 'Ägg',
              category: 'dairy',
              quantity: { type: 'count', count: 4 },
              expires_on: '2026-12-10',
              date_kind: 'use_by',
            },
          ],
        },
        {
          name: 'Övrigt',
          items: [
            {
              name: 'Mjöl',
              category: 'dry',
              quantity: { type: 'weight', amount: 750, unit: 'g' },
              expires_on: null,
              date_kind: null,
            },
          ],
        },
      ],
      staples: [{ name: 'Olivolja' }, { name: 'Örtagårdssalt' }],
    });

    for (const place of parsed.places) {
      expect(Object.keys(place)).toEqual(['name', 'items']);
      for (const item of place.items) {
        expect(item).not.toHaveProperty('id');
        expect(item).not.toHaveProperty('place_id');
        expect(item).not.toHaveProperty('household_id');
        expect(item).not.toHaveProperty('barcode');
      }
    }
    for (const staple of parsed.staples) {
      expect(Object.keys(staple)).toEqual(['name']);
    }
  });

  it('ger identisk och stabil sortering vid upprepade exporter och lika namn', () => {
    const places = [makePlace('p1', 'Skafferi')];
    const items = [
      makeItem('Kaffe', { id: 'k1', place_id: 'p1', qty_type: 'weight', level: null, amount: 250, unit: 'g' }),
      makeItem('Kaffe', { id: 'k2', place_id: 'p1', qty_type: 'weight', level: null, amount: 500, unit: 'g' }),
    ];

    const first = formatInventoryJson(places, items, [], now);
    const second = formatInventoryJson(places, items, [], now);

    expect(first).toBe(second);
    const parsed = JSON.parse(first) as {
      places: Array<{ items: Array<{ quantity: { amount: number } }> }>;
    };
    expect(parsed.places[0].items.map((item) => item.quantity.amount)).toEqual([250, 500]);
  });
});

describe('exportInventory: datummärkning', () => {
  const place = makePlace('p1', 'Kyl');
  const dated = (name: string, date_kind: Item['date_kind']) =>
    makeItem(name, { place_id: 'p1', expires_on: '2099-01-01', date_kind });

  it('text och JSON innehåller märkningen', () => {
    const items = [dated('A', 'best_before'), dated('B', 'use_by'), dated('C', null)];
    const text = formatInventoryText([place], items, []);
    expect(text).toContain('Bäst före 2099-01-01');
    expect(text).toContain('Sista förbrukningsdag 2099-01-01');
    expect(text).toContain('(Datum 2099-01-01)');
    const parsed = JSON.parse(formatInventoryJson([place], items, []));
    expect(parsed.places[0].items.map((i: { date_kind: unknown }) => i.date_kind)).toEqual(['best_before', 'use_by', null]);
  });

  it('JSON ger date_kind null utan datum', () => {
    const parsed = JSON.parse(formatInventoryJson([place], [makeItem('D', { place_id: 'p1', date_kind: 'use_by' })], []));
    expect(parsed.places[0].items[0].date_kind).toBeNull();
  });
});
