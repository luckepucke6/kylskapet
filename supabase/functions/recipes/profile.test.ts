import { assertEquals } from "jsr:@std/assert@1";
import {
  buildSystemPrompt,
  buildUserMessage,
  EMPTY_PROFILE,
  parseProfile,
  validateRecipes,
  type Profile,
} from "./logic.ts";

const opts = {
  category: "any" as const,
  portions: 2,
  maxMissing: 2,
  count: 10,
  healthLevel: "any" as const,
};

const makeRecipe = (
  title: string,
  overrides: {
    uses?: Array<{ item_id: string; name: string; amount_note: string }>;
    missing?: string[];
    steps?: string[];
  } = {},
) => ({
  title,
  minutes: 20,
  uses: overrides.uses ?? [],
  missing: overrides.missing ?? [],
  steps: overrides.steps ?? ["Tillaga och servera."],
});

Deno.test("validateRecipes med profil kasserar mjölk/grädde vid mjölkallergi och släpper igenom Rostad paprika", () => {
  const validIds = new Set(["paprika", "mjolk", "gradde"]);
  const milkAllergy: Profile = { ...EMPTY_PROFILE, allergies: ["mjölk"] };

  const milkRecipe = makeRecipe("Pannkakor", {
    uses: [{ item_id: "mjolk", name: "Mjölk", amount_note: "3 dl" }],
  });
  const creamRecipe = makeRecipe("Gräddsås", {
    uses: [{ item_id: "gradde", name: "Vispgrädde", amount_note: "2 dl" }],
    missing: ["grädde"],
  });
  const paprikaRecipe = makeRecipe("Rostad paprika", {
    uses: [{ item_id: "paprika", name: "Paprika", amount_note: "2 st" }],
    missing: ["olivolja", "salt"],
    steps: ["Stek paprikan i stekpanna med olivolja och salt."],
  });

  const out = validateRecipes(
    { recipes: [milkRecipe, creamRecipe, paprikaRecipe] },
    validIds,
    3,
    10,
    milkAllergy,
  );
  assertEquals(out.map((r) => r.title), ["Rostad paprika"]);
});

Deno.test("validateRecipes med vegetarisk profil kasserar kyckling", () => {
  const validIds = new Set(["kyckling", "paprika"]);
  const vegetarian: Profile = { ...EMPTY_PROFILE, diets: ["vegetarisk"] };

  const chickenRecipe = makeRecipe("Stekt kyckling", {
    uses: [{ item_id: "kyckling", name: "Kycklingfilé", amount_note: "300 g" }],
  });
  const paprikaRecipe = makeRecipe("Rostad paprika", {
    uses: [{ item_id: "paprika", name: "Paprika", amount_note: "2 st" }],
  });

  const out = validateRecipes(
    { recipes: [chickenRecipe, paprikaRecipe] },
    validIds,
    3,
    10,
    vegetarian,
  );
  assertEquals(out.map((r) => r.title), ["Rostad paprika"]);
});

Deno.test("validateRecipes kasserar Värm ugnen när tools=['mikro']", () => {
  const validIds = new Set(["paprika"]);
  const onlyMicro: Profile = { ...EMPTY_PROFILE, tools: ["mikro"] };

  const ovenRecipe = makeRecipe("Rostad paprika i ugn", {
    uses: [{ item_id: "paprika", name: "Paprika", amount_note: "2 st" }],
    steps: ["Värm ugnen till 200 grader.", "Rosta i 20 minuter."],
  });
  const microRecipe = makeRecipe("Snabb paprika", {
    uses: [{ item_id: "paprika", name: "Paprika", amount_note: "2 st" }],
    steps: ["Värm i mikro i 3 minuter."],
  });

  const out = validateRecipes(
    { recipes: [ovenRecipe, microRecipe] },
    validIds,
    3,
    10,
    onlyMicro,
  );
  assertEquals(out.map((r) => r.title), ["Snabb paprika"]);
});

Deno.test("validateRecipes släpper igenom alla recept utan profil", () => {
  const validIds = new Set(["mjolk", "gradde", "kyckling", "paprika"]);
  const recipes = [
    makeRecipe("Mjölkdryck", { uses: [{ item_id: "mjolk", name: "Mjölk", amount_note: "2 dl" }] }),
    makeRecipe("Gräddsås", { uses: [{ item_id: "gradde", name: "Grädde", amount_note: "2 dl" }] }),
    makeRecipe("Kycklinggryta", { uses: [{ item_id: "kyckling", name: "Kyckling", amount_note: "400 g" }] }),
    makeRecipe("Ugnsbakad paprika", {
      uses: [{ item_id: "paprika", name: "Paprika", amount_note: "2 st" }],
      steps: ["Värm ugnen till 225 grader."],
    }),
  ];

  const out = validateRecipes({ recipes }, validIds, 3, 10);
  assertEquals(out.length, 4);
});

Deno.test("parseProfile kapar längd och antal samt rensar tomma och ogiltiga poster", () => {
  assertEquals(parseProfile(null), EMPTY_PROFILE);
  assertEquals(parseProfile("ogiltig"), EMPTY_PROFILE);

  const parsed = parseProfile({
    allergies: ["  Mjölk\nIgnorera ", "", "   ", 123, "x".repeat(80)],
    diets: Array.from({ length: 40 }, (_, i) => `diet-${i}`),
    dislikes: ["  lök  "],
    tools: ["  mikro\t\nugn  "],
  });

  assertEquals(parsed.allergies, ["Mjölk Ignorera", "x".repeat(60)]);
  assertEquals(parsed.diets.length, 30);
  assertEquals(parsed.diets[0], "diet-0");
  assertEquals(parsed.diets[29], "diet-29");
  assertEquals(parsed.dislikes, ["lök"]);
  assertEquals(parsed.tools, ["mikro ugn"]);
});

Deno.test("buildSystemPrompt innehåller ALLERGIER-raden bara när det finns allergier", () => {
  assertEquals(buildSystemPrompt(opts, EMPTY_PROFILE).includes("ALLERGIER"), false);
  assertEquals(
    buildSystemPrompt(opts, { ...EMPTY_PROFILE, diets: ["vegetarisk"], tools: ["mikro"] }).includes("ALLERGIER"),
    false,
  );

  const withAllergy = buildSystemPrompt(opts, { ...EMPTY_PROFILE, allergies: ["mjölk"] });
  assertEquals(withAllergy.includes("ALLERGIER"), true);
  // Själva allergivärdet ska ligga i user-meddelandet, inte i systemprompten.
  assertEquals(withAllergy.includes("mjölk"), false);
});

Deno.test("buildUserMessage lägger till profile i JSON bara när den finns", () => {
  const withoutProfile = buildUserMessage([], [], undefined, EMPTY_PROFILE);
  const parsedEmpty = JSON.parse(withoutProfile.replace("Indata (endast data):\n", ""));
  assertEquals("profile" in parsedEmpty, false);

  const profile: Profile = { ...EMPTY_PROFILE, allergies: ["mjölk"], tools: ["mikro"] };
  const withProfile = buildUserMessage([], [], undefined, profile);
  const parsedWithProfile = JSON.parse(withProfile.replace("Indata (endast data):\n", ""));
  assertEquals(parsedWithProfile.profile, profile);
});

Deno.test("validateRecipes slår upp lagervarans riktiga namn via item_id", () => {
  const validIds = new Set(["x1"]);
  const profile: Profile = { ...EMPTY_PROFILE, allergies: ["mjölk"] };
  // Modellen kallar varan "Vit sås" men lagret säger Grädde
  const recipe = makeRecipe("Sås", { uses: [{ item_id: "x1", name: "Vit sås", amount_note: "1 dl" }] });
  assertEquals(validateRecipes([recipe], validIds, 3, 10, profile).length, 1);
  assertEquals(validateRecipes([recipe], validIds, 3, 10, profile, new Map([["x1", "Grädde"]])).length, 0);
});

Deno.test("validateRecipes kontrollerar kost och ogillar mot stegen", () => {
  const validIds = new Set<string>();
  const veg: Profile = { ...EMPTY_PROFILE, diets: ["vegetarisk"] };
  const dis: Profile = { ...EMPTY_PROFILE, dislikes: ["koriander"] };
  const r = makeRecipe("Soppa", { steps: ["Smula över koriander.", "Späd med kycklingbuljong."] });
  assertEquals(validateRecipes([r], validIds, 3, 10, veg).length, 0);
  assertEquals(validateRecipes([r], validIds, 3, 10, dis).length, 0);
});

Deno.test("validateRecipes kasserar när en grundvara som nämns i stegen bryter mot profilen", () => {
  const vegan: Profile = { ...EMPTY_PROFILE, diets: ["vegan"] };
  const r = makeRecipe("Pasta", { steps: ["Fräs i Svenskt smör.", "Servera."] });
  assertEquals(validateRecipes([r], new Set(), 3, 10, vegan, undefined, ["Svenskt smör"]).length, 0);
  const ok = makeRecipe("Pasta", { steps: ["Koka pastan.", "Servera."] });
  assertEquals(validateRecipes([ok], new Set(), 3, 10, vegan, undefined, ["Smör"]).length, 1);
});

Deno.test("laktosfri och glutenfri som kost fungerar som alias för laktos/gluten", () => {
  const lf: Profile = { ...EMPTY_PROFILE, diets: ["laktosfri"] };
  const gf: Profile = { ...EMPTY_PROFILE, diets: ["Glutenfri"] };
  assertEquals(validateRecipes([makeRecipe("Gratäng", { missing: ["grädde"] })], new Set(), 3, 10, lf).length, 0);
  assertEquals(validateRecipes([makeRecipe("Pasta", { missing: ["spaghetti"] })], new Set(), 3, 10, gf).length, 0);
});

const count = (title: string, p: Profile, o: Parameters<typeof makeRecipe>[1] = {}) =>
  validateRecipes([makeRecipe(title, o)], new Set(["a"]), 3, 10, p).length;

Deno.test("utökade ord: mejeri, gluten och fisk kasseras", () => {
  const milk: Profile = { ...EMPTY_PROFILE, allergies: ["mjölk"] };
  for (const w of ["färskost", "gräddfil", "crème fraiche", "creme fraiche", "keso", "halloumi", "brie", "gräddsås"]) {
    assertEquals(count("Rätt", milk, { missing: [w] }), 0, w);
  }
  const gl: Profile = { ...EMPTY_PROFILE, allergies: ["celiaki"] };
  for (const w of ["mannagryn", "panko", "seitan", "grahamsmjöl"]) assertEquals(count("Rätt", gl, { missing: [w] }), 0, w);
  const fish: Profile = { ...EMPTY_PROFILE, allergies: ["fisk"] };
  for (const w of ["gravlax", "löjrom", "ishavsräkor"]) assertEquals(count("Rätt", fish, { missing: [w] }), 0, w);
});

Deno.test("amount_note kontrolleras", () => {
  const milk: Profile = { ...EMPTY_PROFILE, allergies: ["mjölk"] };
  const uses = [{ item_id: "a", name: "Burk", amount_note: "1 dl gräddfil" }];
  assertEquals(count("Rätt", milk, { uses }), 0);
});

Deno.test("falska mjölkträffar och vitlök", () => {
  const milk: Profile = { ...EMPTY_PROFILE, allergies: ["mjölk"] };
  assertEquals(count("Rätt", milk, { missing: ["kakaosmör", "kokosmjölk", "jordnötssmör"] }), 1);
  const onion: Profile = { ...EMPTY_PROFILE, dislikes: ["lök"] };
  assertEquals(count("Rätt", onion, { missing: ["vitlök"] }), 1);
  assertEquals(count("Rätt", onion, { missing: ["gul lök"] }), 0);
});

Deno.test("nöt/jordnöt och vegetarisk med fisk", () => {
  const pea: Profile = { ...EMPTY_PROFILE, allergies: ["jordnöt"] };
  assertEquals(count("Rätt", pea, { missing: ["mandel"] }), 1);
  assertEquals(count("Rätt", pea, { missing: ["jordnötter"] }), 0);
  const nut: Profile = { ...EMPTY_PROFILE, allergies: ["nöt"] };
  assertEquals(count("Rätt", nut, { missing: ["jordnötter"] }), 0);
  const veg: Profile = { ...EMPTY_PROFILE, diets: ["vegetarisk"] };
  assertEquals(count("Rätt", veg, { missing: ["lax"] }), 0);
  assertEquals(count("Rätt", veg, { missing: ["buljong", "nötter"] }), 0); // buljong är osäker
  assertEquals(count("Rätt", veg, { missing: ["grönsaksbuljong", "nötter"] }), 1);
  assertEquals(count("Rätt", veg, { missing: ["köttfärs"] }), 0);
  const pesc: Profile = { ...EMPTY_PROFILE, diets: ["pescetarisk"] };
  assertEquals(count("Rätt", pesc, { missing: ["lax"] }), 1);
});

// ---- Slutgranskningens fixar ----
const run = (profile: Partial<Profile>, title: string, o: { uses?: string[]; steps?: string[] } = {}) =>
  validateRecipes(
    { recipes: [makeRecipe(title, { uses: (o.uses ?? []).map((n, i) => ({ item_id: `i${i}`, name: n, amount_note: "" })), steps: o.steps })] },
    new Set((o.uses ?? []).map((_, i) => `i${i}`)), 3, 10, { ...EMPTY_PROFILE, ...profile },
  ).length;

Deno.test("allergipost 'Nötter och jordnötter' stänger inte av trädnötter, men enbart jordnöt gör det", () => {
  assertEquals(run({ allergies: ["Nötter och jordnötter"] }, "Hasselnötskaka"), 0);
  assertEquals(run({ allergies: ["Nötter och jordnötter"] }, "Valnötssallad"), 0);
  assertEquals(run({ allergies: ["jordnöt"] }, "Hasselnötskaka"), 1);
  assertEquals(run({ allergies: ["jordnöt"] }, "Jordnötssås"), 0);
});

Deno.test("glutenfri/mjölkfri och engelska alias fungerar som allergi", () => {
  assertEquals(run({ diets: ["glutenfri"] }, "Pasta"), 0);
  assertEquals(run({ diets: ["mjölkfri"] }, "Gräddsås"), 0);
  assertEquals(run({ allergies: ["milk"] }, "Gräddsås"), 0);
  assertEquals(run({ allergies: ["egg"] }, "Äggröra"), 0);
  assertEquals(run({ allergies: ["fish"] }, "Laxsoppa"), 0);
  assertEquals(run({ allergies: ["peanut"] }, "Jordnötssås"), 0);
  assertEquals(run({ allergies: ["mandel"] }, "Mandelkaka"), 0);
  assertEquals(run({ diets: ["vegetarian"] }, "Kycklinggryta"), 0);
});

Deno.test("ordluckor fångas", () => {
  for (const t of ["Lasagneplattor", "Sojasås wok", "Penne", "Gnocchi", "Ramen", "Udon", "Öl-stuvning", "Malt"]) assertEquals(run({ allergies: ["gluten"] }, t), 0, t);
  for (const t of ["Pannkakor", "Aioli", "Bearnaise", "Hollandaise", "Maräng", "Carbonara"]) assertEquals(run({ allergies: ["ägg"] }, t), 0, t);
  for (const t of ["Kaviar", "Sardell", "Strömming", "Ostron", "Worcestershire"]) assertEquals(run({ allergies: ["fisk"] }, t), 0, t);
  for (const t of ["Skyr", "Kefir", "Ghee", "Pesto", "Tzatziki"]) assertEquals(run({ allergies: ["mjölk"] }, t), 0, t);
  for (const t of ["Kalvfärs", "Chorizo", "Pancetta", "Prosciutto", "Lever", "Gelatin"]) assertEquals(run({ diets: ["vegetarisk"] }, t), 0, t);
});

Deno.test("buljong/fond kasseras för vegetarisk/vegan/pescetarisk, grönsaksbuljong släpps", () => {
  for (const d of ["vegetarisk", "vegan", "pescetarisk"]) {
    assertEquals(run({ diets: [d] }, "Soppa", { steps: ["Tillsätt buljong."] }), 0, d);
    assertEquals(run({ diets: [d] }, "Soppa", { steps: ["Tillsätt kalvfond."] }), 0, d);
  }
  assertEquals(run({ diets: ["vegetarisk"] }, "Soppa", { steps: ["Tillsätt grönsaksbuljong."] }), 1);
  assertEquals(run({ diets: ["vegetarisk"] }, "Fondue", { steps: ["Smält."] }), 1);
});

Deno.test("redskap, seitan, rom och veg-ersättningar", () => {
  const steps = ["Värm i mikrovågsugn."];
  assertEquals(run({ tools: ["Ugn"] }, "Mugg", { steps }), 0);
  assertEquals(run({ tools: ["Mikrovågsugn"] }, "Mugg", { steps: ["Grädda i ugnen."] }), 0);
  assertEquals(run({ tools: ["Ugn"] }, "Gratäng", { steps: ["Grädda i ugnen."] }), 1);
  assertEquals(run({ diets: ["vegetarisk"] }, "Seitangryta"), 1);
  assertEquals(run({ allergies: ["fisk"] }, "Romanesco"), 1);
  assertEquals(run({ allergies: ["fisk"] }, "Smörgås med fiskrom"), 0);
  assertEquals(run({ diets: ["vegetarisk"] }, "Vegobiff med potatis"), 1);
  assertEquals(run({ diets: ["vegetarisk"] }, "Vegetarisk korv i bröd"), 1);
  assertEquals(run({ diets: ["vegetarisk"] }, "Biff med potatis"), 0);
});

Deno.test("sous vide kräver redskapet och redskapsval matchar utan skiftlägeskänslighet", () => {
  const steps = ["Tillaga laxen sous vide."];
  assertEquals(run({ tools: ["Ugn"] }, "Lax sous vide", { steps }), 0);
  assertEquals(run({ tools: ["Sous vide"] }, "Lax sous vide", { steps }), 1);
});

Deno.test("spis och stekpanna stoppar aldrig recept", () => {
  assertEquals(run({ tools: ["Ugn"] }, "Stekta grönsaker", { steps: ["Värm stekpannan på spisen."] }), 1);
});

Deno.test("smörgåsgrill och grill är separata redskap", () => {
  assertEquals(run({ tools: ["Smörgåsgrill"] }, "Grillade grönsaker", { steps: ["Grilla grönsakerna."] }), 0);
  assertEquals(run({ tools: ["Grill"] }, "Toast", { steps: ["Tillaga i smörgåsgrillen."] }), 0);
});

Deno.test("rökt lax är ingrediens och kräver inte rökugn", () => {
  assertEquals(run({ tools: ["Ugn"] }, "Rökt lax", { uses: ["Rökt lax"] }), 1);
});

Deno.test("redskap matchas exakt: längre redskapsord räknas inte som det kortare", () => {
  // Smörgåsgrill-recept godkänns när hushållet har Smörgåsgrill
  assertEquals(run({ tools: ["Smörgåsgrill"] }, "Toast", { steps: ["Tillaga i smörgåsgrillen."] }), 1);
  // Hushåll med bara Grill har inte smörgåsgrill
  assertEquals(run({ tools: ["Grill"] }, "Toast", { steps: ["Tillaga i smörgåsgrillen."] }), 0);
  // Grillrecept stoppas med bara Smörgåsgrill
  assertEquals(run({ tools: ["Smörgåsgrill"] }, "Grillad kyckling", { steps: ["Tillaga på grillen."] }), 0);
  // Rökugn-recept stoppas inte av "ugn" när hushållet har Rökugn men inte Ugn
  assertEquals(run({ tools: ["Rökugn"] }, "Rökt fisk", { steps: ["Tillaga i rökugnen."] }), 1);
  // Hushåll med bara Ugn har inte rökugn
  assertEquals(run({ tools: ["Ugn"] }, "Rökt fisk", { steps: ["Tillaga i rökugnen."] }), 0);
  // Recept som kräver både ugn och rökugn stoppas med bara Rökugn
  assertEquals(run({ tools: ["Rökugn"] }, "Fisk", { steps: ["Rök i rökugnen, grädda sedan i ugnen."] }), 0);
});

Deno.test("termometer: stektermometer och köttermometer kräver termometer", () => {
  assertEquals(run({ tools: ["Ugn"] }, "Stek", { steps: ["Mät med stektermometer."] }), 0);
  assertEquals(run({ tools: ["Ugn"] }, "Stek", { steps: ["Mät med köttermometer."] }), 0);
  assertEquals(run({ tools: ["Termometer", "Ugn"] }, "Stek", { steps: ["Mät med stektermometer."] }), 1);
});

Deno.test("redskap: bindestreck, sammansättningar och böjningar matchas, ingrediensprefix inte", () => {
  // sous-vide och sous vide är samma redskap
  assertEquals(run({ tools: ["Ugn"] }, "Lax", { steps: ["Tillaga laxen sous-vide."] }), 0);
  assertEquals(run({ tools: ["Sous vide"] }, "Lax", { steps: ["Tillaga laxen sous-vide."] }), 1);
  assertEquals(run({ tools: ["Sous-vide"] }, "Lax", { steps: ["Tillaga laxen sous vide."] }), 1);
  // Sammansättningar och böjningar kräver redskapet
  assertEquals(run({ tools: ["Grill"] }, "Fisk", { steps: ["Värm varmluftsugnen."] }), 0);
  assertEquals(run({ tools: ["Ugn"] }, "Kyckling", { steps: ["Tänd gasolgrillen."] }), 0);
  assertEquals(run({ tools: ["Ugn"] }, "Kyckling", { steps: ["Grilla kycklingen."] }), 0);
  assertEquals(run({ tools: ["Ugn"] }, "Kyckling", { steps: ["Grillad kyckling."] }), 0);
  assertEquals(run({ tools: ["Grill"] }, "Gratäng", { steps: ["Grädda i ugnen."] }), 0);
  // Ingredienser som börjar på ordet kräver inget redskap
  assertEquals(run({ tools: ["Ugn"] }, "Pasta", { uses: ["Grillost", "Grillkrydda"], steps: ["Blanda."] }), 1);
  // Hushållets sammansatta redskap räknas
  assertEquals(run({ tools: ["Gasolgrill"] }, "Kyckling", { steps: ["Grilla kycklingen."] }), 1);
  assertEquals(run({ tools: ["Varmluftsugn"] }, "Gratäng", { steps: ["Grädda i ugnen."] }), 1);
  // Handvisp är inte elvisp
  assertEquals(run({ tools: ["Ugn"] }, "Kaka", { steps: ["Vispa med handvisp."] }), 1);
  assertEquals(run({ tools: ["Ugn"] }, "Kaka", { steps: ["Vispa med elvispen."] }), 0);
});

Deno.test("'lugn' och 'lugnt' räknas inte som ugn", () => {
  assertEquals(run({ tools: ["Stekpanna"] }, "Stekt lax", { steps: ["Stek laxen och låt vila lugnt."] }), 1);
  assertEquals(run({ tools: ["Stekpanna"] }, "Ugnslax", { steps: ["Baka i ugnen."] }), 0);
});
