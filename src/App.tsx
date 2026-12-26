import { forwardRef, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion, useIsPresent, type Variants } from 'motion/react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useNavigationType, type Location } from 'react-router-dom';
import { BarcodeInputProvider } from './components/BarcodeInput/BarcodeInputProvider';
import { ScanSimulator } from './components/BarcodeInput/ScanSimulator';
import { BottomSheet } from './components/Motion/BottomSheet';
import { KeyboardShortcutsController } from './components/KeyboardShortcuts/KeyboardShortcutsOverlay';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { RequireAuth } from './features/auth/RequireAuth';
import { Inventory } from './features/inventory/Inventory';
import { PrintPage } from './features/inventory/PrintPage';
import { HouseholdPage } from './features/inventory/pages/HouseholdPage';
import { HomePage } from './features/inventory/pages/HomePage';
import { InventoryPage } from './features/inventory/pages/InventoryPage';
import { ItemFormPage } from './features/inventory/pages/ItemFormPage';
import { PlacePage } from './features/inventory/pages/PlacePage';
import { StaplesPage } from './features/inventory/pages/StaplesPage';
import { RecipesPage } from './features/recipes/RecipesPage';
import { SavedRecipeFormPage } from './features/recipes/SavedRecipeFormPage';
import { SavedRecipesPage } from './features/recipes/SavedRecipesPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { ShoppingPage } from './features/shopping/ShoppingPage';
import { MealPlanPage } from './features/mealplan/MealPlanPage';
import { UsagePage } from './features/settings/UsagePage';
import { QuickCheckSheet } from './features/scan/QuickCheckSheet';
import { ScanBatchPage } from './features/scan/ScanBatchPage';
import { Gallery } from './routes/Gallery';
import { VersionBadge } from './components/VersionBadge';
import { duration, ease, useReducedMotion } from './motion';
import { getTopModal } from './lib/focus';
import { ConfirmProvider } from './lib/confirm';
import { track } from './lib/track';

/** Egenskaper som skickas till övergångsvarianterna (nästa vy, delad övergång, webbläsar-Tillbaka). */
interface RouteCustom {
  nextPath: string;
  shared: boolean;
  pop: boolean;
}

/** Kapslar en vy och märker den som avgående så fasta element (meny, tillbaka) kan döljas. */
const RouteShell = forwardRef<HTMLDivElement, { children: ReactNode; variants: Variants; custom: RouteCustom; instantIn: boolean }>(
  function RouteShell({ children, variants, custom, instantIn }, ref) {
    const isPresent = useIsPresent();
    return (
      <motion.div
        ref={ref}
        data-route-leaving={isPresent ? undefined : ''}
        variants={variants}
        // Delad övergång och webbläsar-Tillbaka ska inte blinka från opacity 0.
        initial={instantIn ? 'show' : 'enter'}
        animate="show"
        exit="exit"
        custom={custom}
      >
        {children}
      </motion.div>
    );
  },
);

function RoutedApp({
  fallbackBarcode,
  onScanOther,
  onCloseQuickCheck,
}: {
  fallbackBarcode: string | null;
  onScanOther: (barcode: string) => void;
  onCloseQuickCheck: () => void;
}) {
  const location = useLocation();
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const reduced = useReducedMotion();
  const routeState = location.state as { backgroundLocation?: Location; fromPlaceCard?: boolean; returnPlaceId?: string } | null;
  const backgroundLocation = routeState?.backgroundLocation;
  const routeLocation = backgroundLocation ?? location;
  const currentPath = routeLocation.pathname;
  const returnToScan = backgroundLocation?.pathname === '/skanna';
  const previousPathRef = useRef<string | null>(null);
  const trackedPathRef = useRef<string | null>(null);

  // Logga sidbytet när sessionen är klar, även om sidan öppnades direkt.
  const { pathname } = location;
  useEffect(() => {
    if (loading || !session || trackedPathRef.current === pathname) return;
    trackedPathRef.current = pathname;
    track('page_view', pathname.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id'));
  }, [loading, pathname, session]);

  // Flytta fokus till huvudinnehållet vid sidbyte (ej första laddning eller när ett bottenark öppnas).
  useEffect(() => {
    if (previousPathRef.current === null) {
      previousPathRef.current = currentPath;
      return;
    }
    if (previousPathRef.current === currentPath) return;
    previousPathRef.current = currentPath;
    if (backgroundLocation) return;

    // Fokusera den inkommande sidans <main> (inte den avgående, som är inert). Försök några frames om den inte hunnit monteras.
    let frame = 0;
    let attempts = 0;
    const focusMain = () => {
      const main = document.querySelector('main#main-content:not([inert])');
      if (main instanceof HTMLElement) {
        // Hoppa över om en modal är öppen eller fokus redan ligger i main (t.ex. autoFocus).
        const active = document.activeElement;
        if (!getTopModal() && !(active && active !== main && main.contains(active))) {
          main.focus({ preventScroll: true });
        }
        return;
      }
      if (++attempts < 5) frame = window.requestAnimationFrame(focusMain);
    };
    frame = window.requestAnimationFrame(focusMain);
    return () => window.cancelAnimationFrame(frame);
  }, [backgroundLocation, currentPath]);
  // Delad övergång (platskort <-> platssida) bara när den faktiskt har ett delat element och rörelse är på.
  const shared = !reduced && Boolean(routeState?.fromPlaceCard || routeState?.returnPlaceId);
  const pop = navigationType === 'POP';
  const custom: RouteCustom = { nextPath: location.pathname, shared, pop };
  const routeVariants: Variants = {
    enter: { opacity: 0 },
    show: { opacity: 1, transition: { duration: pop ? 0 : duration.fast, ease: ease.out } },
    exit: (next: RouteCustom) => {
      // Webbläsarens Tillbaka: ingen animation.
      if (next.pop) return { opacity: 0, transition: { duration: 0 } };
      if (next.shared && next.nextPath.startsWith('/plats/') && !currentPath.startsWith('/plats/')) {
        return {
          opacity: 0.6,
          scale: 0.96,
          transition: { duration: duration.slow, ease: ease.out },
        };
      }
      if (next.shared && currentPath.startsWith('/plats/') && next.nextPath === '/') {
        return {
          opacity: 1,
          scale: 1,
          transition: { duration: duration.back, ease: ease.in },
        };
      }
      return { opacity: 0, transition: { duration: duration.fast, ease: ease.out } };
    },
  };
  // Stäng arket: gå tillbaka om det finns historik, annars till startsidan.
  function closeSheet() {
    const historyIndex = window.history.state?.idx;
    if (returnToScan || (typeof historyIndex === 'number' && historyIndex > 0)) navigate(-1);
    else navigate('/', { replace: true });
  }

  return (
    <LayoutGroup id="app-routes">
      {/* popLayout: avgående vy tas ur flödet så vyerna inte staplas under övergången. */}
      <AnimatePresence initial={false} mode="popLayout" custom={custom}>
        <RouteShell
          key={routeLocation.pathname}
          variants={routeVariants}
          custom={custom}
          instantIn={pop || shared}
        >
          <Routes location={routeLocation}>
            {import.meta.env.DEV && (
              <Route path="/dev/gallery" element={
                <>
                  <Gallery />
                  <VersionBadge className="-mt-10!" />
                </>
              } />
            )}
            <Route element={<RequireAuth><Outlet /></RequireAuth>}>
              <Route path="/" element={<HomePage />} />
              <Route path="/lager" element={<InventoryPage />} />
              <Route path="/inventera" element={<Inventory />} />
              <Route path="/lager/utskrift" element={<PrintPage />} />
              <Route path="/plats/:id" element={<PlacePage />} />
              <Route path="/vara/ny" element={<ItemFormPage />} />
              <Route path="/vara/:id" element={<ItemFormPage />} />
              <Route path="/grundvaror" element={<StaplesPage />} />
              <Route path="/hushall" element={<HouseholdPage />} />
              <Route path="/installningar" element={<SettingsPage />} />
              <Route path="/installningar/anvandning" element={<UsagePage />} />
              <Route path="/lista" element={<ShoppingPage />} />
              <Route path="/skanna" element={
                <>
                  <div className="mx-auto max-w-5xl px-5 pt-8 md:px-8">
                    <Link
                      className="sk-btn sk-btn--secondary w-full sm:w-auto"
                      to="/vara/ny"
                      state={{ backgroundLocation: routeLocation }}
                    >
                      Lägg till utan streckkod
                    </Link>
                  </div>
                  <ScanBatchPage />
                </>
              } />
              <Route path="/matsedel" element={<MealPlanPage />} />
              <Route path="/recept" element={<RecipesPage />} />
              <Route path="/recept/sparade" element={<SavedRecipesPage />} />
              <Route path="/recept/nytt" element={<SavedRecipeFormPage />} />
              <Route path="/recept/:id/redigera" element={<SavedRecipeFormPage />} />
            </Route>
            <Route path="*" element={<RequireAuth><Navigate to="/" replace /></RequireAuth>} />
          </Routes>
        </RouteShell>
      </AnimatePresence>
      {backgroundLocation && location.pathname === '/vara/ny' && (
        <RequireAuth>
          <BottomSheet label="Ny vara" onClose={closeSheet}>
            {(requestClose) => <ItemFormPage sheet onClose={requestClose} returnToScan={returnToScan} />}
          </BottomSheet>
        </RequireAuth>
      )}
      <KeyboardShortcutsController />
      {fallbackBarcode && (
        <QuickCheckSheet barcode={fallbackBarcode} onClose={onCloseQuickCheck} onScanOther={onScanOther} />
      )}
    </LayoutGroup>
  );
}

function BarcodeInputApp() {
  const { session } = useAuth();
  const [fallbackBarcode, setFallbackBarcode] = useState<string | null>(null);

  return (
    <BarcodeInputProvider enabled={Boolean(session)} onFallbackScan={setFallbackBarcode}>
      <RoutedApp
        fallbackBarcode={fallbackBarcode}
        onScanOther={setFallbackBarcode}
        onCloseQuickCheck={() => setFallbackBarcode(null)}
      />
      {import.meta.env.DEV && session && <ScanSimulator />}
    </BarcodeInputProvider>
  );
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <ConfirmProvider>
          <BarcodeInputApp />
        </ConfirmProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
