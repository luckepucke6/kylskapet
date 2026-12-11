import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  extractJson,
  validateProduct,
  validateProductRequest,
} from "./logic.ts";

// En giltig minimal base64-sträng (PNG-signatur) för testbilder.
const SMALL_B64 = "iVBORw0KGgo=";

Deno.test("validateProductRequest godkänner giltig begäran med en eller två bilder", () => {
  assertEquals(
    validateProductRequest({
      barcode: "7310865004703",
      images: [{ media_type: "image/jpeg", image_base64: SMALL_B64 }],
    }),
    {
      ok: true,
      barcode: "7310865004703",
      images: [{ media_type: "image/jpeg", image_base64: SMALL_B64 }],
    },
  );

  const two = validateProductRequest({
    barcode: "12345670",
    images: [
      { media_type: "image/png", image_base64: SMALL_B64 },
      { media_type: "image/webp", image_base64: SMALL_B64 },
    ],
  });
  assertEquals(two.ok, true);
});

Deno.test("validateProductRequest nekar ogiltig streckkod", () => {
  const image = [{ media_type: "image/jpeg", image_base64: SMALL_B64 }];
  const error = { ok: false as const, error: "Streckkoden måste bestå av 8–14 siffror." };

  assertEquals(validateProductRequest({ barcode: "1234567", images: image }), error); // 7 siffror
  assertEquals(validateProductRequest({ barcode: "123456789012345", images: image }), error); // 15 siffror
  assertEquals(validateProductRequest({ barcode: "12345abc", images: image }), error);
  assertEquals(validateProductRequest({ barcode: "1234 5678", images: image }), error);
  assertEquals(validateProductRequest({ barcode: 12345678, images: image }), error); // tal, inte sträng
  assertEquals(validateProductRequest({ images: image }), error); // saknas
});

Deno.test("validateProductRequest nekar 0 eller 3 bilder", () => {
  const error = { ok: false as const, error: "Ange en eller två bilder." };

  assertEquals(validateProductRequest({ barcode: "12345678", images: [] }), error);
  assertEquals(validateProductRequest({ barcode: "12345678" }), error);

  const img = { media_type: "image/jpeg", image_base64: SMALL_B64 };
  assertEquals(
    validateProductRequest({ barcode: "12345678", images: [img, img, img] }),
    error,
  );
});

Deno.test("validateProductRequest nekar fel media_type", () => {
  const error = { ok: false as const, error: "Bildtypen stöds inte." };

  for (const media_type of ["image/gif", "image/svg+xml", "application/pdf", "IMAGE/JPEG", ""]) {
    assertEquals(
      validateProductRequest({
        barcode: "12345678",
        images: [{ media_type, image_base64: SMALL_B64 }],
      }),
      error,
    );
  }
});

Deno.test("validateProductRequest nekar för stor eller ogiltig bild", () => {
  const error = { ok: false as const, error: "Bilden är för stor eller ogiltig." };
  const wrap = (image_base64: unknown) => ({
    barcode: "12345678",
    images: [{ media_type: "image/jpeg", image_base64 }],
  });

  // Över gränsen (4 000 000 tecken), längd delbar med 4 så bara storleken felar
  assertEquals(validateProductRequest(wrap("A".repeat(4_000_004))), error);
  // Precis på gränsen går igenom
  assertEquals(validateProductRequest(wrap("A".repeat(4_000_000))).ok, true);

  // Ogiltig base64: längd som inte är delbar med 4, tecken utanför alfabetet, ej sträng
  assertEquals(validateProductRequest(wrap("abc")), error);
  assertEquals(validateProductRequest(wrap("ab!d")), error);
  assertEquals(validateProductRequest(wrap(12345)), error);
});

Deno.test("validateProductRequest nekar icke-objekt och ogiltiga bildposter", () => {
  assertEquals(validateProductRequest(null), { ok: false as const, error: "Ogiltig förfrågan." });
  assertEquals(validateProductRequest("text"), { ok: false as const, error: "Ogiltig förfrågan." });
  assertEquals(validateProductRequest([]), { ok: false as const, error: "Ogiltig förfrågan." });
  assertEquals(
    validateProductRequest({ barcode: "12345678", images: ["bild"] }),
    { ok: false as const, error: "Ogiltig bild." },
  );
});

Deno.test("extractJson läser ren JSON, kodstaket och JSON omgiven av text", () => {
  assertEquals(extractJson('{"name":"Havregryn"}'), { name: "Havregryn" });
  assertEquals(extractJson('  {"a":1}  \n'), { a: 1 });
  assertEquals(extractJson('```json\n{"a":1}\n```'), { a: 1 });
  assertEquals(extractJson('```\n{"a":2}\n```'), { a: 2 });
  assertEquals(extractJson('Här är svaret: {"a":3} hoppas det hjälper'), { a: 3 });
});

Deno.test("extractJson kastar fel när ingen giltig JSON finns", () => {
  assertThrows(() => extractJson("inget json här"), Error, "Ingen JSON i svaret");
  assertThrows(() => extractJson("}{"), Error, "Ingen JSON i svaret");
  assertThrows(() => extractJson('{"a":'));
});

Deno.test("validateProduct nekar icke-objekt, skräp och saknat eller tomt namn", () => {
  assertEquals(validateProduct(null), null);
  assertEquals(validateProduct(undefined), null);
  assertEquals(validateProduct("produkt"), null);
  assertEquals(validateProduct(42), null);
  assertEquals(validateProduct([{ name: "X" }]), null);
  assertEquals(validateProduct({}), null);
  assertEquals(validateProduct({ name: 123 }), null);
  assertEquals(validateProduct({ name: "   " }), null);
  assertEquals(validateProduct({ name: "" }), null);
});

Deno.test("validateProduct nekar svar med error-fältet från modellen", () => {
  assertEquals(validateProduct({ error: "ingen_produkt" }), null);
  assertEquals(validateProduct({ error: "ingen_produkt", name: "Mjölk" }), null);
});

Deno.test("validateProduct nekar kcal utanför 0–900", () => {
  const withKcal = (kcal: unknown) => validateProduct({ name: "X", per100: { kcal } })?.per100.kcal;

  assertEquals(withKcal(-1), null);
  assertEquals(withKcal(901), null);
  assertEquals(withKcal("250"), null);
  assertEquals(withKcal(NaN), null);
  assertEquals(withKcal(Infinity), null);
  assertEquals(withKcal(0), 0);
  assertEquals(withKcal(900), 900);
  assertEquals(withKcal(250), 250);
});

Deno.test("validateProduct nekar gram utanför 0–100", () => {
  const p = validateProduct({
    name: "X",
    per100: { protein: -0.1, carbs: 100.5, fat: 100, sugar: 0, fiber: "3" },
  });
  assertEquals(p?.per100.protein, null);
  assertEquals(p?.per100.carbs, null);
  assertEquals(p?.per100.fat, 100);
  assertEquals(p?.per100.sugar, 0);
  assertEquals(p?.per100.fiber, null);
});

Deno.test("validateProduct räknar ut salt från natrium × 2,5", () => {
  const p = validateProduct({ name: "Buljong", per100: { sodium: 0.4 } });
  assertEquals(p?.per100.salt, 1);

  const fraction = validateProduct({ name: "Buljong", per100: { sodium: 0.12 } });
  assertEquals(fraction?.per100.salt, 0.3);
});

Deno.test("validateProduct nekar natrium utanför 0–100 och ger salt null", () => {
  // Natrium 50 g ger salt 125 g, över gränsen för salt
  assertEquals(validateProduct({ name: "X", per100: { sodium: 50 } })?.per100.salt, null);
  assertEquals(validateProduct({ name: "X", per100: { sodium: -1 } })?.per100.salt, null);
});

Deno.test("validateProduct låter angivet salt gå före natrium", () => {
  const p = validateProduct({ name: "X", per100: { salt: 2, sodium: 0.4 } });
  assertEquals(p?.per100.salt, 2);

  // Ogiltigt salt faller tillbaka på natrium
  const fallback = validateProduct({ name: "X", per100: { salt: 500, sodium: 0.4 } });
  assertEquals(fallback?.per100.salt, 1);
});

Deno.test("validateProduct validerar basis och confidence", () => {
  const base = { name: "X" };
  assertEquals(validateProduct({ ...base, basis: "100g" })?.basis, "100g");
  assertEquals(validateProduct({ ...base, basis: "100ml" })?.basis, "100ml");
  assertEquals(validateProduct({ ...base, basis: "1kg" })?.basis, "unknown");
  assertEquals(validateProduct({ ...base, basis: "unknown" })?.basis, "unknown");
  assertEquals(validateProduct(base)?.basis, "unknown");

  assertEquals(validateProduct({ ...base, confidence: "high" })?.confidence, "high");
  assertEquals(validateProduct({ ...base, confidence: "medium" })?.confidence, "medium");
  assertEquals(validateProduct({ ...base, confidence: "low" })?.confidence, "low");
  assertEquals(validateProduct({ ...base, confidence: "very high" })?.confidence, "low");
  assertEquals(validateProduct(base)?.confidence, "low");
});

Deno.test("validateProduct trimmar namn och begränsar till 100 tecken", () => {
  assertEquals(validateProduct({ name: "  Havregryn  " })?.name, "Havregryn");

  const long = "a".repeat(150);
  assertEquals(validateProduct({ name: long })?.name.length, 100);

  // Avklippt vid mellanslag ska inte lämna avslutande mellanslag
  const spaceAt100 = "a".repeat(99) + " " + "b".repeat(10);
  assertEquals(validateProduct({ name: spaceAt100 })?.name, "a".repeat(99));
});

Deno.test("validateProduct trimmar varumärke och ger null när det saknas", () => {
  assertEquals(validateProduct({ name: "X", brand: " Arla " })?.brand, "Arla");
  assertEquals(validateProduct({ name: "X", brand: "   " })?.brand, null);
  assertEquals(validateProduct({ name: "X", brand: 5 })?.brand, null);
  assertEquals(validateProduct({ name: "X" })?.brand, null);
});

Deno.test("validateProduct behåller läsbara uppgifter när näringsvärden saknas", () => {
  const p = validateProduct({ name: "Mjölk", per100: "trasigt" });
  assertEquals(p, {
    name: "Mjölk",
    brand: null,
    per100: {
      kcal: null,
      protein: null,
      carbs: null,
      fat: null,
      sugar: null,
      salt: null,
      fiber: null,
    },
    basis: "unknown",
    package_weight_g: null,
    confidence: "low",
  });
});
