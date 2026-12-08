import { useCallback, useEffect, useState } from 'react';
import {
  assignShortcutBinding,
  DEFAULT_SHORTCUT_BINDINGS,
  loadShortcutBindings,
  saveShortcutBindings,
  SHORTCUTS_CHANGED_EVENT,
  SHORTCUTS_STORAGE_KEY,
  type ShortcutBinding,
  type ShortcutBindings,
  type ShortcutId,
} from '../../lib/keyboardShortcuts';

export function useShortcutBindings() {
  const [bindings, setBindings] = useState<ShortcutBindings>(() => loadShortcutBindings());

  useEffect(() => {
    function sync() {
      setBindings(loadShortcutBindings());
    }
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === SHORTCUTS_STORAGE_KEY) {
        sync();
      }
    }
    window.addEventListener(SHORTCUTS_CHANGED_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SHORTCUTS_CHANGED_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setBinding = useCallback((id: ShortcutId, binding: ShortcutBinding) => {
    const current = loadShortcutBindings();
    const result = assignShortcutBinding(current, id, binding);
    saveShortcutBindings(result.bindings);
    setBindings(result.bindings);
    return result;
  }, []);

  const resetBindings = useCallback(() => {
    const defaults = { ...DEFAULT_SHORTCUT_BINDINGS };
    saveShortcutBindings(defaults);
    setBindings(defaults);
  }, []);

  return { bindings, setBinding, resetBindings };
}
