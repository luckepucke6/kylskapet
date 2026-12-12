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
  type BatchQueueAction,
  type BatchQueueState,
} from './batchQueue';

const { addScannedItems, lookupProduct, register, unlockScanAudio, playScanSound } = vi.hoisted(() => ({
  addScannedItems: vi.fn(),
  lookupProduct: vi.fn(),
  register: vi.fn((_receive: (barcode: string) => void) => () => {}),
  unlockScanAudio: vi.fn(),
  playScanSound: vi.fn(),
}));

vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock('react-router-dom', () => ({ Link: () => null }));
vi.mock('../../components/BarcodeInput/BarcodeInputProvider', () => ({
  useBarcodeReceiver: () => ({ register }),
}));
vi.mock('../auth/useHousehold', () => ({ useHousehold: () => ({ householdId: 'hh-1' }) }));
vi.mock('../inventory/hooks', () => ({ usePlaces: () => ({ places: [pantry] }) }));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({ settings: { allergies: [], diets: [], dislikes: [] }, ready: true }),
}));
vi.mock('../products/lookup', () => ({ lookupProduct }));
vi.mock('./api', () => ({ addScannedItems }));
vi.mock('./scanSound', () => ({ unlockScanAudio, playScanSound }));

import { ScanBatchPage } from './ScanBatchPage';

const pantry = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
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
  it('skapar en rad per skanning och bevarar ordningen mellan olika koder', () => {
    const initial = scan([barcode, otherBarcode]);
    const next = reduceBatchQueue(initial, { type: 'scan', barcode });

    expect(next.rows).toHaveLength(3);
    expect(next.rows.map(({ barcode: code, count, quick }) => ({ barcode: code, count, quick }))).toEqual([
      { barcode, count: 1, quick: 'level' },
      { barcode: otherBarcode, count: 1, quick: 'level' },
      { barcode, count: 1, quick: 'level' },
    ]);
    expect(new Set(next.rows.map((row) => row.id)).size).toBe(3);
    expect(initial.rows).toHaveLength(2);
    expect(next.lookups).toEqual({
      [barcode]: { status: 'pending' },
      [otherBarcode]: { status: 'pending' },
    });
  });

  it('ger två egna rader när samma kod skannas två gånger före nivåvalet', () => {
    const { rows } = scan([barcode, barcode]);

    expect(rows).toMatchObject([
      { barcode, count: 1, quick: 'level' },
      { barcode, count: 1, quick: 'level' },
    ]);
    expect(rows[0].id).not.toBe(rows[1].id);
  });

  it('behåller uppslaget så länge en rad med samma kod finns kvar', () => {
    const initial = scan([barcode, barcode, otherBarcode]);
    const [first, second, other] = initial.rows;
    const remaining = reduceBatchQueue(initial, { type: 'remove', id: first.id });

    expect(remaining.rows).toEqual([second, other]);
    expect(remaining.lookups).toEqual(initial.lookups);

    const lastRemoved = reduceBatchQueue(remaining, { type: 'remove', id: second.id });
    expect(lastRemoved.rows).toEqual([other]);
    expect(lastRemoved.lookups).toEqual({ [otherBarcode]: { status: 'pending' } });
  });

  it.each(['', '1234567', '123456789012345', '1234567x', ' 12345678'])(
    'ignorerar ogiltig streckkod %j',
    (code) => expect(scan([code])).toEqual(EMPTY_BATCH_QUEUE),
  );

  it('godtar en streckkod med 14 siffror', () => {
    expect(scan(['01234567890123']).rows).toMatchObject([
      { barcode: '01234567890123', count: 1, quick: 'level' },
    ]);
  });

  it('återanvänder ett enda uppslag per kod när samma kod skannas igen', () => {
    const scanned = scan([barcode, barcode, barcode]);
    expect(scanned.lookups).toEqual({ [barcode]: { status: 'pending' } });

    const started = reduceBatchQueue(scanned, { type: 'start', barcode });
    expect(started.lookups).toEqual({ [barcode]: { status: 'loading' } });
    expect(reduceBatchQueue(started, { type: 'start', barcode })).toBe(started);

    const resolved = reduceBatchQueue(started, {
      type: 'resolve', barcode, result: { status: 'hit', product, from: 'cache' },
    });
    expect(resolved.rows).toEqual(scanned.rows);
    expect(resolved.rows).toHaveLength(3);
    expect(resolved.rows.map((row) => resolved.lookups[row.barcode])).toEqual([
      { status: 'found', product },
      { status: 'found', product },
      { status: 'found', product },
    ]);
    expect(reduceBatchQueue(resolved, { type: 'start', barcode })).toBe(resolved);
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

    expect(state.lookups).toEqual({
      [barcode]: { status: 'unknown' },
      [otherBarcode]: { status: 'error', error: 'Tjänsten svarar inte' },
      [third]: { status: 'error', error: 'Nätverksfel' },
    });
  });

  it('räddar en okänd kod som träff och bevarar antalet och produktens allergidata', () => {
    const unknown = reduceBatchQueue(scan([barcode, otherBarcode, barcode]), {
      type: 'resolve', barcode, result: { status: 'unknown', barcode },
    });
    const rescuedProduct: Product = { ...product, source: 'manual', traces: ['sesam'] };

    const rescued = reduceBatchQueue(unknown, { type: 'rescue', barcode, product: rescuedProduct });

    expect(rescued.rows).toHaveLength(3);
    expect(rescued.lookups[barcode]).toEqual({ status: 'found', product: rescuedProduct });
    expect(rescued.lookups[barcode].product).toMatchObject({
      allergens: ['gluten'],
      traces: ['sesam'],
      ingredientsKnown: true,
    });
    expect(unknown.lookups[barcode].status).toBe('unknown');
  });

  it('låser ändringar under sparförsöket och behåller övriga rader vid bekräftelse', () => {
    const initial = scan([barcode, otherBarcode, '12345678']);
    const pending = reduceBatchQueue(initial, { type: 'setRequestId', requestId });
    expect(reduceBatchQueue(pending, { type: 'scan', barcode })).toBe(pending);
    expect(reduceBatchQueue(pending, { type: 'remove', id: initial.rows[0].id })).toBe(pending);

    expect(reduceBatchQueue(pending, {
      type: 'removeMany', ids: initial.rows.slice(0, 2).map((row) => row.id),
    })).toBe(pending);
    const saved = reduceBatchQueue(
      reduceBatchQueue(pending, { type: 'setRequestId', requestId: null }),
      { type: 'removeMany', ids: initial.rows.slice(0, 2).map((row) => row.id) },
    );
    expect(saved.rows.map((row) => row.barcode)).toEqual(['12345678']);
    expect(saved.lookups).toEqual({ '12345678': { status: 'pending' } });
    const emptied = reduceBatchQueue(saved, { type: 'remove', id: saved.rows[0].id });
    expect(emptied).toEqual(EMPTY_BATCH_QUEUE);
    expect(reduceBatchQueue(EMPTY_BATCH_QUEUE, { type: 'restore', state: pending })).toEqual(pending);
  });
});

describe('lagring av skanningskön', () => {
  beforeEach(() => window.sessionStorage.clear());
  afterEach(() => window.sessionStorage.clear());

  it('återställer träffar och request-id per hushåll och köar om pågående uppslag', () => {
    const state: BatchQueueState = {
      requestId,
      rows: [
        { id: 'one', barcode, count: 2, quick: 'done' },
        { id: 'two', barcode: otherBarcode, count: 1, quick: 'level' },
      ],
      lookups: {
        [barcode]: { status: 'found', product },
        [otherBarcode]: { status: 'loading' },
      },
    };

    expect(saveBatchQueue('hh-1', state)).toBeNull();
    expect(loadBatchQueue('hh-1')).toEqual({
      error: null,
      state: {
        requestId,
        rows: state.rows,
        lookups: {
          [barcode]: { status: 'found', product },
          [otherBarcode]: { status: 'pending' },
        },
      },
    });
    expect(loadBatchQueue('hh-2')).toEqual({ state: EMPTY_BATCH_QUEUE, error: null });
  });

  it('filtrerar ogiltiga rader och ogiltigt request-id', () => {
    const valid = { id: 'valid-row', barcode, count: 1, quick: 'level' };
    const getItem = vi.fn(() => JSON.stringify({
      version: 2,
      requestId: 'ogiltigt',
      rows: [
        null,
        { ...valid, barcode: 'fel' },
        { ...valid, count: 0 },
        { ...valid, count: 1.5 },
        { ...valid, quick: 'fel' },
        valid,
      ],
      lookups: {},
    }));

    expect(loadBatchQueue('hh-1', { getItem })).toEqual({
      state: { rows: [valid], lookups: { [barcode]: { status: 'pending' } } }, error: null,
    });
    expect(getItem).toHaveBeenCalledExactlyOnceWith('skafferi-scan-batch:hh-1');
  });

  it.each(['{', 'null', '{"version":2,"rows":{},"lookups":{}}'])('rapporterar oläsbar sparad kö %s', (value) => {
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
      const startedCodes = lookupProduct.mock.calls.map(([code]) => code);
      expect(startedCodes).toHaveLength(3);
      expect(new Set(startedCodes).size).toBe(3);

      act(() => receive(barcode));
      expect(lookupProduct).toHaveBeenCalledTimes(3);

      await act(async () => pending.get(barcode)?.({ status: 'unknown', barcode }));
      expect(playScanSound).toHaveBeenCalledExactlyOnceWith('unknown');
      // En ledig plats ska räcka för att nästa streckkod ska starta.
      expect(lookupProduct).toHaveBeenCalledTimes(4);
      expect(new Set(lookupProduct.mock.calls.map(([code]) => code)).size).toBe(4);
    } finally {
      act(() => root.unmount());
    }
  });

  async function checkBatchSave(defaultPlaceId: string | null) {
    const foundProduct = { ...product, defaultPlaceId };
    lookupProduct.mockResolvedValue({ status: 'hit', product: foundProduct, from: 'cache' });
    addScannedItems.mockResolvedValue(undefined);
    const container = document.createElement('div');
    const root = createRoot(container);
    const button = (label: string) => [...container.querySelectorAll('button')]
      .find((element) => element.textContent?.trim() === label)!;
    try {
      await act(async () => root.render(createElement(ScanBatchPage)));
      await act(async () => button('Starta skanning').click());
      const receive = register.mock.lastCall![0];
      await act(async () => receive(barcode));
      act(() => container.querySelector<HTMLButtonElement>('[role="radio"][aria-label="½"]')!.click());

      // Nästa exemplar hamnar i kön medan den första raden väntar på bäst före.
      await act(async () => receive(barcode));
      expect(container.textContent).toContain('1 till väntar');
      expect(lookupProduct).toHaveBeenCalledTimes(1);

      const found = container.querySelector('[aria-labelledby="scan-found-title"]')!;
      const groups = found.querySelectorAll(':scope > ul > li');
      expect(groups).toHaveLength(1);
      expect(groups[0].textContent).toContain('Knäckebröd');
      expect([...groups[0].querySelectorAll('li > p')].map((row) => row.textContent)).toEqual([
        '½ kvar', 'Oöppnad · 1 st',
      ]);
      await act(async () => button('Lägg till alla (2)').click());

      expect(addScannedItems).toHaveBeenCalledExactlyOnceWith([
        expect.objectContaining({ barcode, placeId: pantry.id, scans: 1, qtyType: 'level', level: 2 }),
        expect.objectContaining({ barcode, placeId: pantry.id, scans: 1, qtyType: 'count', count: 1 }),
      ], expect.any(String));
    } finally {
      act(() => root.unmount());
    }
  }

  it('grupperar samma produkt, köar nästa skanning och skickar en post per rad', async () => {
    await checkBatchSave(pantry.id);
  });

  // Snabbvalet sparar en tom plats, vilket hindrar Lägg till alla trots att Skafferi finns.
  it('använder en befintlig skafferiplats när produkten saknar sparad standardplats', async () => {
    await checkBatchSave(null);
  });
});

describe('skanningsradens detaljer', () => {
  const details = {
    placeId: 'pantry-1', category: 'bread', qtyType: 'count', count: 7,
    level: 4, amount: null, unit: null, expiresOn: '2026-12-14',
  } as const;

  it('sparar detaljer på vald rad och låser dem när ett request-id har satts', () => {
    const initial = scan([barcode, otherBarcode]);
    const firstId = initial.rows[0].id;
    const next = reduceBatchQueue(initial, { type: 'setDetails', id: firstId, details });

    expect(next.rows).toEqual([{ ...initial.rows[0], details, quick: 'done' }, initial.rows[1]]);
    expect(initial.rows[0].details).toBeUndefined();

    const pending = reduceBatchQueue(next, { type: 'setRequestId', requestId });
    const updated = reduceBatchQueue(pending, {
      type: 'setDetails', id: firstId, details: { ...details, count: 9 },
    });
    expect(updated).toBe(pending);
  });

  function unknownQueue() {
    return reduceBatchQueue(scan([barcode]), {
      type: 'resolve', barcode, result: { status: 'unknown', barcode },
    });
  }

  it('sparar detaljer på en rad med okänt uppslag', () => {
    const initial = unknownQueue();
    const [row] = initial.rows;
    const edited = reduceBatchQueue(initial, { type: 'setDetails', id: row.id, details });

    expect(edited.rows).toEqual([{ ...row, quick: 'done', details }]);
    expect(edited.lookups[barcode]).toEqual({ status: 'unknown' });
  });

  it('behåller radens detaljer när samma streckkod räddas', () => {
    const initial = unknownQueue();
    const [row] = initial.rows;
    const edited = reduceBatchQueue(initial, { type: 'setDetails', id: row.id, details });
    const rescuedProduct: Product = { ...product, source: 'manual' };

    const rescued = reduceBatchQueue(edited, { type: 'rescue', barcode, product: rescuedProduct });

    expect(rescued.rows).toEqual([{ ...row, quick: 'done', details }]);
    expect(rescued.lookups[barcode]).toEqual({ status: 'found', product: rescuedProduct });
  });

  it('ändrar bara vald rad när flera rader har samma streckkod', () => {
    const initial = scan([barcode, barcode]);
    const [first, second] = initial.rows;
    const firstDetails = { ...details, count: 2 };
    const previous = reduceBatchQueue(initial, { type: 'setDetails', id: first.id, details: firstDetails });

    const edited = reduceBatchQueue(previous, { type: 'setDetails', id: second.id, details });

    expect(edited.rows).toEqual([
      { ...first, quick: 'done', details: firstDetails },
      { ...second, quick: 'done', details },
    ]);
  });

  it('räknar upp en färdig antalsrad och skapar en ny rad efter en färdig nivårad', () => {
    const initial = scan([barcode]);
    const [row] = initial.rows;
    // Redigerat antal och antal skanningar ska båda öka från sina egna värden.
    const count = reduceBatchQueue(initial, { type: 'setDetails', id: row.id, details });
    const repeatedCount = reduceBatchQueue(count, { type: 'scan', barcode });
    expect(repeatedCount.rows).toEqual([{
      ...row, quick: 'done', count: 2, details: { ...details, count: 8 },
    }]);

    const level = reduceBatchQueue(initial, {
      type: 'setDetails', id: row.id, details: { ...details, qtyType: 'level', level: 2, count: 1 },
    });
    const repeatedLevel = reduceBatchQueue(level, { type: 'scan', barcode });
    expect(repeatedLevel.rows).toEqual([
      level.rows[0],
      { id: expect.any(String), barcode, count: 1, quick: 'level' },
    ]);
    expect(repeatedLevel.rows[1].id).not.toBe(row.id);
  });

  it('ökar antal och detaljer efter att oöppnad valts', () => {
    const initial = scan([barcode]);
    const level = reduceBatchQueue(initial, { type: 'quickLevel', id: initial.rows[0].id, choice: 'unopened' });
    const next = reduceBatchQueue(initial, { type: 'scan', barcode });

    const repeated = reduceBatchQueue(level, { type: 'scan', barcode });
    expect(repeated.rows).toEqual([{
      ...level.rows[0], count: 2, details: { ...level.rows[0].details, count: 2 },
    }]);
    expect(next.rows).toHaveLength(2);
    expect(level.rows[0].details?.count).toBe(1);
  });

  it('lägger till en rad som väntar på nivå när senaste exemplaret är halvfullt', () => {
    const initial = scan([barcode]);
    const half = reduceBatchQueue(initial, { type: 'quickLevel', id: initial.rows[0].id, choice: 2 });
    const next = reduceBatchQueue(half, { type: 'scan', barcode });

    expect(next.rows).toMatchObject([
      { id: initial.rows[0].id, count: 1, quick: 'expiry', details: { qtyType: 'level', level: 2 } },
      { barcode, count: 1, quick: 'level' },
    ]);
    expect(next.rows[1].id).not.toBe(next.rows[0].id);
  });

  it('räknar bara upp den senaste raden även när en äldre rad är oöppnad', () => {
    const initial = scan([barcode, barcode]);
    const [first, second] = initial.rows;
    const unopened = reduceBatchQueue(initial, { type: 'quickLevel', id: first.id, choice: 'unopened' });
    const half = reduceBatchQueue(unopened, { type: 'quickLevel', id: second.id, choice: 2 });
    const next = reduceBatchQueue(half, { type: 'scan', barcode });

    expect(next.rows.slice(0, 2)).toEqual(half.rows);
    expect(next.rows).toHaveLength(3);
    expect(next.rows[2]).toMatchObject({ barcode, count: 1, quick: 'level' });

    const newest = reduceBatchQueue(next, { type: 'quickLevel', id: next.rows[2].id, choice: 'unopened' });
    const done = reduceBatchQueue(newest, { type: 'quickSkipExpiry', id: next.rows[2].id });
    const repeated = reduceBatchQueue(done, { type: 'scan', barcode });

    expect(repeated.rows.slice(0, 2)).toEqual(half.rows);
    expect(repeated.rows).toHaveLength(3);
    expect(repeated.rows[2]).toMatchObject({ id: next.rows[2].id, count: 2, quick: 'done', details: { count: 2 } });
  });

  it('ignorerar alla snabbval medan request-id är satt', () => {
    const initial = scan([barcode]);
    const id = initial.rows[0].id;
    const expiry = reduceBatchQueue(initial, { type: 'quickLevel', id, choice: 'unopened' });
    const pending = reduceBatchQueue(expiry, { type: 'setRequestId', requestId });
    const actions: BatchQueueAction[] = [
      { type: 'quickLevel', id, choice: 2 },
      { type: 'quickExpiry', id, date: '2026-12-19' },
      { type: 'quickSkipExpiry', id },
    ];

    for (const action of actions) {
      expect(reduceBatchQueue(pending, action)).toBe(pending);
    }
  });

  it('ger äldre rader egna id:n och behåller antal, detaljer och uppslag', () => {
    const legacy = [
      { barcode, count: 7, status: 'hit', product, details },
      { barcode: otherBarcode, count: 3, status: 'looking', details: { ...details, count: 3 } },
    ];
    const restored = loadBatchQueue('hh-1', { getItem: () => JSON.stringify(legacy) });

    expect(restored.error).toBeNull();
    expect(restored.state.rows).toEqual(legacy.map((entry) => ({
      id: expect.any(String), barcode: entry.barcode, count: entry.count, quick: 'done', details: entry.details,
    })));
    const ids = restored.state.rows.map((row) => row.id);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(2);
    expect(restored.state.lookups).toEqual({
      [barcode]: { status: 'found', product },
      [otherBarcode]: { status: 'pending' },
    });
  });

  it('slänger ogiltiga detaljer från sparade data men behåller raden och giltiga detaljer', () => {
    const [first, second] = scan([barcode, otherBarcode]).rows;
    const getItem = () => JSON.stringify({
      entries: [
        { barcode: first.barcode, count: first.count, status: 'queued', details: { ...details, qtyType: 'weight', amount: -1, unit: 'g' } },
        { barcode: second.barcode, count: second.count, status: 'queued', details },
      ],
    });

    const restored = loadBatchQueue('hh-1', { getItem });
    expect(restored.error).toBeNull();
    expect(restored.state.rows).toMatchObject([
      { barcode, quick: 'done' },
      { barcode: otherBarcode, quick: 'done', details },
    ]);
    expect(restored.state.lookups).toEqual({
      [barcode]: { status: 'pending' },
      [otherBarcode]: { status: 'pending' },
    });
  });

  it('slänger detaljer med ett datum som inte finns i kalendern', () => {
    const getItem = () => JSON.stringify([
      { barcode, count: 1, status: 'queued', details: { ...details, expiresOn: '2026-02-30' } },
    ]);
    const restored = loadBatchQueue('hh-1', { getItem });
    expect(restored.state.rows).toMatchObject([{ barcode, count: 1, quick: 'done' }]);
    expect(restored.state.rows[0].details).toBeUndefined();
  });

  it('återställer en äldre sparad produkt utan defaultPlaceId med null', () => {
    const legacyProduct: Partial<Product> = { ...product };
    delete legacyProduct.defaultPlaceId;
    const getItem = () => JSON.stringify({
      entries: [{ barcode, count: 2, status: 'hit', product: legacyProduct }],
    });

    const restored = loadBatchQueue('hh-1', { getItem });
    expect(restored.error).toBeNull();
    expect(restored.state.rows).toMatchObject([{ barcode, count: 2, quick: 'done' }]);
    expect(restored.state.rows[0].id).toBeTruthy();
    expect(restored.state.lookups[barcode]).toEqual({ status: 'found', product });
  });
});
