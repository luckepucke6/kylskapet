# Förbättringar B (2026-12-13)

Status: **ej påbörjad, väntar på godkännande och prioritering.** Underlag: Lucas önskelista 2026-12-13 + kartläggning via Gemini (researcher). Radnummer är från kartläggningen och är inte verifierade rad för rad.

## TL;DR
Göra appen enklare att använda i vardagen: ett och samma inläggningsflöde överallt (mängd alltid, plats förvald om den är känd, bäst före valfritt), varor som kommer ihåg sin kategori, tre enkla nivåer, en snabb inventering och en inköpslista som bara föreslår dina basvaror. Recepten (AI, bibliotek, sparade) får en gemensam vy med steg, ingredienser och makron. Tre genomgångar (funktion, design, saknas/överflödigt) ramar in arbetet, och Skafferi och Kryddor slås ihop.

## Översikt
```
 [G1 Funktion/buggar] [G3 Saknas/överflödigt]      (rapporter, ingen kod)
            \                 /
             v               v
   +---------------- Lager ----------------+     +------ Inköp ------+
   | varuminne (kategori+plats) -> 0036    |     | basvara-flagga    |
   | gemensamt inläggningsark (alla vägar) |---->| Snart slut: topp 5|
   | skanna befintlig: ta bort/lägg in     |     | + fäll ihop resten|
   | 3 nivåer, fråga vid sista exemplaret  |     +-------------------+
   | inventeringsläge, Skafferi+Kryddor    |
   +---------------------------------------+
   +---------------- Recept ---------------+
   | gemensam receptmodell + vy, märke     |
   | makron: AI (edge) + bibliotek (data)  |
   +---------------------------------------+
             |
             v
   [Förenkla: ta bort död kod, slå ihop vägar] -> [G2 Designgenomgång] -> unslop
```

## Steg

| # | Vad | Fil(er) | Storlek | Vem |
|---|-----|---------|---------|-----|
| **A. Genomgångar** |||||
| 1 | G1 Funktionsgenomgång: klicka igenom alla routes i webbläsaren, lista buggar (rapport, ingen kod). Ta med de ej visuellt kontrollerade: Byt-dialogen, kandidatrader, lång Snart slut-lista | `docs/reviews/2026-12-funktion.md` | 🟡 | 🟩 |
| 2 | G3 Saknas/överflödigt: lista funktioner som överlappar, död kod och luckor, med förslag (behåll/slå ihop/ta bort). Lucas beslutar | `docs/reviews/2026-12-innehall.md` | 🟡 | 🟩 + 🟦 beslutsunderlag |
| **B. Snabba buggar (från kartläggningen)** |||||
| 3 | Fråga om inköpslistan även vid hård radering (ItemFormPage.remove, QuickCheckSheet), bara om det är sista exemplaret | `shopping/RestockPrompt.tsx`, `shopping/match.ts`, `ItemFormPage.tsx`, `QuickCheckSheet.tsx` | 🟡 | 🟨 |
| 4 | QuickCheckSheet väljer godtycklig rad vid flera exemplar: välj den som går ut först | `QuickCheckSheet.tsx` | 🟢 | 🟦 |
| 5 | Receptbuggar: healthLevel-filtret döljer alla sparade recept; sparade AI-recept tappar `ingredients_parsed` | `RecipesPage.tsx`, `recipes/saved.ts` | 🟢 | 🟨 |
| **C. Lager och inläggning** |||||
| 6 | Varuminne: tabell per hushåll (normaliserat namn → kategori, plats, mängdtyp) som fylls vid varje inläggning. Ny vara utan minne: Lucas väljer kategori själv | migration **0036**, `inventory/api.ts`, `placeSuggestion.ts` | 🔴 | 🟦 datamodell, 🟪 impl |
| 7 | Gemensamt inläggningsark: mängd (alltid), plats (förvald om känd, annars välj), bäst före (valfritt, ihopfällt). Används av manuell, /skanna, global skanning och inköpslistan | ny `features/inventory/AddSheet/`, `ItemFormPage`, `ScanBatchPage`, `QuickCheckSheet`, `PutAwayFields` | 🔴 | 🟦 design, 🟨 impl |
| 8 | Lägga till vara utan streckkod snabbt (ägg, gurka, tomat): sökfält som föreslår tidigare varor ur varuminnet, sedan samma ark | `AddSheet`, `PlusSheet` | 🟡 | 🟨 |
| 9 | ~~Skanna en vara som finns hemma~~ ersätts av steg 23–24 | – | – | – |
| 10 | Tre nivåer i UI: Mycket kvar / Under hälften / Behöver påfyllas. Slut = ta bort (med fråga från steg 3). Bara för varor som inte räknas i styck. DB behåller 0–4 (4/3 → Mycket kvar, 2 → Under hälften, 1 → Behöver påfyllas), ingen migration | `lib/levels.ts`, `Choice.tsx` (LevelPicker), `LevelIndicator` | 🟡 | 🟨 |
| 11 | Slå ihop Skafferi och Kryddor: flytta varor från kryddplatsen till Skafferi, ta bort platsen, justera platsförslag och seed | migration **0037** (rör produktionsdata), `placeSuggestion.ts`, `inventory/api.ts`, `PlaceCard.tsx` | 🟡 | 🟦 |
| 12 | Inventeringsläge: per plats, gå igenom varorna en i taget eller i en lista, "Stämmer" / ändra nivå eller antal / "Finns inte" (frågar om inköpslistan). Visar hur många som är kvar att kolla | ny `features/inventory/Inventory/`, route `/inventera` | 🔴 | 🟦 design, 🟨 impl |
| **D. Inköpslistan** |||||
| 13 | Basvaror: markera varor du använder mycket (från varukort eller inställningar). Bara basvaror ger Snart slut-förslag. Visa de 5 viktigaste och fäll ihop resten. Byt fast 100 g-gräns mot andel av förpackning när den är känd | migration **0038** (flagga i varuminnet från steg 6), `shopping/match.ts`, `ShoppingPage.tsx` | 🟡 | 🟦 regler, 🟨 impl |
| **E. Recept** |||||
| 14 | Gemensam receptmodell och vy: titel, märke (AI-recept / Biblioteksrecept / Sparat recept), ingredienser (Har hemma/Saknas), steg för steg, makron per portion. Biblioteksrecept får matlagningsvy utan att först sparas | ny `recipes/RecipeView/`, adapter per källa, `LibraryHits.tsx`, `SavedRecipesPage.tsx`, `CookingModeModal` | 🔴 | 🟦 design, 🟨 impl |
| 15 | Makron i AI-recept: edge-funktionen `recipes` returnerar kcal, protein, kolhydrater, fett per portion. **Lucas deployar** | `supabase/functions/recipes/logic.ts` + Deno-test | 🟡 | 🟪 |
| 16 | Makron för biblioteks- och sparade recept: kolumn `macros jsonb` + uppskattade värden för biblioteket; sparade/importerade räknas via edge-funktionen vid sparning | migration **0039**, `recipe-import/logic.ts` | 🟡 | 🟦 schema, 🟩 data |
| **F. Förenkla och design** |||||
| 17 | Förenkla enligt G3-beslut: ta bort död kod (ComingSoonPage, oanvända QuickAdd/parse.ts), dölj ScanSimulator i prod, ta bort vilseledande "Fota kvittot", slå ihop dubbla ingångar | enligt `docs/reviews/2026-12-innehall.md` | 🟡 | 🟩 |
| 18 | G2 Designgenomgång: samma komponenter för samma sak på alla sidor (ark, val, knappar, listor), synka `index.css` mot `tokens.css`, beslut om rubrikvikt 700. Sedan unslop-audit, åtgärder efter OK | `design-system/`, `src/styles/` | 🔴 | 🟦 |
| **H. Tillägg 2026-12-14: snabb utskanning, kvittens och användningslogg** |||||
| 22 | Kvittens-bock: liten ruta i övre högra hörnet med bock och text ("Mjölk borttagen", "Ägg tillagd"), syns cirka 2,5 s, med "Ångra" i rutan. En gemensam `useConfirm()`/`<ConfirmToast>` som alla lägg-in-, ta-bort- och ändra-vägar anropar. Byggs före 7 och 9 så att de kan använda den | ny `design-system/ConfirmToast.tsx`, `lib/confirm.ts`, `App.tsx` | 🟡 | 🟦 design, 🟨 impl |
| 23 | Snabb utskanning: skannar du en vara som redan finns i lagret är en stor knapp "Ta bort" först (före "Lägg in fler"). Ett tryck tar bort exemplaret som går ut först, visar bocken (22) och frågar om inköpslistan bara vid sista exemplaret (3). Ersätter rutan i steg 9 | `QuickCheckSheet.tsx` | 🟡 | 🟨 |
| 24 | Dubbelskanning = kasta: skannas samma streckkod igen medan rutan från 23 är öppen (inom cirka 5 s) räknas det som "Ta bort". Kräver att etiketten först lämnat kameran, så att kameran inte läser samma kod två gånger av sig själv. Ångra i bocken räddar felskanningar | `QuickCheckSheet.tsx`, skannerns debounce i `features/scan/` | 🟡 | 🟦 |
| 25 | Användningslogg: tabell `app_events` (hushåll, användare, tid, händelse, källa, liten jsonb). Loggar sidbesök och handlingar (lägg in, ta bort, skanna, inventera, recept öppnat/lagat, inköpslista). Inga tredjepartstjänster, RLS per hushåll, rensas efter 12 månader. Skrivs i bakgrunden och får aldrig blockera eller krascha appen | migration **0040**, ny `lib/track.ts`, anrop i befintliga vägar | 🟡 | 🟦 datamodell, 🟨 impl |
| 26 | Användningsvy under Inställningar: per funktion antal gånger senaste 30/90 dagarna, "används inte" (0 gånger på 60 dagar) och vilka varor som tas bort oftast. Underlag för framtida G3-genomgångar | ny `features/settings/UsagePage.tsx` | 🟡 | 🟨 |
| **G. Kända sedan förut (valfria)** |||||
| 19 | `is_cooked` i schemat ("Tillagad mat" tappas vid redigering) | migration **0035** | 🟢 | 🟦 |
| 20 | Skanningskön: versionslås mellan flikar + omförsök vid produktbyte sparas i kön | `scan/batchQueue.ts` | 🟡 | 🟪 |
| 21 | Märken i realtid, recept-id i RecipesPage | `useBrandSuggestions`, `RecipesPage.tsx` | 🟢 | 🟨 |

**Nivå:** **Kritisk** för omgången som helhet (datamodell + 4–5 migrationer + fler än 10 filer). Per del: A Liten (rapporter), B Mellan, C och D Kritisk (schema och produktionsdata), E Stor (+ Kritisk för 0039), F Stor. Granskning enligt CLAUDE.md: validator per steg, agy-reviewer + codex-reviewer en gång per kritisk del.

## Risker och frågor
- ⚠️ **Migrationer och deploy:** 0035–0039 (is_cooked, varuminne, Skafferi+Kryddor, basvara, makron). 0037 flyttar produktionsdata och ska köras av Lucas i SQL-editorn efter backup. Edge-funktionen `recipes` (makron) deployar Lucas.
- ⚠️ **Osäkert:** makron för biblioteket blir uppskattningar (märks "ungefär"). Inventeringsläget behöver en snabb skiss innan bygget. Varuminne och befintlig `staples` ("Alltid hemma") överlappar, så de behöver ett beslut om sammanslagning.
- ⚠️ **Tillägg 2026-12-14:** migration 0040 (`app_events`) körs också av Lucas. Dubbelskanning kan ge oavsiktliga kast om kamerans debounce är för svag, därför bock med Ångra (22) och kravet på tom bild emellan (24).
- ⚠️ **Ordning:** steg 7 (gemensamt ark) rör samma filer som 3, 4, 8 och 9, så de görs i följd och inte parallellt.

## Detaljer

**Varuminne (6), förslag på schema:**
```sql
create table item_memory (
  household_id uuid references households on delete cascade,
  name_norm    text not null,
  category     text,
  place_id     uuid references places on delete set null,
  qty_type     qty_type,
  is_staple    boolean not null default false,   -- steg 13 (0038)
  updated_at   timestamptz not null default now(),
  primary key (household_id, name_norm)
);
```
Fylls från befintliga `items` vid migrationen (senaste raden per namn). Streckkodsvaror har redan `products.default_place_id`, och varuminnet används för varor utan streckkod och för kategori.

**Inläggningsark (7):**
- Mängd: alltid synlig. Styck: stegare. Övrigt: tre nivåer (steg 10).
- Plats: förvald och markerad när den är känd, så att det räcker att trycka Lägg in.
- Bäst före: ihopfällt "Lägg till bäst före" som öppnar ExpiryPicker.
- Tryckytor minst 48x56 px, svenska texter utan utropstecken, komponenter från `design-system/`.

**Nivåmappning (10):** inga data ändras. UI skriver 4, 2 eller 1. Befintliga 3 visas som Mycket kvar.

**Snart slut (13):** förslag = basvaror med nivå 1, styck ≤ 1 eller vikt < 25 % av förpackningen (100 g om förpackningen saknas). Sorteras på hur länge varan varit låg. Topp 5 visas, resten under "Visa fler (n)".

**Användningslogg (25), förslag på schema:**
```sql
create table app_events (
  id           bigint generated always as identity primary key,
  household_id uuid not null references households on delete cascade,
  user_id      uuid references auth.users on delete set null,
  at           timestamptz not null default now(),
  event        text not null,      -- 'view', 'item_add', 'item_remove', 'scan', ...
  source       text,               -- 'manual', 'scan', 'global_scan', 'shopping', 'inventory'
  meta         jsonb not null default '{}'  -- t.ex. {route, product_id}
);
create index on app_events (household_id, at desc);
```
Bara insert från klienten (ingen update/delete). Rensning efter 12 månader via schemalagt jobb eller vid inloggning.

**Dubbelskanning (24):** "samma kod igen" = samma streckkod, rutan för varan är öppen, och kameran har haft minst en bild utan koden emellan. Annars ignoreras läsningen.

**Prioritetsförslag (uppdaterat 2026-12-14):** A1–A2 → B → **22 (bock)** → **25 (logg, så att data samlas från start)** → C (6 → 7 → **23–24** i stället för 9 → 8, 10 → 12 → 11) → D → E → F → 26 (vyn, när det finns några veckors data) → G efter behov.
