import { useEffect, useRef, type RefObject } from 'react';
import { getTopModal, isTabbable } from './focus';

export const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  // Filtrera bort element med tabIndex=-1 samt dolda/inerta element.
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isTabbable);
}

function isTopmostModal(container: HTMLElement): boolean {
  const top = getTopModal();
  if (!top) return true;
  return top === container || top.contains(container);
}

export interface FocusTrapOptions {
  /** Om fokusfällan är aktiv (standard: true). */
  active?: boolean;
  /** Anropas vid Escape när denna dialog är överst. */
  onEscape?: () => void;
  /** Fokusera första fokusbara elementet vid öppning i stället för behållaren själv. */
  focusFirst?: boolean;
  /** Återställ fokus till tidigare element vid stängning (standard: true). */
  restoreFocus?: boolean;
}

/**
 * Håller tangentbordsfokus (Tab / Shift+Tab) inne i en dialog, hanterar Escape
 * och återställer fokus till det tidigare elementet när dialogen stängs.
 */
export function useFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  { active = true, onEscape, focusFirst = false, restoreFocus = true }: FocusTrapOptions = {},
) {
  const onEscapeRef = useRef(onEscape);
  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (focusFirst) {
      const first = getFocusableElements(container)[0];
      (first ?? container).focus({ preventScroll: true });
    } else if (!container.contains(document.activeElement)) {
      container.focus({ preventScroll: true });
    }

    function onKeyDown(event: KeyboardEvent) {
      const current = containerRef.current;
      if (!current || !isTopmostModal(current)) return;

      if (event.key === 'Escape' && onEscapeRef.current) {
        event.preventDefault();
        event.stopPropagation();
        onEscapeRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const nodes = getFocusableElements(current);
      if (!nodes.length) {
        event.preventDefault();
        current.focus({ preventScroll: true });
        return;
      }

      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const activeEl = document.activeElement;

      if (!current.contains(activeEl)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (event.shiftKey && (activeEl === first || activeEl === current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && activeEl === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (restoreFocus && previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [active, containerRef, focusFirst, restoreFocus]);
}
