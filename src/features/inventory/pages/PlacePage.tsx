import { Link, useParams } from 'react-router-dom';
import { useHousehold } from '../../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { ItemList } from '../components/ItemList';
import { useItems, usePlaces } from '../hooks';

export function PlacePage() {
  const { id } = useParams();
  const { householdId } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError, changeLevel } = useItems(householdId);
  const place = places.find((candidate) => candidate.id === id);
  const placeItems = items.filter((item) => item.place_id === id);

  return (
    <InventoryFrame title={place?.name ?? 'Plats'} active="pantry">
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {placesLoading || itemsLoading ? (
        <p className="sk-small">Hämtar varor…</p>
      ) : !place ? (
        <EmptyMessage>Den här platsen finns inte.</EmptyMessage>
      ) : placeItems.length ? (
        <ItemList items={placeItems} places={places} onLevelChange={(itemId, level) => void changeLevel(itemId, level)} />
      ) : (
        <EmptyMessage>Det finns inga varor här ännu. <Link className="font-bold text-ink" to="/vara/ny">Lägg till en vara</Link>.</EmptyMessage>
      )}
    </InventoryFrame>
  );
}
