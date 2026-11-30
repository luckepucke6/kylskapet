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

## 🔄 Pågår
- Inget just nu

## ⏭️ Nästa
1. Testa PWA-installation (appen live på https://luckepucke6.github.io/kylskapet/)
2. Testa att gå med via kod med ett riktigt andra konto
3. Commit av skanner-ändringarna (när Lucas säger till)
4. Egna recept: import från länk/foto via Edge Function (manuella recept och favoriter är klara)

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
