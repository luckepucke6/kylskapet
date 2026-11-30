import { describe, expect, it } from 'vitest';
import type { Item } from '../inventory/types';
import { buildUsage, type Recipe } from './usage';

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

  it('defaults unclear count quantities to one and leaves unknown weight amounts untouched', () => {
    const withUnclearAmounts: Recipe = {
      ...recipe,
      uses: [
        { item_id: 'count-item', name: 'Ägg', amount_note: 'några stycken' },
        { item_id: 'weight-item', name: 'Mjöl', amount_note: 'en näve' },
      ],
    };

    expect(buildUsage(withUnclearAmounts, items)).toEqual([
      { item_id: 'count-item', count: 1 },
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
      { item_id: 'count-item', count: 1 },
      { item_id: 'count-item', count: 1 },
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
    expect(buildUsage(r, items)).toEqual([
      { item_id: 'count-item', count: 2 },
      { item_id: 'count-item', count: 1 },
      { item_id: 'weight-item', amount: 500 },
      { item_id: 'weight-item', amount: 300 },
      { item_id: 'weight-item', amount: 1500 },
    ]);
  });
});
