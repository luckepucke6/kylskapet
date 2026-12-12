import { Link } from 'react-router-dom';
import type { Item } from '../inventory/types';
import type { ScannedItemInput } from './api';

type MergeInput = Pick<ScannedItemInput, 'householdId' | 'barcode' | 'placeId' | 'qtyType' | 'expiresOn' | 'dateKind' | 'name'>;

export function ScanMergeNotice({ items, scan, onOpen }: { items: Item[]; scan: MergeInput; onOpen?: () => void }) {
  if (scan.qtyType !== 'count') return null;

  // V2 räknar upp den äldsta antalsraden med samma kod, plats, datum och märkning.
  const target = items.reduce<Item | undefined>((first, item) => {
    if (item.household_id !== scan.householdId || item.barcode !== scan.barcode
      || item.place_id !== scan.placeId || item.qty_type !== 'count'
      || item.expires_on !== scan.expiresOn
      || (item.date_kind ?? null) !== (scan.dateKind ?? null)) return first;
    if (!first || item.created_at < first.created_at
      || (item.created_at === first.created_at && item.id < first.id)) return item;
    return first;
  }, undefined);
  if (!target || target.name === scan.name) return null;

  return (
    <div>
      <p className="m-0 sk-small">Vid sammanslagning uppdateras antal och kategori. Lagerposten behåller namnet {target.name}.</p>
      <Link
        to={`/vara/${target.id}`}
        className="sk-text-link inline-flex min-h-14 min-w-12 items-center underline"
        onClick={(event) => {
          if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onOpen?.();
        }}
      >
        Öppna {target.name} i lagret
      </Link>
    </div>
  );
}
