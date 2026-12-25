import { beforeEach, describe, expect, it, vi } from 'vitest';

// Byggare som ser ut som supabase-kedjorna och registrerar anropen.
const { from, rpc, readSingle, rpcSingle, insertSingle } = vi.hoisted(() => {
  const readSingle = vi.fn();
  const rpcSingle = vi.fn();
  const insertSingle = vi.fn();
  const from = vi.fn((_table: string) => ({
    select: () => ({ eq: () => ({ single: readSingle }) }),
    insert: () => ({ select: () => ({ single: insertSingle }) }),
  }));
  const rpc = vi.fn((_name: string, _args: { item_id: string; item_input: Record<string, unknown> }) => ({ single: rpcSingle }));
  return { from, rpc, readSingle, rpcSingle, insertSingle };
});

vi.mock('../../lib/supabase', () => ({ supabase: { from, rpc } }));

import { addStaple, updateItemDate } from './api';

// Fält som ska följa med till RPC:n
const fields = {
  place_id: 'p', name: 'Mjölk', category: 'dairy', qty_type: 'count', level: null, count: 2,
  amount: null, unit: null, barcode: '123', image_url: null, nutrition: null,
};
// Raden i databasen har även fält som inte får skickas tillbaka
const row = {
  ...fields, id: '1', household_id: 'h', expires_on: '2026-12-20', date_kind: 'best_before',
  cooked_at: '2026-12-12T08:00:00Z', chilled_at: '2026-12-12T09:00:00Z', reminder_on: '2026-12-13',
  is_cooked: true, search_terms: ['mjölk'],
};

beforeEach(() => {
  vi.clearAllMocks();
  readSingle.mockResolvedValue({ data: row, error: null });
  rpcSingle.mockResolvedValue({ data: row, error: null });
});

describe('updateItemDate', () => {
  it('läser en färsk rad och anropar RPC:n med fälten, datumet och typen', async () => {
    await updateItemDate('1', '2026-12-30', 'use_by');
    expect(from).toHaveBeenCalledExactlyOnceWith('items');
    expect(readSingle).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledExactlyOnceWith('update_item_with_date_kind', {
      item_id: '1',
      item_input: { ...fields, expires_on: '2026-12-30', date_kind: 'use_by' },
    });
  });

  it('skickar inte tider, tillagad-flagga eller sökord', async () => {
    await updateItemDate('1', '2026-12-30', null);
    const input = rpc.mock.calls[0][1].item_input;
    for (const key of ['cooked_at', 'chilled_at', 'reminder_on', 'is_cooked', 'search_terms']) {
      expect(input).not.toHaveProperty(key);
    }
    expect(input.date_kind).toBeNull();
  });

  it('kastar och anropar inte RPC:n när raden inte kan läsas', async () => {
    readSingle.mockResolvedValue({ data: null, error: { message: 'x' } });
    await expect(updateItemDate('1', '2026-12-30', 'use_by')).rejects.toThrow('Kunde inte spara ändringarna.');
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: 'x', message: 'internt' }, 'Kunde inte spara ändringarna.'],
    [{ code: '22023', message: 'Databasen säger nej' }, 'Databasen säger nej'],
  ])('kastar när RPC:n misslyckas (%o)', async (error, message) => {
    rpcSingle.mockResolvedValue({ data: null, error });
    await expect(updateItemDate('1', '2026-12-30', 'use_by')).rejects.toThrow(message);
  });
});

describe('addStaple', () => {
  it('ger dubblettmeddelandet vid kod 23505', async () => {
    insertSingle.mockResolvedValue({ data: null, error: { code: '23505', message: 'duplicate key' } });
    await expect(addStaple('h', 'Salt')).rejects.toThrow('Salt finns redan bland grundvarorna.');
  });
});
