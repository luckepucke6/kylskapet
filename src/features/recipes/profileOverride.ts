import type { HouseholdSettings } from '../settings/types';
import { isAllergyLikeDiet } from './allergens';

// Lokal ändring av profilen för en enskild sökning (sparas aldrig i inställningarna)
export interface ProfileDraft {
  allergiesAdd: string[]; // extra allergier utöver profilens (profilens kan inte tas bort)
  diets: string[];
  dislikes: string[];
  tools: string[];
}

// Det som skickas till servern
export interface ProfileOverride {
  allergies_add: string[];
  diets_add: string[]; // kost som läggs till
  diets_remove: string[]; // kost som tas bort (aldrig allergiliknande)
  dislikes: string[];
  tools: string[];
}

const key = (s: string) => s.trim().toLocaleLowerCase('sv');

// Allergiliknande kost (delad regel i allergens.ts, spegel av servern) kan inte strykas
export { isAllergyLikeDiet };

// Kost i utkastet, men profilens allergiliknande kost finns alltid kvar
function protectedDiets(profile: HouseholdSettings, diets: string[]): string[] {
  const have = new Set(diets.map(key));
  return [...profile.diets.filter((d) => isAllergyLikeDiet(d) && !have.has(key(d))), ...diets];
}

// Samma mängd värden oavsett ordning och skiftläge
function sameSet(a: string[], b: string[]): boolean {
  const left = new Set(a.map(key));
  const right = new Set(b.map(key));
  return left.size === right.size && [...left].every((v) => right.has(v));
}

// Utgångsläge: profilen utan extra allergier
export function draftFromProfile(profile: HouseholdSettings): ProfileDraft {
  return { allergiesAdd: [], diets: profile.diets, dislikes: profile.dislikes, tools: profile.tools };
}

// Skiljer sig utkastet från profilen?
export function isDraftChanged(profile: HouseholdSettings, draft: ProfileDraft): boolean {
  return draft.allergiesAdd.some((a) => !profile.allergies.some((p) => key(p) === key(a)))
    || !sameSet(protectedDiets(profile, draft.diets), profile.diets)
    || !sameSet(draft.dislikes, profile.dislikes)
    || !sameSet(draft.tools, profile.tools);
}

// Bygger override bara när något skiljer sig, annars undefined
export function buildProfileOverride(profile: HouseholdSettings, draft: ProfileDraft): ProfileOverride | undefined {
  if (!isDraftChanged(profile, draft)) return undefined;
  // Kost som delta mot profilen: tillagd och borttagen (allergiliknande kan inte tas bort)
  const diets = protectedDiets(profile, draft.diets);
  const dietsAdd = diets.filter((d) => !profile.diets.some((p) => key(p) === key(d)));
  const dietsRemove = profile.diets.filter((p) => !isAllergyLikeDiet(p) && !diets.some((d) => key(d) === key(p)));
  return {
    // Dubbletter av profilens allergier skickas inte
    allergies_add: draft.allergiesAdd.filter((a) => !profile.allergies.some((p) => key(p) === key(a))),
    diets_add: dietsAdd,
    diets_remove: dietsRemove,
    dislikes: draft.dislikes,
    tools: draft.tools,
  };
}

// Sammanslagen profil som klientens kontroller ska använda (spegel av mergeProfile på servern)
export function effectiveProfile(profile: HouseholdSettings, draft: ProfileDraft): HouseholdSettings {
  const extra = draft.allergiesAdd.filter((a) => !profile.allergies.some((p) => key(p) === key(a)));
  return { allergies: [...profile.allergies, ...extra], diets: protectedDiets(profile, draft.diets), dislikes: draft.dislikes, tools: draft.tools };
}
