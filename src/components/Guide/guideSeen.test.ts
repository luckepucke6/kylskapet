import { afterEach, describe, expect, it, vi } from 'vitest';
import { GUIDE_SEEN_KEY, markGuideSeen, shouldAutoStartGuide } from './guideSeen';

describe('shouldAutoStartGuide', () => {
  it('starts when the guide has not been seen', () => {
    expect(shouldAutoStartGuide(() => null)).toBe(true);
  });

  it('does not start when the guide has been seen', () => {
    expect(shouldAutoStartGuide(() => 'true')).toBe(false);
  });

  it('does not start automatically if reading storage throws', () => {
    expect(shouldAutoStartGuide(() => { throw new Error('storage unavailable'); })).toBe(false);
  });
});

describe('markGuideSeen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('stores the seen flag', () => {
    const setItem = vi.fn();
    vi.stubGlobal('window', { localStorage: { setItem } });
    markGuideSeen();
    expect(setItem).toHaveBeenCalledWith(GUIDE_SEEN_KEY, 'true');
  });

  it('does not throw when storage is blocked', () => {
    vi.stubGlobal('window', { localStorage: { setItem: () => { throw new Error('blocked'); } } });
    expect(() => markGuideSeen()).not.toThrow();
  });
});
