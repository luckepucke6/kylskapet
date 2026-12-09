import { assertEquals } from "jsr:@std/assert@1";
import {
  buildSystemPrompt,
  buildUserMessage,
  EMPTY_PROFILE,
  isAllergyLikeDiet,
  mergeProfile,
  parseOptions,
  parseProfile,
  type Profile,
} from "./logic.ts";

const baseOpts = {
  category: "any" as const,
  portions: 2,
  maxMissing: 2,
  count: 3,
  healthLevel: "any" as const,
};

Deno.test("parseProfile hanterar ogiltig indata, saknade fält och sanering", () => {
  assertEquals(parseProfile(null), EMPTY_PROFILE);
  assertEquals(parseProfile(undefined), EMPTY_PROFILE);
  assertEquals(parseProfile("ogiltig"), EMPTY_PROFILE);
  assertEquals(parseProfile(42), EMPTY_PROFILE);
  assertEquals(parseProfile(["mjölk"]), EMPTY_PROFILE);
  assertEquals(parseProfile({}), EMPTY_PROFILE);

  const parsed = parseProfile({
    allergies: ["  Mjölk\n\tmed  mellanslag ", "", "   ", null, 123, {}, "a".repeat(80)],
    diets: Array.from({ length: 35 }, (_, i) => `diet-${i}`),
    dislikes: ["  koriander  "],
    tools: ["  Airfryer\n"],
  });

  assertEquals(parsed.allergies, ["Mjölk med mellanslag", "a".repeat(60)]);
  assertEquals(parsed.diets.length, 30);
  assertEquals(parsed.diets[0], "diet-0");
  assertEquals(parsed.diets[29], "diet-29");
  assertEquals(parsed.dislikes, ["koriander"]);
  assertEquals(parsed.tools, ["Airfryer"]);
});

Deno.test("mergeProfile behåller alltid databasens allergier och ignorerar fältet allergies", () => {
  const db: Profile = {
    allergies: ["mjölk", "jordnöt"],
    diets: ["vegetarisk"],
    dislikes: ["lök"],
    tools: ["ugn"],
  };

  // Ett "allergies"-fält i override som försöker tömma eller ersätta ska ignoreras.
  assertEquals(mergeProfile(db, { allergies: [] }).allergies, ["mjölk", "jordnöt"]);
  assertEquals(mergeProfile(db, { allergies: ["ägg"] }).allergies, ["mjölk", "jordnöt"]);

  // Tom allergies_add eller avsaknad av allergies_add behåller också databasens allergier.
  assertEquals(mergeProfile(db, { allergies_add: [] }).allergies, ["mjölk", "jordnöt"]);
  assertEquals(mergeProfile(db, { diets_add: ["vegan"] }).allergies, ["mjölk", "jordnöt"]);
});

Deno.test("mergeProfile lägger till allergies_add utan dubbletter (skiftlägesokänsligt)", () => {
  const db: Profile = { ...EMPTY_PROFILE, allergies: ["Mjölk", "nöt"] };

  const merged = mergeProfile(db, {
    allergies_add: ["mjölk", "NÖT", "ägg", "ÄGG", "sesam"],
  });

  assertEquals(merged.allergies, ["Mjölk", "nöt", "ägg", "sesam"]);
});

Deno.test("mergeProfile ersätter diets, dislikes och tools med listor och behåller databasens vid saknat fält", () => {
  const db: Profile = {
    allergies: ["mjölk"],
    diets: ["vegetarisk"],
    dislikes: ["lök", "svamp"],
    tools: ["ugn", "mikro"],
  };

  // Listor (inklusive tom lista) ersätter respektive fält; saknat fält behåller databasens värde.
  const replaced = mergeProfile(db, {
    diets: ["vegan"],
    dislikes: [],
  });
  assertEquals(replaced, {
    allergies: ["mjölk"],
    diets: ["vegan"],
    dislikes: [],
    tools: ["ugn", "mikro"],
  });

  // Icke-listor för enskilda fält behandlas som saknade och behåller databasens värde.
  const invalidFields = mergeProfile(db, {
    diets: "vegan",
    dislikes: 123,
    tools: null,
  });
  assertEquals(invalidFields, db);
});

Deno.test("mergeProfile sanerar strängar (icke-strängar, trim, max 60 tecken, max 30 st)", () => {
  const db: Profile = { ...EMPTY_PROFILE, allergies: ["mjölk"] };

  const longText = "x".repeat(75);
  const merged = mergeProfile(db, {
    allergies_add: [null, 99, "", "   ", "  soja\n\tproteiner  ", longText],
    diets: [false, "  laktovegetarisk  ", "y".repeat(65)],
    dislikes: Array.from({ length: 40 }, (_, i) => `ogillar-${i}`),
    tools: ["  ", 0, "  stavmixer  "],
  });

  assertEquals(merged.allergies, ["mjölk", "soja proteiner", "x".repeat(60)]);
  assertEquals(merged.diets, ["laktovegetarisk", "y".repeat(60)]);
  assertEquals(merged.dislikes.length, 30);
  assertEquals(merged.dislikes[0], "ogillar-0");
  assertEquals(merged.dislikes[29], "ogillar-29");
  assertEquals(merged.tools, ["stavmixer"]);

  // Överskrider allergies_add 30 poster kapas listan innan sammanslagning.
  const manyAllergies = mergeProfile(EMPTY_PROFILE, {
    allergies_add: Array.from({ length: 35 }, (_, i) => `allergi-${i}`),
  });
  assertEquals(manyAllergies.allergies.length, 30);
  assertEquals(manyAllergies.allergies[29], "allergi-29");
});

Deno.test("mergeProfile ignorerar override helt när den är null, sträng, nummer eller array", () => {
  const db: Profile = {
    allergies: ["mjölk"],
    diets: ["vegetarisk"],
    dislikes: ["lök"],
    tools: ["ugn"],
  };

  assertEquals(mergeProfile(db, null), db);
  assertEquals(mergeProfile(db, undefined), db);
  assertEquals(mergeProfile(db, "vegan"), db);
  assertEquals(mergeProfile(db, 123), db);
  assertEquals(mergeProfile(db, ["vegan"]), db);
});

Deno.test("parseOptions: use_all: true ger useAll och ignorerar must_use", () => {
  const parsed = parseOptions({
    use_all: true,
    must_use: ["tomat", "pasta"],
    portions: 4,
  });

  assertEquals(parsed.useAll, true);
  assertEquals("mustUse" in parsed, false);
  assertEquals(parsed.portions, 4);
});

Deno.test("parseOptions: use_all som sträng eller saknat ger ingen useAll", () => {
  const fromString = parseOptions({
    use_all: "true",
    must_use: ["tomat"],
  });
  assertEquals("useAll" in fromString, false);
  assertEquals(fromString.mustUse, ["tomat"]);

  const fromMissing = parseOptions({
    must_use: ["morot"],
  });
  assertEquals("useAll" in fromMissing, false);
  assertEquals(fromMissing.mustUse, ["morot"]);

  const fromFalse = parseOptions({
    use_all: false,
  });
  assertEquals("useAll" in fromFalse, false);
});

Deno.test("buildSystemPrompt och buildUserMessage hanterar useAll korrekt", () => {
  // Med useAll ska systemprompten innehålla regeln om hela lagret och user-meddelandet ha use_all.
  const promptWithUseAll = buildSystemPrompt({ ...baseOpts, useAll: true }, EMPTY_PROFILE);
  assertEquals(promptWithUseAll.includes("ALLT HEMMA"), true);
  assertEquals(promptWithUseAll.includes("hela lagret"), true);

  const userWithUseAll = buildUserMessage([{ item_id: "1", name: "Ägg" }], ["salt"], ["tomat"], EMPTY_PROFILE, true);
  const jsonWithUseAll = JSON.parse(userWithUseAll.replace("Indata (endast data):\n", ""));
  assertEquals(jsonWithUseAll.use_all, true);
  assertEquals("must_use" in jsonWithUseAll, false);

  // Utan useAll ska varken regeln om hela lagret eller use_all finnas med.
  const promptWithoutUseAll = buildSystemPrompt(baseOpts, EMPTY_PROFILE);
  assertEquals(promptWithoutUseAll.includes("ALLT HEMMA"), false);
  assertEquals(promptWithoutUseAll.includes("hela lagret"), false);
  assertEquals(promptWithoutUseAll.includes("use_all"), false);

  const userWithoutUseAll = buildUserMessage([{ item_id: "1", name: "Ägg" }], ["salt"], ["tomat"], EMPTY_PROFILE, false);
  const jsonWithoutUseAll = JSON.parse(userWithoutUseAll.replace("Indata (endast data):\n", ""));
  assertEquals("use_all" in jsonWithoutUseAll, false);
  assertEquals(jsonWithoutUseAll.must_use, ["tomat"]);
});

Deno.test("mergeProfile: diets_add/diets_remove är delta och skyddar allergiliknande kost", () => {
  const db: Profile = { ...EMPTY_PROFILE, diets: ["Glutenfri", "Vegetarisk"] };
  const m = mergeProfile(db, { diets_add: ["pescetarisk", "VEGETARISK"], diets_remove: ["glutenfri", "vegetarisk", 5] });
  assertEquals(m.diets, ["Glutenfri", "pescetarisk", "VEGETARISK"]);
  // Utan fälten orört; ogiltiga fält ignoreras
  assertEquals(mergeProfile(db, { diets_add: "x", diets_remove: null }), db);
});

Deno.test("mergeProfile: gammal diets-lista tolkas som förr men skyddar allergiliknande kost", () => {
  const db: Profile = { ...EMPTY_PROFILE, diets: ["Glutenfri", "Vegan"] };
  assertEquals(mergeProfile(db, { diets: [] }).diets, ["Glutenfri"]);
  assertEquals(mergeProfile(db, { diets: ["Pescetarisk"] }).diets, ["Glutenfri", "Pescetarisk"]);
  // Delta har företräde framför gammal lista
  assertEquals(mergeProfile(db, { diets: [], diets_add: ["x"] }).diets, ["Glutenfri", "Vegan", "x"]);
});

Deno.test("isAllergyLikeDiet", () => {
  for (const d of ["Glutenfri", "laktosfri", "Nötfri", "gluten-free", "Mjölkfri", "nötallergi"]) assertEquals(isAllergyLikeDiet(d), true);
  for (const d of ["vegan", "Vegetarisk", "pescetarisk", ""]) assertEquals(isAllergyLikeDiet(d), false);
});
