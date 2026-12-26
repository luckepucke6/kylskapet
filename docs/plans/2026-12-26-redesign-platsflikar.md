# Plan: ny design, riktning C "Platsflikar"

Beslutat av Lucas 2026-12-26: riktning C, och receptskissen är godkänd. Alla funktioner ska finnas kvar.

## TL;DR
Appen får ett nytt, stramare utseende: vit bakgrund, svart text, raka kanter, och färg som bara betyder plats. Vi byter grunden först (färger, typsnitt, delade komponenter) och sedan en vy i taget. Ingen databas och inga edge-funktioner ändras.

## Översikt
```
 0. Spara det som ligger ocommittat (egen gren)
              |
 1. Tokens + typsnitt  -->  2. Platsfärg på ett ställe
              |                        |
 3. Delade komponenter (knapp, val, meny, varurad)
              |
    +---------+-----------+------------------+
    |         |           |                  |
 4. Lager  5. Ny vara  6-7. Recept    8. Skiss: Hem, Lista
                          (färgrad)          | Lucas OK
                                       9. Hem, Lista
                                      10. Övriga vyer
              |
 11. Kontroll --> 12. Granskning --> 13. Deploy (Lucas)
```

## Steg
> **Storlek:** 🟢 liten · 🟡 mellan · 🔴 stor — **Vem:** 🟦 Claude (Sonnet) · 🟪 Codex · 🟨 Copilot · 🟩 Gemini · **Lucas** = du gör det själv

| # | Vad | Fil(er) | Storlek | Vem |
|---|---|---|---|---|
| 0 | Committa de ocommittade filerna på en egen gren. Skapa sedan `feat/redesign-platsflikar` från den | git | 🟢 liten | 🟦 Claude, efter Lucas OK |
| 1 | Nya värden för färg, radie, skugga och text. Byt Nunito Sans mot Archivo. Skriv om designreglerna till version 6 | `design-system/tokens.json`, `design-system/README.md`, `index.html`, genererad `src/styles/tokens.css` | 🟡 mellan | 🟪 Codex |
| 2 | En gemensam uppslagning plats → färg och ikon, i stället för tre kopior | ny `src/lib/placeLook.ts`, `PlaceCard.tsx`, `ItemFormPage.tsx`, `PlacePage.tsx` | 🟢 liten | 🟪 Codex |
| 3 | Delade komponenter i ny stil, med samma props och funktion | `components.css`, `motion.css`, `Button`, `Choice`, `BottomNav`, `PlusSheet`, `ItemCard`, `LevelIndicator`, `DateStatusPill`, `BottomSheet`, `BackButton`, `ConfirmToast`, `Skeleton` | 🔴 stor | 🟪 Codex |
| 4 | Lager: platsflikar, kategorirubriker och varurader. Även platssidan och sök | `Inventory/index.tsx`, `PlacePage.tsx`, `InventoryPage.tsx`, `ItemList.tsx`, `InventorySearch.tsx`, `InventoryFrame.tsx`, `QuickActionsSheet.tsx` | 🔴 stor | 🟪 Codex |
| 5 | Ny vara och Redigera vara | `ItemFormPage.tsx`, `ItemTimeFields.tsx`, `ItemMemorySuggestions.tsx`, `ExpiryPicker.tsx`, `NutritionPanel.tsx` | 🔴 stor | 🟪 Codex |
| 6 | Recept, data: räkna träffar per plats. Test skrivs först av någon annan än Codex | `libraryMatch.ts` · test: `libraryMatch.test.ts` | 🟢 liten | 🟪 Codex · test 🟦 Claude (Sonnet) |
| 7 | Recept, utseende: enligt skissen, plus delarna som inte är ritade | `RecipesPage.tsx`, `LibraryHits.tsx`, `CravingSearchPanel.tsx`, `RecipeView.tsx`, `recipeOptions.css`, ny `PlaceBar.tsx`, `SavedRecipesPage.tsx`, `SavedRecipeFormPage.tsx` | 🔴 stor | 🟪 Codex |
| 8 | Rita Hem och Inköpslista i Subframe och visa dem, med en ny uppsättning symboler och illustrationer (se Önskemål nedan) | Subframe | 🟡 mellan | 🟦 Claude, **Lucas godkänner** |
| 9 | Hem och Inköpslista | `HomePage.tsx`, `PlaceCard.tsx`, `EatSoonCard.tsx`, `FeatureCard.tsx`, `ShoppingPage.tsx`, `ShoppingListRow.tsx`, `QuickAdd.tsx` | 🔴 stor | 🟪 Codex |
| 10 | Övriga vyer: Matsedel, Inställningar, Hushåll, Alltid hemma, Skanna, Inventera, Utskrift, Användning, Inloggning, guiden, kortkommandon | respektive sida, `Guide.tsx`, `KeyboardShortcuts/*` | 🔴 stor | 🟪 Codex |
| 11 | Gå igenom funktionslistan nedan i 390 px, vy för vy. Kör `unslop` (audit) | – | 🟡 mellan | 🟦 Claude |
| 12 | `validator`, `agy-reviewer` och `final-reviewer`, en gång var | – | 🟡 mellan | 🟩 Gemini · 🟦 Claude |
| 13 | Merge till main. Det deployar appen | git | 🟢 liten | **Lucas granskar** |

**Nivå:** Kritisk, eftersom över tio filer ändras. Dela upp i en session per skiva: 1–3, 4, 5, 6–7, 8–9, 10, 11–12.

## Önskemål (Lucas 2026-12-26)
Alla symboler och illustrationer ser AI-genererade ut och ska göras om, inte bara tas bort: platsbilderna (Kyl, Frys, Skafferi med flera), "Vad kan jag laga?", bilden längst upp på Hem (tolkat som `HeroScene`, bekräfta med Lucas) och ikonerna i `src/icons`. Förslag visas för Lucas i steg 8 innan något byts. Läsare av bilderna står under "Det som tas bort eller byts".

## Risker & frågor
- ⚠️ **Fler platsfärger.** C är bara ritad för Kyl, Frys och Skafferi. Förslag för de andra finns under Detaljer. De behöver Lucas OK i steg 1.
- ⚠️ **Hem är inte ritad.** Dagens illustrationer passar inte C, där färg bara betyder plats. Om de ska bort avgör Lucas i steg 8.
- ⚠️ **Halvfärdigt utseende.** Efter steg 1 ser alla vyer annorlunda ut men bara några är klara. Därför ligger allt på grenen till steg 13.

## Detaljer

### Steg 0
Filerna innehåller rättningarna A, B och E samt retroåtgärderna. Migration 0044 är körd i produktion, men klienten med rättningarna är inte deployad. Med en egen gren kan rättningarna gå ut före designen.

### Formspråk
| Del | Värde |
|---|---|
| Bakgrund, text, sekundär text, linjer | `#FFFFFF`, `#101318`, `#535B66`, `#D5DAE1` |
| Datumvarning (enda röda) | `#C9152B` |
| Typsnitt | Archivo |
| Titel · rubrik · namn | 22/28 800 · 18/24 800 · 16/22 650 |
| Sekundär · liten rubrik · knapp · meny | 13/18 400 · 13/18 700 · 14/20 700 · 12/16 |
| Radie, skugga | 0–4 px, ingen skugga |
| Tryckyta, header, meny | minst 44 px, 52 px, 72 px |

- **Primärknapp:** svart fyllning. **Sekundär:** vit med svart kontur.
- **Segment:** rad med svart kontur, 44 px hög, valt fält svart. **Underflikar:** text med svart understrykning, 2–3 px.
- **Val i rutnät:** tre kolumner textlänkar, valt visas med fet text och bock.
- **Meny:** samma poster och platser som idag. Vit med tunn överlinje, plusknapp 48 px svart ruta, aktiv post fylld ikon och fet text.
- Flikar och knappar är svartvita. Status sägs alltid i ord, aldrig bara med färg.

### Platsfärger
Kontrasten är uträknad mellan ytan och texten på den. Gränsen är 4,5.

| Plats | Färg | Text på ytan | Kontrast | Läge |
|---|---|---|---|---|
| Kyl | `#1557D6` | vit | 6,2 | ritad |
| Frys | `#A5E6F5` | svart | 13,5 | ritad |
| Skafferi | `#DFA126` | svart | 8,2 | ritad |
| Kryddhylla | `#7A4A2B` | vit | 7,4 | förslag |
| Fruktskål | `#3F9B4B` | svart | 5,3 | förslag |
| Egen plats 1 | `#6B7480` | vit | 4,7 | förslag |
| Egen plats 2 | `#E79AC0` | svart | 8,7 | förslag |

Dagens terrakotta och korall ligger för nära rött, som är reserverat för datumvarning.

### Färgraden i recept (steg 6–7)
- `scoreRecipe` anropar redan `matchPantry`, som returnerar hela varan med `place_id`. Idag kastas den bort och bara antalet sparas. Ingen ny datahämtning behövs.
- Lägg till två fält i `RecipeScore`: `placeCounts` (antal per `place_id`) och `unplacedCount` (basvaror och sådant som alltid finns hemma, som saknar plats).
- `haveCount` = summan av `placeCounts` + `unplacedCount`. Det ska ett test låsa.
- Raden visar platserna, sedan ett neutralt fält "Alltid hemma", sedan en streckad ruta för det som saknas. Byten räknas inte som hemma och visas som "Byt X mot Y" under raden.
- En ingrediens kan finnas på flera platser. Då räknas platsen för varan som `matchPantry` väljer.
- Rangordningen får inte ändras. Befintliga tester i `libraryMatch.test.ts` ska gå igenom orörda.
- AI-recept har ingen poäng från `scoreRecipe` och får ingen färgrad i den här planen.

### Det som tas bort eller byts, och vem som läser det
- **Rubriken "Vad ska vi laga?"** på receptsidan: `RecipesPage.tsx`. Sök efter texten i testerna före ändring.
- **Nunito Sans:** `index.html`, `tokens.json`. Archivo laddas från Google Fonts på samma sätt som idag.
- **Tokens `place-*`, `tint-*`, `il-*`:** `Illustration.tsx`, `hero.ts`, `illustrationSvgs.ts`, `RecipesPage.tsx`, `ItemFormPage.tsx`, `HomePage.tsx`, `PlacePage.tsx`, `PlaceCard.tsx`, `HeroScene.tsx`, `FeatureCard.tsx`, `Guide.tsx`, `Guide/steps.ts`, `components.css`, `index.css`. Behåll alla namn i steg 1 och byt bara värden. Oanvända tokens rensas sist.
- **Token `bg`:** läses även av `vite.config.ts` till PWA-manifestets färger.
- **Illustrationerna:** `RecipesPage.tsx`, `PlacePage.tsx`, `HomePage.tsx`, `Guide.tsx`, `PlaceCard.tsx`, `FeatureCard.tsx`, `HeroScene.tsx`.

### Skisser i Subframe
Projekt `462c05dd7b9c`, sidorna är 390×844:
- Lager: `ff80d650-c7e4-4794-b1c4-46e420740545`
- Ny vara: `1b3f1393-a51b-43e0-a636-82ae397a301c`
- Recept: `c4a2877b-4599-4283-8938-fb789e35fce6`
- Hem (godkänd i steg 8): `b2666477-5971-49ff-8f8d-85a37bbad637`
- Inköpslista (godkänd i steg 8): `53aadbad-c785-4698-a7c1-f841b1527c63`
- Platssymboler (godkända, fyrkantiga): `338c4348-ce86-4f37-b6e8-3cec2702762a`

Hämta designkoden med Subframes `get_page_info`. Använd appens egna komponenter och tokens, klistra inte in koden rakt av. Skicka aldrig riktiga varor eller personuppgifter till Subframe.

### Inte ritat, men ska finnas kvar
- **Recept:** panelen Receptval, "Byt X mot Y", näringsvärden, Har hemma-listan vid sökning, tomt läge, AI-läget "Vad kan jag laga?".
- **Ny vara:** datumförslag, lägena Antal och Vikt, tidsfältet för Tillagad mat.

### Funktionslista (steg 11)
- [ ] **Hem:** hjälpknapp, datum, Ät snart (antal, Visa alla), Dina platser (antal, datumstatus), Inventera, Visa hela lagret, Vad kan jag laga?, Alltid hemma, Hushåll, Inställningar, Logga ut
- [ ] **Meny:** Hem, Lager, plus, Lista, Recept
- [ ] **Lager:** tillbaka, sök, kategorier, namn, plats, nivå i tre steg, datumvarning, Slut, Basvara, kugghjul (flytta, bäst före, mängd, ta bort)
- [ ] **Ny vara:** Vanlig vara/Tillagad mat, namn med sök, streckkodsknapp, Nivå/Antal/Vikt (gram, milliliter), plats, nio kategorier, bäst före med förslag, streckkod med Slå upp, Spara. Redigera: även Ta bort
- [ ] **Inköpslista:** lägg till, Butiksläge, Avbockade varor läggs in Direkt/När jag är klar, Skanna för att bocka av, listan
- [ ] **Recept:** Förslag, Mina recept, Matsedel, Receptval (måltid, portioner, antal idéer, nyttighet, max att köpa, varor, använd gärna, allergier och kost), sök med sex förslag, Kopiera prompt, Kopiera och öppna Gemini, Visa recept, Spara i mina recept
- [ ] **Matsedel:** veckobyte, Idag, Visa måltider (sex sorter), Lägg det som saknas på listan, Lägg till, flytta måltid
- [ ] **Inställningar:** Visa guiden, Allergier, Kost, Ogillar, Redskap, Spara, Receptläge, Kortkommandon, Hushåll, Skriv ut lager, Användning, Nollställ lagret
- [ ] **Övrigt:** Skanna, Inventera, Hushåll med inbjudan, Alltid hemma, Utskrift, Inloggning

### Regler för bygget
- Ändra `tokens.json` och kör `node scripts/build-tokens.mjs`. Ändra aldrig `tokens.css` för hand.
- Efter varje steg: `npx tsc -b`, sedan `npx vitest run`. Före webbläsartest `npm run db:save`, efteråt `npm run db:restore`.
- Ändra utseende, inte beteende. Behåll `aria-label`, roller och texter som testerna söker på.
- Misslyckas Codex: nästa motor enligt `agent-quota chain impl`. Gemini som implementer i headless-läge har misslyckats på behörighet, gå då till Sonnet.
- Ingen commit utan Lucas OK.

### Ingår inte
- Granskningsfynden C och D (offline) och de mindre fynden från genomtestningen.
- Receptkvaliteten, alltså modell och prompt i edge-funktionen.
- "Ät snart" visade 0 trots en mjölk med datum 2026-12-19. Inte undersökt.
