import { Link } from 'react-router-dom';
import { useHousehold } from '../../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { ItemList } from '../components/ItemList';
import type { Level } from '../../../lib/levels';
import { useRestockPrompt } from '../../shopping/RestockPrompt';
import { useItems, usePlaces } from '../hooks';

export function InventoryPage() {
  const { householdId, loading: householdLoading } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError, changeLevel } = useItems(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);

  // Ändra nivå och fråga om inköpslistan om varan blev slut.
  async function handleLevelChange(itemId: string, level: Level) {
    const before = items;
    const saved = await changeLevel(itemId, level);
    if (saved && level === 0) {
      await askRestock(before, before.map((item) => (item.id === itemId ? saved : item)));
    }
  }

  return (
    <InventoryFrame title="Lager" active="pantry">
      {restockDialog}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {householdLoading || placesLoading || itemsLoading ? (
        <p className="sk-small">Hämtar lagret…</p>
      ) : places.length ? (
        places.map((place) => {
          const placeItems = items.filter((item) => item.place_id === place.id);
          return (
            <section key={place.id} className="flex flex-col gap-3">
              <h2 className="sk-title-2">
                <Link className="text-ink no-underline" to={`/plats/${place.id}`}>{place.name}</Link>
              </h2>
              {placeItems.length ? (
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
