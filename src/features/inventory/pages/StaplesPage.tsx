import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BackButton } from '../../../components/BackButton/BackButton';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useDelayedFlag } from '../../../components/Skeleton/useDelayedFlag';
import { Icon } from '../../../icons';
import { getLevelLabel, type Level } from '../../../lib/levels';
import { keys } from '../../../lib/queryKeys';
import { useHousehold } from '../../auth/useHousehold';
import { addStaple, deleteStaple } from '../api';
import { isAvailable } from '../availability';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { useItems, useStaples } from '../hooks';
import { isGroupLow, namesMatch } from '../../shopping/match';
import type { Item } from '../types';

function stockSummary(items: Item[], stapleName: string): string {
  const matchingItems = items.filter((item) => namesMatch(stapleName, item.name) && isAvailable(item));
  if (!matchingItems.length) return 'Inget i lager';

  // Summera bara samma mängdtyp och, för vikt, samma enhet.
  const groups = new Map<string, Item[]>();
  for (const item of matchingItems) {
    const unit = item.qty_type === 'weight' ? item.unit ?? '' : '';
    const key = `${item.qty_type}:${unit}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  return [...groups.values()].map((group) => {
    const first = group[0];
    if (first.qty_type === 'level') {
      const total = group.reduce((sum, item) => sum + (item.level ?? 0), 0);
      return `Finns: ${getLevelLabel(Math.min(4, total) as Level)}`;
    }
    if (first.qty_type === 'count') {
      return `${group.reduce((sum, item) => sum + (item.count ?? 0), 0)} st`;
    }
    const amount = group.reduce((sum, item) => sum + (item.amount ?? 0), 0);
    return `${amount} ${first.unit ?? ''}`.trim();
  }).join(', ');
}

export function StaplesPage() {
  const queryClient = useQueryClient();
  const { householdId, loading: householdLoading, error: householdError } = useHousehold();
  const { staples, loading, error: loadError } = useStaples(householdId);
  const { items, loading: itemsLoading, error: itemsError } = useItems(householdId);
  const itemsPending = householdLoading || itemsLoading;
  const staplesPending = householdLoading || loading;
  const showItemsSkeletons = useDelayedFlag(itemsPending);
  const showStaplesSkeletons = useDelayedFlag(staplesPending);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [addingName, setAddingName] = useState<string | null>(null);

  async function add(nameToAdd: string) {
    if (!householdId || !nameToAdd.trim() || addingName) return;
    setError(null);
    setAddingName(nameToAdd);
    try {
      await addStaple(householdId, nameToAdd.trim());
      await queryClient.invalidateQueries({ queryKey: keys.staples(householdId) });
      if (nameToAdd === name) setName('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte lägga till grundvaran.');
    } finally {
      setAddingName(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await add(name);
  }

  async function remove(id: string, label: string) {
    if (!window.confirm(`Ta bort ${label} från alltid hemma?`)) return;
    setError(null);
    try {
      await deleteStaple(id);
      if (householdId) await queryClient.invalidateQueries({ queryKey: keys.staples(householdId) });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte ta bort grundvaran.');
    }
  }

  return (
    <InventoryFrame back title="Alltid hemma" active="home">
      <BackButton />
      <p className="text-ink-muted">Grundvaror finns alltid hemma och behöver ingen mängd.</p>
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {loadError && <ErrorMessage>{loadError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <form className="flex gap-2" onSubmit={(event) => void submit(event)}>
        <input
          required
          aria-label="Namn på grundvara"
          placeholder="Lägg till grundvara"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="min-h-14 min-w-0 flex-1 rounded-lg border border-border bg-surface px-4 text-ink"
        />
        <button type="submit" aria-label="Lägg till" disabled={Boolean(addingName)} className="min-h-14 rounded-pill bg-ink px-5 font-bold text-on-ink disabled:opacity-60">
          Lägg till
        </button>
      </form>
      <section className="flex flex-col gap-2">
        <h2 className="sk-title-3">Välj från lagret</h2>
        {itemsPending ? (
          <div className="flex flex-wrap gap-2" aria-busy="true">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} visible={showItemsSkeletons} height={42} width={index % 2 ? 100 : 76} className="rounded-pill" />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {items
              .filter((item) => !staples.some((staple) => namesMatch(item.name, staple.name)))
              .filter((item, index, candidates) => (
                !candidates.slice(0, index).some((candidate) => namesMatch(item.name, candidate.name))
              ))
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={Boolean(addingName)}
                  onClick={() => void add(item.name)}
                  className="rounded-pill border border-border bg-surface px-4 py-2 text-ink disabled:opacity-60"
                >
                  {item.name}
                </button>
              ))}
          </div>
        )}
      </section>
      {staplesPending ? (
        <ul className="flex list-none flex-col gap-3 p-0" aria-busy="true">
          {[0, 1, 2].map((index) => (
            <li
              key={index}
              className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface px-4 shadow-card"
              style={{ visibility: showStaplesSkeletons ? 'visible' : 'hidden' }}
            >
              <Skeleton variant="line" width={`${45 + index * 10}%`} height={16} />
            </li>
          ))}
        </ul>
      ) : staples.length ? (
        <ul className="flex list-none flex-col gap-3 p-0">
          {staples.map((staple) => (
            <li key={staple.id} className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-surface px-4 shadow-card">
              <div className="flex-1">
                <span className="font-bold">{staple.name}</span>
                <div className="sk-small text-ink-muted">{stockSummary(items, staple.name)}</div>
                {isGroupLow(items.filter((item) => namesMatch(staple.name, item.name))) && (
                  <span className="sk-small text-status-expired">Snart slut</span>
                )}
              </div>
              <button
                type="button"
                aria-label={`Ta bort ${staple.name}`}
                onClick={() => void remove(staple.id, staple.name)}
                className="grid h-11 w-11 place-items-center rounded-pill bg-surface-muted text-ink"
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyMessage>Inga grundvaror ännu.</EmptyMessage>
      )}
    </InventoryFrame>
  );
}
