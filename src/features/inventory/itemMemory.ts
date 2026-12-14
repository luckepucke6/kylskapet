import type { ItemMemory } from './types';

// Samma normalisering som i item_memory_norm.
export function normalizeItemName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').normalize('NFC').toLowerCase();
}

// React Query ersätter listan vid ändringar. Dela indexet mellan alla rader i kön.
const indexes = new WeakMap<ItemMemory[], Map<string, ItemMemory>>();

export function findItemMemory(memory: ItemMemory[] | undefined, name: string) {
  if (!memory?.length) return undefined;
  let index = indexes.get(memory);
  if (!index) {
    index = new Map(memory.map((row) => [row.name_norm, row]));
    indexes.set(memory, index);
  }
  return index.get(normalizeItemName(name));
}
