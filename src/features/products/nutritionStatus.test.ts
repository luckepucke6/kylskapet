import { describe, expect, it } from 'vitest';
import { baseFromNutrition, nutritionStatus } from './nutritionStatus';
import type { BaseNutrition } from './types';

const base: BaseNutrition = {
  kcal: 250,
  protein: 8,
  carbs: 40,
  fat: 7,
  sugar: 5,
  salt: null,
  fiber: null,
};

describe('nutritionStatus', () => {
  it.each(['kcal', 'protein', 'carbs', 'fat'] as const)('ger incomplete när %s saknas', (field) => {
    expect(nutritionStatus({ ...base, [field]: null })).toBe('incomplete');
  });

  it('ger incomplete före suspect', () => {
    expect(nutritionStatus({ ...base, protein: null, kcal: 901, sugar: 101 })).toBe('incomplete');
  });

  it('ger ok för rimliga värden', () => {
    expect(nutritionStatus(base)).toBe('ok');
  });

  // Makrona motsvarar 255 kcal. Små exempel isolerar den fasta toleransen.
  it.each([
    { kcal: 340, status: 'ok' },
    { kcal: 341, status: 'suspect' },
    { kcal: 204, status: 'ok' },
    { kcal: 203, status: 'suspect' },
  ])('ger $status vid $kcal kcal kring 25-procentsgränsen', ({ kcal, status }) => {
    expect(nutritionStatus({ ...base, kcal })).toBe(status);
  });

  it.each([
    { kcal: 80, status: 'ok' },
    { kcal: 81, status: 'suspect' },
    { kcal: 160, status: 'ok', carbs: 30 },
    { kcal: 160, status: 'suspect', carbs: 29.75 },
  ])('ger $status vid $kcal kcal kring 40 kcal-gränsen', ({ kcal, status, carbs = 10 }) => {
    expect(nutritionStatus({ ...base, kcal, protein: 0, carbs, fat: 0 })).toBe(status);
  });

  it.each([
    { fat: 0, status: 'ok' },
    { fat: 1, status: 'suspect' },
  ])('ger $status vid 0 kcal och $fat g fett', ({ fat, status }) => {
    expect(nutritionStatus({ ...base, kcal: 0, protein: 0, carbs: 0, sugar: null, fat })).toBe(status);
  });

  it.each([
    { sugar: 40, status: 'ok' },
    { sugar: 40.1, status: 'suspect' },
  ])('ger $status vid $sugar g socker och 40 g kolhydrater', ({ sugar, status }) => {
    expect(nutritionStatus({ ...base, sugar })).toBe(status);
  });

  it('godtar 100 g men flaggar högre värden', () => {
    expect(nutritionStatus({ ...base, fiber: 100 })).toBe('ok');
    expect(nutritionStatus({ ...base, fiber: 100.1 })).toBe('suspect');
  });

  it('godtar 900 kcal men flaggar högre värden', () => {
    const nutrition = { ...base, kcal: 900, protein: 0, carbs: 0, sugar: 0, fat: 100 };
    expect(nutritionStatus(nutrition)).toBe('ok');
    expect(nutritionStatus({ ...nutrition, kcal: 901 })).toBe('suspect');
  });

  it('godtar makrosumman 105 g men flaggar högre summor', () => {
    const nutrition = { ...base, kcal: 445, protein: 10, carbs: 90, fat: 5 };
    expect(nutritionStatus(nutrition)).toBe('ok');
    expect(nutritionStatus({ ...nutrition, protein: 10.1 })).toBe('suspect');
  });
});

describe('baseFromNutrition', () => {
  it('mappar värden per 100 g och bevarar null', () => {
    expect(baseFromNutrition({
      nutriscore: 'b',
      nova: 2,
      per100: {
        energyKcal: 250,
        protein: 8,
        carbs: 40,
        fat: 7,
        sugars: 5,
        salt: 0.3,
        fiber: null,
        saturatedFat: 2,
      },
    })).toEqual({ ...base, salt: 0.3 });
  });
});
