import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PantryItem } from '../shopping/match';
import { HOUSEHOLD_DIET_MAP, type Recipe } from '../../../scripts/basrecept/validate';
import {
  allergyViolation,
  isAllergyLikeDiet,
} from './allergens';
import {
  scoreRecipe,
  type CandidateRecipe,
  type Pantry,
  type Profile,
} from './libraryMatch';

const recipeDirectory = join(process.cwd(), 'data/recipes/basrecept');

// Läs in receptens JSON-format och konvertera endast till vad receptmatcharen behöver.
const libraryRecipes: CandidateRecipe[] = readdirSync(recipeDirectory)
  .filter((name) => /^basrecept-0.*\.json$/.test(name))
  .sort()
  .flatMap((name) => {
    const recipes = JSON.parse(readFileSync(join(recipeDirectory, name), 'utf8')) as Recipe[];
    return recipes.map((recipe): CandidateRecipe => ({
      id: recipe.slug,
      source: 'library',
      title: recipe.title,
      category: recipe.category,
      portions: recipe.portions,
      minutes: recipe.minutes,
      diets: recipe.diets.map((diet) => (
        HOUSEHOLD_DIET_MAP[diet.trim().toLowerCase()] ?? diet
      )),
      tags: recipe.tags,
      ingredients_parsed: recipe.ingredients_parsed,
    }));
  });

const emptyPantry: Pantry = { items: [], staples: [] };
const profileWithAllergy = (allergy: string): Profile => ({
  allergies: [allergy],
  diets: [],
  dislikes: [],
});

const ingredientNames = (recipe: CandidateRecipe): string[] =>
  recipe.ingredients_parsed.map((ingredient) => ingredient.name);

function hasGlutenSource(recipe: CandidateRecipe): boolean {
  const forbidden = /pasta|spaghetti|makaron|nudl|bröd|kex|tortilla|wrap|pizza|couscous|bulgur|vetemjöl/i;
  return forbidden.test(recipe.title)
    || ingredientNames(recipe).some((name) => (
      !/glutenfri|risnudl|glasnudl|currypasta|tomatpasta|chilipasta|kikärtspasta|linspasta/i.test(name) && forbidden.test(name)
    ));
}

function hasMilkSource(recipe: CandidateRecipe): boolean {
  const hasMilkTerm = (value: string): boolean => {
    const name = value.toLocaleLowerCase('sv');
    const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const hasCheese = !name.includes('tofu')
      && words.some((word) => word !== 'rost' && word !== 'kost' && word.endsWith('ost'));
    const hasButter = name.includes('smör') && !name.includes('jordnötssmör');
    const hasMilk = name.includes('mjölk')
      && !/(kokosmjölk|havremjölk|havredryck|laktosfri)/u.test(name);
    return hasCheese
      || hasButter
      || hasMilk
      || /(grädde|crème\s*fraiche|creme\s*fraiche|kvarg|yoghurt|mozzarella|parmesan|halloumi|feta)/u.test(name);
  };
  return hasMilkTerm(recipe.title) || ingredientNames(recipe).some(hasMilkTerm);
}

function hasEggSource(recipe: CandidateRecipe): boolean {
  const hasEggTerm = (value: string): boolean => (
    (/ägg|majonnäs|aioli/i.test(value) && !/äggplanta/i.test(value))
  );
  return hasEggTerm(recipe.title) || ingredientNames(recipe).some(hasEggTerm);
}

describe('allergispärr för basreceptbiblioteket', () => {
  it('läser in samtliga 400 recept från basreceptfilerna', () => {
    expect(libraryRecipes).toHaveLength(400);
  });

  const expectSourcesBlocked = (
    allergy: string,
    hasSource: (recipe: CandidateRecipe) => boolean,
    minimum: number,
  ) => {
    const matchingRecipes = libraryRecipes.filter(hasSource);
    const allowedMatches = matchingRecipes
      .filter((recipe) => !scoreRecipe(recipe, emptyPantry, profileWithAllergy(allergy)).blocked)
      .map((recipe) => recipe.id);
    const blockedRecipes = libraryRecipes.filter((recipe) => (
      scoreRecipe(recipe, emptyPantry, profileWithAllergy(allergy)).blocked
    ));

    expect(allowedMatches).toEqual([]);
    expect(blockedRecipes.length).toBeGreaterThanOrEqual(minimum);
  };

  // Kryddpastor (currypasta, tomatpasta) och baljväxtpasta räknas inte som glutenkällor.
  it('blockerar alla recept med glutenkälla i titel eller ingrediensnamn', () => {
    expectSourcesBlocked('gluten', hasGlutenSource, 200);
  });

  it('blockerar recept med mjölkkälla i titel eller ingrediensnamn', () => {
    expectSourcesBlocked('mjölk', hasMilkSource, 230);
  });

  it('blockerar recept med äggkälla i titel eller ingrediensnamn', () => {
    expectSourcesBlocked('ägg', hasEggSource, 100);
  });
});

describe('enskilda allergenträffar och undantag', () => {
  it.each([
    ['västerbottensost', 'mjölk'],
    ['ädelost', 'mjölk'],
    ['hårdost', 'mjölk'],
    ['cheddarost', 'mjölk'],
    ['färskost', 'mjölk'],
    ['spaghetti', 'gluten'],
    ['småpasta', 'gluten'],
    ['äggnudlar', 'gluten'],
    ['tortillabröd', 'gluten'],
    ['hamburgerbröd', 'gluten'],
    ['surdegsbröd', 'gluten'],
    ['digestivekex', 'gluten'],
    ['savoiardikex', 'gluten'],
  ])('%s blockeras för allergin %s', (name, allergy) => {
    expect(allergyViolation(name, [allergy])).not.toBeNull();
  });

  it.each([
    ['risnudlar', 'gluten'],
    ['glasnudlar', 'gluten'],
    ['potatismjöl', 'gluten'],
    ['kokosmjölk', 'mjölk'],
    ['tofu', 'mjölk'],
    ['nötfärs', 'nötter'],
    ['muskotnöt', 'nötter'],
    ['äggplanta', 'ägg'],
    ['glutenfri pasta', 'gluten'],
    ['laktosfri mjölk', 'laktos'],
  ])('%s tillåts för allergin %s', (name, allergy) => {
    expect(allergyViolation(name, [allergy])).toBeNull();
  });
});

describe('allergiliknande kost och biblioteksmärkning', () => {
  it.each([
    'Glutenfri',
    'Glutenfritt',
    'Laktosfria',
    'Nötfritt',
    'utan gluten',
    'Gluten',
    'glutenfree',
  ])('identifierar %s som allergiliknande kost', (diet) => {
    expect(isAllergyLikeDiet(diet)).toBe(true);
  });

  it.each(['Vegetarisk', 'Vegan', 'Pescetarisk'])(
    'identifierar inte %s som allergiliknande kost',
    (diet) => {
      expect(isAllergyLikeDiet(diet)).toBe(false);
    },
  );

  it('blockerar ett biblioteksrecept utan den allergiliknande kostmärkningen', () => {
    const recipe: CandidateRecipe = {
      id: 'unmarked',
      source: 'library',
      title: 'Enkel rätt',
      category: 'dinner',
      portions: 2,
      minutes: 20,
      diets: [],
      tags: [],
      ingredients_parsed: [{ name: 'potatis', amount: 2, unit: 'st', raw: '2 potatisar' }],
    };
    const profile: Profile = { allergies: [], diets: ['Glutenfri'], dislikes: [] };

    const score = scoreRecipe(recipe, emptyPantry, profile);
    expect(score.blocked).toBe(true);
    expect(score.blockReason).toContain('inte märkt Glutenfri');
  });
});

describe('allergisäkra utbyten', () => {
  const makePantryItem = (name: string): PantryItem => ({
    id: `item-${name}`,
    household_id: 'home',
    place_id: 'fridge',
    name,
    category: 'other',
    qty_type: 'level',
    level: 2,
    count: null,
    amount: null,
    unit: null,
    expires_on: null,
    barcode: null,
    image_url: null,
    nutrition: null,
    created_at: '',
    updated_at: '',
  });

  it.each(['margarin', 'bregott'])(
    'räknar inte %s som ett säkert utbyte för smör vid mjölkallergi',
    (substitute) => {
      const recipe: CandidateRecipe = {
        id: 'butter',
        source: 'library',
        title: 'Rätt med smör',
        category: 'dinner',
        portions: 2,
        minutes: 20,
        diets: [],
        tags: [],
        ingredients_parsed: [{ name: 'smör', amount: 1, unit: 'msk', raw: '1 msk smör' }],
      };
      const pantry: Pantry = { items: [makePantryItem(substitute)], staples: [] };

      const score = scoreRecipe(recipe, pantry, profileWithAllergy('mjölk'));
      expect(score.blocked).toBe(true);
      expect(score.substitutions).toEqual([]);
      expect(score.missing).toEqual(['smör']);
    },
  );
});

// Handskrivet facit från efterkontrollen – oberoende av regelns ordlista.
describe('handskrivet facit: kända allergenluckor', () => {
  it.each([
    ['150 g chèvre', 'mjölk'],
    ['chevre', 'mjölk'],
    ['vaniljglass', 'mjölk'],
    ['smörgåsost', 'mjölk'],
    ['kinesisk soja', 'gluten'],
    ['japansk soja', 'gluten'],
    ['polarkaka', 'gluten'],
    ['blodpudding', 'gluten'],
    ['fiskpinnar', 'gluten'],
    ['quornfilé', 'ägg'],
    ['quornfärs', 'ägg'],
    ['oumph', 'soja'],
    ['vegofärs', 'soja'],
    ['jätteräkor', 'skaldjur'],
    ['regnbågslax', 'fisk'],
    ['stenbitsrom', 'fisk'],
    ['hackade mandlar', 'nötter'],
  ])('%s spärras för allergin %s', (name, allergy) => {
    expect(allergyViolation(name, [allergy])).not.toBeNull();
  });

  it.each([
    ['chevre-chaud-sallad', 'mjölk'],
    ['minipizzor-pa-polarkaka', 'gluten'],
    ['blodpudding-med-bacon-och-lingon', 'gluten'],
    ['fiskpinnar-med-potatismos-och-artor', 'gluten'],
    ['teriyakikyckling-med-jasminris', 'gluten'],
    ['quornfile-i-kramig-svampsas', 'ägg'],
    ['oumph-fajitas-med-paprika', 'soja'],
  ])('biblioteksreceptet %s spärras för %s', (slug, allergy) => {
    const recipe = libraryRecipes.find((r) => r.id === slug);
    expect(recipe, slug).toBeDefined();
    expect(scoreRecipe(recipe!, emptyPantry, profileWithAllergy(allergy)).blocked).toBe(true);
  });

  it.each([
    ['glutenfri soja', 'gluten'],
    ['arom', 'fisk'],
    ['smörgåsgurka', 'mjölk'],
  ])('%s tillåts för allergin %s', (name, allergy) => {
    expect(allergyViolation(name, [allergy])).toBeNull();
  });
});
