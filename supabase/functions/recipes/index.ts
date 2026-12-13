// Supabase Edge Function: föreslår 3 recept från hushållets lager via Claude.
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  buildInventory, createRateLimiter, extractJson, filterRecipeItems, inStock, salvageRecipes, buildSystemPrompt, buildUserMessage, maxTokensFor, parseOptions, parseProfile, mergeProfile, validateRecipes, type ItemRow, type Reasons,
} from "./logic.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

// Max 10 anrop per timme och användare (i minnet, se begränsning i logic.ts)
const allow = createRateLimiter(10, 60 * 60 * 1000);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Metoden stöds inte." }, 405);

  // Skapa klient med användarens JWT så att RLS gäller
  const body = await req.json().catch(() => ({}));
  const opts = parseOptions(body);
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Du måste vara inloggad." }, 401);
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) return json({ error: "Ogiltig inloggning." }, 401);
  const userId = userData.user.id;

  if (!allow(userId)) {
    return json({ error: "För många förfrågningar. Försök igen om en stund." }, 429);
  }

  // Hushåll hämtas från databasen, aldrig från klienten
  const { data: member, error: memberErr } = await supabase
    .from("household_members").select("household_id").eq("user_id", userId)
    .order("created_at").limit(1).maybeSingle();
  if (memberErr) return json({ error: "Kunde inte läsa hushållet." }, 500);
  if (!member) return json({ error: "Inget hushåll hittades för användaren." }, 404);
  const hid = member.household_id;

  const readItems = async () => {
    const { data, error } = await supabase.from("items")
      .select("id,name,category,qty_type,level,count,amount,unit,expires_on,date_kind,place:places(name,kind)")
      .eq("household_id", hid);
    // place kan komma som objekt eller lista beroende på relationstolkning.
    const items = (data ?? []).map((r) => ({
      ...r,
      place: Array.isArray(r.place) ? r.place[0] ?? null : r.place,
    })) as ItemRow[];
    return { items, error };
  };

  // Lager och grundvaror
  const [itemsRes, staplesRes, settingsRes] = await Promise.all([
    readItems(),
    supabase.from("staples").select("name").eq("household_id", hid),
    supabase.from("household_settings").select("allergies,diets,dislikes,tools").eq("household_id", hid).maybeSingle(),
  ]);
  if (itemsRes.error || staplesRes.error || settingsRes.error) {
    return json({ error: "Kunde inte läsa lagret." }, 500);
  }
  const stockItems = itemsRes.items.filter((i) => inStock(i) && i.place?.kind);
  if (stockItems.length === 0) {
    return json({ error: "Lagret är tomt, inga recept kan föreslås." }, 422);
  }
  const now = new Date();
  const eligibleItems = filterRecipeItems(stockItems, now);
  const inventory = buildInventory(eligibleItems, now);
  if (inventory.length === 0) {
    return json({
      code: "DATE_CHECK_REQUIRED",
      error: "Några varor behöver kontroll av märkningen innan de kan användas i recept",
    }, 422);
  }
  const inventoryIds = new Set(inventory.map((i) => i.item_id));
  const promptItems = eligibleItems.filter((i) => inventoryIds.has(i.id));
  // Även valda varunamn måste komma från lagret som skickas till modellen.
  const normalizeName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 60).toLocaleLowerCase("sv-SE");
  const allowedNames = new Set(promptItems.map((i) => normalizeName(i.name)));
  opts.mustUse = opts.mustUse?.filter((name) => allowedNames.has(normalizeName(name)));

  // Profil läses från databasen; klientens override kan bara lägga till allergier
  // och ersätta kost/ogillar/redskap, och saneras i mergeProfile
  const override = body && typeof body === "object" ? (body as Record<string, unknown>).profile_override : undefined;
  const profile = mergeProfile(parseProfile(settingsRes.data), override);
  const staples = (staplesRes.data ?? []).map((s: { name: string }) => s.name);

  // Beständig dygnskvot (efter 404/422-kontrollerna, före Claude-anropet)
  const { data: okQuota, error: quotaErr } = await supabase.rpc("consume_recipe_quota", { max_per_day: 20 });
  if (quotaErr) return json({ error: "Kunde inte kontrollera kvoten." }, 500);
  if (!okQuota) return json({ error: "Dagens gräns för recept är nådd. Försök igen i morgon." }, 429);

  // Anropa Claude. Lagerdata skickas som data i användarmeddelandet.
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "Tjänsten är inte konfigurerad." }, 500);
  let text: string;
  let stopReason: string | null = null;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(100_000),
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: maxTokensFor(opts.count),
        system: buildSystemPrompt(opts, profile),
        messages: [{
          role: "user",
          content: buildUserMessage(inventory, staples, opts.mustUse, profile, opts.useAll),
        }],
      }),
    });
    if (!res.ok) {
      console.error("Claude-fel, status", res.status); // loggar aldrig lager eller nyckel
      return json({ error: "Receptstjänsten svarade med fel. Försök igen senare." }, 502);
    }
    const body = await res.json();
    stopReason = body.stop_reason ?? null;
    // Diagnostik: bara siffror och stop_reason, aldrig innehåll
    console.log("Claude-svar", { stop_reason: stopReason, output_tokens: body.usage?.output_tokens ?? null });
    text = (body.content ?? []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  } catch (e) {
    if (e instanceof DOMException && e.name === "TimeoutError") {
      return json({ error: "Receptstjänsten svarade för långsamt. Försök igen." }, 504);
    }
    console.error("Claude-anrop misslyckades");
    return json({ error: "Kunde inte nå receptstjänsten. Försök igen senare." }, 502);
  }

  // Extrahera och validera svaret
  console.log("Svarstext, längd", text.length);
  let raw: unknown;
  let extractFailed = false;
  try {
    // Kapat svar (max_tokens): rädda kompletta recept i stället för att tolka hela JSON
    raw = stopReason === "max_tokens" ? salvageRecipes(text) : extractJson(text);
  } catch {
    extractFailed = true;
    raw = salvageRecipes(text); // sista utväg: kompletta recept som hunnit skrivas
  }
  // Räknas både för {recipes: [...]} och för ren array
  const rawList = Array.isArray(raw) ? raw : (raw as { recipes?: unknown })?.recipes;
  const rawCount = Array.isArray(rawList) ? rawList.length : 0;
  if (extractFailed) console.error("extractJson misslyckades, räddade recept:", rawCount);
  if (extractFailed && rawCount === 0) {
    return json({ error: "Receptstjänsten gav ett oläsligt svar. Försök igen." }, 502);
  }

  // Lagret och det svenska datumet kan ha ändrats under AI-anropet.
  const latest = await readItems();
  if (latest.error) return json({ error: "Kunde inte läsa lagret." }, 500);
  const validItems = filterRecipeItems(
    latest.items.filter((i) => inventoryIds.has(i.id) && inStock(i)),
    new Date(),
  );
  const itemNames = new Map(validItems.map((i) => [i.id, i.name]));
  const reasons: Reasons = {};
  let recipes;
  try {
    recipes = validateRecipes(raw, new Set(itemNames.keys()), opts.maxMissing, opts.count, profile,
      itemNames, staples, reasons, opts.category);
  } catch {
    console.error("validateRecipes kastade");
    return json({ error: "Receptstjänsten gav ett oläsligt svar. Försök igen." }, 502);
  }
  console.log("Recept", { raw: rawCount, accepted: recipes.length, stopped: reasons });
  if (recipes.length === 0) {
    return json({ error: "Inga giltiga recept kunde skapas. Försök igen." }, 502);
  }
  return json({ recipes });
});
