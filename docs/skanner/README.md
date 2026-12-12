# Streckkodsskannern

Modell: **JRHC Bluetooth/2.4G/Wireless Barcode Scanner** (manual V3.1, `manual.pdf` i den här mappen). Alla inställningar görs genom att skanna koderna i manualen.

## Rekommenderade inställningar

| Inställning | Välj | Sida | Varför |
|---|---|---|---|
| Anslutning | **2.4G Mode** + Match (dongel) eller **Bluetooth-HID Mode** + Match | 2 | Appen läser skannern som ett tangentbord (HID). SPP/BLE fungerar inte i webbläsaren. |
| End Mark | **CR** | 3 | Appen avslutar en kod på Enter (CR) eller Tab. "None" stöds inte: koder från minnesläget klistras då ihop. Undvik CR+LF (det extra tecknet kan trycka på en knapp som har fokus). |
| Scan Mode | **Trigger Mode** | 7 | En kod per tryck. Appen har inget eget dubblettfilter, så kontinuerligt läge och auto-läge kan ge dubbletter. |
| Working Mode | **Instant upload Mode** | 4 | Koden kommer direkt till /skanna. |
| Language | **American Keyboard** | 9 | Siffror och Enter blir rätt även när datorn eller telefonen har svensk layout. |
| UPC-A to EAN-13 | ON (valfritt) | 21 | 13 siffror matchar Open Food Facts bättre. |

Restore defaults (sida 2) ger 2.4G-läge och skannerns grundinställningar.

## Skanna i appen

1. Tryck på **+** och välj **Skanna flera**.
2. Tryck på **Starta skanning**. Ha inget textfält markerat och inget ark öppet, för då pausas skanningen.
3. Skanna. Samma vara flera gånger räknas upp.
4. Fyll i plats, kategori, mängd och bäst före med **Fyll i** på varje rad, direkt eller efteråt.
5. Tryck på **Lägg till alla**.

## Minnesläget (skanna utan uppkoppling)

1. Skanna **Storage Mode** (sida 4) och skanna varorna. Det piper "Di-en" när en kod sparas.
2. Öppna /skanna i appen och tryck på **Starta skanning**.
3. Skanna **Upload Data**. Alla koder skickas i en snabb följd och det piper "Di-do-en" när det är klart.
4. Saknas koder: skanna **Low upload speed** och ladda upp igen.
5. Skanna **Zero clearing** när uppladdningen är klar, annars skickas samma koder igen nästa gång.
6. Skanna **Instant upload Mode** för att gå tillbaka till vanlig skanning.

## iPhone och iPad

Med Bluetooth-HID döljer iOS skärmtangentbordet. Skanna **Double click show/hide iOS Keyboard – ON** (sida 3), så visar eller döljer ett dubbelklick på avtryckaren tangentbordet.

## Felsökning

- **Inget händer:** kontrollera att End Mark är CR, att inget textfält är markerat och att "Starta skanning" är tryckt.
- **Koder tappas eller blir fel i Bluetooth-läge:** skannern skickar tecknen för långsamt. Appen kräver högst 50 ms mellan tecknen (`maxGapMs` i `src/lib/barcodeBuffer.ts`). Prova 2.4G-dongeln, eller höj gränsen.
- **Skannern stänger av sig:** den går i standby efter 5 minuter (sida 5). Tryck på avtryckaren för att väcka den.
- **Det piper "Di-Di-Di-Di-Di":** batteriet är slut. Ladda den med USB-kabeln.
