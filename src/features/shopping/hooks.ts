import { useCallback, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addMissingFromRecipe as saveMissingFromRecipe,
  addShoppingItem as saveShoppingItem,
  clearDone as clearDoneRequest,
  fetchShoppingItems,
  removeItem as removeItemRequest,
  toggleDone as saveDone,
} from './api';
import type { AddShoppingItemOptions, ShoppingItem } from './api';
import { keys } from '../../lib/queryKeys';

export { addMissingFromRecipe } from './api';
export type { AddShoppingItemOptions, ShoppingItem } from './api';

function normalizeName(name: string): string {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('sv');
}

export function useShoppingItems(householdId: string | null) {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const mutationVersions = useRef(new Map<string, number>());
  // Rader med pågående avbockning: ignorera dubbelklick tills svaret kommit
  const toggling = useRef(new Set<string>());
  const query = useQuery({
    queryKey: keys.shopping(householdId ?? ''),
    queryFn: () => fetchShoppingItems(householdId!),
    enabled: Boolean(householdId),
  });
  const items = query.data ?? [];
  const getItems = useCallback(
    () => queryClient.getQueryData<ShoppingItem[]>(keys.shopping(householdId ?? '')) ?? [],
    [householdId, queryClient],
  );
  const setItems = useCallback((update: ShoppingItem[] | ((current: ShoppingItem[]) => ShoppingItem[])) => {
    queryClient.setQueryData<ShoppingItem[]>(keys.shopping(householdId ?? ''), (current = []) => (
      typeof update === 'function' ? update(current) : update
    ));
  }, [householdId, queryClient]);
  const invalidate = useCallback(() => {
    if (householdId) void queryClient.invalidateQueries({ queryKey: keys.shopping(householdId) });
  }, [householdId, queryClient]);

  const addShoppingItem = useCallback(async (name: string, options: AddShoppingItemOptions = {}) => {
    if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
    const cleanedName = name.trim();
    if (!cleanedName) return;
    await queryClient.cancelQueries({ queryKey: keys.shopping(householdId) });
    const optimisticId = `temp-${Date.now()}-${Math.random()}`;
    const optimisticItem: ShoppingItem = {
      id: optimisticId,
      household_id: householdId,
      name: cleanedName,
      item_id: options.itemId ?? null,
      source_recipe: options.sourceRecipe ?? null,
      done: false,
      created_at: new Date().toISOString(),
    };
    setMutationError(null);
    setItems((current) => [optimisticItem, ...current]);
    try {
      const saved = await saveShoppingItem(householdId, cleanedName, options);
      setItems((current) => current.map((item) => item.id === optimisticId ? saved : item));
      invalidate();
    } catch (reason) {
      setItems((current) => current.filter((item) => item.id !== optimisticId));
      const message = reason instanceof Error ? reason.message : 'Kunde inte lägga till varan på inköpslistan.';
      setMutationError(message);
      throw new Error(message);
    }
  }, [householdId, invalidate, queryClient, setItems]);

  const addMissingFromRecipe = useCallback(async (names: string[], recipeTitle: string) => {
    if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
    await queryClient.cancelQueries({ queryKey: keys.shopping(householdId) });
    const knownNames = new Set(getItems().map(({ name }) => normalizeName(name)));
    const missingNames = names.map((name) => name.trim()).filter((name) => {
      const normalized = normalizeName(name);
      if (!normalized || knownNames.has(normalized)) return false;
      knownNames.add(normalized);
      return true;
    });
    if (!missingNames.length) return;

    const temporaryItems = missingNames.map((name, index): ShoppingItem => ({
      id: `temp-recipe-${Date.now()}-${index}`,
      household_id: householdId,
      name,
      item_id: null,
      source_recipe: recipeTitle,
      done: false,
      created_at: new Date().toISOString(),
    }));
    const temporaryIds = new Set(temporaryItems.map(({ id }) => id));
    setMutationError(null);
    setItems((current) => [...temporaryItems, ...current]);
    try {
      const saved = await saveMissingFromRecipe(householdId, missingNames, recipeTitle);
      setItems((current) => [...saved, ...current.filter((item) => !temporaryIds.has(item.id))]);
      invalidate();
    } catch (reason) {
      setItems((current) => current.filter((item) => !temporaryIds.has(item.id)));
      const message = reason instanceof Error ? reason.message : 'Kunde inte lägga till receptets varor på inköpslistan.';
      setMutationError(message);
      throw new Error(message);
    }
  }, [getItems, householdId, invalidate, queryClient, setItems]);

  const toggleShoppingItem = useCallback(async (id: string) => {
    if (id.startsWith('temp-')) return;
    if (!householdId) return;
    if (toggling.current.has(id)) return;
    toggling.current.add(id);
    try {
    await queryClient.cancelQueries({ queryKey: keys.shopping(householdId) });
    const previous = getItems().find((item) => item.id === id);
    if (!previous) throw new Error('Varan hittades inte.');
    const version = (mutationVersions.current.get(id) ?? 0) + 1;
    mutationVersions.current.set(id, version);
    const done = !previous.done;
    setMutationError(null);
    setItems((current) => current.map((item) => item.id === id ? { ...item, done } : item));
    try {
      const saved = await saveDone(id, done);
      if (mutationVersions.current.get(id) === version) {
        setItems((current) => current.map((item) => item.id === id ? saved : item));
      }
    } catch (reason) {
      if (mutationVersions.current.get(id) !== version) return;
      setItems((current) => current.map((item) => item.id === id ? previous : item));
      const message = reason instanceof Error ? reason.message : 'Kunde inte ändra varans status.';
      setMutationError(message);
      throw new Error(message);
    }
    } finally {
      toggling.current.delete(id);
      // Synka alltid med servern, även om en nyare version passerat
      invalidate();
    }
  }, [getItems, householdId, invalidate, queryClient, setItems]);

  const removeShoppingItem = useCallback(async (id: string) => {
    if (id.startsWith('temp-')) return;
    if (!householdId) return;
    await queryClient.cancelQueries({ queryKey: keys.shopping(householdId) });
    const previous = getItems().find((item) => item.id === id);
    if (!previous) return;
    const version = (mutationVersions.current.get(id) ?? 0) + 1;
    mutationVersions.current.set(id, version);
    setMutationError(null);
    setItems((current) => current.filter((item) => item.id !== id));
    try {
      await removeItemRequest(id);
      invalidate();
    } catch (reason) {
      if (mutationVersions.current.get(id) !== version) return;
      setItems((current) => current.some((item) => item.id === id) ? current : [previous, ...current]);
      const message = reason instanceof Error ? reason.message : 'Kunde inte ta bort varan från inköpslistan.';
      setMutationError(message);
      throw new Error(message);
    }
  }, [getItems, householdId, invalidate, queryClient, setItems]);

  const clearDone = useCallback(async () => {
    if (!householdId) return;
    await queryClient.cancelQueries({ queryKey: keys.shopping(householdId) });
    const removed = getItems().filter((item) => item.done);
    if (!removed.length) return;
    setMutationError(null);
    setItems((current) => current.filter((item) => !item.done));
    try {
      await clearDoneRequest(householdId);
      invalidate();
    } catch (reason) {
      setItems((current) => [...removed.filter(({ id }) => !current.some((item) => item.id === id)), ...current]);
      const message = reason instanceof Error ? reason.message : 'Kunde inte rensa avbockade varor.';
      setMutationError(message);
      throw new Error(message);
    }
  }, [getItems, householdId, invalidate, queryClient, setItems]);

  return {
    items,
    loading: Boolean(householdId) && query.isPending,
    error: mutationError ?? (query.error instanceof Error ? query.error.message : null),
    refresh: query.refetch,
    addShoppingItem,
    addMissingFromRecipe,
    toggleDone: toggleShoppingItem,
    removeItem: removeShoppingItem,
    clearDone,
  };
}
