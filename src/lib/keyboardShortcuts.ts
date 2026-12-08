export type ShortcutAction =
  | { type: 'navigate'; to: string }
  | { type: 'focus-search' }
  | { type: 'toggle-help' }
  | { type: 'escape' };

export interface ShortcutDefinition {
  key: string;
  label: string;
}

export const KEYBOARD_SHORTCUTS: readonly ShortcutDefinition[] = [
  { key: '1', label: 'Hem' },
  { key: '2', label: 'Lager' },
  { key: '3', label: 'Inköpslista' },
  { key: '4', label: 'Recept' },
  { key: '5', label: 'Inställningar' },
  { key: 'N', label: 'Ny vara' },
  { key: '/', label: 'Fokusera sök- eller inmatningsfält' },
  { key: 'Esc', label: 'Stäng panel eller lämna textfält' },
  { key: '?', label: 'Visa eller dölj genvägar' },
];

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const candidate = target as { isContentEditable?: unknown; tagName?: unknown };
  if (candidate.isContentEditable === true) return true;
  if (typeof candidate.tagName !== 'string') return false;
  const tag = candidate.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function resolveShortcutAction(event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>): ShortcutAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;

  if (event.key === 'Escape') {
    return { type: 'escape' };
  }

  if (isEditableTarget(event.target)) return null;

  switch (event.key) {
    case '1':
      return { type: 'navigate', to: '/' };
    case '2':
      return { type: 'navigate', to: '/lager' };
    case '3':
      return { type: 'navigate', to: '/lista' };
    case '4':
      return { type: 'navigate', to: '/recept' };
    case '5':
      return { type: 'navigate', to: '/installningar' };
    case 'n':
    case 'N':
      return { type: 'navigate', to: '/vara/ny' };
    case '/':
      return { type: 'focus-search' };
    case '?':
      return { type: 'toggle-help' };
    default:
      return null;
  }
}
