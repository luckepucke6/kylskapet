import { getLevelLabel } from '../../lib/levels';
import { describeReminder, formatItemTimestamp, hasItemTimes } from '../../lib/itemTimes';
import { dateKindLabel, type Item, type Place, type Staple } from './types';

function compareSwedish(a: string, b: string): number {
  return a.localeCompare(b, 'sv');
}

function quantityText(item: Item): string {
  if (item.qty_type === 'level') {
    return getLevelLabel(item.level ?? 0);
  }
  if (item.qty_type === 'count') {
    return `${item.count ?? 0} st`;
  }
  return `${item.amount ?? 0} ${item.unit ?? ''}`.trim();
}

function isExpired(expiresOn: string, now: Date): boolean {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) && expiresOn < today;
}

export function formatInventoryText(
  places: Place[],
  items: Item[],
  staples: Staple[],
  now: Date = new Date(),
): string {
  const sections = [...places]
    .sort((a, b) => compareSwedish(a.name, b.name))
    .map((place) => {
      const placeItems = items
        .filter((item) => item.place_id === place.id)
        .sort((a, b) => compareSwedish(a.name, b.name))
        .map((item) => {
          const expiry = item.expires_on
            ? ` (${dateKindLabel(item.date_kind)} ${item.expires_on}${isExpired(item.expires_on, now) ? ', passerat' : ''})`
            : '';
          const line = `- ${item.name}: ${quantityText(item)}${expiry}`;
          if (!hasItemTimes(item)) return line;
          const cooked = item.cooked_at ? `Tillagad ${formatItemTimestamp(item.cooked_at)}` : 'Tillagningstid okänd';
          const chilled = item.chilled_at
            ? `Kylstart ${formatItemTimestamp(item.chilled_at)}`
            : place.kind === 'fridge' ? 'Kyltid okänd' : 'Ingen pågående kylperiod';
          const reminder = describeReminder(item.reminder_on, now);
          return [line, cooked, chilled, reminder].join('\n  ');
        });

      return `${place.name}\n${placeItems.join('\n')}`;
    });

  const stapleLines = [...staples]
    .sort((a, b) => compareSwedish(a.name, b.name))
    .map((staple) => `- ${staple.name}`);

  sections.push(`Alltid hemma\n${stapleLines.join('\n')}`);
  return sections.join('\n\n');
}

export function formatInventoryJson(
  places: Place[],
  items: Item[],
  staples: Staple[],
  now: Date = new Date(),
): string {
  const exportedPlaces = [...places]
    .sort((a, b) => compareSwedish(a.name, b.name))
    .map((place) => ({
      name: place.name,
      items: items
        .filter((item) => item.place_id === place.id)
        .sort((a, b) => compareSwedish(a.name, b.name))
        .map((item) => {
          const quantity =
            item.qty_type === 'level'
              ? { type: item.qty_type, level: item.level }
              : item.qty_type === 'count'
                ? { type: item.qty_type, count: item.count }
                : { type: item.qty_type, amount: item.amount, unit: item.unit };

          return {
            name: item.name,
            category: item.category,
            quantity,
            expires_on: item.expires_on,
            date_kind: item.expires_on ? item.date_kind ?? null : null,
            ...(item.cooked_at !== undefined || item.chilled_at !== undefined || item.reminder_on !== undefined
              ? { cooked_at: item.cooked_at ?? null, chilled_at: item.chilled_at ?? null, reminder_on: item.reminder_on ?? null }
              : {}),
          };
        }),
    }));

  return JSON.stringify(
    {
      exported_at: now.toISOString(),
      places: exportedPlaces,
      staples: [...staples]
        .sort((a, b) => compareSwedish(a.name, b.name))
        .map((staple) => ({ name: staple.name })),
    },
    null,
    2,
  );
}
