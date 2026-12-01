import { PlusCircle, Trash } from '@phosphor-icons/react';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '../../components/Button';
import { ShoppingListRow } from '../../components/ShoppingListRow';
import { useHousehold } from '../auth/useHousehold';
import { useItems, usePlaces, useStaples } from '../inventory/hooks';
import type { Item, ItemCategory } from '../inventory/types';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { getLevelLabel } from '../../lib/levels';
import { isAvailable } from '../inventory/availability';
import { matchPantry, searchItems, suggestRestock } from './match';
import { useShoppingItems } from './hooks';
import { PutAwayPanel } from './PutAwayPanel';

const storeCategoryLabels: Record<ItemCategory, string> = {
  produce: 'Frukt & grönt',
  bread: 'Bröd & bakat',
  dairy: 'Mejeri',
  meat: 'Kött & fisk',
  frozen: 'Fryst',
  dry: 'Torrvaror',
  spice: 'Kryddor & såser',
  drink: 'Dryck',
  other: 'Övrigt',
};
const storeCategoryOrder: ItemCategory[] = [
  'produce',
  'bread',
  'dairy',
  'meat',
  'frozen',
  'dry',
  'spice',
  'drink',
  'other',
];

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
  const [pantryQuery, setPantryQuery] = useState('');
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const doneCount = shoppingItems.filter((item) => item.done).length;
  const restockSuggestions = !loading && !itemsLoading
    ? suggestRestock(items, staples, shoppingItems.map(({ name: shoppingName }) => shoppingName))
    : [];
  const searchMatch = pantryQuery.trim() ? matchPantry(pantryQuery.trim(), items, staples) : null;
  const suggestions = !itemsLoading && pantryQuery.trim() && !suggestionsDismissed
    ? searchItems(pantryQuery.trim(), items).slice(0, 6)
    : [];
  const listboxId = 'pantry-search-suggestions';
  let searchResult = '';
  if (searchMatch?.type === 'staple') {
    searchResult = 'Alltid hemma';
  } else if (searchMatch?.type === 'item') {
    const place = places.find(({ id }) => id === searchMatch.item.place_id);
    searchResult = `${place?.name ?? 'Lager'} · ${quantityLeft(searchMatch.item)}`;
  } else if (pantryQuery.trim()) {
    searchResult = 'Nej, inte hemma';
  }
  const shoppingRows = shoppingItems.map((shoppingItem) => {
    const match = matchPantry(shoppingItem.name, items, staples);
    let hemmaText = 'inte hemma';
    if (match?.type === 'staple') {
      hemmaText = 'Alltid hemma';
    } else if (match?.type === 'item') {
      const place = places.find(({ id }) => id === match.item.place_id);
      hemmaText = `${place?.name ?? 'Lager'} · ${quantityLeft(match.item)}`;
    }
    // Items without a pantry match are collected under Övrigt in store mode.
    const category: ItemCategory = match?.type === 'item' ? match.item.category : 'other';
    return {
      shoppingItem,
      hemmaText,
      category,
    };
  });

  function renderShoppingRow({
    shoppingItem,
    hemmaText,
  }: (typeof shoppingRows)[number]) {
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
  }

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

  function chooseSuggestion(item: Item) {
    setPantryQuery(item.name);
    setSuggestionsDismissed(true);
    setActiveSuggestionIndex(0);
  }

  function handlePantryKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestionIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestionIndex((index) => (index - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === 'Enter' && suggestions[activeSuggestionIndex]) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeSuggestionIndex]);
    } else if (event.key === 'Escape') {
      setSuggestionsDismissed(true);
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

      {storeMode && (
        <div className="sk-store-search">
          <div className="sk-input">
            <input
              role="combobox"
              aria-label="Sök i hemmalagret"
              aria-autocomplete="list"
              aria-expanded={suggestions.length > 0}
              aria-controls={listboxId}
              aria-activedescendant={suggestions[activeSuggestionIndex]
                ? `pantry-suggestion-${suggestions[activeSuggestionIndex].id}`
                : undefined}
              placeholder="Har jag…?"
              value={pantryQuery}
              onChange={(event) => {
                setPantryQuery(event.target.value);
                setSuggestionsDismissed(false);
                setActiveSuggestionIndex(0);
              }}
              onKeyDown={handlePantryKeyDown}
              onFocus={() => setSuggestionsDismissed(false)}
              onBlur={() => setSuggestionsDismissed(true)}
            />
          </div>
          {suggestions.length > 0 && (
            <ul id={listboxId} className="sk-store-search__list" role="listbox" aria-label="Förslag från hemmalagret">
              {suggestions.map((item, index) => (
                <li key={item.id} role="presentation">
                  <button
                    id={`pantry-suggestion-${item.id}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={index === activeSuggestionIndex}
                    className="sk-store-search__option"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseSuggestion(item)}
                  >
                    {item.image_url?.startsWith('https://')
                      ? <img className="sk-store-search__image" src={item.image_url} alt="" />
                      : <span className="sk-store-search__placeholder" aria-hidden="true" />}
                    <span className="sk-store-search__details">
                      <span className="sk-store-search__name">{item.name}</span>
                      <span className="sk-store-search__meta">
                        {storeCategoryLabels[item.category]} · {isAvailable(item) ? 'Finns hemma' : 'Slut hemma'}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!itemsLoading && pantryQuery.trim() && <p className="sk-small">{searchResult}</p>}
        </div>
      )}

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

      {!loading && !itemsLoading && restockSuggestions.length > 0 && (
        <section>
          <h2 className="text-base font-semibold">Slut hemma – lägg till?</h2>
          <div className="flex flex-wrap gap-2">
            {restockSuggestions.map((item) => (
              <button
                key={`${item.id}-${item.name}`}
                type="button"
                className="sk-quick-chip"
                onClick={() => void runAction(() => addShoppingItem(item.name))}
              >
                {item.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {loading || itemsLoading ? (
        <p className="sk-small">Hämtar inköpslistan…</p>
      ) : shoppingItems.length ? (
        storeMode ? (
          <div className="flex flex-col gap-4">
            {storeCategoryOrder.map((category) => {
              const rows = shoppingRows.filter((row) => row.category === category);
              if (!rows.length) return null;
              return (
                <section key={category}>
                  <h2 className="text-base font-semibold">{storeCategoryLabels[category]}</h2>
                  <ul className="flex list-none flex-col gap-3 p-0">
                    {rows.map(renderShoppingRow)}
                  </ul>
                </section>
              );
            })}
          </div>
        ) : (
          <ul className="flex list-none flex-col gap-3 p-0">
            {shoppingRows.map(renderShoppingRow)}
          </ul>
        )
      ) : (
        <EmptyMessage>Inköpslistan är tom. Lägg till varor du behöver handla.</EmptyMessage>
      )}
    </InventoryFrame>
  );
}
