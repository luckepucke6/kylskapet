import { describe, expect, it } from 'vitest';
import { formatInventoryText } from './exportInventory';
import type { Item, Place } from './types';

const fridge: Place = { id: 'f', household_id: 'h', name: 'Kylen', kind: 'fridge', sort_order: 0 };
const freezer: Place = { id: 'z', household_id: 'h', name: 'Frysen', kind: 'freezer', sort_order: 1 };
const item = (o: Partial<Item>): Item => ({
  id: 'i', household_id: 'h', place_id: 'f', name: 'Matlåda', category: 'other', qty_type: 'level',
  level: 2, count: null, amount: null, unit: null, expires_on: null, barcode: null, image_url: null,
  nutrition: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...o,
});
const now = new Date('2026-12-13T12:00:00Z');

describe('textexport med tider', () => {
  it('vara utan tider får inga tidsrader', () => {
    const out = formatInventoryText([fridge], [item({})], [], now);
    expect(out).not.toMatch(/Tillagad|Tillagningstid|Kyl(start|tid)|Påminnelse/);
  });

  it('två matlådor med olika tider', () => {
    const out = formatInventoryText([fridge], [
      item({ id: '1', name: 'Matlåda A', cooked_at: '2026-12-12T10:00:00Z', chilled_at: '2026-12-12T12:00:00Z', reminder_on: '2026-12-15' }),
      item({ id: '2', name: 'Matlåda B', cooked_at: null, chilled_at: null, reminder_on: '2026-12-10' }),
    ], [], now);
    expect(out).toContain('Tillagad 2026-12-12');
    expect(out).toContain('Kylstart 2026-12-12');
    expect(out).toContain('Påminnelse 2026-12-15 · 2 dagar kvar');
    expect(out).toContain('Tillagningstid okänd');
    expect(out).toContain('Kyltid okänd');
    expect(out).toContain('Påminnelsen har passerat · 2026-12-10');
  });

  it('flyttad ur kylen: ingen pågående kylperiod, cooked_at kvar', () => {
    const out = formatInventoryText([freezer], [item({ place_id: 'z', cooked_at: '2026-12-12T10:00:00Z', chilled_at: null })], [], now);
    expect(out).toContain('Tillagad 2026-12-12');
    expect(out).toContain('Ingen pågående kylperiod');
    expect(out).toContain('Ingen påminnelse');
  });
});
