// Tester av receptserverns urval: filterRecipeItems, daysLeft och kassering av gamla AI-svar.
import { assertEquals } from "jsr:@std/assert@1";
import { buildInventory, daysLeft, filterRecipeItems, validateRecipes, type ItemRow } from "./logic.ts";

const NOW = new Date("2026-12-12T11:00:00Z");
const item = (o: Partial<ItemRow> & { id: string }): ItemRow => ({
  name: "x", category: "other", qty_type: "count", level: null, count: 1, amount: null, unit: null,
  expires_on: null, date_kind: null, place: { name: "Skafferi", kind: "pantry" }, ...o,
});

Deno.test("filterRecipeItems: passerad use_by utesluts", () => {
  const out = filterRecipeItems([
    item({ id: "a", name: "Skinka", date_kind: "use_by", expires_on: "2026-12-11" }),
    item({ id: "b", name: "Skinka", date_kind: "use_by", expires_on: "2026-12-12" }),
  ], NOW);
  assertEquals(out.map((i) => i.id), ["b"]);
});

Deno.test("filterRecipeItems: torr vara med passerat bäst före behålls", () => {
  const out = filterRecipeItems([
    item({ id: "m", name: "Vetemjöl", category: "dry", date_kind: "best_before", expires_on: "2026-12-01" }),
  ], NOW);
  assertEquals(out.length, 1);
});

Deno.test("filterRecipeItems: saknad plats och rå kyckling utan märkning utesluts", () => {
  const out = filterRecipeItems([
    item({ id: "n", name: "Pasta", place: null }),
    item({ id: "k", name: "Kycklingfilé", category: "meat", place: { name: "Kyl", kind: "fridge" }, expires_on: "2026-12-13" }),
    item({ id: "ok", name: "Pasta", date_kind: "best_before", expires_on: "2026-12-01" }),
  ], NOW);
  assertEquals(out.map((i) => i.id), ["ok"]);
});

Deno.test("daysLeft: svensk dag mot UTC (00:30 Stockholm)", () => {
  // 00:30 svensk tid 13 dec = 23:30Z 12 dec; UTC-datum vore fortfarande 12:e
  const now = new Date("2026-12-12T23:30:00Z");
  assertEquals(daysLeft("2026-12-13", now), 0);
  assertEquals(daysLeft("2026-12-12", now), -1);
  // Sommar: 00:30 CEST 2 jul = 22:30Z 1 jul
  assertEquals(daysLeft("2026-07-02", new Date("2026-07-01T22:30:00Z")), 0);
  assertEquals(daysLeft(null, now), null);
});

Deno.test("buildInventory: days_left använder svensk dag", () => {
  const inv = buildInventory([item({ id: "a", date_kind: "best_before", expires_on: "2026-12-13", place: { name: "Skafferi", kind: "pantry" } })],
    new Date("2026-12-12T23:30:00Z"));
  assertEquals(inv[0].days_left, 0);
});

Deno.test("filterRecipeItems vid midnatt: vara som gick ut under AI-anropet utesluts", () => {
  const items = [item({ id: "u", name: "Skinka", date_kind: "use_by", expires_on: "2026-12-12" })];
  assertEquals(filterRecipeItems(items, new Date("2026-12-12T22:59:00Z")).length, 1);
  assertEquals(filterRecipeItems(items, new Date("2026-12-12T23:00:00Z")).length, 0);
});

// Samma sekvens som index.ts: validIds byggs av filterRecipeItems, svaret valideras mot dem.
const recipe = (ids: string[]) => ({
  title: "Rätt", category: "dinner", portions: 2, minutes: 20,
  uses: ids.map((id) => ({ item_id: id, name: "x", amount_note: "1" })), missing: [], steps: ["Laga"],
});

Deno.test("gammalt AI-svar: ogiltigt id och id för utesluten vara kasseras", () => {
  const items = [
    item({ id: "good", name: "Pasta", date_kind: "best_before", expires_on: "2026-12-01" }),
    item({ id: "bad", name: "Skinka", date_kind: "use_by", expires_on: "2026-12-11" }),
  ];
  const valid = filterRecipeItems(items, NOW);
  const ids = new Set(valid.map((i) => i.id));
  const reasons: Record<string, number> = {};
  const out = validateRecipes(
    { recipes: [recipe(["good"]), recipe(["bad"]), recipe(["finns-inte"]), recipe(["good", "bad"])] },
    ids, 3, 6, undefined, undefined, [], reasons,
  );
  assertEquals(out.length, 1);
  assertEquals(out[0].uses[0].item_id, "good");
  assertEquals(reasons["item_id"], 3);
});
