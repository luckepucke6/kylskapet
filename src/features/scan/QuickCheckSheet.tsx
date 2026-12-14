import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { Button } from '../../components/Button';
import { useHousehold } from '../auth/useHousehold';
import { addItem, deleteItem, updateItem } from '../inventory/api';
import { NutritionPanel } from '../inventory/components/NutritionPanel';
import { normalizeBarcode } from '../inventory/openfoodfacts';
import type { Item } from '../inventory/types';
import { useItemMemory, useItems, usePlaces } from '../inventory/hooks';
import { isAvailable } from '../inventory/availability';
import { keys } from '../../lib/queryKeys';
import { useConfirm, useConfirmOutlet } from '../../lib/confirm';
import { track } from '../../lib/track';
import { restockAfterDeletion } from '../shopping/match';
import { checkProduct } from '../shopping/preferences';
import { PreferenceFeedback } from '../shopping/PreferenceFeedback';
import { useRestockPrompt } from '../shopping/RestockPrompt';
import { useSettings } from '../settings/hooks';
import { useOptionalBarcodeReceiver } from '../../components/BarcodeInput/BarcodeInputProvider';
import { fetchProduct } from '../products/api';
import { lookupProduct, productToScanned } from '../products/lookup';
import type { LookupResult, Product } from '../products/types';
import { addScannedItems } from './api';
import { AddFields, type AddOptions } from '../inventory/AddSheet';
import { scanDefaults } from './scanDetails';
import { ProductRescueForm } from './ProductRescueForm';
import { ScanMergeNotice } from './ScanMergeNotice';

export function QuickCheckSheet({ barcode, onClose }: { barcode: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const confirmOutlet = useConfirmOutlet();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  // Minnet blockerar inte: tom lista medan det laddar eller vid fel
  const { memory } = useItemMemory(householdId);
  const { settings, ready: settingsReady, error: settingsError } = useSettings(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const [result, setResult] = useState<LookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [edits, setEdits] = useState<Partial<AddOptions>>({});
  const [addRequestId, setAddRequestId] = useState<string | null>(null);
  const [rescuing, setRescuing] = useState(false);
  const [lookupAttempt, setLookupAttempt] = useState(0);
  const lookupController = useRef<AbortController>(null);
  const trackedBarcode = useRef<string | null>(null);
  // Flera exemplar: välj det som går ut först (utan datum sist).
  const existingItem = items
    .filter((item) => item.barcode === barcode && isAvailable(item))
    .sort((a, b) => (a.expires_on ?? '9999-12-31').localeCompare(b.expires_on ?? '9999-12-31'))[0] ?? null;

  // Dubbelskanning = Ta bort: samma kod igen inom 5 s. Den första sekunden ignoreras så att
  // etiketten hinner lämna kameran/skannern och inte läses två gånger av sig själv.
  const barcodeInput = useOptionalBarcodeReceiver();
  const openedAt = useRef(performance.now());
  const doubleScanRef = useRef<() => boolean>(() => false);
  const lastSeenAt = useRef(-Infinity);
  const busyRef = useRef(false);
  doubleScanRef.current = () => {
    // Agera bara när produktvyn med Ta bort faktiskt visas.
    if (result?.status !== 'hit' || rescuing || !existingItem || itemsLoading || busy || busyRef.current) return false;
    void runAction(() => removeOne(existingItem));
    return true;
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
      if (scanned !== barcode || age < 1000 || age > 5000 || !paused) return;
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
      qtyType: options.qtyType,
      count: options.count ?? 1,
      level: options.level ?? 4,
      amount: options.qtyType === 'weight' ? options.amount ?? 500 : null,
      unit: options.qtyType === 'weight' ? options.unit ?? 'g' : null,
      expiresOn: options.expiresOn || null,
      ...(options.expiresOn ? { dateKind: options.dateKind } : {}),
    }], requestId);
    track('item_added', 'scan', { qty_type: options.qtyType });
    await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
    await queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
    setAddRequestId(null);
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
      const levels = [0, 0, 1, 2, 3] as const;
      await updateItem(item.id, { level: levels[level] });
      undo = () => updateItem(item.id, { level });
      setActionMessage('Antalet har minskats med ett.');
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
    if (afterDeletion) await askRestock(items, afterDeletion).catch(() => undefined);
    confirm({
      text,
      undo: async () => {
        await undo();
        if (afterDeletion) await queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
        setActionMessage(null);
        await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      },
    });
  }

  async function runAction(action: () => Promise<void>) {
    // Synkron spärr: state hinner inte uppdateras vid klick och skanning samtidigt.
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setLookupError(null);
    setActionMessage(null);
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
  const options: AddOptions = {
    placeId: defaults?.placeId ?? '',
    category: defaults?.category ?? 'other',
    qtyType: defaults?.qtyType ?? 'count',
    expiresOn: '',
    dateKind: null,
    ...edits,
  };
  const addPlace = places.find((place) => place.id === options.placeId);
  const nutrition = product ? productToScanned(product).nutrition : null;
  const hasPreferences = Boolean(settings.allergies.length || settings.diets.length || settings.dislikes.length);
  const preferenceCheck = product
    ? settingsReady && !settingsError
      ? checkProduct(productToScanned(product), settings)
      : { status: 'unknown' as const, reasons: settingsError ? [settingsError] : [] }
    : null;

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
                }}
                onCancel={() => setRescuing(false)}
              />
            ) : (
              <div className="flex flex-col gap-2 rounded-lg bg-surface p-4">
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
                <h3 className="m-0 text-lg font-medium">{product.name}</h3>
                {product.brand && <p className="m-0 sk-small">{product.brand}</p>}
                <p className="m-0 sk-small">{product.barcode}</p>
              </div>
              {nutrition && <NutritionPanel nutrition={nutrition} status={product.nutritionStatus} />}
              {preferenceCheck && (
                <PreferenceFeedback
                  check={preferenceCheck}
                  hasPreferences={hasPreferences || !settingsReady || Boolean(settingsError)}
                />
              )}
              {(itemsError || placesError || settingsError) && (
                <p className="sk-small text-status-expired" role="alert">{itemsError || placesError || settingsError}</p>
              )}
              <AddFields
                key={barcode}
                name={product.name}
                options={options}
                places={places}
                existing={false}
                disabled={busy}
                onChange={(change) => {
                  setEdits((current) => ({ ...current, ...change }));
                  setActionMessage(null);
                }}
              />
              {addPlace && (
                <ScanMergeNotice items={items} onOpen={onClose} scan={{
                  householdId,
                  barcode: product.barcode,
                  name: Array.from(product.name.trim()).slice(0, 100).join(''),
                  placeId: addPlace.id,
                  qtyType: options.qtyType,
                  expiresOn: options.expiresOn || null,
                  dateKind: options.dateKind,
                }} />
              )}
              <div className="flex flex-wrap gap-2">
                {existingItem && (
                  <Button className="min-h-14! min-w-12 w-full" disabled={busy || itemsLoading} onClick={() => void runAction(() => removeOne(existingItem))}>
                    Ta bort
                  </Button>
                )}
                <Button variant={existingItem ? 'secondary' : 'primary'} className="min-h-14! min-w-12" disabled={busy || placesLoading || !addPlace} onClick={() => void runAction(() => addOne(product))}>
                  {existingItem ? 'Lägg in fler' : 'Lägg in'}
                </Button>
              </div>
            </>
          ) : null}
          {lookupError && <p className="sk-small text-status-expired" role="alert">{lookupError}</p>}
          {actionMessage && <p className="sk-small" role="status">{actionMessage}</p>}
          <Button variant="secondary" className="min-h-14! min-w-12" onClick={requestClose}>Stäng</Button>
          {confirmOutlet && <div ref={confirmOutlet} />}
        </div>
      )}
    </BottomSheet>
  );

  return (
    <>
      {sheet}
      {restockDialog}
    </>
  );
}
