export function formatRecipeOptionsSummary(portions: number, maxMissing: number): string {
  const portionLabel = portions === 1 ? 'portion' : 'portioner';
  const missingLabel = maxMissing === 1 ? 'saknad' : 'saknade';
  return `${portions} ${portionLabel} · högst ${maxMissing} ${missingLabel}`;
}
