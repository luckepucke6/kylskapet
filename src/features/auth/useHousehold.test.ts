import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';

// Mocka supabase-klienten så att modulen kan importeras utan nätverk
vi.mock('../../lib/supabase', () => ({ supabase: {} }));

import { ensureHousehold, resetHouseholdCache } from './useHousehold';

function mockClient(members: { household_id: string }[]) {
  const rpc = vi.fn().mockResolvedValue({ data: 'new-id', error: null });
  const client = {
    from: () => ({
      select: () => ({ eq: () => ({ limit: () => Promise.resolve({ data: members, error: null }) }) }),
    }),
    rpc,
  } as unknown as SupabaseClient;
  return { client, rpc };
}

describe('ensureHousehold', () => {
  beforeEach(() => resetHouseholdCache());

  it('anropar create_household exakt en gång vid dubbelkörning', async () => {
    const { client, rpc } = mockClient([]);
    const [a, b] = await Promise.all([ensureHousehold(client, 'u1'), ensureHousehold(client, 'u1')]);
    expect(a).toBe('new-id');
    expect(b).toBe('new-id');
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('create_household', { name: 'Mitt hushåll' });
  });

  it('använder befintligt hushåll utan RPC', async () => {
    const { client, rpc } = mockClient([{ household_id: 'h1' }]);
    expect(await ensureHousehold(client, 'u2')).toBe('h1');
    expect(rpc).not.toHaveBeenCalled();
  });
});
