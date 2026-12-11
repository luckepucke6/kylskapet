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
  count: 2,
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

    expect(rpc).toHaveBeenCalledExactlyOnceWith('add_scanned_items', {
      scanned_items: [
        {
          household_id: 'hh-1',
          barcode: '7312345678901',
          place_id: 'pantry-1',
          name: 'Knäckebröd',
          category: 'bread',
          image_url: 'https://example.com/bread.jpg',
          count: 2,
          request_id: requestId,
        },
        {
          household_id: 'hh-1',
          barcode: '01234567',
          place_id: 'pantry-1',
          name: 'Ris',
          category: 'dry',
          image_url: null,
          count: 1,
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
