import { useCallback, useEffect, useRef, useState } from 'react';
import { getPlaces, fetchItems, fetchStaples, updateItem as saveItem } from './api';
import type { Item, Place, Staple } from './types';
import type { Level } from '../../lib/levels';

export function usePlaces(householdId: string | null) {
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!householdId) {
      setPlaces([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setPlaces(await getPlaces(householdId));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte hämta platserna.');
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => { void refresh(); }, [refresh]);
  return { places, loading, error, refresh };
}

export function useItems(householdId: string | null) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const changeVersions = useRef(new Map<string, number>());
  const [loadedHouseholdId, setLoadedHouseholdId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!householdId) {
      requestVersion.current += 1;
      setItems([]);
      setLoadedHouseholdId(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const version = ++requestVersion.current;
    try {
      const fetched = await fetchItems(householdId);
      if (requestVersion.current === version) setItems(fetched);
    } catch (reason) {
      if (requestVersion.current === version) {
        setError(reason instanceof Error ? reason.message : 'Kunde inte hämta varorna.');
      }
    } finally {
      if (requestVersion.current === version) {
        setLoadedHouseholdId(householdId);
        setLoading(false);
      }
    }
  }, [householdId]);

  // Returnerar den sparade varan (eller null om inget sparades).
  const changeLevel = useCallback(async (id: string, level: Level): Promise<Item | null> => {
    if (id.startsWith('temp-')) return null;
    const previous = items.find((item) => item.id === id);
    if (!previous) return null;
    requestVersion.current += 1;
    setLoading(false);
    const version = (changeVersions.current.get(id) ?? 0) + 1;
    changeVersions.current.set(id, version);
    setItems((current) => current.map((item) => item.id === id ? { ...item, level } : item));
    setError(null);
    try {
      const saved = await saveItem(id, { level });
      if (changeVersions.current.get(id) === version) {
        setItems((current) => current.map((item) => item.id === id ? saved : item));
      }
      return saved;
    } catch (reason) {
      if (changeVersions.current.get(id) !== version) return null;
      setItems((current) => current.map((item) => item.id === id ? previous : item));
      setError(reason instanceof Error ? reason.message : 'Kunde inte ändra nivån.');
      return null;
    }
  }, [items]);

  useEffect(() => { void refresh(); }, [refresh]);
  return {
    items,
    loading: loading || Boolean(householdId && loadedHouseholdId !== householdId),
    error,
    refresh,
    changeLevel,
  };
}

export function useStaples(householdId: string | null) {
  const [staples, setStaples] = useState<Staple[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!householdId) {
      setStaples([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setStaples(await fetchStaples(householdId));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte hämta grundvarorna.');
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => { void refresh(); }, [refresh]);
  return { staples, setStaples, loading, error, refresh };
}
