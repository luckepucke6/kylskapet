import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { EatSoonCard } from '../../../components/EatSoonCard';
import { FeatureCard } from '../../../components/FeatureCard';
import { Guide, guideSteps } from '../../../components/Guide';
import { markGuideSeen, shouldAutoStartGuide } from '../../../components/Guide/guideSeen';
import { Logo } from '../../../components/Logo/Logo';
import { Enter } from '../../../components/Motion/Enter';
import { PlaceCard } from '../../../components/PlaceCard';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useDelayedFlag } from '../../../components/Skeleton/useDelayedFlag';
import { assessDate, nextStockholmMidnight } from '../../../lib/dateRules';
import { prefetchPlace } from '../../../lib/queryKeys';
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

function todayLabel(now: Date): string {
  const text = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Stockholm',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
  return text.charAt(0).toLocaleUpperCase('sv') + text.slice(1);
}

export function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const queryClient = useQueryClient();
  const routeGuideRequested = (location.state as { startGuide?: boolean } | null)?.startGuide === true;
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideRequested, setGuideRequested] = useState(false);
  const autoStartHandled = useRef(false);
  const returnPlaceId = (location.state as { returnPlaceId?: string } | null)?.returnPlaceId;
  const placeEntranceShown = useRef(false);
  const [now, setNow] = useState(() => new Date());
  const { signOut } = useAuth();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const placesPending = householdLoading || placesLoading || itemsLoading;
  const homeReady = !placesPending && !householdError && !placesError && !itemsError;
  const showPlaceSkeletons = useDelayedFlag(placesPending);
  const returningToPlace = Boolean(returnPlaceId) || (navigationType === 'POP' && location.key !== 'default');
  const animatePlaces = !placeEntranceShown.current && !returningToPlace;
  if (!placesPending && places.length) placeEntranceShown.current = true;

  useEffect(() => {
    const updateWhenVisible = () => {
      if (document.visibilityState === 'visible') setNow(new Date());
    };
    // Håll datumstatus aktuell även om sidan ligger öppen över midnatt.
    const nextMidnight = nextStockholmMidnight(now);
    const midnightTimeout = window.setTimeout(
      () => setNow(new Date()),
      nextMidnight.getTime() - Date.now(),
    );

    document.addEventListener('visibilitychange', updateWhenVisible);
    return () => {
      window.clearTimeout(midnightTimeout);
      document.removeEventListener('visibilitychange', updateWhenVisible);
    };
  }, [now]);

  useEffect(() => {
    if (guideOpen) return;
    // Manuell start (frågetecken/Inställningar) ska fungera även vid datafel.
    if (routeGuideRequested) {
      autoStartHandled.current = true;
      window.scrollTo(0, 0);
      markGuideSeen();
      setGuideOpen(true);
      navigate('/', { replace: true, state: null });
      return;
    }
    if (guideRequested) {
      autoStartHandled.current = true;
      setGuideRequested(false);
      window.scrollTo(0, 0);
      markGuideSeen();
      setGuideOpen(true);
      return;
    }
    // Automatisk start väntar tills hemvyn är redo.
    if (!homeReady || autoStartHandled.current) return;

    autoStartHandled.current = true;
    if (shouldAutoStartGuide()) {
      window.scrollTo(0, 0);
      markGuideSeen();
      setGuideOpen(true);
    }
  }, [guideOpen, guideRequested, homeReady, navigate, routeGuideRequested]);

  function requestGuide() {
    // Ignorera begäran medan guiden redan är öppen så den inte öppnas igen vid stängning.
    if (guideOpen) return;
    setGuideRequested(true);
  }

  const placesById = new Map(places.map((place) => [place.id, place]));
  const assessedItems = items.filter(isAvailable).map((item) => {
    const placeKind = placesById.get(item.place_id)?.kind;
    const assessment = assessDate({
      name: item.name, category: item.category, expiresOn: item.expires_on,
      placeKind, dateKind: item.date_kind, now,
    });
    return { item, placeKind, assessment };
  });
  const soon = assessedItems
    .filter(({ assessment }) => assessment.includeInEatSoon)
    .sort((a, b) => (a.assessment.daysLeft ?? 0) - (b.assessment.daysLeft ?? 0))
    .flatMap(({ item, placeKind }) => item.expires_on === null ? [] : [{
      namn: item.name,
      kategori: categoryLabel(item.category),
      placeName: placesById.get(item.place_id)?.name,
      utgångsdatum: item.expires_on,
      dateKind: item.date_kind,
      dateCategory: item.category,
      placeKind,
    }]);

  return (
    <InventoryFrame
      title="iSkafferi"
      active="home"
      hero={<Logo dateLabel={todayLabel(now)} onHelp={requestGuide} />}
    >
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {placesPending ? (
        <section className="sk-eat-soon" data-tour="soon" aria-labelledby="sk-eat-soon-title" aria-busy="true">
          <header className="sk-eat-soon__head">
            <div className="sk-eat-soon__title">
              <h2 className="sk-title-2" id="sk-eat-soon-title">Ät snart</h2>
              <Skeleton width={24} height={18} visible={showPlaceSkeletons} />
            </div>
            <Link className="sk-soon-link" to="/lager">Visa alla</Link>
          </header>
          <div className="sk-eat-soon__list">
            {[0, 1, 2].map((index) => (
              <div className="sk-eat-soon__row" key={index}>
                <Skeleton width={24} height={24} visible={showPlaceSkeletons} />
                <div className="flex flex-1 flex-col gap-1">
                  <Skeleton variant="line" width={`${42 + index * 12}%`} height={18} visible={showPlaceSkeletons} />
                  <Skeleton variant="line" width={68} height={14} visible={showPlaceSkeletons} />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : <EatSoonCard items={soon} now={now} />}
      <section className="flex flex-col gap-2" aria-labelledby="home-places" data-tour="places">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="sk-title-2" id="home-places">Dina platser</h2>
          <Link className="sk-btn" to="/inventera">Inventera</Link>
        </div>
        {placesPending ? (
          <div className="sk-home-places" aria-busy="true">
            {[0, 1].map((index) => (
              <div key={index} className="sk-place" aria-hidden="true">
                <Skeleton width={52} height={52} visible={showPlaceSkeletons} />
                <div className="flex flex-1 flex-col gap-1">
                  <Skeleton variant="line" width="48%" height={20} visible={showPlaceSkeletons} />
                  <Skeleton variant="line" width="74%" height={16} visible={showPlaceSkeletons} />
                </div>
              </div>
            ))}
          </div>
        ) : places.length ? (
          <div className="sk-home-places">
            {places.map((place, index) => {
              const placeItems = assessedItems.filter(({ item }) => item.place_id === place.id);
              const antalSnart = placeItems.filter(({ assessment }) => assessment.includeInEatSoon).length;
              const antalPasserat = placeItems.filter(
                ({ assessment }) => assessment.level === 'expired_use_by',
              ).length;
              const antalKontrollera = placeItems.filter(({ assessment }) => assessment.level === 'check').length;
              const antalKvalitet = placeItems.filter(
                ({ assessment }) => assessment.level === 'notice' && !assessment.includeInEatSoon,
              ).length;
              return (
                <Enter
                  index={index}
                  enabled={animatePlaces}
                  key={place.id}
                >
                  <PlaceCard
                    transitionId={place.id}
                    transitionBack={returnPlaceId === place.id || navigationType === 'POP'}
                    plats={place.name}
                    antalVaror={placeItems.length}
                    antalSnart={antalSnart}
                    antalPasserat={antalPasserat}
                    onClick={() => navigate(`/plats/${place.id}`, { state: { name: place.name, fromPlaceCard: true } })}
                    onPointerDown={() => {
                      if (householdId) void prefetchPlace(queryClient, householdId, place.id);
                    }}
                    onTouchStart={() => {
                      if (householdId) void prefetchPlace(queryClient, householdId, place.id);
                    }}
                    onMouseEnter={() => {
                      if (householdId) void prefetchPlace(queryClient, householdId, place.id);
                    }}
                  >
                    {antalKontrollera > 0 && (
                      <span className="sk-small m-0">
                        Kontrollera märkningen på {antalKontrollera} {antalKontrollera === 1 ? 'vara' : 'varor'}
                      </span>
                    )}
                    {antalKvalitet > 0 && (
                      <span className="sk-small m-0">
                        Kvalitetspåminnelse för {antalKvalitet} {antalKvalitet === 1 ? 'vara' : 'varor'}
                      </span>
                    )}
                    {antalSnart === 0 && antalPasserat === 0 && antalKontrollera === 0 && antalKvalitet === 0 && (
                      <span className="sk-small m-0">Inga aktiva datumpåminnelser</span>
                    )}
                  </PlaceCard>
                </Enter>
              );
            })}
          </div>
        ) : (
          <EmptyMessage>Inga platser hittades.</EmptyMessage>
        )}
      </section>
      <Link to="/lager" className="sk-btn">
        <span className="sr-only">Allt </span>Visa hela lagret
      </Link>
      <div>
        <div data-tour="recipe">
          <FeatureCard
            to="/recept"
            title="Vad kan jag laga?"
            text="Recept på det du har hemma"
          />
        </div>
        <div className="sk-home-links">
          <Link className="font-bold text-ink" to="/grundvaror">Alltid hemma</Link>
          <Link className="font-bold text-ink" to="/hushall">Hushåll</Link>
          <Link className="font-bold text-ink" to="/installningar">Inställningar</Link>
          <button type="button" className="text-ink-muted" onClick={() => void signOut()}>
            Logga ut
          </button>
        </div>
      </div>
      {guideOpen && <Guide steps={guideSteps} onEnd={() => setGuideOpen(false)} />}
    </InventoryFrame>
  );
}
