import { useEffect, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export function isWakeLockSupported(nav: NavigatorWithWakeLock | undefined = typeof navigator !== 'undefined' ? (navigator as NavigatorWithWakeLock) : undefined): boolean {
  return Boolean(nav?.wakeLock && typeof nav.wakeLock.request === 'function');
}

/**
 * Försöker hålla skärmen vaken via Screen Wake Lock API (best effort).
 * I iPadOS 17 standalone-PWA kan WebKit ändå släcka skärmen; fel fångas tyst.
 */
export function useWakeLock(enabled: boolean): { supported: boolean; active: boolean } {
  const supported = isWakeLockSupported();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled || !supported) {
      setActive(false);
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const handleRelease = () => {
      if (!cancelled) setActive(false);
    };

    async function acquire() {
      try {
        const nav = navigator as NavigatorWithWakeLock;
        const next = await nav.wakeLock?.request('screen');
        if (!next) return;
        if (cancelled) {
          await next.release().catch(() => {});
          return;
        }
        sentinel = next;
        sentinel.addEventListener?.('release', handleRelease);
        setActive(true);
      } catch {
        if (!cancelled) setActive(false);
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
        void acquire();
      }
    }

    void acquire();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (sentinel) {
        sentinel.removeEventListener?.('release', handleRelease);
        void sentinel.release().catch(() => {});
        sentinel = null;
      }
      setActive(false);
    };
  }, [enabled, supported]);

  return { supported, active };
}
