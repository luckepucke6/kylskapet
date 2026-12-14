import { useEffect, useRef } from 'react';
import { dispatchShortcut } from '../components/KeyboardShortcuts/KeyboardShortcutsOverlay';
import {
  BARCODE_FLUSH_DELAY_MS,
  BARCODE_MAX_GAP_MS,
  BARCODE_TOUCH_MAX_GAP_MS,
  EMPTY_BARCODE_BUFFER,
  flushBarcodeBuffer,
  pushBarcodeKey,
  type BarcodeBufferOptions,
} from './barcodeBuffer';
import { getTopModal } from './focus';
import { isEditableTarget } from './keyboardShortcuts';

export interface UseBarcodeInputOptions extends BarcodeBufferOptions {
  onScan: (barcode: string) => void;
  enabled: boolean;
}

// Pekskärm (iPhone, iPad även med tangentbord/styrplatta): Bluetooth-skannrar skickar för
// långsamt för den snäva gränsen, och sifferkortkommandon behövs inte där.
function isTouchDevice(): boolean {
  return navigator.maxTouchPoints > 0 ||
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
}

// Ark som själva tar emot streckkoder (snabbkollen) har data-scan-through. Skanningen släpps
// bara igenom när just det arket är översta modalen.
function isTopModalBlocking(): boolean {
  const top = getTopModal();
  return Boolean(top) && !top?.hasAttribute('data-scan-through');
}

function isBlocked(target: EventTarget | null = null): boolean {
  return (
    isEditableTarget(target) ||
    isEditableTarget(document.activeElement) ||
    isTopModalBlocking() ||
    Boolean(document.querySelector('[data-shortcut-recording="true"]'))
  );
}

export function useBarcodeInput({
  onScan,
  enabled,
  minLength = 8,
  maxLength = 14,
  maxGapMs,
  shortcuts,
}: UseBarcodeInputOptions): void {
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    if (!enabled) return;

    const touch = isTouchDevice();
    const gapMs = maxGapMs ?? (touch ? BARCODE_TOUCH_MAX_GAP_MS : BARCODE_MAX_GAP_MS);
    const allowShortcuts = shortcuts ?? !touch;
    let buffer = EMPTY_BARCODE_BUFFER;
    let timer: number | undefined;
    const flushDelay = Math.max(BARCODE_FLUSH_DELAY_MS, gapMs);

    function reset() {
      window.clearTimeout(timer);
      buffer = EMPTY_BARCODE_BUFFER;
    }

    function flush() {
      if (isBlocked()) {
        reset();
        return;
      }

      const now = performance.now();
      const result = flushBarcodeBuffer(buffer, now, flushDelay, allowShortcuts);
      buffer = result.buffer;
      if (buffer.digits) {
        timer = window.setTimeout(flush, Math.ceil(flushDelay - (now - buffer.lastAt)));
      }
      if (result.shortcut) dispatchShortcut(result.shortcut);
    }

    function onFocusIn(event: FocusEvent) {
      if (isEditableTarget(event.target)) reset();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (isBlocked(event.target)) {
        reset();
        return;
      }
      // Låt kortkommandon med modifierare och pågående textkomposition passera.
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.repeat) return;

      window.clearTimeout(timer);
      const result = pushBarcodeKey(buffer, event.key, performance.now(), {
        minLength,
        maxLength,
        maxGapMs: gapMs,
        shortcuts: allowShortcuts,
      });
      buffer = result.buffer;

      if (result.consumed) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      if (buffer.digits) timer = window.setTimeout(flush, flushDelay);
      if (result.shortcut) dispatchShortcut(result.shortcut);
      if (result.scan) onScanRef.current(result.scan);
    }

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('blur', reset);
      reset();
    };
  }, [enabled, minLength, maxLength, maxGapMs, shortcuts]);
}
