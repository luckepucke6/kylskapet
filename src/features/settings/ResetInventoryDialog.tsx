import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BottomSheet } from '../../components/Motion/BottomSheet';
import { Button } from '../../components/Button';
import { keys } from '../../lib/queryKeys';
import { formatInventoryJson } from '../inventory/exportInventory';
import { resetInventory } from '../inventory/resetApi';
import type { Item, Place, Staple } from '../inventory/types';

function dateStamp(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function downloadInventoryJson(places: Place[], items: Item[], staples: Staple[]): void {
  const blob = new Blob([formatInventoryJson(places, items, staples)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `skafferi-lager-${dateStamp()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function ResetInventoryDialog({
  householdId,
  items,
  places,
  staples,
  onClose,
}: {
  householdId: string;
  items: Item[];
  places: Place[];
  staples: Staple[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitReset() {
    if (confirmation.trim() !== 'NOLLSTÄLL' || busy) return;
    setBusy(true);
    setError(null);
    try {
      // Först nollställningen, sedan nedladdningen: på iPad öppnar nedladdningen en filvisare som avbryter pågående nätverksanrop.
      // Spara hela platslistan och varorna före nollställningen till den nedladdade kopian.
      const snapshot = { places, items, staples };
      await resetInventory(householdId, items.length, 'NOLLSTÄLL');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.items(householdId) }),
        queryClient.invalidateQueries({ queryKey: keys.places(householdId) }),
        queryClient.invalidateQueries({ queryKey: ['inventory-reset', householdId] }),
      ]);
      downloadInventoryJson(snapshot.places, snapshot.items, snapshot.staples);
      onClose();
    } catch (reason) {
      await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
      setError(reason instanceof Error
        ? reason.message
        : 'Nollställningen misslyckades. Försök igen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet label="Nollställ lagret" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <h2 className="sk-title-2 m-0">Nollställ lagret</h2>
        <p className="m-0">Det här tar bort {items.length} {items.length === 1 ? 'vara' : 'varor'} från lagret.</p>
        <p className="m-0 text-ink-muted">
          Nollställningen gäller hela hushållet. Inköpslistan och skanningshistoriken ligger kvar, men deras länkar till varorna tas bort. Ångra återställer inte länkarna.
        </p>
        <p className="m-0 text-ink-muted">En JSON-kopia laddas ner när nollställningen är klar. Appen sparar också en egen kopia i 30 dagar som du kan ångra från.</p>
        {error && (
          <p role="alert" className="rounded-lg bg-status-expired-bg p-3 font-bold text-status-expired">
            {error}
          </p>
        )}
        <label className="flex flex-col gap-2 font-bold">
          Skriv NOLLSTÄLL för att bekräfta
          <input
            autoComplete="off"
            className="min-h-12 rounded-lg border border-border bg-surface px-3 text-ink"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
        <Button
          type="button"
          className="min-h-12"
          style={{ backgroundColor: 'var(--color-status-expired)', color: 'var(--color-surface)' }}
          disabled={busy || confirmation.trim() !== 'NOLLSTÄLL'}
          onClick={() => void submitReset()}
        >
          {busy ? 'Nollställer…' : 'Nollställ och ladda ner kopia'}
        </Button>
      </div>
    </BottomSheet>
  );
}
