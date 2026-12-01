# Illustrations

Skafferiappens illustrationer: en per plats, för recept, kvitto, butiksläge, tomma lägen och toppbilden på startsidan.

- Stil: platta former, inga konturer, inga ansikten, inga gradienter. Färgerna kommer från `il-*`-tokens (mättade) och ligger på pastellbakgrund (`place-*`).
- Illustrationen sticker alltid ut ur kortets kant (till höger) och beskärs av kortet – det är det som ger "affisch"-känslan.
- Källan finns i `components/bundle.js` (`Skafferi.illustrations`). I HTML: `<span class="sk-ill" data-ill="fridge"></span>`.
- Text läggs aldrig ovanpå en illustration; texten står på kortets lugna del till vänster.
- Använd en illustration per kort. Listor och rader använder ikoner, inte illustrationer.
