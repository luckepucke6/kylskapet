import { normText } from './allergens';
import { DEFAULT_LIMIT, rankRecipes, type CandidateRecipe, type Pantry, type Profile, type RankedRecipe } from './libraryMatch';

export const CRAVING_SUGGESTIONS: string[] = ['Pasta', 'Soppa', 'Sallad', 'Pannkakor', 'Gryta', 'Ris'];

const RELATED_TERMS = [
  ['pasta', 'spaghetti', 'penne', 'makaron', 'makaroner', 'tagliatelle'],
  ['soppa', 'soppor', 'buljong'],
  ['pannkaka', 'pannkakor', 'plätt', 'plättar'],
];

export function expandCravingTerms(query: string): string[] {
  const terms = normText(query).split(/[\s,]+/).filter(Boolean);
  const expanded = new Set(terms);
  for (const group of RELATED_TERMS) {
    if (group.some((term) => expanded.has(term))) {
      for (const term of group) expanded.add(term);
    }
  }
  return [...expanded];
}

export function searchCandidates(candidates: CandidateRecipe[], query: string): CandidateRecipe[] {
  const terms = expandCravingTerms(query);
  if (terms.length === 0) return candidates;

  return candidates.filter((recipe) => {
    const fields = [recipe.title, ...recipe.tags, ...recipe.ingredients_parsed.map(({ name }) => name)];
    return fields.some((field) => {
      const text = normText(field);
      return terms.some((term) => text.includes(term));
    });
  });
}

export function rankCravingHits(
  candidates: CandidateRecipe[],
  query: string,
  pantry: Pantry,
  profile: Profile,
  { maxMissing, showMore }: { maxMissing: number; showMore: boolean },
): { hits: RankedRecipe[]; hiddenByMissing: number; matched: number } {
  const matches = searchCandidates(candidates, query);
  const ranked = rankRecipes(matches, pantry, profile, { useAll: true, limit: matches.length });
  const visible = showMore ? ranked : ranked.filter(({ score }) => score.missing.length <= maxMissing);
  // Räkna alla tillåtna träffar och begränsa först listan som visas.
  return {
    hits: visible.slice(0, DEFAULT_LIMIT),
    hiddenByMissing: ranked.length - visible.length,
    matched: ranked.length,
  };
}
