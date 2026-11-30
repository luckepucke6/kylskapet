import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { LevelIndicator } from '../../../components/LevelIndicator';
import { useHousehold } from '../../auth/useHousehold';
import { addItem, deleteItem, updateItem } from '../api';
import { ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { useItems, usePlaces } from '../hooks';
import type { ItemCategory, QtyType } from '../types';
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
  const item = items.find((candidate) => candidate.id === id);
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
    };
    try {
      if (id) await updateItem(id, input);
      else await addItem({ household_id: householdId, ...input });
      navigate(`/plats/${placeId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte spara varan.');
    } finally {
      setBusy(false);
    }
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

  return (
    <InventoryFrame title={id ? 'Redigera vara' : 'Ny vara'} active="pantry">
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
            className="min-h-14 rounded-lg border border-border bg-surface px-4 text-ink"
          />
        </label>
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
