import { PlusCircle, Trash } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ShoppingListRow } from '../../components/ShoppingListRow';
import { useHousehold } from '../auth/useHousehold';
import { useItems, usePlaces, useStaples } from '../inventory/hooks';
import type { Item } from '../inventory/types';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { getLevelLabel } from '../../lib/levels';
import { matchPantry } from './match';
import { useShoppingItems } from './hooks';
import { PutAwayPanel } from './PutAwayPanel';

function quantityLeft(item: Item): string {
  if (item.qty_type === 'level') return getLevelLabel(item.level ?? 0).toLocaleLowerCase('sv');
  if (item.qty_type === 'count') return `${item.count ?? 0} st`;
  return `${item.amount ?? 0} ${item.unit ?? ''}`.trim();
}

export function ShoppingPage() {
  const { householdId, error: householdError } = useHousehold();
  const {
    items: shoppingItems,
    loading,
    error: shoppingError,
    addShoppingItem,
    toggleDone,
    removeItem,
    clearDone,
  } = useShoppingItems(householdId);
  const { items, loading: itemsLoading, error: itemsError, refresh: refreshItems } = useItems(householdId);
  const { places } = usePlaces(householdId);
  const { staples, error: staplesError } = useStaples(householdId);
  const [name, setName] = useState('');
  const [storeMode, setStoreMode] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const doneCount = shoppingItems.filter((item) => item.done).length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = name.trim();
    if (!cleanedName) return;
    setActionError(null);
    try {
      await addShoppingItem(cleanedName);
      setName('');
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte lägga till varan.');
    }
  }

  async function runAction(action: () => Promise<void>) {
    setActionError(null);
    try {
      await action();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Åtgärden kunde inte genomföras.');
    }
  }

  return (
    <InventoryFrame title="Inköpslista" active="list">
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {shoppingError && <ErrorMessage>{shoppingError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {staplesError && <ErrorMessage>{staplesError}</ErrorMessage>}
      {actionError && <ErrorMessage>{actionError}</ErrorMessage>}

      <form className="sk-input" onSubmit={(event) => void submit(event)}>
        <PlusCircle weight="bold" aria-hidden="true" />
        <input
          aria-label="Lägg till vara på inköpslistan"
          placeholder="Lägg till vara…"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" variant="icon" className="sk-btn--soft" aria-label="Lägg till på listan">
          <PlusCircle weight="bold" aria-hidden="true" />
        </Button>
      </form>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className="sk-quick-chip"
          aria-pressed={storeMode}
          onClick={() => setStoreMode((current) => !current)}
        >
          Butiksläge {storeMode ? 'på' : 'av'}
        </button>
        {doneCount > 0 && (
          <Button variant="soft" onClick={() => void runAction(clearDone)}>
            <Trash weight="bold" aria-hidden="true" />
            Rensa avbockade
          </Button>
        )}
      </div>

      {doneCount > 0 && householdId && !loading && !itemsLoading && (
        <PutAwayPanel
          householdId={householdId}
          done={shoppingItems.filter((item) => item.done)}
          items={items}
          places={places}
          staples={staples}
          onFinished={async () => {
            await clearDone();
            await refreshItems();
          }}
        />
      )}

      {loading || itemsLoading ? (
        <p className="sk-small">Hämtar inköpslistan…</p>
      ) : shoppingItems.length ? (
        <ul className="flex list-none flex-col gap-3 p-0">
          {shoppingItems.map((shoppingItem) => {
            const match = matchPantry(shoppingItem.name, items, staples);
            let hemmaText = 'inte hemma';
            if (match?.type === 'staple') {
              hemmaText = 'Alltid hemma';
            } else if (match?.type === 'item') {
              const place = places.find(({ id }) => id === match.item.place_id);
              hemmaText = `${place?.name ?? 'Lager'} · ${quantityLeft(match.item)}`;
            }
            return (
              <li key={shoppingItem.id} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <ShoppingListRow
                    namn={shoppingItem.name}
                    hemmaText={hemmaText}
                    checked={shoppingItem.done}
                    storeMode={storeMode}
                    onToggle={() => void runAction(() => toggleDone(shoppingItem.id))}
                  />
                </div>
                <Button
                  variant="icon"
                  className="sk-btn--soft"
                  aria-label={`Ta bort ${shoppingItem.name}`}
                  onClick={() => void runAction(() => removeItem(shoppingItem.id))}
                >
                  <Trash weight="bold" aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyMessage>Inköpslistan är tom. Lägg till varor du behöver handla.</EmptyMessage>
      )}
    </InventoryFrame>
  );
}
