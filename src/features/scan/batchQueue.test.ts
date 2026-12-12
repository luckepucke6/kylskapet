// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LookupResult, Product } from '../products/types';
import {
  EMPTY_BATCH_QUEUE,
  loadBatchQueue,
  reduceBatchQueue,
  saveBatchQueue,
  type BatchQueueState,
} from './batchQueue';

const { lookupProduct, register, unlockScanAudio, playScanSound } = vi.hoisted(() => ({
  lookupProduct: vi.fn(),
  register: vi.fn((_receive: (barcode: string) => void) => () => {}),
  unlockScanAudio: vi.fn(),
  playScanSound: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
vi.mock('react-router-dom', () => ({ Link: () => null }));
vi.mock('../../components/BarcodeInput/BarcodeInputProvider', () => ({
  useBarcodeReceiver: () => ({ register }),
}));
vi.mock('../auth/useHousehold', () => ({ useHousehold: () => ({ householdId: 'hh-1' }) }));
vi.mock('../inventory/hooks', () => ({ usePlaces: () => ({ places: [] }) }));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({ settings: { allergies: [], diets: [], dislikes: [] }, ready: true }),
}));
vi.mock('../products/lookup', () => ({ lookupProduct }));
vi.mock('./api', () => ({ addScannedItems: vi.fn() }));
vi.mock('./scanSound', () => ({ unlockScanAudio, playScanSound }));

import { ScanBatchPage } from './ScanBatchPage';

const barcode = '01234567';
const otherBarcode = '7312345678901';
const requestId = 'c88ed568-6ace-4d54-aa4e-4e295b88116c';
const product: Product = {
  householdId: 'hh-1',
  barcode,
  name: 'Knäckebröd',
  brand: null,
  searchTerms: ['knäckebröd'],
  baseNutrition: { kcal: 350, protein: 10, carbs: 70, fat: 3, sugar: 2, salt: 1, fiber: 5 },
  nutriscore: 'b',
  nova: 2,
  packageWeightG: 500,
  defaultPlaceId: null,
  defaultLocation: 'pantry',
  category: 'bread',
  imageUrl: null,
  allergens: ['gluten'],
  traces: [],
  ingredientsText: 'Rågmjöl, salt',
  ingredientsKnown: true,
  source: 'off',
  nutritionStatus: 'ok',
};

function scan(barcodes: string[]) {
  return barcodes.reduce(
    (state, code) => reduceBatchQueue(state, { type: 'scan', barcode: code }),
    EMPTY_BATCH_QUEUE,
  );
}

describe('reduceBatchQueue', () => {
  it('räknar ihop samma kod och bevarar ordningen mellan olika koder', () => {
    const initial = scan([barcode, otherBarcode]);
    const next = reduceBatchQueue(initial, { type: 'scan', barcode });

    expect(next.entries).toEqual([
      { barcode, count: 2, status: 'queued' },
      { barcode: otherBarcode, count: 1, status: 'queued' },
    ]);
    expect(initial.entries[0].count).toBe(1);
  });

  it.each(['', '1234567', '123456789012345', '1234567x', ' 12345678'])(
    'ignorerar ogiltig streckkod %j',
    (code) => expect(scan([code])).toEqual(EMPTY_BATCH_QUEUE),
  );

  it('godtar en streckkod med 14 siffror', () => {
    expect(scan(['01234567890123']).entries).toEqual([
      { barcode: '01234567890123', count: 1, status: 'queued' },
    ]);
  });

  it('bevarar pågående och avslutat uppslag när samma kod skannas igen', () => {
    const started = reduceBatchQueue(scan([barcode]), { type: 'start', barcode });
    const repeated = reduceBatchQueue(started, { type: 'scan', barcode });
    expect(repeated.entries).toEqual([{ barcode, count: 2, status: 'looking', error: undefined }]);

    const resolved = reduceBatchQueue(repeated, {
      type: 'resolve', barcode, result: { status: 'hit', product, from: 'cache' },
    });
    const rescanned = reduceBatchQueue(resolved, { type: 'scan', barcode });
    expect(reduceBatchQueue(rescanned, { type: 'start', barcode }).entries).toEqual([
      { barcode, count: 3, status: 'hit', product, error: undefined },
    ]);
  });

  it('registrerar okänd kod, returnerat fel och avvisat uppslag var för sig', () => {
    const third = '12345678';
    let state = scan([barcode, otherBarcode, third]);
    state = reduceBatchQueue(state, {
      type: 'resolve', barcode, result: { status: 'unknown', barcode },
    });
    state = reduceBatchQueue(state, {
      type: 'resolve', barcode: otherBarcode, result: { status: 'error', message: 'Tjänsten svarar inte' },
    });
    state = reduceBatchQueue(state, { type: 'fail', barcode: third, error: 'Nätverksfel' });

    expect(state.entries).toMatchObject([
      { barcode, count: 1, status: 'unknown' },
      { barcode: otherBarcode, count: 1, status: 'error', error: 'Tjänsten svarar inte' },
      { barcode: third, count: 1, status: 'error', error: 'Nätverksfel' },
    ]);
  });

  it('räddar en okänd kod som träff och bevarar antalet och produktens allergidata', () => {
    const unknown = reduceBatchQueue(scan([barcode, otherBarcode, barcode]), {
      type: 'resolve', barcode, result: { status: 'unknown', barcode },
    });
    const rescuedProduct: Product = { ...product, source: 'manual', traces: ['sesam'] };

    const rescued = reduceBatchQueue(unknown, { type: 'rescue', barcode, product: rescuedProduct });

    expect(rescued.entries).toEqual([
      { barcode, count: 2, status: 'hit', product: rescuedProduct, error: undefined },
      { barcode: otherBarcode, count: 1, status: 'queued' },
    ]);
    expect(rescued.entries[0].product).toMatchObject({
      allergens: ['gluten'],
      traces: ['sesam'],
      ingredientsKnown: true,
    });
    expect(unknown.entries[0].status).toBe('unknown');
  });

  it('låser ändringar under sparförsöket och behåller övriga rader vid bekräftelse', () => {
    const initial = scan([barcode, otherBarcode, '12345678']);
    const pending = reduceBatchQueue(initial, { type: 'setRequestId', requestId });
    expect(reduceBatchQueue(pending, { type: 'scan', barcode })).toBe(pending);
    expect(reduceBatchQueue(pending, { type: 'remove', barcode })).toBe(pending);

    const saved = reduceBatchQueue(pending, { type: 'removeMany', barcodes: [barcode, otherBarcode] });
    expect(saved).toEqual(scan(['12345678']));
    expect(reduceBatchQueue(saved, { type: 'remove', barcode: '12345678' })).toEqual(EMPTY_BATCH_QUEUE);
    expect(reduceBatchQueue(EMPTY_BATCH_QUEUE, { type: 'restore', state: pending })).toEqual(pending);
  });
});

describe('lagring av skanningskön', () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(() => window.sessionStorage.clear());

  it('återställer träffar och request-id per hushåll och köar om pågående uppslag', () => {
    const state: BatchQueueState = {
      requestId,
      entries: [
        { barcode, count: 2, status: 'hit', product },
        { barcode: otherBarcode, count: 1, status: 'looking' },
      ],
    };

    expect(saveBatchQueue('hh-1', state)).toBeNull();
    expect(loadBatchQueue('hh-1')).toEqual({
      error: null,
      state: {
        requestId,
        entries: [state.entries[0], { barcode: otherBarcode, count: 1, status: 'queued' }],
      },
    });
    expect(loadBatchQueue('hh-2')).toEqual({ state: EMPTY_BATCH_QUEUE, error: null });
  });

  it('filtrerar ogiltiga rader och ogiltigt request-id', () => {
    const valid = { barcode, count: 1, status: 'queued' };
    const getItem = vi.fn(() => JSON.stringify({
      requestId: 'ogiltigt',
      entries: [
        null,
        { ...valid, barcode: 'fel' },
        { ...valid, count: 0 },
        { ...valid, count: 1.5 },
        { ...valid, status: 'fel' },
        { ...valid, status: 'hit', product: {} },
        { ...valid, status: 'hit', product: { ...product, barcode: otherBarcode } },
        valid,
      ],
    }));

    expect(loadBatchQueue('hh-1', { getItem })).toEqual({
      state: { entries: [valid], requestId: null }, error: null,
    });
    expect(getItem).toHaveBeenCalledExactlyOnceWith('skafferi-scan-batch:hh-1');
  });

  it.each(['{', 'null', '{"entries":{}}'])('rapporterar oläsbar sparad kö %s', (value) => {
    expect(loadBatchQueue('hh-1', { getItem: () => value })).toEqual({
      state: EMPTY_BATCH_QUEUE,
      error: 'Den sparade skanningskön kunde inte läsas.',
    });
  });

  it('rapporterar om webbläsaren blockerar läsning eller skrivning', () => {
    const blocked = () => { throw new Error('Lagring blockerad'); };

    expect(loadBatchQueue('hh-1', { getItem: blocked })).toEqual({
      state: EMPTY_BATCH_QUEUE,
      error: 'Den sparade skanningskön kunde inte läsas.',
    });
    expect(saveBatchQueue('hh-1', EMPTY_BATCH_QUEUE, { setItem: blocked })).toBe(
      'Skanningskön kunde inte sparas i den här webbläsaren.',
    );
  });
});

describe('uppslag på batchsidan', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('har högst tre samtidiga uppslag och slår inte upp samma köpost igen', async () => {
    const pending = new Map<string, (result: LookupResult) => void>();
    lookupProduct.mockImplementation((code: string) => new Promise<LookupResult>((resolve) => {
      pending.set(code, resolve);
    }));
    const third = '12345678';
    const fourth = '12345679';
    const container = document.createElement('div');
    const root = createRoot(container);
    try {
      await act(async () => root.render(createElement(ScanBatchPage)));
      expect(unlockScanAudio).not.toHaveBeenCalled();
      await act(async () => container.querySelector('button')?.click());
      expect(unlockScanAudio).toHaveBeenCalledOnce();

      // Gränsen sätts av sidans uppslagseffekt, så löftena styrs här via sidan.
      const receive = register.mock.lastCall![0];
      act(() => [barcode, otherBarcode, third, fourth, barcode].forEach(receive));
      expect(lookupProduct.mock.calls.map(([code]) => code)).toEqual([barcode, otherBarcode, third]);
      expect(container.textContent).toContain(`Väntar på uppslag: ${fourth}`);

      act(() => receive(barcode));
      expect(lookupProduct).toHaveBeenCalledTimes(3);

      await act(async () => pending.get(barcode)?.({ status: 'unknown', barcode }));
      expect(playScanSound).toHaveBeenCalledExactlyOnceWith('unknown');
      expect(container.textContent).toContain(`${barcode} × 3`);
      // En ledig plats ska räcka för att nästa streckkod ska starta.
      expect(lookupProduct.mock.calls.map(([code]) => code)).toEqual([barcode, otherBarcode, third, fourth]);
    } finally {
      act(() => root.unmount());
    }
  });
});

describe('skanningsradens detaljer', () => {
  const details = {
    placeId: 'pantry-1', category: 'bread', qtyType: 'count', count: 7,
    level: 4, amount: null, unit: null, expiresOn: '2026-12-14',
  } as const;

  it('sparar detaljer på vald rad och låser dem när ett request-id har satts', () => {
    const initial = scan([barcode, otherBarcode]);
    const next = reduceBatchQueue(initial, { type: 'setDetails', barcode, details });

    expect(next.entries).toEqual([{ ...initial.entries[0], details }, initial.entries[1]]);
    expect(initial.entries[0].details).toBeUndefined();

    const pending = reduceBatchQueue(next, { type: 'setRequestId', requestId });
    const updated = reduceBatchQueue(pending, {
      type: 'setDetails', barcode, details: { ...details, count: 9 },
    });
    expect(updated.entries[0].details).toEqual(details);
  });

  it('ökar både skanningsantalet och det redigerade antalet', () => {
    const initial = reduceBatchQueue(scan([barcode]), { type: 'setDetails', barcode, details });
    const next = reduceBatchQueue(initial, { type: 'scan', barcode });

    expect(next.entries[0]).toEqual({
      barcode, count: 2, status: 'queued', details: { ...details, count: 8 },
    });
  });

  it('slänger ogiltiga detaljer från sparade data men behåller raden och giltiga detaljer', () => {
    const [first, second] = scan([barcode, otherBarcode]).entries;
    const getItem = () => JSON.stringify({
      entries: [
        { ...first, details: { ...details, qtyType: 'weight', amount: -1, unit: 'g' } },
        { ...second, details },
      ],
    });

    expect(loadBatchQueue('hh-1', { getItem })).toEqual({
      state: { entries: [first, { ...second, details }], requestId: null }, error: null,
    });
  });

  it('slänger detaljer med ett datum som inte finns i kalendern', () => {
    const [entry] = scan([barcode]).entries;
    const getItem = () => JSON.stringify({
      entries: [{ ...entry, details: { ...details, expiresOn: '2026-02-30' } }],
    });

    expect(loadBatchQueue('hh-1', { getItem })).toEqual({
      state: { entries: [entry], requestId: null }, error: null,
    });
  });

  it('återställer en äldre sparad produkt utan defaultPlaceId med null', () => {
    const legacyProduct: Partial<Product> = { ...product };
    delete legacyProduct.defaultPlaceId;
    const getItem = () => JSON.stringify({
      entries: [{ barcode, count: 2, status: 'hit', product: legacyProduct }],
    });

    expect(loadBatchQueue('hh-1', { getItem })).toEqual({
      state: { entries: [{ barcode, count: 2, status: 'hit', product }], requestId: null },
      error: null,
    });
  });
});
