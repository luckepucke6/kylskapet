import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { Chips, ExpiryPicker } from '../../components/Choice';
import { Button } from '../../components/Button';
import { useHousehold } from '../auth/useHousehold';
import { addItem, deleteItem, fetchStaples, updateItem } from '../inventory/api';
import { normalizeBarcode } from '../inventory/openfoodfacts';
import { dateKindLabel, type Item } from '../inventory/types';
import { useItemMemory, useItems, usePlaces } from '../inventory/hooks';
import { isAvailable } from '../inventory/availability';
import { keys } from '../../lib/queryKeys';
import { useConfirm, useConfirmOutlet } from '../../lib/confirm';
import { track } from '../../lib/track';
import { restockAfterDeletion, shouldAskRestock } from '../shopping/match';
import { addShoppingItem, fetchShoppingItems } from '../shopping/api';
import { useOptionalBarcodeReceiver } from '../../components/BarcodeInput/BarcodeInputProvider';
import { fetchProduct } from '../products/api';
import { lookupProduct } from '../products/lookup';
import type { LookupResult, Product } from '../products/types';
import { addScannedItems } from './api';
import type { AddOptions } from '../inventory/AddSheet';
import { scanDefaults } from './scanDetails';
import { suggestPlaceAndCategory } from './placeSuggestion';
import { ProductRescueForm } from './ProductRescueForm';

// Dagens datum i lokal tid (YYYY-MM-DD) – förvalt Bäst före
// Lagerradens text: "2 i Kylen · bäst före 3 jan"
function stockLabel(item: Item, placeName: string): string {
  const qty = item.qty_type === 'count' ? item.count ?? 1 : 1;
  const date = item.expires_on
    ? new Date(`${item.expires_on}T12:00:00`).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' })
    : null;
  const kind = dateKindLabel(item.date_kind).toLocaleLowerCase('sv');
  return `${qty} i ${placeName}${date ? ` · ${kind} ${date}` : ''}`;
}

export function QuickCheckSheet({ barcode, onClose, onScanOther }: {
  barcode: string;
  onClose: () => void;
  onScanOther?: (barcode: string) => void;
}) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const confirmOutlet = useConfirmOutlet();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  // Minnet blockerar inte: tom lista medan det laddar eller vid fel
  const { memory } = useItemMemory(householdId);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [edits, setEdits] = useState<Partial<AddOptions>>({});
  const [addRequestId, setAddRequestId] = useState<string | null>(null);
  const [rescuing, setRescuing] = useState(false);
  // Besked när en annan vara skannas men arket inte kan byta än
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  // Ny streckkod: töm förra varan redan i samma rendering så att den inte kan läggas in
  const [shownBarcode, setShownBarcode] = useState(barcode);
  if (shownBarcode !== barcode) {
    setShownBarcode(barcode);
    setResult(null);
  }
  // Flera exemplar: användaren ska välja rad att ta bort
  const [choosing, setChoosing] = useState(false);
  // Förslag efter sista exemplaret: vara att lägga på inköpslistan
  const [lookupAttempt, setLookupAttempt] = useState(0);
  const lookupController = useRef<AbortController>(null);
  const trackedBarcode = useRef<string | null>(null);
  // Flera exemplar: välj det som går ut först (utan datum sist).
  const existingItems = items
    .filter((item) => item.barcode === barcode && isAvailable(item))
    .sort((a, b) => (a.expires_on ?? '9999-12-31').localeCompare(b.expires_on ?? '9999-12-31'));

  // Dubbelskanning = Ta bort (bara när exakt ett exemplar finns): samma kod igen inom 5 s. Den första sekunden ignoreras så att
  // etiketten hinner lämna kameran/skannern och inte läses två gånger av sig själv.
  const barcodeInput = useOptionalBarcodeReceiver();
  const openedAt = useRef(performance.now());
  const doubleScanRef = useRef<() => boolean>(() => false);
  const lastSeenAt = useRef(-Infinity);
  const busyRef = useRef(false);
  doubleScanRef.current = () => {
    // Agera bara när produktvyn med Ta bort faktiskt visas.
    if (result?.status !== 'hit' || rescuing || existingItems.length !== 1 || itemsLoading || busy || busyRef.current) return false;
    const only = existingItems[0];
    void runAction(() => removeOne(only));
    return true;
  };
  // En annan kod än den som visas: byt vara, eller förklara varför det inte går
  const otherScanRef = useRef<(scanned: string) => void>(() => {});
  otherScanRef.current = (scanned) => {
    if (!onScanOther) return;
    if (busyRef.current) {
      setScanNotice('Vänta tills varan är sparad och skanna igen.');
    } else if (rescuing) {
      setScanNotice('Spara eller avbryt formuläret innan du skannar nästa vara.');
    } else {
      // Avbryt förra uppslaget så att ett sent svar inte visas
      lookupController.current?.abort();
      onScanOther(scanned);
    }
  };
  useEffect(() => {
    openedAt.current = performance.now();
    lastSeenAt.current = -Infinity;
  }, [barcode]);
  useEffect(() => {
    if (!barcodeInput) return;
    const unregister = barcodeInput.register((scanned) => {
      const now = performance.now();
      const age = now - openedAt.current;
      // Kräver en paus i läsningen: kontinuerlig läsning (tätare än 700 ms) räknas aldrig.
      const paused = now - lastSeenAt.current >= 700;
      lastSeenAt.current = now;
      if (scanned !== barcode) {
        otherScanRef.current(scanned);
        return;
      }
      if (age < 1000 || age > 5000 || !paused) return;
      // Förbruka dubbelskanningen först när borttagningen faktiskt startar.
      if (doubleScanRef.current()) openedAt.current = -Infinity;
    });
    return unregister;
  }, [barcodeInput, barcode]);

  // Logga när snabbkollen visas för en kod. Uppslaget kan köras om separat.
  useEffect(() => {
    if (trackedBarcode.current === barcode) return;
    trackedBarcode.current = barcode;
    if (barcode) track('scan', 'quick');
  }, [barcode]);

  useEffect(() => {
    if (!householdId) return;
    const controller = new AbortController();
    lookupController.current = controller;
    setResult(null);
    setLookupError(null);
    setActionMessage(null);
    setAddRequestId(null);
    setEdits({});
    setRescuing(false);
    setChoosing(false);
    setScanNotice(null);
    void lookupProduct(barcode, { householdId, signal: controller.signal })
      .then((next) => {
        if (!controller.signal.aborted) setResult(next);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ status: 'error', message: reason instanceof Error ? reason.message : 'Uppslaget misslyckades.' });
        }
      });
    return () => controller.abort();
  }, [barcode, householdId, lookupAttempt]);

  async function addOne(product: Product) {
    if (!householdId) return;
    const place = addPlace;
    if (!place) throw new Error('Ingen lämplig plats hittades. Skapa en plats innan du lägger till varor.');
    const requestId = addRequestId ?? crypto.randomUUID();
    setAddRequestId(requestId);
    await addScannedItems([{
      householdId,
      barcode: product.barcode,
      placeId: place.id,
      name: Array.from(product.name.trim()).slice(0, 100).join(''),
      category: options.category,
      imageUrl: product.imageUrl,
      scans: 1,
      qtyType: 'count',
      count: 1,
      level: 4,
      amount: null,
      unit: null,
      expiresOn: options.expiresOn || null,
      ...(options.expiresOn ? { dateKind: 'best_before' as const } : {}),
    }], requestId);
    track('item_added', 'scan', { qty_type: 'count' });
    await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
    await queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
    setAddRequestId(null);
    setChoosing(false);
    setActionMessage(place.kind === 'pantry'
      ? 'Varan har lagts till i skafferiet.'
      : `Varan har lagts till på ${place.name}.`);
  }

  async function removeOne(item: Item) {
    if (!householdId) return;
    let afterDeletion: Item[] | null = null;
    let undo: () => Promise<unknown>;
    let text = `${item.name} −1`;
    const count = item.count ?? 0;
    const level = item.level ?? 0;
    if (item.qty_type === 'count' && count > 1) {
      await updateItem(item.id, { count: count - 1 });
      undo = () => updateItem(item.id, { count });
      setActionMessage('Antalet har minskats med ett.');
    } else if (item.qty_type === 'level' && level > 1) {
      await updateItem(item.id, { level: level >= 3 ? 2 : 1 });
      undo = () => updateItem(item.id, { level });
      setActionMessage('Nivån har sänkts.');
    } else {
      await deleteItem(item.id);
      afterDeletion = restockAfterDeletion(items, item);
      setActionMessage('Varan har tagits bort.');
      text = `${item.name} borttagen`;
      const { id, created_at, updated_at, ...input } = item;
      undo = () => addItem(input);
    }
    track('item_removed', 'scan', { qty_type: item.qty_type, name: item.name.slice(0, 60) });
    await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
    setChoosing(false);
    // Sista exemplaret: kolla om varan bör föreslås till inköpslistan (knapp, ingen dialog)
    const restock = afterDeletion ? await offerRestock(afterDeletion, item.id) : null;
    confirm({
      text,
      ...(restock ? { action: { label: 'Lägg på listan', run: () => addToShoppingList(restock) } } : {}),
      undo: async () => {
        await undo();
        if (afterDeletion) await queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
        setActionMessage(null);
        await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      },
    });
  }

  // Avgör om den slutade varan ska erbjudas på inköpslistan; fel här stoppar inget.
  async function offerRestock(after: Item[], removedId: string): Promise<Item | null> {
    if (!householdId) return null;
    try {
      const removed = after.find((entry) => entry.id === removedId);
      if (!removed) return null;
      const [staples, shopping] = await Promise.all([fetchStaples(householdId), fetchShoppingItems(householdId)]);
      const shoppingNames = shopping.filter(({ done }) => !done).map(({ name }) => name);
      return shouldAskRestock(removed, after, staples, shoppingNames) ? removed : null;
    } catch {
      // Förslaget är ett extra stöd
      return null;
    }
  }

  // Knappen "Lägg på listan": lägger varan på inköpslistan
  async function addToShoppingList(removed: Item) {
    if (!householdId) return;
    try {
      await addShoppingItem(householdId, removed.name, { itemId: removed.id });
    } catch (reason) {
      // Hårt raderad vara: lägg till utan koppling
      if ((reason as { code?: string } | null)?.code !== '23503') throw reason;
      await addShoppingItem(householdId, removed.name);
    }
    void queryClient.invalidateQueries({ queryKey: keys.shopping(householdId) });
    setActionMessage(`${removed.name} ligger nu på inköpslistan.`);
  }

  async function runAction(action: () => Promise<void>) {
    // Synkron spärr: state hinner inte uppdateras vid klick och skanning samtidigt.
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setLookupError(null);
    setActionMessage(null);
    setScanNotice(null);
    try {
      await action();
    } catch (reason) {
      setLookupError(reason instanceof Error ? reason.message : 'Åtgärden kunde inte genomföras.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const product = result?.status === 'hit' ? result.product : null;
  const failedLookup = result?.status === 'unknown' || result?.status === 'error';
  const rescueBarcode = result?.status === 'unknown' ? result.barcode : normalizeBarcode(barcode) ?? barcode;
  const formLookup = lookupController.current;
  const defaults = product ? scanDefaults(product, places, memory) : null;
  // Plats: vald, annars varuminnets/standardplats, annars första platsen
  const options: AddOptions = {
    placeId: defaults?.placeId
      ?? (product ? suggestPlaceAndCategory(product, places, memory).place?.id : undefined)
      ?? places[0]?.id ?? '',
    category: defaults?.category ?? 'other',
    qtyType: 'count',
    expiresOn: '',
    dateKind: 'best_before',
    ...edits,
  };
  const addPlace = places.find((place) => place.id === options.placeId);

  async function openManualEntry() {
    if (result?.status === 'unknown') {
      setRescuing(true);
      return;
    }
    if (!householdId || !formLookup || formLookup.signal.aborted) return;
    await runAction(async () => {
      // Ett uppslagsfel kan dölja en befintlig produkt. Kontrollera registret innan formuläret öppnas.
      try {
        const current = await fetchProduct(householdId, rescueBarcode, formLookup.signal);
        if (formLookup.signal.aborted) return;
        if (current) setResult({ status: 'hit', product: current, from: 'cache' });
        else setRescuing(true);
      } catch {
        if (!formLookup.signal.aborted) setLookupError('Hushållets produkter kunde inte hämtas. Försök igen.');
      }
    });
  }

  const sheet = (
    <BottomSheet label="Snabbkoll" onClose={onClose} scanThrough>
      {(requestClose) => (
        <div className="flex flex-col gap-4">
          <h2 className="sk-title-2">Snabbkoll</h2>
          {householdLoading || !householdId ? (
            <p className="sk-small">{householdError ?? 'Hämtar hushållet…'}</p>
          ) : result === null ? (
            <p className="sk-small">Slår upp streckkoden…</p>
          ) : failedLookup ? (
            rescuing ? (
              <ProductRescueForm
                key={`${householdId}:${rescueBarcode}`}
                barcode={rescueBarcode}
                householdId={householdId}
                places={places}
                mode="manual"
                onSaved={(savedProduct) => {
                  if (formLookup?.signal.aborted) return;
                  setResult({ status: 'hit', product: savedProduct, from: 'cache' });
                  setRescuing(false);
                  setScanNotice(null);
                }}
                onCancel={() => { setRescuing(false); setScanNotice(null); }}
              />
            ) : (
              <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
                <p className="m-0 font-medium">{result.status === 'unknown' ? 'Okänd streckkod' : 'Uppslaget misslyckades'}</p>
                <p className="m-0 sk-small">{rescueBarcode}</p>
                {result.status === 'unknown' ? (
                  <p className="m-0 sk-small">Produkten kunde inte hittas.</p>
                ) : (
                  <p className="m-0 sk-small text-status-expired" role="alert">{result.message}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" className="min-h-14! min-w-12" disabled={busy} onClick={() => setLookupAttempt((value) => value + 1)}>
                    Försök igen
                  </Button>
                  <Button variant="secondary" className="min-h-14! min-w-12" disabled={busy} onClick={() => void openManualEntry()}>
                    Fyll i själv
                  </Button>
                </div>
              </div>
            )
          ) : product ? (
            <>
              <div>
                <h3 className="sk-title-3 m-0">{product.name}</h3>
                {product.brand && <p className="m-0 sk-small">{product.brand}</p>}
                <p className="m-0 sk-small">{product.barcode}</p>
              </div>
              {(itemsError || placesError) && (
                <p className="sk-small text-status-expired" role="alert">{itemsError || placesError}</p>
              )}
              {/* Plats */}
              <Chips
                label="Plats"
                value={options.placeId}
                options={places.map((place) => ({ value: place.id, label: place.name }))}
                onChange={(placeId) => { setEdits((current) => ({ ...current, placeId })); setActionMessage(null); }}
              />
              {/* Bäst före */}
              <ExpiryPicker
                value={options.expiresOn}
                onChange={(expiresOn) => { setEdits((current) => ({ ...current, expiresOn })); setActionMessage(null); }}
              />
              {/* Lagerrader: tryck för att ta bort just det exemplaret */}
              {existingItems.length > 0 && (
                <div className="flex flex-col gap-2">
                  {choosing && <p className="m-0 sk-small" role="status">Välj vilken som ska tas bort</p>}
                  {existingItems.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      disabled={busy || itemsLoading}
                      className={`min-h-14 min-w-12 rounded-xl border bg-surface px-4 text-left ${choosing ? 'border-ink' : 'border-border'}`}
                      onClick={() => void runAction(() => removeOne(entry))}
                    >
                      {stockLabel(entry, places.find((place) => place.id === entry.place_id)?.name ?? 'okänd plats')}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {existingItems.length > 0 && (
                  <Button
                    variant="secondary"
                    className="min-h-14! min-w-12"
                    disabled={busy || itemsLoading}
                    onClick={() => (existingItems.length === 1 ? void runAction(() => removeOne(existingItems[0])) : setChoosing(true))}
                  >
                    Ta bort
                  </Button>
                )}
                <Button className="min-h-14! min-w-12" disabled={busy || placesLoading || !addPlace} onClick={() => void runAction(() => addOne(product))}>
                  Lägg in
                </Button>
              </div>
            </>
          ) : null}
          {lookupError && <p className="sk-small text-status-expired" role="alert">{lookupError}</p>}
          {actionMessage && <p className="sk-small" role="status">{actionMessage}</p>}
          {scanNotice && <p className="sk-small" role="status">{scanNotice}</p>}
          <Button variant="secondary" className="min-h-14! min-w-12" onClick={requestClose}>Stäng</Button>
          {confirmOutlet && <div ref={confirmOutlet} />}
        </div>
      )}
    </BottomSheet>
  );

  return sheet;
}
