import { describe, expect, it } from 'vitest';
import type { ScannedProduct } from '../inventory/openfoodfacts';
import { checkProduct } from './preferences';

type ProductInput = Pick<
  ScannedProduct,
  'allergens' | 'traces' | 'ingredientsText' | 'ingredientsKnown' | 'name'
>;

const makeProduct = (overrides: Partial<ProductInput> = {}): ProductInput => ({
  name: 'Testprodukt',
  allergens: [],
  traces: [],
  ingredientsText: null,
  ingredientsKnown: true,
  ...overrides,
});

const emptyPrefs = { allergies: [], diets: [], dislikes: [] };

describe('checkProduct', () => {
  it('returnerar ok utan preferenser även om ingredienser är okända eller innehåller allergener', () => {
    expect(
      checkProduct(
        makeProduct({
          allergens: ['en:milk', 'en:gluten'],
          ingredientsKnown: false,
        }),
        emptyPrefs,
      ),
    ).toEqual({ status: 'ok', reasons: [] });
  });

  it('returnerar unknown när preferenser finns men ingredientsKnown är false utan träff', () => {
    expect(
      checkProduct(
        makeProduct({ ingredientsKnown: false }),
        { allergies: ['mjölk'], diets: [], dislikes: [] },
      ),
    ).toEqual({ status: 'unknown', reasons: [] });

    expect(
      checkProduct(
        makeProduct({ ingredientsKnown: false }),
        { allergies: [], diets: ['vegetarisk'], dislikes: [] },
      ),
    ).toEqual({ status: 'unknown', reasons: [] });
  });

  it('returnerar ok när preferenser finns, ingredienser är kända och inget matchar', () => {
    expect(
      checkProduct(
        makeProduct({
          name: 'Havredryck',
          ingredientsText: 'Vatten, havre, rapsolja, salt',
          ingredientsKnown: true,
        }),
        { allergies: ['mjölk', 'nötter'], diets: ['vegetarisk'], dislikes: ['selleri'] },
      ),
    ).toEqual({ status: 'ok', reasons: [] });
  });

  it('varnar för mjölk, gluten och nötter via allergens-taggar', () => {
    expect(
      checkProduct(makeProduct({ allergens: ['en:milk'] }), {
        allergies: ['mjölk'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Innehåller mjölk'] });

    expect(
      checkProduct(makeProduct({ allergens: ['en:gluten'] }), {
        allergies: ['gluten'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Innehåller gluten/vete'] });

    expect(
      checkProduct(makeProduct({ allergens: ['en:nuts'] }), {
        allergies: ['nötter'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Innehåller nötter'] });

    expect(
      checkProduct(makeProduct({ allergens: ['en:peanuts'] }), {
        allergies: ['nötter'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Innehåller nötter'] });
  });

  it('varnar för spår av mjölk, gluten och nötter via traces-taggar', () => {
    expect(
      checkProduct(makeProduct({ traces: ['en:milk'] }), {
        allergies: ['mjölk'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Kan innehålla spår av mjölk'] });

    expect(
      checkProduct(makeProduct({ traces: ['en:wheat'] }), {
        allergies: ['gluten'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Kan innehålla spår av gluten/vete'] });

    expect(
      checkProduct(makeProduct({ traces: ['en:nuts'] }), {
        allergies: ['nötter'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Kan innehålla spår av nötter'] });
  });

  it('varnar för mjölk, gluten och nötter i ingrediens-texten', () => {
    expect(
      checkProduct(makeProduct({ ingredientsText: 'Vatten, mjölk, socker' }), {
        allergies: ['mjölk'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Innehåller mjölk'] });

    expect(
      checkProduct(makeProduct({ ingredientsText: 'Vatten, vete, salt' }), {
        allergies: ['gluten'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Innehåller gluten/vete'] });

    expect(
      checkProduct(makeProduct({ ingredientsText: 'Kakao, nötter, socker' }), {
        allergies: ['nötter'],
        diets: [],
        dislikes: [],
      }),
    ).toEqual({ status: 'warning', reasons: ['Innehåller nötter'] });
  });

  it('ignorerar accenter och skiftläge vid matchning av allergener och ogillade ingredienser', () => {
    expect(
      checkProduct(
        makeProduct({
          allergens: ['EN:MILK'],
          traces: ['SV:GLUTEN'],
          ingredientsText: 'NÖTTER, Laktós, Crème fraîche',
        }),
        {
          allergies: ['MJÖLK', 'Gluten', 'NÖTTER'],
          diets: [],
          dislikes: ['creme fraiche'],
        },
      ),
    ).toEqual({
      status: 'warning',
      reasons: [
        'Innehåller mjölk',
        'Kan innehålla spår av gluten/vete',
        'Innehåller nötter',
        'Innehåller ogillad ingrediens: creme fraiche',
      ],
    });
  });

  it('kontrollerar vegetarisk kost mot kött, fisk och gelatin men tillåter mejeri', () => {
    const prefs = { allergies: [], diets: ['vegetarisk'], dislikes: [] };

    expect(
      checkProduct(makeProduct({ ingredientsText: 'Vatten, kyckling, salt' }), prefs),
    ).toEqual({
      status: 'warning',
      reasons: ['Innehåller ingredienser som inte passar vegetarisk kost'],
    });

    expect(
      checkProduct(makeProduct({ allergens: ['en:fish'] }), prefs),
    ).toEqual({
      status: 'warning',
      reasons: ['Innehåller ingredienser som inte passar vegetarisk kost'],
    });

    expect(
      checkProduct(makeProduct({ ingredientsText: 'Socker, gelatin, arom' }), prefs),
    ).toEqual({
      status: 'warning',
      reasons: ['Innehåller ingredienser som inte passar vegetarisk kost'],
    });

    expect(
      checkProduct(makeProduct({ ingredientsText: 'Mjölk, ägg, vetemjöl' }), prefs),
    ).toEqual({ status: 'ok', reasons: [] });
  });

  it('okänd fritext-allergi ger unknown, aldrig ok', () => {
    const res = checkProduct(
      makeProduct({ ingredientsText: 'Vatten, salt' }),
      { allergies: ['quinoa'], diets: [], dislikes: [] },
    );
    expect(res.status).toBe('unknown');
    expect(res.reasons).toEqual(['Kan inte kontrolleras automatiskt: quinoa']);
  });

  it('okänd fritext-allergi som hittas i data ger varning', () => {
    const res = checkProduct(
      makeProduct({ ingredientsText: 'Vatten, quinoa' }),
      { allergies: ['quinoa'], diets: [], dislikes: [] },
    );
    expect(res.status).toBe('warning');
  });

  it('laktosfri och glutenfri som kost träffar mjölk och gluten', () => {
    const lf = checkProduct(makeProduct({ ingredientsText: 'Skummjölkspulver, socker' }), { allergies: [], diets: ['Laktosfri'], dislikes: [] });
    expect(lf.status).toBe('warning');
    const gf = checkProduct(makeProduct({ ingredientsText: 'Vetemjöl, kornmalt' }), { allergies: [], diets: ['Glutenfri'], dislikes: [] });
    expect(gf.status).toBe('warning');
  });

  it('sammansatta ord och nya grupper träffas', () => {
    const cases: Array<[string, string]> = [
      ['jordnötssmör', 'jordnötter'],
      ['sojalecitin', 'soja'],
      ['mandelmjöl', 'mandel'],
      ['cashewnötter', 'cashew'],
      ['svaveldioxid', 'sulfit'],
      ['lupinmjöl', 'lupin'],
      ['kiwipuré', 'kiwi'],
      ['äggpulver', 'ägg'],
    ];
    for (const [text, allergy] of cases) {
      const res = checkProduct(makeProduct({ ingredientsText: text }), { allergies: [allergy], diets: [], dislikes: [] });
      expect(res.status, `${text} / ${allergy}`).toBe('warning');
    }
  });

  it('tom ingredienstext räknas som okänd även om ingredientsKnown är true', () => {
    const res = checkProduct(
      makeProduct({ ingredientsText: '  ', ingredientsKnown: true }),
      { allergies: ['mjölk'], diets: [], dislikes: [] },
    );
    expect(res.status).toBe('unknown');
  });

  describe('granskningsfynd', () => {
    const base = { ingredientsText: 'Vatten, salt' };
    it('meningslös ingredienstext ger unknown, aldrig ok', () => {
      const r = checkProduct(makeProduct({ ingredientsText: '-' }), { ...emptyPrefs, allergies: ['mjölk'] });
      expect(r.status).toBe('unknown');
    });
    it('allergen- och spårtaggar matchas mot gruppernas termer', () => {
      const a = checkProduct(makeProduct({ ...base, allergens: ['en:hazelnuts'] }), { ...emptyPrefs, allergies: ['hasselnöt'] });
      expect(a.status).toBe('warning');
      const b = checkProduct(makeProduct({ ...base, allergens: ['en:spelt'] }), { ...emptyPrefs, allergies: ['gluten'] });
      expect(b.status).toBe('warning');
      const c = checkProduct(makeProduct({ ...base, allergens: ['sv:mjölk'] }), { ...emptyPrefs, allergies: ['mjölk'] });
      expect(c.status).toBe('warning');
      const d = checkProduct(makeProduct({ ...base, traces: ['en:almonds'] }), { ...emptyPrefs, allergies: ['mandel'] });
      expect(d.status).toBe('warning');
      expect(d.reasons[0]).toContain('spår');
    });
    it('nya svenska ord flaggas', () => {
      for (const [w, allergy] of [['färskost', 'mjölk'], ['crème fraîche', 'mjölk'], ['gräddfil', 'mjölk'], ['keso', 'mjölk'], ['halloumi', 'mjölk'], ['mannagryn', 'gluten'], ['panko', 'gluten'], ['gravlax', 'fisk'], ['ishavsräkor', 'skaldjur']]) {
        expect(checkProduct(makeProduct({ ingredientsText: `${w}, salt` }), { ...emptyPrefs, allergies: [allergy] }).status).toBe('warning');
      }
    });
    it('kakaosmör, kokosmjölk och jordnötssmör är inte mjölk', () => {
      const r = checkProduct(makeProduct({ ingredientsText: 'kakaosmör, kokosmjölk, jordnötssmör' }), { ...emptyPrefs, allergies: ['mjölk'] });
      expect(r.status).toBe('ok');
    });
    it('vitlök träffar inte lök-ogillar', () => {
      expect(checkProduct(makeProduct({ ingredientsText: 'vitlök, salt' }), { ...emptyPrefs, dislikes: ['lök'] }).status).toBe('ok');
      expect(checkProduct(makeProduct({ ingredientsText: 'gul lök, salt' }), { ...emptyPrefs, dislikes: ['lök'] }).status).toBe('warning');
    });
    it('jordnöt väljer inte trädnötter, men nöt räknar jordnöt', () => {
      expect(checkProduct(makeProduct({ ingredientsText: 'mandel' }), { ...emptyPrefs, allergies: ['jordnöt'] }).status).toBe('ok');
      expect(checkProduct(makeProduct({ ingredientsText: 'jordnötter' }), { ...emptyPrefs, allergies: ['nöt'] }).status).toBe('warning');
    });
    it('vegetarisk flaggar fisk, buljong blir osäker, pescetarisk läser taggar', () => {
      expect(checkProduct(makeProduct({ ingredientsText: 'lax' }), { ...emptyPrefs, diets: ['vegetarisk'] }).status).toBe('warning');
      expect(checkProduct(makeProduct({ ingredientsText: 'buljong, salt' }), { ...emptyPrefs, diets: ['vegetarisk'] }).status).toBe('unknown');
      expect(checkProduct(makeProduct({ ...base, allergens: ['en:meat'] }), { ...emptyPrefs, diets: ['pescetarisk'] }).status).toBe('warning');
      expect(checkProduct(makeProduct({ ingredientsText: 'lax' }), { ...emptyPrefs, diets: ['pescetarisk'] }).status).toBe('ok');
    });
  });

  describe('slutgranskningens fixar', () => {
    const base = { name: 'X', allergens: [] as string[], traces: [] as string[], ingredientsKnown: true };
    const status = (text: string, prefs: { allergies?: string[]; diets?: string[] }) =>
      checkProduct(makeProduct({ ...base, ingredientsText: text }), { ...emptyPrefs, ...prefs }).status;

    it('"Nötter och jordnötter" varnar för trädnötter, enbart jordnöt gör det inte', () => {
      expect(status('hasselnötter', { allergies: ['Nötter och jordnötter'] })).toBe('warning');
      expect(status('valnötter', { allergies: ['Nötter och jordnötter'] })).toBe('warning');
      expect(status('valnötter', { allergies: ['jordnöt'] })).toBe('ok');
      expect(status('jordnötter', { allergies: ['jordnöt'] })).toBe('warning');
    });

    it('fångar ordluckor', () => {
      expect(status('lasagneplattor', { allergies: ['gluten'] })).toBe('warning');
      expect(status('sojasås', { allergies: ['gluten'] })).toBe('warning');
      expect(status('aioli', { allergies: ['ägg'] })).toBe('warning');
      expect(status('sardell', { allergies: ['fisk'] })).toBe('warning');
      expect(status('skyr', { allergies: ['mjölk'] })).toBe('warning');
      expect(status('chorizo', { diets: ['vegetarisk'] })).toBe('warning');
      expect(status('prosciutto', { diets: ['pescetarisk'] })).toBe('warning');
    });
  });
});
