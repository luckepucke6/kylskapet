/** Selektor för öppna modaler (aria-modal eller data-modal-open). */
export const MODAL_SELECTOR = '[aria-modal="true"], [data-modal-open="true"]';

/** Returnerar översta modalen (sista matchen i dokumentet), annars null. */
export function getTopModal(): HTMLElement | null {
  const modals = document.querySelectorAll<HTMLElement>(MODAL_SELECTOR);
  return modals.length ? modals[modals.length - 1] : null;
}

/**
 * Om elementet faktiskt kan nås med Tab: tabIndex >= 0, inte dolt/inert
 * och synligt (har layoutrutor). Disabled-kontroller utesluts av selektorerna.
 */
export function isTabbable(el: HTMLElement): boolean {
  return (
    el.tabIndex >= 0 &&
    // :disabled fångar även kontroller i <fieldset disabled>.
    !el.matches(':disabled') &&
    !el.closest('[inert],[hidden],[aria-hidden="true"]') &&
    el.getClientRects().length > 0 &&
    getComputedStyle(el).visibility !== 'hidden'
  );
}

/** Om elementet ligger inom en inert subtree (t.ex. avgående sida under sidbyte). */
export function isInert(el: Element): boolean {
  return el.closest('[inert]') !== null;
}
