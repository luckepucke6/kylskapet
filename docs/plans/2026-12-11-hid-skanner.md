# Plan: Bluetooth HID-skanner, produktcache och batchläge (godkänd 2026-12-11)

**Nivå: Kritisk** (ny tabell med RLS, AI-funktion med kvot, >10 filer). Granskning: validator → agy-reviewer → codex-reviewer (final-reviewer för steg som Codex skrev). Migrationer körs och `product-vision` deployas först efter Lucas OK. Committa inte utan att Lucas säger till.

## Beslut (Lucas, 2026-12-11)
1. `products` ligger **per hushåll**: PK `(household_id, barcode)`, RLS `is_member` som `items`.
2. Foto-AI:n har **egen dygnskvot** (`consume_product_vision_quota`, 30/dag, migration 0025 – ändrat efter slutgranskning).
3. "Lägg till alla": finns en vara med samma streckkod på samma plats som räknas i antal → **räkna upp antalet**, annars skapa ny rad.

## Principer
- Regler och databas först, AI bara för foton av okända varor. Användaren bekräftar alltid före sparning.
- Följ tokens v5 (`design-system/tokens.json`). Inga nya färger, typsnitt eller avstånd.
- Alla 406 vitest ska vara gröna, och ny kärnlogik får tester (skrivna av någon annan än den som skrev koden).
- Allergidata får aldrig tappas: cachen sparar allergener, spår och ingredienser. Varor med `source` ai eller manual får `ingredients_known = false`.

## Steg
| # | Vad | Fil(er) | Vem |
|---|---|---|---|
| 0 | Committa `design-system/components/bundle.js` (vete-ikonen) ensam, skapa branch `feat/hid-skanner` | bundle.js | 🟦 |
| 1 | Migration `products`, `lookupProduct` (cache → OFF → okänd), `nutritionStatus`, koppla in i ItemFormPage/ShoppingPage/NutritionPanel | `supabase/migrations/0023_products.sql`, `src/features/products/{types,lookup,nutritionStatus,api}.ts` | 🟦 schema, 🟨 logik |
| 2 | `barcodeBuffer` + `useBarcodeInput` + `dispatchShortcut` + `ScanSimulator` | `src/lib/barcodeBuffer.ts`, `src/lib/useBarcodeInput.ts`, `src/components/BarcodeInput/BarcodeInputProvider.tsx`, `KeyboardShortcutsOverlay.tsx`, `ScanSimulator.tsx` | 🟪 |
| 3 | Batchläge `/skanna` + snabbkoll (Läge A) | `src/features/scan/{batchQueue,scanSound,ScanBatchPage,QuickCheckSheet}.ts(x)`, `App.tsx`, `supabase/migrations/0024_add_scanned_items.sql` | 🟨 |
| 4 | Edge Function `product-vision` + `ProductRescueForm` (foto eller fyll i själv) | `supabase/functions/product-vision/{index,logic,logic.test}.ts`, `src/features/scan/ProductRescueForm.tsx` | 🟪 funktion, 🟨 UI |
| 5 | 16 px i fält + hjälpnotis om skärmtangentbordet | `src/styles/components.css`, `ScanBatchPage` | 🟩 |
| 6 | Tester för ny kärnlogik | `*.test.ts(x)`, Deno | 🟩 |

Testkommandon: `npx tsc -b`, `npx vitest run <fil>` per steg, hela `npm test` och `npm run build` i slutet, `deno test` i `supabase/functions/product-vision`.

## Detaljer

### Schema (0023_products.sql)
```sql
create type product_source   as enum ('off','ai','manual');
create type nutrition_status as enum ('ok','incomplete','suspect');
create table products (
  household_id uuid not null references households(id) on delete cascade,
  barcode text not null check (barcode ~ '^\d{8,14}$'),
  name text not null check (char_length(name) between 1 and 100),
  brand text check (char_length(brand) <= 80),
  base_nutrition jsonb not null default '{}'::jsonb   -- {kcal,protein,carbs,fat,sugar,salt,fiber} per 100 g
    check (jsonb_typeof(base_nutrition)='object' and pg_column_size(base_nutrition) < 2048),
  nutriscore text check (nutriscore in ('a','b','c','d','e')),
  nova smallint check (nova between 1 and 4),
  package_weight_g numeric check (package_weight_g > 0 and package_weight_g < 100000),
  default_location place_kind,
  category item_cat, image_url text,
  allergens text[] not null default '{}', traces text[] not null default '{}',
  ingredients_text text, ingredients_known boolean not null default false,
  source product_source not null,
  nutrition_status nutrition_status not null,
  updated_at timestamptz not null default now(),
  primary key (household_id, barcode)
);
-- RLS: products_all for authenticated using/with check is_member(household_id)
-- revoke all on products from anon; trigger set_updated_at
```
OFF-träffar skrivs med `on conflict do nothing` (egna/rättade rader skrivs aldrig över). `package_weight_g` från OFF `product_quantity`.

### lookupProduct
`lookupProduct(barcode, { householdId, signal })` → `{status:'hit', product, from:'cache'|'off'} | {status:'unknown', barcode} | {status:'error', message}`. Adapter till befintliga `ScannedProduct` så att ItemFormPage och ShoppingPage också får cachen.

### nutritionStatus (ren funktion)
- `incomplete`: kcal eller protein/kolhydrater/fett saknas.
- `suspect`: |kcal − (4p+4c+9f)| > max(40, 25 %), kcal 0 trots makron > 0, socker > kolhydrater, något värde > 100 g, makrosumma > 105 g.
- UI visar "Näringsvärden osäkra" i stället för siffran, aldrig "0 kcal".

### useBarcodeInput({ onScan, enabled, minLength=8, maxLength=14, maxGapMs=50 })
- Ren tillståndsmaskin i `barcodeBuffer.ts` (testas med fejkad tid). Hooken lyssnar `keydown` i capture-fas på `window`.
- Siffror buffras och stoppas (`preventDefault` + `stopImmediatePropagation`). Ingen ny siffra inom ~60 ms → en ensam siffra släpps till `dispatchShortcut()` (utbruten ur KeyboardShortcutsOverlay), så `1`–`5` fortsätter fungera.
- `Enter` efter 8–14 siffror med glapp < 50 ms → `onScan` + `preventDefault` (aktiverar inte knapp i fokus). Annars släpps `Enter`.
- Fokus i input/textarea/select (`isEditableTarget`) → ignorera allt. Annan modal öppen → ignorera.
- `BarcodeInputProvider` håller en stack av mottagare: `/skanna` tar över, annars öppnas `QuickCheckSheet`.
- `ScanSimulator` bara vid `import.meta.env.DEV` eller `?scandev=1`. Skickar riktiga `KeyboardEvent` med 10 ms mellanrum: enskild kod och "20 i rad" (blandat kända/okända).

### Batchläge `/skanna`
- `batchQueue.ts` reducer: samma kod → `count+1`, max 3 parallella uppslag, ingen dubbel uppslagning, sparas i `sessionStorage`.
- Liggande 1024 px: två kolumner Hittade / Okända, fast rad "Lägg till alla (N)". Plats: `default_location` → kategori (frozen→frys, mejeri/kött→kyl) → skafferi.
- Wake Lock via `useWakeLock`. AudioContext låses upp med knappen "Starta skanning".
- `add_scanned_items(jsonb)` (security invoker, atomiskt): räknar upp befintlig rad med samma streckkod + plats + qty_type count, annars insert. Loggar `scan_events` mode `in`.
- Ljud (`scanSound.ts`): träff = sinus 880→1320 Hz, 2×80 ms. Okänd = triangel 220 Hz, 180 ms, lägre volym.

### Snabbkoll (Läge A)
`BottomSheet`: namn, märke, kcal/protein/kolhydrater/fett, `assessNutrition`-omdöme, näringsstatus, `PreferenceFeedback` (allergier). Knappar: `+1 i skafferiet`, `−1 / Ta bort` (om varan finns), Stäng.

### product-vision (mönster från recipe-import: getUser, kvot, extractJson, bildgränser)
```
POST { barcode, images: [{ media_type: "image/jpeg", image_base64 }] }   // 1–2 bilder
200  { name, brand, per100: { kcal, protein, carbs, fat, sugar, salt, fiber },  // number | null
       basis: "100g"|"100ml"|"unknown", package_weight_g, confidence: "high"|"medium"|"low" }
400 indata · 401 · 429 kvot (consume_product_vision_quota) · 502 otolkbart AI-svar
```
Haiku 5.5 vision, låg max_tokens, natrium × 2,5 → salt. Servervalidering: kcal 0–900, gram 0–100, annars `null`. Skriver aldrig till databasen. Klienten skalar till 1600 px JPEG, visar redigerbart formulär, sparar efter bekräftelse (`source: 'ai'`, eller `'manual'` vid egen inmatning). Foto via `<input type="file" accept="image/*" capture="environment">`. Läs skillen `claude-api` innan funktionen skrivs.

### iPad
`input, textarea, select { font-size: max(16px, …) }` (kolla mot tokens v5). Hjälpnotis: "När skannern är ansluten visas inte skärmtangentbordet. Tryck på tangentbordsknappen i nedre hörnet för att få fram det." Skannern ska ha suffixet Enter.

## Utanför scope
Livsmedelsverket, FODMAP/gästprofil, allergikällorna, hushållsinbjudan/flera konton, kvittosida, push, Raspberry Pi.
