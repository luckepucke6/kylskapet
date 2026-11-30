import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ItemCard } from '../../../components/ItemCard';
import { getLevelLabel, type Level } from '../../../lib/levels';
import { useHousehold } from '../../auth/useHousehold';
import { useShoppingItems } from '../../shopping/hooks';
import type { Item, Place } from '../types';
import { isAvailable } from '../availability';

const categoryLabels: Record<Item['category'], string> = {
  dairy: 'Mejeri',
  meat: 'Kött & fisk',
  produce: 'Frukt & grönt',
  dry: 'Torrvaror',
  spice: 'Kryddor & såser',
  frozen: 'Fryst',
  bread: 'Bröd & bakat',
  drink: 'Dryck',
  other: 'Övrigt',
};

function quantityLabel(item: Item): string {
  if (item.qty_type === 'count') return `${item.count ?? 0} st`;
  if (item.qty_type === 'weight') return `${item.amount ?? 0} ${item.unit ?? ''}`.trim();
  return getLevelLabel(item.level ?? 0);
}

function normalizeName(name: string): string {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('sv');
}

export function ItemList({
  items,
  places,
  onLevelChange,
  showGroups = true,
}: {
  items: Item[];
  places: Place[];
  onLevelChange?: (id: string, level: Level) => void;
  showGroups?: boolean;
}) {
  const navigate = useNavigate();
  const { householdId } = useHousehold();
  const { items: shoppingItems, loading: shoppingLoading, addShoppingItem } = useShoppingItems(householdId);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const addingNames = useRef(new Set<string>());

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  if (!items.length) return null;

  const groups = showGroups
    ? Array.from(new Set(items.map((item) => item.category))).map((category) => ({
        title: categoryLabels[category],
        items: items.filter((item) => item.category === category),
      }))
    : [{ title: '', items }];

  return (
    <div className="flex flex-col gap-3">
      {feedback && (
        <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'sk-small text-status-expired' : 'sk-pill sk-pill--ok self-start'}>
          {feedback.message}
        </p>
      )}
      {groups.map((group) => (
        <section key={group.title || 'items'} className="flex flex-col gap-3">
          {group.title && <h3 className="sk-title-3">{group.title}</h3>}
          {group.items.map((item) => {
            const place = places.find((candidate) => candidate.id === item.place_id);
            const available = isAvailable(item);
            const nameKey = normalizeName(item.name);
            return (
              <ItemCard
                key={item.id}
                namn={item.name}
                kategori={categoryLabels[item.category]}
                plats={place?.name ?? ''}
                nivå={available ? (item.qty_type === 'level' ? item.level ?? 0 : undefined) : 0}
                mängd={available && item.qty_type !== 'level' ? quantityLabel(item) : undefined}
                utgångsdatum={item.expires_on}
                bildUrl={item.image_url ?? undefined}
                onLevelChange={(level) => onLevelChange?.(item.id, level)}
                onAddToList={() => {
                  if (!householdId) {
                    setFeedback({ message: 'Hushållet kunde inte hämtas.', error: true });
                    return;
                  }
                  if (shoppingLoading) {
                    setFeedback({ message: 'Inköpslistan hämtas.', error: false });
                    return;
                  }
                  if (
                    shoppingItems.some((shoppingItem) => (
                      normalizeName(shoppingItem.name) === nameKey
                    ))
                    || addingNames.current.has(nameKey)
                  ) {
                    setFeedback({ message: 'Redan på listan', error: false });
                    return;
                  }
                  addingNames.current.add(nameKey);
                  void addShoppingItem(item.name, { itemId: item.id })
                    .then(() => setFeedback({ message: `${item.name} lades till på inköpslistan.`, error: false }))
                    .catch((reason: unknown) => setFeedback({
                      message: reason instanceof Error ? reason.message : 'Kunde inte lägga till varan på inköpslistan.',
                      error: true,
                    }))
                    .finally(() => addingNames.current.delete(nameKey));
                }}
                onClick={() => navigate(`/vara/${item.id}`)}
              />
            );
          })}
        </section>
      ))}
    </div>
  );
}
