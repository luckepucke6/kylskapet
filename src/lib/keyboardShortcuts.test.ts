import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SHORTCUT_BINDINGS,
  SHORTCUTS_STORAGE_KEY,
  assignShortcutBinding,
  eventToBinding,
  formatShortcutBinding,
  isEditableTarget,
  loadShortcutBindings,
  normalizeBinding,
  resolveShortcutAction,
  saveShortcutBindings,
  type ShortcutBindings,
} from './keyboardShortcuts';

type ShortcutEventInput = Parameters<typeof resolveShortcutAction>[0];

function asTarget(value: unknown): EventTarget | null {
  return value as EventTarget | null;
}

function makeEvent(
  overrides: Partial<{
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    target: unknown;
  }> = {},
): ShortcutEventInput {
  return {
    key: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    target: null,
    ...overrides,
  } as unknown as ShortcutEventInput;
}

describe('isEditableTarget', () => {
  it('returns true for INPUT, TEXTAREA, and SELECT regardless of case', () => {
    expect(isEditableTarget(asTarget({ tagName: 'INPUT' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'input' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'TEXTAREA' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'TextArea' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'SELECT' }))).toBe(true);
    expect(isEditableTarget(asTarget({ tagName: 'select' }))).toBe(true);
  });

  it('returns true when isContentEditable is true', () => {
    expect(isEditableTarget(asTarget({ tagName: 'DIV', isContentEditable: true }))).toBe(true);
    expect(isEditableTarget(asTarget({ isContentEditable: true }))).toBe(true);
  });

  it('returns false for null, undefined, and non-editable elements', () => {
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget(asTarget(undefined))).toBe(false);
    expect(isEditableTarget(asTarget({ tagName: 'DIV' }))).toBe(false);
    expect(isEditableTarget(asTarget({ tagName: 'BUTTON' }))).toBe(false);
    expect(isEditableTarget(asTarget({ tagName: 'SPAN', isContentEditable: false }))).toBe(false);
  });
});

describe('resolveShortcutAction', () => {
  it('returns null when ctrlKey, metaKey, or altKey is true', () => {
    expect(resolveShortcutAction(makeEvent({ key: '1', ctrlKey: true }))).toBeNull();
    expect(resolveShortcutAction(makeEvent({ key: 'n', metaKey: true }))).toBeNull();
    expect(resolveShortcutAction(makeEvent({ key: '/', altKey: true }))).toBeNull();
    expect(resolveShortcutAction(makeEvent({ key: '?', ctrlKey: true, metaKey: true }))).toBeNull();
    expect(resolveShortcutAction(makeEvent({ key: 'Escape', ctrlKey: true }))).toBeNull();
  });

  it('returns escape action for Escape even when target is editable', () => {
    expect(
      resolveShortcutAction(makeEvent({ key: 'Escape', target: { tagName: 'INPUT' } })),
    ).toEqual({ type: 'escape' });
    expect(
      resolveShortcutAction(makeEvent({ key: 'Escape', target: { tagName: 'textarea' } })),
    ).toEqual({ type: 'escape' });
    expect(
      resolveShortcutAction(makeEvent({ key: 'Escape', target: { isContentEditable: true } })),
    ).toEqual({ type: 'escape' });
    expect(
      resolveShortcutAction(makeEvent({ key: 'Escape', target: { tagName: 'DIV' } })),
    ).toEqual({ type: 'escape' });
  });

  it('returns null for all non-Escape shortcuts when target is editable', () => {
    const editableTargets = [
      { tagName: 'INPUT' },
      { tagName: 'TEXTAREA' },
      { tagName: 'SELECT' },
      { tagName: 'DIV', isContentEditable: true },
    ];

    for (const target of editableTargets) {
      for (const key of ['1', '2', '3', '4', '5', 'n', 'N', '/', '?']) {
        expect(resolveShortcutAction(makeEvent({ key, target }))).toBeNull();
      }
    }
  });

  it('maps navigation shortcuts 1-5 and n/N when target is not editable', () => {
    const nonEditableTarget = { tagName: 'BODY' };

    expect(resolveShortcutAction(makeEvent({ key: '1', target: nonEditableTarget }))).toEqual({
      type: 'navigate',
      to: '/',
    });
    expect(resolveShortcutAction(makeEvent({ key: '2', target: nonEditableTarget }))).toEqual({
      type: 'navigate',
      to: '/lager',
    });
    expect(resolveShortcutAction(makeEvent({ key: '3', target: nonEditableTarget }))).toEqual({
      type: 'navigate',
      to: '/lista',
    });
    expect(resolveShortcutAction(makeEvent({ key: '4', target: nonEditableTarget }))).toEqual({
      type: 'navigate',
      to: '/recept',
    });
    expect(resolveShortcutAction(makeEvent({ key: '5', target: nonEditableTarget }))).toEqual({
      type: 'navigate',
      to: '/installningar',
    });
    expect(resolveShortcutAction(makeEvent({ key: 'n', target: nonEditableTarget }))).toEqual({
      type: 'navigate',
      to: '/vara/ny',
    });
    expect(resolveShortcutAction(makeEvent({ key: 'N', target: nonEditableTarget }))).toEqual({
      type: 'navigate',
      to: '/vara/ny',
    });
  });

  it('maps focus-search and toggle-help shortcuts when target is not editable', () => {
    expect(resolveShortcutAction(makeEvent({ key: '/', target: null }))).toEqual({
      type: 'focus-search',
    });
    expect(resolveShortcutAction(makeEvent({ key: '?', target: { tagName: 'DIV' } }))).toEqual({
      type: 'toggle-help',
    });
  });

  it('returns null for unmapped keys', () => {
    for (const key of ['a', 'Enter', '6', '0', ' ', 'Tab']) {
      expect(resolveShortcutAction(makeEvent({ key, target: { tagName: 'DIV' } }))).toBeNull();
    }
  });

  it('triggers toggle-palette for mod+k even when target is editable', () => {
    const editableTargets = [
      { tagName: 'INPUT' },
      { tagName: 'TEXTAREA' },
      { tagName: 'SELECT' },
      { tagName: 'DIV', isContentEditable: true },
    ];

    for (const target of editableTargets) {
      expect(resolveShortcutAction(makeEvent({ key: 'k', metaKey: true, target }))).toEqual({
        type: 'toggle-palette',
      });
      expect(resolveShortcutAction(makeEvent({ key: 'K', ctrlKey: true, target }))).toEqual({
        type: 'toggle-palette',
      });
    }
  });

  it('triggers focus-nav for m outside editable targets', () => {
    expect(DEFAULT_SHORTCUT_BINDINGS['focus-nav']).toBe('m');

    expect(resolveShortcutAction(makeEvent({ key: 'm', target: { tagName: 'BODY' } }))).toEqual({
      type: 'focus-nav',
    });
    expect(resolveShortcutAction(makeEvent({ key: 'M', target: null }))).toEqual({
      type: 'focus-nav',
    });
    expect(resolveShortcutAction(makeEvent({ key: 'm', target: { tagName: 'INPUT' } }))).toBeNull();
  });

  it('allows customizing and clearing focus-nav binding', () => {
    const { bindings: customized, movedFrom } = assignShortcutBinding(
      DEFAULT_SHORTCUT_BINDINGS,
      'focus-nav',
      'alt+m',
    );
    expect(movedFrom).toBeNull();
    expect(customized['focus-nav']).toBe('alt+m');

    expect(
      resolveShortcutAction(makeEvent({ key: 'm', altKey: true, target: { tagName: 'INPUT' } }), customized),
    ).toEqual({ type: 'focus-nav' });
    expect(
      resolveShortcutAction(makeEvent({ key: 'm', metaKey: true, target: { tagName: 'BODY' } }), customized),
    ).toBeNull();

    const { bindings: cleared } = assignShortcutBinding(customized, 'focus-nav', null);
    expect(cleared['focus-nav']).toBeNull();
    expect(
      resolveShortcutAction(makeEvent({ key: 'm', altKey: true, target: { tagName: 'BODY' } }), cleared),
    ).toBeNull();
    expect(
      resolveShortcutAction(makeEvent({ key: 'm', metaKey: true, target: { tagName: 'BODY' } }), cleared),
    ).toBeNull();
  });

  it('uses custom bindings when provided', () => {
    const custom: ShortcutBindings = {
      ...DEFAULT_SHORTCUT_BINDINGS,
      'new-item': 'alt+n',
      'nav-home': 'g',
      'command-palette': 'mod+p',
    };

    expect(
      resolveShortcutAction(makeEvent({ key: 'n', altKey: true, target: { tagName: 'INPUT' } }), custom),
    ).toEqual({ type: 'navigate', to: '/vara/ny' });
    expect(
      resolveShortcutAction(makeEvent({ key: 'g', target: { tagName: 'BODY' } }), custom),
    ).toEqual({ type: 'navigate', to: '/' });
    expect(
      resolveShortcutAction(makeEvent({ key: 'p', metaKey: true, target: { tagName: 'INPUT' } }), custom),
    ).toEqual({ type: 'toggle-palette' });

    // Old default bindings should no longer trigger
    expect(resolveShortcutAction(makeEvent({ key: 'n', target: { tagName: 'BODY' } }), custom)).toBeNull();
    expect(resolveShortcutAction(makeEvent({ key: 'k', metaKey: true, target: { tagName: 'BODY' } }), custom)).toBeNull();
  });

  it('does not trigger when a shortcut binding is disabled (null)', () => {
    const disabled: ShortcutBindings = {
      ...DEFAULT_SHORTCUT_BINDINGS,
      'new-item': null,
      'command-palette': null,
    };

    expect(resolveShortcutAction(makeEvent({ key: 'n', target: { tagName: 'BODY' } }), disabled)).toBeNull();
    expect(
      resolveShortcutAction(makeEvent({ key: 'k', metaKey: true, target: { tagName: 'BODY' } }), disabled),
    ).toBeNull();
  });

  it('does not trigger custom single-letter binding without modifiers in editable target', () => {
    const custom: ShortcutBindings = {
      ...DEFAULT_SHORTCUT_BINDINGS,
      'nav-home': 'g',
    };

    expect(
      resolveShortcutAction(makeEvent({ key: 'g', target: { tagName: 'INPUT' } }), custom),
    ).toBeNull();
    expect(
      resolveShortcutAction(makeEvent({ key: 'g', target: { tagName: 'TEXTAREA' } }), custom),
    ).toBeNull();
  });
});

describe('normalizeBinding', () => {
  it('normalizes modifier combinations consistently', () => {
    expect(normalizeBinding('mod+k')).toBe('mod+k');
    expect(normalizeBinding('cmd+k')).toBe('mod+k');
    expect(normalizeBinding('ctrl+k')).toBe('mod+k');
    expect(normalizeBinding('  CTRL+K  ')).toBe('mod+k');
    expect(normalizeBinding('alt+n')).toBe('alt+n');
    expect(normalizeBinding('option+N')).toBe('alt+n');
    expect(normalizeBinding('mod+shift+k')).toBe('mod+shift+k');
    expect(normalizeBinding('shift+cmd+K')).toBe('mod+shift+k');
  });

  it('normalizes single characters and function keys f1-f12', () => {
    expect(normalizeBinding('N')).toBe('n');
    expect(normalizeBinding('/')).toBe('/');
    expect(normalizeBinding('?')).toBe('?');
    expect(normalizeBinding('1')).toBe('1');

    for (let i = 1; i <= 12; i += 1) {
      expect(normalizeBinding(`f${i}`)).toBe(`f${i}`);
      expect(normalizeBinding(`F${i}`)).toBe(`f${i}`);
    }
  });

  it('returns null for reserved keys and invalid strings', () => {
    const reserved = [
      'Tab',
      'Enter',
      'Escape',
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Backspace',
      'Delete',
      'Home',
      'End',
      'PageUp',
      'PageDown',
      'mod+Enter',
      'mod+Tab',
    ];
    for (const key of reserved) {
      expect(normalizeBinding(key)).toBeNull();
    }

    const invalid = ['', '   ', 'mod+', 'alt+', 'shift', 'f0', 'f13', 'unknown', 'mod+unknown'];
    for (const value of invalid) {
      expect(normalizeBinding(value)).toBeNull();
    }
  });
});

describe('eventToBinding', () => {
  it('ignores modifier-only keys', () => {
    for (const key of ['Shift', 'Meta', 'Control', 'Alt']) {
      expect(eventToBinding(makeEvent({ key }))).toEqual({ binding: null, ignored: true });
    }
  });

  it('returns an error for reserved keys', () => {
    for (const key of ['Tab', 'Enter', 'Escape', ' ', 'ArrowUp', 'Backspace']) {
      const result = eventToBinding(makeEvent({ key }));
      expect(result.binding).toBeNull();
      expect(result.ignored).toBeUndefined();
      expect(typeof result.error).toBe('string');
      expect(result.error!.length).toBeGreaterThan(0);
    }
  });

  it('returns mod+k for metaKey or ctrlKey with k', () => {
    expect(eventToBinding(makeEvent({ key: 'k', metaKey: true }))).toEqual({ binding: 'mod+k' });
    expect(eventToBinding(makeEvent({ key: 'K', ctrlKey: true }))).toEqual({ binding: 'mod+k' });
    expect(eventToBinding(makeEvent({ key: 'k', metaKey: true, shiftKey: true }))).toEqual({
      binding: 'mod+shift+k',
    });
    expect(eventToBinding(makeEvent({ key: 'n', altKey: true }))).toEqual({ binding: 'alt+n' });
  });

  it('returns normalized bindings for normal characters and function keys', () => {
    expect(eventToBinding(makeEvent({ key: 'N' }))).toEqual({ binding: 'n' });
    expect(eventToBinding(makeEvent({ key: '/' }))).toEqual({ binding: '/' });
    expect(eventToBinding(makeEvent({ key: '?' }))).toEqual({ binding: '?' });
    expect(eventToBinding(makeEvent({ key: '1' }))).toEqual({ binding: '1' });
    expect(eventToBinding(makeEvent({ key: 'F5' }))).toEqual({ binding: 'f5' });
  });
});

describe('formatShortcutBinding', () => {
  it('formats modifier bindings for Apple platforms', () => {
    expect(formatShortcutBinding('mod+k', true)).toBe('⌘K');
    expect(formatShortcutBinding('alt+n', true)).toBe('⌥N');
    expect(formatShortcutBinding('mod+shift+k', true)).toBe('⌘⇧K');
    expect(formatShortcutBinding('alt+shift+n', true)).toBe('⌥⇧N');
  });

  it('formats modifier bindings for non-Apple platforms', () => {
    expect(formatShortcutBinding('mod+k', false)).toBe('Ctrl+K');
    expect(formatShortcutBinding('alt+n', false)).toBe('Alt+N');
    expect(formatShortcutBinding('mod+shift+k', false)).toBe('Ctrl+Shift+K');
  });

  it('formats single keys and null bindings', () => {
    expect(formatShortcutBinding('n', true)).toBe('N');
    expect(formatShortcutBinding('n', false)).toBe('N');
    expect(formatShortcutBinding('/', false)).toBe('/');
    expect(formatShortcutBinding('f2', false)).toBe('F2');
    expect(formatShortcutBinding(null, true)).toBe('Ej satt');
    expect(formatShortcutBinding(null, false)).toBe('Ej satt');
  });
});

describe('assignShortcutBinding', () => {
  it('assigns a new binding without mutating the input map', () => {
    const before: ShortcutBindings = { ...DEFAULT_SHORTCUT_BINDINGS };
    const { bindings, movedFrom } = assignShortcutBinding(before, 'new-item', 'alt+n');

    expect(movedFrom).toBeNull();
    expect(bindings['new-item']).toBe('alt+n');
    expect(before['new-item']).toBe(DEFAULT_SHORTCUT_BINDINGS['new-item']);
  });

  it('clears a binding when assigned null', () => {
    const { bindings, movedFrom } = assignShortcutBinding(DEFAULT_SHORTCUT_BINDINGS, 'nav-home', null);

    expect(movedFrom).toBeNull();
    expect(bindings['nav-home']).toBeNull();
  });

  it('moves a conflicting binding from the previous action and returns movedFrom', () => {
    const { bindings, movedFrom } = assignShortcutBinding(
      DEFAULT_SHORTCUT_BINDINGS,
      'new-item',
      DEFAULT_SHORTCUT_BINDINGS['nav-home'],
    );

    expect(movedFrom).toBe('nav-home');
    expect(bindings['new-item']).toBe(DEFAULT_SHORTCUT_BINDINGS['nav-home']);
    expect(bindings['nav-home']).toBeNull();
  });

  it('does not report a conflict when assigning the same binding to the same action', () => {
    const { bindings, movedFrom } = assignShortcutBinding(
      DEFAULT_SHORTCUT_BINDINGS,
      'command-palette',
      DEFAULT_SHORTCUT_BINDINGS['command-palette'],
    );

    expect(movedFrom).toBeNull();
    expect(bindings['command-palette']).toBe(DEFAULT_SHORTCUT_BINDINGS['command-palette']);
  });
});

describe('loadShortcutBindings and saveShortcutBindings', () => {
  function createMockStorage(initial: Record<string, string> = {}) {
    const store = new Map<string, string>(Object.entries(initial));
    return {
      getItem: vi.fn((key: string) => store.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        store.set(key, value);
      }),
    };
  }

  it('falls back to DEFAULT_SHORTCUT_BINDINGS when storage is missing, empty, or contains invalid JSON', () => {
    expect(loadShortcutBindings(null)).toEqual(DEFAULT_SHORTCUT_BINDINGS);
    expect(loadShortcutBindings(createMockStorage())).toEqual(DEFAULT_SHORTCUT_BINDINGS);
    expect(
      loadShortcutBindings(createMockStorage({ [SHORTCUTS_STORAGE_KEY]: '{not-valid-json' })),
    ).toEqual(DEFAULT_SHORTCUT_BINDINGS);
    expect(
      loadShortcutBindings(createMockStorage({ [SHORTCUTS_STORAGE_KEY]: 'null' })),
    ).toEqual(DEFAULT_SHORTCUT_BINDINGS);
  });

  it('saves and loads custom bindings including null (disabled) shortcuts', () => {
    const storage = createMockStorage();
    const custom: ShortcutBindings = {
      ...DEFAULT_SHORTCUT_BINDINGS,
      'new-item': 'alt+n',
      'toggle-help': null,
    };

    saveShortcutBindings(custom, storage);
    expect(storage.setItem).toHaveBeenCalledWith(SHORTCUTS_STORAGE_KEY, JSON.stringify(custom));

    const loaded = loadShortcutBindings(storage);
    expect(loaded).toEqual(custom);
    expect(loaded['toggle-help']).toBeNull();
  });

  it('ignores invalid or reserved values in stored JSON and normalizes valid ones', () => {
    const storage = createMockStorage({
      [SHORTCUTS_STORAGE_KEY]: JSON.stringify({
        'command-palette': 'Cmd+P',
        'new-item': 'Enter',
        'nav-home': 'ArrowUp',
        'nav-inventory': '',
        'nav-shopping': 123,
        'nav-recipes': null,
        unknownId: 'z',
      }),
    });

    const loaded = loadShortcutBindings(storage);
    expect(loaded['command-palette']).toBe('mod+p');
    expect(loaded['new-item']).toBe(DEFAULT_SHORTCUT_BINDINGS['new-item']);
    expect(loaded['nav-home']).toBe(DEFAULT_SHORTCUT_BINDINGS['nav-home']);
    expect(loaded['nav-inventory']).toBe(DEFAULT_SHORTCUT_BINDINGS['nav-inventory']);
    expect(loaded['nav-shopping']).toBe(DEFAULT_SHORTCUT_BINDINGS['nav-shopping']);
    expect(loaded['nav-recipes']).toBeNull();
    expect('unknownId' in loaded).toBe(false);
  });

  it('uses m as default binding for focus-nav', () => {
    expect(DEFAULT_SHORTCUT_BINDINGS['focus-nav']).toBe('m');
    expect(loadShortcutBindings(createMockStorage())['focus-nav']).toBe('m');
  });

  it('migrates stored mod+m for focus-nav to m when no other shortcut uses m', () => {
    const storage = createMockStorage({
      [SHORTCUTS_STORAGE_KEY]: JSON.stringify({
        'focus-nav': 'mod+m',
      }),
    });

    const loaded = loadShortcutBindings(storage);
    expect(loaded['focus-nav']).toBe('m');
  });

  it('does not migrate stored mod+m for focus-nav when another shortcut is already saved as m', () => {
    const storage = createMockStorage({
      [SHORTCUTS_STORAGE_KEY]: JSON.stringify({
        'focus-nav': 'mod+m',
        'nav-home': 'm',
      }),
    });

    const loaded = loadShortcutBindings(storage);
    expect(loaded['focus-nav']).toBe('mod+m');
    expect(loaded['nav-home']).toBe('m');
  });

  it('runs the mod+m -> m migration only once and preserves mod+m on subsequent loads', () => {
    // Samma nyckel som MIGRATION_FLAG_KEY i keyboardShortcuts.ts.
    const migrationFlagKey = `${SHORTCUTS_STORAGE_KEY}:migrated-focus-nav-m`;
    const storage = createMockStorage({
      [SHORTCUTS_STORAGE_KEY]: JSON.stringify({
        'focus-nav': 'mod+m',
      }),
    });

    // Första inläsningen migrerar mod+m -> m och sätter flaggan i localStorage.
    const firstLoad = loadShortcutBindings(storage);
    expect(firstLoad['focus-nav']).toBe('m');
    expect(storage.setItem).toHaveBeenCalledWith(migrationFlagKey, '1');
    expect(storage.getItem(migrationFlagKey)).toBe('1');

    // Andra inläsningen ser att flaggan redan är satt och behåller sparat mod+m.
    const secondLoad = loadShortcutBindings(storage);
    expect(secondLoad['focus-nav']).toBe('mod+m');
  });

  it('does not crash when storage.setItem throws during load', () => {
    const storage = {
      getItem: vi.fn((key: string) =>
        key === SHORTCUTS_STORAGE_KEY ? JSON.stringify({ 'focus-nav': 'mod+m' }) : null,
      ),
      setItem: vi.fn(() => {
        throw new Error('QuotaExceededError');
      }),
    };

    // Ska varken kasta fel när lagring nekas vid migrering eller tom lagring.
    expect(() => loadShortcutBindings(storage)).not.toThrow();
    expect(loadShortcutBindings(storage)['focus-nav']).toBe('m');

    const emptyThrowingStorage = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(() => {
        throw new Error('QuotaExceededError');
      }),
    };
    expect(() => loadShortcutBindings(emptyThrowingStorage)).not.toThrow();
    expect(loadShortcutBindings(emptyThrowingStorage)).toEqual(DEFAULT_SHORTCUT_BINDINGS);
  });
});
