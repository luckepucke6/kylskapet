import { useState } from 'react';
import { motion } from 'motion/react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BackButton } from '../../../components/BackButton/BackButton';
import { Illustration } from '../../../illustrations';
import { getPlaceLook } from '../../../lib/placeLook';
import { duration, ease, useReducedMotion } from '../../../motion';
import { SkeletonItemCard } from '../../../components/Skeleton/SkeletonItemCard';
import { useDelayedFlag } from '../../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../../auth/useHousehold';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { ItemList } from '../components/ItemList';
import { InventorySearch, PlaceTabs } from '../components/InventorySearch';
import { useInventoryList } from '../useInventoryList';
import { usePlaces } from '../hooks';
import { filterInventoryItems } from '../searchItems';

export function PlacePage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError, changeLevel, markDepleted, restockDialog } = useInventoryList(householdId);
  const [query, setQuery] = useState('');
  const routeState = location.state as { name?: string; fromPlaceCard?: boolean } | null;
  const stateName = routeState?.name;
  const sharedTransition = Boolean(routeState?.fromPlaceCard && id && !reduced);
  const pending = householdLoading || placesLoading || itemsLoading;
  const showSkeletons = useDelayedFlag(pending);

  const place = places.find((candidate) => candidate.id === id);
  const placeItems = items.filter((item) => item.place_id === id);
  const filteredPlaceItems = filterInventoryItems(placeItems, query);
  const placeName = place?.name ?? stateName ?? 'Plats';
  const look = getPlaceLook(placeName);
  const transitionId = sharedTransition && !reduced ? `place-${id}` : undefined;
  const backToHome = () => navigate('/', { state: { returnPlaceId: id }, replace: true });

  return (
    <InventoryFrame
      title={placeName}
      active="pantry"
      hero={
        <motion.header
          className="sk-stock-header"
          style={{ background: look.soft }}
          layoutId={transitionId}
          transition={{ layout: { duration: duration.slow, ease: ease.out } }}
        >
          <BackButton className="sk-back-button--inline" onBack={sharedTransition ? backToHome : undefined} />
          <motion.h1
            className="sk-title-1"
            layoutId={sharedTransition && !reduced ? `place-${id}-title` : undefined}
            transition={{ layout: { duration: duration.slow, ease: ease.out } }}
          >
            {placeName}
          </motion.h1>
          <Illustration name={look.illustration} />
          {!pending && place && (
            <InventorySearch
              value={query}
              onChange={setQuery}
              label={`Sök i ${place.name}`}
              resultCount={filteredPlaceItems.length}
              totalCount={placeItems.length}
            />
          )}
        </motion.header>
      }
    >
      <div className="sk-stock">
        {!pending && place && <PlaceTabs places={places} items={items} selectedId={place.id} />}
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
            {query.trim() && filteredPlaceItems.length === 0 ? (
              <EmptyMessage>Inga varor matchar "{query.trim()}".</EmptyMessage>
            ) : filteredPlaceItems.length ? (
              <ItemList
                items={filteredPlaceItems}
                places={places}
                enterDelay={sharedTransition ? duration.slow : 0}
                onLevelChange={changeLevel}
                onDeplete={markDepleted}
              />
            ) : (
              <EmptyMessage>Det finns inga varor här ännu. <Link className="font-bold text-ink" to="/vara/ny" state={{ backgroundLocation: location }}>Lägg till en vara</Link>.</EmptyMessage>
            )}
          </>
        )}
      </div>
    </InventoryFrame>
  );
}
