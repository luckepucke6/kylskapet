import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { EatSoonCard } from '../../../components/EatSoonCard';
import { FeatureCard } from '../../../components/FeatureCard';
import { PlaceCard } from '../../../components/PlaceCard';
import { QuickAdd } from '../../../components/QuickAdd';
import { Illustration } from '../../../illustrations';
import { daysUntil } from '../../../lib/dates';
import { useAuth } from '../../auth/AuthProvider';
import { useHousehold } from '../../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { isAvailable } from '../availability';
import type { Item } from '../types';
import { useItems, usePlaces } from '../hooks';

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

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 10) return 'God morgon';
  if (hour < 18) return 'Hej';
  return 'God kväll';
}

function todayLabel(now: Date): string {
  const text = new Intl.DateTimeFormat('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  return text.charAt(0).toLocaleUpperCase('sv') + text.slice(1);
}

export function HomePage() {
  const navigate = useNavigate();
  const now = new Date();
  const { signOut } = useAuth();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);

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
    <InventoryFrame
      title="iSkafferi"
      active="home"
      hero={
        <div className="sk-hero">
          <Illustration name="hero" />
          <div className="sk-hero__text">
            <p className="sk-small">{todayLabel(now)}</p>
            <h1 className="sk-title-1">{greeting(now)}</h1>
          </div>
        </div>
      }
    >
      <div className="relative -mt-12">
        <QuickAdd onAdd={(text) => navigate('/vara/ny', { state: { name: text } })} />
      </div>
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
      <FeatureCard
        to="/recept"
        title="Vad kan jag laga?"
        text="Recept på det du har hemma"
        illustration="recipe"
        tint="var(--color-place-pantry-soft)"
      />
      <FeatureCard
        to="/lista"
        title="Fota kvittot"
        text="Hela handlingen på några sekunder"
        illustration="receipt"
      />
      <div className="flex items-center justify-between">
        <span className="flex gap-4">
          <Link className="font-bold text-ink" to="/grundvaror">Alltid hemma</Link>
          <Link className="font-bold text-ink" to="/hushall">Hushåll</Link>
          <Link className="font-bold text-ink" to="/installningar">Inställningar</Link>
        </span>
        <button type="button" className="text-sm font-bold text-ink-muted" onClick={() => void signOut()}>
          Logga ut
        </button>
      </div>
    </InventoryFrame>
  );
}
