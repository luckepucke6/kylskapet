import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BackButton } from '../../../components/BackButton/BackButton';
import { SkeletonItemCard } from '../../../components/Skeleton/SkeletonItemCard';
import { useDelayedFlag } from '../../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { InventorySearch, PlaceTabs } from '../components/InventorySearch';
import { ItemList } from '../components/ItemList';
import { useInventoryList } from '../useInventoryList';
import { usePlaces } from '../hooks';
import { filterInventoryItems } from '../searchItems';

export function InventoryPage() {
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError, changeLevel, markDepleted, restockDialog } = useInventoryList(householdId);
  const [query, setQuery] = useState('');
  const inventoryPending = householdLoading || placesLoading || itemsLoading;
  const showSkeletons = useDelayedFlag(inventoryPending);
  const filteredItems = filterInventoryItems(items, query);
  const isSearching = Boolean(query.trim());
  const visiblePlaces = places.filter((place) =>
    !isSearching || itemsLoading || filteredItems.some((item) => item.place_id === place.id)
  );

  return (
    <InventoryFrame
      back
      title="Lager"
      active="pantry"
      hero={
        <header className="sk-stock-header">
          <BackButton className="sk-back-button--inline" />
          <h1 className="sk-title-1">Lager</h1>
          <InventorySearch
            value={query}
            onChange={setQuery}
            label="Sök i lagret"
            resultCount={filteredItems.length}
            totalCount={items.length}
          />
        </header>
      }
    >
      <div className="sk-stock">
        <PlaceTabs places={visiblePlaces} items={filteredItems} loading={itemsLoading} />
        {restockDialog}
        {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
        {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
        {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
        {inventoryPending && !places.length ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            {[0, 1, 2].map((index) => <SkeletonItemCard key={index} visible={showSkeletons} />)}
          </div>
        ) : isSearching && !itemsLoading && filteredItems.length === 0 ? (
          <EmptyMessage>Inga varor matchar "{query.trim()}".</EmptyMessage>
        ) : places.length ? (
          visiblePlaces.map((place) => {
            const placeItems = filteredItems.filter((item) => item.place_id === place.id);
            return (
              <section key={place.id} className="sk-stock-section">
                <h2 className="sk-title-2">
                  <Link className="sk-stock-link" to={`/plats/${place.id}`}>{place.name}</Link>
                </h2>
                {itemsLoading ? (
                  <div className="flex flex-col gap-3" aria-busy="true">
                    {[0, 1].map((index) => <SkeletonItemCard key={index} visible={showSkeletons} />)}
                  </div>
                ) : placeItems.length ? (
                  <ItemList items={placeItems} places={places} onLevelChange={changeLevel} onDeplete={markDepleted} />
                ) : (
                  <EmptyMessage>Inga varor på den här platsen ännu.</EmptyMessage>
                )}
              </section>
            );
          })
        ) : (
          <EmptyMessage>Inga platser hittades.</EmptyMessage>
        )}
      </div>
    </InventoryFrame>
  );
}
