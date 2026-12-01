import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSettings, saveSettings } from './api';
import { EMPTY_SETTINGS, type HouseholdSettings } from './types';

export function useSettings(householdId: string | null) {
  const [settings, setSettings] = useState<HouseholdSettings>(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Vilket hushåll inställningarna senast hämtades för; null tills första svaret kommit
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const requestVersion = useRef(0);

  // Hämtar inställningarna; ignorerar föråldrade svar
  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    if (!householdId) {
      setSettings(EMPTY_SETTINGS);
      setLoadedFor(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fetched = await fetchSettings(householdId);
      if (requestVersion.current === version) {
        setSettings(fetched);
        setLoadedFor(householdId);
      }
    } catch (reason) {
      if (requestVersion.current === version) {
        setError(reason instanceof Error ? reason.message : 'Kunde inte hämta inställningarna.');
      }
    } finally {
      if (requestVersion.current === version) setLoading(false);
    }
  }, [householdId]);

  useEffect(() => { void refresh(); }, [refresh]);

  // Sparar och uppdaterar lokalt state; returnerar true vid lyckat
  const save = useCallback(async (next: HouseholdSettings) => {
    if (!householdId) return false;
    setSaving(true);
    setError(null);
    try {
      setSettings(await saveSettings(householdId, next));
      setLoadedFor(householdId);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte spara inställningarna.');
      return false;
    } finally {
      setSaving(false);
    }
  }, [householdId]);

  // ready = inställningarna är på riktigt hämtade för detta hushåll (aldrig sant med tomma standardvärden)
  const ready = householdId !== null && loadedFor === householdId && !loading && !error;
  return { settings, loading, saving, error, ready, refresh, save };
}
