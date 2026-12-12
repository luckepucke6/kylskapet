# Plan: Skanna flera – plusmeny, detaljer per vara, kamerabyte, minns plats


## Context
HID-skannern fungerar men batchsidan /skanna saknar länk i appen. Skannade varor hamnar direkt i lagret utan plats-, kategori-, mängd- eller datumval. Rädda-flödet kan inte byta kamera, och plats och kategori glöms mellan skanningar. Den rätta manualen (JRHC Bluetooth/2.4G/Wireless V3.1, ligger nu i `docs/skanner/manual.pdf`) visar ett minnesläge där många koder skickas i en snabb följd, så inmatningen måste klara det.

## TL;DR
Plusknappen får ett val mellan "Lägg till en vara" och "Skanna flera". Varje skannad vara får en rad där du fyller i plats, kategori, mängd och bäst före direkt eller senare, innan "Lägg till alla". Kameran i rädda-flödet kan växla fram/bak. Plats och kategori sparas på produkten och fylls i nästa gång.

## Översikt
```
BottomNav [+] ──► PlusSheet ──► "Lägg till en vara" → /vara/ny
                            └─► "Skanna flera"     → /skanna
Skanner (BT/2.4G/USB, CR) ──► barcodeBuffer (Enter|Tab) ──► ScanBatchPage
ScanBatchPage: rad per kod ──► "Fyll i" (BottomSheet + PutAwayFields)
   │  förifyllt via choosePlace(product.defaultPlaceId → defaultLocation → kategori)
   ├─ okänd ──► ProductRescueForm ──► CameraCapture (fram/bak) ──► product-vision
   └─ "Lägg till alla" ──► RPC add_scanned_items_v2 ──► items + products.default_*
ItemFormPage (spara med streckkod) ──► rememberPlacement() ──► products.default_*
```

## Steg
| # | Vad | Fil(er) | Storlek | Vem |
|---|-----|---------|---------|-----|
| 0 | Skannerguide: rekommenderade inställningar och flöde för minnesläget | `docs/skanner/README.md` | 🟢 | 🟦 |
| 1 | Buffer tar emot Tab som slutstecken, glappgräns som går att ställa in (BT kan vara långsammare), tester för en snabb följd av koder | `src/lib/barcodeBuffer.ts`, `useBarcodeInput.ts` (+ test 🟩) | 🟢 | 🟦 |
| 2 | Plusmeny: BottomSheet med två val, ersätter direktnavigeringen | `BottomNav.tsx`, ny `PlusSheet.tsx`, `InventoryFrame.tsx`, `Gallery.tsx` | 🟡 | 🟨 |
| 3 | Migration 0026: `products.default_place_id` + RPC `add_scanned_items_v2` (plats/kategori/mängdtyp/bäst före per rad, skriver tillbaka default_place_id/location/category). **Körs inte utan ditt OK, bara via SQL Editor.** | `supabase/migrations/0026_scan_details.sql` | 🔴 | 🟦 |
| 4 | Batchkön får detaljfält per rad + validering vid återställning, choosePlace läser defaultPlaceId först | `batchQueue.ts`, `choosePlace.ts`, `products/types.ts`, `products/api.ts` | 🟡 | 🟨 |
| 5 | ScanBatchPage: rad visar plats/datum, "Fyll i" öppnar ark med `PutAwayFields`, "Lägg till alla" använder v2 | `ScanBatchPage.tsx`, `scan/api.ts`, ny `ScanEntrySheet.tsx` | 🔴 | 🟨 |
| 6 | CameraCapture med fram/bak-byte (getUserMedia, bild → File), filväljaren blir reserv; samma växel i BarcodeScanner | ny `src/components/CameraCapture/`, `ProductRescueForm.tsx`, `BarcodeScanner.tsx` | 🟡 | 🟨 |
| 7 | Rädda-formuläret väljer plats/kategori (inte null/'other'); ItemFormPage sparar plats/kategori till produkten | `ProductRescueForm.tsx`, `ItemFormPage.tsx`, `products/api.ts` | 🟡 | 🟦 |
| 8 | Tester för steg 2–7 (inte samma agent som skrev koden) | `*.test.ts(x)` | 🟡 | 🟩 (Gemini slut → 🟪) |
| 9 | validator → agy-reviewer → codex-reviewer, webbläsarkontroll 390/1024, unslop-audit (visas för OK) | – | 🟡 | 🟦 |

**Nivå: Kritisk** (datamodell/RPC och fler än 10 filer). PROGRESS.md uppdateras efter varje steg. Ingen commit, migration eller deploy utan ditt OK.

## Risker & frågor
- ⚠️ Skannern måste ha slutstecknet **CR** (eller Tab). Med "None" klistras koder från minnesläget ihop, så "None" stöds medvetet inte. Det står i README.
- ⚠️ Skanning är pausad när ett ark är öppet (`useBarcodeInput` blockerar modaler). Arket visar "Skanningen är pausad", och för att fylla i många varor efteråt skannar du först och fyller i sedan.
- ⚠️ Steg 5 och 7 beror på att 0026 är körd. Fram till dess faller appen tillbaka på gamla `add_scanned_items` utan datum (så att inget går sönder före migrationen).

## Detaljer

### Skannern (JRHC Bluetooth/2.4G/Wireless, manual V3.1)
- **Anslutning:** 2.4G-dongel (≤100 m, standard efter "Restore defaults"), Bluetooth HID (≤50 m, "Bluetooth-HID Mode" + "Match") eller USB-kabel. SPP/BLE finns men webbappen behöver **HID** (tangentbord). Ingen app-ändring krävs för BT jämfört med USB.
- **Slutstecken (End Mark):** CR, CR+LF, Tab eller None. Rekommendation: **CR**. Appen tar emot Enter och Tab. LF efter CR ignoreras redan.
- **Arbetsläge:** "Instant upload" (rekommenderat i appen) eller "Storage Mode" (sparar upp till 100 000 koder, skickas med "Upload Data"). Vid uppladdning: öppna /skanna, tryck "Starta skanning", skanna "Upload Data". Välj **"Low upload speed"** om koder tappas. Samma kod flera gånger räknas upp (önskat).
- **Dubbelskanningar:** skannerns "Output Interval of The Same Code" gäller bara kontinuerligt läge och auto-läge. Rekommendation: **Trigger Mode**. Appen lägger *inte* till ett eget dubblettfilter (det skulle äta upp avsiktliga upprepningar från minnesläget). Felskanningar rättas med −/+ på raden.
- **Tangentbord:** "American Keyboard". Siffror och Enter blir rätt även när enheten har svensk layout.
- **iOS:** med BT-HID döljs skärmtangentbordet. Dubbelklick på avtryckaren visar/döljer det ("Double click show/hide iOS keyboard – ON"). Det kompletterar hjälptexten i batchläget.
- **Övrigt:** auto-avstängning efter 5 min (standard, kan ändras), versaler/gemener påverkar inte siffror, EAN-13/EAN-8/UPC är på som standard. "UPC-A to EAN-13 (ON)" ger 13 siffror som matchar OFF bättre (valfritt).

### Steg 1 – buffer
`pushBarcodeKey` avslutar en skanning på `Enter` **eller `Tab`** (Tab får `preventDefault` bara när bufferten håller en giltig kod, så att vanlig fokusnavigering fungerar). `maxGapMs` blir ett argument (standard 50, testa 80 om BT-dongeln är långsam). Inget timeout-baserat avslut. Test: två koder direkt efter varandra (minnesläget) blir två skanningar, och Tab-avslut fungerar.

### Steg 2 – plusmeny
`PlusSheet` använder `BottomSheet` + två stora val (`Choice`-stil, ikoner från `Icon`, inga emoji). Plusknappen behåller `aria-haspopup="dialog"` och `data-tour="plus"`. Står du redan på /vara/ny eller /skanna öppnas inte arket igen. "Skanna flera" navigerar till `/skanna`.

### Steg 3 – migration 0026 (förslag)
```sql
alter table public.products add column default_place_id uuid references public.places(id) on delete set null;
-- add_scanned_items_v2(p_items jsonb, p_request_id uuid): samma kontroller som 0024 (max 200 rader,
-- plats tillhör hushållet, idempotent via scan_batches) + per rad: qty_type, count|level|amount+unit, expires_on.
-- Slå ihop bara om qty_type='count' och expires_on IS NOT DISTINCT FROM.
-- update products set default_place_id, default_location = places.kind (null om 'custom'), category
--   where household_id = … and barcode = … (finns ingen rad: hoppa över).
```
Security invoker, samma grants som 0024. Körs en gång i SQL Editor efter ditt OK, aldrig `db push`.

### Steg 4–5 – detaljer per rad
`BatchQueueEntry` får `details?: { placeId, category, qtyType, count, level, amount, unit, expiresOn, touched }`. `restoreEntry` validerar fälten och slänger ogiltiga. Utan `touched` räknas standardvärden fram vid tillägg: `choosePlace` (defaultPlaceId → defaultLocation → kategori), `product.category ?? 'other'`, antal = antal skanningar. Raden visar t.ex. "Kyl · 2 st · bäst före 14 dec" och en knapp "Fyll i". Arket återanvänder `PutAwayFields` (`src/features/shopping/PutAwayFields.tsx`) och `ExpiryPicker`. Okända varor räddas först, sedan går det att fylla i.

### Steg 6 – kamera
`useCamera(facing)` + `CameraCapture`: `getUserMedia({ video: { facingMode: { ideal: facing } } })`, knappen "Byt kamera" stoppar spåren och startar om med den andra riktningen, "Ta bild" ritar en bildruta på en canvas → `toBlob` → `File`. Resultatet går in i befintliga `readPhotos`. Saknas kamera eller nekas tillstånd visas filväljaren (nuvarande `<input capture>`). `BarcodeScanner` får samma växel (zxing `decodeFromConstraints` startas om).

### Steg 7 – minns plats
`rememberPlacement(householdId, barcode, place, category)` i `products/api.ts` gör `update` (inte upsert) av `default_place_id/default_location/category`. Anropas från `ItemFormPage.submit` när streckkod finns och från rädda-formuläret (som nu har plats/kategori-chips). Batchen sköts i RPC v2.

### Verifiering
- `npx vitest run src/lib src/features/scan src/features/products` (berörda tester) och sedan hela sviten + `npm run build` i slutet.
- Webbläsare (preview): plusmeny → båda vägarna, skanna via ScanSimulator (Enter och Tab, två koder i följd), fyll i en rad, lägg till, kontrollera plats/datum i lagret, skanna samma kod igen → förifylld plats. Kamerabyte i 390-läge (desktop har ofta bara en kamera: växeln ska döljas eller tåla fel). Skärmbild som bevis.
- Riktig skanner (du): BT-HID + CR, minnesläget med uppladdning.

Planen är ganska stor – vill du att jag kör /visuell-plan så du får en visuell översikt?
