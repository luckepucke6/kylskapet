export interface BarcodeBufferOptions {
  minLength?: number;
  maxLength?: number;
  maxGapMs?: number;
}

export interface BarcodeBuffer {
  digits: string;
  lastAt: number;
  invalid: boolean;
}

export const EMPTY_BARCODE_BUFFER: BarcodeBuffer = { digits: '', lastAt: 0, invalid: false };
export const BARCODE_FLUSH_DELAY_MS = 60;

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
  { minLength = 8, maxLength = 14, maxGapMs = 50 }: BarcodeBufferOptions = {},
): BarcodeBufferResult {
  const gap = now - buffer.lastAt;
  const shortcut = !buffer.invalid && buffer.digits.length === 1 ? buffer.digits : undefined;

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

  if (
    key === 'Enter' && buffer.digits && !buffer.invalid && gap < maxGapMs &&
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
): BarcodeBufferResult {
  if (!buffer.digits || now - buffer.lastAt < delayMs) {
    return { buffer, consumed: false };
  }

  return {
    buffer: EMPTY_BARCODE_BUFFER,
    consumed: false,
    shortcut: !buffer.invalid && buffer.digits.length === 1 ? buffer.digits : undefined,
  };
}
