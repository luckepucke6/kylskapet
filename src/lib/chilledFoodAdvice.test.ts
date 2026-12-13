import { describe, expect, it } from 'vitest';
import { getChilledFoodAdvice } from './chilledFoodAdvice';

const T = '2026-12-13T10:00:00Z';

describe('getChilledFoodAdvice', () => {
  it('råd för kokt pasta har källa, villkor och granskningsdatum', () => {
    const { advice } = getChilledFoodAdvice('fridge', T, 'kokt pasta');
    expect(advice?.source).toBeTruthy();
    expect(advice?.url).toMatch(/^https:\/\//);
    expect(advice?.conditions.cooling).toBeTruthy();
    expect(advice?.conditions.temperatureCelsius).toBeGreaterThan(0);
    expect(advice?.reviewedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('potatismos ger råd, oavsett versaler och blanksteg', () => {
    expect(getChilledFoodAdvice('fridge', T, '  Potatismos ').advice).not.toBeNull();
  });

  it('inget råd för okänd förvaring', () => {
    expect(getChilledFoodAdvice(undefined, null, 'kokt pasta').advice).toBeNull();
    expect(getChilledFoodAdvice('fridge', null, 'kokt pasta').advice).toBeNull();
    expect(getChilledFoodAdvice(undefined, T, 'kokt pasta').advice).toBeNull();
  });

  it('flytt till frys eller skafferi pausar rådet', () => {
    const frozen = getChilledFoodAdvice('freezer', T, 'kokt pasta');
    expect(frozen.advice).toBeNull();
    expect(frozen.explanation).toMatch(/pausat/);
    expect(getChilledFoodAdvice('pantry', null, 'kokt pasta').advice).toBeNull();
  });

  it('okänd mattyp ger null med förklaring och manuellt val', () => {
    for (const name of ['Matlåda', 'kokt pasta med sås', undefined]) {
      const out = getChilledFoodAdvice('fridge', T, name);
      expect(out.advice).toBeNull();
      expect(out.explanation).toMatch(/själv/);
    }
  });

  it('ingen garanterad slutdag eller dagsantal', () => {
    const out = getChilledFoodAdvice('fridge', T, 'kokt pasta');
    const text = JSON.stringify(out);
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}.*(slut|sista)/i);
    expect(out.advice).not.toHaveProperty('days');
    expect(out.advice).not.toHaveProperty('expiresOn');
    expect(text).not.toMatch(/(håller|säker|garanter)\w* (i )?\d+ dag/i);
    expect(out.explanation).toMatch(/själv/);
  });

  it('kokt ris och tillagad kyckling ger null och manuellt val', () => {
    for (const name of ['kokt ris', 'tillagad kyckling']) {
      const out = getChilledFoodAdvice('fridge', T, name);
      expect(out.advice).toBeNull();
      expect(out.explanation).toMatch(/själv/);
    }
  });
});
