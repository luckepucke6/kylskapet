import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ItemCard } from '../../../components/ItemCard';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Enter } from '../../../components/Motion/Enter';
import { nextStockholmMidnight } from '../../../lib/dateRules';
import { describeChilledAge, describeCookedAge, describeReminder, hasItemTimes } from '../../../lib/itemTimes';
import { getLevelLabel, type LevelChoice } from '../../../lib/levels';
import { QuickActionsSheet } from './QuickActionsSheet';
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
  onDeplete,
  showGroups = true,
  enterDelay = 0,
}: {
  items: Item[];
  places: Place[];
  onLevelChange?: (id: string, level: LevelChoice) => void;
  onDeplete?: (item: Item) => void;
  showGroups?: boolean;
  enterDelay?: number;
}) {
  const navigate = useNavigate();
  const { householdId } = useHousehold();
  const { items: shoppingItems, loading: shoppingLoading, addShoppingItem } = useShoppingItems(householdId);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean; loading?: boolean } | null>(null);
  const [quickItemId, setQuickItemId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const addingNames = useRef(new Set<string>());
  const entranceShown = useRef(false);
  const hasTimedItems = items.some(hasItemTimes);

  useEffect(() => {
    const untilMidnight = nextStockholmMidnight(now).getTime() - Date.now();
    const timer = window.setTimeout(
      () => setNow(new Date()),
      hasTimedItems ? Math.min(untilMidnight, 60_000) : untilMidnight,
    );
    return () => window.clearTimeout(timer);
  }, [hasTimedItems, now]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  if (!items.length) return null;
  const animateItems = !entranceShown.current;
  entranceShown.current = true;

  const groups = showGroups
    ? Array.from(new Set(items.map((item) => item.category))).map((category) => ({
        title: categoryLabels[category],
        items: items.filter((item) => item.category === category),
      }))
    : [{ title: '', items }];
  const entranceIndex = new Map(groups.flatMap((group) => group.items)
    .map((item, index) => [item.id, index] as const));

  return (
    <div className="flex flex-col gap-3">
      {feedback?.loading && (
        <div role="status" aria-label={feedback.message} className="self-start">
          <Skeleton variant="line" width={160} height={20} />
        </div>
      )}
      {feedback && !feedback.loading && (
        <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'sk-small text-status-expired' : 'sk-pill sk-pill--ok self-start'}>
          {feedback.message}
        </p>
      )}
      {/* Snabbval för vald vara */}
      {items.find((item) => item.id === quickItemId) && (
        <QuickActionsSheet
          item={items.find((item) => item.id === quickItemId)!}
          places={places}
          onClose={() => setQuickItemId(null)}
        />
      )}
      {groups.map((group) => (
        <section key={group.title || 'items'} className="flex flex-col gap-3">
          {group.title && <h3 className="sk-title-3">{group.title}</h3>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {group.items.map((item, index) => {
              const place = places.find((candidate) => candidate.id === item.place_id);
              const available = isAvailable(item);
              const nameKey = normalizeName(item.name);
              return (
                <Enter
                  index={entranceIndex.get(item.id) ?? index}
                  delay={enterDelay}
                  enabled={animateItems}
                  key={item.id}
                >
                  <ItemCard
                    namn={item.name}
                    kategori={categoryLabels[item.category]}
                    plats={place?.name ?? ''}
                    nivå={available ? (item.qty_type === 'level' ? item.level ?? 0 : undefined) : 0}
                    mängd={available && item.qty_type !== 'level' ? quantityLabel(item) : undefined}
                    utgångsdatum={item.expires_on}
                    dateKind={item.date_kind}
                    placeKind={place?.kind}
                    dateCategory={item.category}
                    now={now}
                    bildUrl={item.image_url ?? undefined}
                    onLevelChange={item.qty_type === 'level' && onLevelChange ? (level) => onLevelChange(item.id, level) : undefined}
                    onDeplete={item.qty_type === 'level' && onDeplete ? () => onDeplete(item) : undefined}
                    onAddToList={() => {
                      if (!householdId) {
                        setFeedback({ message: 'Hushållet kunde inte hämtas.', error: true });
                        return;
                      }
                      if (shoppingLoading) {
                        setFeedback({ message: 'Inköpslistan hämtas.', error: false, loading: true });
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
                    onQuickActions={() => setQuickItemId(item.id)}
                  />
                  {hasItemTimes(item) && (
                    <div className="sk-small px-4 pt-2">
                      <p>{describeCookedAge(item.cooked_at, now)}</p>
                      {place?.kind === 'fridge' && <p>{describeChilledAge(item.chilled_at, now)}</p>}
                      <p>{describeReminder(item.reminder_on, now)}</p>
                    </div>
                  )}
                </Enter>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
