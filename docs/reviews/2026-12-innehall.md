# Saknas / överflödigt 2026-12-13 (G3)

Underlag: kodläsning och grep (Gemini 429, kredit slut). Fil:rad från kartläggningen, kontrollerad mot importer. Lucas beslutar kolumnen Förslag.

| # | Punkt | Var | Förslag |
|---|-------|-----|---------|
| 1 | ComingSoonPage, ingen importör | inventory/pages/ComingSoonPage.tsx:4-11 | **Ta bort** |
| 2 | inventory/components/QuickAdd.tsx, ingen importör | inventory/components/QuickAdd.tsx:5 | **Ta bort** |
| 3 | parse.ts (parseQuickAdd), bara importerad av sitt test | inventory/parse.ts:3,:17 + parse.test.ts | **Ta bort** båda (död efter 2) |
| 4 | components/QuickAdd, bara i Gallery (dev) | components/QuickAdd/, routes/Gallery.tsx:10,:99 | **Behåll** tills G2; ta bort om Gallery går |
| 5 | ScanSimulator i prod-bygget, gatad av `DEV` eller `?scandev=1` | App.tsx:5,:210; ScanSimulator.tsx:15 | **Ta bort `?scandev=1`**, gata bara på DEV (så syns den aldrig för inloggade i prod). Behåll i dev |
| 6 | Kortet "Fota kvittot": leder till /lista, kvittoskanning finns ej | HomePage.tsx:255-261 | **Ta bort** (eller peka på /skanna med ny text) |
| 7 | Många inläggningsvägar: plusknapp/PlusSheet, /vara/ny, /skanna, global HID-skanner, listskanning, PlacePage, kommandopalett | BottomNav, PlusSheet, ItemFormPage, ScanBatchPage, QuickCheckSheet | **Slå ihop** till gemensamt ark (steg 7); ingångarna får finnas, flödet ett |
| 8 | Två skrivvägar till items med olika regler: direkt insert och RPC add_scanned_items_v2 | inventory/api.ts:74, scan/api.ts:72 | **Slå ihop** bakom ett gränssnitt vid steg 7 |
| 9 | ProductRescueForm i två flöden | QuickCheckSheet.tsx:160, ScanBatchPage.tsx:648 | **Behåll** (delad komponent), bekräfta att regler är lika |
| 10 | Två kamerakomponenter (BarcodeScanner, CameraCapture) | components/ | **Utred** (ej jämförda i detalj); slå ihop om överlapp |
| 11 | Tre datakällor för närbesläktat: items, staples ("Alltid hemma"), shopping_items; varuminne (steg 6) överlappar staples | inventory/api.ts:121, shopping/api.ts:39 | **Slå ihop** staples in i varuminnet (steg 13), beslut behövs |
| 12 | Skafferi och Kryddor som två platser | placeSuggestion, PlaceCard | **Slå ihop** (steg 11, redan beslutat) |
| 13 | Gallery dev-only | routes/Gallery.tsx | **Behåll** i dev |
| 14 | Matsedel saknas i bottennav och kommandopalett (nås via Recept) | BottomNav.tsx:15-18, commandPalette.ts:31-41 | **Lägg till** i paletten; nav behåll som den är |
| 15 | "Skanna flera" saknas i kommandopaletten | commandPalette.ts | **Lägg till** |
| 16 | Biblioteksrecept kan inte lagas utan att sparas | LibraryHits.tsx | **Lucka**, steg 14 |
| 17 | Makron saknas överallt | recipes | **Lucka**, steg 15-16 |
| 18 | Kvarstående kända: två flikar skriver över skanningskön, omförsök bara i state, märken ej realtid, recept-id, is_cooked | PROGRESS.md | Valfria steg 19-21 |

Ej verifierat: om Gallery/QuickAdd hamnar i prod-bundlen (tree-shaking); BottomNav.tsx:36,:44 onAdd direkt.

## Beslut (Lucas, 2026-12-13)
Alla förslag i tabellen godkända som skrivna (rad 1–18). Genomförs i steg 17 (död kod, Fota kvittot, ScanSimulator, dubbla ingångar), steg 7 (gemensamt ark, skrivvägar), steg 11 och 13 (Skafferi+Kryddor, staples). Rad 10 (kamerakomponenter) utreds först. Inget är ändrat ännu.
