import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { Item, Place } from '../types';
import { getPlaceLook } from '../../../lib/placeLook';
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
    <div className="sk-stock-search">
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
            className="sk-stock-clear"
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

export function PlaceTabs({
  places,
  items,
  selectedId,
  loading = false,
}: {
  places: Place[];
  items: Item[];
  selectedId?: string;
  loading?: boolean;
}) {
  // Visa även vald flik långt till höger utan att flytta sidan.
  const showSelected = useCallback((link: HTMLAnchorElement | null) => {
    if (link?.parentElement) link.parentElement.scrollLeft = link.offsetLeft;
  }, []);

  if (!places.length) return null;
  const selected = places.find((place) => place.id === selectedId);
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.place_id, (counts.get(item.place_id) ?? 0) + 1);
  }

  return (
    <nav
      className="sk-place-tabs"
      aria-label="Platser"
      style={{ borderColor: selected ? getPlaceLook(selected.name).color : undefined }}
    >
      {places.map((place) => {
        const look = getPlaceLook(place.name);
        const current = place.id === selectedId;
        return (
          <Link
            key={place.id}
            to={`/plats/${place.id}`}
            aria-label={loading ? place.name : `${place.name}, ${counts.get(place.id) ?? 0} ${counts.get(place.id) === 1 ? 'vara' : 'varor'}`}
            aria-current={current ? 'page' : undefined}
            className="sk-place-tab"
            style={{ background: look.color, color: look.onColor }}
            ref={current ? showSelected : undefined}
          >
            <span className="sk-title-2">{place.name}</span>
            {!loading && <span className="sk-title-1">{counts.get(place.id) ?? 0}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
