// Supabase Edge Function: läser produktetiketter via Claude.
import { createClient } from "npm:@supabase/supabase-js@2";
import { extractJson, MAX_IMAGE_BASE64, PRODUCT_PROMPT, validateProduct, validateProductRequest } from "./logic.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Metoden stöds inte." }, 405);

  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Du måste vara inloggad." }, 401);
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) return json({ error: "Ogiltig inloggning." }, 401);

  if (Number(req.headers.get("content-length") ?? 0) > 2 * MAX_IMAGE_BASE64 + 10_000) {
    return json({ error: "Förfrågan är för stor." }, 400);
  }
  const body = validateProductRequest(await req.json().catch(() => null));
  if (!body.ok) return json({ error: body.error }, 400);

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "Tjänsten är inte konfigurerad." }, 500);

  // Egen dygnskvot (migration 0025), skild från receptimporten. Dras först efter att indata validerats.
  const { data: okQuota, error: quotaErr } = await supabase.rpc("consume_product_vision_quota", { max_per_day: 30 });
  if (quotaErr) return json({ error: "Kunde inte kontrollera kvoten." }, 500);
  if (!okQuota) return json({ error: "Dagens gräns är nådd. Försök igen i morgon." }, 429);

  const content = [
    ...body.images.map(({ media_type, image_base64 }) => ({
      type: "image", source: { type: "base64", media_type, data: image_base64 },
    })),
    { type: "text", text: "Läs produktetiketten. Streckkod: " + body.barcode },
  ];

  let text: string;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(40_000),
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: "claude-haiku-5-5", max_tokens: 512, system: PRODUCT_PROMPT,
        messages: [{ role: "user", content }],
      }),
    });
    if (!res.ok) {
      console.error("Claude-fel, status", res.status);
      return json({ error: "Produkttjänsten svarade med fel. Försök igen senare." }, 502);
    }
    const data = await res.json();
    if (data.stop_reason === "max_tokens") return json({ error: "Produktsvaret blev avklippt." }, 502);
    text = (data.content ?? [])
      .filter((block: { type?: string; text?: unknown }) => block?.type === "text" && typeof block.text === "string")
      .map((block: { text: string }) => block.text)
      .join("");
  } catch (e) {
    if (e instanceof DOMException && e.name === "TimeoutError") return json({ error: "Bildtolkningen tog för lång tid." }, 504);
    console.error("Claude-anrop misslyckades");
    return json({ error: "Kunde inte läsa svaret från produkttjänsten." }, 502);
  }

  let product;
  try { product = validateProduct(extractJson(text)); } catch { product = null; }
  if (!product) return json({ error: "Hittade ingen produkt. Försök med en tydligare bild." }, 502);
  return json(product);
});
