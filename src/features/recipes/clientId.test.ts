import { describe, expect, it, vi } from 'vitest';
import { makeClientId, withClientId } from './clientId';
import type { Recipe } from './usage';

const base = { title: 'Soppa' } as Recipe;

describe('clientId', () => {
  it('ger unika id', () => {
    expect(makeClientId()).not.toBe(makeClientId());
  });

  it('behåller befintligt id och ändrar inte originalet', () => {
    const a = withClientId(base);
    expect(a.clientId).toBeTruthy();
    expect(withClientId(a).clientId).toBe(a.clientId);
    expect(base.clientId).toBeUndefined();
  });

  it('faller tillbaka när randomUUID saknas', () => {
    vi.stubGlobal('crypto', {});
    expect(makeClientId()).toMatch(/^local-/);
    vi.unstubAllGlobals();
  });
});
