import { describe, expect, it } from 'vitest';
import { isEditableTarget, resolveShortcutAction } from './keyboardShortcuts';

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
    target: unknown;
  }> = {},
): ShortcutEventInput {
  return {
    key: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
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
});
