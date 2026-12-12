import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('../../lib/supabase', () => ({ supabase: { rpc } }));

import { resetInventory, restoreInventoryReset } from './resetApi';

describe('lagrets nollställnings-API', () => {
  beforeEach(() => rpc.mockReset());

  it('skickar hushåll, förväntat antal och bekräftelse till RPC:n', async () => {
    rpc.mockResolvedValue({ data: 4, error: null });

    await expect(resetInventory('hh-1', 4, 'NOLLSTÄLL')).resolves.toBe(4);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('reset_inventory', {
      p_household_id: 'hh-1',
      p_expected_count: 4,
      p_confirm: 'NOLLSTÄLL',
    });
  });

  it('kastar det särskilda felet när lagret har ändrats', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'Lagret ändrades, försök igen' } });

    await expect(resetInventory('hh-1', 4, 'NOLLSTÄLL')).rejects.toThrow(/^Lagret ändrades, försök igen$/);
  });

  it('skickar hushållet vid återställning och returnerar båda antalen', async () => {
    rpc.mockResolvedValue({ data: { restored: 3, skipped: 1 }, error: null });

    await expect(restoreInventoryReset('hh-1')).resolves.toEqual({ restored: 3, skipped: 1 });
    expect(rpc).toHaveBeenCalledExactlyOnceWith('restore_inventory_reset', { p_household_id: 'hh-1', p_created_at: null });
  });
});
