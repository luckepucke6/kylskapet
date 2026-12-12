import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BackButton } from '../../../components/BackButton/BackButton';
import { SkeletonItemCard } from '../../../components/Skeleton/SkeletonItemCard';
import { useDelayedFlag } from '../../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { InventorySearch } from '../components/InventorySearch';
import { ItemList } from '../components/ItemList';
import type { Level } from '../../../lib/levels';
import { useRestockPrompt } from '../../shopping/RestockPrompt';
import { useItems, usePlaces } from '../hooks';
import { filterInventoryItems } from '../searchItems';

export function InventoryPage() {
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError, changeLevel } = useItems(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const [query, setQuery] = useState('');
  const inventoryPending = householdLoading || placesLoading || itemsLoading;
  const showSkeletons = useDelayedFlag(inventoryPending);
  const filteredItems = filterInventoryItems(items, query);
  const isSearching = Boolean(query.trim());

  // Ändra nivå och fråga om inköpslistan om varan blev slut.
  async function handleLevelChange(itemId: string, level: Level) {
    const before = items;
    const saved = await changeLevel(itemId, level);
    if (saved && level === 0) {
      await askRestock(before, before.map((item) => (item.id === itemId ? saved : item)));
    }
  }

  return (
    <InventoryFrame back title="Lager" active="pantry">
      <BackButton />
      {restockDialog}
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      <InventorySearch
        value={query}
        onChange={setQuery}
        label="Sök i lagret"
        resultCount={filteredItems.length}
        totalCount={items.length}
      />
      {inventoryPending && !places.length ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2].map((index) => <SkeletonItemCard key={index} visible={showSkeletons} />)}
        </div>
      ) : isSearching && !itemsLoading && filteredItems.length === 0 ? (
        <EmptyMessage>Inga varor matchar "{query.trim()}".</EmptyMessage>
      ) : places.length ? (
        places
          .filter((place) => !isSearching || itemsLoading || filteredItems.some((item) => item.place_id === place.id))
          .map((place) => {
            const placeItems = filteredItems.filter((item) => item.place_id === place.id);
            return (
              <section key={place.id} className="flex flex-col gap-3">
                <h2 className="sk-title-2">
                  <Link className="text-ink no-underline" to={`/plats/${place.id}`}>{place.name}</Link>
                </h2>
                {itemsLoading ? (
                  <div className="flex flex-col gap-3" aria-busy="true">
                    {[0, 1].map((index) => <SkeletonItemCard key={index} visible={showSkeletons} />)}
                  </div>
                ) : placeItems.length ? (
                  <ItemList items={placeItems} places={places} onLevelChange={(id, level) => void handleLevelChange(id, level)} />
                ) : (
                  <EmptyMessage>Inga varor på den här platsen ännu.</EmptyMessage>
                )}
              </section>
            );
          })
      ) : (
        <EmptyMessage>Inga platser hittades.</EmptyMessage>
      )}
    </InventoryFrame>
  );
}
