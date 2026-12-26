import { useState } from 'react';
import { useHousehold } from '../../features/auth/useHousehold';
import { ItemMemorySuggestions } from '../../features/inventory/components/ItemMemorySuggestions';
import { useItemMemory } from '../../features/inventory/hooks';
import { BottomSheet } from '../Motion/BottomSheet';
import { Button } from '../Button';
import { Icon } from '../../icons';

export function PlusSheet({
  onClose,
  onAddItem,
  onScanMany,
}: {
  onClose: () => void;
  onAddItem: (name?: string) => void;
  onScanMany: () => void;
}) {
  const { householdId } = useHousehold();
  const { memory, loading, error } = useItemMemory(householdId);
  const [search, setSearch] = useState('');

  function addItem(requestClose: () => void, name = search.trim()) {
    requestClose();
    onAddItem(name || undefined);
  }

  return (
    <BottomSheet label="Lägg till" onClose={onClose}>
      {(requestClose) => (
        <div className="flex flex-col gap-4">
          <h2 className="sk-title-2 m-0">Lägg till</h2>
          <label className="sk-input">
            <Icon name="search" />
            <input
              type="search"
              autoComplete="off"
              aria-label="Sök tidigare vara"
              placeholder="Sök tidigare vara"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing || !search.trim()) return;
                event.preventDefault();
                addItem(requestClose);
              }}
            />
          </label>
          {loading && <p className="sk-small" role="status">Hämtar tidigare varor…</p>}
          {error && <p className="sk-small" role="alert">Kunde inte hämta tidigare varor. Du kan fortfarande lägga till en vara.</p>}
          <ItemMemorySuggestions memory={memory} name={search} includeExact onSelect={(name) => addItem(requestClose, name)} />
          <div className="flex flex-col gap-3">
            <Button
              variant="secondary"
              className="min-h-16 w-full justify-start! gap-3 whitespace-normal text-left"
              onClick={() => addItem(requestClose)}
            >
              <Icon name="plus" size={28} />
              <span className="flex flex-col items-start">
                <span className="sk-title-3">Lägg till utan streckkod</span>
                <span className="sk-small">Vanlig vara eller tillagad mat</span>
              </span>
            </Button>
            <Button
              variant="secondary"
              className="min-h-16 w-full justify-start! gap-3 whitespace-normal text-left"
              onClick={() => {
                requestClose();
                onScanMany();
              }}
            >
              <Icon name="barcode" size={28} />
              <span className="flex flex-col items-start">
                <span className="sk-title-3">Skanna flera</span>
                <span className="sk-small">Skanna många varor i rad och fyll i sedan</span>
              </span>
            </Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
