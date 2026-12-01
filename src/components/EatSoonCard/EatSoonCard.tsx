import { Link } from 'react-router-dom';
import { CategoryIcon, type FoodCategory } from '../CategoryIcon';
import { DateStatusPill } from '../DateStatusPill';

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

  return (
    <section className="sk-card sk-eat-soon" aria-labelledby="sk-eat-soon-title">
      <header className="sk-eat-soon__head">
        <div className="sk-eat-soon__title">
          <h2 className="sk-title-2" id="sk-eat-soon-title">Ät snart</h2>
          <span className="sk-eat-soon__count">{items.length}</span>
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
            <div className="sk-eat-soon__row" key={`${item.namn}-${index}`}>
              <CategoryIcon category={item.kategori} name={item.namn} small />
              <p>{item.namn}</p>
              <DateStatusPill date={item.utgångsdatum} />
            </div>
          ))}
        </div>
      ) : (
        <p className="sk-small">Inget går ut de närmaste dagarna</p>
      )}
    </section>
  );
}
