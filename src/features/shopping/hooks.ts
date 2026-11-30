import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addMissingFromRecipe as saveMissingFromRecipe,
  addShoppingItem as saveShoppingItem,
  clearDone as clearDoneRequest,
  fetchShoppingItems,
  removeItem as removeItemRequest,
  toggleDone as saveDone,
} from './api';
import type { AddShoppingItemOptions, ShoppingItem } from './api';

export { addMissingFromRecipe } from './api';
export type { AddShoppingItemOptions, ShoppingItem } from './api';

function normalizeName(name: string): string {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('sv');
}

export function useShoppingItems(householdId: string | null) {
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [error, setError] = useState<string | null>(null);
  const itemsRef = useRef(items);
  const mutationVersions = useRef(new Map<string, number>());
  const refreshVersion = useRef(0);
  itemsRef.current = items;

  const refresh = useCallback(async () => {
    if (!householdId) {
      refreshVersion.current += 1;
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const requestVersion = ++refreshVersion.current;
    try {
      const fetched = await fetchShoppingItems(householdId);
      if (requestVersion === refreshVersion.current) setItems(fetched);
    } catch (reason) {
      if (requestVersion === refreshVersion.current) {
        setError(reason instanceof Error ? reason.message : 'Kunde inte hämta inköpslistan.');
      }
    } finally {
      if (requestVersion === refreshVersion.current) setLoading(false);
    }
  }, [householdId]);

  const addShoppingItem = useCallback(async (name: string, options: AddShoppingItemOptions = {}) => {
    if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
    const cleanedName = name.trim();
    if (!cleanedName) return;
    refreshVersion.current += 1;
    setLoading(false);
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
    setError(null);
    setItems((current) => [optimisticItem, ...current]);
    try {
      const saved = await saveShoppingItem(householdId, cleanedName, options);
      setItems((current) => current.map((item) => item.id === optimisticId ? saved : item));
    } catch (reason) {
      setItems((current) => current.filter((item) => item.id !== optimisticId));
      const message = reason instanceof Error ? reason.message : 'Kunde inte lägga till varan på inköpslistan.';
      setError(message);
      throw new Error(message);
    }
  }, [householdId]);

  const addMissingFromRecipe = useCallback(async (names: string[], recipeTitle: string) => {
    if (!householdId) throw new Error('Hushållet kunde inte hämtas.');
    const knownNames = new Set(itemsRef.current.map(({ name }) => normalizeName(name)));
    const missingNames = names.map((name) => name.trim()).filter((name) => {
      const normalized = normalizeName(name);
      if (!normalized || knownNames.has(normalized)) return false;
      knownNames.add(normalized);
      return true;
    });
    if (!missingNames.length) return;
    refreshVersion.current += 1;
    setLoading(false);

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
    setError(null);
    setItems((current) => [...temporaryItems, ...current]);
    try {
      const saved = await saveMissingFromRecipe(householdId, missingNames, recipeTitle);
      setItems((current) => [...saved, ...current.filter((item) => !temporaryIds.has(item.id))]);
    } catch (reason) {
      setItems((current) => current.filter((item) => !temporaryIds.has(item.id)));
      const message = reason instanceof Error ? reason.message : 'Kunde inte lägga till receptets varor på inköpslistan.';
      setError(message);
      throw new Error(message);
    }
  }, [householdId]);

  const toggleShoppingItem = useCallback(async (id: string) => {
    if (id.startsWith('temp-')) return;
    const previous = itemsRef.current.find((item) => item.id === id);
    if (!previous || !householdId) return;
    refreshVersion.current += 1;
    setLoading(false);
    const version = (mutationVersions.current.get(id) ?? 0) + 1;
    mutationVersions.current.set(id, version);
    const done = !previous.done;
    setError(null);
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
      setError(message);
      throw new Error(message);
    }
  }, [householdId]);

  const removeShoppingItem = useCallback(async (id: string) => {
    if (id.startsWith('temp-')) return;
    const previous = itemsRef.current.find((item) => item.id === id);
    if (!previous) return;
    refreshVersion.current += 1;
    setLoading(false);
    const version = (mutationVersions.current.get(id) ?? 0) + 1;
    mutationVersions.current.set(id, version);
    setError(null);
    setItems((current) => current.filter((item) => item.id !== id));
    try {
      await removeItemRequest(id);
    } catch (reason) {
      if (mutationVersions.current.get(id) !== version) return;
      setItems((current) => current.some((item) => item.id === id) ? current : [previous, ...current]);
      const message = reason instanceof Error ? reason.message : 'Kunde inte ta bort varan från inköpslistan.';
      setError(message);
      throw new Error(message);
    }
  }, []);

  const clearDone = useCallback(async () => {
    if (!householdId) return;
    const removed = itemsRef.current.filter((item) => item.done);
    if (!removed.length) return;
    refreshVersion.current += 1;
    setLoading(false);
    setError(null);
    setItems((current) => current.filter((item) => !item.done));
    try {
      await clearDoneRequest(householdId);
    } catch (reason) {
      setItems((current) => [...removed.filter(({ id }) => !current.some((item) => item.id === id)), ...current]);
      const message = reason instanceof Error ? reason.message : 'Kunde inte rensa avbockade varor.';
      setError(message);
      throw new Error(message);
    }
  }, [householdId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    items,
    loading,
    error,
    refresh,
    addShoppingItem,
    addMissingFromRecipe,
    toggleDone: toggleShoppingItem,
    removeItem: removeShoppingItem,
    clearDone,
  };
}
