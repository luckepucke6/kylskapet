import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { track } from '../../lib/track';
import type { ReactNode } from 'react';
import { queryOptions, useQueries, useQueryClient } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { BarcodeScanner } from '../../components/BarcodeScanner/BarcodeScanner';
import { Button } from '../../components/Button';
import { SegmentedControl } from '../../components/Choice';
import { useEnter } from '../../components/Motion/Enter';
import { useCountUp } from '../../components/Motion/useCountUp';
import { AddButton } from '../../components/QuickAdd/QuickAdd';
import { ShoppingListRow } from '../../components/ShoppingListRow';
import { FadeImg } from '../../components/Skeleton/FadeImg';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { SkeletonCard } from '../../components/Skeleton/SkeletonCard';
import { SkeletonRow } from '../../components/Skeleton/SkeletonRow';
import { useDelayedFlag } from '../../components/Skeleton/useDelayedFlag';
import { useHousehold } from '../auth/useHousehold';
import { useItemMemory, useItems, usePlaces, useStaples } from '../inventory/hooks';
import type { Item, ItemCategory } from '../inventory/types';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../inventory/components/InventoryFrame';
import { getLevelLabel } from '../../lib/levels';
import { isAvailable } from '../inventory/availability';
import { normalizeItemName } from '../inventory/itemMemory';
import type { ScannedProduct } from '../inventory/openfoodfacts';
import { lookupProduct, productToScanned } from '../products/lookup';
import { fetchProduct } from '../products/api';
import { useSettings } from '../settings/hooks';
import { lowStockSuggestions, matchPantry, matchShoppingItems, searchItems, suggestRestock } from './match';
import { useItemStapleNames } from './useItemStaple';
import { checkProduct, type ProductCheck } from './preferences';
import { PreferenceFeedback } from './PreferenceFeedback';
import { useShoppingItems } from './hooks';
import { PutAwayPanel } from './PutAwayPanel';
import {
  getPutAwayOptions,
  putAwayShoppingItem,
  PutAwayFields,
  type PutAwayOptions,
} from './PutAwayFields';
import type { ShoppingItem } from './api';
import { duration, ease } from '../../motion';
import { keys } from '../../lib/queryKeys';

type PutAwayMode = 'now' | 'later';
type ScanFeedback =
  | { kind: 'matches'; product: ScannedProduct; check: ProductCheck; matches: { id: string; name: string }[] }
  | { kind: 'not-found'; product: ScannedProduct; check: ProductCheck }
  | { kind: 'unknown' }
  | { kind: 'message'; text: string; check?: ProductCheck }
  | { kind: 'error'; text: string };

function readPutAwayMode(): PutAwayMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage.getItem('sk-putaway-mode') === 'now') {
      return 'now';
    }
  } catch {
    // Lagring är valfri; standardläget fungerar även om webbläsaren blockerar den.
  }
  return 'later';
}

function savePutAwayMode(mode: PutAwayMode) {
  try {
    if (typeof window !== 'undefined') window.localStorage.setItem('sk-putaway-mode', mode);
  } catch {
    // Sidans funktioner ska inte vara beroende av localStorage.
  }
}

const storeCategoryLabels: Record<ItemCategory, string> = {
  produce: 'Frukt & grönt',
  bread: 'Bröd & bakat',
  dairy: 'Mejeri',
  meat: 'Kött & fisk',
  frozen: 'Fryst',
  dry: 'Torrvaror',
  spice: 'Kryddor & såser',
  drink: 'Dryck',
  other: 'Övrigt',
};
const storeCategoryOrder: ItemCategory[] = [
  'produce',
  'bread',
  'dairy',
  'meat',
  'frozen',
  'dry',
  'spice',
  'drink',
  'other',
];

function ShoppingRowMotion({ index, enabled, children }: { index: number; enabled: boolean; children: ReactNode }) {
  const entrance = useEnter(index, 0, enabled);
  const reduced = useReducedMotion();
  return (
    <motion.li
      {...entrance}
      className="sk-shopping-line"
      layout={!reduced}
      transition={{
        ...entrance.transition,
        layout: { duration: duration.base, ease: ease.inOut },
      }}
    >
      {children}
    </motion.li>
  );
}

// Samma jämförelse som ItemList: utan hänsyn till skiftläge, accenter och mellanslag i ändarna
function normalizeName(name: string): string {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('sv');
}

// Databasens gräns för namn på inköpslistan (0004_hardening.sql)
const MAX_NAME_LENGTH = 100;

function quantityLeft(item: Item): string {
  if (item.qty_type === 'level') return getLevelLabel(item.level ?? 0).toLocaleLowerCase('sv');
  if (item.qty_type === 'count') return `${item.count ?? 0} st`;
  return `${item.amount ?? 0} ${item.unit ?? ''}`.trim();
}

export function ShoppingPage() {
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { settings, error: settingsError, ready: settingsReady } = useSettings(householdId);
  const hasPreferences = Boolean(settings.allergies.length || settings.diets.length || settings.dislikes.length);
  const {
    items: shoppingItems,
    loading,
    error: shoppingError,
    addShoppingItem,
    toggleDone,
    removeItem,
    clearDone,
  } = useShoppingItems(householdId);
  const queryClient = useQueryClient();
  const { items, loading: itemsLoading, error: itemsError, refresh: refreshItems } = useItems(householdId);
  const { memory } = useItemMemory(householdId);
  const { data: stapleNames, error: stapleNamesError } = useItemStapleNames(householdId);
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { staples, loading: staplesLoading, error: staplesError } = useStaples(householdId);
  const [name, setName] = useState('');
  const [storeMode, setStoreMode] = useState(false);
  const [pantryQuery, setPantryQuery] = useState('');
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [putAwayMode, setPutAwayMode] = useState<PutAwayMode>(readPutAwayMode);
  // Kö av varor som väntar på direkt-inläggning; ändringar sparas separat så att
  // standardvärden räknas om när plats-/skafferidata har laddats.
  const [putAwayQueue, setPutAwayQueue] = useState<{ id: string; name: string; edits: Partial<PutAwayOptions> }[]>([]);
  const scanAbort = useRef<AbortController | null>(null);
  const [putAwayBusy, setPutAwayBusy] = useState(false);
  // Synkron spärr så att dubbelklick på + inte lägger till varan två gånger
  const submitting = useRef(false);
  // Rader med pågående avbockning/borttagning (förhindrar dubbelklick)
  const busyRows = useRef(new Set<string>());
  const [scanning, setScanning] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<ScanFeedback | null>(null);
  const [showPutAway, setShowPutAway] = useState(false);
  const [showMoreLowStock, setShowMoreLowStock] = useState(false);
  const [deferredDoneMoves, setDeferredDoneMoves] = useState<Record<string, boolean>>({});
  const rowMoveTimers = useRef(new Map<string, number>());
  const shoppingEntranceShown = useRef(false);
  const [pendingScanAdd, setPendingScanAdd] = useState<{ name: string; existingIds: Set<string>; check: ProductCheck } | null>(null);
  const shoppingContentPending = householdLoading || loading || itemsLoading;
  const showShoppingSkeletons = useDelayedFlag(shoppingContentPending);
  const showScanSkeleton = useDelayedFlag(scanBusy);
  const doneCount = shoppingItems.filter((item) => item.done).length;
  const animatedDoneCount = useCountUp(doneCount);
  useEffect(() => { if (doneCount === 0) setShowPutAway(false); }, [doneCount]);
  // Byte av hushåll: nollställ lokalt state som hör till det gamla hushållet
  useEffect(() => {
    setPutAwayQueue([]);
    setShowPutAway(false);
    setShowMoreLowStock(false);
    setPendingScanAdd(null);
    setDeferredDoneMoves({});
    busyRows.current.clear();
  }, [householdId]);
  useEffect(() => () => {
    rowMoveTimers.current.forEach((timer) => window.clearTimeout(timer));
    rowMoveTimers.current.clear();
  }, []);
  // Bara orockade rader räknas som "finns på listan".
  const openShoppingNames = shoppingItems.filter(({ done }) => !done).map(({ name: shoppingName }) => shoppingName);
  const restockSuggestions = !loading && !itemsLoading
    ? suggestRestock(items, staples, openShoppingNames)
    : [];
  const restockSuggestionNames = new Set(
    restockSuggestions.map(({ name: suggestionName }) => suggestionName.trim().toLocaleLowerCase('sv')),
  );
  const barcodes = [...new Set(items.flatMap((item) => (
    item.qty_type === 'weight' && item.barcode && isAvailable(item) && stapleNames?.has(normalizeItemName(item.name))
      ? [item.barcode]
      : []
  )))];
  const packageQueries = useQueries({
    queries: barcodes.map((barcode) => queryOptions({
      queryKey: ['product', householdId, barcode],
      queryFn: ({ signal }) => fetchProduct(householdId!, barcode, signal),
      enabled: Boolean(householdId),
    })),
  });
  const packageWeights = new Map<string, number>();
  for (const { data: product } of packageQueries) {
    if (product?.packageWeightG) packageWeights.set(product.barcode, product.packageWeightG);
  }
  // Undvik att visa samma namn både som slut och snart slut.
  const lowStockSuggestionItems = !loading && !itemsLoading && stapleNames && !packageQueries.some((query) => query.isPending)
    ? lowStockSuggestions(items, staples, openShoppingNames, stapleNames, packageWeights)
      .filter((item) => !restockSuggestionNames.has(item.name.trim().toLocaleLowerCase('sv')))
    : [];
  const moreLowStockCount = lowStockSuggestionItems.length - 5;
  const searchMatch = pantryQuery.trim() ? matchPantry(pantryQuery.trim(), items, staples) : null;
  const suggestions = !itemsLoading && pantryQuery.trim() && !suggestionsDismissed
    ? searchItems(pantryQuery.trim(), items).slice(0, 6)
    : [];
  const queued = putAwayQueue[0];
  const activePutAway = queued
    ? {
        id: queued.id,
        name: queued.name,
        ...getPutAwayOptions(queued.name, items, places, staples, memory, queued.edits),
      }
    : null;
  const putAwayReady = !placesLoading && !staplesLoading && !itemsLoading && places.length > 0;
  const listboxId = 'pantry-search-suggestions';
  let searchResult = '';
  if (searchMatch?.type === 'staple') {
    searchResult = 'Alltid hemma';
  } else if (searchMatch?.type === 'item') {
    const place = places.find(({ id }) => id === searchMatch.item.place_id);
    searchResult = `${place?.name ?? 'Lager'} · ${quantityLeft(searchMatch.item)}`;
  } else if (pantryQuery.trim()) {
    searchResult = 'Nej, inte hemma';
  }
  const shoppingRows = shoppingItems.map((shoppingItem) => {
    const match = matchPantry(shoppingItem.name, items, staples);
    let hemmaText = 'inte hemma';
    if (match?.type === 'staple') {
      hemmaText = 'Alltid hemma';
    } else if (match?.type === 'item') {
      const place = places.find(({ id }) => id === match.item.place_id);
      hemmaText = `${place?.name ?? 'Lager'} · ${quantityLeft(match.item)}`;
    }
    // Items without a pantry match are collected under Övrigt in store mode.
    const category: ItemCategory = match?.type === 'item' ? match.item.category : 'other';
    return {
      shoppingItem,
      hemmaText,
      category,
    };
  }).sort((a, b) => Number(deferredDoneMoves[a.shoppingItem.id] ?? a.shoppingItem.done)
    - Number(deferredDoneMoves[b.shoppingItem.id] ?? b.shoppingItem.done));
  const animateShoppingRows = !shoppingEntranceShown.current && !shoppingContentPending && shoppingRows.length > 0;
  if (animateShoppingRows) shoppingEntranceShown.current = true;

  // Avbryt pågående streckkodsuppslag när sidan lämnas.
  useEffect(() => () => scanAbort.current?.abort(), []);

  useEffect(() => {
    if (!pendingScanAdd) return;
    const addedItem = shoppingItems.find(
      (item) => !item.id.startsWith('temp-')
        && !item.done
        && !pendingScanAdd.existingIds.has(item.id)
        && item.name.trim().toLocaleLowerCase('sv') === pendingScanAdd.name.trim().toLocaleLowerCase('sv'),
    );
    if (!addedItem) return;
    setPendingScanAdd(null);
    void (async () => {
      try {
        await markShoppingItemDone(addedItem);
        setScanFeedback({ kind: 'message', text: `Lade till och bockade av ${pendingScanAdd.name}.`, check: pendingScanAdd.check });
      } catch (reason) {
        setScanFeedback({
          kind: 'error',
          text: reason instanceof Error ? reason.message : 'Kunde inte bocka av varan.',
        });
      }
    })();
  }, [markShoppingItemDone, pendingScanAdd, shoppingItems]);

  function renderShoppingRow({
    shoppingItem,
    hemmaText,
  }: (typeof shoppingRows)[number], index: number) {
    return (
      <ShoppingRowMotion key={shoppingItem.id} index={index} enabled={animateShoppingRows}>
        <div className="min-w-0 flex-1">
          <ShoppingListRow
            namn={shoppingItem.name}
            hemmaText={hemmaText}
            checked={shoppingItem.done}
            storeMode={storeMode}
            onToggle={() => toggleShoppingRow(shoppingItem)}
          />
        </div>
        <Button
          variant="icon"
          className="sk-shopping-delete"
          aria-label={`Ta bort ${shoppingItem.name}`}
          onClick={() => void runAction(() => removeShoppingItem(shoppingItem.id))}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M9 2h6v2h6v2.5H3V4h6zM5 8h14l-1 14H6z"
              fill="var(--color-ink)"
            />
          </svg>
        </Button>
      </ShoppingRowMotion>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = name.trim();
    if (!cleanedName || submitting.current) return;
    setActionError(null);
    // Finns redan oavbockad: behåll texten i fältet
    const key = normalizeName(cleanedName);
    if (openShoppingNames.some((existing) => normalizeName(existing) === key)) {
      setActionError(`${cleanedName} finns redan på listan.`);
      return;
    }
    // Array.from räknar tecken på samma sätt som databasen
    if (Array.from(cleanedName).length > MAX_NAME_LENGTH) {
      setActionError(`Namnet är för långt. Högst ${MAX_NAME_LENGTH} tecken.`);
      return;
    }
    submitting.current = true;
    try {
      await addShoppingItem(cleanedName);
      // Töm bara om användaren inte hunnit skriva något nytt
      setName((current) => current.trim() === cleanedName ? '' : current);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte lägga till varan.');
    } finally {
      submitting.current = false;
    }
  }

  async function runAction(action: () => Promise<void>) {
    setActionError(null);
    try {
      await action();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Åtgärden kunde inte genomföras.');
    }
  }

  async function markShoppingItemDone(shoppingItem: ShoppingItem) {
    deferRowMove(shoppingItem);
    await toggleDone(shoppingItem.id);
    const { staple } = getPutAwayOptions(shoppingItem.name, items, places, staples);
    if (putAwayMode === 'now') {
      if (staple) {
        await removeItem(shoppingItem.id);
      } else {
        // Köa varan; tidigare väntande rutor skrivs inte över.
        setPutAwayQueue((queue) => queue.some(({ id }) => id === shoppingItem.id)
          ? queue
          : [...queue, { id: shoppingItem.id, name: shoppingItem.name, edits: {} }]);
      }
    }
  }

  async function toggleShoppingItem(shoppingItem: ShoppingItem) {
    // Rader som ännu inte sparats, eller redan hanteras, kan inte klickas
    if (shoppingItem.id.startsWith('temp-') || busyRows.current.has(shoppingItem.id)) return;
    busyRows.current.add(shoppingItem.id);
    try {
      await toggleShoppingItemInner(shoppingItem);
    } finally {
      busyRows.current.delete(shoppingItem.id);
    }
  }

  async function toggleShoppingItemInner(shoppingItem: ShoppingItem) {
    if (shoppingItem.done) {
      deferRowMove(shoppingItem);
      await toggleDone(shoppingItem.id);
      removeFromQueue(shoppingItem.id);
    } else if (putAwayMode === 'now') {
      await markShoppingItemDone(shoppingItem);
    } else {
      deferRowMove(shoppingItem);
      await toggleDone(shoppingItem.id);
    }
  }

  function deferRowMove(shoppingItem: ShoppingItem) {
    const timer = rowMoveTimers.current.get(shoppingItem.id);
    if (timer !== undefined) window.clearTimeout(timer);
    setDeferredDoneMoves((current) => ({ ...current, [shoppingItem.id]: shoppingItem.done }));
    rowMoveTimers.current.set(shoppingItem.id, window.setTimeout(() => {
      setDeferredDoneMoves((current) => {
        const next = { ...current };
        delete next[shoppingItem.id];
        return next;
      });
      rowMoveTimers.current.delete(shoppingItem.id);
    }, duration.back * 1000));
  }

  function toggleShoppingRow(shoppingItem: ShoppingItem) {
    void runAction(() => toggleShoppingItem(shoppingItem));
  }

  async function finishDirectPutAway() {
    if (!activePutAway || !householdId || putAwayBusy) return;
    setPutAwayBusy(true);
    try {
      const result = await putAwayShoppingItem(householdId, activePutAway.name, activePutAway.options, items, staples);
      if (result) {
        track('item_added', 'shopping');
        await removeItem(activePutAway.id);
      } else {
        setActionError(`${activePutAway.name} finns redan med en annan mängdtyp. Varan ligger kvar på listan.`);
      }
      removeFromQueue(activePutAway.id);
    } finally {
      // Uppdatera alltid lagret (även per plats) – också om något ovan kastade.
      await refreshItems();
      await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      await queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
      setPutAwayBusy(false);
    }
  }

  // Hoppa över: stäng bara rutan, varan förblir avbockad.
  function skipDirectPutAway() {
    if (putAwayBusy) return;
    setPutAwayQueue((queue) => queue.slice(1));
  }

  function removeFromQueue(id: string) {
    setPutAwayQueue((queue) => queue.filter((entry) => entry.id !== id));
  }

  // Ta bort en vara och stäng inläggningsrutan om den gällde just den varan.
  async function removeShoppingItem(id: string) {
    await removeItem(id);
    removeFromQueue(id);
  }

  // Rensa avbockade och stäng inläggningsrutan eftersom dess vara tas bort.
  async function clearDoneItems() {
    await clearDone();
    setPutAwayQueue([]);
  }

  async function handleBarcodeDetected(raw: string) {
    // Undvik att tomma standardvärden ger ett missvisande godkännande innan inställningarna lästs in.
    if (!settingsReady && !settingsError) {
      setScanning(false);
      setScanFeedback({ kind: 'error', text: 'Preferenserna är inte tillgängliga ännu. Försök igen om en stund.' });
      return;
    }
    scanAbort.current?.abort();
    const controller = new AbortController();
    scanAbort.current = controller;
    setScanBusy(true);
    setScanFeedback(null);
    try {
      if (!householdId) throw new Error('Hushållet är inte tillgängligt.');
      const result = await lookupProduct(raw, { householdId, signal: controller.signal });
      setScanning(false);
      // Användaren avbröt under uppslaget: gör ingenting.
      if (controller.signal.aborted) return;
      if (result.status === 'unknown') {
        setScanFeedback({ kind: 'unknown' });
        return;
      }
      if (result.status === 'error') throw new Error(result.message);
      const product = productToScanned(result.product);
      // Går inställningarna inte att läsa är produkten alltid "okänd", aldrig godkänd
      const check: ProductCheck = settingsError
        ? { status: 'unknown', reasons: [settingsError] }
        : checkProduct(product, settings);
      const matches = matchShoppingItems(
        product,
        shoppingItems.filter((item) => !item.done).map(({ id, name: itemName }) => ({ id, name: itemName })),
      );
      // Bara en säker (ok) enda träff bockas av automatiskt; varning/okänt kräver ett val
      if (matches.length === 1 && check.status === 'ok') {
        const shoppingItem = shoppingItems.find((item) => item.id === matches[0].id);
        if (!shoppingItem) {
          setScanFeedback({ kind: 'message', text: 'Varan finns inte längre på inköpslistan.' });
          return;
        }
        await markShoppingItemDone(shoppingItem);
        setScanFeedback({ kind: 'message', text: `Bockade av ${shoppingItem.name}.`, check });
      } else if (matches.length >= 1) {
        setScanFeedback({ kind: 'matches', product, check, matches });
      } else {
        setScanFeedback({ kind: 'not-found', product, check });
      }
    } catch (reason) {
      if (controller.signal.aborted) return;
      setScanning(false);
      setScanFeedback({
        kind: 'error',
        text: reason instanceof Error ? reason.message : 'Kunde inte slå upp streckkoden.',
      });
    } finally {
      if (scanAbort.current === controller) setScanBusy(false);
    }
  }

  function closeScanner() {
    scanAbort.current?.abort();
    scanAbort.current = null;
    setScanBusy(false);
    setScanning(false);
  }

  async function chooseScannedMatch(id: string, check: ProductCheck) {
    const shoppingItem = shoppingItems.find((item) => item.id === id && !item.done);
    if (!shoppingItem) return;
    await runAction(async () => {
      await markShoppingItemDone(shoppingItem);
      setScanFeedback({ kind: 'message', text: `Bockade av ${shoppingItem.name}.`, check });
    });
  }

  async function addScannedAndCheckOff(product: ScannedProduct, check: ProductCheck) {
    const existingIds = new Set(shoppingItems.map(({ id }) => id));
    setPendingScanAdd({ name: product.name, existingIds, check });
    setScanFeedback({ kind: 'message', text: `Lägger till och bockar av ${product.name}…` });
    try {
      await addShoppingItem(product.name);
    } catch (reason) {
      setPendingScanAdd(null);
      setScanFeedback({
        kind: 'error',
        text: reason instanceof Error ? reason.message : 'Kunde inte lägga till varan.',
      });
    }
  }

  function chooseSuggestion(item: Item) {
    setPantryQuery(item.name);
    setSuggestionsDismissed(true);
    setActiveSuggestionIndex(0);
  }

  function handlePantryKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestionIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault();
      setActiveSuggestionIndex((index) => (index - 1 + suggestions.length) % suggestions.length);
    } else if (event.key === 'Enter' && suggestions[activeSuggestionIndex]) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeSuggestionIndex]);
    } else if (event.key === 'Escape') {
      setSuggestionsDismissed(true);
    }
  }

  return (
    <InventoryFrame
      title="Inköpslista"
      active="list"
      hero={<header className="py-3"><h1 className="sk-title-1">Inköpslista</h1></header>}
    >
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {shoppingError && <ErrorMessage>{shoppingError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {staplesError && <ErrorMessage>{staplesError}</ErrorMessage>}
      {stapleNamesError && <ErrorMessage>{stapleNamesError.message}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {/* Samma fel kommer även från hooken: visa det bara en gång */}
      {actionError && actionError !== shoppingError && <ErrorMessage>{actionError}</ErrorMessage>}

      <form className="sk-add-form -mb-1" onSubmit={(event) => void submit(event)}>
        <input
          className="sk-add-form__input"
          data-shortcut-search
          aria-label="Lägg till vara på inköpslistan"
          placeholder="Lägg till vara…"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <AddButton />
      </form>

      <div className="sk-shopping grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="flex min-w-0 flex-col gap-3 lg:col-span-7">
          {shoppingContentPending ? (
            <ul className="sk-shopping-list" aria-busy="true">
              {[0, 1, 2, 3].map((index) => <li key={index}><SkeletonRow visible={showShoppingSkeletons} storeMode={storeMode} /></li>)}
            </ul>
          ) : shoppingItems.length ? (
            storeMode ? (
              <div className="flex flex-col gap-4">
                {storeCategoryOrder.map((category) => {
                  const rows = shoppingRows.filter((row) => row.category === category);
                  if (!rows.length) return null;
                  return (
                    <section key={category}>
                      <h2 className="sk-title-3">{storeCategoryLabels[category]}</h2>
                      <ul className="sk-shopping-list">
                        {rows.map((row) => renderShoppingRow(row, shoppingRows.indexOf(row)))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            ) : (
              <ul className="sk-shopping-list">
                {shoppingRows.map((row, index) => renderShoppingRow(row, index))}
              </ul>
            )
          ) : (
            <EmptyMessage>Inköpslistan är tom. Lägg till varor du behöver handla.</EmptyMessage>
          )}
          {doneCount > 0 && putAwayMode === 'later' && !showPutAway && (
            <Button onClick={() => setShowPutAway(true)}>Klar – lägg in {animatedDoneCount} i skafferiet</Button>
          )}

          {doneCount > 0 && showPutAway && householdId && !loading && !itemsLoading && !placesLoading && !staplesLoading && putAwayMode === 'later' && (
            <PutAwayPanel
              householdId={householdId}
              done={shoppingItems.filter((item) => item.done)}
              items={items}
              places={places}
              staples={staples}
              onFinished={async (keepIds) => {
                // Ta bara bort avbockade varor som lades in (eller valdes bort); behåll resten.
                if (keepIds.length) {
                  for (const shopping of shoppingItems.filter((item) => item.done && !keepIds.includes(item.id))) {
                    await removeItem(shopping.id);
                  }
                } else {
                  await clearDone();
                }
                await refreshItems();
                setShowPutAway(false);
              }}
            />
          )}

          {doneCount > 0 && (
            <Button variant="soft" className="sk-clear-done" onClick={() => void runAction(clearDoneItems)}>
              Rensa avbockade ({animatedDoneCount})
            </Button>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
          {shoppingContentPending ? (
            <div className="sk-storecard" aria-busy="true">
              <div className="flex flex-col gap-2">
                <h2 className="sk-title-3">Butiksläge</h2>
                <Skeleton variant="line" width="70%" height={16} visible={showShoppingSkeletons} />
              </div>
              <Skeleton width={48} height={28} visible={showShoppingSkeletons} />
            </div>
          ) : (
            <div className="sk-storecard">
              <div>
                <h2 className="sk-title-3">Butiksläge</h2>
                <p className="sk-small">Större rader och sök i hemmalagret.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={storeMode}
                aria-label={`Butiksläge ${storeMode ? 'på' : 'av'}`}
                className={`sk-switch${storeMode ? ' on' : ''}`}
                onClick={() => setStoreMode((current) => !current)}
              />
            </div>
          )}
          <div>
            <span className="sk-field-label">Avbockade varor läggs in</span>
            {shoppingContentPending ? (
              <div className="sk-segctl grid-cols-2" aria-busy="true">
                <Skeleton height={44} className="rounded-md" visible={showShoppingSkeletons} />
                <Skeleton height={44} className="rounded-md" visible={showShoppingSkeletons} />
              </div>
            ) : (
              <SegmentedControl
                label="När varor ska läggas in i skafferiet"
                value={putAwayMode}
                onChange={(mode) => {
                  setPutAwayMode(mode);
                  savePutAwayMode(mode);
                  if (mode === 'later') setPutAwayQueue([]);
                }}
                options={[{ value: 'now', label: 'Direkt' }, { value: 'later', label: 'När jag är klar' }]}
              />
            )}
          </div>

          <Button variant="secondary" disabled={!settingsReady && !settingsError} onClick={() => {
            setScanFeedback(null);
            setScanning(true);
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M2 3h6v2H4v4H2zm14 0h6v6h-2V5h-4zM2 15h2v4h4v2H2zm18 0h2v6h-6v-2h4zM6.5 7H9v10H6.5zm4 0h1v10h-1zm3 0H15v10h-1.5zm3 0h1v10h-1z"
                fill="var(--color-ink)"
              />
            </svg>
            Skanna för att bocka av
          </Button>
          {settingsError && <p role="alert" className="sk-small text-status-expired">{settingsError}</p>}
          {scanning && (
            <BarcodeScanner
              onDetected={(code) => void handleBarcodeDetected(code)}
              onClose={closeScanner}
            />
          )}
          <div aria-live="polite" aria-atomic="true" className="flex flex-col gap-2">
            {scanBusy && <SkeletonCard visible={showScanSkeleton} lines={2} />}
            {scanFeedback?.kind === 'matches' && (
              <section className="flex flex-col gap-2" aria-label="Välj vara på inköpslistan">
                <p className="sk-small">
                  {scanFeedback.matches.length === 1
                    ? 'Varan kan inte godkännas automatiskt. Bocka av den ändå?'
                    : 'Flera varor matchar. Välj vilken som ska bockas av:'}
                </p>
                <PreferenceFeedback check={scanFeedback.check} hasPreferences={hasPreferences || Boolean(settingsError)} />
                {scanFeedback.matches.map((match) => (
                  <Button key={match.id} variant="soft" onClick={() => void chooseScannedMatch(match.id, scanFeedback.check)}>
                    {scanFeedback.matches.length === 1 && scanFeedback.check.status !== 'ok' ? `Lägg till ändå: ${match.name}` : match.name}
                  </Button>
                ))}
                <Button variant="secondary" onClick={() => setScanFeedback(null)}>Avbryt</Button>
              </section>
            )}
            {scanFeedback?.kind === 'not-found' && (
              <div className="flex flex-col gap-2">
                <p className="sk-small">Finns inte på listan: {scanFeedback.product.name}</p>
                <PreferenceFeedback check={scanFeedback.check} hasPreferences={hasPreferences || Boolean(settingsError)} />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => void addScannedAndCheckOff(scanFeedback.product, scanFeedback.check)}>
                    {scanFeedback.check.status !== 'ok' ? 'Lägg till ändå' : 'Lägg till och bocka av'}
                  </Button>
                  <Button variant="secondary" onClick={() => setScanFeedback(null)}>Avbryt</Button>
                </div>
              </div>
            )}
            {scanFeedback?.kind === 'unknown' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="sk-small">
                  <p>Okänd streckkod</p>
                  <p>Kontrollera alltid förpackningen.</p>
                </div>
                <Button variant="secondary" onClick={() => setScanFeedback(null)}>Stäng</Button>
              </div>
            )}
            {scanFeedback?.kind === 'message' && (
              <div className="flex flex-col gap-2">
                <p className="sk-small">{scanFeedback.text}</p>
                {scanFeedback.check && (
                  <PreferenceFeedback
                    check={scanFeedback.check}
                    hasPreferences={hasPreferences}
                  />
                )}
              </div>
            )}
            {scanFeedback?.kind === 'error' && (
              <div className="flex flex-wrap items-center gap-2">
                <p className="sk-small" role="alert">{scanFeedback.text}</p>
                <Button variant="secondary" onClick={() => setScanFeedback(null)}>Stäng</Button>
              </div>
            )}
          </div>

          {activePutAway && householdId && (
            <section className="flex flex-col gap-3 sk-card" aria-labelledby="direct-putaway-title">
              <h2 id="direct-putaway-title" className="sk-title-2">Lägg in {activePutAway.name}</h2>
              <PutAwayFields
                key={activePutAway.id}
                name={activePutAway.name}
                options={activePutAway.options}
                places={places}
                disabled={putAwayBusy}
                existing={Boolean(activePutAway.existing)}
                onChange={(change) => setPutAwayQueue((queue) => queue.map((entry, index) => index === 0
                  ? { ...entry, edits: { ...entry.edits, ...change } }
                  : entry))}
              />
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="secondary" disabled={putAwayBusy} onClick={skipDirectPutAway}>Hoppa över</Button>
                <Button disabled={!putAwayReady || putAwayBusy || !places.some((place) => place.id === activePutAway.options.placeId)} onClick={() => void runAction(finishDirectPutAway)}>Lägg in</Button>
              </div>
            </section>
          )}

          {storeMode && (
            <div className="sk-store-search">
              <div className="sk-input">
                <input
                  role="combobox"
                  aria-label="Sök i hemmalagret"
                  aria-autocomplete="list"
                  aria-expanded={suggestions.length > 0}
                  aria-controls={listboxId}
                  aria-activedescendant={suggestions[activeSuggestionIndex]
                    ? `pantry-suggestion-${suggestions[activeSuggestionIndex].id}`
                    : undefined}
                  placeholder="Har jag…?"
                  value={pantryQuery}
                  onChange={(event) => {
                    setPantryQuery(event.target.value);
                    setSuggestionsDismissed(false);
                    setActiveSuggestionIndex(0);
                  }}
                  onKeyDown={handlePantryKeyDown}
                  onFocus={() => setSuggestionsDismissed(false)}
                  onBlur={() => setSuggestionsDismissed(true)}
                />
              </div>
              {suggestions.length > 0 && (
                <ul id={listboxId} className="sk-store-search__list" role="listbox" aria-label="Förslag från hemmalagret">
                  {suggestions.map((item, index) => (
                    <li key={item.id} role="presentation">
                      <button
                        id={`pantry-suggestion-${item.id}`}
                        type="button"
                        role="option"
                        tabIndex={-1}
                        aria-selected={index === activeSuggestionIndex}
                        className="sk-store-search__option"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => chooseSuggestion(item)}
                      >
                        {item.image_url?.startsWith('https://')
                          ? <FadeImg className="sk-store-search__image" src={item.image_url} alt="" />
                          : <span className="sk-store-search__placeholder" aria-hidden="true" />}
                        <span className="sk-store-search__details">
                          <span className="sk-store-search__name">{item.name}</span>
                          <span className="sk-store-search__meta">
                            {storeCategoryLabels[item.category]} · {isAvailable(item) ? 'Finns hemma' : 'Slut hemma'}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {!itemsLoading && pantryQuery.trim() && <p className="sk-small">{searchResult}</p>}
            </div>
          )}

          {!loading && !itemsLoading && restockSuggestions.length > 0 && (
            <section>
              <h2 className="sk-shopping-label">Slut hemma – lägg till?</h2>
              <div className="flex flex-wrap gap-2">
                {restockSuggestions.map((item) => (
                  <button
                    key={`${item.id}-${item.name}`}
                    type="button"
                    className="sk-quick-chip"
                    onClick={() => void runAction(() => addShoppingItem(item.name))}
                  >
                    <span aria-hidden="true" className="sk-suggestion-plus" />{item.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          {!loading && !itemsLoading && lowStockSuggestionItems.length > 0 && (
            <section>
              <h2 className="sk-shopping-label">Snart slut – lägg till?</h2>
              <div className="flex flex-wrap gap-2">
                {(showMoreLowStock ? lowStockSuggestionItems : lowStockSuggestionItems.slice(0, 5)).map((item) => (
                  <Button
                    key={`${item.id}-${item.name}`}
                    variant="secondary"
                    className="sk-quick-chip"
                    onClick={() => void runAction(() => addShoppingItem(item.name))}
                  >
                    <span aria-hidden="true" className="sk-suggestion-plus" />{item.name}
                  </Button>
                ))}
              </div>
              {moreLowStockCount > 0 && (
                <Button
                  variant="secondary"
                  className="mt-2"
                  aria-expanded={showMoreLowStock}
                  onClick={() => setShowMoreLowStock((show) => !show)}
                >
                  {showMoreLowStock ? 'Visa färre' : `Visa fler (${moreLowStockCount})`}
                </Button>
              )}
            </section>
          )}
        </div>
      </div>
    </InventoryFrame>
  );
}
