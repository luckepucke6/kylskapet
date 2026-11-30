import { useState, type FormEvent } from 'react';
import { Trash } from '@phosphor-icons/react';
import { useHousehold } from '../../auth/useHousehold';
import { addStaple, deleteStaple } from '../api';
import { EmptyMessage, ErrorMessage, InventoryFrame } from '../components/InventoryFrame';
import { useStaples } from '../hooks';

export function StaplesPage() {
  const { householdId } = useHousehold();
  const { staples, loading, error: loadError, refresh } = useStaples(householdId);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!householdId || !name.trim()) return;
    setError(null);
    try {
      await addStaple(householdId, name.trim());
      setName('');
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte lägga till grundvaran.');
    }
  }

  async function remove(id: string, label: string) {
    if (!window.confirm(`Ta bort ${label} från alltid hemma?`)) return;
    setError(null);
    try {
      await deleteStaple(id);
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte ta bort grundvaran.');
    }
  }

  return (
    <InventoryFrame title="Alltid hemma" active="home">
      <p className="text-ink-muted">Grundvaror finns alltid hemma och behöver ingen mängd.</p>
      {loadError && <ErrorMessage>{loadError}</ErrorMessage>}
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
        <button type="submit" aria-label="Lägg till" className="min-h-14 rounded-pill bg-ink px-5 font-bold text-on-ink">
          Lägg till
        </button>
      </form>
      {loading ? (
        <p className="sk-small">Hämtar grundvaror…</p>
      ) : staples.length ? (
        <ul className="flex list-none flex-col gap-3 p-0">
          {staples.map((staple) => (
            <li key={staple.id} className="flex min-h-14 items-center gap-3 rounded-lg bg-surface px-4 shadow-card">
              <span className="flex-1 font-bold">{staple.name}</span>
              <button
                type="button"
                aria-label={`Ta bort ${staple.name}`}
                onClick={() => void remove(staple.id, staple.name)}
                className="grid h-11 w-11 place-items-center rounded-pill bg-surface-muted text-ink"
              >
                <Trash weight="bold" aria-hidden="true" />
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
