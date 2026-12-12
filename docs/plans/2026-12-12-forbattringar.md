# TL;DR

Rätta datumfelet först och gör sedan skanningen till ett flöde där tre rader syns, den senaste markeras och den pågående inmatningen ligger kvar. Låt varutypen styra påminnelser, skilj förpackningens märkning från tid i kyl och föreslå rätt förpackning i recept. Granska varje del på iPad och vänta med databasändringar tills Lucas godkänt respektive fil.

```text
HID / kamera → produktuppslag eller Fyll i själv → snabbval → hushållets kö → batch-RPC ┐
Plus → utan streckkod → vanlig vara eller tillagad mat ────────────────────────────────┤
                                                                                     ↓
Hushållets produkter → namn, märken, plats och kategori                            Lager
                                                        ┌────────────────────────────┼──────────────┐
                                                        ↓                            ↓              ↓
                                              Hem och datumstatus            Sök i alla/en plats   Recept
                                                                                                    ↓
                                                                         Förpackningsval → bekräftat avdrag
```

| # | Vad | Filer | Storlek (liten/mellan/stor) | Beroende av | Migration? | Tester |
|---|---|---|---|---|---|---|
| 1 | Rätta datumräkning | I/pages/HomePage.tsx, C/PlaceCard, C/EatSoonCard, C/DateStatusPill, L/dates.ts | liten | – | Nej | Kalender, kort och lista |
| 2 | iPad-genomgång och gemensam layout | App.tsx, I/components/InventoryFrame.tsx, C/BottomNav, styles/components.css | mellan | – | Nej | Rotation, fokus, skärmbilder |
| 3 | KRITISK Separera förpackningar | S/batchQueue.ts, S/ScanBatchPage.tsx, S/api.ts | liten | – | Nej | Dubbletter, återläsning |
| 4 | Visa tre senaste | S/ScanBatchPage.tsx | liten | 3 | Nej | Ordning, visa alla, dolda fel |
| 5 | Automatiska förslag | I/openfoodfacts.ts, S/choosePlace.ts, S/scanDetails.ts, I/pages/ItemFormPage.tsx | mellan | – | Nej | Havregryn, egna val |
| 6 | KRITISK Ett snabbval | S/QuickEntryPanel.tsx, S/RowInlineEditor.tsx, S/ScanEntrySheet.tsx, S/ScanBatchPage.tsx, S/batchQueue.ts | mellan | 4, 5 | Nej | HID, datum, sparande |
| 7 | KRITISK Fyll i själv och rätta namn | S/ProductRescueForm.tsx, S/ScanBatchPage.tsx, P/api.ts, I/pages/ItemFormPage.tsx | mellan | 6 | Nej | Namn, behörighet |
| 8 | KRITISK Märkesförslag | P/api.ts, P/lookup.ts, I/openfoodfacts.ts, S/ProductRescueForm.tsx, L/queryKeys.ts | liten | 7 | Nej | Prefix, hushåll |
| 9 | Sök i lagret | I/pages/InventoryPage.tsx, I/pages/PlacePage.tsx, I/components/ItemList.tsx | liten | – | Nej | Sökord, avgränsning |
| 10 | KRITISK Datummärkning i lagret | M/0029_item_date_kind.sql, supabase/tests/rls.sql | mellan | – | Ja, separat OK | SQL, äldre kö, återställning |
| 11 | KRITISK Ange märkning | I/types.ts, I/pages/ItemFormPage.tsx, S/batchQueue.ts, S/api.ts, S/QuickEntryPanel.tsx, C/Choice/ExpiryPicker.tsx, shopping/PutAwayPanel.tsx, I/exportInventory.ts | mellan | 6, 10 | Nej | Hela skrivflödet |
| 12 | KRITISK Anpassa varningar | I/expiryPolicy.ts (ny), I/pages/HomePage.tsx, C/ItemCard, C/DateStatusPill, C/PlaceCard, C/EatSoonCard, R/ | mellan | 1, 11 | Nej | Regeltabell, recept |
| 12b | KRITISK Receptserverns datumurval | supabase/functions/recipes/ | liten | 10, 12 | Nej, separat driftsättning | Deno, datumgränser |
| 13 | KRITISK Tid i kyl | M/0030_prepared_food.sql, supabase/tests/rls.sql | liten | 10 | Ja, separat OK | SQL, gamla kopior |
| 14 | KRITISK Utan kod och matrester | I/components/InventoryFrame.tsx, I/pages/ItemFormPage.tsx, I/types.ts, I/expiryTips.ts, I/exportInventory.ts, C/ItemCard | mellan | 12, 13 | Nej | Tid, flytt, export |
| 15 | Samla receptval | R/RecipesPage.tsx, R/ProfileOverrideEditor.tsx, C/Choice | liten | – | Nej | Val och återgång |
| 16 | Sugen på pasta | R/RecipesPage.tsx, R/libraryMatch.ts, R/LibraryHits.tsx, R/pantryMatch.ts, R/useLibraryRecipes.ts | mellan | 12, 15 | Nej | Träffar och saknat |
| 17 | Föreslå förpackning | shopping/match.ts, R/pantryMatch.ts, R/usage.ts, R/SavedRecipesPage.tsx, R/RecipesPage.tsx | mellan | 12 | Nej | Rangordning |
| 18 | KRITISK Välj och dra av | R/CookConfirmDialog.tsx, R/usage.ts, R/api.ts, R/RecipesPage.tsx, R/SavedRecipesPage.tsx | mellan | 17 | Nej | Rätt lager-id, avbryt |
| 19 | iPad-kontroll av alla flöden | App.tsx, styles/components.css och berörda vyer | liten per vy | 2 och levererade steg | Nej | PWA, Safari, mobil |

## Överlämning till Claude Code · iSkafferi · 12 december 2026

Sökvägar utgår från `src/`. I, S, P, R och shopping ligger i `features/` och betyder inventory, scan, products, recipes respektive shopping. C är components, L är lib. M står för `supabase/migrations/` från projektroten. Kontrollera nästa lediga nummer före implementation. Tabellen anger huvudfiler. Lägg respektive test bredvid befintliga tester.

### Leveransregler för varje steg

- En avgränsad ändring per steg. En annan utvecklare eller separat testagent än den som implementerar skriver testerna utifrån kriterierna. Kör berörda tester, sedan `npm test` och `npm run build`. Dokumentera testresultat, iPad-kontroll och kvarvarande avvikelser. GitHub Pages publicerar från main. Ingen commit, push, merge, migrering eller separat driftsättning utan Lucas OK.
- **KRITISK** omfattar också lokal köstruktur, hushållsdata och avdrag. Validera sparade värden i klient och databas. Kontrollera befintliga databasvillkor vid ändrade skrivvägar. Om något saknas, bryt ut det i ett eget godkänt additivt migrationssteg före aktivering. Testa SQL i isolerad testmiljö med två hushåll, medlem, utomstående och anonym. Använd aldrig vardagslagret för testdata eller nollställning.
- **Migrationsgrind för både 10 och 13 var för sig.** Visa fil, effekt, tester och återgång för Lucas. Invänta uttryckligt OK för målmiljön före körning av en enda fil med `supabase db query`. Aldrig `supabase db push` eftersom historiken skiljer sig. Ändra inga gamla filer. Verifiera före klientaktivering. Vid fel, pausa nya skrivningar, behåll data och rätta framåt i ny godkänd fil.
- Följ designsystem v5 och befintliga sk-klasser, tokens, linjeikoner, Button, Chips, BottomSheet och ExpiryPicker. Inga nya färger, typsnitt eller avstånd. Svenska texter utan utropstecken och inga emoji som ikoner. Minst 48 × 56 px faktisk tryckyta även runt små ikoner. Markera med text även när färg används. Kontrollera tangentbord, VoiceOver och reducerad rörelse.
- Prioriteringen är ett förslag. Befintliga planer om HID, snabbskanning och radifyllning beskriver bakgrunden. Här ersätts beslutet om dubbel datumfråga och tidig sammanslagning.

### Fyra tilläggskrav som ingår i leveransen

Följande krav ingår i respektive steg. Bocka av dem först när både automatiska tester och iPad-kontrollen är genomförda i testmiljön.

- [ ] **Steg 3 · Separata förpackningar.** Skanna samma kod två gånger medan första datumvalet är öppet. Ange olika datum. Kontrollera efter omladdning och sparande att varje förpackning har kvar rätt datum och mängd.
- [ ] **Steg 4 · Genväg till ofärdiga varor.** Lämna två av tio rader ofärdiga utanför de tre senaste. Tryck på ”2 behöver fyllas i”. Kontrollera att rätt rad öppnas, att räknaren sjunker till ett och att genvägen försvinner först när båda är klara.
- [ ] **Steg 6 · Skydd vid nätavbrott.** Bryt nätet under sparandet, öppna appen igen och återanslut. Kontrollera att samma sparförsök kan slutföras utan dubbla lagerposter eller extra antal och att ofärdiga rader finns kvar. Simulera även ett förlorat svar efter lyckad databasskrivning i det automatiska testet.
- [ ] **Steg 18 · Kontroll före receptavdrag.** Välj 30 g ur en förpackning med 40 g. Ändra mängden till 10 g på en annan enhet före bekräftelse. Kontrollera att avdraget stoppas, att aktuell mängd visas och att användaren kan byta förpackning eller ändra avdraget. Testa också att förpackningen tagits bort.

## 1. Visa rätt datum på Hem

**Mål och ändring.** Båda filtren i HomePage godtar högst tre dagar utan nedre gräns. Gårdagen räknas därför med trots att dates.ts redan skiljer passerat från snart. Använd samma lokala kalenderdag, expiryStatus och tillgängliga lagerposter i kort och detalj. Uppdatera vid dygnsskifte och när PWA:n blir synlig igen.

**A, rekommenderas:** Visa separata antal för ”Datum passerat” och ”Går ut snart” på platskortet. **B:** Visa ett gemensamt antal under ”Se datum” med två grupper efter tryck. A förklarar skillnaden direkt. Lägg aldrig passerat under ”Ät snart”.

**Klart när** två gårdagsposter ger två passerade och noll snart. Idag till och med dag tre är snart. Dag fyra, tomma varor och saknade datum bidrar inte. Steg 12 begränsar sedan vilka som ska lyftas.

**Test:** Frys tiden runt midnatt och sommartidsbyte. Jämför hemkort, plats och enskild rad. **iPad:** Lägg två testvaror i Kyl med gårdagens datum och öppna platsen från Hem.

## 2. Ta iPad-bilder före layoutändringar

**Mål och ändring.** När implementationen börjar, be Lucas om skärmbilder från installerad PWA i stående och liggande läge, särskilt Hem, lång kö med snabbpanel, öppet tangentbord, Lager och Recept. Be om modell, visningsläge och vad som ser fel ut. Dölj hushållsuppgifter. Komplettera med egna reproduktioner. PROGRESS.md nämner kontroll vid 390 och 820 men luckor vid 768 och 1024.

**A, rekommenderas:** Behåll navigationen och justera befintlig innehållsbredd, radbrytning, säkerhetsmarginaler och plats för bottenmenyn. **B:** Två spalter på bred skärm för lista och detaljer. Välj B endast när bilder visar konkret nytta och läsordningen fungerar. Begränsa första ändringen till gemensamma fel.

**Klart när** fokus, sista raden och huvudknappen går att nå även med tangentbord. **Test:** Jämför före och efter vid 390, 768, 820 och 1024 CSS-px, med lång text och delad skärm. **iPad:** Rotera mitt i ett varuformulär och stäng tangentbordet. Inmatning och position finns kvar.

## 3. KRITISK · Behåll en rad per skanning

**Mål och ändring.** batchQueue räknar nu upp en tidigare antalsrad redan under datumvalet eller efteråt. Två paket kan få samma datum av misstag. Skapa ett eget rad-id per ny fysisk skanning, dela bara produktuppslag per kod. Bevara gamla summerade rader precis som de är. Tillåt fortsatt manuell ändring av antal.

**A, rekommenderas:** Låt databasen summera kompatibla antalsrader när kön sparas. **B:** Fråga ”Samma datum?” vid varje upprepning. A stör inte skannerns minnesläge. V2 i 0028 jämför hushåll, plats, kod, antalstyp och datum inklusive tomt datum. Nivå och vikt hålls separata.

**Klart när** två paket kan ha olika datum och den faktiska skanningshistoriken bevaras. **Test:** Samma kod tre gånger, växlande koder, äldre köformat, 200 rader och 1 000 skanningar. Visa gränsen innan fler rader kan göra kön omöjlig att spara. **iPad:** Skanna två likadana paket, ange olika datum och kontrollera två lagerposter.

## 4. Tre senaste med tillgång till hela kön

**Mål och ändring.** Bygg en gemensam lista över alla radstatusar i omvänd skanningsordning. Visa högst tre från och med fjärde raden. Märk översta med ”Senast”. Ett sent uppslag får aldrig flytta en rad. Visa antal skanningar och antal rader separat när de skiljer sig.

**A, rekommenderas:** ”Visa alla (10)” fäller ut listan på plats och ”Visa tre senaste” återgår. **B:** Öppna hela kön i ett ark. A låter HID fortsätta och bevarar sammanhanget. Visa alltid ”2 behöver fyllas i” med genväg till första berörda raden. Sammanfatta även dolda allergiträffar utan att ändra allergireglerna.

**Klart när** bara presentationen begränsas. Redigering, borttagning och sparande omfattar rätt rad-id i hela kön. Utökad vy stannar öppen vid ny skanning. **Test:** 0, 1, 3, 4, 10 och 11 rader, okänd och väntande kod, omvänd svarsordning och borttagning. **iPad:** Skanna tio, öppna och rätta första, fäll ihop, skanna en elfte och kontrollera 11, 10, 9.

## 5. Förifyll plats och kategori

**Mål och ändring.** Samla reglerna som nu finns i Open Food Facts, choosePlace och formuläret. Prioritera manuellt val på raden, hushållets sparade val, tydliga produkttaggar och sist försiktiga svenska namnregler. Havregryn ger Torrvara och Skafferi. Havredryck ska inte träffa samma regel. Kontrollera plats-id mot aktuella platser. Förväxla inte reservvärdet Övrigt med en säker träff.

**A, rekommenderas:** Visa två ändringsbara val direkt med ”Föreslaget” vid gissning. Begär bara det som saknas. **B:** Visa ett gemensamt förslag som måste godkännas. A sparar ett tryck. Respektera avsiktligt valt Övrigt. Om ursprunget är oklart, be om bekräftelse. Låt 0028 minnas val för befintliga produkter och verifiera att manuella produkter sparas före batchen.

**Klart när** en okänd vara inte automatiskt godkänns som Skafferi bara för att choosePlace har ett reservvärde. **Test:** Havregryn, fryst vara, otydligt namn, borttagen plats, eget val och sent uppslag. **iPad:** Ändra föreslagen plats, spara och skanna igen. Kontrollera även enstaka skanning.

## 6. KRITISK · Ett snabbval från skanning till klar rad

**Mål och ändring.** Öppna befintlig snabbpanel direkt för första lediga rad. Visa kod och väntestatus tills namn finns. Låt mängd komma först med nivå, antal eller g/ml, sedan plats och kategori samt ”Bäst före (valfritt)” med direkt datumväljare och rensa. Ta bort ”Finns” och ”Finns inte”. ”Klar” fungerar utan datum. Erbjud ”Fyll i senare” med synlig återstående uppgift.

**A, rekommenderas:** En fast, icke-modal panel med gemensamt redigeringsinnehåll för ny och tidigare rad. **B:** Expandera en rad i listan. A håller kvar aktivt rad-id även utanför de tre senaste. Visa varans namn och antal väntande. När användaren är klar, gå vidare i skanningsordning. Låt ”Fler val” använda befintligt ark. Undvik två samtidiga redigerare och behåll ändringar vid rotation.

**Klart när** inkommande koder aldrig skriver över ett val. Skilj ”Senast” från ”Redigeras”. Visa ”Lägg till 8 klara” när två återstår, lämna resten i kön. Behåll ”Lägg till alla” när allt är klart. Skicka bara validerade rader en gång. Markera saknad plats, kategori eller mängd vid fältet. Inget tyst standardantal för en ofärdig rad.

**Test:** Återläs äldre quick-lägen och version 2 per hushåll. Bevara låsta försök med samma requestId, RPC-version och innehåll även efter omladdning. Spärra dubbeltryck och ändringar under oklart svar. Vid lagringsfel, visa att kön inte är säkrad och säkra återförsök innan sändning. Testa nätavbrott före och efter serversvar, okända rader och HID med Enter/Tab. Skilj textinmatning från skanning, visa tydligt när ett textfält pausar HID. **iPad:** Välj halvfullt, skanna fyra till, ange datum på första och hoppa över datum på nästa. Kontrollera återöppnad kö och antal efter sparande.

## 7. KRITISK · Okänd vara och namnändring

**Mål och ändring.** Visa ”Fyll i själv” direkt vid okänd kod eller fel, bredvid ”Försök igen”. Öppna ProductRescueForm i manuellt läge utan foto eller AI. Behåll kod, mängd, plats och datum. Vid avbrott finns raden kvar. Skilj nätfel från saknad katalogträff och undvik att skriva över en befintlig produkt med tomma uppgifter.

**A, rekommenderas:** Visa ”Ändra namn” på kända köposter även efter att formuläret sparats. I lagret öppnar tryck befintlig varuredigering med separat val ”Använd även nästa gång”. **B:** Egen produktadministration. A håller rättningen nära felet.

**Klart när** produktändring uppdaterar hushållets produkt och olåsta köträffar för samma kod, med bevarade individuella detaljer. Lagerredigering ändrar vald post. Förklara att tidigare andra lagerposter behåller namnet. V2 uppdaterar bara antal och kategori vid sammanslagning. Visa därför länk till befintlig lagerpost om namnen skiljer sig. Hantera delvis misslyckad sparning med nytt försök för enbart den osparade delen.

**Test:** Trimning, tomt namn, 100 tecken, avbrutet foto, dubbla koder, sent svar, separata hushåll och bevarad närings- och allergidata. Uppdatera bara avsedda fält och relevanta sökord. **iPad:** Skriv fel, spara, rätta i kön, lägg in, rätta igen i lagret och skanna på nytt.

## 8. KRITISK · Föreslå tidigare märken

**Mål och ändring.** Använd befintligt products.brand. OFF-anropet begär brands men scannedToProduct sätter brand till null. För vidare entydiga märken för nya träffar. Låt manuellt redigerade märken vinna. Ingen gissning från gamla produktnamn eller massändring.

**A, rekommenderas:** Visa högst fem tryckbara förslag under fältet vid två skrivna tecken. **B:** Sökbart separat ark. A låter ”sa” följas av ett tryck på ”Santa Maria”. Fritext är alltid möjlig.

**Klart när** förslagen är unika efter trimning och svensk skiftlägesnormalisering. Läs bara hushållets märken, nyckla cache per hushåll, rensa vid byte och uppdatera efter sparande. **Test:** 80 tecken, tomma värden, olika stavningsläge, nätfel och byte mellan hushåll. **iPad:** Lägg till ett märke och skriv ”SA” på nästa okända produkt. Välj utan att tangentbordet skymmer träffen.

## 9. Sök i allt eller på en plats

**Mål och ändring.** Återanvänd samma sökfält för ”Sök i lagret” och exempelvis ”Sök i Kyl”. Filtrera laddade lagerposter på namn, befintliga söktermer och streckkod före gruppering. Behåll å, ä och ö som egna bokstäver. Sök inom aktuell plats först, även vid lika namn.

**A, rekommenderas:** Synligt fält med rensa och träffantal. **B:** Sökikon som öppnar fältet. A passar återkommande iPad-användning.

**Klart när** tomma grupper försvinner under sökning, inga träffar har egen text och rensa återställer ordinarie lista. Ändringar från resultatet träffar rätt id. **Test:** Två platser, delord, blanksteg, tomt sökord och tillbaka från redigering. **iPad:** Sök basilika globalt och sedan i en plats. Rensa och kontrollera att övriga varor återkommer.

## 10. KRITISK · Migration 0029, endast efter separat OK

**Mål och ändring.** Lägg till ett valfritt fält för förpackningens datummärkning på items. Tillåt bäst före, sista förbrukningsdag eller null för okänd. Ingen omskrivning av befintliga datum. Behåll expires_on som kalenderdatum. Kontrollera giltig kombination vid skrivning och när ett datum rensas, även från äldre klient.

Utöka kontraktet för add_scanned_items_v2 bakåtkompatibelt i den nya filen med oförändrad signatur och ett valfritt JSON-fält. Utgå från 0028. Behåll medlemskap, RLS, security invoker, låsordning, gränser, datumintervall, requestId, scan_events, produktminne och rättigheter. Lägg till datummärkning i jämförelsen vid summering. Äldre nyttolast betyder okänd. Granska även äldre skrivvägar så att en tidigare märkning aldrig skrivs över vid summering.

**Klart när** gamla anrop fungerar, samma datum med olika märkning hålls isär och gamla säkerhetskopior kan återställas med null. **Test:** Kör SQL-fall för saknat och ogiltigt värde, både direkt skrivning och RPC, omförsök, samtidighet, blandade hushåll, fel plats, återställning och atomiskt avvisad batch. **iPad:** I godkänd testmiljö ska föregående klient fortfarande kunna öppna gammalt lager och spara en kö med och utan datum.

## 11. KRITISK · Registrera rätt datumtyp

**Mål och ändring.** Lägg samma val i snabbpanel, radredigering, varuformulär och inköpslistans PutAwayPanel. Låt användaren ange vad förpackningen faktiskt säger. Befintliga omärkta datum visas som ”Datum” tills användaren väljer. Ingen extra fråga utan datum.

**A, rekommenderas:** Visa ”Bäst före” som ändringsbar märkning vid nytt bäst före-datum och erbjud ”Sista förbrukningsdag” på samma rad. Vid osäkerhet kan märkningen lämnas okänd. **B:** Tre val i separat ark. A håller märkningen synlig. En gissning om varutyp får aldrig bli en bekräftad förpackningstext.

**Klart när** märkningen överlever redigering, kö, omladdning, sparande och export. Rensa tar bort både datum och märkning. Uppdatera alla läsare, validerare och exportInventory. Bevara tidigare köformat och redan påbörjade försök. **Test:** Samma kod och datum med olika märkningar, gammal kö, felaktigt datum och uppdatering av enbart namn. **iPad:** Lägg in ett paket av varje typ och öppna igen. Kontrollera att ett tredje går att spara utan datum.

## 12. KRITISK · Varutyp avgör hur mycket datumet syns

**Mål och ändring.** Håll isär lagrets kategori, faktisk märkning och hur tydligt appen påminner. Använd en gemensam, testbar regeltabell. Förpackningens sista förbrukningsdag går alltid först. Därefter används specifik varutyp, kategori och förvaring. Skilj exempelvis rå kyckling från kycklingbuljong och kylmjölk från mjölkpulver.

| Situation | Idag till dag tre | Efter datum |
|---|---|---|
| Angiven sista förbrukningsdag, alla varor | Tydlig varning med rätt term | ”Sista förbrukningsdag passerad”. Uteslut ur ätförslag och receptavdrag |
| Rå kyckling i kyl, okänd märkning | Tydlig uppmaning att kontrollera märkningen | Visa separat varning, föreslå inte användning medan märkningen är oklar |
| Kylmjölk och kylförvarad ost med bäst före | Lyft i datumöversikten | Tydlig kvalitetspåminnelse med korrekt datumtext, ingen automatisk säkerhetsbedömning |
| Torrt mjöl och havregryn med bäst före | Diskret datum på raden | ”Bäst före igår” i neutral stil, ingen varningsikon, varningsräknare eller Ät snart |
| Osäker träff | Visa datum och möjlighet att kontrollera märkning | ”Kontrollera märkningen”, ingen utfästelse om säkerhet |

**A, rekommenderas:** Automatiska regler med kort förklaring och möjlighet att rätta kategori och märkning. **B:** Inställningar för varje produkt. Börja med A. Utöka reglerna med testade exempel. Ingen generell regel om att allt i skafferiet är ofarligt. Ändra aldrig allergivarningar. Se [Livsmedelsverkets frågor om datummärkning](https://www.livsmedelsverket.se/foretagande-regler-kontroll/regler-for-livsmedelsforetag/information-markning-och-pastaenden/markning-av-fardigforpackade-livsmedel/vanliga-fragor-om-datummarkning/).

**Klart när** alla kort, räknare och listor använder samma beslut. Undvik ”Allt ok” när det bara saknas aktiva påminnelser. Filtrera före biblioteks- och AI-förslag och kontrollera åter vid tillagning, även för sparade recept. **Test:** Hela tabellen, felaktig kategori med sista förbrukningsdag, saknat datum och midnatt. **iPad:** Ge mjöl, mjölk, ost och kyckling gårdagens datum. Kontrollera att mjöl bara får en notis och att passerad sista förbrukningsdag aldrig hamnar i ”Ät snart”.

## 12b. KRITISK · Samma urval på receptservern

**Mål och ändring.** Edge-funktionen recipes hämtar egna items. Läs märkning och platsens typ där och tillämpa samma urvalsregler före buildInventory och vid kontroll av returnerade id:n. Använd hushållets svenska kalenderdag för denna installation och testa skillnaden mot UTC. Behåll behörighet, kvot och allergikontroll. Publicera separat efter OK. Håll tillbaka AI-förslag som inte kan kontrolleras tills serverdelen är verifierad.

**Klart när** en utesluten vara aldrig presenteras som tillgänglig av AI:n. **Test:** Oberoende Deno-tester med samma datumfall som i steg 12 och ett gammalt svar med ogiltigt id. **iPad:** Begär ett förslag i testmiljön och jämför ”Har hemma” med lagret efter att ett datum passerat.

## 13. KRITISK · Migration 0030, endast efter separat OK

**Mål och ändring.** Lägg till valfria tidpunkter för tillagning och insättning i kyl samt separat valfri påminnelsedag på items. Tillagningstid markerar tillagad mat. Registreringstid är redan created_at och får inte ersätta någon av tiderna. Äldre varor och kopior ska fungera med null. Använd tidszonssäkra tidpunkter och lokal kalenderdag för påminnelsen.

**Klart när** databas och klient avvisar omvänd tidsföljd, framtida tillagning och påminnelse före tillagning. Använd skrivvalidering för rörliga tidsgränser. Tillåt okänd kyltid. Behåll RLS och kontroll av platsens hushåll. Håll matrester utan kod åtskilda från batchsummering.

**Test:** Direkt skrivning, fel hushåll, gammal och ny återställningskopia enligt 0027, tomma tider, sommartid och flytt. **iPad:** I godkänd testmiljö, öppna och redigera en äldre vara. Ingen tillagningstid ska uppstå.

## 14. KRITISK · Synlig väg utan streckkod och tid i kylen

**Mål och ändring.** /vara/ny kan redan spara utan streckkod. Gör det lätt att hitta från plusmenyn och /skanna utan att blanda in en påhittad kod i RPC:n. Bevara kön vid återgång.

**A, rekommenderas:** ”Lägg till utan streckkod” öppnar samma formulär med valen ”Vanlig vara” och ”Tillagad mat”. **B:** Separat genväg ”Matrester” i plusmenyn. A undviker fler huvudval. För tillagad mat, föreslå Kyl och låt användaren bekräfta eller ändra när maten lagades och när den ställdes in. Visa exempelvis ”I kylen sedan igår · 18 timmar” och ”Påminn mig i morgon”. Säg ”Kyltid okänd” när start saknas.

**Hållbarhet.** Visa ett kort, källbelagt råd med villkor om nedkylning och temperatur. Utgå från [Livsmedelsverkets råd om kylförvaring](https://www.livsmedelsverket.se/livsmedel-och-innehall/tillagning-forvaring-hallbarhet/forvaring-av-kyld-mat/). Varje automatiskt förslag ska ha dokumenterad källa, relevant mattyp, förvaringsvillkor och granskningsdatum. Ge en ändringsbar påminnelse och visa kvarvarande tid till den. Ange aldrig en garanterad säker slutdag. Använd inte generella kategoritips för kokt ris eller tillagad kyckling. Saknas tillräckligt specifikt underlag eller är förvaringen okänd, visa manuellt val och förklara varför.

**Klart när** ålder, påminnelse och eventuell förpackningsmärkning visas var för sig. Vid flytt ur kylen avslutas aktuell kyltid och kylrådet pausas. Behåll tillagningstid. Vid återflytt, fråga efter ny kylstart och ange att det är den senaste perioden. **Test:** Vanlig vara utan kod, två matlådor, okända tider, flytt, redigering, passerad påminnelse, utskrift och JSON. **iPad:** Lägg till kyckling från igår och ris från idag, ändra en påminnelse och kontrollera efter omstart.

## 15. Samla receptinställningarna

**Mål och ändring.** Behåll huvudåtgärden och en kort sammanfattning, exempelvis ”2 portioner · högst 2 saknade”. Samla kategori, portioner, antal idéer, nyttighet, saknade ingredienser, valda varor och tillfälliga profilval. Visa alltid att allergier och kostfilter är aktiva.

**A, rekommenderas:** En knapp ”Receptval” öppnar befintligt ark med grupperade val, ”Använd” och ”Avbryt”. **B:** En utfällbar sektion på sidan. A behåller plats för resultat.

**Klart när** avbryt återställer tidigare värden och samma inställningar ger samma förfrågan som förut. **Test:** Standardval, ändra flera val, stäng, öppna igen, återställ och kontrollera allergier. **iPad:** Ändra portioner och kategori, rotera, tillämpa och läs sammanfattningen.

## 16. Hitta en rätt utifrån vad man är sugen på

**Mål och ändring.** Lägg ”Vad är du sugen på?” ovanför resultaten. Kombinera fritext och tryckbara förslag som ”Pasta”. Sök i befintliga biblioteksrecept och sparade recept på titel, taggar och ingredienser före rankning och begränsning. Håll isär önskemålet och vilka lagerposter användaren valt. Pasta behöver inte finnas hemma.

**A, rekommenderas:** Visa matchande rätter direkt med ”Har hemma” och ”Saknas” per rätt. **B:** Visa först en ingrediensöversikt, sedan rätter vid tryck. A gör det tydligt vad som saknas till just den rätten. Skilj byten från verkliga träffar och visa osäker mängd som sådan.

**Klart när** sökningen fungerar även med tomt lager. Skilj ”Inga recept hittades” från ”Fler ingredienser saknas än du valt” och erbjud att visa fler med bibehållna kostkrav. Ingen automatisk övergång till orelaterade AI-förslag. **Test:** Pasta, spaghetti som relaterad term, saknad pasta, tomt lager, grundvaror, allergi, egna recept och rensad sökning. **iPad:** Välj Pasta, öppna två rätter och jämför vad som saknas. Prova även med tangentbordet.

## 17. Föreslå rätt basilika

**Mål och ändring.** Dagens matchPantry ger en träff. Lägg till en separat funktion för alla relevanta kandidater utan att ändra inköpslistans matchning. Beakta tillgänglighet, datumregler och ingrediensens form. Torkad och färsk basilika är inte självklart utbytbara. Grundvaror ger aldrig ett påhittat lager-id.

**A, rekommenderas:** Visa ”Basilika · 2 förpackningar” och föreslagen rad med plats, datum, mängd och skäl. **B:** Visa alla alternativ direkt. A håller receptet kort. Visa informationen vid ingrediensen och i bekräftelsen vid tillagning.

**Ordning.** Bland likvärdiga användbara träffar kommer närmaste kommande datum inklusive idag först. Odaterade kommer därefter. Vid lika datum eller två odaterade, välj minst kvar när enheterna är jämförbara. Vid lika resultat använd stabilt id. Blanda aldrig g, ml, nivå och antal i en storleksjämförelse. Visa passerat bäst före separat för bedömning. En summerad antalsrad har gemensam information och kan inte avslöja vilken fysisk förpackning som är öppnad.

**Klart när** samma förslag visas för sparat recept och genererat recept. För AI-utpekade id:n, erbjud bara bekräftade motsvarigheter. **Test:** ¾ med datum imorgon mot ¼ om tre dagar, sedan samma datum, olika enheter, tom rad, okänt datum och förbjuden kandidat. **iPad:** Kontrollera att ¾ vinner först och ¼ vid lika datum.

## 18. KRITISK · Byt förpackning innan avdrag

**Mål och ändring.** Låt valt lager-id följa med genom buildUsage eller buildSavedUsage till bekräftelse och apply_usage. Gör ingen ny fri namnmatchning efter valet. Visa beräknat avdrag i vald enhet och begär korrigering när mängd inte kan tolkas eller räcker dåligt.

**A, rekommenderas:** ”Byt” i CookConfirmDialog visar jämförbara rader och behåller övriga ingredienser. **B:** Kräv förpackningsval för varje ingrediens. A gör standardfallet snabbt. Vid otillräcklig mängd, låt användaren välja annan rad eller justera avdraget uttryckligen.

**Klart när** bara bekräftade id:n ändras. Läs om före avdrag och be om nytt val om en rad försvunnit, ändrats eller passerat sista förbrukningsdag. Summera avdrag per id före validering. Befintlig RPC i 0004 låser rader men kan sänka mängd till noll även vid för stort avdrag. Klientkontrollen lämnar en liten samtidighetsrisk. Om strikt atomisk mängdkontroll krävs, planera separat godkänd RPC-migration. Gör aldrig automatiskt nytt avdrag vid oklart nätsvar.

**Test:** Två förpackningar, två ingredienser för samma id, avbryt, dubbeltryck, ändring på annan enhet, nätfel och SQL-test med främmande hushåll. **iPad:** Byt från första till andra basilikan, avbryt först och bekräfta sedan. Kontrollera båda nivåerna i lagret.

## 19. Slutkontroll på iPad per vy

**Mål och ändring.** Jämför bilder från steg 2 med resultat. Kontrollera installerad PWA och Safari i båda riktningarna, delad skärm, skärmtangentbord, Bluetooth-skanner och kamera. Gå igenom inloggning, Hem, guide, Lager, plats, formulär, utskrift, skanning, inköpslista med godkännande, recept inklusive import och tillagning, matsedel, grundvaror, hushåll och inställningar.

**A, rekommenderas:** Rätta varje reproducerad avvikelse i minsta berörda komponent och testa om. **B:** Inför gemensam alternativ surfplattelayout för återkommande fel. Välj B först när flera vyer visar samma behov.

**Klart när** inget klipps, täcks eller kräver oavsiktlig sidrullning, även med långa namn och förstorad text. Dokumentera modell, appversion, skärmläge och faktisk teststatus. **Test:** Regressionsfall för varje ändrad vy och mobilkontroll vid 390 px. **iPad:** Starta från hemskärmsikonen, skanna tio varor, rätta en dold rad, sök den i Lager och välj förpackning i ett recept. Be Lucas om kompletterande bild om avvikelsen bara syns på hans enhet.

## Risker och öppna frågor

1. **Befintliga data.** Äldre datum saknar märkning och redan summerade förpackningar saknar individuell historik. Bevara okända värden och låt hushållet korrigera dem.
2. **Kö och offline.** LocalStorage är en lokal kö per hushåll och enhet. Den ger ingen garanti för synkning mellan enheter. Behåll låsta försök och visa osparade rader tydligt.
3. **Säkerhet och migrering.** Kontrollera nya fält mot äldre klienter, RLS, återställning och Edge-funktionens egna läsningar. Aktivera aldrig klientskrivningar före godkänd databasversion.
4. **Mat och datum.** Varunamn kan feltolkas. Granska regler för kylvaror och underlag för ris och kyckling innan automatiska råd aktiveras. Skilj alltid på kvalitet, datummärkning och användarens påminnelse.
5. **Samtidighet och iPad.** Två användare kan ändra samma rad mellan kontroll och avdrag. Prova med två enheter. Bilder från verklig PWA behövs för att bedöma kvarvarande layoutproblem.

## Föreslagen ordning

1. **Första leverans:** 1 och 2, därefter 3–4. Då syns datumrättningen och den korta kön tidigt.
2. **Skanningsflödet:** 5–8. Ta 9 separat så snart det passar.
3. **Datum och matrester:** 10 efter OK, sedan 11, 12 och 12b. Ta 13 efter nytt OK och därefter 14.
4. **Recept:** 15 kan levereras medan databasbeslut väntar. Följ med 16–18 när datumreglerna är verifierade.
5. **iPad:** Kör 19 löpande per leverans och avsluta med hela kedjan.

## Granskningsändringar (Claude, 2026-12-12)

- **Nytt steg 0 (KRITISK):** `loadBatchQueue` får aldrig leda till att en oläsbar kö skrivs över. Råvärdet kopieras till `skafferi-scan-batch:<hushåll>:backup` före första överskrivning. Nya köfält är valfria inom `version: 2`.
- **0029:** `date_kind` som text med CHECK, trigger som nollar den när `expires_on` blir null. Klientens reserv till gamla `add_scanned_items` tas bort; v1 får inte slå ihop rader med märkning.
- **Steg 3:** reducerns uppräkning i `scan` tas bort (vänder tidigare beslut, godkänt av Lucas med "kör A"). Klienten grupperar likadana rader vid sparande.
- **Steg 6:** skanningar under sparande får en väntelista i stället för att tyst ignoreras.
- **12b:** ordning migration, funktion, klient. Regeltabellen strikt för `meat`, `dairy` och okänt.
- **Leveranser:** A = 0, 1, 3, 4, 9. B = 5–8. C = 10–14. D = 15–18. Steg 2 och 19 behöver iPad-bilder och blockerar inte A.
