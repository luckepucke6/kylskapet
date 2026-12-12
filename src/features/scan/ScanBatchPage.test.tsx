// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../products/types';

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

describe('ScanBatchPage', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
    window.localStorage.clear();
    container = document.createElement('div');
    root = createRoot(container);
    lookupProduct.mockImplementation(async (code: string) => code === barcode
      ? { status: 'hit', product, from: 'cache' }
      : { status: 'unknown', barcode: code });
    addScannedItems.mockResolvedValue(undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  function button(label: string, scope: ParentNode = container) {
    const control = [...scope.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label);
    expect(control).toBeDefined();
    return control!;
  }

  function queueRows() {
    return [...container.querySelectorAll('[aria-labelledby="scan-queue-title"] > ul > li')];
  }

  async function scanFoundAndUnknown() {
    await act(async () => root.render(<ScanBatchPage />));
    await act(async () => button('Starta skanning').click());
    const receive = register.mock.lastCall![0];
    await act(async () => {
      receive(barcode);
      receive(otherBarcode);
    });
  }

  it.each([
    ['vid inläsning', false],
    ['efter automatiskt produktuppslag', true],
  ] as const)('autosparar inte över ett osäkrat råvärde %s', async (_description, startScanning) => {
    const queueKey = 'skafferi-scan-batch:hh-1';
    const backupKey = `${queueKey}:backup`;
    const raw = JSON.stringify({
      version: 2,
      rows: [{ id: 'sparad-rad', barcode, count: 1, quick: 'done' }, null],
      lookups: { [barcode]: { status: 'pending' } },
    });
    window.localStorage.setItem(queueKey, raw);
    window.localStorage.setItem(backupKey, 'tidigare säkerhetskopia');

    // Bara backupskrivningar blockeras, så en autosparning kan skriva över originalet.
    const originalSetItem = Storage.prototype.setItem;
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === backupKey || key.startsWith(`${backupKey}:`)) {
        throw new DOMException('Säkerhetskopiering blockerad', 'QuotaExceededError');
      }
      originalSetItem.call(this, key, value);
    });
    try {
      await act(async () => root.render(<ScanBatchPage />));
      expect(container.querySelector('[role="alert"]')?.textContent).toMatch(/inte säkerhetskopieras/i);
      expect(queueRows()).toHaveLength(1);

      if (startScanning) {
        await act(async () => button('Starta skanning').click());
        expect(queueRows()[0].textContent).toContain(product.name);
      }

      expect(window.localStorage.getItem(queueKey)).toBe(raw);
      expect(window.localStorage.getItem(backupKey)).toBe('tidigare säkerhetskopia');
    } finally {
      setItem.mockRestore();
    }
  });

  it('fäller ut vald rad och stänger den när en annan rad öppnas', async () => {
    await scanFoundAndUnknown();
    const rows = queueRows();
    const found = rows.find((row) => row.textContent?.includes(barcode))!;
    const unknown = rows.find((row) => row.textContent?.includes(otherBarcode))!;
    const editor = '[role="group"][aria-label="Antal"]';

    expect(found).toBeDefined();
    expect(unknown).toBeDefined();
    expect(container.querySelector(editor)).toBeNull();

    act(() => button('Oöppnad · 1 st', found).click());

    expect(found.querySelector(editor)).not.toBeNull();
    expect(unknown.querySelector(editor)).toBeNull();

    // Bara en rad ska vara öppen åt gången, oavsett uppslagsstatus.
    act(() => button('Oöppnad · 1 st', unknown).click());

    expect(found.querySelector(editor)).toBeNull();
    expect(unknown.querySelector(editor)).not.toBeNull();
  });

  it('skickar bara hittade rader när batchen sparas', async () => {
    await scanFoundAndUnknown();
    expect(container.textContent).toContain('Okänd streckkod');

    await act(async () => button('Lägg till alla (1)').click());

    expect(addScannedItems).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ barcode, placeId: pantry.id, scans: 1, qtyType: 'count', count: 1 }),
    ], expect.any(String));
    const rows = queueRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Okänd streckkod');
    expect(rows[0].textContent).toContain(otherBarcode);
  });
});
