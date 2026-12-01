import { Icon, type IconName } from '../../icons';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export type BottomNavTab = 'home' | 'pantry' | 'list' | 'recipe' | 'store' | 'settings';

export interface BottomNavProps {
  active: BottomNavTab;
  onAdd: () => void;
}

const tabs = [
  { id: 'home', label: 'Hem', to: '/', icon: 'home' as IconName },
  { id: 'list', label: 'Lista', to: '/lista', icon: 'cart' as IconName },
  { id: 'recipe', label: 'Recept', to: '/recept', icon: 'pot' as IconName },
  { id: 'settings', label: 'Inställningar', to: '/installningar', icon: 'household' as IconName },
] as const;

export function BottomNav({ active: activeProp, onAdd }: BottomNavProps) {
  // Plats-, vara- och butiksvyer hör till startsidan i menyn.
  const active = activeProp === 'pantry' || activeProp === 'store' ? 'home' : activeProp;
  const navigate = useNavigate();
  const location = useLocation();

  // 'page' bara på exakt sida; undersidor i samma avsnitt får 'true'.
  function currentFor(id: string, to: string) {
    if (active !== id) return undefined;
    return location.pathname === to ? 'page' : 'true';
  }

  function addItem() {
    if (location.pathname === '/vara/ny') {
      onAdd();
      return;
    }
    navigate('/vara/ny', { state: { backgroundLocation: location } });
  }

  return (
    <nav className="sk-nav" aria-label="Huvudmeny">
      {tabs.slice(0, 2).map(({ id, label, to, icon }) => (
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
      <button className="sk-nav__plus" type="button" aria-label="Lägg till vara" aria-haspopup="dialog" onClick={addItem} data-tour="plus">
        <Icon name="plus" size={28} />
      </button>
      {tabs.slice(2).map(({ id, label, to, icon }) => (
        <Link className={active === id ? 'active' : ''} to={to} key={id} aria-current={currentFor(id, to)}>
          <Icon name={icon} size={25} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
