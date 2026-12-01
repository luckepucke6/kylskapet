import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { EatSoonCard } from '../../../components/EatSoonCard';
import { PlaceCard } from '../../../components/PlaceCard';
import { QuickAdd } from '../components/QuickAdd';
import { daysUntil } from '../../../lib/dates';
import { useAuth } from '../../auth/AuthProvider';
import { useHousehold } from '../../auth/useHousehold';
import { addItem } from '../api';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { parseQuickAdd } from '../parse';
import { isAvailable } from '../availability';
import type { Item } from '../types';
import { useItems, usePlaces } from '../hooks';
import { useState } from 'react';

function categoryLabel(category: Item['category']): string {
  return ({
    dairy: 'Mejeri',
    meat: 'Kött & fisk',
    produce: 'Frukt & grönt',
    dry: 'Torrvaror',
    spice: 'Kryddor & såser',
    frozen: 'Fryst',
    bread: 'Bröd & bakat',
    drink: 'Dryck',
    other: 'Övrigt',
  })[category];
}

export function HomePage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError, refresh } = useItems(householdId);
  const [message, setMessage] = useState<string | null>(null);

  async function addQuickItems(text: string) {
    const place = places[0];
    if (!householdId || !place) {
      const error = new Error('Det finns ingen plats att lägga varorna på.');
      setMessage(error.message);
      throw error;
    }
    setMessage(null);
    try {
      for (const draft of parseQuickAdd(text)) {
        await addItem({
          household_id: householdId,
          place_id: place.id,
          name: draft.name,
          category: 'other',
          qty_type: draft.qty_type,
          level: draft.level,
          count: draft.count,
          amount: draft.amount,
          unit: draft.unit,
          expires_on: null,
          barcode: null,
        });
      }
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Kunde inte lägga till varorna.');
      throw reason;
    } finally {
      await refresh();
    }
  }

  const availableItems = items.filter(isAvailable);
  const soon = availableItems
    .filter((item) => item.expires_on && (daysUntil(item.expires_on) ?? Infinity) <= 3)
    .sort((a, b) => (daysUntil(a.expires_on) ?? 0) - (daysUntil(b.expires_on) ?? 0))
    .map((item) => ({
      namn: item.name,
      kategori: categoryLabel(item.category),
      utgångsdatum: item.expires_on!,
    }));

  return (
    <InventoryFrame title="iSkafferi" active="home">
      <QuickAdd onAdd={addQuickItems} />
      <div className="flex items-center justify-between">
        <span className="flex gap-4">
          <Link className="font-bold text-ink" to="/grundvaror">Alltid hemma</Link>
          <Link className="font-bold text-ink" to="/hushall">Hushåll</Link>
        </span>
        <button type="button" className="text-sm font-bold text-ink-muted" onClick={() => void signOut()}>
          Logga ut
        </button>
      </div>
      {message && <ErrorMessage>{message}</ErrorMessage>}
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      <EatSoonCard items={soon} />
      <section className="flex flex-col gap-3" aria-labelledby="home-places">
        <h2 className="sk-title-2" id="home-places">Dina platser</h2>
        {householdLoading || placesLoading || itemsLoading ? (
          <p className="sk-small">Hämtar lagret…</p>
        ) : places.length ? (
          <div className="grid grid-cols-2 gap-3">
            {places.map((place) => {
              const placeItems = availableItems.filter((item) => item.place_id === place.id);
              const expiring = placeItems.filter(
                (item) => item.expires_on && (daysUntil(item.expires_on) ?? Infinity) <= 3,
              ).length;
              return (
                <PlaceCard
                  key={place.id}
                  plats={place.name}
                  antalVaror={placeItems.length}
                  antalSnart={expiring}
                  onClick={() => navigate(`/plats/${place.id}`)}
                />
              );
            })}
          </div>
        ) : (
          <EmptyMessage>Inga platser hittades.</EmptyMessage>
        )}
      </section>
    </InventoryFrame>
  );
}
