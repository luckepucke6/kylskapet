export interface BarcodeBufferOptions {
  minLength?: number;
  maxLength?: number;
  maxGapMs?: number;
  // Av på pekskärmar: där kommer siffertangenter bara från skannern, och en ensam siffra
  // från en långsam Bluetooth-skanner får inte byta flik.
  shortcuts?: boolean;
}

export interface BarcodeBuffer {
  digits: string;
  lastAt: number;
  invalid: boolean;
}

export const EMPTY_BARCODE_BUFFER: BarcodeBuffer = { digits: '', lastAt: 0, invalid: false };
export const BARCODE_FLUSH_DELAY_MS = 60;
// Längsta glapp mellan tecknen i en skanning. En Bluetooth-skanner mot iPhone gav glapp
// upp till ~400 ms (uppmätt 2026-12-12), så pekskärmar får en mycket större gräns.
export const BARCODE_MAX_GAP_MS = 150;
export const BARCODE_TOUCH_MAX_GAP_MS = 1000;
// Skannern kan avsluta en kod med Enter (CR) eller Tab.
const TERMINATORS = new Set(['Enter', 'Tab']);

export interface BarcodeBufferResult {
  buffer: BarcodeBuffer;
  consumed: boolean;
  scan?: string;
  shortcut?: string;
}

export function pushBarcodeKey(
  buffer: BarcodeBuffer,
  key: string,
  now: number,
  { minLength = 8, maxLength = 14, maxGapMs = BARCODE_MAX_GAP_MS, shortcuts = true }: BarcodeBufferOptions = {},
): BarcodeBufferResult {
  const gap = now - buffer.lastAt;
  const shortcut = shortcuts && !buffer.invalid && buffer.digits.length === 1 ? buffer.digits : undefined;

  if (/^[0-9]$/.test(key)) {
    if (!buffer.digits || gap > maxGapMs) {
      return { buffer: { digits: key, lastAt: now, invalid: false }, consumed: true, shortcut };
    }

    // Behåll början av en för lång följd så att dess slut inte kan bli en egen skanning.
    const tooLong = buffer.digits.length >= maxLength;
    return {
      buffer: {
        digits: tooLong ? buffer.digits : buffer.digits + key,
        lastAt: now,
        invalid: buffer.invalid || tooLong || gap >= maxGapMs,
      },
      consumed: true,
    };
  }

  // Tab tas bara när bufferten håller en giltig kod, så att vanlig fokusnavigering fungerar.
  if (
    TERMINATORS.has(key) && buffer.digits && !buffer.invalid && gap < maxGapMs &&
    buffer.digits.length >= minLength && buffer.digits.length <= maxLength
  ) {
    return { buffer: EMPTY_BARCODE_BUFFER, consumed: true, scan: buffer.digits };
  }

  return { buffer: EMPTY_BARCODE_BUFFER, consumed: false, shortcut };
}

export function flushBarcodeBuffer(
  buffer: BarcodeBuffer,
  now: number,
  delayMs = BARCODE_FLUSH_DELAY_MS,
  shortcuts = true,
): BarcodeBufferResult {
  if (!buffer.digits || now - buffer.lastAt < delayMs) {
    return { buffer, consumed: false };
  }

  return {
    buffer: EMPTY_BARCODE_BUFFER,
    consumed: false,
    shortcut: shortcuts && !buffer.invalid && buffer.digits.length === 1 ? buffer.digits : undefined,
  };
}
