import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BarcodeScanner } from '../../../components/BarcodeScanner/BarcodeScanner';
import { Button } from '../../../components/Button';
import { lookupBarcode, normalizeBarcode } from '../openfoodfacts';
import { LevelIndicator } from '../../../components/LevelIndicator';
import { useHousehold } from '../../auth/useHousehold';
import { useRestockPrompt } from '../../shopping/RestockPrompt';
import { addItem, deleteItem, updateItem } from '../api';
import { ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { NutritionPanel } from '../components/NutritionPanel';
import { useItems, usePlaces } from '../hooks';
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

export function ItemFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { householdId, loading: householdLoading } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading } = useItems(householdId);
  const { askRestock, dialog: restockDialog } = useRestockPrompt(householdId);
  const item = items.find((candidate) => candidate.id === id);
  // Håller reda på om sidan fortfarande är monterad (så vi inte navigerar efter unmount).
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [imageZoom, setImageZoom] = useState(false);
  const [name, setName] = useState('');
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
  const expiresRef = useRef<HTMLInputElement>(null);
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

  async function lookup(raw: string) {
    setBarcode(raw.trim());
    setNutrition(null);
    setLookupMessage(null);
    if (!normalizeBarcode(raw)) {
      setLookupMessage('Streckkoden ska vara 8–14 siffror.');
      return;
    }
    setLookupBusy(true);
    try {
      const product = await lookupBarcode(raw);
      if (!product) {
        setLookupMessage('Produkten hittades inte. Fyll i uppgifterna själv.');
        return;
      }
      setBarcode(product.barcode);
      setName(product.name);
      setCategory(product.category);
      setImageUrl(product.imageUrl);
      setNutrition(product.nutrition);
      setSearchTerms(product.searchTerms);
      setLookupMessage(
        `Hittade: ${product.name}${product.quantity ? ` (${product.quantity})` : ''}. Fyll i bäst före-datum själv.`,
      );
      expiresRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      expiresRef.current?.focus({ preventScroll: true });
    } catch (reason) {
      setLookupMessage(reason instanceof Error ? reason.message : 'Uppslaget misslyckades.');
    } finally {
      setLookupBusy(false);
    }
  }

  const handleDetected = useCallback((code: string) => {
    setScanning(false);
    void lookup(code);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  return (
    <InventoryFrame title={id ? 'Redigera vara' : 'Ny vara'} active="pantry">
      {restockDialog}
      {scanning && <BarcodeScanner onDetected={handleDetected} onClose={() => setScanning(false)} />}
      {placesError && <ErrorMessage>{placesError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <form className="flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
        <label className="flex flex-col gap-2 font-bold">
          Namn
          <input
            required
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-bold">
          Plats
          <select
            required
            value={placeId}
            onChange={(event) => setPlaceId(event.target.value)}
            disabled={placesLoading || !places.length}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            {places.map((place) => <option key={place.id} value={place.id}>{place.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-2 font-bold">
          Kategori
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value as ItemCategory)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            {categories.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-2 font-bold">
          Mängdtyp
          <select
            value={qtyType}
            onChange={(event) => setQtyType(event.target.value as QtyType)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          >
            <option value="level">Nivå</option>
            <option value="count">Antal</option>
            <option value="weight">Vikt / volym</option>
          </select>
        </label>
        {qtyType === 'level' && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-bold">Nivå</legend>
            <LevelIndicator level={level} onLevelChange={setLevel} large />
          </fieldset>
        )}
        {qtyType === 'count' && (
          <label className="flex flex-col gap-2 font-bold">
            Antal
            <input
              type="number"
              min="0"
              step="1"
              required
              value={count}
              onChange={(event) => setCount(event.target.value)}
              className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
            />
          </label>
        )}
        {qtyType === 'weight' && (
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <label className="flex flex-col gap-2 font-bold">
              Mängd
              <input
                type="number"
                min="0"
                step="any"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
              />
            </label>
            <label className="flex flex-col gap-2 font-bold">
              Enhet
              <select
                value={unit}
                onChange={(event) => setUnit(event.target.value as 'g' | 'ml')}
                className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
              >
                <option value="g">g</option>
                <option value="ml">ml</option>
              </select>
            </label>
          </div>
        )}
        <label className="flex flex-col gap-2 font-bold">
          Bäst före (valfritt)
          <input
            ref={expiresRef}
            type="date"
            value={expiresOn}
            onChange={(event) => setExpiresOn(event.target.value)}
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-bold">
          Streckkod (valfritt)
          <input
            value={barcode}
            onChange={(event) => setBarcode(event.target.value)}
            inputMode="numeric"
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
        <div className="flex gap-3">
          <Button variant="secondary" disabled={lookupBusy} onClick={() => setScanning(true)}>
            Skanna streckkod
          </Button>
          <Button variant="secondary" disabled={lookupBusy || !barcode.trim()} onClick={() => void lookup(barcode)}>
            {lookupBusy ? 'Söker…' : 'Slå upp'}
          </Button>
        </div>
        {lookupMessage && <p className="sk-small" role="status">{lookupMessage}</p>}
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
