import { describe, expect, it } from 'vitest';
import { brandFromOff, filterBrandSuggestions, MAX_BRAND_LENGTH, trimBrand } from './brandSuggestions';

describe('filterBrandSuggestions', () => {
  it('ger inga förslag under två tecken', () => {
    expect(filterBrandSuggestions(['Arla'], '')).toEqual([]);
    expect(filterBrandSuggestions(['Arla'], ' a ')).toEqual([]);
  });

  it('ger högst fem förslag', () => {
    const brands = ['Ab1', 'Ab2', 'Ab3', 'Ab4', 'Ab5', 'Ab6', 'Ab7'];
    expect(filterBrandSuggestions(brands, 'ab')).toHaveLength(5);
  });

  it('är unika efter trimning och svensk skiftlägesnormalisering', () => {
    expect(filterBrandSuggestions(['Åhléns', ' åhléns ', 'ÅHLÉNS', 'Ärtor', 'ärtor', 'Öl', 'öl'], 'ö'.repeat(1) + 'l'))
      .toEqual(['Öl']);
    expect(filterBrandSuggestions(['Åhléns', ' åhléns ', 'ÅHLÉNS'], 'åh')).toEqual(['Åhléns']);
    expect(filterBrandSuggestions(['Ärtor', 'ärtor'], 'ÄR')).toEqual(['Ärtor']);
  });

  it('lägger prefixträffar före delträffar och sa ger Santa Maria först', () => {
    expect(filterBrandSuggestions(['Rosa Sås', 'Santa Maria', 'Basa'], 'sa')).toEqual(['Santa Maria', 'Rosa Sås', 'Basa']);
  });

  it('ignorerar tomma, blanka och null-värden', () => {
    expect(filterBrandSuggestions([null, '', '   ', 'Arla'], 'ar')).toEqual(['Arla']);
  });

  it('kapar märken till 80 tecken', () => {
    const [result] = filterBrandSuggestions(['ab' + 'x'.repeat(100)], 'ab');
    expect(Array.from(result)).toHaveLength(MAX_BRAND_LENGTH);
  });
});

describe('trimBrand', () => {
  it('ger null för tomt och blankt', () => {
    expect(trimBrand(null)).toBeNull();
    expect(trimBrand('  ')).toBeNull();
    expect(trimBrand('  Arla ')).toBe('Arla');
  });
});

describe('brandFromOff', () => {
  it('ger värdet för ett entydigt märke', () => {
    expect(brandFromOff(' Arla ')).toBe('Arla');
  });

  it('ger värdet när samma märke upprepas, annars null för flera märken', () => {
    expect(brandFromOff('Arla, arla')).toBe('Arla');
    expect(brandFromOff('Arla, Valio')).toBeNull();
  });

  it('ger null för tomt, blankt, null och icke-text', () => {
    expect(brandFromOff('')).toBeNull();
    expect(brandFromOff(' , ')).toBeNull();
    expect(brandFromOff(null)).toBeNull();
    expect(brandFromOff(undefined)).toBeNull();
    expect(brandFromOff(42)).toBeNull();
  });
});
