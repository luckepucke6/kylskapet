import { describe, expect, it } from 'vitest';
import {
  EMPTY_BARCODE_BUFFER,
  flushBarcodeBuffer,
  pushBarcodeKey,
} from './barcodeBuffer';

describe('barcodeBuffer', () => {
  it('buffers digits and starts a fresh buffer after a gap over 50 ms', () => {
    const first = pushBarcodeKey(EMPTY_BARCODE_BUFFER, '1', 0);
    const second = pushBarcodeKey(first.buffer, '2', 10);
    const afterGap = pushBarcodeKey(second.buffer, '3', 61);

    expect(first.buffer.digits).toBe('1');
    expect(second.buffer.digits).toBe('12');
    expect(afterGap.buffer.digits).toBe('3');
  });

  it.each([8, 14])('accepts Enter after a %i-digit scan', (length) => {
    let buffer = EMPTY_BARCODE_BUFFER;
    for (let index = 0; index < length; index += 1) {
      buffer = pushBarcodeKey(buffer, String(index % 10), index * 10).buffer;
    }

    const result = pushBarcodeKey(buffer, 'Enter', length * 10);

    expect(result.scan).toBe(Array.from({ length }, (_, index) => String(index % 10)).join(''));
    expect(result.consumed).toBe(true);
  });

  it('does not scan codes that are too short or too long', () => {
    let shortBuffer = EMPTY_BARCODE_BUFFER;
    for (let index = 0; index < 7; index += 1) {
      shortBuffer = pushBarcodeKey(shortBuffer, String(index), index * 10).buffer;
    }
    expect(pushBarcodeKey(shortBuffer, 'Enter', 70).scan).toBeUndefined();

    let longBuffer = EMPTY_BARCODE_BUFFER;
    for (let index = 0; index < 15; index += 1) {
      longBuffer = pushBarcodeKey(longBuffer, String(index % 10), index * 10).buffer;
    }
    expect(pushBarcodeKey(longBuffer, 'Enter', 150).scan).toBeUndefined();
  });

  it('flushes a single digit as a shortcut after the delay', () => {
    const buffer = pushBarcodeKey(EMPTY_BARCODE_BUFFER, '4', 100).buffer;

    expect(flushBarcodeBuffer(buffer, 159).buffer).toBe(buffer);
    expect(flushBarcodeBuffer(buffer, 159).shortcut).toBeUndefined();
    expect(flushBarcodeBuffer(buffer, 160)).toMatchObject({
      buffer: EMPTY_BARCODE_BUFFER,
      consumed: false,
      shortcut: '4',
    });
  });
});
