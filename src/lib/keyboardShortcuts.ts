export type ShortcutId =
  | 'command-palette'
  | 'focus-nav'
  | 'nav-home'
  | 'nav-inventory'
  | 'nav-shopping'
  | 'nav-recipes'
  | 'nav-settings'
  | 'new-item'
  | 'focus-search'
  | 'toggle-help';

export type ShortcutAction =
  | { type: 'navigate'; to: string }
  | { type: 'focus-search' }
  | { type: 'focus-nav' }
  | { type: 'toggle-help' }
  | { type: 'toggle-palette' }
  | { type: 'escape' };

export type ShortcutBinding = string | null;
export type ShortcutBindings = Record<ShortcutId, ShortcutBinding>;

export interface ShortcutDefinition {
  id: ShortcutId;
  label: string;
  defaultBinding: string;
  action: Exclude<ShortcutAction, { type: 'escape' }>;
}

export const SHORTCUT_DEFINITIONS: readonly ShortcutDefinition[] = [
  { id: 'command-palette', label: 'Öppna kommandopalett', defaultBinding: 'mod+k', action: { type: 'toggle-palette' } },
  { id: 'focus-nav', label: 'Fokusera menyraden', defaultBinding: 'm', action: { type: 'focus-nav' } },
  { id: 'nav-home', label: 'Hem', defaultBinding: '1', action: { type: 'navigate', to: '/' } },
  { id: 'nav-inventory', label: 'Lager', defaultBinding: '2', action: { type: 'navigate', to: '/lager' } },
  { id: 'nav-shopping', label: 'Inköpslista', defaultBinding: '3', action: { type: 'navigate', to: '/lista' } },
  { id: 'nav-recipes', label: 'Recept', defaultBinding: '4', action: { type: 'navigate', to: '/recept' } },
  { id: 'nav-settings', label: 'Inställningar', defaultBinding: '5', action: { type: 'navigate', to: '/installningar' } },
  { id: 'new-item', label: 'Ny vara', defaultBinding: 'n', action: { type: 'navigate', to: '/vara/ny' } },
  { id: 'focus-search', label: 'Fokusera sök- eller inmatningsfält', defaultBinding: '/', action: { type: 'focus-search' } },
  { id: 'toggle-help', label: 'Visa eller dölj genvägar', defaultBinding: '?', action: { type: 'toggle-help' } },
];

export const DEFAULT_SHORTCUT_BINDINGS: ShortcutBindings = SHORTCUT_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def.defaultBinding;
    return acc;
  },
  {} as ShortcutBindings,
);

export const SHORTCUTS_STORAGE_KEY = 'iskafferi:shortcuts:v1';
export const SHORTCUTS_CHANGED_EVENT = 'iskafferi:shortcuts-changed';

const MODIFIER_ONLY_KEYS = new Set([
  'Shift',
  'Control',
  'Meta',
  'Alt',
  'AltGraph',
  'CapsLock',
  'OS',
  'Dead',
  'Unidentified',
]);

const RESERVED_KEYS = new Set([
  'tab',
  'enter',
  ' ',
  'space',
  'spacebar',
  'escape',
  'backspace',
  'delete',
  'arrowup',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'home',
  'end',
  'pageup',
  'pagedown',
]);

export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const platform = navigator.platform || '';
  const ua = navigator.userAgent || '';
  return /Mac|iPhone|iPad|iPod/i.test(platform) || /Mac|iPhone|iPad|iPod/i.test(ua);
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const candidate = target as { isContentEditable?: unknown; tagName?: unknown };
  if (candidate.isContentEditable === true) return true;
  if (typeof candidate.tagName !== 'string') return false;
  const tag = candidate.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function hasModifier(binding: ShortcutBinding): boolean {
  if (!binding) return false;
  return binding.includes('mod+') || binding.includes('alt+');
}

export function normalizeBinding(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;
  const parts = trimmed.split('+').filter(Boolean);
  if (!parts.length) return null;

  let mod = false;
  let alt = false;
  let shift = false;
  let key: string | null = null;

  for (const part of parts) {
    if (part === 'mod' || part === 'cmd' || part === 'meta' || part === 'ctrl' || part === 'control') {
      mod = true;
    } else if (part === 'alt' || part === 'option') {
      alt = true;
    } else if (part === 'shift') {
      shift = true;
    } else {
      key = part;
    }
  }

  if (!key || RESERVED_KEYS.has(key)) return null;
  if (key.length > 1 && !/^f([1-9]|1[0-2])$/.test(key)) return null;

  const prefix: string[] = [];
  if (mod) prefix.push('mod');
  if (alt) prefix.push('alt');
  if (shift && (mod || alt)) prefix.push('shift');
  return [...prefix, key].join('+');
}

export interface RecordedBindingResult {
  /** Normaliserad bindning, eller null om tangenten ignorerades (t.ex. bara Shift) eller var ogiltig. */
  binding: string | null;
  /** True när användaren tryckte bara en modifierartangent och vi väntar på nästa. */
  ignored?: boolean;
  /** Felmeddelande på svenska om tangenten är reserverad. */
  error?: string;
}

export function eventToBinding(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
): RecordedBindingResult {
  if (!event.key || MODIFIER_ONLY_KEYS.has(event.key)) {
    return { binding: null, ignored: true };
  }

  const lowerKey = event.key.toLowerCase();
  if (RESERVED_KEYS.has(lowerKey)) {
    return {
      binding: null,
      error: 'Den tangenten är reserverad för navigering och kan inte användas som genväg.',
    };
  }

  if (lowerKey.length > 1 && !/^f([1-9]|1[0-2])$/.test(lowerKey)) {
    return {
      binding: null,
      error: 'Välj en bokstav, siffra, symbol eller funktionstangent (F1–F12).',
    };
  }

  const mod = Boolean(event.metaKey || event.ctrlKey);
  const alt = Boolean(event.altKey);
  const shift = Boolean(event.shiftKey);

  const prefix: string[] = [];
  if (mod) prefix.push('mod');
  if (alt) prefix.push('alt');
  if (shift && (mod || alt)) prefix.push('shift');

  return { binding: [...prefix, lowerKey].join('+') };
}

export function formatShortcutBinding(binding: ShortcutBinding, apple = isApplePlatform()): string {
  if (!binding) return 'Ej satt';
  const parts = binding.split('+');
  const key = parts[parts.length - 1];
  const mods = parts.slice(0, -1);

  const formattedKey = key.length === 1 ? key.toUpperCase() : key.toUpperCase();
  const formattedMods = mods.map((m) => {
    if (m === 'mod') return apple ? '⌘' : 'Ctrl';
    if (m === 'alt') return apple ? '⌥' : 'Alt';
    if (m === 'shift') return apple ? '⇧' : 'Shift';
    return m;
  });

  if (!formattedMods.length) return formattedKey;
  return apple ? `${formattedMods.join('')}${formattedKey}` : `${formattedMods.join('+')}+${formattedKey}`;
}

const MIGRATION_FLAG_KEY = `${SHORTCUTS_STORAGE_KEY}:migrated-focus-nav-m`;

// Sätter migreringsflaggan; ignorerar saknad setItem eller lagringsfel.
function markMigrated(storage: Partial<Pick<Storage, 'setItem'>>): void {
  try {
    storage.setItem?.(MIGRATION_FLAG_KEY, '1');
  } catch {
    // Ignorera lagringsfel.
  }
}

export function loadShortcutBindings(storage: (Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>) | null = typeof window !== 'undefined' ? window.localStorage : null): ShortcutBindings {
  const result: ShortcutBindings = { ...DEFAULT_SHORTCUT_BINDINGS };
  if (!storage) return result;
  try {
    const migrated = storage.getItem(MIGRATION_FLAG_KEY) === '1';
    const raw = storage.getItem(SHORTCUTS_STORAGE_KEY);
    if (!raw) {
      markMigrated(storage);
      return result;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return result;
    const record = parsed as Record<string, unknown>;
    for (const def of SHORTCUT_DEFINITIONS) {
      if (!(def.id in record)) continue;
      const value = record[def.id];
      if (value === null) {
        result[def.id] = null;
      } else if (typeof value === 'string') {
        const normalized = normalizeBinding(value);
        if (normalized) result[def.id] = normalized;
      }
    }
    // Engångsmigrering mod+m -> m: körs bara om flaggan saknas, så ett medvetet val av mod+m består.
    if (
      !migrated &&
      result['focus-nav'] === 'mod+m' &&
      !SHORTCUT_DEFINITIONS.some((def) => def.id !== 'focus-nav' && result[def.id] === 'm')
    ) {
      result['focus-nav'] = 'm';
    }
    markMigrated(storage);
  } catch {
    return { ...DEFAULT_SHORTCUT_BINDINGS };
  }
  return result;
}

export function saveShortcutBindings(
  bindings: ShortcutBindings,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (storage) {
    try {
      storage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(bindings));
    } catch {
      // Ignorera lagringsfel (t.ex. privat läge utan kvot).
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SHORTCUTS_CHANGED_EVENT));
  }
}

export function assignShortcutBinding(
  current: ShortcutBindings,
  id: ShortcutId,
  newBinding: ShortcutBinding,
): { bindings: ShortcutBindings; movedFrom: ShortcutId | null } {
  const next: ShortcutBindings = { ...current };
  let movedFrom: ShortcutId | null = null;

  if (newBinding !== null) {
    for (const def of SHORTCUT_DEFINITIONS) {
      if (def.id !== id && next[def.id] === newBinding) {
        next[def.id] = null;
        movedFrom = def.id;
      }
    }
  }

  next[id] = newBinding;
  return { bindings: next, movedFrom };
}

export function getShortcutLabel(id: ShortcutId): string {
  return SHORTCUT_DEFINITIONS.find((def) => def.id === id)?.label ?? id;
}

export function resolveShortcutAction(
  event: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'target'>,
  bindings: ShortcutBindings = DEFAULT_SHORTCUT_BINDINGS,
): ShortcutAction | null {
  if (event.key === 'Escape' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    return { type: 'escape' };
  }

  const recorded = eventToBinding(event);
  if (!recorded.binding) return null;

  const editable = isEditableTarget(event.target);
  if (editable && !hasModifier(recorded.binding)) {
    return null;
  }

  for (const def of SHORTCUT_DEFINITIONS) {
    if (bindings[def.id] === recorded.binding) {
      return def.action;
    }
  }

  return null;
}
