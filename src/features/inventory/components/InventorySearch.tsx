import { Button } from '../../../components/Button';
import { Icon } from '../../../icons';

export function InventorySearch({
  value,
  onChange,
  label,
  resultCount,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  resultCount: number;
  totalCount: number;
}) {
  const isSearching = Boolean(value.trim());

  return (
    <div className="flex flex-col gap-2">
      <div className="sk-input">
        <Icon name="search" />
        <input
          type="text" inputMode="search" enterKeyHint="search"
          aria-label={label}
          placeholder={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {value && (
          <Button
            variant="icon"
            className="sk-btn--soft min-h-14 min-w-14"
            aria-label="Rensa sökning"
            onClick={() => onChange('')}
          >
            <Icon name="close" />
          </Button>
        )}
      </div>
      {isSearching && (
        <p className="sk-small" role="status">
          {resultCount} {resultCount === 1 ? 'träff' : 'träffar'}
        </p>
      )}
    </div>
  );
}
