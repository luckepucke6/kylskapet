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
    <InventoryFrame
      title="Alltid hemma"
      active="home"
      hero={(
        <header className="sk-form-head sk-item-head sk-page-head">
          <BackButton className="sk-back-button--inline" />
          <h1>Alltid hemma</h1>
        </header>
      )}
    >
      <p className="text-ink-muted">Grundvaror finns alltid hemma och behöver ingen mängd.</p>
      {householdError && <ErrorMessage>{householdError}</ErrorMessage>}
      {loadError && <ErrorMessage>{loadError}</ErrorMessage>}
      {itemsError && <ErrorMessage>{itemsError}</ErrorMessage>}
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <form className="sk-add-form" onSubmit={(event) => void submit(event)}>
        <input
          required
          aria-label="Namn på grundvara"
          placeholder="Lägg till grundvara"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="sk-add-form__input"
        />
        <button type="submit" aria-label="Lägg till" disabled={Boolean(addingName)} className="sk-btn sk-btn--primary">
          Lägg till
        </button>
      </form>
      <section className="flex flex-col gap-2">
        <h2 className="sk-title-2">Välj från lagret</h2>
        {itemsPending ? (
          <div className="sk-chips" aria-busy="true">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} visible={showItemsSkeletons} height={44} width={index % 2 ? 100 : 76} className="rounded-md" />
            ))}
          </div>
        ) : (
          <div className="sk-chips">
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
                  className="sk-quick-chip disabled:opacity-60"
                >
                  {item.name}
                </button>
              ))}
          </div>
        )}
      </section>
      {staplesPending ? (
        <ul className="sk-home-links" aria-busy="true">
          {[0, 1, 2].map((index) => (
            <li
              key={index}
              className="gap-3 py-2"
              style={{ visibility: showStaplesSkeletons ? 'visible' : 'hidden' }}
            >
              <Skeleton variant="line" width={`${45 + index * 10}%`} height={16} />
            </li>
          ))}
        </ul>
      ) : staples.length ? (
        <ul className="sk-home-links">
          {staples.map((staple) => (
            <li key={staple.id} className="gap-3 py-2">
              <div className="min-w-0 flex-1 font-normal">
                <span className="sk-title-3">{staple.name}</span>
                <div className="sk-small text-ink-muted">{stockSummary(items, staple.name)}</div>
                {isGroupLow(items.filter((item) => namesMatch(staple.name, item.name))) && (
                  <span className="text-sm font-bold">Snart slut</span>
                )}
              </div>
              <button
                type="button"
                aria-label={`Ta bort ${staple.name}`}
                onClick={() => void remove(staple.id, staple.name)}
                className="sk-round shrink-0"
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
