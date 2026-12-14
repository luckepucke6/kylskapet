import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { track } from './track';

const { ensureHousehold, getSession, from, insert } = vi.hoisted(() => ({
  ensureHousehold: vi.fn(),
  getSession: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
}));

vi.mock('../features/auth/useHousehold', () => ({ ensureHousehold }));
vi.mock('./supabase', () => ({ supabase: { auth: { getSession }, from } }));

function flushTrack() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

describe('track', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('MODE', 'development');
    vi.stubGlobal('navigator', { onLine: true });
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null });
    ensureHousehold.mockResolvedValue('h1');
    from.mockReturnValue({ insert });
    insert.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('returnerar direkt och skickar händelsen i bakgrunden', async () => {
    insert.mockReturnValue(new Promise(() => {}));

    expect(track('öppna', 'lager', { count: 2 })).toBeUndefined();
    expect(getSession).not.toHaveBeenCalled();
    await flushTrack();

    expect(from).toHaveBeenCalledWith('app_events');
    expect(insert).toHaveBeenCalledWith({
      household_id: 'h1',
      user_id: 'u1',
      event: 'öppna',
      source: 'lager',
      meta: { count: 2 },
    });
  });

  it('sväljer synkrona fel och avvisade anrop', async () => {
    from.mockImplementationOnce(() => { throw new Error('Klienten kunde inte läsa tabellen'); });
    insert.mockRejectedValueOnce(new Error('Nätverksfel'));

    expect(() => track('första')).not.toThrow();
    await flushTrack();
    expect(() => track('andra')).not.toThrow();
    await flushTrack();

    expect(from).toHaveBeenCalledTimes(2);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('sväljer svar om saknad tabell och pausar täta anrop', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(0);
    insert.mockResolvedValue({ error: { code: 'PGRST205' } });

    expect(() => track('första')).not.toThrow();
    await flushTrack();
    track('andra');
    await flushTrack();

    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('hoppar över händelsen när webbläsaren är offline', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    track('öppna');
    await flushTrack();
    expect(getSession).not.toHaveBeenCalled();
  });

  it('hoppar över händelsen i testmiljön', async () => {
    vi.stubEnv('MODE', 'test');
    track('öppna');
    await flushTrack();
    expect(getSession).not.toHaveBeenCalled();
  });

  it('kortar långa namn och begränsar metadata i byte', async () => {
    track('a'.repeat(65), 'ä'.repeat(33), { value: 'å'.repeat(600) });
    await flushTrack();

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      event: 'a'.repeat(64),
      source: 'ä'.repeat(32),
      meta: { truncated: true, preview: JSON.stringify({ value: 'å'.repeat(600) }).slice(0, 256) },
    }));
  });
});
