import { Icon, type IconName } from '../../icons';
import { Link } from 'react-router-dom';

export type BottomNavTab = 'home' | 'pantry' | 'list' | 'recipe' | 'store';

export interface BottomNavProps {
  active: BottomNavTab;
  onAdd: () => void;
}

const tabs = [
  { id: 'home', label: 'Hem', to: '/', icon: 'home' as IconName },
  { id: 'pantry', label: 'Lager', to: '/lager', icon: 'grid' as IconName },
  { id: 'list', label: 'Lista', to: '/lista', icon: 'cart' as IconName },
  { id: 'recipe', label: 'Recept', to: '/recept', icon: 'pot' as IconName },
] as const;

export function BottomNav({ active, onAdd }: BottomNavProps) {
  return (
    <nav className="sk-nav" aria-label="Huvudmeny">
      {tabs.slice(0, 2).map(({ id, label, to, icon }) => (
        <Link className={active === id ? 'active' : ''} to={to} key={id} aria-current={active === id ? 'page' : undefined}>
          <Icon name={icon} size={25} />
          {label}
        </Link>
      ))}
      <button className="sk-nav__plus" type="button" aria-label="Lägg till vara" onClick={onAdd}>
        <Icon name="plus" size={28} />
      </button>
      {tabs.slice(2).map(({ id, label, to, icon }) => (
        <Link className={active === id ? 'active' : ''} to={to} key={id} aria-current={active === id ? 'page' : undefined}>
          <Icon name={icon} size={25} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
