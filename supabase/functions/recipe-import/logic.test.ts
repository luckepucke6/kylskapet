import { assertEquals, assertInstanceOf } from "jsr:@std/assert@1";
import {
  extractJson,
  findJsonLdRecipe,
  htmlToText,
  isPrivateIp,
  parseSafeUrl,
  sourceText,
  validateRecipeText,
  validateImported,
} from "./logic.ts";

Deno.test("isPrivateIp klassar privata, publika och ogiltiga adresser", () => {
  // Privata och reserverade IPv4-intervall
  assertEquals(isPrivateIp("127.0.0.1"), true);
  assertEquals(isPrivateIp("10.1.2.3"), true);
  assertEquals(isPrivateIp("172.16.0.1"), true);
  assertEquals(isPrivateIp("192.168.1.1"), true);
  assertEquals(isPrivateIp("169.254.169.254"), true);
  assertEquals(isPrivateIp("100.64.0.1"), true);

  // Publik IPv4
  assertEquals(isPrivateIp("172.32.0.1"), false);
  assertEquals(isPrivateIp("8.8.8.8"), false);

  // Privata IPv6-adresser och IPv4-mappad IPv6
  assertEquals(isPrivateIp("::1"), true);
  assertEquals(isPrivateIp("fd00::1"), true);
  assertEquals(isPrivateIp("fe80::1"), true);
  assertEquals(isPrivateIp("::ffff:127.0.0.1"), true);

  // Ogiltiga strängar nekas för säkerhets skull (räknas som privat)
  assertEquals(isPrivateIp("abc"), true);
});

Deno.test("parseSafeUrl godkänner publik HTTPS-URL och nekar osäkra/lokala", () => {
  const ok = parseSafeUrl("https://example.com/x");
  assertInstanceOf(ok, URL);
  assertEquals(ok.href, "https://example.com/x");

  // Otillåtna protokoll
  assertEquals(parseSafeUrl("ftp://example.com/x"), null);
  assertEquals(parseSafeUrl("javascript:alert(1)"), null);
  assertEquals(parseSafeUrl("file:///etc/passwd"), null);

  // Loopback, länk-lokal och interna värdnamn
  assertEquals(parseSafeUrl("http://localhost"), null);
  assertEquals(parseSafeUrl("http://127.0.0.1"), null);
  assertEquals(parseSafeUrl("http://[::1]"), null);
  assertEquals(parseSafeUrl("http://169.254.169.254"), null);
  assertEquals(parseSafeUrl("http://intranat"), null);
  assertEquals(parseSafeUrl("https://printer.local/x"), null);
  assertEquals(parseSafeUrl("https://api.internal/x"), null);

  // Inloggningsuppgifter och icke-standardport
  assertEquals(parseSafeUrl("https://user:pass@example.com/x"), null);
  assertEquals(parseSafeUrl("https://example.com:8080/x"), null);
});

Deno.test("findJsonLdRecipe hittar Recipe i olika JSON-LD-strukturer", () => {
  // Direkt Recipe-objekt
  const directHtml =
    `<script type="application/ld+json">{"@type":"Recipe","name":"Pannkakor"}</script>`;
  assertEquals(findJsonLdRecipe(directHtml), { "@type": "Recipe", name: "Pannkakor" });

  // Recipe inuti @graph
  const graphHtml =
    `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":"Recipe","name":"Soppa"}]}</script>`;
  assertEquals(findJsonLdRecipe(graphHtml), { "@type": "Recipe", name: "Soppa" });

  // Recipe i toppnivå-array
  const arrayHtml =
    `<script type="application/ld+json">[{"@type":"BreadcrumbList"},{"@type":"Recipe","name":"Bröd"}]</script>`;
  assertEquals(findJsonLdRecipe(arrayHtml), { "@type": "Recipe", name: "Bröd" });

  // Trasig JSON i första blocket hoppas över så nästa giltiga Recipe hittas
  const brokenThenValidHtml = `
    <script type="application/ld+json">{trasig json</script>
    <script type="application/ld+json">{"@type":"Recipe","name":"Pasta"}</script>
  `;
  assertEquals(findJsonLdRecipe(brokenThenValidHtml), { "@type": "Recipe", name: "Pasta" });

  // HTML utan Recipe returnerar null
  assertEquals(findJsonLdRecipe("<html><body><p>Ingen JSON-LD</p></body></html>"), null);
});

Deno.test("htmlToText tar bort script, style och HTML-taggar", () => {
  const html = `
    <html>
      <head>
        <style>body { color: red; }</style>
        <script>console.log("hemligt");</script>
      </head>
      <body><h1>Paj</h1><p>Blanda <b>mjöl</b> och smör.</p></body>
    </html>
  `;
  assertEquals(htmlToText(html), "Paj Blanda mjöl och smör.");
});

Deno.test("sourceText föredrar JSON-LD Recipe framför ren sidtext", () => {
  const withRecipe = `
    <script type="application/ld+json">{"@type":"Recipe","name":"Chili"}</script>
    <p>Vanlig sidtext</p>
  `;
  assertEquals(sourceText(withRecipe).startsWith("JSON-LD Recipe:"), true);

  const withoutRecipe = "<html><body><p>Bara vanlig sidtext</p></body></html>";
  assertEquals(sourceText(withoutRecipe).startsWith("Sidtext:"), true);
});

Deno.test("validateImported validerar fält, nekar fel och sätter standardvärden", () => {
  // Giltigt komplett recept
  const valid = validateImported({
    title: "Köttbullar",
    category: "dinner",
    portions: 4,
    minutes: 30,
    ingredients: ["500 g färs"],
    steps: ["Stek i panna"],
  });
  assertEquals(valid, {
    title: "Köttbullar",
    category: "dinner",
    portions: 4,
    minutes: 30,
    ingredients: ["500 g färs"],
    steps: ["Stek i panna"],
  });

  // Felobjekt, tom steps och okänd category ska ge null
  assertEquals(validateImported({ error: "inget_recept" }), null);
  assertEquals(
    validateImported({ title: "Tom", ingredients: ["1 ägg"], steps: [] }),
    null,
  );
  assertEquals(
    validateImported({
      title: "Fel kategori",
      category: "middag-xyz",
      ingredients: ["1 ägg"],
      steps: ["Vispa"],
    }),
    null,
  );

  // Saknade valfria fält faller tillbaka till portions=2, minutes=0, category="dinner"
  const defaults = validateImported({
    title: "Gröt",
    ingredients: ["1 dl havregryn"],
    steps: ["Koka i 3 minuter"],
  });
  assertEquals(defaults, {
    title: "Gröt",
    category: "dinner",
    portions: 2,
    minutes: 0,
    ingredients: ["1 dl havregryn"],
    steps: ["Koka i 3 minuter"],
  });
});

Deno.test("extractJson parsar JSON i ```json-kodblock", () => {
  const raw = 'Här är receptet:\n```json\n{"title":"Soppa","steps":["Koka"]}\n```';
  assertEquals(extractJson(raw), { title: "Soppa", steps: ["Koka"] });
});

Deno.test("IPv6 är fail-closed och localhost med punkt nekas", () => {
  for (const ip of ["::7f00:1", "::ffff:7f00:1", "64:ff9b::7f00:1", "2002:7f00:1::", "fec0::1", "ff02::1", "::a9fe:a9fe", "zz:1"]) {
    assertEquals(isPrivateIp(ip), true, ip);
  }
  assertEquals(isPrivateIp("2606:4700:4700::1111"), false);
  assertEquals(parseSafeUrl("http://localhost./x"), null);
  assertEquals(parseSafeUrl("http://[::7f00:1]/"), null);
  assertEquals(isPrivateIp("0.0.0.0"), true);
  assertEquals(isPrivateIp("224.0.0.1"), true);
});

Deno.test("mapCategory matchar hela ord och låter recipeCategory gå först", async () => {
  const { mapCategory } = await import("./logic.ts");
  for (const k of ["ugnsbakad lax", "bakpotatis", "pannkakor", "fiskkakor", "pancake", "glassnudlar"]) {
    if (mapCategory({ keywords: k }) === "dessert") throw new Error(k);
  }
  assertEquals(mapCategory({ keywords: "kaka, glass" }), "dessert");
  assertEquals(mapCategory({ recipeCategory: "Efterrätt" }), "dessert");
  assertEquals(mapCategory({ recipeCategory: "Paj" }), "dessert");
  assertEquals(mapCategory({ keywords: "paj" }), "dinner");
  assertEquals(mapCategory({ recipeCategory: "Frukost", keywords: "kaka" }), "breakfast");
});

Deno.test("validateRecipeText trimmar, rensar styrtecken och kontrollerar längd", () => {
  const ok = validateRecipeText("  2 dl mjölk\u0000\u0007\n\tVisp ihop allt.  ");
  assertEquals(ok, { ok: true, text: "2 dl mjölk\n\tVisp ihop allt." });
  assertEquals(validateRecipeText("kort").ok, false);
  assertEquals(validateRecipeText("x".repeat(19)).ok, false);
  assertEquals(validateRecipeText("x".repeat(20)).ok, true);
  assertEquals(validateRecipeText("x".repeat(8000)).ok, true);
  assertEquals(validateRecipeText("x".repeat(8001)).ok, false);
  assertEquals(validateRecipeText(42).ok, false);
  // Bara styrtecken räknas som tomt
  assertEquals(validateRecipeText("\u0001".repeat(30)).ok, false);
});

Deno.test("importedSchema: makron valfria, tvingar approx och ogiltiga ger null", () => {
  const base = { title: "T", ingredients: ["a"], steps: ["b"] };
  // Giltiga makron får approx true även om källan sa false
  const ok = validateImported({ ...base, macros: { kcal: 500, protein: 30, carbs: 50, fat: 20, approx: false } });
  assertEquals(ok?.macros, { kcal: 500, protein: 30, carbs: 50, fat: 20, approx: true });
  // Saknas: undefined
  assertEquals(validateImported(base)?.macros, undefined);
  // Ogiltiga (för högt, negativt, fel typ): null, receptet behålls
  assertEquals(validateImported({ ...base, macros: { kcal: 5000, protein: 1, carbs: 1, fat: 1 } })?.macros, null);
  assertEquals(validateImported({ ...base, macros: { kcal: 1, protein: -1, carbs: 1, fat: 1 } })?.macros, null);
  assertEquals(validateImported({ ...base, macros: "mycket" })?.title, "T");
  assertEquals(validateImported({ ...base, macros: { kcal: "x" } })?.macros, null);
});
