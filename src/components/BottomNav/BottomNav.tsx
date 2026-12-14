import type { KeyboardEvent } from 'react';
import { useState } from 'react';
import { Icon, type IconName } from '../../icons';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PlusSheet } from './PlusSheet';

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

export function BottomNav({ active: activeProp, onAdd }: BottomNavProps) {
  // Butiksvyn hör till startsidan i menyn.
  const active = activeProp === 'store' ? 'home' : activeProp;
  const navigate = useNavigate();
  const location = useLocation();
  const [plusOpen, setPlusOpen] = useState(false);

  // 'page' bara på exakt sida; undersidor i samma avsnitt får 'true'.
  function currentFor(id: string, to: string) {
    if (active !== id) return undefined;
    return location.pathname === to ? 'page' : 'true';
  }

  function addItem(name?: string) {
    if (location.pathname === '/vara/ny') {
      onAdd();
      return;
    }
    navigate('/vara/ny', { state: { backgroundLocation: location, name } });
  }

  function openPlus() {
    if (location.pathname === '/vara/ny') {
      onAdd();
    } else if (location.pathname !== '/skanna') {
      setPlusOpen(true);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
    if (!items.length) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      const next = currentIndex >= 0 ? (currentIndex + 1) % items.length : 0;
      items[next]?.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      const prev = currentIndex >= 0 ? (currentIndex - 1 + items.length) % items.length : items.length - 1;
      items[prev]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      event.stopPropagation();
      items[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      items[items.length - 1]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      const main = document.getElementById('main-content');
      if (main instanceof HTMLElement) {
        main.focus({ preventScroll: true });
      }
    }
  }

  return (
    <>
      <nav className="sk-nav" aria-label="Huvudmeny" data-main-nav="true" onKeyDown={handleKeyDown}>
        {tabs.slice(0, 2).map(({ id, label, to, icon }) => (
          <Link className={active === id ? 'active' : ''} to={to} key={id} aria-current={currentFor(id, to)}>
            <Icon name={icon} size={25} />
            {label}
          </Link>
        ))}
        <button
          className="sk-nav__plus"
          type="button"
          aria-label="Lägg till vara"
          aria-haspopup="dialog"
          aria-expanded={plusOpen}
          onClick={openPlus}
          data-tour="plus"
        >
          <Icon name="plus" size={28} />
        </button>
        {tabs.slice(2).map(({ id, label, to, icon }) => (
          <Link
            className={active === id ? 'active' : ''}
            to={to}
            key={id}
            aria-current={currentFor(id, to)}
            data-tour={id === 'list' ? 'list' : undefined}
          >
            <Icon name={icon} size={25} />
            {label}
          </Link>
        ))}
      </nav>
      {plusOpen && (
        <PlusSheet
          onClose={() => setPlusOpen(false)}
          onAddItem={addItem}
          onScanMany={() => navigate('/skanna')}
        />
      )}
    </>
  );
}
