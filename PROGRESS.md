# Progress – Skafferiappen

## 🛠️ Utveckla och deploya (läs först)
- **Deploy:** klienten deployas automatiskt till GitHub Pages vid push till `main` (`.github/workflows/pages.yml`, ca 1,5 min). Edge-funktioner (`supabase functions deploy …`) och migrationer (SQL-editorn) kör Lucas.
- **Lokal dev:** starta Docker först (`open -a Docker`, vänta tills `docker info` svarar), sedan `supabase start -x logflare,vector,studio,imgproxy,edge-runtime,pgadmin-schema-diff,postgres-meta,mailpit`, `npm run dev` (port 5173), login dev@local.test / devtest123. `npm run dev` varnar om lokala migrationer saknas (kör dem aldrig själv).
- **Före test i webbläsaren:** `npm run db:save` sparar lokala databasen, `npm run db:restore` lägger tillbaka den efteråt (bara tabellerna i `public`, inte inloggningar).
- **Streckkoder i webbläsaren:** skriv inte koden med tangentbordet (kortkommandon hoppar sidan). Använd Skannersimulatorn nere till höger.
- **Kvittot (Ångra) försvinner efter 2,5 s:** för att prova det i webbläsaren, kör `window.__confirmMs = 60000` i konsolen först. (Ändrat 2026-12-26: kvitton med knapp visas nu 8 s, utan knapp 2,5 s.)
- **Efter refaktor:** kör `npx tsc -b` direkt, före vitest. (Rättat 2026-12-26: `npx tsc --noEmit` kontrollerar 0 filer här, eftersom `tsconfig.json` bara pekar vidare.) macOS `sed -i` funkar inte som på Linux, använd Edit eller python.

## ✅ Ny design "Platsflikar", steg 11–12: genomgång och granskning (2026-12-26, mergat till main)
- Steg 11: alla vyer i funktionslistan provade i 390 px, 15 sidor utan sidledsskroll i 320 px. Unslop: i stort sett rent.
- Rättat efter Lucas OK: versionsmärket (nu inuti `main`, dolt vid utskrift), bakåtknapp/chips/stjärna i recept, kategoriraden, knappraden i Receptval, 44 px-sökfält, datum en gång, vald nivå i Inventera, mindre logga på Hem.
- Steg 12: validator, agy-reviewer och final-reviewer körda en gång var. Inga kritiska fynd, en viktig (versionsmärket gav scroll på korta sidor) rättad. tsc och 1258 tester gröna.
- ⚠️ Ej provat: utskrift på papper (inte heller att tomma extrasidan är borta).
- Kvar, smått (ej rättat): `★`/`✓`/`!` som ikoner (AddMealSheet, NutritionPanel); "Klart!"/"Kopierat!"; guiden säger "Skafferiappen"; fylld svart ruta runt vald stjärna i Mina recept (ej kollat); `mr-10` kvar vid Avbryt i Inventera; `radius?` kvar i GuideStep-typen; ikonerna `pot` och `other` tyngre än övriga.
- **Nästa:** prova utskriften på papper, sedan eventuellt småsakerna ovan.

## ✅ Ny design "Platsflikar", steg 10: övriga vyer (2026-12-26, mergat till main)
tsc grönt, vitest 126 filer/1258 tester.
- Ombyggda: Matsedel, Inställningar, Hushåll, Alltid hemma, Skanna, Inventera, Utskrift, Användning, Inloggning, guiden och kortkommandon. Byggt av Codex, småfixar efter webbläsarkollen av Claude.
- Guiden: `background`, `color` och `radius` per steg borttagna (färg betyder bara plats), illustrationerna visas därför i gråskala.
- Provat i webbläsaren: 390 px (Matsedel med Lägg till-panelen, Inställningar, Hushåll, Alltid hemma, Användning, Inventera, Utskrift på skärm, Inloggning, guiden, kommandopaletten, en skanning) och 1280 px (Inställningar, Skanna, kortkommandon). Databasen återställd efteråt.
- Inte provat: utskrift på papper, 320 px, flytta rätt i matsedeln, Inventeras andra steg, återställningsdialogen, snabbvalen i Alltid hemma efter sista fixen.
- Matikoner och grytikon: Lucas valde B (kraftiga). 47 ikoner ritade i `HEAVY` i `scripts/build-icons.mjs` (7 visade i förslaget, 40 nya som Lucas inte sett). tsc och 1258 tester gröna, kontrollerade i Lager och bottenmenyn (390 px).
- Att titta på: den kraftiga grytan i menyn ser tyngre ut än övriga menyikoner (1,5).
- Till steg 11 (sett, inte rättat): Paprikapulver får paprikaikonen; Hem har rundade hörn på knappar och platsrutor (ej kollat om avsiktligt); banan, färs och `produce` är de svagaste nya ikonerna.
- **Nästa:** steg 11 (klart, se ovan). Lucas har inte sett alla nya ikoner.

## 🔄 Ny design "Platsflikar", steg 9: Hem och Inköpslista byggda (2026-12-26, mergat till main och deployat a7658f5)
tsc grönt, vitest 126 filer/1258 tester. Provat i webbläsaren i 375 px (Hem, Inköpslista, butiksläge, öppna Kyl). Databasen återställd efteråt.
- Byggt av Codex, testerna av Sonnet (Gemini kunde inte: headless `agy` saknar behörigheten `read_file`, ingen behörighet har lagts till).
- Nya `Logo` och `PlaceSymbol`, `HeroScene` borttagen (inga läsare kvar).
- Validator: `.sk-eat-soon` och `.sk-place__top` hade tagits bort fast de användes, återställda. Bockens streck var för kort för avbockningen, rättat. Rättningarna är inte sedda i webbläsaren.
- Inte provat: inläggningspanelen, skannerflödet, datorbredd, övergångsanimationen till platssidan.
- Till steg 11 (mindre, inte rättat): `Logo` maskar med en fylld ram i `--color-on-ink`, `PlaceSymbol` hårdkodar färger i stället för platsens `onColor` (ej kollat), `src/illustrations/hero.ts` är död kod.
- **Nästa:** steg 10 enligt planen.

## 🔄 Ny design "Platsflikar", steg 8: Hem och Inköpslista ritade och godkända (2026-12-26)
Lucas har godkänt skisserna. Ingen appkod ändrad.
- Skisser i Subframe (projekt `462c05dd7b9c`): Hem = "Hem C med logga" `b2666477-5971-49ff-8f8d-85a37bbad637`, Lista = "Inköpslista C" `53aadbad-c785-4698-a7c1-f841b1527c63`. "Hem C lekfull" är bortvald.
- Godkända platssymboler i fyrkantiga brickor: "Platssymboler C, förslag" `338c4348-ce86-4f37-b6e8-3cec2702762a` (Kyl, Frys, Skafferi, Kryddhylla, Fruktskål, Egen plats). Använd de förenklade varianterna (sektionen "Små runda") för 52 px, men med fyrkantig bricka. De ersätter färgparen vit/svart i planens tabell för själva symbolerna.
- Logga (blå cirkel, "iSkafferi" i penselskrift, "est. 2026") överst på Hem. Sidan "Logga C" `066f646d-6e49-4d2e-8ace-d214c56c1e6a`.
- Kvar att rita: nya matikoner och grytikonen, butiksläge, panelen för direkt inläggning, "Snart slut", app-ikonen.
- **Nästa:** steg 9 (bygg Hem och Inköpslista).

## 🔄 Ny design "Platsflikar", steg 7: receptutseendet (2026-12-26, mergat till main och deployat a7658f5)
tsc grönt, vitest 121 filer/1248 tester. Provat i webbläsaren i 375 och 320 px (Förslag, sökträffar, Mina recept, öppet recept, redigera, Receptval), ingen sidledsscroll. Databasen återställd efteråt.
- Byggt av Codex. Rättat efter provningen: dubbel avdelarlinje före sökträffarna, sökfältets kryss täckte ramen (gäller även Lager), versionsmärket låg över "Receptval".
- Färgraden (`PlaceBar.tsx`) är klar och visas under sökträffarna, test i `PlaceBar.test.tsx` (skrivet av Gemini). Rättat efter provningen: ord bröts mitt itu med många platser i 320 px, nu radbryts raden. Bredden är därför bara ungefär proportionell. Finns ett okänt plats-id visas ingen rad.
- **Nästa:** steg 8 enligt planen.
- Till steg 11: i Receptval syns innehåll under knappraden Avbryt/Använd. Kategoriraden i Redigera recept skrollar och "Efterrätt" ligger utanför skärmen.
- Inte provat i webbläsaren: flera platser på riktiga data (provat med inlagda segment), AI-svar, matlagningsläget, spara recept.
- Validator: inga KRITISK. Avsteg från fillistan: receptklasserna (`.sk-recipe-*`, `.sk-placebar*`) och sökkrysset ligger i `components.css`, inte bara i `recipeOptions.css`.
- Till steg 11 (mindre, inte rättat): "Jag lagade det här" har olika knappstorlek i förslag och Mina recept, Mina recept har kvar chips för kategorifilter, Receptvals rutnät har ikoner och 2 kolumner (jämför planens "Val i rutnät").

## 🔄 Ny design "Platsflikar", steg 6: träffar per plats i recept (2026-12-26, mergat till main och deployat a7658f5)
tsc grönt, vitest 120 filer/1241 tester.
- `RecipeScore` har `placeCounts` (per `place_id`) och `unplacedCount` (basvaror och alltid hemma). `haveCount` är summan. Rangordningen är oförändrad. Inget syns i appen förrän steg 7.
- Avsteg från planen: två befintliga förväntade poängobjekt i `libraryMatch.test.ts` fick de nya fälten (`toEqual` kräver det).
- **Nästa:** steg 7 (receptutseendet, ny `PlaceBar.tsx`).

## 🔄 Ny design "Platsflikar", steg 5: Ny vara och Redigera vara (2026-12-26, mergat till main och deployat a7658f5)
tsc grönt, vitest 120 filer/1236 tester. Provat i webbläsaren i 375 px: Ny vara, Tillagad mat, Nivå/Antal/Vikt och Redigera vara. Databasen återställd efteråt.
- Ny ordning: typ, namn, plats, mängd, kategori, datum, streckkod. Platsflikarna visar vald plats med bock och linje i platsfärgen.
- `AddFields` har en ny valfri `placeTabs`, `ExpiryPicker` en valfri `calendar`. Utan dem är skannervyerna oförändrade (testat i kod, inte i webbläsaren).
- Skiljer sig från skissen: datumraden visar "Lägg till bäst före" (befintlig text).
- Inte provat: spara en vara, näringsrutan, många eller långa platsnamn. Nya testerna är inte provade att falla vid fel ordning. Ingen separat validator körd.

## 🔄 Ny design "Platsflikar", steg 4: Lager (2026-12-26, mergat till main och deployat a7658f5)
tsc grönt, vitest 120 filer/1232 tester. Provat i webbläsaren i 375 px (Lager, Skafferi, sökning). Validatorns fynd: två rättade (antalet i flikens namn för skärmläsare, trång sökrad).
- Varurad med datumkolumn, platsflikar med antal (`PlaceTabs`), ny rubrik med sök på Lager och platssidan.
- Kvar att ta ställning till: egen plats 2 (rosa) och omdöpta platser får samma grå färg (`getPlaceLook` går bara på namnet). Lager visar flikar utan vald flik och har dessutom platsrubriker. Platssidans rubrik har ljus platsfärg (skissen: vit). Ingen svep-"Slut" (appen har inget svep).
- Mindre, inte rättat: tom/fel-vyer i Lager ligger nära skärmkanten, oanvänd `back` på InventoryPage, 2 px mellan nivåsegmenten.
- **Nästa:** steg 6 (steg 5 klart, se ovanför).

## 🔄 Ny design "Platsflikar", steg 1–3 (2026-12-26, gren `feat/redesign-platsflikar`, mergat till main och deployat a7658f5)
Plan: `docs/plans/2026-12-26-redesign-platsflikar.md`. tsc grönt, vitest 117 filer/1209 tester. Inte provat i webbläsaren (steg 11).
- Steg 1: tokens v6 och Archivo. Färger: Kyl `#1557D6`, Frys `#A5E6F5`, Skafferi `#DFA126`, Kryddhylla `#7A4A2B`, Fruktskål `#3F9B4B`, egna platser `#6B7480`.
- Steg 2: `src/lib/placeLook.ts` (test i `placeLook.test.ts`).
- Steg 3: delade komponenter omstylade, fynden från slutgranskningen rättade (ej omgranskade).
- Kvar, mindre: fylld ikon i menyn finns inte (tjockare streck), `.sk-display` 22px (README säger 44), `min-height:44px` slår ut `min-h-14`, etiketter i `NutritionPanel` ser ut som knappar, `.sk-switch` ser ut som grå ruta, oanvänd `color` på Chips, `bundle.css` importerar Nunito.
- Nytt önskemål: gör om alla symboler och illustrationer (de ser AI-genererade ut). Se "Önskemål" i planen, tas i steg 8.
- Steg 4: se stycket ovanför.

## 🔄 Genomtestning med /testa-appen (2026-12-26, committad 99667d3, mergad ae5881a och deployad)
Fixat och provat i webbläsaren (tsc grönt, vitest 111 filer/1171 tester):
- Snabbval: datumtypen "Sista förbrukningsdag" behålls när datumet ändras, rätt etikett. Snabbval: Ångra och Ta bort fungerar.
- Snabbkoll: byter vara när en annan kod skannas, säger till om ett formulär är öppet, rätt datumtyp, föreslår plats.
- Kvitton med knapp visas 8 s. Listan stoppar dubbletter, dubbelklick och namn över 100 tecken. Grundvaror säger till vid dubblett.
- `/skanna` säger till om man skannar före start. Recept säger om allergier/kostfilter är aktiva.

Testat 2026-12-26 efter att Lucas kört 0041–0043 lokalt: Ny vara och Redigera vara sparar rätt (namn, plats, datum, datumtyp).

Ej testat: AI-recept/import/fotoigenkänning, riktig iPhone. (Rättat 2026-12-26: övriga flöden är provade, se nästa stycke.)

### Provade flöden 2026-12-26 (lokalt; A, B och E fixade samma dag, committat 1d8bd31)
Fungerar: flytta måltid (inom veckan och till annan vecka), hela Inventera, bjuda in till hushåll med två konton, Nollställ + Ångra (varorna identiska före/efter), redan hämtade vyer offline.
- **A, allvarligt (✅ fixad, provad i webbläsaren):** Flytta måltid sparar ett halvskrivet årtal (år 0002) när fältet lämnas. Måltiden försvinner ur vyn utan fel. `src/features/mealplan/MoveEntry.tsx`
- **B, allvarligt (✅ fixad i `0044_accept_invite_keep_recipes.sql`, provad i appen lokalt, körd i produktion av Lucas 2026-12-26 enligt Lucas; klienttexterna är committade 1d8bd31, mergade 30db921 och deployade 2026-12-26):** `accept_invite` raderar det gamla hushållet även när det har sparade recept och matsedel, utan varning. Kräver ny migration (Lucas kör). `supabase/migrations/0005_invites.sql`
- **C, medel:** appen startad offline visar "Kunde inte hämta ditt hushåll." och "Ät snart 0", och hämtar sig inte själv när nätet är tillbaka (byt vy eller ladda om).
- **D, medel:** Inköpslistan visar inget besked offline om varken Lager eller Lista öppnats innan nätet försvann.
- **E, medel (✅ fixad, provad i webbläsaren):** inaktiva knappar ser aktiva ut (`.sk-btn` saknar `:disabled`-stil). `src/styles/components.css`
- **Mindre:** inget kvitto efter flytt av måltid, "0.5" i stället för "0,5" i Inventera, viktvaror kan inte rättas där, egen inbjudningskod ger inget besked, medlemmar visas inte på Hushåll, kopieraknappen har lådikon, Nollställ går att trycka med 0 varor, sparfelet ligger kvar när nätet är tillbaka.

Öppet: ska datumfältet spara dagens datum direkt när det öppnas? 0042 och 0043 är körda i produktion av Lucas 2026-12-26, bekräftat med kontrollfråga. (Edge-funktionerna är deployade, `recipes` och `recipe-import` 2026-12-16 20:27, efter senaste kodändringen.) Biblioteksreceptens makrovärden är inte byggda (väntar på Lucas).

## ✅ Snabbval på varukort (byggd, committad och deployad 2026-12-20)
Kugghjul uppe till höger på varje varukort (platssidor och sök) öppnar `QuickActionsSheet`: flytta till plats (direkt, man stannar kvar, kvitto med Ångra), Bäst före, antal/nivå, Ta bort (Ångra), Redigera allt. Löser önskemålet från 2026-12-16 om att flytta varor. Otestat: Ångra och Ta bort i webbläsaren, datumhjul på iPhone.

## ✅ Enklare skanning (byggd 2026-12-20, committad i 3072c9c)
Plan: `docs/plans/2026-12-20-enklare-skanning.md`. Steg 1–7 klara: tsc och vitest gröna (108 filer, 1137 tester). Batchskanningen ("direkt in + Ångra") görs senare.
- Steg 1 `ExpiryPicker`: datumfält `<input type="date">` (aria-label "Bäst före") tomt som standard (hjulet startar på idag), Rensa, inga snabbval. Tomt värde + fokus anropar `onChange(idag)` så förvalet sparas.
- Steg 2–3 `QuickCheckSheet`: enkelt kort (namn, plats-chips, Bäst före, lagerrader som tar bort exemplaret, Ta bort / Lägg in 1 st). Dubbelskanning tar bort bara vid exakt ett exemplar.
- Steg 4: "Lägg på listan" ligger i kvittot bredvid Ångra (`confirm()` har `action`, 8 s). Bäst före är tomt som standard.
- Steg 5 `RecipesPage`: `pantryMode` standard `'all'` (Kopiera prompt använder samma värde).
- Steg 6: tester uppdaterade/nya, hjälpare i `src/test/dateInput.ts`.
- Kontrollerat i webbläsaren (390 px): kortet öppnas via skannersimulatorn, Lägg in sparar 1 st med idag som datum, lagerrad + Ta bort visas. Testdata raderat efteråt.
- Otestat: riktig iPhone (datumhjulet), tryck på lagerrad i webbläsaren, flera exemplar, "Lägg på listan" i webbläsaren (täcks bara av enhetstester), receptsidans läge visuellt.
- Validator (Gemini) kördes inte (headless misslyckas); tsc/vitest kördes manuellt.

### Besvarat av Lucas 2026-12-20
- Bäst före är tomt som standard i skanningskortet (inget datum sparas om man inte väljer). Hjulet startar på idag när man trycker.
- "Lägg på listan" ligger nu i kvittot bredvid Ångra (`confirm()` har `action`, kvittot visas 8 s).
- ScanMergeNotice borttagen från skanningskortet: OK.
- Viktvarutesterna togs bort (mängd finns inte i kortet).

## ⏭️ Nästa omgång: Förbättringar B (steg 1–8, 10, 11 (0037 körd i produktion), 12, 13, 17, 22–26 byggda 2026-12-15; 14–16 också byggda)
Plan: `docs/plans/2026-12-13-forbattringar-b.md`. Godkänd av Lucas 2026-12-13 med föreslagen ordning. Börja med bara steg 1–2 (genomgångarna) i en ny session på Sonnet. Migrationer 0035–0039 körs av Lucas i SQL-editorn. Edge-funktionen `recipes` deployar Lucas.
- [x] 1. G1 Funktionsgenomgång (rapport, inkl. Byt-dialog, kandidatrader, lång Snart slut-lista) 🟩
- [x] 2. G3 Saknas/överflödigt (rapport + beslut) 🟩🟦
- [x] 3. Inköpslistefråga även vid hård radering, bara sista exemplaret 🟨
- [x] 4. QuickCheckSheet väljer exemplaret som går ut först 🟦
- [x] 5. Receptbuggar: healthLevel-filtret, sparade AI-recept tappar ingredients_parsed 🟨
- [x] 6. Varuminne (kategori, plats, mängdtyp per namn), migration 0036 🟦🟪
- [x] 7. Gemensamt inläggningsark: mängd alltid, plats förvald, bäst före valfritt 🟦🟨
- [x] 8. Snabb vara utan streckkod (förslag ur varuminnet) 🟨
- [-] 9. Ersatt av 23–24
- [x] 10. Tre nivåer: Mycket kvar, Under hälften, Behöver påfyllas (ingen migration) 🟨
- [x] 11. Slå ihop Skafferi och Kryddor, migration 0037 (rör produktionsdata) 🟦
- [x] 12. Inventeringsläge per plats 🟦🟨 (byggt av Codex, validerat efter 1 rättningsrunda, ocommittat)
- [x] 13. Basvaror styr Snart slut, topp 5 + fäll ihop, migration 0038 🟦🟪 (byggt av Codex, Copilot-kvoten slut; 0038 körd)
- [x] 14. Gemensam receptvy (AI, bibliotek, sparat) med steg, ingredienser, makron 🟦🟨
- [x] 15. Makron i edge-funktionen recipes (Lucas deployar) 🟪
- [x] 16. Makron för biblioteks- och sparade recept, migration 0039 🟦🟩
- [x] 17. Förenkla enligt G3 (alla förslag godkända 2026-12-13, se docs/reviews/2026-12-innehall.md) (död kod, Fota kvittot, ScanSimulator, dubbla ingångar) 🟩
- [x] 18. G2 Designgenomgång + rubrikvikt + unslop 🟦 (committat c38fb94)
- [x] 22. Kvittens-bock i övre hörnet med Ångra (före 7) 🟦🟨
- [x] 23. Snabb utskanning: en Ta bort-knapp först när varan finns (ersätter 9) 🟨
- [x] 24. Dubbelskanning av samma kod = Ta bort 🟦
- [x] 25. Användningslogg `app_events`, migration 0040 🟦🟨 (0040 körd i produktion 2026-12-14, pushad)
- [x] 26. Användningsvy i Inställningar (när det finns data) 🟨
- [x] 19. (valfri) is_cooked, migration 0035 🟦 (blev 0041, committat 7820493)
- [x] 20. (valfri) Skanningskön: lås mellan flikar + omförsök i kön 🟪 (committat 7820493)
- [x] 21. (valfri) Märken i realtid, recept-id i RecipesPage 🟨 (committat 7820493 och f79013b)

## ✅ Steg 13 byggt och validerat (2026-12-14, committat 2026-12-15 tillsammans med 7–8, 10, 17, 23–26)
Steg 10 (tre nivåer) och 17 (död kod borttagen: QuickAdd, ComingSoonPage, parse) byggda via delegate-impl; hela sviten grön vid commit: 1 069 tester, tsc grönt. 10 och 17 har ingen separat validator/granskning ännu.
Migration `0038_item_memory_staple.sql` körd i produktion av Lucas 2026-12-14. SQL-test `item_memory.sql` grönt mot lokal Postgres 17 (alla migrationer + stubbar för auth/roller; testet är psql-fil och ska inte klistras in i SQL-editorn). Snart slut: bara basvaror (nivå 1, styck ≤1, <25 % av förpackning, 100 g utan förpackning), topp 5 + "Visa fler (n)", basvara-flagga på varukortet (`useItemStaple.ts`). `staples` orörda. 98 tester, tsc grönt, validator godkänd efter 1 rättningsrunda.
Kvar (MINDRE): basvara kan inte avmarkeras för vara som saknas i lagret (inställningsvy?); Snart slut döljs för alla basvaror medan viktvarors produktuppslag pågår; localStorage utan try/catch i ShoppingPage.test.tsx.

## ✅ Steg 7–8 byggda (2026-12-14, committat 5141cab)
`AddSheet` (features/inventory/AddSheet/) används av ItemFormPage, skanning, QuickCheckSheet och inköpslistan; PlusSheet söker i varuminnet. 1 048 tester, tsc grönt. Granskning: validator + codex-reviewer (agy-reviewer ej körd, Gemini-kvoten var slut), 5 VIKTIGA rättade. savedPlace före minne är avsiktligt.
Kvar: ny oberoende granskning (agy-reviewer) efter rättningarna; Ångra-triggerfallet kräver migration 0041 (Lucas kör); dubblerad g/ml-hårdkodning kollad i QuickCheckSheet.

## ✅ Granskning av steg 23–26 åtgärdad (2026-12-14, committat c09c0be)
De 5 VIKTIGA fynden är fixade och validerade (735 tester, tsc grönt): dubbelskanning kräver paus ≥700 ms + synlig produktvy + synkron busy-ref, `data-scan-through` på översta modalen i stället för global räknare, paginering i usage.ts, 90-dagarsfilter för topRemoved, KNOWN_PAGES kompletterad. Rester: RestockPrompt-fallback bara vid 23503, SavedRecipesPage delar på sista " – ", loggning av item_added (shopping, även Direkt) och recipe_opened (sökträff).
Kvar: `inventory_count` loggas först med steg 12. Visning av loggens startdatum i användningsvyn (falska "används inte" första 60 dagarna). Testmocken för BottomSheet saknar aria-modal.
✅ Steg 6 (varuminne) byggt och granskat (2026-12-14, ocommittat). Migration `0036_item_memory.sql` körd av Lucas 2026-12-14. SQL-test (`item_memory.sql`, `date_kind.sql`) och alla 36 migrationer gröna mot lokal Postgres 17. Granskning: agy-reviewer, final-reviewer, validator, inga KRITISKA; rättat: trigger-WHEN (bara ändrade fält), 'other' skriver inte över minnet, blanksteg/NFC i SQL och JS, cache-invalidering, service_role-revoke, plats via placeKindForCategory. Uppskjutet: minnet för varor utan streckkod (ItemFormPage/PutAwayFields) hör till steg 7/8; Ångra-nollställning-kantfall; Map/useMemo i useItemMemory om minnet blir stort; savedPlace före minne. is_staple kommer med steg 13.

## 2026-12-13: Förbättringar A mergad till main
Steg 1–19 i `docs/plans/2026-12-12-forbattringar.md` klara, grenen `feat/forbattringar-a` mergad till `main` och pushad (v.103, Pages-bygget grönt). Migration 0033 och 0034 körda av Lucas i SQL-editorn (db push går inte: remote-historiken har tidsstämpelversioner). SQL-testerna gick igenom i lokal Postgres.
Kvar: Lucas kollar iPad. Ej kontrollerat i webbläsaren: Byt-dialogen, kandidatrader, lång Snart slut-lista. Edge-funktioner ej deployade. Rubrikvikt 700 (designsystemet) vs unslop-råd: öppet beslut.
Kända begränsningar: två flikar kan skriva över skanningskön, omförsök vid produktbyte bara i komponentstate, märken delas inte i realtid, `useBrandSuggestions`-testet ostabilt i full körning, `is_cooked` saknas i schemat (skulle bli 0035), RecipesPage saknar recept-id.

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

## 🎨 Designomgörning (2026-12-10, ocommittad)
Ny look efter inspirationsbilden: tokens v5 (`design-system/tokens.json`, `node scripts/build-tokens.mjs` genererar `tokens.css`), tintade skärmar, linjeikoner (`npm run icons` genererar `iconBodies.ts`), nya illustrationer och hero (utan "Hej", bara datum + iSkafferi). Kontrollerat på 390 och 820 bredd. tsc och build grönt.
Kvar: tourens spotlight hoppar i stället för att glida, `min-h-screen` på LoginPage/RequireAuth/InventoryFrame, svaga ikoner (korv, färs, mejeri/ost), 768/1024 ej kollade. Inget committat.

## 📍 Var vi är nu
**2026-12-26 (platsflikar, efter deploy):** Steg 1–9 är mergade till `main` och deployade (a7658f5). Nästa: steg 10, övriga vyer. Äldre läge:

**2026-12-26 (platsflikar):** Steg 1–7 är committade på `feat/redesign-platsflikar` (inte pushat). Steg 8 (skisser av Hem och Inköpslista) är godkänt. Nästa: steg 9, bygg dem. Äldre läge:

**2026-12-26 (senast):** A, B och E är fixade och provade lokalt, och 0044 är körd i produktion av Lucas. Klientändringarna och retroåtgärderna är committade (1d8bd31), mergade till `main` (30db921) och deployade 2026-12-26. Nästa uppgift: designomgörning med `/app-redesign:app-redesign`.

**2026-12-26:** Förbättringar B (steg 1–26) är byggt, mergat och deployat, och migrationerna 0042/0043 är körda i produktion. Retroåtgärderna (migrationskontroll, typspärr, `db:save`/`db:restore`) är testade, committade (1d8bd31) och mergade till `main` (30db921). Äldre läge:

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
- Snabbskanning + nollställ lagret (2026-12-12, plan godkänd, nivå Kritisk): `docs/plans/2026-12-12-snabbskanning.md`. Snabbpanel i Skanna flera (Oöppnad/Full/¾/½/¼ med tryck eller drag, sedan bäst före Finns/Finns inte, skanningen fortsätter) och "Nollställ lagret" i Inställningar (RPC `reset_inventory` med kopia i `inventory_resets` 30 dagar, Ångra, JSON-nedladdning, products fylls på). Ändring 2026-12-12 (före bygget): kön får en rad per fysisk vara (eget id, uppslag delat per streckkod, bara senaste Oöppnad-rad räknas upp, "Hittade" grupperat per produkt, gammal sparad kö migreras); ingen migration behövs för det. Inget byggt än. Nästa: steg 0 (branch `feat/snabbskanning`) och steg 1 (migration 0027, skrivs men körs inte utan OK), i en ny Sonnet-session.
  - 2026-12-12 bygget startat på `feat/snabbskanning`: steg 0–1 klara. `0027_inventory_reset.sql` SKRIVEN, EJ KÖRD (tabell `inventory_resets`, RPC `reset_inventory`/`restore_inventory_reset`, plus ny `add_scanned_items_v2` utan kontrollen "place+barcode bara en gång", som annars hade stoppat en post per rad; planen hade fel om det). Steg 2 (kön) körs av Copilot.
  - 2026-12-12 steg 2–5 klara (ocommittat): kön per exemplar (Copilot), `QuickEntryPanel` + grupperad Hittade (Copilot), Nollställ lagret i Inställningar (`resetApi.ts`, `ResetInventoryDialog.tsx`; Copilot), tester av Codex (Gemini-krediterna slut). Buggen Codex hittade (saknad standardplats gav `placeId` null → "Skafferiplatsen saknas") rättad i `effectiveDetails`. Nästa: steg 6 granskning, sedan stopp före 0027.
- Snabbskanning steg 6 (2026-12-12): validator och agy-reviewer föll bort (Gemini-krediter slut), tsc och 583 tester gröna. Codex-granskning: 1 KRITISK + 5 VIKTIGA rättade (0027 bygger kopian av DELETE ... RETURNING, Ångra tar med kopians created_at, utgångna kopior filtreras, piltangenter flyttar bara fokus, aktiv rad låst under drag, lager hämtas om vid konflikt). Ej rättat: opaginerad hämtning över radgräns (serverns antalskontroll skyddar). 0027 ej körd. Nästa: OK från Lucas, sedan kör 0027 och webbtest.
- Snabbskanning steg 7–8 (2026-12-12): 0027 körd i produktion med Lucas OK. Webbtest 1024 och 390 px klart (skanning, samma kod, nollställning med JSON, Ångra, pekytor ≥48×56, ingen sidled overflow). Unslop: `nth-child(6)`-hacken ersatt av `allowNone={false}` på `ExpiryPicker`, Finns/Finns inte använder `Button`. Testvarorna Nutella raderade ur lagret. tsc rent, 583 tester gröna. Ej testat: vara tillagd för hand med streckkod utan products-rad, fingerdrag, piltangenter i webbläsaren. Ocommittat, ej pushat.
- Skanna flera (2026-12-12, plan godkänd, nivå Kritisk): `docs/plans/2026-12-12-skanna-flera.md`, branch `feat/hid-skanner`, ocommittat. Klart: steg 0 skannerguide (`docs/skanner/README.md`, JRHC BT/2.4G-manual V3.1), steg 1 Tab som slutstecken och `BARCODE_MAX_GAP_MS` (bufferttester gröna), steg 2 plusmeny (`PlusSheet.tsx`, tsc grön, ej testad i webbläsaren), steg 3 migration `0026_scan_details.sql` skriven (`products.default_place_id` och RPC `add_scanned_items_v2`). **Ej körd: väntar på Lucas OK, körs i SQL Editor.** Nästa: steg 4–5 (batchkö och ScanBatchPage med detaljer per rad).
  - Steg 4–7 klara 2026-12-12 (ocommittat): detaljer per rad i batchkön (`scanDetails.ts`, `ScanEntrySheet.tsx`, "Fyll i"), v2-anrop med reserv till gamla RPC:n (bara antal utan datum, annars felet "Databasen behöver uppdateras…"), `CameraCapture` med fram/bak-byte, plats- och kategorichips i rädda-formuläret, `rememberPlacement` från ItemFormPage och rädda-formuläret. `PutAwayFields` har nu valfria `qtyLabels`. tsc grön, 520 vitest gröna. Webbläsaren (375 och 1024): plusmenyn → /skanna, Enter, Tab och två koder i följd, Fyll i → "Kyl · 3 st · bäst före 19 dec.", felet före migrationen, rädda → chips, kameran blockerad i panelen → reserv visas. Kamerabytet är inte provat på riktig telefon. Pågår: steg 8 (tester, Codex), sedan steg 9 (granskning, unslop). **0026 fortfarande EJ KÖRD.**
  - Steg 8–9 klara 2026-12-12 (ocommittat): Codex skrev testerna (563 vitest gröna, tsc app 0, build 0). Validator OK. agy-reviewer hoppades över (Gemini-krediterna slut). Codex-granskningen gav 0 kritiska och 7 viktiga fynd, alla rättade: idempotens före validering i 0026, trigger som kräver att `default_place_id` hör till produktens hushåll, products-uppdateringar i en egen loop sorterad på streckkod (mot deadlock), sammanslagen rad får ny kategori, reserv till gamla RPC:n bara när antal = skanningar, ItemFormPage läser platser via ref, vikt 0 kan inte sparas, CameraCapture skapar ingen URL efter unmount. Unslop-audit: lätt slop, inget ändrat. Kvar: prova "Lägg till alla" och kamerabytet på telefon, commit/PR.
  - 2026-12-12: **0026 körd** (efter OK) med `npx supabase@latest db query --remote --yes -f supabase/migrations/0026_scan_details.sql --agent no` (en fil, inte db push). Verifierat: kolumnen `products.default_place_id`, `add_scanned_items_v2`, triggern `products_check_default_place`, execute för authenticated men inte anon.
  - 2026-12-12 skannerfel på iPhone (BT-HID): siffrorna kom med upp till ~400 ms mellanrum, så de blev kortkommandon och appen bytte flik. Rättat (ocommittat): `BARCODE_MAX_GAP_MS` 150, pekskärm (`navigator.maxTouchPoints > 0`, alltså även iPad) får 1000 ms och inga sifferkortkommandon (Lucas beslut: av även på iPad; `shortcuts`-val i `barcodeBuffer`/`useBarcodeInput`). 565 vitest och tsc gröna. Provat på iPhone: 6 koder kom in hela (högst 233 ms mellan tecknen) och appen stannade på /skanna. Den tillfälliga loggen är borttagen och ngrok och servern "mobil" är stoppade. Committat (0521b20) och mergat till `main` (56cffa0) 2026-12-12; manualen och `supabase/.temp` ligger i .gitignore (publikt repo). Kvar: prova på iPaden.
- HID-skanner, produktcache och batchläge (2026-12-11, plan godkänd, inget byggt): `docs/plans/2026-12-11-hid-skanner.md`. Nivå Kritisk, steg 0–6. Beslut: `products` per hushåll, foto-AI delar receptkvoten, "Lägg till alla" räknar upp befintlig rad. Nästa: steg 0 (committa bundle.js, branch `feat/hid-skanner`) och steg 1 i en ny Sonnet-session.
  - Uppdatering 2026-12-11: steg 0, 1 och 2 klara och committade på `feat/hid-skanner`. Steg 1: migration `0023_products.sql` (SKRIVEN, EJ KÖRD mot Supabase), `src/features/products/`, inkopplad i ItemFormPage/ShoppingPage/NutritionPanel. Steg 2: `barcodeBuffer`, `useBarcodeInput`, `dispatchShortcut`, `BarcodeInputProvider`, `ScanSimulator`. 479 vitest och tsc gröna, validerat utan kritiska fynd. Känt: en skanning sväljs tyst utan mottagare tills steg 3 kopplar in `onFallbackScan`. Nästa: steg 3 (batchläge `/skanna` + snabbkoll). Kritisk granskning (agy-reviewer + codex-reviewer/final-reviewer) återstår till slutet; Gemini-krediterna var slut vid steg 1.
  - Steg 3 klart 2026-12-11: `src/features/scan/` (batchQueue, scanSound, ScanBatchPage `/skanna`, QuickCheckSheet, choosePlace, api), migration `0024_add_scanned_items.sql` med `scan_batches` (SKRIVEN, EJ KÖRD). 512 vitest och tsc gröna, validerat. Ej provat i webbläsare (1024 px, Wake Lock). Kända mindre risker: `−1` i snabbkoll kan träffa annan rad, StrictMode-uppslag. Nästa: steg 4 (`product-vision` + `ProductRescueForm`).
  - Steg 4 klart 2026-12-11 (committat): `supabase/functions/product-vision/` (SKRIVEN, EJ DEPLOYAD), `ProductRescueForm`, rädda-flöde i batch/snabbkoll. 520 vitest + 19 Deno gröna, validerat utan kritiska fynd. AI-värden med basis 100 ml/okänd eller låg konfidens sparas som `suspect`. Steg 5: hjälptext om skärmtangentbord i ScanBatchPage (fält är redan ≥16 px). Nästa: slutkörning (npm test, build), Kritisk granskning, webbläsarkoll; Lucas beslutar om migrationer 0023/0024 och deploy.
  - Slutgranskning klar 2026-12-11 (inga kritiska fynd; fixat: brand max 80, avvisa ai/manual med ingredientsKnown vid återställning). `product-vision` har egen kvot (migration 0025, 30/dag). Alla steg 0–5 committade på `feat/hid-skanner` (senast 39a8ff4). 520 vitest, tsc, build och 19 Deno gröna.
  - 2026-12-12: Supabase CLI via `npx supabase@latest --agent no` (brew misslyckas, CLT för gamla; CLI går annars in i JSON-läge i Claude-miljön). Inloggad och länkad till `skafferiappen` (ref ejgnrevufcjdfsexivmn). OBS: remote-historiken använder tidsstämplar, lokalt 0001–0025, så `db push` får INTE användas (skulle försöka köra allt). Kör 0023–0025 en och en. Inget körs än, väntar på OK.
  - 2026-12-12: migrationerna 0023, 0024 och 0025 körda via SQL Editor (Success). `product-vision` deployad 2026-12-12 (v1, verify_jwt på, ANTHROPIC_API_KEY finns). Skannersimulatorn (dev) täckte "Starta skanning"; flyttad till `bottom-24 right-4` i `ScanSimulator.tsx` (ej committat). Batchläget tar emot kod efter Starta skanning. Kvar: provskanning med foto (modell-ID claude-haiku-5-5, kvot, rädda-flöde), batchtest, PR.
  - **Nästa (imorgon 2026-12-12):** (1) installera Supabase CLI, `supabase login` + `supabase link`; (2) kör migrationerna 0023, 0024, 0025 i ordning (EJ KÖRDA); (3) `supabase functions deploy product-vision` efter 0025 (EJ DEPLOYAD); (4) provskanna okänd vara med foto, verifiera modell-ID `claude-haiku-5-5`; (5) testa batchläge i webbläsare med riktig inloggning (Wake Lock, snabbkoll, rädda-flöde); (6) PR/merge till main.
- Receptbibliotek, fritext-recept och härdning (2026-12-08, ej committat; `recipes` v8 och `recipe-import` v4 deployade, migrationerna 0015–0022 körda 2026-12-09 med 400 recept i `library_recipes`: dinner 180, lunch 60, lunchbox 60, breakfast 40, snack 32, dessert 28). Planen (godkänd 2026-12-08, nivå Kritisk) hade nio steg, och alla är klara i koden:
  1. Research om öppna källor → `docs/research/receptkallor.md` (Wikibooks, Runeberg, Wikidata, Livsmedelsverkets API för näring; licenser är inte verifierade live).
  2. Migration 0015 `library_recipes` (bara select för authenticated, revoke all).
  3. 400 egenskrivna basrecept (Antigravity) i `data/recipes/basrecept/` med README. `scripts/basrecept/` validerar och genererar seed 0017–0022.
  4. `recipe-import` har läget `text` (Haiku, kvot, max_tokens 6000, taggneutralisering, ingen innehållsloggning).
  5. "Skriv eller klistra in" i receptformuläret.
  6. `libraryMatch.ts`, `substitutes.ts` och `allergens.ts` (receptspecifik allergenregel, allergiliknande kost kräver märkning i receptet).
  7. "Vad kan jag laga?" visar träffar från biblioteket och sparade recept först, med Haiku som reserv.
  8. `diets_add`/`diets_remove` med spärr för allergiliknande kost på klient och server, och migration 0016 med triggern `force_created_by` för `meal_plan_entries`.
  9. final-reviewer (fyra omgångar fixar) och efterkontroll. agy-reviewer gick inte att köra eftersom Gemini-krediterna var slut.
  - Gröna grindar: `tsc -b`, 406 vitest (inkl. allergitester över alla 400 recept och ett handskrivet facit), build, Deno `recipes` 59 och `recipe-import` 17.
- Redigerbar "Bekräfta tillagning" (2026-12-08, ej committat): ny `CookConfirmDialog` visar mängd per vara (från `buildUsage`), med Stepper per rad och ta bort-knapp. Dubbletter av samma vara slås ihop. Lagret ändras först vid Bekräfta (`cookRecipe(usage)` → `apply_usage`). Finns även i Sparade recept ("Jag lagade det här", ingredienser matchas mot lagret via `buildSavedUsage`). Gröna grindar: `tsc -b`, 313 vitest, build. Kvar: testa i webbläsaren.
- Recept, redskap och matsedel (2026-12-08, ej committat; plan: 1) receptbuggen 502 (loggning och fix i `recipes`), 2) fler redskap (TOOL_WORDS + Inställningar), 3) "Allt jag har hemma", 4) profilen som förval i receptfliken med tillfälliga val (allergier kan bara läggas till), 5) migration 0014 `meal_plan_entries`, 6) sidan `/matsedel` (vecka, valfria måltider, saknas → inköpslista), 7) tester.): `recipes` v6 deployad (loggning, max_tokens 1400/recept 3000–8000, timeout 100 s, salvageRecipes, tolerantare schema, use_all, `mergeProfile`, fler redskapsord med egen matchare). Migration 0014 `meal_plan_entries` körd. Klientdelen (`/matsedel`, "Allt jag har hemma", `ProfileOverrideEditor`, "Lägg i matsedeln", fler redskap i Inställningar) är live först efter commit och push. Gröna grindar: Deno 56, `tsc -b`, 298 vitest, build. Granskad av validator, agy-reviewer och final-reviewer, och KRITISK/VIKTIG är åtgärdade. Kvar: Lucas provar "Vad kan jag laga?" så att loggen bekräftar orsaken till 502, och mobiltest.
- Fokusfixar efter granskning av tangentbordsnavigering (2026-12-08, `fix/focus-review`, mergad till `main` och pushad, plus fokusring i menyraden 33a7176): aktiv `main` vid sidbyten (`useIsPresent` + `inert`), gemensam `focus.ts` (`isTabbable`, `getTopModal`, `isInert`) så att Tab inte läcker ur modaler, pilnavigering släpper sidscroll, menyfokus på `m` i stället för `⌘M` (engångsmigrering), `Stepper` utan `spinbutton`. `jsdom` tillagt för DOM-tester. Gröna grindar: `tsc -b`, 282 vitest, `build`. Gemini-granskad, VIKTIG åtgärdad. Kvar: testa med tangentbord.
- Pilnavigering, `⌘M`-meny & pilstyrd/skrivbar Stepper (2026-12-08, `feat/arrow-navigation`, mergad till `main`): 2D-pilnavigering (`spatialNav.ts`) över kort/länkar/formulärfält (inkl. `↑`/`↓` ut ur enradiga textfält och i bottenark), `Space` aktiverar även länkar/kort, `⌘M`/`Ctrl+M` fokuserar menyraden (`BottomNav`) med pilnavigering och `Esc` tillbaka, samt `Stepper` (antal/mängd/portioner) med både `←`/`→` och direkt sifferinmatning. Gröna grindar: `tsc -b`, 246 vitest, `build`. Kvar: testa på iPad/dator med tangentbord.
- Tangentbordsnavigering + kommandopalett (2026-12-08, `feat/keyboard-navigation`, mergad till `main`): global `:focus-visible`-ring, skip-länk + sidfokus, piltangenter + roving `tabIndex` i `Choice`, gemensam `useFocusTrap` i alla modaler/bottenark/skanner, anpassningsbara kortkommandon i Inställningar (`localStorage` per enhet med konfliktflytt & återställning), kommandopalett (`⌘K`/`Ctrl+K`) för åtgärder, platser och varor i lagret. Gröna grindar: `tsc -b`, 231 vitest, `build`. Kvar: testa i webbläsare/iPad med tangentbord.
- iPad 7-anpassning (2026-12-08, PR #8 mergad till `main`): responsiv layout, ≥ 48 px tryckytor, 720p kamera-tak, PWA-meta, genvägar och matlagningsläge + Wake Lock. Kvar: testa på iPad 7 i stående/liggande läge och hemskärms-PWA.
- v3+v4 (2026-12-01, PR #5 och #6 mergade, live på GitHub Pages, ej mobiltestat): designsystem v3/v4, TanStack Query, skeletons, rörelse (motion.ts), tillbaka-pil, HeroScene (tid på dygnet + årstid, ljus text på natten), Guide-rundtur (första gången, frågetecknet på Hem, "Visa guiden" i Inställningar; sedd sparas i localStorage per enhet), nya ikoner (96) och illustrationer. Meny: Hem, Lager, plus, Lista, Recept (Inställningar nås via länk på Hem). Gemini-granskad (tre smala körningar), KRITISK/VIKTIG åtgärdade. tsc, vitest 187 och build gröna. Videotest från mobil visade inga trasiga övergångar. Kvar: mobiltesta bottenark/övergångar/guide, bekräfta `fryst`→`snowflake`, ev. flytta guide-sedd till databasen (migration), `pt-20` om "Skriv ut lager" känns luftig.

## ⏭️ Nästa
**Aktuellt 2026-12-26 (gäller före listan nedanför, som är äldre):**
0. Designomgörning av appen med `/app-redesign:app-redesign` (ny session, önskemål från Lucas 2026-12-26). Riktningar och skiss först, ingen kod före Lucas OK. Punkt 4 (receptsidan) hör ihop med den.
   - 2026-12-26: Lucas valde riktning C "Platsflikar" och godkände receptskissen. Byggplan: `docs/plans/2026-12-26-redesign-platsflikar.md`. Ingen designkod är skriven.
   - ✅ Steg 0: filerna committade (1d8bd31) på `fix/hushall-och-matsedel`. Designen byggs på `feat/redesign-platsflikar`, som utgår från `main` (30db921) och inte är pushad.
   - Steg 1–3: tokens och typsnitt, platsfärg på ett ställe, delade komponenter.
   - Steg 4–7: Lager, Ny vara, Recept (data för färgraden, sedan utseendet).
   - ✅ Steg 1–4 byggda och committade (a6d7a43, inte pushat). Steg 5–7 byggda och committade (3bc6215, inte pushat). Steg 8 godkänt 2026-12-26. Nästa: steg 9.
   - ✅ Steg 9 byggt och deployat 2026-12-26 (a7658f5), tillsammans med steg 1–7. Steg 13:s deploy är alltså gjord före steg 10–12. Nästa: steg 10.
   - Steg 8–10: skiss av Hem och Inköpslista (Lucas OK), bygg dem, sedan övriga vyer.
   - Steg 11–13: genomgång av funktionslistan, granskning, merge och deploy (Lucas granskar).
   - Väntar på Lucas: färger för Kryddhylla, Fruktskål och egna platser (förslag i planen).
1. (✅ klart 2026-12-26) Testa det som inte är testat, lokalt i webbläsaren: flytta måltid, hela Inventera, bjuda in till hushåll, Nollställ lagret + Ångra, helt offline. Kvar därifrån: C, D och de mindre fynden (väntar på Lucas OK).
2. Lucas beslutar: datumfältet (spara dagens datum direkt när det öppnas?) och makrovärden för biblioteksrecepten.
3. Lucas provar på riktig iPhone: datumhjulet, och märken i realtid mellan två enheter.
4. Receptsidans utseende och receptkvalitet (önskemål 2026-12-16): fråga Lucas vad som är dåligt, skiss och OK först.

- **Receptbiblioteket:** migrationerna 0015–0022 är körda och `recipes` v8 och `recipe-import` v4 är deployade (2026-12-09, verify_jwt på, deployad kod identisk med lokal). Committat (d88a86f), mergat till `main` (f031832) och pushat. Kvar: läsa loggen för `recipes` efter nästa receptfråga.
- Läs loggen för `recipes` (output_tokens, stop_reason) efter nästa receptfråga och bedöm Haikus kvalitet.
- Bestäm om osäkra allergenkällor ska spärras: mörk choklad (mjölk), falafel (gluten, sesam), majonnäs (senap), ketchup, chilisåser, kryddmixer, bakpulver. Sparade recept saknar nyttighetsnivå och döljs när en nivå är vald.
00. Inställningar/redskap: fler redskap att välja (t.ex. spis, riskokare, sous vide). Sök fram en bra lista på webben när vi bygger det (inte gjort än), lägg i TOOL_WORDS (server) och redskapsvalet i Inställningar.
00. Mobiltesta Inställningar (allergi, kost, redskap), skannern med preferenser, bäst före-tips, datumväljaren och utskrift. Tips: om appen visar gammal version, stäng den helt och öppna två gånger (PWA-cache).
0. Mobiltesta inköpsförslagen (se Klart) och de små fixarna från WIP-commiten, committa sedan
1. Testa PWA-installation (appen live på https://luckepucke6.github.io/kylskapet/)
2. Testa att gå med via kod med ett riktigt andra konto
3. Mobiltest av nattens arbete enligt listan överst (receptsidan, butikssök, inköpslistan, import från länk/foto)
4. Fler tester av `recipe-import` mot riktiga sidor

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
- Erbjudanden från svenska butiker. Undersökt 2026-12-03 (Gemini-underlag, ej manuellt verifierat mot källorna):
  - Inget gratis officiellt API från ICA, Coop, Willys, Hemköp, City Gross eller Lidl. Deras interna API:er bryter mot villkoren (risk för spärr/blockering) – avråds.
  - **Primat** (primat.nu, REST, API-nyckel): ca 2 800 butiker, kampanjer, medlemspriser och EAN. Ca 249 kr/mån exkl. moms (ej verifierat), 24 h gratis test. Bästa legala alternativet. Kolla villkor för hobbyanvändning före köp. Anropa via Edge Function med nyckel som hemlighet.
  - Tjek/eReklamblad: kräver B2B-avtal. Kassalapp: bara norska butiker. Matpriskollen och Prisjakt: ej användbara. Matspar och Öppna data: ej verifierade.
  - Utan budget: ingen legal automatisk källa. Alternativ är manuell inmatning eller foto av reklamblad via AI.
  - Matchning mot lagret: EAN från Primat mot `barcode`. Reklamblad saknar ofta EAN (kandidatlista i stället för exakt träff).
  - Att göra vid start: testa Primat 24 h, läs villkoren. Uppdatera `~/.config/agy-ask/models` (research-modellen gemini-3.8-flash-high finns inte längre).
- **Öppna datakällor (senare, Lucas önskemål 2026-12-09):**
  - Livsmedelsverkets livsmedelsdatabas (CC BY 4.0): öppet REST-API utan nyckel med näringsvärden för svenska livsmedel. Inga recept, men näringsinfo per ingrediens. Mest intressant för appen. API: https://dataportal.livsmedelsverket.se/livsmedel/swagger/index.html
  - Open Food Facts (ODbL): öppen produktdatabas med streckkoder, ingredienser och allergener, passar skannern. ODbL kräver att ändringar i databasen delas vidare.
  - Wikidata (CC0): strukturerad data om rätter och ingredienser, helt fri att använda.
  - Wikibooks kokbok, sv/en (CC BY-SA 4.0): riktiga recept, men bearbetningar måste delas under samma licens, så de passar dåligt i den egna databasen.
  - Projekt Runeberg (public domain): gamla svenska kokböcker, fria men med ålderdomligt språk och gamla mått.

### Lucas egna uppgifter
- Sätta egen kostnadsgräns hos Anthropic

## ⚠️ Öppna frågor
- Lucas sätter själv en kostnadsgräns hos Anthropic
- Ingen kvittosida finns i appen (behöver kollas om den ska byggas)
- Nivåindikatorn har 36 px tryckyta på smala skärmar (avvägning, kan återställas till 44 px)

## 📓 Logg
- 2026-12-26 – Platsflikar steg 8: Hem och Inköpslista ritade i Subframe och godkända av Lucas, med fyrkantiga platssymboler. PROGRESS och planen är ocommittade.
- 2026-12-26 – Provade flytta måltid, Inventera, inbjudan, Nollställ + Ångra och offline lokalt. Två allvarliga fynd (A och B), inget fixat än. Lokala databasen återställd.
- 2026-12-26 – A, B och E fixade (Codex), nya tester (Sonnet), ocommittat. 0044 är inte körd i produktion. Kvar: C, D och mindre fynd.
- 2026-12-26 – Beslut av Lucas: bara måltider från och med idag (svensk tid) spärrar byte av hushåll, äldre raderas med hushållet. 0044 ändrad och testad isolerat.
- 2026-12-26 – B provad i appen med två lokala konton: recept och dagens måltid spärrar, gårdagens måltid spärrar inte och bytet fungerar. Databasen återställd, testkontot borttaget.
- 2026-12-26 – Granskning (Gemini) av A, B och E: inga kritiska fynd. Fynd i B: varor märkta som basvara (`item_memory.is_staple`) spärrar inte byte av hushåll, fast texten säger att basvaror gör det; 0044 kollar bara `staples`. Åtgärdat efter Lucas OK: texterna säger nu grundvaror (listan som spärrar) och att märkningen Basvara inte följer med; 0044 oförändrad. Mindre: halvt tömt datumfält i Flytta måltid förblir tomt när man lämnar det.
- 2026-12-26 – Lucas körde 0044 i produktion (SQL-editorn). Startprompt skriven för designomgörningen i ny session.
- 2026-12-20 – Grill-me på enklare skanning, datumhjul och receptstandard. Plan i `docs/plans/2026-12-20-enklare-skanning.md` godkänd av Lucas. Ingen kod ändrad, ej committat.
- 2026-12-12 – Radifyllningen är mergad till main och pushad. Unslop-fixar (stegare 48x56, kortare etiketter, fieldset utan överflöde). Bäst före går nu tillbaka till 2020: migration 0028 (`current_date - 3650`) körd i produktion via `db query -f` med Lucas OK, plus klientkontroll av datum och vikt före sparning och fler år i ExpiryPicker. Versionsetikett "v.N" uppe till höger (antal commits vid bygget, `fetch-depth: 0` i Pages-workflowen), commit 573bde9, v.78. Gren `feat/inline-radifyllning` finns kvar.
- 2026-12-12 – Byggde radifyllning i Skanna flera (gren `feat/inline-radifyllning`, plan i `docs/plans/2026-12-12-inline-radifyllning.md`): nivå/antal/vikt och bäst före direkt på varje rad i Hittade och Okända, "Fler val" öppnar arket. Copilot skrev koden, Codex testerna. tsc rent, 597 tester gröna, testat i webbläsaren på 800 och 390 px. Ej committat, ingen migration.
- 2026-12-12 – Planerade snabb nivå och bäst före vid skanning samt nollställning av lagret (`docs/plans/2026-12-12-snabbskanning.md`). Ändrade sedan kön till en rad per fysisk vara. Inget byggt.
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
- 2026-12-03 – Automatiska tester gröna (tsc, 187 vitest, build, Deno 34 recipes + 16 recipe-import). Researchade butikserbjudanden, se Parkerat.
- 2026-12-01 – Önskemål inlagda: tillbaka-pil på undersidor, smooth-pass (TanStack Query, skeletons, inga hopp, motion, reduced-motion).
- 2026-12-08 – Slutgranskning av tangentbordsnavigeringen gav VIKTIG 1–5; fixade på `fix/focus-review` plus 5 fynd från Gemini-granskningen. Ej fixat: avgående modal under exit-animation, MINDRE-fynd (Stepper-hjälptext med pilglyfer, samlad `getActiveMain`).
- 2026-12-08 – Receptbuggen (502 efter ~22 s, inget fel i loggen, troligen kapat svar eller för strikt schema) åtgärdad, och loggning är tillagd för att bekräfta orsaken. `recipes` v6 deployad och migration 0014 körd. Final-reviewer godkände. Timeouten höjdes till 100 s och "lugn" räknas inte längre som ugn.
- 2026-12-08 – Receptmodellen bytt från Sonnet 5.5 till Haiku 5.5 (ca 0,03–0,05 kr/fråga mot 0,50–0,90 kr) och `recipes` v7 deployad. Matsedels-reglaget tillagt. Ej committat. Kvar: läsa loggen (output_tokens, stop_reason) efter Lucas nästa receptfråga och bedöma kvaliteten.
- 2026-12-08 – Redigerbar "Bekräfta tillagning" byggd (Copilot: dialog + api, Gemini: 7 tester). Validatorn hittade dubbletter av item_id (dubbel sänkning) – fixat genom att slå ihop rader per vara. Ej committat.
- 2026-12-08 – "Jag lagade det här" tillagd i Sparade recept med samma dialog (Copilot), plus tester för `buildSavedUsage` (Gemini). Basvaror dras inte. Ej committat.
- 2026-12-08 – Matsedel, redigerbar Bekräfta tillagning och receptfixar committade (a6d9fa7) på `feat/matsedel-recept`, mergade till `main` (89a398a) och pushade.
- 2026-12-08 – Byggde receptbiblioteket (400 egna recept), fritext-recept och matchning mot lagret med utbyten och allergispärr. Slutgranskningen hittade allergenluckor (pasta, bröd, ost, soja, Quorn). De är fixade och har tester över alla recept. Inget är applicerat, deployat eller committat.
- 2026-12-09 – Receptbiblioteket ute: migrationerna 0015–0022 körda (400 recept, seeden via SQL Editor), `recipes` v8 och `recipe-import` v4 deployade. Committat (d88a86f), mergat till `main` (f031832) och pushat.
- 2026-12-26 – Platsflikar steg 9 byggt (Codex, tester av Sonnet), committat, pushat och deployat (a7658f5) på Lucas begäran. Publicerade sidan svarar men är inte genomklickad.
- 2026-12-26 – Redesign steg 10 (övriga vyer) och kraftiga matikoner byggda, tsc och 1258 tester gröna, inget committat.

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

- 2026-12-12: Fotoflödet i ProductRescueForm fixat (FileList tömdes av value='' före läsning; nu Array.from först). Provat med riktig bild: product-vision fungerar. Ej committat. Kvar: verifiera kvoträkning, batch-test (Wake Lock, snabbkoll), PR.
- 2026-12-12: Kvot räknas (rad i product_vision_usage), rescue-flöde + Lägg till alla OK. Kvar: snabbkoll/Wake Lock-test, PR.
- 2026-12-12: Batch /skanna och snabbkoll provade OK i desktop. Wake Lock ej verifierad (visas bara på mobil/HTTPS). Kvar: PR (väntar på Lucas OK att committa).

## Förbättringar, leverans A (gren feat/forbattringar-a, plan docs/plans/2026-12-12-forbattringar.md, ej committat)
- 2026-12-12: Steg 0 klart (kö-backup vid oläsbar kö, version > 2 räknas som oläsbar). Steg 1 klart (Datum passerat på Hem och platskort). Steg 3 klart (en rad per skanning, MAX_BATCH_ROWS 200 med varning från 180). 319 tester gröna, tsc OK. Kvar i A: steg 4 (tre senaste), steg 9 (sök), sedan helsvit, bygge, webbläsarkontroll 390/1024, unslop och codex-reviewer på steg 0 och 3.
- 2026-12-12: Steg 4 klart (gemensam kölista ScanQueueList, tre senaste, Senast, Visa alla, N behöver fyllas i). 626 tester gröna, tsc OK. Ej kontrollerat i webbläsare ännu. Kvar i A: steg 9 (sök), helsvit, bygge, webbläsare 390/1024, unslop, codex-reviewer.
- 2026-12-12: Steg 9 klart (sök i lager och plats, filterInventoryItems med NFC-normalisering, InventorySearch). Kvar i A: webbläsarkontroll 390/1024, unslop, codex-reviewer på steg 0 och 3.

- Leverans A, webbläsarkontroll klar (390 och 1024 px): sök i Lager (en rensaknapp, träffantal), skanningskö (tre senaste, Senast, Visa alla, N behöver fyllas i). Hela sviten 647/647 och bygget OK. Kvar: unslop-audit, codex-reviewer på steg 0 och 3. Inget committat.

- Leverans A, granskningsfynd 1-4 åtgärdade (codex-reviewer): råvärdesskydd vid misslyckad backup (protectRaw, inget autospar över originalet), delvis avvisade detaljer behålls och säkras, okända radfält bevaras, dubblett-id får nytt id med backup (båda format). Singularformer i kölistan. Hela sviten 653/653, bygget OK. Kvar: fynd 5-8 (mindre), commit efter Lucas OK.

- Leverans A, fynd 5-8 åtgärdade (2026-12-12): Fler val inaktiverad vid väntande uppslag, sparfel separat från loadError, dold sammanfattning skiljer allergi/övrig varning/osäker kontroll, gräns 1000 skanningar (MAX_BATCH_SCANS) i reducern med tydlig text. Hela sviten 661/661, build OK. Kvar: webbläsarkontroll 390/1024, unslop-audit, commit efter Lucas OK. Nästa: leverans B, steg 5.
- Leverans B, steg 5 klart (2026-12-12): `placeSuggestion.ts` (sparat val, katalog, namnregler, reservvärde; reserv och namnregel visas som "Föreslaget"), `choosePlace`/`scanDetails` använder den, manuella val skrivs aldrig över. Tester av annan agent, ett riktigt fel (origin 'none' utan plats) rättat. Hela sviten 679/679. Kvar för B: steg 6-8, webbläsarkontroll, unslop. Inget committat.
- Leverans B, steg 6 klart (2026-12-12): fast icke-modal snabbpanel (mängd först, plats/kategori, valfritt bäst före, Klar/Fyll i senare), väntelista för skanningar under sparande, "Lägg till N klara" (max 1000 skanningar/200 rader), låst försök med requestId/RPC-version/innehåll, 30 s timeout, lagringsfel stoppar sändning, ingen tyst standardmängd. codex-reviewer: fynd 2-7 åtgärdade; fynd 1 (två flikar skriver över kön) kvarstår som känd begränsning. Hela sviten 702/702, tsc OK. Kvar för B: steg 7-8, build, webbläsarkontroll 390/1024, unslop. Inget committat.
- Leverans B, steg 7 klart (2026-12-12): "Fyll i själv" vid okänd kod/fel, "Ändra namn" i kön (hela produkten till olåsta rader), "Använd även nästa gång" i lagerredigering, ScanMergeNotice, saveOffProduct läser tillbaka vid konflikt, hushållskontroll vid återställd träff. codex-reviewer: 6 av 8 fynd åtgärdade; kvar som kända begränsningar: två flikar (1) och icke-beständigt omförsök för produktändring (6). Hela sviten 735/735. Kvar för B: steg 8, build, webbläsare 390/1024, unslop. Inget committat.
- Leverans B, steg 8 klart (2026-12-12): märkesförslag (brandSuggestions, useBrandSuggestions, brands från OFF, manuellt märke vinner). codex-reviewer: 2 viktiga åtgärdade (bara redigerade fält skrivs, märkesbyte ersätter gammal sökterm) plus NFC, kodpunktslängd, paginering i test. Hela sviten 767/767, tsc och build OK. Kvar för B: webbläsarkontroll 390/1024, unslop-audit. Inget committat.
- Leverans B webbläsarkontroll (2026-12-12): /skanna vid 390 och 1024 px med skannersimulatorn. Skanning, rad och snabbpanel fungerar, inga nya konsolfel (äldre `scanPausedMessage`-fel var från en mellanliggande redigering). Iakttagelser: snabbpanelen tar ca två tredjedelar av höjden så raden ovanför skyms, "Starta skanning" bryts över två rader, "0 rader väntar" ligger nära kanten. Kvar: unslop-audit A och B.
- Unslop-fixar A/B (2026-12-12, ocommittat): fynd 1-6 åtgärdade av codex-implementer (kompaktare snabbpanel, startknapp utan radbrytning, font-medium, px-6, underline utan important). tsc OK, scan-tester 194/194. Webbläsare 390 px: knappen bryts inte längre, panelen ca 45 % av höjden (förut ca 65 %). Raden bakom panelen skymmer fortfarande delvis. Kvar: 1024 px ej omkontrollerad, fynd 7 (simulatorn i produktion) ej kontrollerad.
- Steg 10 (2026-12-12): 0029_date_kind.sql och supabase/tests/date_kind.sql skrivna, INTE körda eller committade. codex-reviewer slut till 23:20, final-reviewer (Sonnet) godkände utan KRITISKA fynd. Öppet: (1) ska märkning nollas när äldre klient byter datum utan date_kind? (2) testet saknar medlemskap, ej inloggad, datumgränser, v1 med datum, samtidighet (manuellt). Väntar på Lucas OK för migrationen.
- Väntar på Codex (kvot tillbaka 23:20, 2026-12-12) för att fixa 0029: nolla date_kind vid datumbyte utan märkning, nullif på tom sträng, komplettera testfilen (medlem, ej inloggad, datumgränser, v1 med datum, ON_ERROR_STOP). 0029 är inte körd. Därefter C steg 11-14 (0030 kräver eget OK).

- 0029 körd mot produktion 2026-12-12 (kolumn items.date_kind och trigger items_check_date_kind bekräftade). Testfilen supabase/tests/date_kind.sql är ej körd. Ej committat.

- Steg 11 klart och committat (9a59a5f, ced993d). 0030 körd mot produktion 2026-12-13 (RPC update_item_with_date_kind finns). supabase/tests/date_kind.sql ej körd. Nästa: steg 12 (regeltabell), 12b, 13, 14, D. Instabilt test: useBrandSuggestions (byte av hushåll).

- Steg 2 (iPad v.78-bilder, 2026-12-13): fynd Lager-korten (nivåkontroll 176 px täckte namnet, pill överlappade text) åtgärdade: `.sk-item` bryter nivåkontrollen till egen rad på smal skärm, namn bryts säkert; "1 dagar" i datumförslag rättat. Kontroll 390 och 820 px OK. Kvar: lång chip-lista i inköpslistan, receptvalen, bottennav som täcker innehåll (steg 19). Nästa: steg 12.

- Steg 12 klart (2026-12-13, klientdelen): `src/lib/dateRules.ts` (assessDate, svensk kalenderdag) kopplad till DateStatusPill, ItemCard, EatSoonCard, HomePage, ItemList, receptfiltret och sparade recept. 42 nya tester. codex-reviewer: 6 klientfynd åtgärdade. KVAR till 12b (receptservern): fynd 1 filtrera lagret på servern före AI, fynd 2 datumkontroll i samma transaktion som avdraget (apply_usage), fynd 6 svensk kalenderdag i supabase/functions/recipes/logic.ts. useBrandSuggestions-testet är fortsatt instabilt vid full körning. iPad-kontroll av steg 12 ej gjord.
- Steg 12b klart (2026-12-13): receptservern filtrerar lagret med dateRules före AI och läser om det efter anropet; migration 0031 (apply_usage avvisar passerad use_by och rå kyckling/kött med okänd märkning, svensk dag) körd mot produktion och verifierad (funktionen innehåller Europe/Stockholm, EXECUTE finns). Edge-funktionen `recipes` är INTE deployad än. supabase/tests/apply_usage_guard.sql ej körd. Deno 82 tester godkända. Nästa: deploy recipes, steg 13 (0032), 14, D.
- Steg 13 klart (2026-12-13): migration 0032 (cooked_at, chilled_at, reminder_on på items, skrivtrigger, offsetkrav i RPC:erna, summering bara vid identiska tider) körd mot produktion, 3 kolumner verifierade. validateItemTimes i src/lib/dateRules.ts, 23 nya tester, codex-reviewer: 2 viktiga och 3 mindre fynd åtgärdade (ingen andra omgång). supabase/tests/item_times.sql ej körd. Edge-funktionen recipes fortfarande ej deployad (nekades av auto-läget, Lucas får köra `npx supabase functions deploy recipes --project-ref ejgnrevufcjdfsexivmn`). Nästa: steg 14 (UI utan streckkod, tid i kylen).
- recipes deployad till produktion av Lucas 2026-12-13 (svarstest ej gjort, iPad-kontroll av receptförslag kvar).
- Steg 14 klart (2026-12-13, ej webbläsar-/iPad-kontrollerat): "Lägg till utan streckkod" i plusmenyn och /skanna, val Vanlig vara/Tillagad mat, ålder, kyltid och påminnelse var för sig, kylråd bara för kokt pasta och potatismos (källa Livsmedelsverket, kontrollerad 2026-12-13, villkor 2 h och ca 4 grader), övriga mattyper manuellt val. codex-reviewer: 3 viktiga + 3 mindre åtgärdade. Full vitest 885/885, tsc rent. KÄND BEGRÄNSNING: schemat saknar is_cooked, så "Tillagad mat" som val kan inte sparas när posten öppnas utan tidsfält; kräver migration (förslag 0033) om det ska lösas. Nästa: D (steg 15-18), steg 19.
- Steg 15 klart (2026-12-13, kontrollerat i webbläsaren, ej iPad): knappen "Receptval" öppnar ett ark med måltid, portioner, antal idéer, nyttighet, saknade ingredienser, valda varor och tillfälliga profilval; "Använd"/"Avbryt"; sammanfattning på sidan. tsc rent, recipes-tester 146/146. Nästa: steg 16.
- Steg 16 klart (2026-12-13, kontrollerat i webbläsaren, ej iPad): "Vad är du sugen på?" ovanför resultaten (fritext + förslag), söker titel/taggar/ingredienser i bibliotek och Mina recept, Har hemma/Saknas/Kan bytas per rätt, "Inga recept hittades" skilt från "Fler ingredienser saknas än du valt" med Visa fler, ingen automatisk AI. Ny cravingSearch.ts + CravingSearchPanel.tsx. tsc rent, recipes-tester 167/167. Nästa: steg 17.
- Steg 17 klart (2026-12-13): pantryCandidates.ts (ordning datum/minst kvar/matchkvalitet, form, grundvaror utan id), samma förslag för sparat och genererat recept (buildSavedUsage/matchIngredients), AI-id bekräftas bara mot föreslagen kandidat. validator-fynd 1-2, 4-7 åtgärdade; fynd 3 (kandidatinfo i bekräftelsen) flyttat till steg 18. 182 recipes-tester gröna, tsc rent, ej iPad-kontrollerat. Nästa: steg 18 (KRITISK).
- Steg 18 klart (2026-12-13): valt lager-id genom buildUsageOptions till cookRecipe, Byt i CookConfirmDialog, omläsning med updated_at-kontroll (StaleUsageError/InsufficientUsageError), ingen RPC-migration. Codex-granskning: fynd 1-4 åtgärdade (item_id-förval, oläsbart antal blockerar, decimaler i Stepper via opt-in, Byt stängs). 249 tester gröna, tsc rent. Kvar: samtidighetsrisk mellan omläsning och apply_usage (atomisk kontroll kräver migration, ej gjord), validator/agy-reviewer-rapporter ej mottagna, ej iPad-kontrollerat.
- Steg 18 rättningsrunda 2 (2026-12-13): validator/agy-fynd åtgärdade: enhetsvitlista för antal, enhetslöst tal ger ange själv, passerat datum utan typ stoppar avdrag, tydliga felmeddelanden (server-felkod+status = oförändrat, annars oklart), refresh efter varje misslyckat avdrag, item_id-förval via pantryCandidates. Kvar: atomisk kontroll i apply_usage kräver migration (väntar Lucas godkännande), MINDRE agy-fynd ej gjorda.
- Migration 0033 (2026-12-13): apply_usage fick opt-in expected_updated_at (40001) och strict (22003), körd mot remote som enskild fil, verifierad via pg_get_functiondef. cookRecipe skickar båda. SQL-testet supabase/tests/apply_usage_strict.sql är skrivet men INTE körd. 969 tester gröna, tsc rent. Samtidighetsrisken är därmed stängd.
- Steg 19 (2026-12-13): tsc rent, full vitest 85 filer / 955 tester gröna. Webbläsare 390/768/1024 px på /recept och startsidan: ingen horisontell scroll, bottennav täcker inget innehåll. Ej sett: lång chip-lista Snart slut (ingen data), Byt-dialogen och kandidatrader (kräver recept), receptval-arket, riktig iPad. unslop-audit ej körd, fynd ska visas för Lucas före åtgärd.
- Steg 18: mindre fynd efter granskning rättade (decimalavrundning, behållen mängd vid byte, unika aria-labels, key på dialog, blandade enheter, sortering av förpackningar som behöver bedömas) med tester.

## ✅ Steg 12 byggt och validerat (2026-12-15, committat cc93805)
Inventeringsläge på `/inventera` (`features/inventory/Inventory/`, knapp "Inventera" på Hem). Plats → en vara i taget (först ut först) → Stämmer / nivå / antal / Finns inte (inköpslistefråga vid sista exemplaret) → sammanfattning. `track('inventory_count')` per klar plats, ingen migration. Byggt av Codex, validator godkände efter 1 rättningsrunda: 137 tester, tsc grönt. Ingen separat granskning (nivå Mellan).
Kvar (MINDRE): `/inventera` saknas i KNOWN_PAGES i `settings/usage.ts`; kvarliggande actionError kan synas över sammanfattningen om kön töms via bakgrundsuppdatering.

## ✅ Steg 11 byggt och validerat (2026-12-15, committat cc93805)
- Migration `0037_merge_spice_into_pantry.sql` (KÖRD i produktion 2026-12-16, verifierad: inga spice-platser, places_no_spice finns, alla hushåll har Skafferi, create_household uppdaterad). Testad lokalt mot Postgres 17 (`supabase/tests/merge_spice_into_pantry.sql` OK, idempotent). Lucas kör den själv i SQL-editorn efter backup; psql-testet körs aldrig i editorn.
- Klienten tål att 0037 inte körts (döljer tomma spice-platser, mappar Kryddor→Skafferi). Export, backup och ångra använder hela platslistan. Kör 0037 före eller samtidigt med deploy.
- Granskad: validator, agy-reviewer, codex-reviewer, omvalidering GODKÄND (390 tester, tsc grönt).
- MINDRE kvar: SettingsPage saknar eget test, felmeddelande saknas när placesQuery/staplesError stänger av Nollställ, ItemFormPage/PutAwayFields mappar inte spice→pantry före 0037, `/inventera` saknas i KNOWN_PAGES.

## ✅ Steg 14–16 byggda (2026-12-16, committat 9a147bb)
- 14: `src/features/recipes/RecipeView/` (types, adapters, RecipeView) inkopplad i RecipesPage, SavedRecipesPage, LibraryHits. Biblioteksrecept kan lagas utan att sparas (knapp "Matlagningsläge").
- 15: makron per portion (`RecipeMacros`, `macros.ts`) i edge-funktionen `recipes` (ogiltiga makron släpper receptet igenom som null). **Lucas deployar `recipes` och `recipe-import`.**
- 16: migration `0039_recipe_macros.sql` (SKRIVEN, KÖRD 2026-12-16 och verifierad av Lucas; `macros jsonb` + CHECK på saved_recipes och library_recipes), `supabase/tests/recipe_macros.sql` (aldrig körd), `recipe-import` ber om makron. Koden läser kolumnen `macros`: 0039 är körd, klienten och edge-funktionerna `recipes` och `recipe-import` kan deployas.
- Granskning: final-reviewer (Gemini var nere) hittade 2 VIKTIGA (makron ej kopplade) + 5 MINDRE, alla rättade. 246 vitest, 18 Deno (import), 23 Deno (recipes), tsc gröna. Rättningen är inte omgranskad.
- Kvar: psql-test av 0039, webbläsarkontroll av RecipeView, biblioteksvärden för makron saknas (alla null tills de skapas), CravingSearchPanel får inga makron.

- 2026-12-16 steg 18 delsteg 1: designgenomgång klar, `docs/reviews/2026-12-design.md`. Nästa: beslut om rubrikvikt, unslop-audit.

- 2026-12-16 steg 18: rubrikvikt 700 beslutad och genomförd (8+4 rubriker), `Button variant=danger`, hårdkodade font-weight/font-size mot tokens, CommandPalette-etikett i meningsfall. Ocommittat. Uppskjutet: RestockPrompt/CookConfirmDialog via BottomSheet (kräver locked-prop + onEscape), QuickLevelPicker via Choice (kräver Choice-utökning). Orörda: font-size 11/13/15/18/19/22/25px, radier 4/6/7px, px-avstånd.

- 2026-12-16 steg 18: RestockPrompt via BottomSheet med ny locked-prop (busy-spärr). z-index: BottomSheet z-30, tidigare dialog z-40, kontrollera i webbläsaren om frågan visas över annat ark. 1 109 tester gröna, ocommittat.

- 2026-12-16 webbläsarkontroll (lokal dev): RestockPrompt visas som bottenark, Nej stänger, ingen z-index-krock (nästlad inuti QuickCheckSheet saknar transform i vila). Ej testat: Ja-flödet, locked under busy, animation vid öppning. Lokal Supabase kördes med `-x logflare,vector,studio,...` (analytics-containrar ohälsosamma).
- 2026-12-16: Webbläsarkontroll RestockPrompt klar: Ja lägger varan på listan, Escape ignoreras medan busy (locked), sheet stänger efter klart. Ej testat: stapling i QuickCheckSheet (kräver online-streckkod), öppningsanimation.
- 2026-12-16: index.css synkad mot tokens.css (on-ink-faint, scrim, tint, place-*-on, shadow-pop/sheet/knob). Validator: steg 1–4 OK.
- 2026-12-16: Steg 19 klart (migration 0041_item_is_cooked.sql, EJ körd, Lucas kör i SQL-editorn; ItemFormPage/types/test). Steg 20 klart (batchQueue rev-lås + recheckHousehold bevaras). Codex/Copilot-motorerna föll (headless command-permission), Sonnet tog över. Steg 21: realtid kräver migration (alter publication supabase_realtime add table products) + Supabase-kanal; RecipesPage saknar recept-id i datamodellen (key=JSON.stringify). Väntar på beslut.
- 2026-12-16: Steg 21 (del 2) klart: klientgenererat clientId på recept i RecipesPage (clientId.ts). Realtid för märken EJ gjort (kräver migration publication supabase_realtime + kanal). Validator steg 19–20 OK.
- 2026-12-16: Migration 0041 körd av Lucas i SQL-editorn, fungerar.
- 2026-12-16: Realtid för märken (0042 + kanal i products/api.ts), /inventera i KNOWN_PAGES, makron för biblioteksrecept och i CravingSearchPanel, migration 0043_item_memory_undo.sql + supabase/tests/item_memory_undo.sql (Ångra-triggerfallet). Validator OK (tsc rent, 1 117 tester). 0042 och 0043 EJ körda, Lucas kör i SQL-editorn i ordning. 0043 testet ej körs mot lokal db än. Inget committat.
- 2026-12-16: Önskemål (Lucas, ej planerat): gör det enklare att flytta en vara mellan kyl, frys och skafferi, eftersom varor ibland läggs på fel plats. Att skissa och godkänna innan arbete.
- 2026-12-16: Önskemål (Lucas, ej planerat): receptsidan behöver en genomgång. Missnöjd med både utseendet och receptens kvalitet. Behöver skiss och OK först; fråga vad som är dåligt med recepten (förslagen, biblioteket, importerade?).
- 2026-12-16: Receptläge "Kopiera prompt" (standard) eller "Vad kan jag laga?" i Inställningar (localStorage, src/lib/recipeMode.ts). Ny promptExport.ts bygger vanlig-text-prompt med val, lager (utgång först), grundvaror, profil och svarsinstruktioner. Validator OK (tsc rent, 1 127 tester), webbläsarkontroll OK. Committat fa45bcc. Själva receptkvaliteten (modell/prompt i edge-funktionen) och receptsidans utseende kvarstår.
- 2026-12-16: Knapp "Kopiera och öppna Gemini" (kopierar, öppnar gemini.google.com/app i ny flik bara om kopieringen lyckades). tsc rent, 259 recepttester gröna. Ej provad i webbläsaren (lokala Supabase låg nere). Committat och pushat be84f52.
- 2026-12-20: Retro efter Enklare skanning + snabbval. Åtgärder: tsc direkt efter refaktor, Docker-start, simulatorn för streckkoder, `window.__confirmMs` för att prova Ångra, deployrad överst. Önskemålet om att flytta varor är byggt (snabbval).
- 2026-12-26: Retro efter genomtestningen. Byggt: migrationskontroll före `npm run dev`, typspärr så att `updateItem` inte kan ändra datum utan datumtyp (använd `updateItemDate`), `db:save`/`db:restore`, och skillsen `new`/`progress` jämför nu med `git log`. Äldre "ocommittat" längre upp i filen är historik, `git log` gäller.
- 2026-12-26: Sessionsbyte. Statusrader för steg 6–8, 11–12, 14–16 och 18–26 stämda mot git, aktuell Nästa-lista inlagd.
- 2026-12-26: Designomgörning: tre riktningar ritade i Subframe, C "Platsflikar" vald, provad på Ny vara och Recept. Byggplan skriven. Färgraden i recept behöver ingen ny datahämtning, `matchPantry` returnerar redan varan med `place_id`. Ingen appkod ändrad, inget committat.
- 2026-12-26: Rättningarna och retroåtgärderna committade (1d8bd31) på `fix/hushall-och-matsedel`, designgrenen skapad. `tsc -b` och 1196 tester gröna. Inget pushat eller deployat.
- 2026-12-26: `fix/hushall-och-matsedel` mergad till `main` (30db921), pushad och deployad via GitHub Pages. Nästa: steg 1–3 i designplanen på `feat/redesign-platsflikar`, i ny session.

## Logg
- 2026-12-26: retro på platsflikar steg 1–3, alla fyra genomförda: Gemini får text i stället för att köra kommandon, `tsc -b` i gemensamma reglerna, kontrasttest `src/lib/placeContrast.test.ts` (ocommittat), inga testloggar i repot. Dotfiles pushade (a667412).
- 2026-12-26 – Platsflikar steg 4 (Lager) byggt och validerat, committat. Kugghjulet bröt till egen rad i 375 px och rättades efter test i webbläsaren.
- 2026-12-26 – Steg 1–4 committade (a6d7a43). Ny session tar steg 5.
- 2026-12-26 – Platsflikar steg 5 byggt (Codex, tester Gemini), ocommittat.
