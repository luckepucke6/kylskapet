import { Button } from '../../../components/Button';
import { findItemMemory, normalizeItemName } from '../itemMemory';
import type { ItemMemory } from '../types';

export function ItemMemorySuggestions({
  memory, name, includeExact = false, rows = false, onSelect,
}: {
  memory: ItemMemory[];
  name: string;
  includeExact?: boolean;
  rows?: boolean;
  onSelect: (name: string) => void;
}) {
  const query = normalizeItemName(name);
  if (!query) return null;

  const exact = includeExact && findItemMemory(memory, name);
  const suggestions = exact ? [exact] : [];
  for (const row of memory) {
    if (row.name_norm !== query && row.name_norm.includes(query)) suggestions.push(row);
    if (suggestions.length === 6) break;
  }
  if (!suggestions.length) return null;

  return (
    <ul aria-label="Tidigare varor" className={rows ? 'sk-item-suggestions' : 'm-0 flex list-none flex-col gap-2 p-0'}>
      {suggestions.map(({ name_norm }) => (
        <li key={name_norm}>
          <Button variant="secondary" className={rows ? 'w-full' : 'min-h-14! w-full justify-start'} onClick={() => onSelect(name_norm)}>
            {name_norm}
          </Button>
        </li>
      ))}
    </ul>
  );
}
