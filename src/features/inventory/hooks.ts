import { useCallback, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { deleteItem, getPlaces, fetchItems, fetchStaples, fetchItemMemory, updateItem as saveItem } from './api';
import type { Item, Staple } from './types';
import type { LevelChoice } from '../../lib/levels';
import { keys } from '../../lib/queryKeys';

export function usePlaces(householdId: string | null) {
  const query = useQuery({
    queryKey: keys.places(householdId ?? ''),
    queryFn: () => getPlaces(householdId!),
    enabled: Boolean(householdId),
  });
  return {
    places: query.data ?? [],
    loading: Boolean(householdId) && query.isPending,
    error: query.error instanceof Error ? query.error.message : null,
    refresh: query.refetch,
  };
}

// Varuminnet för hushållet (tomt tills det hunnit hämtas)
export function useItemMemory(householdId: string | null) {
  const query = useQuery({
    queryKey: keys.itemMemory(householdId ?? ''),
    queryFn: () => fetchItemMemory(householdId!),
    enabled: Boolean(householdId),
  });
  return {
    memory: query.data ?? [],
    loading: Boolean(householdId) && query.isPending,
    error: query.error instanceof Error ? query.error.message : null,
  };
}

export function useItems(householdId: string | null, placeId?: string) {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const changeVersions = useRef(new Map<string, number>());
  // Rader med pågående nivåändring: ignorera dubbelklick
  const changing = useRef(new Set<string>());
  const query = useQuery({
    queryKey: keys.items(householdId ?? '', placeId),
    queryFn: async () => {
      const items = await fetchItems(householdId!);
      return placeId ? items.filter((item) => item.place_id === placeId) : items;
    },
    enabled: Boolean(householdId),
  });
  const items = query.data ?? [];

  // Returnerar den sparade varan (eller null om inget sparades).
  const changeLevel = useCallback(async (id: string, level: LevelChoice): Promise<Item | null> => {
    if (id.startsWith('temp-')) return null;
    if (changing.current.has(id)) return null;
    changing.current.add(id);
    try {
    // Avbryt pågående hämtningar innan vi tar ögonblicksbilden
    if (householdId) await queryClient.cancelQueries({ queryKey: keys.items(householdId) });
    const previous = queryClient.getQueryData<Item[]>(keys.items(householdId ?? '', placeId))?.find((item) => item.id === id);
    if (previous?.qty_type !== 'level') return null;
    const version = (changeVersions.current.get(id) ?? 0) + 1;
    changeVersions.current.set(id, version);
    setMutationError(null);
    queryClient.setQueryData<Item[]>(keys.items(householdId ?? '', placeId), (current) => (
      current?.map((item) => item.id === id ? { ...item, level } : item)
    ));
    try {
      const saved = await saveItem(id, { level });
      if (changeVersions.current.get(id) === version) {
        queryClient.setQueryData<Item[]>(keys.items(householdId ?? '', placeId), (current) => (
          current?.map((item) => item.id === id ? saved : item)
        ));
      }
      return saved;
    } catch (reason) {
      if (changeVersions.current.get(id) !== version) return null;
      queryClient.setQueryData<Item[]>(keys.items(householdId ?? '', placeId), (current) => (
        current?.map((item) => item.id === id ? previous : item)
      ));
      setMutationError(reason instanceof Error ? reason.message : 'Kunde inte ändra nivån.');
      return null;
    }
    } finally {
      changing.current.delete(id);
      // Synka alla items-nycklar (även syskon) med servern
      if (householdId) {
        void queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
        void queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
      }
    }
  }, [householdId, placeId, queryClient]);

  const removeLevelItem = useCallback(async (item: Item) => {
    if (!householdId || item.qty_type !== 'level' || item.id.startsWith('temp-') || changing.current.has(item.id)) return false;
    changing.current.add(item.id);
    setMutationError(null);
    try {
      await deleteItem(item.id);
      void queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      void queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
      return true;
    } catch (reason) {
      setMutationError(reason instanceof Error ? reason.message : 'Kunde inte ta bort varan.');
      return false;
    } finally {
      changing.current.delete(item.id);
    }
  }, [householdId, queryClient]);

  return {
    items,
    loading: Boolean(householdId) && query.isPending,
    error: mutationError ?? (query.error instanceof Error ? query.error.message : null),
    refresh: query.refetch,
    changeLevel,
    removeLevelItem,
  };
}

export function useStaples(householdId: string | null) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: keys.staples(householdId ?? ''),
    queryFn: () => fetchStaples(householdId!),
    enabled: Boolean(householdId),
  });
  const setStaples = useCallback((update: Staple[] | ((current: Staple[]) => Staple[])) => {
    if (householdId) void queryClient.cancelQueries({ queryKey: keys.staples(householdId) });
    queryClient.setQueryData<Staple[]>(keys.staples(householdId ?? ''), (current = []) => (
      typeof update === 'function' ? update(current) : update
    ));
  }, [householdId, queryClient]);
  return {
    staples: query.data ?? [],
    setStaples,
    loading: Boolean(householdId) && query.isPending,
    error: query.error instanceof Error ? query.error.message : null,
    refresh: query.refetch,
  };
}
