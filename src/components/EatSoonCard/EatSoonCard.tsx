import { Link } from 'react-router-dom';
import { useRef } from 'react';
import { CategoryIcon, type FoodCategory } from '../CategoryIcon';
import { DateStatusPill } from '../DateStatusPill';
import { Enter } from '../Motion/Enter';
import { useCountUp } from '../Motion/useCountUp';

export interface EatSoonItem {
  namn: string;
  kategori: FoodCategory | string;
  utgångsdatum: string | Date;
}

export interface EatSoonCardProps {
  items: EatSoonItem[];
  onShowAll?: () => void;
}

export function EatSoonCard({ items, onShowAll }: EatSoonCardProps) {
  const visibleItems = items.slice(0, 3);
  const count = useCountUp(items.length);
  const entranceShown = useRef(false);
  const animateRows = !entranceShown.current && visibleItems.length > 0;
  if (visibleItems.length) entranceShown.current = true;

  return (
    <section className="sk-card sk-eat-soon" aria-labelledby="sk-eat-soon-title" data-tour="soon">
      <header className="sk-eat-soon__head">
        <div className="sk-eat-soon__title">
          <h2 className="sk-title-2" id="sk-eat-soon-title">Ät snart</h2>
          <span className="sk-eat-soon__count">{count}</span>
        </div>
        {onShowAll ? (
          <button type="button" className="sk-text-link" onClick={onShowAll}>Visa alla</button>
        ) : (
          <Link className="sk-text-link" to="/lager">Visa alla</Link>
        )}
      </header>
      {visibleItems.length ? (
        <div className="sk-eat-soon__list">
          {visibleItems.map((item, index) => (
            <Enter index={index} enabled={animateRows} key={`${item.namn}-${index}`}>
              <div className="sk-eat-soon__row">
                <CategoryIcon category={item.kategori} name={item.namn} small />
                <p>{item.namn}</p>
                <DateStatusPill date={item.utgångsdatum} />
              </div>
            </Enter>
          ))}
        </div>
      ) : (
        <p className="sk-small">Inget går ut de närmaste dagarna</p>
      )}
    </section>
  );
}
