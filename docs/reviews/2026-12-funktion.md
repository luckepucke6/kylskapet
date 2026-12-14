# Funktionsgenomgång 2026-12-13 (G1)

Metod: dev-servern (v.77) i webbläsaren, inloggad mot riktig data. Bara läsning: inget sparades, inget bekräftades (Bekräfta tillagning stängdes med Escape). Routes lästa som text: /, /lager, /lista, /recept (+ Pasta, Vad kan jag laga, Fråga AI), /recept/sparade, /matsedel, /grundvaror, /hushall, /installningar, /skanna, /lager/utskrift. Byt-dialogen testades. Gemini gav 429 (kredit slut), så kodläsning gjordes direkt.
Begränsning: /plats/:id, /vara/ny och /vara/:id, /recept/nytt, kamera och skanner testades inte; ingen skrivning testades (rör produktionsdata). Kandidatrader i skanningskön syntes bara som tom kö (/skanna var tom vid andra laddningen, en Nutella-rad syntes vid första).

## Fynd

| # | Allvar | Var | Fynd |
|---|--------|-----|------|
| 1 | VIKTIG | /lista, Snart slut | Listan har ca 58 förslag, ingen fällning eller begränsning. Sidan blir ca 2450 px hög (surfplatta). Innehåller dubbletter och rena varianter (Basmatiris / Basmatiris Lång Finkornig, Smör / Smör och raps, Olio extra vergine ...), utländska namn (Prezzemolo e aglio, Tørket rosmarin) och frysvaror. Löses av steg 13 (basvaror, topp 5). |
| 2 | VIKTIG | Bekräfta tillagning, Byt | Byt fungerar, men alternativen för Blåbär är två identiska rader ("Blåbär · Nivå 1 av 4, Frys · Inget datum"). Ingen markering av vilken som är vald nu, ingen skillnad att välja på. Dubbla exemplar utan datum går inte att särskilja. |
| 3 | MINDRE | /recept, AI-recept | "Röda linser i kryddig kokosfri currysås" visar "Saknas: Kokosmjölk": motsägelse i receptet (AI-innehåll). Inga makron visas (steg 14–16). |
| 4 | MINDRE | /recept, bibliotek | Substitut visas som "olivolja mot Olja" (vagt namn, Olja i lagret). Biblioteksrecept har bara "Spara i mina recept", ingen matlagningsvy (steg 14). |
| 5 | MINDRE | /recept | "Fråga AI ändå" försvinner och ersätts av skelett utan avbryt; AI-svaret tog ca 20 s (utan fel). |
| 6 | MINDRE | /lista | Rader utan koppling visar "Hemma: inte hemma" (klumpig formulering). |
| 7 | MINDRE | /lista | Förslagschips ligger i smal högerkolumn, ofta en per rad: dålig ytanvändning. |
| 8 | MINDRE | /lager | Varor med passerat datum (t.ex. Smör 2026-11-11) visar neutral "Kontrollera märkningen" och inte "utgången". Bör bekräftas som avsikt. |
| 9 | MINDRE | Konsol | `useAuth måste användas inom AuthProvider` vid BarcodeInputApp (App.tsx), loggat "från tidigare sidladdning" med olika HMR-tidsstämplar: sannolikt HMR-artefakt vid redigering, inte återskapat. Kontrollera i prod-bygget. |
| 10 | MINDRE | Hela appen | Skannersimulatorn visas (dev-bygge) och täcker innehåll nere till höger. I prod gatad (se innehållsrapporten). |
| 11 | MINDRE | Hem | Kortet "Fota kvittot" leder till /lista. Kvittoflöde finns inte (se innehållsrapporten). |

## Inga fynd
/grundvaror, /hushall, /installningar, /matsedel, /recept/sparade (tom), /lager/utskrift renderar utan fel. Ingen horisontell överflödning på /lista. Byt-dialogen öppnas, stängs och visar rätt "Finns i lagret"-nivå och avdrag.

## Kvar att testa (kräver skrivning eller kamera)
Kandidatrader i skanningskön, QuickCheckSheet vid flera exemplar, ItemFormPage, hård radering och inköpslistefråga, receptsparning. Föreslås testa mot lokal databas, inte produktion.
