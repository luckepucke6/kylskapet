import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }));

import { addScannedItems, type ScannedItemInput } from './api';

const requestId = 'c88ed568-6ace-4d54-aa4e-4e295b88116c';
const item: ScannedItemInput = {
  householdId: 'hh-1',
  barcode: '7312345678901',
  placeId: 'pantry-1',
  name: 'Knäckebröd',
  category: 'bread',
  imageUrl: 'https://example.com/bread.jpg',
  scans: 2,
  qtyType: 'count',
  count: 2,
  level: 4,
  amount: null,
  unit: null,
  expiresOn: null,
};

describe('addScannedItems', () => {
  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ error: null });
  });

  it('skickar alla varor i ett RPC-anrop med samma request-id', async () => {
    await expect(addScannedItems([
      item,
      { ...item, barcode: '01234567', name: 'Ris', category: 'dry', imageUrl: null, count: 1 },
    ], requestId)).resolves.toBeUndefined();

    expect(rpc).toHaveBeenCalledExactlyOnceWith('add_scanned_items_v2', {
      scanned_items: [
        {
          household_id: 'hh-1',
          barcode: '7312345678901',
          place_id: 'pantry-1',
          name: 'Knäckebröd',
          category: 'bread',
          image_url: 'https://example.com/bread.jpg',
          scans: 2,
          qty_type: 'count',
          count: 2,
          level: null,
          amount: null,
          unit: null,
          expires_on: null,
          request_id: requestId,
        },
        {
          household_id: 'hh-1',
          barcode: '01234567',
          place_id: 'pantry-1',
          name: 'Ris',
          category: 'dry',
          image_url: null,
          scans: 2,
          qty_type: 'count',
          count: 1,
          level: null,
          amount: null,
          unit: null,
          expires_on: null,
          request_id: requestId,
        },
      ],
    });
  });

  it('skapar ett gemensamt request-id när inget anges', async () => {
    await addScannedItems([item, { ...item, barcode: '01234567' }]);

    expect(rpc).toHaveBeenCalledOnce();
    const [first, second] = rpc.mock.calls[0][1].scanned_items;
    expect(first.request_id).toMatch(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu);
    expect(second.request_id).toBe(first.request_id);
  });

  it('hoppar över RPC-anropet för en tom batch', async () => {
    await expect(addScannedItems([], requestId)).resolves.toBeUndefined();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('kastar ett Error med meddelandet från Supabase', async () => {
    rpc.mockResolvedValue({ error: { message: 'Hushållsåtkomst saknas' } });

    await expect(addScannedItems([item], requestId)).rejects.toThrow(new Error('Hushållsåtkomst saknas'));
  });
});

describe('mängd och kompatibilitet vid batchregistrering', () => {
  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ error: null });
  });

  it('skickar nivå och vikt till v2 med null för mängdfält som inte används', async () => {
    await addScannedItems([
      { ...item, qtyType: 'level', level: 2, amount: 500, unit: 'g' },
      { ...item, barcode: '01234567', qtyType: 'weight', amount: 250, unit: 'ml', expiresOn: '2026-12-14' },
    ], requestId);

    const common = {
      household_id: 'hh-1', request_id: requestId, place_id: 'pantry-1',
      name: 'Knäckebröd', category: 'bread', image_url: 'https://example.com/bread.jpg', scans: 2,
    };
    expect(rpc).toHaveBeenCalledExactlyOnceWith('add_scanned_items_v2', {
      scanned_items: [
        { ...common, barcode: item.barcode, qty_type: 'level', count: null, level: 2, amount: null, unit: null, expires_on: null },
        { ...common, barcode: '01234567', qty_type: 'weight', count: null, level: null, amount: 250, unit: 'ml', expires_on: '2026-12-14' },
      ],
    });
  });

  it.each(['PGRST202', '42883'])('använder äldre RPC för antal utan datum vid %s', async (code) => {
    rpc.mockResolvedValueOnce({ error: { code, message: 'RPC saknas' } });
    await expect(addScannedItems([item, { ...item, barcode: '01234567', scans: 5, count: 5 }], requestId))
      .resolves.toBeUndefined();

    const legacyRow = {
      household_id: 'hh-1', place_id: 'pantry-1', name: 'Knäckebröd',
      category: 'bread', image_url: item.imageUrl, request_id: requestId,
    };
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, 'add_scanned_items_v2', expect.any(Object));
    expect(rpc).toHaveBeenNthCalledWith(2, 'add_scanned_items', {
      scanned_items: [
        { ...legacyRow, barcode: item.barcode, count: 2 },
        { ...legacyRow, barcode: '01234567', count: 5 },
      ],
    });
  });

  it.each<Partial<ScannedItemInput>>([
    { qtyType: 'level' },
    { qtyType: 'weight', amount: 250, unit: 'g' },
    { expiresOn: '2026-12-14' },
    // Äldre RPC skapar en skanning per styck, så antal ≠ skanningar kräver v2.
    { count: 5 },
  ])('rapporterar att databasen behöver uppdateras för %j', async (change) => {
    rpc.mockResolvedValueOnce({ error: { code: 'PGRST202', message: 'RPC saknas' } });
    // En enda rad som kräver v2 ska hindra reservanropet för hela batchen.
    await expect(addScannedItems([item, { ...item, barcode: '01234567', ...change }], requestId))
      .rejects.toThrow('Databasen behöver uppdateras');
    expect(rpc).toHaveBeenCalledExactlyOnceWith('add_scanned_items_v2', expect.any(Object));
  });

  it('kastar ett vanligt databasfel utan att prova äldre RPC', async () => {
    rpc.mockResolvedValueOnce({ error: { code: '42501', message: 'Åtkomst nekad' } });

    await expect(addScannedItems([item], requestId)).rejects.toThrow('Åtkomst nekad');
    expect(rpc).toHaveBeenCalledExactlyOnceWith('add_scanned_items_v2', expect.any(Object));
  });
});
