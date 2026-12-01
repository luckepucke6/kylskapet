# Progress – Skafferiappen

## 🌅 Morgonrapport (natt/recept, 2026-12-01)
**Läge:** alla steg 1–7 är klara. PR #1 är mergad till `main` och allt är live. Gröna grindar: tsc, 103 vitest, build, Deno 14 (recipes) + 16 (recipe-import).
**Blockerat:** inget. Credits/veckogräns: ingen stopp, ingen övergång till extra användning noterad.
**Gjort:** receptsida (rullistor, antal, efterrätt, nyttighet), butikssök med OFF-kategorier, inköpslistans direkt/efteråt + skanning, `ingredients_parsed` + Har hemma/Saknas + "Välj från skafferiet", recipe-import med JSON-LD först och härdning, kritisk granskning (agy-reviewer + final-reviewer) med fixar.
**Deploy:** `recipes` deployad (v4). `recipe-import` deployad (v3) efter att PR #1 mergats till `main` (2026-12-01).
**Migrationer (alla additiva, körda):** 0009 dessert-kategori, 0010 item_search_terms, 0011 ingredients_parsed, 0012 array_hardening (NOT VALID, 0 rader bryter mot dem).

### Beslut jag tog själv
- `recipe-import` hölls tillbaka tills klienten var mergad (live-appen kände inte till `dessert`). Klart: mergad och deployad.
- Kvoten i `recipe-import` dras före hämtning (skydd mot missbruk), efter lokal validering.
- "Mjölk" vs "mjolk": å/ä/ö är egna bokstäver i matchningen, avsiktligt.
- Känt och accepterat: DNS-rebinding mellan kontroll och hämtning (dokumenterat), storlekskontroll via content-length, kategorimappning kan vara oprecis.
- Vid "Lägg till och bocka av" efter skanning följer inte kategori/streckkod/bild/näring med (tabellen `shopping_items` saknar fälten).
- I `ShoppingPage` finns kvar en liten risk att en vara läggs in men `removeItem` misslyckas (ingen enkel säker fix).

### Testa på mobilen
1. Receptsidan: rullistor för kategori, saknade, antal idéer; välj Efterrätt och nyttighet; spara en idé som favorit.
2. Mina recept: lägg in ett recept från länk (JSON-LD-sida) och kolla Har hemma/Saknas samt att efterrätt får rätt kategori.
3. "Välj från skafferiet" och föreslå recept med valda varor.
4. Butikssök: sök t.ex. "kabanos", kolla bild och kategori.
5. Inköpslistan: växeln direkt/efteråt, bäst före vid inläggning, skanna en vara för att bocka av (osäker träff ska ge ett val).
6. Receptförslag med 6 idéer ska inte kapas (max_tokens följer antalet).

## 📍 Var vi är nu
Appen fungerar end-to-end och nattens arbete (recept, butikssök, inköpslista, ingredienser som data, recipe-import) är mergat och live. Det som är kvar är manuell test på mobil (se testlistan överst) och uppföljning av öppna punkter.

## ✅ Klart
- Profil och inställningar per hushåll (allergier, kost, ogillar, redskap), allergikontroll i skanner och recept (klient + server), bäst före-tips, datumväljare, utskrift JSON/text – PR #4, `src/features/settings/`, `supabase/migrations/0013_household_settings.sql`. Ej provat på mobil förutom att nya versionen laddas.
- Designsystem v2 (egna ikoner, illustrationer, val i stället för formulär) – PR #3
- Lager, platser, varor med nivå/antal/vikt – `src/features/inventory/`
- Inköpslista med godkännande av inläggning i skafferiet – `src/features/shopping/PutAwayPanel.tsx`
- Recept via Edge Function och avdrag vid tillagning – `src/features/recipes/`
- Alltid hemma (grundvaror) – `src/features/inventory/pages/StaplesPage.tsx`
- Tydligare felmeddelanden vid inloggning och registrering – `src/features/auth/LoginPage.tsx`
- Hushållsinbjudan med engångskod (7 dagar), testad i databasen och i appen – `supabase/migrations/0005_invites.sql`, `src/features/inventory/pages/HouseholdPage.tsx`
- Streckkodsskanner (kamera) + Open Food Facts-uppslag i varuformuläret (namn, kategori, streckkod, bild) – `src/components/BarcodeScanner/`, `src/features/inventory/openfoodfacts.ts` – testad på mobil, fungerar
- Kryddor som egen standardplats (migration 0006, körd i databasen), bäst före fylls i för hand efter skanning
- Butiksläge: gruppering efter kategori, sökfältet "Har jag…?", förslag "Slut hemma – lägg till?" – `src/features/shopping/`
- Näringsvärden från Open Food Facts sparas på varan (migration 0007, körd) med omdöme Bra/Okej/Mindre bra och skäl, regelbaserat – `nutrition.ts`, `NutritionPanel.tsx`
- Testat: tsc, 58 vitest-tester, build, Hem på 375 px, receptavdrag i appen

- Receptsidan: kategorier inkl. efterrätt, portioner, max saknade, antal idéer och nyttighetsnivå (Edge Function `recipes` v4 deployad, 14 Deno-tester, ej provkörd mot Claude i webbläsaren)
- Egna recept och favoriter: tabell `saved_recipes` (migration 0008, körd), sidorna Mina recept och receptformulär, "Spara som favorit" på AI-recept – `src/features/recipes/saved*.ts*`. Ej provkörd i webbläsaren.
- Receptimport från länk/foto: Edge Function `recipe-import` (deployad v3, JSON-LD först med AI som reserv, SSRF-skydd, delad dygnskvot, 16 Deno-tester) och "Importera recept" i formuläret för nya recept – `supabase/functions/recipe-import/`, `src/features/recipes/saved.ts`. Säkerhetsgranskad två gånger (IPv6 fail-closed, kvot före hämtning, linjär HTML-skanning). Känd rest: DNS-rebinding mellan kontroll och anrop. Ej provkörd mot Claude.
- Butikssök med bild, kategori och söktermer från Open Food Facts (migration 0010) – `src/features/shopping/`, `openfoodfacts.ts`
- Inköpslistan: växel direkt/efteråt (sparas i localStorage), bäst före vid inläggning, skanning för avbockning via `match.ts` – `PutAwayPanel.tsx`, `ShoppingPage.tsx`
- Ingredienser som data (`ingredients_parsed`, migration 0011), Har hemma/Saknas och "Välj från skafferiet" – `src/features/recipes/`
- Migration 0009 (dessert) och 0012 (array-härdning) körda. Testat: tsc, 103 vitest, build, Deno 14 + 16
- Inköpsförslag + små fixar (2026-12-01, PR #2 mergad och live på GitHub Pages): "Snart slut"-lista, fråga vid slut (`RestockPrompt.tsx`, även från platssidor/recept/vara), saldo + "Välj från lagret" i Alltid hemma. Logik i `match.ts` (isLow, lowStockSuggestions, shouldAskRestock, isGroupLow). 117 vitest, tsc, build gröna. Granskad av validator och agy-reviewer, fynd rättade.

## 🔄 Pågår
- v4-uppdatering (2026-12-01, ej committat, ej mobiltestat): design-system v4 inlagt; ikoner (96) och illustrationer synkade (kategori `fryst` ger nu `snowflake`, bekräfta); dynamisk toppbild HeroScene (tid på dygnet + årstid, hälsning, ljus text på natten, uppdateras var 15:e min); Guide-rundtur (första gången, frågetecknet på Hem, "Visa guiden" i Inställningar; sedd sparas i localStorage per enhet; stegen Lägg till snabbt och Skanna utelämnade). tsc, vitest 185 och build gröna enligt Copilot.
- v3-bygget (2026-12-01, ej committat, ej mobiltestat): designsystem v3, TanStack Query, skeletons, rörelse (motion.ts), tillbaka-pil, Hem utan snabbruta ("iSkafferi" + "Allt"-kort), ny meny (Hem, Lista, Recept, Inställningar + plus, ingen Lager-flik). Validator: 5 VIKTIG fixade. tsc, vitest 161 och build gröna enligt agent. Granskning (agy-reviewer) kördes inte: Gemini-kvoten slut, återställs ca 1,5 h. Granskad av Gemini (agy-reviewer, tre smala körningar) och KRITISK/VIKTIG åtgärdade av implementer: Guide (focus trap, inert), rörelse/navigation (popLayout, bottenark), Query/avbockning (cache rensas vid utloggning, dubbelklicksspärrar). tsc, vitest 187 och build gröna. Kvar: mobiltesta (layoutId mellan sidor, bottenark, guiden), bekräfta `fryst`→`snowflake`, ev. flytta guide-sedd till databasen, committa när Lucas säger till.
- Inget just nu. PR #3 (designsystem v2) och PR #4 (steg 1–7) är mergade och publicerade; migration 0013 körd, `recipes` v5 deployad.

## ⏭️ Nästa
00. Inställningar/redskap: fler redskap att välja (t.ex. spis, riskokare, sous vide). Sök fram en bra lista på webben när vi bygger det (inte gjort än), lägg i TOOL_WORDS (server) och redskapsvalet i Inställningar.
00. Mobiltesta Inställningar (allergi, kost, redskap), skannern med preferenser, bäst före-tips, datumväljaren och utskrift. Tips: om appen visar gammal version, stäng den helt och öppna två gånger (PWA-cache).
0. Mobiltesta inköpsförslagen (se Klart) och de små fixarna från WIP-commiten, committa sedan
1. Testa PWA-installation (appen live på https://luckepucke6.github.io/kylskapet/)
2. Testa att gå med via kod med ett riktigt andra konto
3. Mobiltest av nattens arbete enligt listan överst (receptsidan, butikssök, inköpslistan, import från länk/foto)
4. Fler tester av `recipe-import` mot riktiga sidor

### Små fixar
- Ordning (Lucas val): små fixar först, sedan inköpslistans förslag, sedan Nya steg 1–8. Rubriken blir kvar som "iSkafferi".
- Inläggning "efteråt": inga val (osäker träff, Lägg till och bocka av) ska poppa upp medan man bockar. Valen kommer när man bockat klart eller trycker Klar.
- Ta bort rutan "lägg till" på startsidan (plusknappen sköter det). Rubriken "iSkafferi" är klar.
- Förstorad bild: tryck på varubilden.
- Skannerskärm: rött vid misslyckad läsning, grönt vid lyckad, plus text om det gick eller inte.

### Förslag till inköpslistan (nytt 2026-12-01, ej planerat)
- Föreslå varor som är nästan slut. Gräns: nivå ¼, 1 st eller lågt i vikt. Totalen räknas över varor med samma namn (Lucas val 2026-12-01).
- När en vara tar slut: fråga om den ska på inköpslistan, men bara om övrigt saldo är lågt (har man 2 kaviar och den första tar slut: fråga inte).
- Alltid hemma: visa saldot på varorna som finns så man ser om mer behöver köpas, och kunna lägga till varor i Alltid hemma.

### Nya steg (i ordning)
1. Profil med allergier och matpreferenser (per hushåll, styr recepten; allergener från Open Food Facts)
2. Redskap och verktyg hemma (recepten tar hänsyn)
3. Inställningar-sida (profil, redskap, utskrift)
4. Butiksskanner med preferenser: visar om varan passar och föreslår bättre alternativ (allergier/intoleranser först)
5. Bäst före-tips: försiktiga och generella per kategori, aldrig grönt för kött, fisk eller rå mat efter bäst före
6. Rullväljare för mängdtyp och bäst före-datum
7. Skriv ut lager som JSON/text som går att kopiera in i andra chattar (förutom utskriftsvy)
8. FODMAP-nivå: sist, byggs på verifierad källa (egen lista med källhänvisning eller Monash-licens), texten "Riktvärde, inte medicinsk rådgivning"
- Därefter: kvittofoto, matsedel och inköpslista, push-notiser, Raspberry Pi (scan_events finns)

### Parkerat
- Erbjudanden från svenska butiker (hitta källa vid ett senare tillfälle). Idé: kolla om eReklamblad har ett API för butikserbjudanden.

### Lucas egna uppgifter
- Sätta egen kostnadsgräns hos Anthropic

## ⚠️ Öppna frågor
- Lucas sätter själv en kostnadsgräns hos Anthropic
- Ingen kvittosida finns i appen (behöver kollas om den ska byggas)
- Nivåindikatorn har 36 px tryckyta på smala skärmar (avvägning, kan återställas till 44 px)

## 📓 Logg
- 2026-11-30 – Testade resterande flöden, förbättrade felmeddelanden vid inloggning och byggde hushållsinbjudan. Inget är committat.
- 2026-11-30 – Byggde streckkodsskanner och Open Food Facts-uppslag. Ej committat.
- 2026-11-30 – Publicerad på GitHub Pages (publikt repo luckepucke6/kylskapet). Skannern testad på mobil.
- 2026-11-30 – Kryddor-plats, bäst före manuellt efter skanning, butiksläge med sök och förslag. Ej committat.
- 2026-11-30 – Näringsvärden och hälsoomdöme vid skanning. Ej committat.
- 2026-12-01 – Nattkörning: recept, butikssök, inköpslista, ingredienser som data, recipe-import. PR #1 mergad, `recipes` v4 och `recipe-import` v3 deployade.

- 2026-12-01 – PR #2 (små fixar + inköpsförslag) mergad, Pages-publicering lyckades.
- 2026-12-01 – Byggde inköpsförslag (Snart slut, fråga vid slut, saldo på Alltid hemma). Känt: namesMatch är asymmetrisk (Tomat/Tomater), gruppering på exakt namn. `agy-ask` research-modellen gemini-3.8-flash-high saknas i ~/.config/agy-ask/models.
- 2026-12-01 – Designsystem v2 (PR #3) mergad. Byggde steg 1–7: household_settings (migration 0013, ej körd), Inställningar, allergi-/kostkontroll i skanner och recept (klient + server), bäst före-tips, datumväljare, utskrift JSON/text. Slutgranskning rättad. Känt: konservativa falska varningar (t.ex. majskorn), hushållsval klient/server kan skilja.
- 2026-12-01 – PR #4 mergad, migration 0013 körd, `recipes` v5 deployad. Önskemål inlagda under Nästa: Hem utan snabbruta och med "iSkafferi", ny nedre meny (Inställningar längst till höger, lager via Hem), fler redskap. Känt: konservativa falska allergivarningar (t.ex. majskorn); klient/server kan välja olika hushåll om användaren har flera.
- 2026-12-01 – Önskemål inlagda: tillbaka-pil på undersidor, smooth-pass (TanStack Query, skeletons, inga hopp, motion, reduced-motion).

## 💡 Anteckning: AI-användning och modellval (2026-12-01)
Princip: en stege. 1) vanlig kod och regler, 2) databas/öppet API, 3) AI bara där indatan är oordnad (bild, fri text) eller kräver omdöme/kreativitet. Användaren bekräftar alltid före sparning.
- **AI passar:** receptförslag, foto av recept/kvitto, veckomatsedel, receptimport som reserv.
- **Överflödigt/ersätt med regler:** streckkodsuppslag (Open Food Facts), näringsomdöme (`nutrition.ts`), matchning mot inköpslista (`match.ts`), bäst före-gissning (tabell per kategori/plats), receptimport när sidan har JSON-LD.
- **Idéer att bygga (små):**
  - `recipe-import`: läs JSON-LD med kod först, anropa AI bara när det saknas eller behöver översättas (sparar kvot och pengar).
  - Egen cache-tabell streckkod → produkt i Supabase (andra skanningen gratis, rättelser delas i hushållet).
  - Streckkodskedja: OFF → egen cache → manuell inmatning → valfritt förpackningsfoto via AI som sista utväg.
- **Modellval per funktion (idag allt `claude-sonnet-5-5`):** receptförslag Sonnet (ev. prova Opus), länkimport Haiku (testa), fotoimport/kvitto Sonnet, förpackningsfoto Haiku, matsedel Sonnet. Modeller: `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-fable-5-2`.
- **Senare (inte nu):** litet jämförelseskript som kör 3–4 receptlänkar/foton mot Haiku och Sonnet och visar resultaten sida vid sida (hör ihop med "Jämför AI-modeller").

## 🛒 Önskemål: inköpslista och butiksläge (2026-12-01, ej planerat än)
**1. Lägg in avbockade varor i skafferiet (från inköpslistan)**
- Man bockar av varor i butiken. Man ska själv välja när de läggs in i skafferiet:
  - **direkt** när man bockar av (t.ex. skanna varan på plats), eller
  - **efteråt**, när man är klar med listan (t.ex. hemma). Listan fungerar då bara som snabbt avbockningsstöd.
- **Avbockning genom skanning:** skanna streckkoden vid inköpslistan för att bocka av varan (går inte idag).
- Vid inläggning ska man kunna fylla i **bäst före-datum** m.m. direkt, så man slipper göra det i efterhand.

**2. Butiksläge: sökförslag med bild och kategori**
- När man skriver i sökrutan i butiksläget ska **förslag** komma upp, **med bild** om produkten har en registrerad.
- Varor ska sökas på **vad de är**, inte bara på märket. Exempel: "Findus korv kabanos" ska komma upp när man söker "kabanos", och läggas i rätt kategori (korv/kabanos). Kräver kategorisering eller nyckelord per vara (OFF-kategori, egen cache, ev. AI som reserv, se AI-anteckningen ovan).

## 🍳 Önskemål: receptsidan (2026-12-01, ej planerat än)
- **Kolla först:** Lucas säger att det inte går att klicka i kategorierna på receptsidan (och "max saknade varor"). Kan vara en bugg (testa på mobil/PWA, chip-knapparna) eller att han vill ha rullistor. Undersök innan nytt byggs.
- **Rullistor (väljare) i stället för chips:** kategori, max antal saknade varor.
- **Antal receptidéer:** egen rullväljare för hur många förslag man vill ha (idag fast antal).
- **Välj från skafferiet:** kunna bocka i varor från sitt lager och få recept baserade på just dem ("gör recept på det här").
- **Importerade recept: ingredienser som data, inte bara text.** Vid import från länk/foto ska ingredienserna delas upp (namn, mängd, enhet) så de kan matchas mot det som finns hemma (samma matchning som inköpslistan, `match.ts`). Idag sparas de som fria textrader. Kräver ändrad datamodell (`saved_recipes.ingredients`) och ändrad `recipe-import`-prompt/schema.
- **Nyttighetsnivå på recept (2026-12-01):** väljare för hur hälsosamt receptet ska vara, t.ex. "hälsosam veckolunch" till "lyxigare, mindre nyttig helgmiddag". Skickas med i prompten till `recipes` (som `maxMissing`/`portions`) och visas på receptkortet.
- **Ny kategori "Efterrätt" (2026-12-01):** läggs till i `CATEGORIES` (recipes och recipe-import), i `RecipeCategory`, i kategorilistan i appen och i databasens kategoriregel (kolla check-constraint i `saved_recipes`, migration behövs troligen).

## 🌙 Nattlogg (gren natt/recept, 2026-12-01)
- Beslut: Lucas sa i chatten att natten får fortsätta på extra användning om veckotaket tar slut. Pausar bara om ett anrop faktiskt stoppas. Inga betalningsinställningar rörs.
- Steg 1: commit av chip-fix, titel och PROGRESS.md. recipe-import deployad v2 (stämmer med anteckningen).
- Steg 2 klart: rullistor, antal idéer, nyttighetsnivå, Efterrätt. Migration 0009 (check-constraint utvidgad med dessert) körd. `recipes` Edge Function ändrad i koden men EJ deployad än (deployas i steg 7).
- Steg 3 klart: butikssök med bild/kategori. Migration 0010 (`items.search_terms text[]`) körd. Valfri kolumn, gamla varor söks på namn.
- Steg 4 klart: inköpslistan har växel Direkt/Efteråt (standard efteråt, sparas lokalt), bäst före vid inläggning och skanning för att bocka av (OFF-namn + `match.ts`, aldrig tyst gissning). Validator + agy-reviewer: 10 fynd fixade, inkl. dataförlust för viktvaror (de läggs inte in automatiskt, de ligger kvar bockade med felmeddelande). Beslut: "Mjölk" matchar inte "mjolk" (å/ä/ö är egna bokstäver). Rest: skannad kategori/streckkod/bild förs inte vidare vid "Lägg till och bocka av" (inköpslistans tabell saknar fält). Ej provkörd på mobil.
- Steg 5a: migration 0011 (`saved_recipes.ingredients_parsed jsonb`, valfri, check max 100) körd i databasen.
- Steg 5b klart (ej deployad än): `recipe-import` läser schema.org JSON-LD med kod först och anropar AI bara som reserv; nytt valfritt svarsfält `ingredients_parsed`; 'dessert' tillagd. 13 Deno-tester gröna. Beslut: kvoten förbrukas kvar före sidhämtning (säkerhet) även när JSON-LD finns, så importer räknas mot dygnsgränsen som förut. Känd svaghet: kategorimappningen (ord som "bak") kan ibland ge fel kategori.
- Steg 5c klart: klienten sparar/visar `ingredients_parsed` (Har hemma/Saknas mot skafferiet; nollställs om ingredienstexten ändras) och "Välj från skafferiet" på receptsidan (bara varor i lager, max 20) skickas som valfritt `must_use` till `recipes`, som läser det bakåtkompatibelt (ligger i user-meddelandet som data, inte i system-prompten). `recipes` ändrad men EJ deployad än. Validator: 2 VIKTIGA fixade. Lucas bör testa: importera en receptlänk med JSON-LD, välj varor och få recept, se Har hemma/Saknas.
- Steg 6 (säkerhet), runda 1: agy-reviewer 0 KRITISK, 3 VIKTIGA fixade: (1) kvadratisk regex-tid i recipe-import (nu linjär skanning, kapade gränser), (2) importFromHtmlWithoutAi kraschade på konstig JSON-LD (nu try/catch, maxdjup, typfilter), (3) `items.search_terms` kunde innehålla null och krascha sidor (klientfilter + migration 0012: NOT VALID check-constraints på items.search_terms och saved_recipes.ingredients_parsed, additiva). RLS för nya kolumner OK (täcks av items_all / saved_recipes_all). Kvoten dras före hämtning men efter lokal validering. Känd rest: DNS-rebinding.

### Slutfas (steg 6–7)
- Slutgranskning (final-reviewer) gav sex fynd, alla fixade i `6f4a58e`: max_tokens per antal recept, mapCategory med hela ord, ingredients_parsed visas bara när `raw` stämmer med ingredienserna, serverns längdgränser i `saved.ts`, jämförelse mot `parseLines`, radvis avmarkering i PutAwayPanel, promptschema med dessert/health.
- Deploy: `recipes` v4 (Deno-test gröna). `recipe-import` hålls tillbaka, se morgonrapporten.
- PR #1 mergad till `main`. `recipe-import` v3 deployad direkt efter merge (Deno-test gröna). Hållet-tillbaka-beslutet är därmed avslutat.

## 🎨 Designsystem v2 (gren claude/designsystem-v2-9b7835, 2026-12-01)
- Grund klar (ej committad): `design-system/` ersatt med v2. Nya `src/icons/` (`<Icon name>`, `iconFor`, 59 ikoner) och `src/illustrations/` (`<Illustration name>`, 11 st), v2-färgtokens (`--color-il-*`) och `.sk-i`/`.il-*`-CSS. `CategoryIcon` använder nu egna ikoner (varunamn först, sedan kategori). Övriga Phosphor-ikoner byts skärm för skärm. Nästa: Hem.
- Skärm 1 Hem ombyggd (ej committad, väntar på Lucas ögon): hero med datum/hälsning, QuickAdd (skickar namnet förifyllt till /vara/ny), Ät snart, PlaceCard med illustrationer, FeatureCard (Vad kan jag laga? / Fota kvittot), menyn med egna ikoner. Alltid hemma/Hushåll/Logga ut ligger kvar längst ned. "Fota kvittot" länkar tills vidare till /lista (kvittofunktionen finns inte än). Skanna-knapp i QuickAdd ej kopplad på Hem. Nästa: Ny vara.
- Skärm 2 Ny vara ombyggd (ej committad, väntar på Lucas ögon): rubrik med stäng/skanna, stort namnfält med växlande ikon, platsrutor, kategorichips (Gissad-pill efter streckkodsuppslag), segment Nivå/Antal/Vikt med femstegsväljare, Stepper och g/ml, Bäst före-chips + stepper i dagar. Inga `<select>` eller `type="date"` kvar i formuläret. Nästa: Recept.
- Skärm 3 Recept ombyggd (ej committad, väntar på Lucas ögon): illustrerat toppkort, Förslag/Mina recept som segment, "Använd gärna" som chips, måltidsrutor, nyttighetschips, Stepper för portioner/idéer/max att köpa. Inga `<select>` kvar i RecipesPage. Kvar: receptkort, `SavedRecipeFormPage` (har en `<select>`) och Mina recept. Nästa: Inköpslista.
- Skärm 4 Inköpslista ombyggd (ej committad, väntar på Lucas ögon): Butiksläge som kort med strömbrytare, "Avbockade varor läggs in" som segment (Direkt / När jag är klar), egna ikoner, `PutAwayFields` med chips, segment och bäst före-väljare i stället för `<select>`/datumfält. Inköpsförslag (Snart slut, fråga vid slut) orörda. Rader grupperas ännu inte per kategori. Kvar: Phosphor i Login, Household, Staples, DateStatusPill, ItemCard, Gallery; SavedRecipeFormPage har en `<select>`.
- Städning designsystem v2 (ej committad): alla Phosphor-importer ersatta med `<Icon>`, `SavedRecipeFormPage` har kategorichips. Inga `<select>` eller `type="date"` kvar i `src`. `@phosphor-icons/react` ligger kvar i package.json (kan tas bort). Kvar: receptkort och Mina recept i v2-stil, kategorigruppering i inköpslistan.
