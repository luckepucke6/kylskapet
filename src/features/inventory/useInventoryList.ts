import { useRestockPrompt } from '../shopping/RestockPrompt';
import { restockAfterDeletion } from '../shopping/match';
import { useItems } from './hooks';
import type { Item } from './types';

export function useInventoryList(householdId: string | null) {
  // Även platsvyn behöver hela lagret för att hitta andra exemplar.
  const inventory = useItems(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);

  async function markDepleted(item: Item) {
    if (!window.confirm(`Ta bort ${item.name}?`)) return;
    if (!await inventory.removeLevelItem(item)) return;
    const after = restockAfterDeletion(inventory.items, item);
    if (after) await askRestock(inventory.items, after).catch(() => undefined);
  }

  return { ...inventory, markDepleted, restockDialog };
}
