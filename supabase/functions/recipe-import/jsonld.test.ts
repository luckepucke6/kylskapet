import { assertEquals, assertExists } from "jsr:@std/assert@1";
import {
  CATEGORIES, findJsonLdRecipe, htmlToText, importFromHtmlWithoutAi, parseIngredient, recipeFromJsonLd, validateImported,
} from "./logic.ts";

const page = (ld: unknown) =>
  `<html><script type="application/ld+json">${JSON.stringify(ld)}</script></html>`;

const recipe = {
  "@type": ["Recipe", "Thing"], name: "Pannkakor", recipeYield: "4 portioner",
  totalTime: "PT1H15M", recipeCategory: "Frukost",
  recipeIngredient: ["3 dl mjölk", "1 1/2 tsk salt", "½ lök"],
  recipeInstructions: [
    { "@type": "HowToSection", name: "Smet", itemListElement: [{ "@type": "HowToStep", text: "Vispa." }] },
    { "@type": "HowToStep", text: "Stek." },
  ],
};

Deno.test("JSON-LD i @graph ger recept utan AI", () => {
  const r = importFromHtmlWithoutAi(page({ "@graph": [{ "@type": "WebPage" }, recipe] }));
  assertExists(r);
  assertEquals(r.title, "Pannkakor");
  assertEquals(r.portions, 4);
  assertEquals(r.minutes, 75);
  assertEquals(r.category, "breakfast");
  assertEquals(r.steps, ["Vispa.", "Stek."]);
  assertEquals(r.ingredients_parsed?.length, 3);
});

Deno.test("JSON-LD som array och @type som array", () => {
  assertExists(importFromHtmlWithoutAi(page([{ "@type": "Thing" }, recipe])));
});

Deno.test("ofullständig JSON-LD eller ingen JSON-LD ger null (AI-fallback)", () => {
  assertEquals(importFromHtmlWithoutAi(page({ "@type": "Recipe", name: "X" })), null);
  assertEquals(importFromHtmlWithoutAi("<html>ingen</html>"), null);
});

Deno.test("ingrediensparsning", () => {
  assertEquals(parseIngredient("2 dl mjölk"), { name: "mjölk", amount: 2, unit: "dl", raw: "2 dl mjölk" });
  assertEquals(parseIngredient("1 1/2 tsk salt").amount, 1.5);
  assertEquals(parseIngredient("½ lök"), { name: "lök", amount: 0.5, unit: null, raw: "½ lök" });
  assertEquals(parseIngredient("1½ dl vatten").amount, 1.5);
  assertEquals(parseIngredient("2,5 dl grädde").amount, 2.5);
  assertEquals(parseIngredient("2 cups flour").unit, "cups");
  assertEquals(parseIngredient("salt efter smak"), { name: "salt efter smak", amount: null, unit: null, raw: "salt efter smak" });
});

Deno.test("gammalt svarsformat validerar och dessert accepteras", () => {
  const old = { title: "T", category: "dinner", portions: 2, minutes: 5, ingredients: ["a"], steps: ["b"] };
  assertExists(validateImported(old));
  assertEquals(validateImported(old)?.ingredients_parsed, undefined);
  assertExists(validateImported({ ...old, ingredients_parsed: "skräp" }));
  assertEquals(validateImported({ ...old, category: "dessert" })?.category, "dessert");
  assertEquals(CATEGORIES.includes("dessert"), true);
});

Deno.test("många oavslutade script-taggar ger snabbt svar", () => {
  const html = "<script>".repeat(100_000) + "<<<<".repeat(50_000);
  const t0 = performance.now();
  assertEquals(importFromHtmlWithoutAi(html), null);
  assertEquals(typeof htmlToText(html), "string");
  assertEquals(findJsonLdRecipe("<script type='application/ld+json'>".repeat(50_000)), null);
  if (performance.now() - t0 > 2000) throw new Error("för långsamt");
});

Deno.test("djupt nästlade recipeInstructions ger null utan krasch", () => {
  let deep: unknown = "steg";
  for (let i = 0; i < 5000; i++) deep = { itemListElement: [deep] };
  const ld = { "@type": "Recipe", name: "X", recipeIngredient: ["1 dl mjölk"], recipeInstructions: deep };
  assertEquals(recipeFromJsonLd(ld), null);
  assertEquals(importFromHtmlWithoutAi(page({ ...ld, recipeYield: { a: 1 }, keywords: [null, {}] })), null);
});
