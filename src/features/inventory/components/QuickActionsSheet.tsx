import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BottomSheet } from '../../../components/Motion/BottomSheet';
import { Chips, ExpiryPicker, LevelPicker, Stepper } from '../../../components/Choice';
import { Button } from '../../../components/Button';
import { keys } from '../../../lib/queryKeys';
import { useConfirm } from '../../../lib/confirm';
import { useHousehold } from '../../auth/useHousehold';
import { addItem, deleteItem, updateItem } from '../api';
import type { Item, Place } from '../types';

// Snabbval för en vara: flytta, bäst före, mängd, ta bort. Allt sparas direkt.
export function QuickActionsSheet({ item, places, onClose }: { item: Item; places: Place[]; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const { householdId } = useHousehold();
  const [error, setError] = useState<string | null>(null);
  const [expiresOn, setExpiresOn] = useState(item.expires_on ?? '');
  const [count, setCount] = useState(item.count ?? 0);
  const [level, setLevel] = useState(item.level ?? 0);

  // Hämta om varulistorna efter ändring
  async function refresh() {
    if (!householdId) return;
    await queryClient.invalidateQueries({ queryKey: keys.items(householdId) });
    await queryClient.invalidateQueries({ queryKey: keys.itemMemory(householdId) });
  }

  // Kör en ändring och visa fel i arket
  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Åtgärden kunde inte genomföras.');
    }
  }

  // Flytta direkt, stäng arket och erbjud Ångra
  async function move(place: Place, requestClose: () => void) {
    const from = item.place_id;
    setError(null);
    try {
      await updateItem(item.id, { place_id: place.id });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte flytta varan.');
      return;
    }
    await refresh();
    requestClose();
    confirm({
      text: `Flyttade ${item.name} till ${place.name}`,
      undo: async () => {
        await updateItem(item.id, { place_id: from });
        await refresh();
      },
    });
  }

  // Ta bort varan och erbjud Ångra (återskapar varan)
  async function remove(requestClose: () => void) {
    setError(null);
    try {
      await deleteItem(item.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Kunde inte ta bort varan.');
      return;
    }
    await refresh();
    requestClose();
    const { id, created_at, updated_at, ...input } = item;
    confirm({
      text: `${item.name} borttagen`,
      undo: async () => {
        await addItem(input);
        await refresh();
      },
    });
  }

  return (
    <BottomSheet label={`Snabbval för ${item.name}`} onClose={onClose}>
      {(requestClose) => (
        <div className="flex flex-col gap-4">
          <h2 className="sk-title-2">{item.name}</h2>
          {/* Flytta: nuvarande plats är vald och går inte att välja igen */}
          <Chips
            label="Flytta till"
            value={item.place_id}
            options={places.map((place) => ({ value: place.id, label: place.name }))}
            onChange={(placeId) => {
              const target = places.find((place) => place.id === placeId);
              if (target && target.id !== item.place_id) void move(target, requestClose);
            }}
          />
          {/* Bäst före sparas vid ändring */}
          <ExpiryPicker
            value={expiresOn}
            onChange={(value) => {
              setExpiresOn(value);
              void run(() => updateItem(item.id, value
                ? { expires_on: value, date_kind: 'best_before' }
                : { expires_on: null }));
            }}
          />
          {/* Mängd: antal för count, nivå för level, vikt hoppas över */}
          {item.qty_type === 'count' && (
            <Stepper
              label="Antal"
              value={count}
              min={0}
              onChange={(value) => {
                setCount(value);
                void run(() => updateItem(item.id, { count: value }));
              }}
            />
          )}
          {item.qty_type === 'level' && (
            <LevelPicker
              level={level as Parameters<typeof LevelPicker>[0]['level']}
              onChange={(value) => {
                setLevel(value);
                void run(() => updateItem(item.id, { level: value }));
              }}
            />
          )}
          {error && <p className="sk-small text-status-expired" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="min-h-14! min-w-12" onClick={() => { requestClose(); navigate(`/vara/${item.id}`); }}>
              Redigera allt
            </Button>
            <Button variant="secondary" className="min-h-14! min-w-12" onClick={() => void remove(requestClose)}>
              Ta bort
            </Button>
          </div>
          <Button variant="secondary" className="min-h-14! min-w-12" onClick={requestClose}>Stäng</Button>
        </div>
      )}
    </BottomSheet>
  );
}
