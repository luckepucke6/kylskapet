import { describe, expect, it } from 'vitest';
import { isWakeLockSupported } from './useWakeLock';

type WakeLockNav = Parameters<typeof isWakeLockSupported>[0];

describe('isWakeLockSupported', () => {
  it('returns true when nav.wakeLock.request is a function', () => {
    const nav = {
      wakeLock: {
        request: () => Promise.resolve(),
      },
    } as unknown as WakeLockNav;

    expect(isWakeLockSupported(nav)).toBe(true);
  });

  it('returns false when nav is undefined', () => {
    expect(isWakeLockSupported(undefined)).toBe(false);
  });

  it('returns false when wakeLock is missing or null', () => {
    expect(isWakeLockSupported({} as unknown as WakeLockNav)).toBe(false);
    expect(isWakeLockSupported({ wakeLock: undefined } as unknown as WakeLockNav)).toBe(false);
    expect(isWakeLockSupported({ wakeLock: null } as unknown as WakeLockNav)).toBe(false);
  });

  it('returns false when wakeLock.request is missing or not a function', () => {
    expect(isWakeLockSupported({ wakeLock: {} } as unknown as WakeLockNav)).toBe(false);
    expect(isWakeLockSupported({ wakeLock: { request: null } } as unknown as WakeLockNav)).toBe(false);
    expect(
      isWakeLockSupported({ wakeLock: { request: 'function' } } as unknown as WakeLockNav),
    ).toBe(false);
    expect(isWakeLockSupported({ wakeLock: { request: true } } as unknown as WakeLockNav)).toBe(
      false,
    );
  });
});
