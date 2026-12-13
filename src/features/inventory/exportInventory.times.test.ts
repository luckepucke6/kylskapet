import { describe, expect, it } from 'vitest';
import { formatInventoryJson } from './exportInventory';
import type { Item, Place } from './types';

const place: Place = { id: 'p', household_id: 'h', name: 'Kyl', kind: 'custom', sort_order: 0 };
const item = (overrides: Partial<Item>): Item => ({
  id: 'i', household_id: 'h', place_id: 'p', name: 'Gryta', category: 'other', qty_type: 'level',
  level: 2, count: null, amount: null, unit: null, expires_on: null, barcode: null, image_url: null,
  nutrition: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...overrides,
});

describe('JSON-export av tider', () => {
  const now = new Date('2026-12-01T10:30:00.000Z');
  const parse = (i: Item) => JSON.parse(formatInventoryJson([place], [i], [], now)) as { places: { items: Record<string, unknown>[] }[] };

  it('innehåller cooked_at, chilled_at och reminder_on', () => {
    const out = parse(item({ cooked_at: '2026-11-30T18:00:00Z', chilled_at: '2026-11-30T20:00:00Z', reminder_on: '2026-12-03' }));
    expect(out.places[0].items[0]).toMatchObject({ cooked_at: '2026-11-30T18:00:00Z', chilled_at: '2026-11-30T20:00:00Z', reminder_on: '2026-12-03' });
  });

  it('exporterar null för okänd kyltid', () => {
    const out = parse(item({ cooked_at: '2026-11-30T18:00:00Z', chilled_at: null, reminder_on: null }));
    expect(out.places[0].items[0]).toMatchObject({ chilled_at: null, reminder_on: null });
  });
});
