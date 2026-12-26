import { useContext, useId } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { useHousehold } from '../../features/auth/useHousehold';
import { useItemStaple } from '../../features/shopping/useItemStaple';
import { Icon } from '../../icons';
import { Button } from '../Button';
import { CategoryIcon, type FoodCategory } from '../CategoryIcon';
import { DateStatusPill } from '../DateStatusPill';
import { LevelIndicator } from '../LevelIndicator';
import { getLevelLabel, type Level, type LevelChoice } from '../../lib/levels';
import type { DateKind, PlaceKind } from '../../features/inventory/types';
import { stockholmCalendarDay } from '../../lib/dateRules';
import { getPlaceLook } from '../../lib/placeLook';

const shortDate = new Intl.DateTimeFormat('sv-SE', {
  day: 'numeric', month: 'short', timeZone: 'UTC',
});

export interface ItemCardProps {
  namn: string;
  kategori: FoodCategory | string;
  plats: string;
  nivå?: Level;
  mängd?: string;
  utgångsdatum?: string | Date | null;
  dateKind?: DateKind | null;
  placeKind?: PlaceKind;
  dateCategory?: string;
  now?: Date;
  bildUrl?: string;
  onLevelChange?: (level: LevelChoice) => void;
  onDeplete?: () => void;
  onAddToList?: () => void;
  onClick?: () => void;
  onQuickActions?: () => void;
}

function ItemStapleButton({ householdId, name }: { householdId: string; name: string }) {
  const { isStaple, disabled, error, setStaple } = useItemStaple(householdId, name);
  return (
    <>
      <Button
        className="sk-item__staple"
        variant={isStaple ? 'soft' : 'secondary'}
        aria-label={`Basvara för ${name}`}
        aria-pressed={isStaple}
        disabled={disabled}
        onClick={() => setStaple(!isStaple)}
      >
        Basvara
      </Button>
      {error && <span role="alert" className="sk-small">{error}</span>}
    </>
  );
}

function HouseholdStapleButton({ name }: { name: string }) {
  const { householdId } = useHousehold();
  return householdId ? <ItemStapleButton key={householdId} householdId={householdId} name={name} /> : null;
}

export function ItemCard({
  namn,
  kategori,
  plats,
  nivå,
  mängd,
  utgångsdatum,
  dateKind,
  placeKind,
  dateCategory,
  now,
  bildUrl,
  onLevelChange,
  onDeplete,
  onAddToList,
  onClick,
  onQuickActions,
}: ItemCardProps) {
  const queryClient = useContext(QueryClientContext);
  const displayLevel = nivå ?? 4;
  const dateStatusId = useId();
  // Kalenderdagen är redan beräknad för Stockholm.
  const day = stockholmCalendarDay(utgångsdatum);
  const dateContext = dateCategory !== undefined || placeKind !== undefined || dateKind !== undefined
    ? { name: namn, category: dateCategory ?? kategori, placeKind, dateKind }
    : undefined;
  return (
    <article
      className={`sk-item${nivå === 0 ? ' sk-item--out' : ''}`}
      style={onQuickActions ? { backgroundColor: getPlaceLook(plats).soft } : undefined}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button')) return;
        onClick?.();
      }}
    >
      <CategoryIcon category={kategori} name={namn} level={displayLevel} imageUrl={bildUrl} />
      <button
        type="button"
        className="sk-item__text border-0 bg-transparent p-0 text-left font-[inherit]"
        onClick={onClick}
        aria-label={`Redigera ${namn}`}
        aria-describedby={dateStatusId}
      >
        <span className="sk-item__name">
          <span className="sk-title-3">{namn}</span>
          <span className="sk-small">
            {plats} · {nivå !== undefined ? getLevelLabel(nivå) : mängd}
          </span>
        </span>
        <span className="sk-item__date">
          <span>{day === null ? '–' : shortDate.format(day * 86_400_000)}</span>
          <DateStatusPill
            id={dateStatusId}
            date={utgångsdatum}
            now={now}
            item={dateContext}
          />
        </span>
      </button>
      <div className="sk-item__actions">
        {/* Lagerkort kan öppna en sparad vara. Demokorten har bara en liståtgärd. */}
        {onAddToList && onClick && queryClient && <HouseholdStapleButton key={namn} name={namn} />}
        {nivå === 0 && onAddToList ? (
          <Button variant="soft" className="sk-item__list-button" onClick={onAddToList}>
            <Icon name="cart" />
            Lista
          </Button>
        ) : nivå !== undefined && onLevelChange ? (
          <>
            <LevelIndicator level={nivå} onLevelChange={onLevelChange} />
            {onDeplete && <Button variant="secondary" className="sk-item__deplete" onClick={onDeplete}>Slut</Button>}
          </>
        ) : null}
        {onQuickActions && (
          <button
            type="button"
            aria-label={`Snabbval för ${namn}`}
            className="sk-item__settings"
            onClick={(event) => { event.stopPropagation(); onQuickActions(); }}
          >
            <Icon name="settings" />
          </button>
        )}
      </div>
    </article>
  );
}
