import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/Button';
import { Stepper } from '../../../components/Choice/Choice';
import { displayLevel, getLevelLabel, levelChoices, type LevelChoice } from '../../../lib/levels';
import { getPlaceLook } from '../../../lib/placeLook';
import { keys } from '../../../lib/queryKeys';
import { track } from '../../../lib/track';
import { useHousehold } from '../../auth/useHousehold';
import { restockAfterDeletion } from '../../shopping/match';
import { useRestockPrompt } from '../../shopping/RestockPrompt';
import { deleteItem, updateItem } from '../api';
import { isAvailable } from '../availability';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { useItems, usePlaces } from '../hooks';
import { dateKindLabel, type Item, type Place } from '../types';

type Results = { stämde: number; ändrades: number; saknades: number };
type Review = {
  place: Place;
  queue: Item[];
  reviewed: number;
  results: Results;
};

function ItemReview({
  item,
  busy,
  onConfirm,
  onLevelChange,
  onCountChange,
  onDelete,
}: {
  item: Item;
  busy: boolean;
  onConfirm: () => void;
  onLevelChange: (level: LevelChoice) => void;
  onCountChange: (count: number) => void;
  onDelete: () => void;
}) {
  const [count, setCount] = useState(item.count ?? 0);
  const countChanged = item.qty_type === 'count' && count !== (item.count ?? 0);
  const level = displayLevel(item.level ?? 0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <article className="sk-section flex flex-col gap-4">
      <h3 ref={heading} tabIndex={-1} className="sk-title-2">{item.name}</h3>
      {item.expires_on && (
        <p className="sk-small">{dateKindLabel(item.date_kind)} <time dateTime={item.expires_on}>{item.expires_on}</time></p>
      )}
      {item.qty_type === 'weight' && item.amount !== null && <p>{item.amount.toLocaleString('sv-SE')} {item.unit}</p>}
      <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3">
        <Button onClick={onConfirm} disabled={countChanged}>Stämmer</Button>
        {item.qty_type === 'level' && (
          <div className="sk-segctl sk-inventory-level" role="group" aria-label="Nivå">
            {levelChoices.map((choice) => (
              <Button
                key={choice}
                variant="secondary"
                className={level === choice ? 'on' : ''}
                aria-pressed={level === choice}
                disabled={level === choice}
                onClick={() => onLevelChange(choice)}
              >
                {getLevelLabel(choice)}
              </Button>
            ))}
          </div>
        )}
        {item.qty_type === 'count' && (
          <>
            <Stepper label="Antal" value={count} min={1} max={1000} unit="st" onChange={setCount} />
            <Button variant="secondary" disabled={!countChanged} onClick={() => onCountChange(count)}>Spara antal</Button>
          </>
        )}
        <Button variant="secondary" onClick={onDelete}>Finns inte</Button>
      </fieldset>
    </article>
  );
}

export function Inventory() {
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { places, loading: placesLoading, error: placesError } = usePlaces(householdId);
  const { items, loading: itemsLoading, error: itemsLoadError } = useItems(householdId);
  const { askRestock, dialog } = useRestockPrompt(householdId);
  const queryClient = useQueryClient();
  const [review, setReview] = useState<Review | null>(null);
  const [completed, setCompleted] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const saving = useRef(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const pending = householdLoading || placesLoading || itemsLoading;
  const selectionError = householdError ?? placesError ?? itemsLoadError;
  const availableItems = items.filter(isAvailable);
  const choices = places
    .filter(({ id }) => !completed.includes(id))
    .map((place) => ({ place, rows: availableItems.filter((item) => item.place_id === place.id) }))
    .filter(({ rows }) => rows.length > 0);
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const remaining = review?.queue
    .map((queued) => itemsById.get(queued.id) ?? queued)
    .filter(isAvailable) ?? [];
  const [item] = remaining;
  const finished = review !== null && !item;
  const total = (review?.reviewed ?? 0) + remaining.length;

  useEffect(() => {
    if (finished || (!review && completed.length > 0)) stepHeading.current?.focus();
  }, [completed.length, finished, review]);

  function start(place: Place, rows: Item[]) {
    // Behåll ordningen när lagret hämtas om efter en ändring.
    const queue = [...rows].sort((a, b) => (a.expires_on ?? '9999-12-31').localeCompare(b.expires_on ?? '9999-12-31'));
    setActionError(null);
    setReview({ place, queue, reviewed: 0, results: { stämde: 0, ändrades: 0, saknades: 0 } });
  }

  async function answer(result: keyof Results, save?: () => Promise<void>) {
    if (!review || !item || saving.current) return;
    saving.current = true;
    setActionError(null);
    if (save) setBusy(true);
    try {
      if (save) await save();
      const results = { ...review.results, [result]: review.results[result] + 1 };
      const reviewed = review.reviewed + 1;
      const queue = remaining.slice(1);
      setReview({ ...review, queue, reviewed, results });
      if (queue.length === 0) {
        setCompleted((ids) => [...ids, review.place.id]);
        track('inventory_count', 'inventory', { plats: review.place.name, ...results });
      }
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Kunde inte spara ändringen.');
    } finally {
      saving.current = false;
      if (save) setBusy(false);
    }
  }

  async function saveQuantity(item: Item, quantity: { level: LevelChoice } | { count: number }) {
    const saved = await updateItem(item.id, quantity);
    await syncItems((rows) => rows.map((row) => row.id === item.id ? saved : row));
  }

  async function removeItem(item: Item) {
    const before = queryClient.getQueryData<Item[]>(keys.items(householdId ?? '')) ?? items;
    await deleteItem(item.id);
    await syncItems((rows) => rows.filter(({ id }) => id !== item.id));
    const after = restockAfterDeletion(before, item);
    if (after) await askRestock(before, after).catch(() => undefined);
  }

  async function syncItems(update: (rows: Item[]) => Item[]) {
    if (!householdId) return;
    const queryKey = keys.items(householdId);
    // Nästa vara och Hem ska kunna använda ändringen direkt medan lagret hämtas om.
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData<Item[]>(queryKey, (rows) => rows && update(rows));
    void queryClient.invalidateQueries({ queryKey });
    void queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
  }

  return (
    <InventoryFrame
      title="Inventera"
      active="pantry"
      hero={(
        <header className="sk-form-head sk-item-head sk-page-head">
          <h1>Inventera</h1>
          <Link className="sk-soon-link mr-10" to="/">{finished ? 'Till Hem' : 'Avbryt'}</Link>
        </header>
      )}
    >
      {dialog}
      {!review ? (
        <section className="flex flex-col gap-4" aria-labelledby="inventory-places">
          <h2 ref={stepHeading} tabIndex={-1} className="sk-title-2" id="inventory-places">Välj plats</h2>
          {pending ? <p aria-busy="true" className="sk-small">Hämtar platser och varor…</p>
            : selectionError ? <ErrorMessage>{selectionError}</ErrorMessage>
            : choices.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {choices.map(({ place, rows }) => (
                  <button
                    key={place.id}
                    type="button"
                    className="flex min-h-14 cursor-pointer flex-col gap-1 border-t-4 py-3 text-left"
                    style={{ borderColor: getPlaceLook(place.name).color }}
                    onClick={() => start(place, rows)}
                  >
                    <span className="sk-title-3">{place.name}</span>
                    <span className="sk-small">{rows.length} {rows.length === 1 ? 'vara' : 'varor'}</span>
                  </button>
                ))}
              </div>
            ) : <EmptyMessage>Det finns inga platser kvar att inventera.</EmptyMessage>}
        </section>
      ) : (
        <section className="flex flex-col gap-2" aria-labelledby="inventory-place">
          <h2 ref={stepHeading} tabIndex={-1} className="sk-title-2" id="inventory-place">
            {finished ? `Klart för ${review.place.name}` : review.place.name}
          </h2>
          <p role="status" className="sk-small">{remaining.length} kvar av {total}</p>
          <div
            className="h-1 bg-border"
            role="progressbar"
            aria-label="Inventeringens framsteg"
            aria-valuenow={review.reviewed}
            aria-valuemax={total}
          >
            <div
              className="h-full"
              style={{
                backgroundColor: getPlaceLook(review.place.name).color,
                width: `${total ? 100 * review.reviewed / total : 100}%`,
              }}
            />
          </div>
          {actionError && <ErrorMessage>{actionError}</ErrorMessage>}
          {item ? (
            <ItemReview
              key={item.id}
              item={item}
              busy={busy}
              onConfirm={() => void answer('stämde')}
              onLevelChange={(level) => void answer('ändrades', () => saveQuantity(item, { level }))}
              onCountChange={(count) => void answer('ändrades', () => saveQuantity(item, { count }))}
              onDelete={() => void answer('saknades', () => removeItem(item))}
            />
          ) : (
            <div className="sk-section flex flex-col gap-4">
              <ul>
                <li>{review.results.stämde} stämde</li>
                <li>{review.results.ändrades} ändrades</li>
                <li>{review.results.saknades} saknades</li>
              </ul>
              {choices.length > 0 && <Button onClick={() => setReview(null)}>Nästa plats</Button>}
            </div>
          )}
        </section>
      )}
    </InventoryFrame>
  );
}
