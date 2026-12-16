import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BarcodeScanner } from '../../../components/BarcodeScanner/BarcodeScanner';
import { BackButton } from '../../../components/BackButton/BackButton';
import { Button } from '../../../components/Button';
import { FadeImg } from '../../../components/Skeleton/FadeImg';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { SkeletonCard } from '../../../components/Skeleton/SkeletonCard';
import { useDelayedFlag } from '../../../components/Skeleton/useDelayedFlag';
import { scanDefaults } from '../../scan/scanDetails';
import { normalizeBarcode } from '../openfoodfacts';
import { lookupProduct, productToScanned } from '../../products/lookup';
import { rememberPlacement, saveProduct } from '../../products/api';
import { baseFromNutrition, nutritionStatus } from '../../products/nutritionStatus';
import { validateProductName } from '../../products/productName';
import type { Product } from '../../products/types';
import { ChoiceTiles, Chips, LevelPicker, SegmentedControl, Stepper } from '../../../components/Choice';
import { Icon, iconFor, type IconName } from '../../../icons';
import { validateItemTimes } from '../../../lib/dateRules';
import { hasItemTimes } from '../../../lib/itemTimes';
import { keys } from '../../../lib/queryKeys';
import { useConfirm } from '../../../lib/confirm';
import { supabase } from '../../../lib/supabase';
import { track } from '../../../lib/track';
import { useFocusTrap } from '../../../lib/useFocusTrap';
import { useHousehold } from '../../auth/useHousehold';
import { useRestockPrompt } from '../../shopping/RestockPrompt';
import { restockAfterDeletion } from '../../shopping/match';
import { useSettings } from '../../settings/hooks';
import { checkProduct, type ProductCheck } from '../../shopping/preferences';
import { PreferenceFeedback } from '../../shopping/PreferenceFeedback';
import { AddSheet, categories } from '../AddSheet';
import { ItemMemorySuggestions } from '../components/ItemMemorySuggestions';
import { findItemMemory } from '../itemMemory';
import { addItem, deleteItem, updateItem } from '../api';
import { ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { ItemTimeFields } from '../components/ItemTimeFields';
import { NutritionPanel } from '../components/NutritionPanel';
import { useItemMemory, useItems, usePlaces } from '../hooks';
import { expiryTip } from '../expiryTips';
import { nextDateKind, type DateKind, type Item, type ItemCategory, type ItemTimes, type Nutrition, type QtyType } from '../types';
import { displayLevel, type Level } from '../../../lib/levels';

const placeLook: Record<string, { icon: IconName; color: string }> = {
  kyl: { icon: 'fridge', color: 'var(--color-place-fridge-soft)' },
  frys: { icon: 'freezer', color: 'var(--color-place-freezer-soft)' },
  skafferi: { icon: 'pantry', color: 'var(--color-place-pantry-soft)' },
  kryddhylla: { icon: 'spice', color: 'var(--color-place-spice-soft)' },
  kryddor: { icon: 'spice', color: 'var(--color-place-spice-soft)' },
  fruktskål: { icon: 'fruitbowl', color: 'var(--color-place-fruit-soft)' },
};

type ProductChange = { product: Product; placeId: string };

function FormFrame({
  sheet,
  title,
  hero,
  children,
}: {
  sheet: boolean;
  title: string;
  hero: ReactNode;
  children: ReactNode;
}) {
  if (sheet) {
    return <div className="mx-auto flex max-w-md md:max-w-2xl flex-col gap-5">{hero}{children}</div>;
  }
  return <InventoryFrame title={title} active="pantry" hero={hero}>{children}</InventoryFrame>;
}

type ItemFormProps = {
  sheet?: boolean;
  onClose?: () => void;
  returnToScan?: boolean;
};

export function ItemFormPage(props: ItemFormProps) {
  const { id } = useParams();
  const location = useLocation();
  // Ett nytt plusval kan navigera till samma adress med ett annat namn.
  return <ItemForm key={id ?? location.key} {...props} />;
}

function ItemForm({ sheet = false, onClose, returnToScan = false }: ItemFormProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const location = useLocation();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const { settings, ready: settingsReady, error: settingsError } = useSettings(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const item = items.find((candidate) => candidate.id === id);
  const showLoadSkeletons = useDelayedFlag(Boolean(id) && (householdLoading || itemsLoading));
  const placesPending = householdLoading || placesLoading;
  const showPlaceSkeletons = useDelayedFlag(placesPending);
  // Håller reda på om sidan fortfarande är monterad (så vi inte navigerar efter unmount).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Avbryt pågående streckkodsuppslag när sidan lämnas.
      lookupAbort.current?.abort();
    };
  }, []);
  // Versionsvakt: bara det senaste uppslaget får skriva till formuläret
  const lookupVersion = useRef(0);
  const lookupAbort = useRef<AbortController | null>(null);
  // Kamerans callback kan köras efter att hushållet har ändrats.
  const householdRef = useRef(householdId);
  const { memory } = useItemMemory(householdId);
  const [lookupResult, setLookupResult] = useState<Product | null>(null);
  const [imageZoom, setImageZoom] = useState(false);
  const zoomRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(() => (location.state as { name?: string } | null)?.name ?? '');
  const [chosenPlace, setPlaceId] = useState('');
  const [searching, setSearching] = useState(false);
  const remembered = !id && name.trim() ? findItemMemory(memory, name) : undefined;
  const defaults = !id && lookupResult ? scanDefaults({ ...lookupResult, name }, places, memory) : null;
  const [foodType, setFoodType] = useState<'regular' | 'cooked'>();
  const [timeDraft, setTimeDraft] = useState<ItemTimes>({});
  const isCooked = foodType ? foodType === 'cooked' : Boolean(item && (item.is_cooked || hasItemTimes(item)));
  const savedPlaceKind = places.find((place) => place.id === item?.place_id)?.kind;
  const fridgeId = places.find((place) => place.kind === 'fridge')?.id;
  const placeId = chosenPlace || (!id && isCooked && fridgeId) || defaults?.placeId
    || places.find((place) => place.id === remembered?.place_id)?.id || '';
  const placeKind = places.find((place) => place.id === placeId)?.kind;
  const storedTimes = {
    cooked_at: item?.cooked_at ?? null,
    chilled_at: savedPlaceKind === 'fridge' ? item?.chilled_at ?? null : null,
    reminder_on: item?.reminder_on ?? null,
    ...timeDraft,
  };
  const times = {
    cooked_at: isCooked ? storedTimes.cooked_at : null,
    // När maten lämnar kylen tar den pågående perioden slut.
    chilled_at: isCooked && placeKind === 'fridge' ? storedTimes.chilled_at : null,
    reminder_on: isCooked ? storedTimes.reminder_on : null,
  };
  const [chosenCategory, setCategory] = useState<ItemCategory>();
  const [chosenQtyType, setQtyType] = useState<QtyType>();
  const qtyType = chosenQtyType ?? remembered?.qty_type ?? 'level';
  const [level, setLevel] = useState<Level>(4);
  const [count, setCount] = useState('1');
  const [amount, setAmount] = useState('500');
  const [unit, setUnit] = useState<'g' | 'ml'>('g');
  const [expiresOn, setExpiresOn] = useState('');
  const [dateKind, setDateKind] = useState<DateKind | null>(null);
  const [dateEdited, setDateEdited] = useState(false);
  const [suggestedDate, setSuggestedDate] = useState<{ expiresOn: string; dateKind: DateKind | null } | null>(null);
  const displayedDate = suggestedDate ?? { expiresOn, dateKind };
  const [barcode, setBarcode] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  useFocusTrap(zoomRef, {
    active: Boolean(imageUrl && imageZoom),
    onEscape: () => setImageZoom(false),
  });
  const [nutrition, setNutrition] = useState<Nutrition | null>(null);
  const [searchTerms, setSearchTerms] = useState<string[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  // Senast uppslagna produkt; kontrollen mot preferenser räknas vid rendering så den följer inställningarna
  const scannedProduct = lookupResult ? productToScanned(lookupResult) : null;
  const category = chosenCategory ?? (remembered?.category !== 'other' ? remembered?.category : null)
    ?? defaults?.category ?? scannedProduct?.category ?? 'other';
  const guessed = scannedProduct && !chosenCategory && (!remembered?.category || remembered.category === 'other');
  const [initialized, setInitialized] = useState(false);
  const [useNextTime, setUseNextTime] = useState(false);
  const nextTimeDescription = useId();
  const productBarcode = id ? normalizeBarcode(barcode) : null;
  const [pendingProduct, setPendingProduct] = useState<ProductChange | null>(null);
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancelLookup = useCallback(() => {
    lookupVersion.current += 1;
    lookupAbort.current?.abort();
    lookupAbort.current = null;
    setLookupBusy(false);
    setLookupMessage(null);
  }, []);

  const invalidateScan = useCallback(() => {
    cancelLookup();
    setLookupResult(null);
    setSearching(false);
  }, [cancelLookup]);

  useLayoutEffect(() => {
    if (householdRef.current === householdId) return;
    householdRef.current = householdId;
    invalidateScan();
  }, [householdId, invalidateScan]);

  useEffect(() => {
    if (id && item && !initialized) {
      setName(item.name);
      setPlaceId(item.place_id);
      setCategory(item.category);
      setQtyType(item.qty_type);
      setLevel(displayLevel(item.level ?? 4));
      setCount(String(item.count ?? 1));
      setAmount(item.amount == null ? '' : String(item.amount));
      setUnit(item.unit ?? 'g');
      setExpiresOn(item.expires_on ?? '');
      setDateKind(item.date_kind ?? null);
      setBarcode(item.barcode ?? '');
      setImageUrl(item.image_url ?? null);
      setNutrition(item.nutrition ?? null);
      setInitialized(true);
    }
  }, [id, item, initialized]);

  function finishSave(savedPlaceId: string) {
    if (!mounted.current) return;
    if (returnToScan && onClose) {
      onClose();
      return;
    }
    const target = `/plats/${savedPlaceId}`;
    const background = (location.state as { backgroundLocation?: { pathname: string } } | null)?.backgroundLocation;
    const historyIndex = window.history.state?.idx;
    // Ark över samma plats: gå tillbaka i stället för att lägga en dubblett av /plats/X i historiken.
    if (sheet && background?.pathname === target && typeof historyIndex === 'number' && historyIndex > 0) navigate(-1);
    else navigate(target, { replace: true });
  }

  async function saveProductChange(change: ProductChange) {
    try {
      await saveProduct(change.product);
    } catch {
      // Lagerposten är redan sparad. Behåll produktändringen för ett nytt försök.
      if (mounted.current) setPendingProduct(change);
      return;
    }
    finishSave(change.placeId);
  }

  async function retryProductChange() {
    if (!pendingProduct || saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      await saveProductChange(pendingProduct);
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || pendingProduct || lookupBusy) return;
    const selectedPlace = places.find((place) => place.id === placeId && place.household_id === householdId);
    if (!householdId || !selectedPlace) {
      setError('Välj en plats för varan.');
      return;
    }
    if (id && item?.household_id !== householdId) {
      setError('Varan kunde inte hittas i hushållet.');
      return;
    }
    setError(null);
    let savedName = name.trim();
    if (!savedName) {
      setError('Fyll i varans namn.');
      return;
    }
    if (qtyType === 'level' && level === 0) {
      setError('Välj en nivå eller ta bort varan om den är slut.');
      return;
    }
    const minimum = id ? 0 : 1;
    if (qtyType === 'count' && (!count.trim() || !Number.isInteger(Number(count)) || Number(count) < minimum || Number(count) > 1000)) {
      setError(`Ange ett heltal mellan ${minimum} och 1 000 för antal.`);
      return;
    }
    if (qtyType === 'weight' && (!amount.trim() || !Number.isFinite(Number(amount)) || Number(amount) < minimum || Number(amount) > 100_000)) {
      setError(`Ange en mängd mellan ${minimum} och 100 000 ${unit}.`);
      return;
    }
    const timeError = validateItemTimes(times, new Date());
    if (timeError) {
      setError(timeError);
      return;
    }
    let productChange: ProductChange | null = null;
    if (useNextTime && productBarcode) {
      try {
        savedName = validateProductName(savedName);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Kontrollera produktens namn.');
        return;
      }
      // En ny produktrad kan återanvända de uppgifter som redan finns på lagerposten.
      const baseNutrition = nutrition ? baseFromNutrition(nutrition)
        : { kcal: null, protein: null, carbs: null, fat: null, sugar: null, salt: null, fiber: null };
      productChange = {
        placeId,
        product: {
          householdId,
          barcode: productBarcode,
          name: savedName,
          searchTerms: [savedName],
          brand: null,
          baseNutrition,
          nutriscore: nutrition?.nutriscore ?? null,
          nova: nutrition?.nova ?? null,
          packageWeightG: null,
          defaultPlaceId: null,
          defaultLocation: null,
          category,
          imageUrl,
          allergens: [],
          traces: [],
          ingredientsText: null,
          ingredientsKnown: false,
          source: 'manual',
          nutritionStatus: nutritionStatus(baseNutrition),
        },
      };
    }
    saving.current = true;
    setBusy(true);
    // Ett platsbyte ur kylen avslutar kylperioden även om kyltiden redan är okänd.
    const leavingFridge = savedPlaceKind === 'fridge' && selectedPlace.kind !== 'fridge';
    // Vid redigering skickas bara ändrade tidsfält, så att övriga tider bevaras.
    const timeChanges = !id && isCooked ? times : {
      ...(times.cooked_at !== (item?.cooked_at ?? null) ? { cooked_at: times.cooked_at } : {}),
      ...(leavingFridge || times.chilled_at !== (item?.chilled_at ?? null) ? { chilled_at: times.chilled_at } : {}),
      ...(times.reminder_on !== (item?.reminder_on ?? null) ? { reminder_on: times.reminder_on } : {}),
    };
    const input = {
      place_id: placeId,
      name: savedName,
      category,
      qty_type: qtyType,
      level: qtyType === 'level' ? level : null,
      count: qtyType === 'count' ? Number(count) : null,
      amount: qtyType === 'weight' ? Number(amount) : null,
      unit: qtyType === 'weight' ? unit : null,
      barcode: barcode.trim() || null,
      image_url: imageUrl,
      nutrition,
      ...(searchTerms !== null ? { search_terms: searchTerms } : {}),
      // Tillagad mat sparas som flagga, oberoende av tiderna.
      is_cooked: isCooked,
      ...timeChanges,
    };
    const dateInput = {
      expires_on: displayedDate.expiresOn || null,
      date_kind: displayedDate.expiresOn ? displayedDate.dateKind : null,
    };
    try {
      if (id) {
        let saved: Item;
        if (dateEdited || suggestedDate) {
          // RPC:n bekräftar märkningen även när bara datumets värde ändras.
          const { data, error } = await supabase.rpc('update_item_with_date_kind', {
            item_id: id,
            item_input: { ...input, ...dateInput },
          }).single();
          if (error) throw new Error(error.code === '22023' ? error.message : 'Kunde inte spara ändringarna.');
          saved = data as Item;
        } else {
          saved = await updateItem(id, input);
        }
        track('item_updated', 'manual', { qty_type: input.qty_type });
        // Blev varan slut? Fråga om den ska på inköpslistan.
        await askRestock(items, items.map((existing) => (existing.id === id ? saved : existing)));
      } else {
        await addItem({ household_id: householdId, ...input, ...dateInput });
        track('item_added', 'manual', { qty_type: input.qty_type });
        if (input.barcode) {
          // Minnet är en bonus när en vara läggs till.
          await rememberPlacement(householdId, input.barcode, selectedPlace, category).catch(() => undefined);
        }
      }
      await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      await queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
      if (productChange) await saveProductChange(productChange);
      else finishSave(placeId);
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : 'Kunde inte spara varan.');
    } finally {
      saving.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const lookup = useCallback(async (raw: string) => {
    lookupAbort.current?.abort();
    const controller = new AbortController();
    lookupAbort.current = controller;
    const version = ++lookupVersion.current;
    setUseNextTime(false);
    setBarcode(raw.trim());
    setNutrition(null);
    setLookupMessage(null);
    setLookupResult(null);
    setSearching(false);
    if (!normalizeBarcode(raw)) {
      setLookupMessage('Streckkoden ska vara 8–14 siffror.');
      return;
    }
    setLookupBusy(true);
    try {
      const householdId = householdRef.current;
      if (!householdId) throw new Error('Hushållet är inte tillgängligt.');
      const result = await lookupProduct(raw, { householdId, signal: controller.signal });
      if (version !== lookupVersion.current || !mounted.current) return;
      if (result.status === 'unknown') {
        setLookupMessage('Produkten hittades inte. Fyll i uppgifterna själv.');
        return;
      }
      if (result.status === 'error') throw new Error(result.message);
      const product = productToScanned(result.product);
      setLookupResult(result.product);
      setBarcode(product.barcode);
      setName(product.name);
      if (id) setCategory(product.category);
      setImageUrl(product.imageUrl);
      setNutrition(product.nutrition);
      setSearchTerms(product.searchTerms);
      setLookupMessage(
        `Hittade ${product.name}${product.quantity ? ` (${product.quantity})` : ''}. Fyll i datumet från förpackningen.`,
      );
    } catch (reason) {
      if (version !== lookupVersion.current || !mounted.current) return;
      setLookupMessage(reason instanceof Error ? reason.message : 'Uppslaget misslyckades.');
    } finally {
      if (version === lookupVersion.current) setLookupBusy(false);
    }
  }, [id]);

  const handleDetected = useCallback((code: string) => {
    setScanning(false);
    void lookup(code);
  }, [lookup]);

  // Samma kontroll som vid skanning på inköpslistan; okänd så länge inställningarna inte är hämtade
  const hasPreferences = Boolean(settings.allergies.length || settings.diets.length || settings.dislikes.length);
  let scannedCheck: ProductCheck | null = null;
  if (scannedProduct) {
    scannedCheck = settingsReady && !settingsError
      ? checkProduct(scannedProduct, settings)
      : { status: 'unknown', reasons: settingsError ? [settingsError] : [] };
  }

  async function remove() {
    if (!id || !window.confirm(`Ta bort ${item?.name ?? 'varan'}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteItem(id);
      track('item_removed', 'manual', item ? { qty_type: item.qty_type, name: item.name.slice(0, 60) } : undefined);
      const after = item ? restockAfterDeletion(items, item) : null;
      if (after) await askRestock(items, after).catch(() => undefined);
      if (householdId) await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      if (item) {
        const { id, created_at, updated_at, ...input } = item;
        confirm({
          text: `${item.name} borttagen`,
          undo: async () => {
            await addItem(input);
            await queryClient.invalidateQueries({ queryKey: keys.itemMemory(input.household_id) });
            await queryClient.invalidateQueries({ queryKey: keys.items(input.household_id) });
          },
        });
      }
      if (!mounted.current) return;
      navigate('/lager');
    } catch (reason) {
      if (mounted.current) setError(reason instanceof Error ? reason.message : 'Kunde inte ta bort varan.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  if (!pendingProduct && id && (householdLoading || itemsLoading)) {
    return (
      <InventoryFrame back title="Redigera vara" active="pantry">
        <BackButton />
        <div aria-busy="true">
          <SkeletonCard visible={showLoadSkeletons} lines={3} />
          <SkeletonCard visible={showLoadSkeletons} lines={4} />
        </div>
      </InventoryFrame>
    );
  }
  // Visa inte "hittades inte" när hushåll/varor fortfarande laddas eller har fel.
  if (!pendingProduct && id && !item && !householdError && !itemsError) {
    return (
      <InventoryFrame back title="Vara" active="pantry">
        <BackButton />
        <ErrorMessage>Varan kunde inte hittas.</ErrorMessage>
        <Link className="font-bold text-ink" to="/lager">Till lagret</Link>
        {restockDialog}
      </InventoryFrame>
    );
  }

  const placeOptions = places.map((place) => {
    const look = placeLook[place.name.toLocaleLowerCase('sv')] ?? { icon: 'cabinet' as IconName, color: 'var(--color-place-custom-1-soft)' };
    return { value: place.id, label: place.name, icon: <Icon name={look.icon} size={28} />, color: look.color };
  });
  const categoryOptions = categories.map((option) => ({
    value: option.value,
    label: option.label,
    icon: <Icon name={iconFor('', option.label)} />,
    color: `var(--color-cat-${option.value === 'dairy' ? 'dairy' : option.value})`,
  }));
  const categoryLabel = categories.find((option) => option.value === category)?.label ?? '';
  const numberValue = (raw: string) => Number(raw) || 0;
  const dateTip = isCooked ? null : expiryTip(category, { opened: qtyType === 'level' });

  function changeFoodType(next: 'regular' | 'cooked') {
    setFoodType(next);
    if (next === 'cooked') setSuggestedDate(null);
  }

  function changeExpiry(date: string) {
    setSuggestedDate(null);
    setExpiresOn(date);
    setDateKind(nextDateKind(date, displayedDate.expiresOn, displayedDate.dateKind));
    setDateEdited(true);
  }

  function changeDateKind(kind: DateKind | null) {
    if (suggestedDate) {
      setSuggestedDate({ ...suggestedDate, dateKind: kind });
      return;
    }
    setDateKind(kind);
    setDateEdited(true);
  }

  function applyDateTip() {
    if (!dateTip) return;
    const date = new Date();
    date.setDate(date.getDate() + dateTip.days);
    const pad = (part: number) => String(part).padStart(2, '0');
    // Behåll det manuella datumet så att det kan visas igen om förslaget tas bort.
    setSuggestedDate({
      expiresOn: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      dateKind: displayedDate.expiresOn ? displayedDate.dateKind : null,
    });
  }

  const formTitle = id ? 'Redigera vara' : 'Ny vara';
  const scanDisabled = lookupBusy || busy || Boolean(pendingProduct);
  const formHero = sheet ? (
    <header className="flex items-center justify-between gap-3">
      <h1 className="sk-title-2">{formTitle}</h1>
      <div className="flex gap-2">
        <button type="button" className="sk-round min-h-14 min-w-12" aria-label="Skanna streckkod" disabled={scanDisabled} onClick={() => setScanning(true)}>
          <Icon name="barcode" />
        </button>
        <button type="button" className="sk-round min-h-14 min-w-12" aria-label="Stäng" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
    </header>
  ) : (
        <header className="sk-form-head pb-6 pt-8">
          <BackButton className="sk-back-button--inline" />
          <h1>{formTitle}</h1>
          <button type="button" className="sk-round min-h-14 min-w-12" aria-label="Skanna streckkod" disabled={scanDisabled} onClick={() => setScanning(true)}>
            <Icon name="barcode" />
          </button>
        </header>
  );

  if (pendingProduct) {
    return (
      <FormFrame sheet={sheet} title={formTitle} hero={formHero}>
        <ErrorMessage>Lagerposten är sparad. Produktnamnet för nästa gång kunde inte sparas.</ErrorMessage>
        <Button autoFocus variant="large" disabled={busy} onClick={() => void retryProductChange()}>
          {busy ? 'Sparar produktnamnet…' : 'Försök spara produktnamnet igen'}
        </Button>
      </FormFrame>
    );
  }

  return (
    <FormFrame sheet={sheet} title={formTitle} hero={formHero}>
      {restockDialog}
      {scanning && <BarcodeScanner onDetected={handleDetected} onClose={() => setScanning(false)} />}
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      <form className="flex flex-col gap-6 [&_button]:min-h-14! [&_button]:min-w-12" onSubmit={(event) => void submit(event)}>
        <section>
          <span className="sk-field-label">Vad vill du lägga till?</span>
          <SegmentedControl
            label="Typ av vara"
            value={isCooked ? 'cooked' : 'regular'}
            onChange={changeFoodType}
            options={[
              { value: 'regular', label: 'Vanlig vara' },
              { value: 'cooked', label: 'Tillagad mat' },
            ]}
          />
        </section>
        <label className="sk-input sk-input--big">
          <Icon name={iconFor(name, categoryLabel)} size={32} />
          <input
            required
            type={id ? undefined : 'search'}
            autoComplete="off"
            autoFocus={!id && !sheet}
            aria-label="Namn"
            placeholder={isCooked ? 'Vad har du lagat?' : 'Sök tidigare vara eller skriv ett namn'}
            value={name}
            onChange={(event) => { cancelLookup(); setName(event.target.value); setSearching(true); }}
          />
        </label>
        {!id && searching && (
          <ItemMemorySuggestions memory={memory} name={name} onSelect={(selected) => {
            setName(selected);
            setSearching(false);
          }} />
        )}
        {productBarcode && (
          <div>
            <label className="flex min-h-12 items-center gap-3 font-bold">
              <input
                type="checkbox"
                className="h-5 w-5 accent-ink"
                aria-describedby={nextTimeDescription}
                checked={useNextTime}
                disabled={busy || lookupBusy}
                onChange={(event) => setUseNextTime(event.target.checked)}
              />
              Använd även nästa gång
            </label>
            <p id={nextTimeDescription} className="sk-small">Hushållet använder namnet nästa gång streckkoden skannas. Andra lagerposter behåller sina namn.</p>
          </div>
        )}
        {lookupMessage && <p className="sk-small" role="status">{lookupMessage}</p>}
        {scannedCheck && <PreferenceFeedback check={scannedCheck} hasPreferences={hasPreferences || !settingsReady} />}
        <AddSheet
          expiresOn={displayedDate.expiresOn}
          dateKind={displayedDate.dateKind}
          onExpiry={changeExpiry}
          onDateKind={changeDateKind}
          quantity={
            <section
              className="flex flex-col gap-3"
              onChangeCapture={(event) => {
                // Stepper skickar bara numeriska värden medan användaren skriver.
                if (!(event.target instanceof HTMLInputElement) || event.target.value !== '') return;
                if (qtyType === 'count') setCount('');
                if (qtyType === 'weight') setAmount('');
              }}
            >
              <span className="sk-field-label">Hur mycket?</span>
              <SegmentedControl
                label="Mängdtyp"
                value={qtyType}
                onChange={setQtyType}
                options={[
                  { value: 'level', label: 'Nivå' },
                  { value: 'count', label: 'Antal' },
                  { value: 'weight', label: 'Vikt' },
                ]}
              />
              {qtyType === 'level' && <LevelPicker level={level} onChange={setLevel} />}
              {qtyType === 'count' && <Stepper label="Antal" value={numberValue(count)} min={0} onChange={(next) => setCount(String(next))} unit="st" />}
              {qtyType === 'weight' && (
                <>
                  <Stepper label="Mängd" value={numberValue(amount)} min={0} step={unit === 'g' ? 50 : 100} onChange={(next) => setAmount(String(next))} unit={unit} />
                  <SegmentedControl label="Enhet" value={unit} onChange={setUnit} options={[{ value: 'g', label: 'Gram' }, { value: 'ml', label: 'Milliliter' }]} />
                </>
              )}
            </section>
          }
          placement={<>
            <section>
              <span className="sk-field-label">Var ska den ligga?</span>
              {placesPending ? (
                <div className="sk-tiles" aria-busy="true">
                  {[0, 1, 2, 3].map((index) => <Skeleton key={index} visible={showPlaceSkeletons} height={64} />)}
                </div>
              ) : places.length ? (
                <ChoiceTiles label="Plats" options={placeOptions} value={placeId} onChange={setPlaceId} />
              ) : placesError || householdError ? null : (
                <p className="sk-small">Skapa en plats först.</p>
              )}
            </section>
            {isCooked && (
              <ItemTimeFields
                times={times}
                placeKind={placeKind}
                itemName={name}
                returningToFridge={Boolean(item && placeKind === 'fridge' && savedPlaceKind !== 'fridge')}
                onChange={(change) => setTimeDraft((current) => ({ ...current, ...change }))}
              />
            )}
            <section>
              <span className="sk-field-label">
                Kategori {guessed && <span className="sk-pill sk-pill--ai"><Icon name="sparkle" size={14} /> Gissad</span>}
              </span>
              <Chips scroll label="Kategori" options={categoryOptions} value={category} onChange={setCategory} />
            </section>
          </>}
        >
          {dateTip && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="sk-small">Förslag på datum om {dateTip.days} {dateTip.days === 1 ? 'dag' : 'dagar'} ({dateTip.note})</p>
              <Button variant="secondary" className="min-h-14! min-w-12 px-3 text-sm" onClick={applyDateTip}>Använd</Button>
            </div>
          )}
        </AddSheet>
        <section className="flex flex-col gap-3">
          <span className="sk-field-label">Streckkod (valfritt)</span>
          <label className="sk-input">
            <Icon name="barcode" />
            <input aria-label="Streckkod" value={barcode} onChange={(event) => { invalidateScan(); setUseNextTime(false); setBarcode(event.target.value); }} inputMode="numeric" />
          </label>
          <Button variant="secondary" disabled={busy || lookupBusy || !barcode.trim()} onClick={() => void lookup(barcode)}>
            {lookupBusy ? 'Söker…' : 'Slå upp'}
          </Button>
        </section>
        {imageUrl && (
          <button type="button" aria-label="Förstora bilden" className="w-fit rounded-lg" onClick={() => setImageZoom(true)}>
            <FadeImg src={imageUrl} alt="" className="h-24 w-24 rounded-lg object-contain" />
          </button>
        )}
        {imageUrl && imageZoom && (
          <div
            ref={zoomRef}
            role="dialog"
            aria-modal="true"
            aria-label="Förstorad bild"
            tabIndex={-1}
            className="fixed inset-0 z-30 flex items-center justify-center bg-ink/80 p-5"
            onClick={() => setImageZoom(false)}
          >
            <FadeImg src={imageUrl} alt="" className="max-h-full max-w-full rounded-lg bg-surface object-contain" />
          </div>
        )}
        {nutrition && <NutritionPanel nutrition={nutrition} />}
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <Button type="submit" variant="large" disabled={busy || lookupBusy || placesPending || !placeId || !places.length}>
          {busy ? 'Sparar…' : 'Spara vara'}
        </Button>
      </form>
      {id && (
        <Button variant="secondary" disabled={busy} onClick={() => void remove()}>
          {qtyType === 'level' ? 'Slut – ta bort vara' : 'Ta bort vara'}
        </Button>
      )}
    </FormFrame>
  );
}
