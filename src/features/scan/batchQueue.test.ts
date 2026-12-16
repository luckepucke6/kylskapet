// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LookupResult, Product } from '../products/types';
import {
  EMPTY_BATCH_QUEUE,
  MAX_BATCH_SCANS,
  MAX_BATCH_ROWS,
  loadBatchQueue,
  reduceBatchQueue,
  saveBatchQueue,
  totalBatchScans,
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
vi.mock('../inventory/hooks', () => ({ usePlaces: () => ({ places: [pantry] }), useItemMemory: () => ({ memory: [], loading: false, error: null }) }));
vi.mock('../settings/hooks', () => ({
  useSettings: () => ({ settings: { allergies: [], diets: [], dislikes: [] }, ready: true }),
}));
vi.mock('../products/lookup', () => ({ lookupProduct }));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: addScannedItems } }));
vi.mock('./scanSound', () => ({ unlockScanAudio, playScanSound }));

import { ScanBatchPage } from './ScanBatchPage';

const pantry = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const OK = { error: null, status: 200 };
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
const details = {
  placeId: 'pantry-1', category: 'bread', qtyType: 'count', count: 7,
  level: 4, amount: null, unit: null, expiresOn: '2026-12-14',
} as const;

function scan(barcodes: string[]) {
  return barcodes.reduce(
    (state, code) => reduceBatchQueue(state, { type: 'scan', barcode: code }),
    EMPTY_BATCH_QUEUE,
  );
}

describe('reduceBatchQueue', () => {
  it('skapar tre rader i ordningen A, B, A när två koder växlar', () => {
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

  it('ger tre egna rader när samma kod skannas tre gånger', () => {
    const state = scan([barcode, barcode, barcode]);

    expect(state.rows).toMatchObject([
      { barcode, count: 1, quick: 'level' },
      { barcode, count: 1, quick: 'level' },
      { barcode, count: 1, quick: 'level' },
    ]);
    expect(new Set(state.rows.map((row) => row.id)).size).toBe(3);
    expect(state.lookups).toEqual({ [barcode]: { status: 'pending' } });
  });

  it('ignorerar en ny skanning när kön har 200 rader', () => {
    const full = scan(Array.from({ length: MAX_BATCH_ROWS }, () => barcode));

    expect(full.rows).toHaveLength(200);
    expect(reduceBatchQueue(full, { type: 'scan', barcode: otherBarcode })).toBe(full);
  });

  it('lägger till en rad när kön har 199 rader', () => {
    const initial = scan(Array.from({ length: MAX_BATCH_ROWS - 1 }, () => barcode));
    const next = reduceBatchQueue(initial, { type: 'scan', barcode });

    expect(initial.rows).toHaveLength(199);
    expect(next.rows).toEqual([
      ...initial.rows,
      { id: expect.any(String), barcode, count: 1, quick: 'level' },
    ]);
    expect(next.rows).toHaveLength(200);
    expect(new Set(next.rows.map((row) => row.id)).size).toBe(200);
  });

  it('vägrar skanning när summan nått maxantalet skanningar', () => {
    const initial: BatchQueueState = {
      rows: [{ id: 'row-1', barcode, count: MAX_BATCH_SCANS, quick: 'level' }],
      lookups: {},
    };

    expect(totalBatchScans(initial.rows)).toBe(MAX_BATCH_SCANS);
    expect(reduceBatchQueue(initial, { type: 'scan', barcode: otherBarcode })).toBe(initial);
  });

  it('tillåter skanning när summan är ett under maxantalet skanningar', () => {
    const initial: BatchQueueState = {
      rows: [{ id: 'row-1', barcode, count: MAX_BATCH_SCANS - 1, quick: 'level' }],
      lookups: {},
    };
    const next = reduceBatchQueue(initial, { type: 'scan', barcode: otherBarcode });

    expect(next).not.toBe(initial);
    expect(next.rows).toHaveLength(2);
    expect(totalBatchScans(next.rows)).toBe(MAX_BATCH_SCANS);
  });

  it('räknar ihop skanningsantalet för alla rader', () => {
    expect(totalBatchScans([{ count: 250 }, { count: 749 }])).toBe(999);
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
  const queueKey = 'skafferi-scan-batch:hh-1';
  const backupKey = 'skafferi-scan-batch:hh-1:backup';
  const extraBackupKey = /^skafferi-scan-batch:hh-1:backup:\d+(?::|$)/;
  const validRow = { id: 'valid-row', barcode, count: 1, quick: 'level' };
  const unreadableError = 'Den sparade skanningskön kunde inte läsas. En kopia har sparats.';

  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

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

  it('läser in en äldre summerad rad med tre exemplar oförändrad', () => {
    const state = {
      rows: [{ ...validRow, count: 3, quick: 'done' }],
      lookups: { [barcode]: { status: 'pending' } },
    };
    // Lägg in en kö som sparades när flera skanningar summerades på samma rad.
    window.localStorage.setItem(queueKey, JSON.stringify({ version: 2, ...state }));

    expect(loadBatchQueue('hh-1')).toEqual({ state, error: null });
  });

  it('bevarar olika bäst före-datum för två rader med samma streckkod', () => {
    const initial = scan([barcode, barcode]);
    const [first, second] = initial.rows;
    const firstLevel = reduceBatchQueue(initial, { type: 'quickLevel', id: first.id, choice: 'unopened' });
    const firstDated = reduceBatchQueue(firstLevel, { type: 'quickExpiry', id: first.id, date: '2026-12-14' });
    const secondLevel = reduceBatchQueue(firstDated, { type: 'quickLevel', id: second.id, choice: 2 });
    const dated = reduceBatchQueue(secondLevel, { type: 'quickExpiry', id: second.id, date: '2026-12-19' });

    expect(saveBatchQueue('hh-1', dated)).toBeNull();
    const restored = loadBatchQueue('hh-1');

    expect(restored).toEqual({ state: dated, error: null });
    expect(restored.state.rows).toMatchObject([
      { id: first.id, barcode, count: 1, quick: 'done', details: { expiresOn: '2026-12-14' } },
      { id: second.id, barcode, count: 1, quick: 'done', details: { expiresOn: '2026-12-19' } },
    ]);
    expect(second.id).not.toBe(first.id);
  });

  it('behåller giltiga rader och sparar en kopia när andra rader förkastas', () => {
    const raw = JSON.stringify({
      version: 2,
      requestId: 'ogiltigt',
      rows: [
        null,
        { ...validRow, barcode: 'fel' },
        { ...validRow, count: 0 },
        { ...validRow, count: 1.5 },
        { ...validRow, quick: 'fel' },
        validRow,
      ],
      lookups: {},
    }, null, 2);
    window.localStorage.setItem(queueKey, raw);

    expect(loadBatchQueue('hh-1')).toEqual({
      state: { rows: [validRow], lookups: { [barcode]: { status: 'pending' } } },
      error: 'Några sparade rader kunde inte läsas. En kopia har sparats.',
    });
    expect(window.localStorage.getItem(backupKey)).toBe(raw);
  });

  it.each(['{', 'null', '{"version":2,"rows":{},"lookups":{}}', '{"version":"okänd","rows":[],"lookups":{}}'])(
    'rapporterar oläsbar sparad kö och kopierar råsträngen %s',
    (raw) => {
      window.localStorage.setItem(queueKey, raw);

      expect(loadBatchQueue('hh-1')).toEqual({ state: EMPTY_BATCH_QUEUE, error: unreadableError });
      expect(window.localStorage.getItem(backupKey)).toBe(raw);
    },
  );

  it('bevarar en befintlig säkerhetskopia och sparar nya råvärden under egna tidsstämplade nycklar', () => {
    window.localStorage.setItem(backupKey, 'ursprunglig kopia');

    // Också två inläsningar vid samma tidpunkt behöver varsin kopia.
    const now = vi.spyOn(Date, 'now').mockReturnValue(1797033600000);
    try {
      for (const raw of ['{', '[']) {
        window.localStorage.setItem(queueKey, raw);
        expect(loadBatchQueue('hh-1')).toEqual({ state: EMPTY_BATCH_QUEUE, error: unreadableError });
        expect(window.localStorage.getItem(queueKey)).toBe(raw);
      }
    } finally {
      now.mockRestore();
    }

    expect(window.localStorage.getItem(backupKey)).toBe('ursprunglig kopia');
    const copies = Object.keys(window.localStorage)
      .filter((key) => extraBackupKey.test(key))
      .map((key) => window.localStorage.getItem(key));
    expect(copies).toEqual(expect.arrayContaining(['{', '[']));
  });

  it.each([
    ['rader', { rows: [validRow], lookups: {} }],
    ['ett äldre entries-fält', { entries: [{ barcode, count: 1, status: 'queued' }] }],
  ])('behandlar version 3 med %s som oläsbar', (_description, queue) => {
    // Versionsnumret gäller även om kön innehåller ett äldre fält.
    const raw = JSON.stringify({ version: 3, ...queue });
    window.localStorage.setItem(queueKey, raw);

    expect.soft(loadBatchQueue('hh-1')).toEqual({ state: EMPTY_BATCH_QUEUE, error: unreadableError });
    expect(window.localStorage.getItem(backupKey)).toBe(raw);
  });

  it('skapar ingen säkerhetskopia för en giltig kö', () => {
    const state = { rows: [validRow], lookups: { [barcode]: { status: 'pending' } } };
    window.localStorage.setItem(queueKey, JSON.stringify({ version: 2, ...state }));

    expect(loadBatchQueue('hh-1')).toEqual({ state, error: null });
    expect(window.localStorage.getItem(backupKey)).toBeNull();
  });

  it('kastar inte om skrivningen av säkerhetskopian misslyckas', () => {
    const raw = '{';
    const storage = {
      getItem: (key: string) => key === queueKey ? raw : null,
      setItem: vi.fn(() => { throw new Error('Lagring blockerad'); }),
    };

    const restored = loadBatchQueue('hh-1', storage);

    expect(restored).toMatchObject({
      state: EMPTY_BATCH_QUEUE,
      error: expect.stringMatching(/inte säkerhetskopieras/i),
      protectRaw: true,
    });
    expect(restored.error).not.toMatch(/en kopia har sparats/i);
    expect(storage.setItem).toHaveBeenCalledWith(backupKey, raw);
    expect(storage.setItem).toHaveBeenCalledWith(expect.stringMatching(extraBackupKey), raw);
  });

  it.each([
    ['version 2', false],
    ['äldre format', true],
  ] as const)('behåller giltiga detaljer och säkerhetskopierar förkastade viktuppgifter i %s', (_format, legacy) => {
    const rows = [
      { ...validRow, quick: 'done', details: { ...details, qtyType: 'weight', amount: -1, unit: 'g' } },
      { ...validRow, id: 'andra-raden', barcode: otherBarcode, quick: 'done', details },
    ];
    const raw = JSON.stringify(legacy ? { entries: rows } : { version: 2, rows, lookups: {} });
    window.localStorage.setItem(queueKey, raw);

    const restored = loadBatchQueue('hh-1');

    expect(restored.state.rows).toMatchObject([
      { barcode, count: 1, details: { qtyType: 'count', count: 7, amount: null, unit: null, expiresOn: '2026-12-14' } },
      { barcode: otherBarcode, quick: 'done', details },
    ]);
    expect(restored.state.rows[0].quick).not.toBe('done');
    expect(restored.state.lookups).toEqual({
      [barcode]: { status: 'pending' },
      [otherBarcode]: { status: 'pending' },
    });
    expect(restored.error).toEqual(expect.stringMatching(/en kopia har sparats/i));
    expect(window.localStorage.getItem(backupKey)).toBe(raw);
  });

  it('förkastar ett bäst före-datum som inte finns i kalendern men behåller övriga detaljer', () => {
    const raw = JSON.stringify([
      { barcode, count: 1, status: 'queued', details: { ...details, expiresOn: '2026-02-30' } },
    ]);
    window.localStorage.setItem(queueKey, raw);

    const restored = loadBatchQueue('hh-1');

    expect(restored.state.rows).toMatchObject([
      { barcode, count: 1, details: { ...details, expiresOn: null } },
    ]);
    expect(restored.state.rows[0].quick).not.toBe('done');
    expect(restored.error).toEqual(expect.stringMatching(/en kopia har sparats/i));
    expect(window.localStorage.getItem(backupKey)).toBe(raw);
  });

  it('bevarar okända valfria radfält genom inläsning och omsparning', () => {
    const optionalFields = { note: 'Öppnad i går', label: { tags: ['frukost'], printed: false } };
    window.localStorage.setItem(queueKey, JSON.stringify({
      version: 2,
      rows: [{ ...validRow, ...optionalFields }],
      lookups: {},
    }));

    const restored = loadBatchQueue('hh-1');

    expect(restored.error).toBeNull();
    expect(restored.state.rows).toMatchObject([{ ...validRow, extra: optionalFields }]);

    // Läs tillbaka den omsparade kön för att kontrollera att fälten finns efter en omladdning.
    window.localStorage.removeItem(queueKey);
    expect(saveBatchQueue('hh-1', restored.state)).toBeNull();
    const reloaded = loadBatchQueue('hh-1');
    expect(reloaded.error).toBeNull();
    expect(reloaded.state.rows).toMatchObject([{ ...validRow, extra: optionalFields }]);
  });

  it.each([
    ['version 2', false],
    ['äldre format', true],
  ] as const)('behåller båda raderna och säkerhetskopierar dubblerade rad-id:n i %s', (_format, legacy) => {
    const first = { ...validRow, quick: 'done' };
    const duplicate = { ...first, barcode: otherBarcode, count: 2 };
    const rows = [first, duplicate];
    const raw = JSON.stringify(legacy ? { entries: rows } : { version: 2, rows, lookups: {} });
    window.localStorage.setItem(queueKey, raw);

    const restored = loadBatchQueue('hh-1');

    expect(restored.state.rows).toMatchObject([first, { ...duplicate, id: expect.any(String) }]);
    expect(restored.state.rows[1].id).toBeTruthy();
    expect.soft(restored.state.rows[1].id).not.toBe(first.id);
    expect.soft(restored.error).toEqual(expect.stringMatching(/en kopia har sparats/i));
    expect.soft(window.localStorage.getItem(backupKey)).toBe(raw);
    expect(window.localStorage.getItem(queueKey)).toBe(raw);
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
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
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
    addScannedItems.mockResolvedValue(OK);
    const container = document.createElement('div');
    const root = createRoot(container);
    const button = (label: string) => [...container.querySelectorAll('button')]
      .find((element) => element.textContent?.trim() === label)!;
    try {
      await act(async () => root.render(createElement(ScanBatchPage)));
      await act(async () => button('Starta skanning').click());
      const receive = register.mock.lastCall![0];
      await act(async () => receive(barcode));
      // Nästa exemplar ställer sig i kön medan den första raden fylls i.
      await act(async () => receive(barcode));
      expect(container.textContent).toContain('1 rad väntar');
      expect(lookupProduct).toHaveBeenCalledTimes(1);

      // Första raden: byt till nivå, välj Under hälften och tryck Klar.
      await act(async () => button('Nivå').click());
      act(() => container.querySelector<HTMLButtonElement>('[role="radio"][aria-label="Under hälften"]')!.click());
      await act(async () => button('Klar').click());
      expect(container.textContent).not.toContain('rad väntar');
      // Andra raden: oöppnad, 1 st.
      await act(async () => button('Använd 1 st').click());
      await act(async () => button('Klar').click());

      const rows = [...container.querySelectorAll('[aria-labelledby="scan-queue-title"] > ul > li')];
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        expect(row.textContent).toContain('Knäckebröd');
        expect(row.textContent).toContain(barcode);
      }
      // Kön visar det nyaste exemplaret först och bevarar den första radens nivå.
      expect(rows[0].textContent).toContain('Oöppnad · 1 st');
      expect(rows[1].textContent).toContain('Under hälften');
      await act(async () => button('Lägg till alla').click());

      expect(addScannedItems).toHaveBeenCalledExactlyOnceWith('add_scanned_items_v2', {
        scanned_items: [
          expect.objectContaining({ barcode, place_id: pantry.id, scans: 1, qty_type: 'level', level: 2 }),
          expect.objectContaining({ barcode, place_id: pantry.id, scans: 1, qty_type: 'count', count: 1 }),
        ],
      });
    } finally {
      act(() => root.unmount());
    }
  }

  it('delar uppslag för samma produkt, köar nästa skanning och skickar en post per rad', async () => {
    await checkBatchSave(pantry.id);
  });

  it('använder en befintlig skafferiplats när produkten saknar sparad standardplats', async () => {
    await checkBatchSave(null);
  });
});

describe('skanningsradens detaljer', () => {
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

  it.each([
    ['antalsrad', details],
    ['nivårad', { ...details, qtyType: 'level', level: 2, count: 1 }],
  ] as const)('skapar en ny rad och bevarar detaljerna på en färdig %s', (_description, rowDetails) => {
    const initial = scan([barcode]);
    const [row] = initial.rows;
    const done = reduceBatchQueue(initial, { type: 'setDetails', id: row.id, details: rowDetails });

    const next = reduceBatchQueue(done, { type: 'scan', barcode });

    expect(next.rows).toEqual([
      { ...row, count: 1, quick: 'done', details: rowDetails },
      { id: expect.any(String), barcode, count: 1, quick: 'level' },
    ]);
    expect(next.rows[1].id).not.toBe(row.id);
    expect(next.lookups).toEqual({ [barcode]: { status: 'pending' } });
  });

  it('lägger till en egen rad medan den oöppnade raden väntar på bäst före', () => {
    const initial = scan([barcode]);
    const [row] = initial.rows;
    const unopened = reduceBatchQueue(initial, { type: 'quickLevel', id: row.id, choice: 'unopened' });

    const next = reduceBatchQueue(unopened, { type: 'scan', barcode });

    expect(next.rows).toEqual([
      {
        ...row, count: 1, quick: 'expiry',
        details: { ...details, placeId: null, category: 'other', count: 1, expiresOn: null },
      },
      { id: expect.any(String), barcode, count: 1, quick: 'level' },
    ]);
    expect(next.rows[1].id).not.toBe(row.id);
    expect(next.lookups).toEqual({ [barcode]: { status: 'pending' } });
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

  it('lägger till en ny rad och bevarar tidigare exemplar med olika detaljer', () => {
    const initial = scan([barcode, barcode]);
    const [first, second] = initial.rows;
    const unopened = reduceBatchQueue(initial, { type: 'quickLevel', id: first.id, choice: 'unopened' });
    const dated = reduceBatchQueue(unopened, { type: 'quickExpiry', id: first.id, date: '2026-12-14' });
    const half = reduceBatchQueue(dated, { type: 'quickLevel', id: second.id, choice: 2 });
    const next = reduceBatchQueue(half, { type: 'scan', barcode });

    expect(next.rows.slice(0, 2)).toEqual(half.rows);
    expect(next.rows).toMatchObject([
      { id: first.id, count: 1, quick: 'done', details: { qtyType: 'count', count: 1, expiresOn: '2026-12-14' } },
      { id: second.id, count: 1, quick: 'expiry', details: { qtyType: 'level', level: 2, expiresOn: null } },
      { barcode, count: 1, quick: 'level' },
    ]);
    expect(next.rows[2]).toEqual({ id: expect.any(String), barcode, count: 1, quick: 'level' });
    expect(new Set(next.rows.map((row) => row.id)).size).toBe(3);
    expect(next.lookups).toEqual({ [barcode]: { status: 'pending' } });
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

describe('namnändring av en känd köträff', () => {
  function foundQueue(codes: string[]) {
    let state = scan(codes);
    for (const code of new Set(codes)) {
      state = reduceBatchQueue(state, { type: 'resolve', barcode: code, result: { status: 'hit', product: { ...product, barcode: code }, from: 'cache' } });
    }
    return state;
  }

  it('byter namn för alla olåsta rader med samma kod och bevarar mängd, plats och datum', () => {
    const initial = foundQueue([barcode, barcode, otherBarcode]);
    const withDetails = reduceBatchQueue(initial, { type: 'setDetails', id: initial.rows[0].id, details });
    const renamed = { ...product, name: 'Nytt namn', searchTerms: ['Nytt namn'] };

    const next = reduceBatchQueue(withDetails, { type: 'rescue', barcode, product: renamed });

    expect(next.lookups[barcode].product?.name).toBe('Nytt namn');
    // Raderna (mängd, plats, datum) är oförändrade.
    expect(next.rows).toEqual(withDetails.rows);
    expect(next.rows[0].details).toMatchObject({ placeId: 'pantry-1', count: 7, expiresOn: '2026-12-14' });
    // En annan kod påverkas inte.
    expect(next.lookups[otherBarcode]).toEqual(withDetails.lookups[otherBarcode]);
  });

  it('ändrar inte träffen när kön är låst av ett sparförsök', () => {
    const locked = reduceBatchQueue(foundQueue([barcode, barcode]), { type: 'setRequestId', requestId });

    const next = reduceBatchQueue(locked, {
      type: 'rescue', barcode, product: { ...product, name: 'Nytt namn' },
    });

    expect(next).toBe(locked);
    expect(next.lookups[barcode].product?.name).toBe(product.name);
  });

  it('håller separata hushålls köer isär i lagringen', () => {
    const first = foundQueue([barcode]);
    const second = foundQueue([barcode]);
    const renamed = reduceBatchQueue(first, { type: 'rescue', barcode, product: { ...product, name: 'Nytt namn' } });
    const storage = new Map<string, string>();
    const adapter = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => { storage.set(key, value); },
    };

    expect(saveBatchQueue('hh-1', renamed, adapter)).toBeNull();
    expect(saveBatchQueue('hh-2', second, adapter)).toBeNull();

    expect(loadBatchQueue('hh-1', adapter).state.lookups[barcode].product?.name).toBe('Nytt namn');
    // Produkten tillhör hh-1, så hh-2 gör ett nytt uppslag i stället för att återanvända den.
    expect(loadBatchQueue('hh-2', adapter).state.lookups[barcode]).toEqual({ status: 'pending', recheckHousehold: true });
    expect(loadBatchQueue('hh-2', adapter).state.rows).toHaveLength(1);
  });

  it('ger olåsta köträffar hela produkten vid namnändring men inte låsta', () => {
    const full = { ...product, name: 'Nytt namn', allergens: ['milk' as never], traces: ['soy' as never], baseNutrition: { ...product.baseNutrition, kcal: 111 } };
    const open = reduceBatchQueue(foundQueue([barcode]), { type: 'rescue', barcode, product: full });
    expect(open.lookups[barcode].product).toMatchObject({ allergens: ['milk'], traces: ['soy'], baseNutrition: { kcal: 111 } });

    const locked = reduceBatchQueue(foundQueue([barcode]), { type: 'setRequestId', requestId });
    const same = reduceBatchQueue(locked, { type: 'rescue', barcode, product: full });
    expect(same.lookups[barcode].product).toEqual({ ...product, barcode });
  });
});

describe('versionslås och omförsök', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); } };
  };

  it('vägrar skriva över en kö som en annan flik sparat', () => {
    const storage = mem();
    loadBatchQueue('hh-v', storage);
    expect(saveBatchQueue('hh-v', scan([barcode]), storage)).toBeNull();
    // Flik B läser, sparar; flik A (som inte läst om) blockeras.
    const tabA = storage.getItem('skafferi-scan-batch:hh-v');
    loadBatchQueue('hh-v', storage); // flik B
    expect(saveBatchQueue('hh-v', scan([barcode, otherBarcode]), storage)).toBeNull();
    const after = storage.getItem('skafferi-scan-batch:hh-v');
    // Simulera flik A: dess sedda version är äldre än den lagrade.
    storage.setItem('skafferi-scan-batch:hh-v', JSON.stringify({ ...JSON.parse(after!), rev: 99 }));
    expect(saveBatchQueue('hh-v', scan([barcode]), storage)).toMatch(/annan flik/);
    expect(storage.getItem('skafferi-scan-batch:hh-v')).toContain('"rev":99');
    expect(tabA).not.toBeNull();
    // Efter omläsning går det att spara igen.
    loadBatchQueue('hh-v', storage);
    expect(saveBatchQueue('hh-v', scan([barcode]), storage)).toBeNull();
  });

  it('behåller omförsöksflaggan efter fel och omladdning', () => {
    const storage = mem();
    let state = scan([barcode]);
    state = { ...state, lookups: { [barcode]: { status: 'loading', recheckHousehold: true } } };
    state = reduceBatchQueue(state, { type: 'fail', barcode, error: 'Nät' });
    expect(state.lookups[barcode]).toEqual({ status: 'error', error: 'Nät', recheckHousehold: true });
    loadBatchQueue('hh-r', storage);
    expect(saveBatchQueue('hh-r', state, storage)).toBeNull();
    expect(loadBatchQueue('hh-r', storage).state.lookups[barcode]).toEqual(state.lookups[barcode]);
  });
});
