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
      allergies_add: ['Soja'], diets: [], dislikes: ['Lök'], tools: ['Ugn'],
    });
  });

  it('effektiv profil behåller alltid profilens allergier', () => {
    const draft = { allergiesAdd: ['Soja'], diets: [], dislikes: [], tools: [] };
    expect(effectiveProfile(profile, draft)).toEqual({ allergies: ['Gluten', 'Soja'], diets: [], dislikes: [], tools: [] });
  });
});
