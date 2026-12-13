import type { PlaceKind } from '../features/inventory/types';

const PASTA_AND_MASH_ADVICE = {
  source: 'Livsmedelsverket',
  url: 'https://fragor.livsmedelsverket.se/org/livsmedelsverket/d/nedkylning-av-ris-pasta-och-potatismos/',
  conditions: {
    cooling: 'Kyl ner maten snabbt, inom två timmar efter tillagning',
    temperatureCelsius: 4,
  },
  reviewedOn: '2026-12-13',
} as const;

export function getChilledFoodAdvice(placeKind: PlaceKind | undefined, chilledAt: string | null, itemName?: string) {
  if (placeKind && placeKind !== 'fridge') {
    return { advice: null, explanation: 'Kylrådet är pausat. Välj själv när du vill bli påmind.' };
  }
  if (placeKind !== 'fridge' || !chilledAt) {
    return { advice: null, explanation: 'Kylförvaringen är okänd. Välj själv när du vill bli påmind.' };
  }
  // Matcha hela namnet så att rådet inte används för blandade rätter.
  const foodType = itemName?.trim().toLocaleLowerCase('sv');
  if (foodType !== 'kokt pasta' && foodType !== 'potatismos') {
    return { advice: null, explanation: 'Det saknas ett specifikt kylråd i appen för den här mattypen. Välj själv när du vill bli påmind.' };
  }
  return {
    advice: { ...PASTA_AND_MASH_ADVICE, foodType },
    explanation: 'Välj påminnelsedag själv. Hållbarheten beror på maten och hur den har förvarats.',
  };
}
