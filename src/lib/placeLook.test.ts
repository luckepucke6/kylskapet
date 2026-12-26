import { describe, expect, it } from 'vitest';
import { getPlaceLook } from './placeLook';

// Bygger de förväntade färgvariablerna för en plats.
const colors = (token: string) => ({
  color: `var(--color-place-${token})`,
  onColor: `var(--color-place-${token}-on)`,
  soft: `var(--color-place-${token}-soft)`,
});

describe('getPlaceLook', () => {
  // Kända platser får sina egna färger.
  it.each([
    ['kyl', 'fridge'],
    ['frys', 'freezer'],
    ['skafferi', 'pantry'],
    ['kryddhylla', 'spice'],
    ['fruktskål', 'fruit'],
  ])('%s ger färgerna för %s', (name, token) => {
    expect(getPlaceLook(name)).toMatchObject(colors(token));
  });

  // De två namnen på kryddor ska se likadana ut.
  it('kryddor ger samma som kryddhylla', () => {
    expect(getPlaceLook('kryddor')).toEqual(getPlaceLook('kryddhylla'));
  });

  // Matchningen bryr sig inte om versaler.
  it.each([
    ['KYL', 'kyl'],
    ['Fruktskål', 'fruktskål'],
    ['FRUKTSKÅL', 'fruktskål'],
  ])('%s matchar %s', (name, lower) => {
    expect(getPlaceLook(name)).toEqual(getPlaceLook(lower));
  });

  // Allt annat får reservutseendet, även namn som finns på vanliga objekt.
  it.each(['egen plats', 'okänt namn', '', 'constructor'])('"%s" ger reservutseendet', (name) => {
    expect(getPlaceLook(name)).toEqual({
      icon: 'cabinet',
      illustration: 'empty-pantry',
      ...colors('custom-1'),
    });
  });
});
