import { useState } from 'react';
import { motion } from 'motion/react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BackButton } from '../../../components/BackButton/BackButton';
import { Illustration, type IllustrationName } from '../../../illustrations';
import { duration, ease, useReducedMotion } from '../../../motion';
import { SkeletonItemCard } from '../../../components/Skeleton/SkeletonItemCard';
import { useDelayedFlag } from '../../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { ItemList } from '../components/ItemList';
import { InventorySearch } from '../components/InventorySearch';
import type { Level } from '../../../lib/levels';
import { useRestockPrompt } from '../../shopping/RestockPrompt';
import { useItems, usePlaces } from '../hooks';
import { filterInventoryItems } from '../searchItems';

const placePageStyle: Record<string, { color: string; illustration: IllustrationName }> = {
  kyl: { color: 'var(--color-place-fridge-soft)', illustration: 'fridge' },
  frys: { color: 'var(--color-place-freezer-soft)', illustration: 'freezer' },
  skafferi: { color: 'var(--color-place-pantry-soft)', illustration: 'pantry' },
  kryddhylla: { color: 'var(--color-place-spice-soft)', illustration: 'spice' },
  kryddor: { color: 'var(--color-place-spice-soft)', illustration: 'spice' },
  fruktskål: { color: 'var(--color-place-fruit-soft)', illustration: 'fruit' },
};

export function PlacePage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError, changeLevel } = useItems(householdId, id);
  const [query, setQuery] = useState('');
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const routeState = location.state as { name?: string; fromPlaceCard?: boolean } | null;
  const stateName = routeState?.name;
  const sharedTransition = Boolean(routeState?.fromPlaceCard && id && !reduced);
  const pending = householdLoading || placesLoading || itemsLoading;
  const showSkeletons = useDelayedFlag(pending);

  // Ändra nivå och fråga om inköpslistan om varan blev slut.
  async function handleLevelChange(itemId: string, level: Level) {
    const before = items;
    const saved = await changeLevel(itemId, level);
    if (saved && level === 0) {
      await askRestock(before, before.map((item) => (item.id === itemId ? saved : item)));
    }
  }
  const place = places.find((candidate) => candidate.id === id);
  const placeItems = items.filter((item) => item.place_id === id);
  const filteredPlaceItems = filterInventoryItems(placeItems, query);
  const placeName = place?.name ?? stateName ?? 'Plats';
  const look = placePageStyle[placeName.toLocaleLowerCase('sv')] ?? {
    color: 'var(--color-place-custom-1-soft)',
    illustration: 'empty-pantry' as IllustrationName,
  };
  const transitionId = sharedTransition && !reduced ? `place-${id}` : undefined;
  const backToHome = () => navigate('/', { state: { returnPlaceId: id }, replace: true });

  return (
    <InventoryFrame
      title={placeName}
      active="pantry"
      hero={
        <motion.header
          className="sk-place-page-hero"
          style={{ background: look.color }}
          layoutId={transitionId}
          transition={{ layout: { duration: duration.slow, ease: ease.out } }}
        >
          <BackButton onBack={sharedTransition ? backToHome : undefined} />
          <motion.h1
            className="sk-title-1"
            layoutId={sharedTransition && !reduced ? `place-${id}-title` : undefined}
            transition={{ layout: { duration: duration.slow, ease: ease.out } }}
          >
            {placeName}
          </motion.h1>
          <Illustration name={look.illustration} />
        </motion.header>
      }
    >
      {restockDialog}
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {pending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2].map((index) => <SkeletonItemCard key={index} visible={showSkeletons} />)}
        </div>
      ) : !place ? (
        <EmptyMessage>Den här platsen finns inte.</EmptyMessage>
      ) : (
        <>
          <InventorySearch
            value={query}
            onChange={setQuery}
            label={`Sök i ${place.name}`}
            resultCount={filteredPlaceItems.length}
            totalCount={placeItems.length}
          />
          {query.trim() && filteredPlaceItems.length === 0 ? (
            <EmptyMessage>Inga varor matchar "{query.trim()}".</EmptyMessage>
          ) : filteredPlaceItems.length ? (
            <ItemList
              items={filteredPlaceItems}
              places={places}
              enterDelay={sharedTransition ? duration.slow : 0}
              onLevelChange={(itemId, level) => void handleLevelChange(itemId, level)}
            />
          ) : (
            <EmptyMessage>Det finns inga varor här ännu. <Link className="font-bold text-ink" to="/vara/ny" state={{ backgroundLocation: location }}>Lägg till en vara</Link>.</EmptyMessage>
          )}
        </>
      )}
    </InventoryFrame>
  );
}
