export const MAX_BRAND_LENGTH = 80;

export function trimBrand(value: string | null | undefined): string | null {
  if (!value) return null;
  return Array.from(value.trim().normalize('NFC')).slice(0, MAX_BRAND_LENGTH).join('').trimEnd() || null;
}

function brandKey(brand: string): string {
  return brand.normalize('NFC').toLocaleLowerCase('sv');
}

export function hasBrandSearch(input: string): boolean {
  return Array.from(input.trim().normalize('NFC')).length >= 2;
}

export function brandFromOff(brands: unknown): string | null {
  if (typeof brands !== 'string') return null;
  const names = brands.split(',').map((brand) => brand.trim()).filter(Boolean);
  // OFF skickar flera märken som en kommaseparerad lista.
  const first = names[0];
  return first && names.every((name) => brandKey(name) === brandKey(first))
    ? trimBrand(first)
    : null;
}

export function filterBrandSuggestions(
  brands: readonly (string | null)[],
  input: string,
): string[] {
  if (!hasBrandSearch(input)) return [];
  const search = brandKey(input.trim());

  const seen = new Set<string>();
  const prefixes: string[] = [];
  const otherMatches: string[] = [];
  for (const rawBrand of brands) {
    const brand = trimBrand(rawBrand);
    if (!brand) continue;
    const key = brandKey(brand);
    if (seen.has(key) || !key.includes(search)) continue;
    seen.add(key);
    (key.startsWith(search) ? prefixes : otherMatches).push(brand);
  }
  return [...prefixes, ...otherMatches].slice(0, 5);
}
