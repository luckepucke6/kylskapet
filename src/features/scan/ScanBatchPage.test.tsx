// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product } from '../products/types';

const { addScannedItems, lookupProduct, register, unlockScanAudio, playScanSound, saveProduct, rememberPlacement } = vi.hoisted(() => ({
  saveProduct: vi.fn(),
  rememberPlacement: vi.fn(),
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
// Stäng arket direkt i testet, utan att vänta på animationen.
vi.mock('../../components/Motion/BottomSheet', () => ({
  BottomSheet: ({ label, onClose, children }: {
    label: string;
    onClose: () => void;
    children: (close: () => void) => ReactNode;
  }) => <section role="dialog" aria-label={label}>{children(onClose)}</section>,
}));
vi.mock('../products/api', () => ({ saveProduct, rememberPlacement }));
vi.mock('./scanSound', () => ({ unlockScanAudio, playScanSound }));

import { ScanBatchPage } from './ScanBatchPage';

const pantry = { id: 'pantry-1', household_id: 'hh-1', name: 'Skafferi', kind: 'pantry', sort_order: 0 };
const OK = { error: null, status: 200 };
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
    addScannedItems.mockResolvedValue(OK);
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

  // Fyller i den aktiva snabbpanelen: välj mängd och tryck Klar.
  async function completeActiveQuickRow() {
    await act(async () => button('Använd 1 st').click());
    await act(async () => button('Klar').click());
  }

  it('öppnar snabbpanelen för en hittad rad och radens redigerare för en okänd rad', async () => {
    await scanFoundAndUnknown();
    const rows = queueRows();
    const found = rows.find((row) => row.textContent?.includes(barcode))!;
    const unknown = rows.find((row) => row.textContent?.includes(otherBarcode))!;
    const editor = '[role="group"][aria-label="Antal"]';
    const panel = () => container.querySelector('[aria-label="Snabbifyllning"]');

    expect(found).toBeDefined();
    expect(unknown).toBeDefined();
    // Hittade rader redigeras i snabbpanelen, inte inuti raden.
    expect(panel()).not.toBeNull();
    expect(container.querySelector(editor)).toBeNull();

    act(() => button('Oöppnad · 1 st', unknown).click());
    // Okänd rad fäller ut sin egen redigerare och snabbpanelen viker undan.
    expect(unknown.querySelector(editor)).not.toBeNull();
    expect(panel()).toBeNull();

    act(() => button('Oöppnad · 1 st', found).click());
    // Hittad rad tar över: bara en redigerare är öppen åt gången.
    expect(unknown.querySelector(editor)).toBeNull();
    expect(found.querySelector(editor)).toBeNull();
    expect(panel()?.textContent).toContain('Knäckebröd');
  });

  it('visar besked och köar inget vid skanning före start, och beskedet försvinner efter start', async () => {
    const notice = 'Tryck på Starta skanning först och skanna sedan varan igen.';
    await act(async () => root.render(<ScanBatchPage />));
    expect(container.textContent).not.toContain(notice);

    await act(async () => register.mock.lastCall![0](barcode));
    expect(container.textContent).toContain(notice);
    expect(queueRows()).toHaveLength(0);
    expect(lookupProduct).not.toHaveBeenCalled();

    await act(async () => button('Starta skanning').click());
    expect(container.textContent).not.toContain(notice);
    expect(queueRows()).toHaveLength(0);
  });

  it('skickar bara hittade rader när batchen sparas', async () => {
    await scanFoundAndUnknown();
    expect(container.textContent).toContain('Okänd streckkod');
    await completeActiveQuickRow();

    await act(async () => button('Lägg till 1 klar').click());

    expect(addScannedItems).toHaveBeenCalledExactlyOnceWith('add_scanned_items_v2', {
      scanned_items: [
        expect.objectContaining({ barcode, place_id: pantry.id, scans: 1, qty_type: 'count', count: 1 }),
      ],
    });
    const rows = queueRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain('Okänd streckkod');
    expect(rows[0].textContent).toContain(otherBarcode);
  });

  it('visar sparfelet även när den sparade kön inte kunde läsas', async () => {
    window.localStorage.setItem('skafferi-scan-batch:hh-1', 'ogiltig json');
    addScannedItems.mockResolvedValueOnce({ error: { code: '23514', message: 'Sparfel från servern' }, status: 400 });
    await scanFoundAndUnknown();
    await completeActiveQuickRow();

    await act(async () => button('Lägg till 1 klar').click());

    const alerts = [...container.querySelectorAll('[role="alert"]')].map((alert) => alert.textContent);
    expect(alerts).toEqual(expect.arrayContaining([
      'Den sparade skanningskön kunde inte läsas. En kopia har sparats.',
      'Sparfel från servern',
    ]));
  });

  it('lägger skanningar under sparande i en väntelista och köar dem efteråt', async () => {
    let finish!: () => void;
    addScannedItems.mockReturnValueOnce(new Promise((resolve) => { finish = () => resolve(OK); }));
    await scanFoundAndUnknown();
    await completeActiveQuickRow();

    await act(async () => { button('Lägg till 1 klar').click(); });
    await act(async () => register.mock.lastCall![0]('99999991'));
    expect(container.textContent).toContain('1 skanningar väntar medan kön sparas');
    expect(queueRows().some((row) => row.textContent?.includes('99999991'))).toBe(false);

    await act(async () => finish());
    expect(container.textContent).not.toContain('skanningar väntar medan kön sparas');
    expect(queueRows().some((row) => row.textContent?.includes('99999991'))).toBe(true);
  });

  // Två hittade produkter med varsin streckkod, så att en rad kan vara klar och en inte.
  const secondProduct: Product = { ...product, barcode: otherBarcode, name: 'Pasta' };
  async function scanTwoFound() {
    lookupProduct.mockImplementation(async (code: string) => ({
      status: 'hit', product: code === barcode ? product : secondProduct, from: 'cache',
    }));
    await act(async () => root.render(<ScanBatchPage />));
    await act(async () => button('Starta skanning').click());
    const receive = register.mock.lastCall![0];
    await act(async () => {
      receive(barcode);
      receive(otherBarcode);
    });
  }

  it('skickar även ofullständiga rader med förval och tar bort dem efter bekräftat svar', async () => {
    let finish!: () => void;
    addScannedItems.mockReturnValueOnce(new Promise((resolve) => { finish = () => resolve(OK); }));
    await scanTwoFound();
    await completeActiveQuickRow();
    await act(async () => button('Fyll i senare').click());

    await act(async () => { button('Lägg till alla').click(); });
    const sent = addScannedItems.mock.calls[0][1].scanned_items;
    expect(sent).toHaveLength(2);
    // Före bekräftat svar är båda raderna kvar.
    expect(queueRows()).toHaveLength(2);

    await act(async () => finish());
    expect(queueRows()).toHaveLength(0);
  });

  it('blockerar dubbeltryck medan en sändning pågår', async () => {
    addScannedItems.mockReturnValueOnce(new Promise(() => {}));
    await scanFoundAndUnknown();
    await completeActiveQuickRow();

    const add = button('Lägg till 1 klar');
    await act(async () => { add.click(); add.click(); });
    await act(async () => { add.click(); });

    expect(addScannedItems).toHaveBeenCalledTimes(1);
  });

  it('stoppar sändningen när kön inte kan sparas lokalt', async () => {
    await scanFoundAndUnknown();
    await completeActiveQuickRow();

    // Från och med nu kastar alla skrivningar till localStorage.
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Lagringen är full', 'QuotaExceededError');
    });
    try {
      await act(async () => button('Lägg till 1 klar').click());

      expect(addScannedItems).not.toHaveBeenCalled();
      expect(container.textContent).toContain('Skanningskön är inte säkrad på den här enheten');
    } finally {
      setItem.mockRestore();
    }
  });

  it('skickar om med samma requestId och innehåll efter oklart svar och omladdning', async () => {
    addScannedItems.mockResolvedValueOnce({ error: { message: '' }, status: 0 });
    await scanFoundAndUnknown();
    await completeActiveQuickRow();
    await act(async () => button('Lägg till 1 klar').click());
    expect(container.textContent).toContain('Svaret från databasen är oklart');

    // Simulera omladdning: montera om sidan med samma localStorage.
    act(() => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(<ScanBatchPage />));
    await act(async () => button('Försök lägga till igen').click());

    expect(addScannedItems).toHaveBeenCalledTimes(2);
    const [first, second] = addScannedItems.mock.calls.map((call) => call[1].scanned_items);
    expect(second).toEqual(first);
    expect(second[0].request_id).toBe(first[0].request_id);
    expect(queueRows().some((row) => row.textContent?.includes(barcode))).toBe(false);
  });

  it('Klar kräver vald mängd men inte datum', async () => {
    await scanFoundAndUnknown();
    expect(button('Klar').disabled).toBe(true);
    await act(async () => button('Använd 1 st').click());
    expect(button('Klar').disabled).toBe(false);
    await act(async () => button('Klar').click());
    expect(button('Lägg till 1 klar')).toBeDefined();
    expect(queueRows().find((row) => row.textContent?.includes(barcode))?.textContent).not.toContain('bäst före');
  });

  it('Fyll i senare lämnar raden i kön utan att räkna den som klar', async () => {
    await scanFoundAndUnknown();
    await act(async () => button('Fyll i senare').click());

    expect(queueRows()).toHaveLength(2);
    expect(container.querySelector('[aria-label="Snabbifyllning"]')).toBeNull();
    // Den hittade raden går att lägga till även utan ifyllda uppgifter.
    expect(button('Lägg till 1 klar').disabled).toBe(false);
  });

  it.each(['level', 'expiry', 'done'] as const)('läser en sparad rad med gammalt snabbläge %s', async (quick) => {
    window.localStorage.setItem('skafferi-scan-batch:hh-1', JSON.stringify({
      version: 2,
      rows: [{ id: 'gammal', barcode, count: 1, quick }],
      lookups: { [barcode]: { status: 'found', product } },
    }));
    await act(async () => root.render(<ScanBatchPage />));

    expect(queueRows()).toHaveLength(1);
    expect(container.querySelector('[role="alert"]')?.textContent ?? '').not.toMatch(/kunde inte läsas/);
    // En gammal rad utan sparad mängd räknas som ofärdig, så snabbpanelen visas för alla.
    expect(Boolean(container.querySelector('[aria-label="Snabbifyllning"]'))).toBe(true);
    expect(button('Lägg till alla').disabled).toBe(false);
  });

  // ---- Hjälpare för färdiga sparade köer ----
  const KEY = 'skafferi-scan-batch:hh-1';
  const REQ = '11111111-2222-4333-8444-555555555555';
  const details = {
    placeId: pantry.id, category: 'bread', qtyType: 'count', count: 1, level: 4, amount: null, unit: null, expiresOn: null,
  };
  const doneRow = (id: string, code: string, count = 1) => ({
    id, barcode: code, count, quick: 'done', quickQuantitySelected: true, quickCategoryMissing: false,
    details: { ...details, count },
  });
  const foundLookup = (code: string) => ({ status: 'found', product: { ...product, barcode: code } });
  const item = (code: string, scans = 1) => ({
    ...details, count: scans, householdId: 'hh-1', barcode: code, name: 'Knäckebröd', imageUrl: null, scans,
  });
  function store(extra: Record<string, unknown>, rows: object[] = [doneRow('r1', barcode)], codes = [barcode]) {
    window.localStorage.setItem(KEY, JSON.stringify({
      version: 2,
      rows,
      lookups: Object.fromEntries(codes.map((code) => [code, foundLookup(code)])),
      ...extra,
    }));
  }
  const stored = () => JSON.parse(window.localStorage.getItem(KEY)!);
  const attempt = (rpcVersion: 1 | 2 = 2) => ({ rpcVersion, rowIds: ['r1'], items: [item(barcode)] });

  it('låst requestId utan attempt blockeras inte av pending uppslag', async () => {
    lookupProduct.mockImplementation(() => new Promise(() => {}));
    store(
      { requestId: REQ, rpcVersion: 2 },
      [doneRow('r1', barcode), { id: 'r2', barcode: otherBarcode, count: 1, quick: 'level' }],
    );
    window.localStorage.setItem(KEY, JSON.stringify({
      ...stored(), lookups: { ...stored().lookups, [otherBarcode]: { status: 'pending' } },
    }));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await act(async () => root.render(<ScanBatchPage />));

    expect(button('Skicka igen med nytt id').disabled).toBe(false);
    expect(button('Ta bort låset').disabled).toBe(false);
    await act(async () => button('Ta bort låset').click());
    expect(stored().requestId).toBeUndefined();
    expect(queueRows()).toHaveLength(2);
  });

  it.each([
    ['400 med 23514', { error: { code: '23514', message: 'Ogiltigt värde' }, status: 400 }, true],
    ['oklart svar', { error: { message: '' }, status: 0 }, false],
    ['timeout-status 408', { error: { message: 'tid' }, status: 408 }, false],
  ] as const)('återförsök med %s', async (_name, response, clears) => {
    store({ requestId: REQ, attempt: attempt() });
    addScannedItems.mockResolvedValueOnce(response);
    await act(async () => root.render(<ScanBatchPage />));
    await act(async () => button('Försök lägga till igen').click());

    expect(Boolean(stored().requestId)).toBe(!clears);
    expect(Boolean(stored().attempt)).toBe(!clears);
    expect(queueRows()).toHaveLength(1);
  });

  it.each([2, 1] as const)('komplett sparat försök (RPC v%i) skickas om med samma id och innehåll', async (version) => {
    store({ requestId: REQ, attempt: attempt(version) });
    await act(async () => root.render(<ScanBatchPage />));
    await act(async () => button('Försök lägga till igen').click());

    expect(addScannedItems).toHaveBeenCalledExactlyOnceWith(
      version === 2 ? 'add_scanned_items_v2' : 'add_scanned_items',
      { scanned_items: [expect.objectContaining({ request_id: REQ, barcode, place_id: pantry.id, count: 1 })] },
    );
    expect(stored().requestId).toBeUndefined();
    expect(queueRows()).toHaveLength(0);
  });

  it('saknat innehåll kräver bekräftelse och skickas med nytt id', async () => {
    store({ requestId: REQ, rpcVersion: 2 });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    await act(async () => root.render(<ScanBatchPage />));

    await act(async () => button('Skicka igen med nytt id').click());
    expect(addScannedItems).not.toHaveBeenCalled();
    await act(async () => button('Skicka igen med nytt id').click());

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(addScannedItems).toHaveBeenCalledTimes(1);
    const sent = addScannedItems.mock.calls[0][1].scanned_items;
    expect(sent[0].request_id).not.toBe(REQ);
    expect(sent[0].request_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('RPC-timeout efter 30 s behåller försöket', async () => {
    vi.useFakeTimers();
    try {
      store({ requestId: REQ, attempt: attempt() });
      addScannedItems.mockReturnValueOnce(new Promise(() => {}));
      await act(async () => root.render(<ScanBatchPage />));
      await act(async () => { button('Försök lägga till igen').click(); });

      await act(async () => { await vi.advanceTimersByTimeAsync(29_000); });
      expect(container.textContent).not.toContain('Svaret från databasen är oklart');
      await act(async () => { await vi.advanceTimersByTimeAsync(1_500); });

      expect(container.textContent).toContain('Svaret från databasen är oklart');
      expect(stored().requestId).toBe(REQ);
      expect(stored().attempt.rowIds).toEqual(['r1']);
      expect(queueRows()).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('begränsar en batch till 1000 skanningar', async () => {
    const codes = ['10000001', '10000002', '10000003'];
    store({}, codes.map((code, i) => doneRow(`r${i}`, code, 400)), codes);
    await act(async () => root.render(<ScanBatchPage />));

    expect(container.textContent).toContain('Högst 200 rader och 1000 skanningar per batch');
    await act(async () => button('Lägg till 800 klara').click());

    const sent = addScannedItems.mock.calls[0][1].scanned_items;
    expect(sent.map((i: { barcode: string }) => i.barcode)).toEqual(['10000001', '10000002']);
    expect(queueRows()).toHaveLength(1);
    expect(queueRows()[0].textContent).toContain('10000003');
  });

  it('begränsar en batch till 200 rader', async () => {
    const codes = Array.from({ length: 201 }, (_, i) => String(20000000 + i));
    store({}, codes.map((code, i) => doneRow(`r${i}`, code)), codes);
    await act(async () => root.render(<ScanBatchPage />));

    await act(async () => button('Lägg till 200 klara').click());

    expect(addScannedItems.mock.calls[0][1].scanned_items).toHaveLength(200);
    expect(queueRows()).toHaveLength(1);
    expect(queueRows()[0].textContent).toContain(codes[200]);
  });

  it('ger ett nytt uppslag för en återställd träff från fel hushåll och behåller skanningarna', async () => {
    window.localStorage.setItem('skafferi-scan-batch:hh-1', JSON.stringify({
      version: 2,
      rows: [{ id: 'sparad-rad', barcode, count: 3, quick: 'level' }],
      lookups: { [barcode]: { status: 'found', product: { ...product, householdId: 'hh-2', name: 'Annat hushålls namn' } } },
    }));

    await act(async () => root.render(<ScanBatchPage />));

    expect(lookupProduct).toHaveBeenCalledWith(barcode, expect.objectContaining({ householdId: 'hh-1' }));
    const row = queueRows().find((candidate) => candidate.textContent?.includes(product.name));
    expect(row).toBeDefined();
    expect(container.textContent).not.toContain('Annat hushålls namn');
    const saved = JSON.parse(window.localStorage.getItem('skafferi-scan-batch:hh-1')!);
    expect(saved.rows).toMatchObject([{ id: 'sparad-rad', barcode, count: 3 }]);
  });

  describe('namnändring av en känd vara', () => {
    it('avbrott lämnar raden och namnet kvar', async () => {
      await scanFoundAndUnknown();
      const row = queueRows().find((candidate) => candidate.textContent?.includes(product.name))!;
      await act(async () => button('Ändra namn', row).click());
      expect(container.textContent).toContain('Spara namn');

      await act(async () => button('Avbryt').click());

      expect(saveProduct).not.toHaveBeenCalled();
      expect(queueRows().some((candidate) => candidate.textContent?.includes(product.name))).toBe(true);
      expect(container.textContent).not.toContain('Spara namn');
    });

    it('sparat nytt namn visas på raden utan att mängd eller plats försvinner', async () => {
      saveProduct.mockImplementation(async (saved: Product) => saved);
      await scanFoundAndUnknown();
      const row = queueRows().find((candidate) => candidate.textContent?.includes(product.name))!;
      await act(async () => button('Ändra namn', row).click());
      const input = container.querySelector<HTMLInputElement>('input[maxlength="100"]')!;
      await act(async () => {
        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        setValue.call(input, 'Nytt namn');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });

      // Behållaren sitter inte i dokumentet, så skicka formuläret direkt.
      await act(async () => {
        container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });

      expect(saveProduct).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Nytt namn', barcode }), { brandEdited: false, nameEdited: true });
      expect(queueRows().some((candidate) => candidate.textContent?.includes('Nytt namn'))).toBe(true);
      expect(queueRows().some((candidate) => candidate.textContent?.includes(product.name))).toBe(false);
    });
  });
});
