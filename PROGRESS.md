# Progress – Skafferiappen

## 📍 Var vi är nu
Appen fungerar end-to-end (lager, inköpslista, recept, Alltid hemma, hushållsinbjudan). Det som är kvar är manuell test på riktig adress och uppföljning av öppna punkter.

## ✅ Klart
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

- Receptkategorier, portioner och max antal saknade varor (Edge Function `recipes` v3 deployad, 9 Deno-tester, ej provkörd mot Claude i webbläsaren)
- Egna recept och favoriter: tabell `saved_recipes` (migration 0008, körd), sidorna Mina recept och receptformulär, "Spara som favorit" på AI-recept – `src/features/recipes/saved*.ts*`. Ej provkörd i webbläsaren.
- Receptimport från länk/foto: Edge Function `recipe-import` (deployad v2, SSRF-skydd, delad dygnskvot) och "Importera recept" i formuläret för nya recept – `supabase/functions/recipe-import/`, `src/features/recipes/saved.ts`. Säkerhetsgranskad (IPv6 fail-closed, kvot före hämtning). Känd rest: DNS-rebinding mellan kontroll och anrop. Ej provkörd mot Claude.

## 🔄 Pågår
- Inget just nu

## ⏭️ Nästa
1. Testa PWA-installation (appen live på https://luckepucke6.github.io/kylskapet/)
2. Testa att gå med via kod med ett riktigt andra konto
3. Commit av skanner-ändringarna (när Lucas säger till)
4. Provkör receptimporten (länk/foto) i webbläsaren och på mobilen; fler tester av `recipe-import` mot riktiga sidor

### Små fixar
- Ta bort rutan "lägg till" på startsidan (plusknappen sköter det). Rubriken "iSkafferi" är klar.
- Förstorad bild: tryck på varubilden.
- Skannerskärm: rött vid misslyckad läsning, grönt vid lyckad, plus text om det gick eller inte.

### Nya steg (i ordning)
1. Profil med allergier och matpreferenser (per hushåll, styr recepten; allergener från Open Food Facts)
2. Redskap och verktyg hemma (recepten tar hänsyn)
3. Inställningar-sida (profil, redskap, utskrift)
4. Butiksskanner med preferenser: visar om varan passar och föreslår bättre alternativ (allergier/intoleranser först)
5. Bäst före-tips: försiktiga och generella per kategori, aldrig grönt för kött, fisk eller rå mat efter bäst före
6. Rullväljare för mängdtyp och bäst före-datum
7. Skriv ut lager (utskriftsvy)
8. FODMAP-nivå: sist, byggs på verifierad källa (egen lista med källhänvisning eller Monash-licens), texten "Riktvärde, inte medicinsk rådgivning"
- Därefter: kvittofoto, matsedel och inköpslista, push-notiser, Raspberry Pi (scan_events finns)

### Parkerat
- Erbjudanden från svenska butiker (hitta källa vid ett senare tillfälle)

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
