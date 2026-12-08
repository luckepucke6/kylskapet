// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODAL_SELECTOR, getTopModal, isInert, isTabbable } from './focus';

function mockVisibleRect(el: HTMLElement) {
  const rect = {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 100,
    bottom: 24,
    width: 100,
    height: 24,
    toJSON: () => ({}),
  } as DOMRect;
  return vi.spyOn(el, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
}

describe('focus helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  describe('isTabbable', () => {
    it('returns true for a visible element with tabIndex >= 0', () => {
      const btn = document.createElement('button');
      btn.textContent = 'Spara';
      document.body.appendChild(btn);
      mockVisibleRect(btn);

      expect(isTabbable(btn)).toBe(true);
    });

    it('returns false when element has no client rects (invisible)', () => {
      const btn = document.createElement('button');
      document.body.appendChild(btn);
      vi.spyOn(btn, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);

      expect(isTabbable(btn)).toBe(false);
    });

    it('returns false when tabIndex is -1', () => {
      const btn = document.createElement('button');
      btn.tabIndex = -1;
      document.body.appendChild(btn);
      mockVisibleRect(btn);

      expect(isTabbable(btn)).toBe(false);
    });

    it('returns false when element or ancestor has [inert]', () => {
      const wrapper = document.createElement('div');
      wrapper.setAttribute('inert', '');
      const btn = document.createElement('button');
      wrapper.appendChild(btn);
      document.body.appendChild(wrapper);
      mockVisibleRect(btn);

      expect(isTabbable(btn)).toBe(false);

      wrapper.removeAttribute('inert');
      btn.setAttribute('inert', '');
      expect(isTabbable(btn)).toBe(false);
    });

    it('returns false when element or ancestor has [hidden]', () => {
      const wrapper = document.createElement('div');
      wrapper.hidden = true;
      const btn = document.createElement('button');
      wrapper.appendChild(btn);
      document.body.appendChild(wrapper);
      mockVisibleRect(btn);

      expect(isTabbable(btn)).toBe(false);

      wrapper.hidden = false;
      btn.hidden = true;
      expect(isTabbable(btn)).toBe(false);
    });

    it('returns false when element or ancestor has aria-hidden="true"', () => {
      const wrapper = document.createElement('div');
      wrapper.setAttribute('aria-hidden', 'true');
      const btn = document.createElement('button');
      wrapper.appendChild(btn);
      document.body.appendChild(wrapper);
      mockVisibleRect(btn);

      expect(isTabbable(btn)).toBe(false);

      wrapper.removeAttribute('aria-hidden');
      btn.setAttribute('aria-hidden', 'true');
      expect(isTabbable(btn)).toBe(false);
    });

    it('returns false for input inside a disabled fieldset', () => {
      // Ett input-element inuti <fieldset disabled> matchar :disabled trots att attributet saknas på input.
      const fieldset = document.createElement('fieldset');
      fieldset.disabled = true;
      const input = document.createElement('input');
      fieldset.appendChild(input);
      document.body.appendChild(fieldset);
      mockVisibleRect(input);

      expect(isTabbable(input)).toBe(false);
    });

    it('returns false when element has visibility: hidden', () => {
      // Element med visibility: hidden har layoutrutor men ska inte vara tabbbara.
      const btn = document.createElement('button');
      btn.style.visibility = 'hidden';
      document.body.appendChild(btn);
      mockVisibleRect(btn);

      expect(isTabbable(btn)).toBe(false);
    });

    it('returns false for a disabled button with tabindex="0"', () => {
      // Även med explicit tabindex=0 ska en disabled-knapp inte vara tabbbar.
      const btn = document.createElement('button');
      btn.disabled = true;
      btn.setAttribute('tabindex', '0');
      document.body.appendChild(btn);
      mockVisibleRect(btn);

      expect(isTabbable(btn)).toBe(false);
    });
  });

  describe('isInert', () => {
    it('returns true when element is inside [inert] and false otherwise', () => {
      const wrapper = document.createElement('div');
      wrapper.setAttribute('inert', '');
      const child = document.createElement('button');
      wrapper.appendChild(child);
      document.body.appendChild(wrapper);

      expect(isInert(child)).toBe(true);
      expect(isInert(wrapper)).toBe(true);

      wrapper.removeAttribute('inert');
      expect(isInert(child)).toBe(false);
    });
  });

  describe('getTopModal and MODAL_SELECTOR', () => {
    it('returns null when no modal is open', () => {
      document.body.innerHTML = '<div id="main-content"><button>Ok</button></div>';
      expect(getTopModal()).toBeNull();
    });

    it('returns the last matching modal in document order', () => {
      const first = document.createElement('div');
      first.setAttribute('aria-modal', 'true');
      const second = document.createElement('div');
      second.setAttribute('aria-modal', 'true');
      document.body.append(first, second);

      expect(getTopModal()).toBe(second);
    });

    it('matches data-modal-open="true" modals as well', () => {
      const ariaModal = document.createElement('div');
      ariaModal.setAttribute('aria-modal', 'true');
      const dataModal = document.createElement('div');
      dataModal.setAttribute('data-modal-open', 'true');
      document.body.append(ariaModal, dataModal);

      expect(dataModal.matches(MODAL_SELECTOR)).toBe(true);
      expect(getTopModal()).toBe(dataModal);
    });
  });
});
