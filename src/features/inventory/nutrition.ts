import type { Nutrition } from './types';

export function assessNutrition(
  n: Nutrition,
): { verdict: 'good' | 'ok' | 'bad'; reasons: { good: boolean; text: string }[] } {
  const values = Object.values(n.per100);
  if (n.nutriscore === null && n.nova === null && values.every((value) => value === null)) {
    return { verdict: 'ok', reasons: [] };
  }

  const reasons: { good: boolean; text: string }[] = [];
  let goodWeight = 0;
  let badWeight = 0;
  const addGood = (text: string, weight = 1) => {
    reasons.push({ good: true, text });
    goodWeight += weight;
  };
  const addBad = (text: string, weight = 1) => {
    reasons.push({ good: false, text });
    badWeight += weight;
  };
  const format = (value: number) =>
    new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 2 }).format(value);

  if (n.per100.sugars !== null) {
    if (n.per100.sugars > 22.5) {
      addBad(`Mycket socker: ${format(n.per100.sugars)} g per 100 g`);
    }
  }
  if (n.per100.saturatedFat !== null) {
    if (n.per100.saturatedFat > 5) {
      addBad(`Mycket mättat fett: ${format(n.per100.saturatedFat)} g per 100 g`);
    } else if (n.per100.saturatedFat <= 1.5) {
      addGood(`Lite mättat fett: ${format(n.per100.saturatedFat)} g per 100 g`);
    }
  }
  if (n.per100.salt !== null) {
    if (n.per100.salt > 1.5) {
      addBad(`Mycket salt: ${format(n.per100.salt)} g per 100 g`);
    } else if (n.per100.salt <= 0.3) {
      addGood(`Lite salt: ${format(n.per100.salt)} g per 100 g`);
    }
  }
  if (n.per100.fiber !== null && n.per100.fiber >= 6) {
    addGood(`Mycket fibrer: ${format(n.per100.fiber)} g per 100 g`);
  }
  if (n.per100.protein !== null && n.per100.protein >= 10) {
    addGood(`Mycket protein: ${format(n.per100.protein)} g per 100 g`);
  }
  if (n.nova === 4) addBad('Ultraprocessad (NOVA 4)');
  if (n.nova === 1) addGood('Obearbetad (NOVA 1)');

  // Nutri-Score has twice the weight of the other individual indicators.
  if (n.nutriscore === 'a' || n.nutriscore === 'b') {
    addGood(`Nutri-Score ${n.nutriscore.toUpperCase()}`, 2);
  } else if (n.nutriscore === 'd' || n.nutriscore === 'e') {
    addBad(`Nutri-Score ${n.nutriscore.toUpperCase()}`, 2);
  }

  const verdict =
    badWeight - goodWeight >= 2 ? 'bad' : goodWeight - badWeight >= 2 ? 'good' : 'ok';
  return { verdict, reasons };
}
