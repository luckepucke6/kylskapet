import { describe, expect, it } from 'vitest';
import { buildProfileOverride, draftFromProfile, effectiveProfile, isDraftChanged } from './profileOverride';

const profile = { allergies: ['Gluten'], diets: ['Vegan'], dislikes: ['Lök'], tools: ['Ugn', 'Wok'] };

describe('profileOverride', () => {
  it('skickar ingen override när inget ändrats', () => {
    const draft = draftFromProfile(profile);
    expect(isDraftChanged(profile, draft)).toBe(false);
    expect(buildProfileOverride(profile, draft)).toBeUndefined();
  });

  it('ignorerar ordning och skiftläge', () => {
    const draft = { ...draftFromProfile(profile), tools: ['wok', 'UGN'] };
    expect(buildProfileOverride(profile, draft)).toBeUndefined();
  });

  it('bygger override vid ändring', () => {
    const draft = { allergiesAdd: ['Soja', 'gluten'], diets: [], dislikes: ['Lök'], tools: ['Ugn'] };
    expect(buildProfileOverride(profile, draft)).toEqual({
      allergies_add: ['Soja'], diets_add: [], diets_remove: ['Vegan'], dislikes: ['Lök'], tools: ['Ugn'],
    });
  });

  it('effektiv profil behåller alltid profilens allergier', () => {
    const draft = { allergiesAdd: ['Soja'], diets: [], dislikes: [], tools: [] };
    expect(effectiveProfile(profile, draft)).toEqual({ allergies: ['Gluten', 'Soja'], diets: [], dislikes: [], tools: [] });
  });

  it('allergiliknande kost kan inte strykas', () => {
    const p = { allergies: [], diets: ['Glutenfri', 'Vegan'], dislikes: [], tools: [] };
    const draft = { allergiesAdd: [], diets: [], dislikes: [], tools: [] };
    expect(buildProfileOverride(p, draft)).toEqual({
      allergies_add: [], diets_add: [], diets_remove: ['Vegan'], dislikes: [], tools: [],
    });
    expect(effectiveProfile(p, draft).diets).toEqual(['Glutenfri']);
    // Bara att stryka glutenfri räknas inte som ändring
    expect(isDraftChanged(p, { ...draft, diets: ['Vegan'] })).toBe(false);
  });

  it('skickar tillagd kost som diets_add', () => {
    const draft = { ...draftFromProfile(profile), diets: ['Vegan', 'Pescetarisk'] };
    expect(buildProfileOverride(profile, draft)?.diets_add).toEqual(['Pescetarisk']);
  });
});
