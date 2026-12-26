// Typtester för ItemUpdate. Kontrolleras av `npx tsc -b`, inte av vitest.
import { describe, expect, it } from 'vitest';
import { updateItem } from './api';
import type { ItemUpdate } from './types';

// @ts-expect-error datum utan date_kind
const dateOnly: ItemUpdate = { expires_on: '2026-12-31' };
// @ts-expect-error datum med date_kind måste gå via updateItemDate
const dateWithKind: ItemUpdate = { expires_on: '2026-12-31', date_kind: 'use_by' };
// @ts-expect-error bara rensat datum
const clearDateOnly: ItemUpdate = { expires_on: null };
// @ts-expect-error bara date_kind
const kindOnly: ItemUpdate = { date_kind: 'use_by' };

// Tillåtna uppdateringar
const countOnly: ItemUpdate = { count: 1 };
const clearBoth: ItemUpdate = { expires_on: null, date_kind: null };

// Anropas aldrig: finns bara för typkontrollen.
function neverCalled(id: string) {
  // @ts-expect-error updateItem får inte sätta datum
  return updateItem(id, { expires_on: '2026-12-31' });
}

describe('ItemUpdate', () => {
  it('kontrolleras av tsc', () => {
    // Referenserna hindrar fel om oanvända variabler.
    expect([dateOnly, dateWithKind, clearDateOnly, kindOnly, countOnly, clearBoth, neverCalled]).toHaveLength(7);
  });
});
