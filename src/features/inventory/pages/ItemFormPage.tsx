import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BarcodeScanner } from '../../../components/BarcodeScanner/BarcodeScanner';
import { Button } from '../../../components/Button';
import { lookupBarcode, normalizeBarcode, type ScannedProduct } from '../openfoodfacts';
import { ChoiceTiles, Chips, ExpiryPicker, LevelPicker, SegmentedControl, Stepper } from '../../../components/Choice';
import { Icon, iconFor, type IconName } from '../../../icons';
import { useHousehold } from '../../auth/useHousehold';
import { useRestockPrompt } from '../../shopping/RestockPrompt';
import { useSettings } from '../../settings/hooks';
import { checkProduct, type ProductCheck } from '../../shopping/preferences';
import { PreferenceFeedback } from '../../shopping/PreferenceFeedback';
import { addItem, deleteItem, updateItem } from '../api';
import { ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { NutritionPanel } from '../components/NutritionPanel';
import { useItems, usePlaces } from '../hooks';
import { expiryTip } from '../expiryTips';
import type { ItemCategory, Nutrition, QtyType } from '../types';
import type { Level } from '../../../lib/levels';

const categories: { value: ItemCategory; label: string }[] = [
  { value: 'dairy', label: 'Mejeri' },
  { value: 'meat', label: 'Kött & fisk' },
  { value: 'produce', label: 'Frukt & grönt' },
  { value: 'dry', label: 'Torrvaror' },
  { value: 'spice', label: 'Kryddor & såser' },
  { value: 'frozen', label: 'Fryst' },
  { value: 'bread', label: 'Bröd & bakat' },
  { value: 'drink', label: 'Dryck' },
  { value: 'other', label: 'Övrigt' },
];

const placeLook: Record<string, { icon: IconName; color: string }> = {
  kyl: { icon: 'fridge', color: 'var(--color-place-fridge-soft)' },
  frys: { icon: 'freezer', color: 'var(--color-place-freezer-soft)' },
  skafferi: { icon: 'pantry', color: 'var(--color-place-pantry-soft)' },
  kryddhylla: { icon: 'spice', color: 'var(--color-place-spice-soft)' },
  kryddor: { icon: 'spice', color: 'var(--color-place-spice-soft)' },
  fruktskål: { icon: 'fruitbowl', color: 'var(--color-place-fruit-soft)' },
};

export function ItemFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { householdId, loading: householdLoading } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading } = useItems(householdId);
  const { settings, ready: settingsReady, error: settingsError } = useSettings(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const item = items.find((candidate) => candidate.id === id);
  // Håller reda på om sidan fortfarande är monterad (så vi inte navigerar efter unmount).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [imageZoom, setImageZoom] = useState(false);
  const [name, setName] = useState(() => (location.state as { name?: string } | null)?.name ?? '');
  const [placeId, setPlaceId] = useState('');
  const [category, setCategory] = useState<ItemCategory>('other');
  const [qtyType, setQtyType] = useState<QtyType>('level');
  const [level, setLevel] = useState<Level>(4);
  const [count, setCount] = useState('1');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState<'g' | 'ml'>('g');
  const [expiresOn, setExpiresOn] = useState('');
  const [barcode, setBarcode] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [nutrition, setNutrition] = useState<Nutrition | null>(null);
  const [searchTerms, setSearchTerms] = useState<string[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMessage, setLookupMessage] = useState<string | null>(null);
  // Senast uppslagna produkt; kontrollen mot preferenser räknas vid rendering så den följer inställningarna
  const [scannedProduct, setScannedProduct] = useState<ScannedProduct | null>(null);
  const [guessed, setGuessed] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id && item && !initialized) {
      setName(item.name);
      setPlaceId(item.place_id);
      setCategory(item.category);
      setQtyType(item.qty_type);
      setLevel(item.level ?? 4);
      setCount(String(item.count ?? 1));
      setAmount(item.amount == null ? '' : String(item.amount));
      setUnit(item.unit ?? 'g');
      setExpiresOn(item.expires_on ?? '');
      setBarcode(item.barcode ?? '');
      setImageUrl(item.image_url ?? null);
      setNutrition(item.nutrition ?? null);
      setInitialized(true);
    } else if (!id && !placeId && places.length) {
      setPlaceId(places[0].id);
    }
  }, [id, item, initialized, placeId, places]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!householdId || !placeId) {
      setError('Välj en plats för varan.');
      return;
    }
    setBusy(true);
    setError(null);
    const input = {
      place_id: placeId,
      name: name.trim(),
      category,
      qty_type: qtyType,
      level: qtyType === 'level' ? level : null,
      count: qtyType === 'count' ? Number(count) : null,
      amount: qtyType === 'weight' ? Number(amount) : null,
      unit: qtyType === 'weight' ? unit : null,
      expires_on: expiresOn || null,
      barcode: barcode.trim() || null,
      image_url: imageUrl,
      nutrition,
      ...(searchTerms !== null ? { search_terms: searchTerms } : {}),
    };
    try {
      if (id) {
        const saved = await updateItem(id, input);
        // Blev varan slut? Fråga om den ska på inköpslistan.
        await askRestock(items, items.map((existing) => (existing.id === id ? saved : existing)));
      } else await addItem({ household_id: householdId, ...input });
      if (!mounted.current) return;
      navigate(`/plats/${placeId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte spara varan.');
    } finally {
      setBusy(false);
    }
  }

  // Versionsvakt: bara det senaste uppslaget får skriva till formuläret
  const lookupVersion = useRef(0);
  const lookupAbort = useRef<AbortController | null>(null);

  // Manuell ändring av namn/streckkod gör att skannad produktdata inte längre gäller
  function invalidateScan() {
    lookupVersion.current += 1;
    lookupAbort.current?.abort();
    lookupAbort.current = null;
    setLookupBusy(false);
    setScannedProduct(null);
  }

  async function lookup(raw: string) {
    lookupAbort.current?.abort();
    const controller = new AbortController();
    lookupAbort.current = controller;
    const version = ++lookupVersion.current;
    setBarcode(raw.trim());
    setNutrition(null);
    setLookupMessage(null);
    setScannedProduct(null);
    if (!normalizeBarcode(raw)) {
      setLookupMessage('Streckkoden ska vara 8–14 siffror.');
      return;
    }
    setLookupBusy(true);
    try {
      const product = await lookupBarcode(raw, controller.signal);
      if (version !== lookupVersion.current || !mounted.current) return;
      if (!product) {
        setLookupMessage('Produkten hittades inte. Fyll i uppgifterna själv.');
        return;
      }
      setScannedProduct(product);
      setBarcode(product.barcode);
      setName(product.name);
      setCategory(product.category);
      setImageUrl(product.imageUrl);
      setNutrition(product.nutrition);
      setSearchTerms(product.searchTerms);
      setLookupMessage(
        `Hittade: ${product.name}${product.quantity ? ` (${product.quantity})` : ''}. Fyll i bäst före-datum själv.`,
      );
      setGuessed(true);
    } catch (reason) {
      if (version !== lookupVersion.current || !mounted.current) return;
      setLookupMessage(reason instanceof Error ? reason.message : 'Uppslaget misslyckades.');
    } finally {
      if (version === lookupVersion.current) setLookupBusy(false);
    }
  }

  const handleDetected = useCallback((code: string) => {
    setScanning(false);
    void lookup(code);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Samma kontroll som vid skanning på inköpslistan; okänd så länge inställningarna inte är hämtade
  const hasPreferences = Boolean(settings.allergies.length || settings.diets.length || settings.dislikes.length);
  let scannedCheck: ProductCheck | null = null;
  if (scannedProduct) {
    scannedCheck = settingsReady && !settingsError
      ? checkProduct(scannedProduct, settings)
      : { status: 'unknown', reasons: [settingsError ?? 'Laddar preferenser…'] };
  }

  async function remove() {
    if (!id || !window.confirm(`Ta bort ${item?.name ?? 'varan'}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteItem(id);
      navigate('/lager');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte ta bort varan.');
    } finally {
      setBusy(false);
    }
  }

  if (id && (householdLoading || itemsLoading)) {
    return <InventoryFrame title="Vara" active="pantry"><p className="sk-small">Hämtar varan…</p></InventoryFrame>;
  }
  if (id && !item) {
    return (
      <InventoryFrame title="Vara" active="pantry">
        <ErrorMessage>Varan kunde inte hittas.</ErrorMessage>
        <Link className="font-bold text-ink" to="/lager">Till lagret</Link>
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
  const bestBeforeTip = expiryTip(category, { opened: qtyType === 'level' });
  const applyBestBeforeTip = () => {
    if (!bestBeforeTip) return;
    const date = new Date();
    date.setDate(date.getDate() + bestBeforeTip.days);
    const pad = (part: number) => String(part).padStart(2, '0');
    setExpiresOn(`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`);
  };

  return (
    <InventoryFrame
      title={id ? 'Redigera vara' : 'Ny vara'}
      active="pantry"
      hero={
        <header className="sk-form-head pb-6 pt-8">
          <button type="button" className="sk-round" aria-label="Stäng" onClick={() => navigate(-1)}>
            <Icon name="close" />
          </button>
          <h1>{id ? 'Redigera vara' : 'Ny vara'}</h1>
          <button type="button" className="sk-round" aria-label="Skanna streckkod" disabled={lookupBusy} onClick={() => setScanning(true)}>
            <Icon name="barcode" />
          </button>
        </header>
      }
    >
      {restockDialog}
      {scanning && <BarcodeScanner onDetected={handleDetected} onClose={() => setScanning(false)} />}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <form className="flex flex-col gap-6" onSubmit={(event) => void submit(event)}>
        <label className="sk-input sk-input--big">
          <Icon name={iconFor(name, categoryLabel)} size={32} />
          <input
            required
            autoFocus={!id}
            aria-label="Namn"
            placeholder="Vad har du köpt?"
            value={name}
            onChange={(event) => { invalidateScan(); setLookupMessage(null); setName(event.target.value); }}
          />
        </label>
        {lookupMessage && <p className="sk-small" role="status">{lookupMessage}</p>}
        {scannedCheck && <PreferenceFeedback check={scannedCheck} hasPreferences={hasPreferences || !settingsReady} />}
        <section>
          <span className="sk-field-label">Var ska den ligga?</span>
          {places.length ? (
            <ChoiceTiles label="Plats" options={placeOptions} value={placeId} onChange={setPlaceId} />
          ) : (
            <p className="sk-small">{placesLoading ? 'Hämtar platser…' : 'Skapa en plats först.'}</p>
          )}
        </section>
        <section>
          <span className="sk-field-label">
            Kategori {guessed && <span className="sk-pill sk-pill--ai"><Icon name="sparkle" size={14} /> Gissad</span>}
          </span>
          <Chips scroll label="Kategori" options={categoryOptions} value={category} onChange={(next) => { setCategory(next); setGuessed(false); }} />
        </section>
        <section className="flex flex-col gap-3">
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
        <section>
          <span className="sk-field-label">Bäst före</span>
          <ExpiryPicker value={expiresOn} onChange={setExpiresOn} />
          {bestBeforeTip && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <p className="sk-small">Förslag: {bestBeforeTip.days} dagar ({bestBeforeTip.note})</p>
              <Button variant="secondary" className="min-h-10 px-3 text-sm" onClick={applyBestBeforeTip}>Använd</Button>
            </div>
          )}
        </section>
        <section className="flex flex-col gap-3">
          <span className="sk-field-label">Streckkod (valfritt)</span>
          <label className="sk-input">
            <Icon name="barcode" />
            <input aria-label="Streckkod" value={barcode} onChange={(event) => { invalidateScan(); setLookupMessage(null); setBarcode(event.target.value); }} inputMode="numeric" />
          </label>
          <Button variant="secondary" disabled={lookupBusy || !barcode.trim()} onClick={() => void lookup(barcode)}>
            {lookupBusy ? 'Söker…' : 'Slå upp'}
          </Button>
        </section>
        {imageUrl && (
          <button type="button" aria-label="Förstora bilden" className="w-fit rounded-lg" onClick={() => setImageZoom(true)}>
            <img src={imageUrl} alt="" className="h-24 w-24 rounded-lg object-contain" />
          </button>
        )}
        {imageUrl && imageZoom && (
          <div
            role="dialog"
            aria-label="Förstorad bild"
            className="fixed inset-0 z-30 flex items-center justify-center bg-ink/80 p-5"
            onClick={() => setImageZoom(false)}
          >
            <img src={imageUrl} alt="" className="max-h-full max-w-full rounded-lg bg-surface object-contain" />
          </div>
        )}
        {nutrition && <NutritionPanel nutrition={nutrition} />}
        <Button type="submit" variant="large" disabled={busy || placesLoading || !places.length}>
          {busy ? 'Sparar…' : 'Spara vara'}
        </Button>
      </form>
      {id && (
        <Button variant="secondary" disabled={busy} onClick={() => void remove()}>
          Ta bort vara
        </Button>
      )}
    </InventoryFrame>
  );
}
