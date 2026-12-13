// Oberoende tester av serverkopian av datumreglerna (samma fall som src/lib/dateRules.test.ts).
import { assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { assessDate, nextStockholmMidnight, type DateAssessmentInput } from "./dateRules.ts";
// Importmappningen i deno.json löser klientens importer utan filändelse.
import { assessDate as clientAssess, nextStockholmMidnight as clientMidnight } from "../../../src/lib/dateRules.ts";

// Fast "nu": 12 dec 2026 kl 12 svensk tid (CET)
const NOW = new Date("2026-12-12T11:00:00Z");

Deno.test("use_by idag till dag 3: warn och Ät snart", () => {
  for (const [date, days] of [["2026-12-12", 0], ["2026-12-15", 3]] as const) {
    const a = assessDate({ name: "Skinka", dateKind: "use_by", expiresOn: date, now: NOW });
    assertEquals(a.level, "warn");
    assertEquals(a.daysLeft, days);
    assertEquals(a.includeInEatSoon, true);
    assertEquals(a.term, "Sista förbrukningsdag");
  }
});

Deno.test("use_by dag 4: ingen varning", () => {
  const a = assessDate({ dateKind: "use_by", expiresOn: "2026-12-16", now: NOW });
  assertNotEquals(a.level, "warn");
  assertEquals(a.includeInEatSoon, false);
});

Deno.test("use_by passerad: utesluten", () => {
  const a = assessDate({ dateKind: "use_by", expiresOn: "2026-12-11", now: NOW });
  assertEquals(a.level, "expired_use_by");
  assertEquals(a.label, "Sista förbrukningsdag passerad");
  assertEquals(a.includeInEatSoon, false);
  assertEquals(a.excludeFromSuggestions, true);
});

Deno.test("felaktig kategori (dry/mjöl) med use_by passerad är utesluten", () => {
  const a = assessDate({ name: "Havregryn", category: "dry", placeKind: "pantry", dateKind: "use_by", expiresOn: "2026-12-01", now: NOW });
  assertEquals(a.level, "expired_use_by");
  assertEquals(a.excludeFromSuggestions, true);
});

Deno.test("use_by utan datum eller med ogiltigt datum: check, utesluten", () => {
  for (const expiresOn of [null, "2026-02-31"]) {
    const a = assessDate({ dateKind: "use_by", expiresOn, now: NOW });
    assertEquals(a.level, "check");
    assertEquals(a.label, "Kontrollera märkningen");
    assertEquals(a.excludeFromSuggestions, true);
    assertEquals(a.daysLeft, null);
  }
});

Deno.test("rå kyckling i kyl med okänd märkning: check och utesluten", () => {
  for (const d of ["2026-12-13", "2026-12-10", null]) {
    const a = assessDate({ name: "Kycklingfilé", category: "meat", placeKind: "fridge", dateKind: null, expiresOn: d, now: NOW });
    assertEquals(a.level, "check");
    assertEquals(a.excludeFromSuggestions, true);
    assertEquals(a.includeInEatSoon, false);
  }
  assertEquals(assessDate({ name: "Kyckling", storage: "fridge", expiresOn: "2026-12-13", now: NOW }).level, "check");
});

Deno.test("kycklingbuljong och grillad kyckling är inte rå kyckling", () => {
  const a = assessDate({ name: "Kycklingbuljong", category: "dry", placeKind: "pantry", dateKind: "best_before", expiresOn: "2026-12-11", now: NOW });
  assertEquals(a.level, "quiet");
  assertEquals(a.excludeFromSuggestions, false);
  assertEquals(assessDate({ name: "Kycklingbuljong", placeKind: "fridge", dateKind: null, expiresOn: "2026-12-13", now: NOW }).excludeFromSuggestions, false);
  assertEquals(assessDate({ name: "Grillad kyckling", placeKind: "fridge", dateKind: null, expiresOn: "2026-12-13", now: NOW }).excludeFromSuggestions, false);
});

Deno.test("kylmjölk och kylost med bäst före", () => {
  for (const name of ["Mjölk", "Ost", "Prästost"]) {
    const a = assessDate({ name, category: "dairy", placeKind: "fridge", dateKind: "best_before", expiresOn: "2026-12-14", now: NOW });
    assertEquals(a.level, "notice");
    assertEquals(a.includeInEatSoon, true);
    assertEquals(a.label, "Bäst före om 2 dagar");
  }
  const past = assessDate({ name: "Mjölk", placeKind: "fridge", dateKind: "best_before", expiresOn: "2026-12-11", now: NOW });
  assertEquals(past.level, "notice");
  assertEquals(past.label, "Bäst före igår");
  assertEquals(past.includeInEatSoon, false);
  assertEquals(past.excludeFromSuggestions, false);
  assertEquals(assessDate({ name: "Ost", placeKind: "fridge", dateKind: "best_before", expiresOn: "2026-12-20", now: NOW }).level, "quiet");
});

Deno.test("mjölkpulver är inte kylmjölk", () => {
  const a = assessDate({ name: "Mjölkpulver", category: "dry", placeKind: "pantry", dateKind: "best_before", expiresOn: "2026-12-11", now: NOW });
  assertEquals(a.level, "quiet");
  const b = assessDate({ name: "Mjölkpulver", placeKind: "fridge", dateKind: "best_before", expiresOn: "2026-12-13", now: NOW });
  assertNotEquals(b.level, "notice");
  assertEquals(b.includeInEatSoon, false);
});

Deno.test("torrvaror med bäst före passerat: quiet, ej utesluten", () => {
  for (const name of ["Vetemjöl", "Havregryn"]) {
    const a = assessDate({ name, category: "dry", placeKind: "pantry", dateKind: "best_before", expiresOn: "2026-12-11", now: NOW });
    assertEquals(a.level, "quiet");
    assertEquals(a.label, "Bäst före igår");
    assertEquals(a.includeInEatSoon, false);
    assertEquals(a.excludeFromSuggestions, false);
  }
  assertEquals(assessDate({ name: "Mjöl", placeKind: "fridge", dateKind: "best_before", expiresOn: "2026-12-11", now: NOW }).level, "check");
});

Deno.test("osäkra träffar och saknat datum", () => {
  assertEquals(assessDate({ name: "Mystisk burk", dateKind: "best_before", expiresOn: "2026-12-13", now: NOW }).level, "check");
  assertEquals(assessDate({ name: "Sylt", dateKind: null, expiresOn: "2026-12-13", now: NOW }).level, "check");
  for (const expiresOn of [null, undefined, ""]) {
    const a = assessDate({ name: "Mjölk", placeKind: "fridge", dateKind: "best_before", expiresOn, now: NOW });
    assertEquals(a.level, "none");
    assertEquals(a.daysLeft, null);
    assertEquals(a.includeInEatSoon, false);
  }
});

Deno.test("singular och plural i etiketter", () => {
  assertEquals(assessDate({ dateKind: "use_by", expiresOn: "2026-12-13", now: NOW }).label, "Sista förbrukningsdag om 1 dag");
  assertEquals(assessDate({ dateKind: "use_by", expiresOn: "2026-12-14", now: NOW }).label, "Sista förbrukningsdag om 2 dagar");
  assertEquals(assessDate({ name: "Mjölk", placeKind: "fridge", dateKind: "best_before", expiresOn: "2026-12-12", now: NOW }).label, "Bäst före idag");
  assertEquals(assessDate({ name: "Mjölk", placeKind: "fridge", dateKind: "best_before", expiresOn: "2026-12-09", now: NOW }).label, "Bäst före för 3 dagar sedan");
});

Deno.test("midnatt Stockholm vinter (CET) och sommar (CEST)", () => {
  const d = (now: string, expiresOn: string) => assessDate({ dateKind: "use_by", expiresOn, now: new Date(now) }).daysLeft;
  assertEquals(d("2026-12-12T22:59:00Z", "2026-12-13"), 1);
  assertEquals(d("2026-12-12T23:00:00Z", "2026-12-13"), 0);
  assertEquals(d("2026-07-01T21:59:00Z", "2026-07-02"), 1);
  assertEquals(d("2026-07-01T22:00:00Z", "2026-07-02"), 0);
});

Deno.test("UTC-datum skiljer sig från svenskt datum; Date som expiresOn", () => {
  assertEquals(assessDate({ dateKind: "use_by", expiresOn: "2026-12-13", now: new Date("2026-12-12T23:30:00Z") }).daysLeft, 0);
  assertEquals(assessDate({ dateKind: "use_by", expiresOn: new Date("2026-12-12T23:30:00Z"), now: NOW }).daysLeft, 1);
});

Deno.test("nextStockholmMidnight vinter, sommar och gränser", () => {
  assertEquals(nextStockholmMidnight(new Date("2026-12-12T11:00:00Z")).toISOString(), "2026-12-12T23:00:00.000Z");
  assertEquals(nextStockholmMidnight(new Date("2026-07-01T10:00:00Z")).toISOString(), "2026-07-01T22:00:00.000Z");
  assertEquals(nextStockholmMidnight(new Date("2026-12-12T23:00:00Z")).toISOString(), "2026-12-13T23:00:00.000Z");
  assertEquals(nextStockholmMidnight(new Date("2026-03-29T10:00:00Z")).toISOString(), "2026-03-29T22:00:00.000Z");
});

// Paritet: server och klient ska ge identiskt resultat för samma indata.
Deno.test("paritet mellan serverkopia och klient", () => {
  const names = ["Mjölk", "Ost", "Vetemjöl", "Havregryn", "Mjölkpulver", "Kycklingfilé", "Kycklingbuljong", "Grillad kyckling", "Sylt", "Ketchup", "Köttfärs", "Lövbiff", undefined];
  const cats = ["dairy", "dry", "meat", "spice", "other", undefined];
  const places = ["fridge", "freezer", "pantry", "spice", "fruit", "custom", undefined] as const;
  const kinds = ["best_before", "use_by", null, undefined] as const;
  const dates = [null, "", "2026-02-31", "2026-12-01", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-15", "2026-12-16"];
  const nows = ["2026-12-12T11:00:00Z", "2026-12-12T23:00:00Z", "2026-07-01T21:59:00Z", "2026-03-29T00:30:00Z"].map((s) => new Date(s));
  let n = 0;
  for (const name of names) for (const category of cats) for (const placeKind of places)
    for (const dateKind of kinds) for (const expiresOn of dates) {
      const now = nows[n++ % nows.length];
      const input = { name, category, placeKind, dateKind, expiresOn, now } as DateAssessmentInput;
      assertEquals(assessDate(input), clientAssess(input), JSON.stringify(input));
    }
  for (const now of nows) assertEquals(nextStockholmMidnight(now).getTime(), clientMidnight(now).getTime());
});
