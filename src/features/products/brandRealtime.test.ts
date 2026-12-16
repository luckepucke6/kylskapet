import { describe, expect, it, vi } from 'vitest';

const { channel, removeChannel, on, subscribe, handlers } = vi.hoisted(() => {
  const handlers: Array<() => void> = [];
  const ch: { on: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn> } = { on: vi.fn(), subscribe: vi.fn() };
  ch.on.mockImplementation((_t: string, _f: unknown, cb: () => void) => { handlers.push(cb); return ch; });
  ch.subscribe.mockImplementation(() => ch);
  return { channel: vi.fn(() => ch), removeChannel: vi.fn(), on: ch.on, subscribe: ch.subscribe, handlers };
});

vi.mock('../../lib/supabase', () => ({ supabase: { channel, removeChannel } }));

import { subscribeToBrandChanges } from './api';

describe('subscribeToBrandChanges realtime', () => {
  it('lyssnar på products för hushållet, anropar lyssnaren och städar upp', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToBrandChanges('hh-1', listener);
    expect(on).toHaveBeenCalledWith(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'products', filter: 'household_id=eq.hh-1' },
      expect.any(Function),
    );
    expect(subscribe).toHaveBeenCalled();
    handlers[0]();
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    expect(removeChannel).toHaveBeenCalledTimes(1);
  });
});
