import {
  House,
  Plus,
  BookOpen,
  ShoppingCart,
  SquaresFour,
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';

export type BottomNavTab = 'home' | 'pantry' | 'list' | 'recipe' | 'store';

export interface BottomNavProps {
  active: BottomNavTab;
  onAdd: () => void;
}

const tabs = [
  { id: 'home', label: 'Hem', to: '/', Icon: House },
  { id: 'pantry', label: 'Lager', to: '/lager', Icon: SquaresFour },
  { id: 'list', label: 'Lista', to: '/lista', Icon: ShoppingCart },
  { id: 'recipe', label: 'Recept', to: '/recept', Icon: BookOpen },
] as const;

export function BottomNav({ active, onAdd }: BottomNavProps) {
  return (
    <nav className="sk-nav" aria-label="Huvudmeny">
      {tabs.slice(0, 2).map(({ id, label, to, Icon }) => (
        <Link className={active === id ? 'active' : ''} to={to} key={id} aria-current={active === id ? 'page' : undefined}>
          <Icon weight={active === id ? 'fill' : 'bold'} aria-hidden="true" />
          {label}
        </Link>
      ))}
      <button className="sk-nav__plus" type="button" aria-label="Lägg till vara" onClick={onAdd}>
        <Plus weight="bold" aria-hidden="true" />
      </button>
      {tabs.slice(2).map(({ id, label, to, Icon }) => (
        <Link className={active === id ? 'active' : ''} to={to} key={id} aria-current={active === id ? 'page' : undefined}>
          <Icon weight={active === id ? 'fill' : 'bold'} aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
