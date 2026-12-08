import { MODAL_SELECTOR, getTopModal, isTabbable } from './focus';

export type SpatialDirection = 'up' | 'down' | 'left' | 'right';

export interface Rect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SpatialCandidate<T = unknown> {
  item: T;
  rect: Rect;
}

const EPSILON = 2;

// Begränsar vertikala hopp så att större förflyttningar lämnas åt sidscrollen.
export function isWithinSpatialNavDistance(
  current: Rect,
  candidate: Rect,
  direction: SpatialDirection,
  maxDistance: number,
): boolean {
  if (direction === 'down') return candidate.top - current.bottom <= maxDistance;
  if (direction === 'up') return current.top - candidate.bottom <= maxDistance;
  return true;
}

export function keyToDirection(key: string): SpatialDirection | null {
  switch (key) {
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case 'ArrowLeft':
      return 'left';
    case 'ArrowRight':
      return 'right';
    default:
      return null;
  }
}

/**
 * Tillåter ↑/↓ att lämna enradiga text-/nummerfält (t.ex. Namn eller Stepper)
 * utan Tab/Esc, men behåller normalt beteende i textarea, select och öppna comboboxar.
 */
export function canArrowEscapeInput(target: EventTarget | null, direction: SpatialDirection): boolean {
  if (direction !== 'up' && direction !== 'down') return false;
  if (!target || typeof target !== 'object') return false;

  const el = target as {
    tagName?: unknown;
    type?: unknown;
    isContentEditable?: unknown;
    getAttribute?: (name: string) => string | null;
  };
  if (el.isContentEditable === true) return false;
  if (typeof el.tagName !== 'string' || el.tagName.toUpperCase() !== 'INPUT') return false;

  const role = el.getAttribute?.('role');
  const expanded = el.getAttribute?.('aria-expanded');
  if (role === 'combobox' && expanded === 'true') return false;

  const type = typeof el.type === 'string' ? el.type.toLowerCase() : 'text';
  if (type === 'range' || type === 'date' || type === 'time' || type === 'datetime-local') {
    return false;
  }

  return true;
}

/**
 * Väljer närmaste element i given riktning utifrån position och storlek.
 * Horisontell förflyttning (←/→) håller sig i första hand till samma rad.
 */
export function findNextSpatialCandidate<T>(
  current: Rect,
  candidates: readonly SpatialCandidate<T>[],
  direction: SpatialDirection,
): T | null {
  const cx = (current.left + current.right) / 2;
  const cy = (current.top + current.bottom) / 2;

  let bestItem: T | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const r = candidate.rect;
    if (r.width <= 0 || r.height <= 0) continue;

    const tx = (r.left + r.right) / 2;
    const ty = (r.top + r.bottom) / 2;

    if (direction === 'right') {
      if (tx <= cx + EPSILON) continue;
      if (r.left < current.left + EPSILON && r.right <= current.right + EPSILON) continue;
    } else if (direction === 'left') {
      if (tx >= cx - EPSILON) continue;
      if (r.right > current.right - EPSILON && r.left >= current.left - EPSILON) continue;
    } else if (direction === 'down') {
      if (ty <= cy + EPSILON) continue;
      if (r.top < current.top + EPSILON && r.bottom <= current.bottom + EPSILON) continue;
    } else if (direction === 'up') {
      if (ty >= cy - EPSILON) continue;
      if (r.bottom > current.bottom - EPSILON && r.top >= current.top - EPSILON) continue;
    }

    let primary: number;
    let secondary: number;

    if (direction === 'left' || direction === 'right') {
      const verticalOverlap = Math.min(current.bottom, r.bottom) - Math.max(current.top, r.top);
      const maxRowTolerance = Math.max(current.height, r.height);
      if (verticalOverlap <= 0 && Math.abs(ty - cy) > maxRowTolerance) {
        continue;
      }
      primary = direction === 'right'
        ? Math.max(0, r.left - current.right) + Math.max(0, tx - cx) * 0.1
        : Math.max(0, current.left - r.right) + Math.max(0, cx - tx) * 0.1;
      secondary = verticalOverlap > 0 ? 0 : Math.abs(ty - cy) * 3;
    } else {
      const horizontalOverlap = Math.min(current.right, r.right) - Math.max(current.left, r.left);
      primary = direction === 'down'
        ? Math.max(0, r.top - current.bottom) + Math.max(0, ty - cy) * 0.1
        : Math.max(0, current.top - r.bottom) + Math.max(0, cy - ty) * 0.1;
      secondary = horizontalOverlap > 0
        ? Math.abs(tx - cx) * 0.25
        : Math.abs(tx - cx) * 2.5;
    }

    const score = primary + secondary;
    if (score < bestScore) {
      bestScore = score;
      bestItem = candidate.item;
    }
  }

  return bestItem;
}

const SPATIAL_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function getSpatialScope(): HTMLElement | null {
  const topModal = getTopModal();
  if (topModal) {
    // Kommandopalett, bildzoom och streckkodsskanner hanterar sina egna tangenter.
    if (topModal.hasAttribute('data-no-spatial-nav')) return null;
    return topModal;
  }
  return document.getElementById('main-content');
}

export function getSpatialCandidates(scope: HTMLElement): HTMLElement[] {
  const inModal = scope.matches(MODAL_SELECTOR);
  return Array.from(scope.querySelectorAll<HTMLElement>(SPATIAL_SELECTOR)).filter((el) => {
    if (!inModal && el.closest('[data-main-nav="true"]')) return false;
    if (el.classList.contains('sk-skip-link')) return false;
    // Utesluter tabIndex=-1, dolda och inerta element.
    if (!isTabbable(el)) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

export function moveSpatialFocus(direction: SpatialDirection): boolean {
  const scope = getSpatialScope();
  if (!scope) return false;

  const elements = getSpatialCandidates(scope);
  if (!elements.length) return false;

  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  // Aktivt element helt utanför viewporten behandlas som "inget fokus".
  const activeRect = active ? active.getBoundingClientRect() : null;
  const activeOffscreen = activeRect
    ? activeRect.bottom <= 0 || activeRect.top >= window.innerHeight
    : false;
  if (!active || active === scope || active === document.body || !scope.contains(active) || activeOffscreen) {
    // Välj bara synliga element så webbläsaren kan scrolla när inget syns.
    const visibleElements = elements.filter((el) => {
      const rect = el.getBoundingClientRect();
      return (
        rect.bottom > 0 && rect.top < window.innerHeight &&
        rect.right > 0 && rect.left < window.innerWidth
      );
    });
    if (!visibleElements.length) return false;

    const fallback = direction === 'up' || direction === 'left'
      ? visibleElements[visibleElements.length - 1]
      : visibleElements[0];
    fallback.focus();
    fallback.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }

  const currentRect = active.getBoundingClientRect();
  const candidates: SpatialCandidate<HTMLElement>[] = elements
    .filter((el) => el !== active)
    .map((el) => ({ item: el, rect: el.getBoundingClientRect() }));

  const next = findNextSpatialCandidate(currentRect, candidates, direction);
  if (!next) return false;
  if (!isWithinSpatialNavDistance(currentRect, next.getBoundingClientRect(), direction, window.innerHeight)) {
    return false;
  }

  next.focus();
  next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
}
