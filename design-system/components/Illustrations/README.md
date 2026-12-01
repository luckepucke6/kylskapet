# Illustrations

Skafferiappens illustrationer: en per plats, plus recept, kvitto, butiksläge, skanna, veckoplan, notiser, hushåll, guide, välkommen, klart och tomma lägen. Toppbilden har en egen komponent (HeroScene).

- Stil: platta former, inga konturer, inga ansikten, inga gradienter. Färgerna kommer från `il-*`-tokens och ligger på pastellbakgrund (`place-*`).
- **Platserna ska kännas igen direkt:** Kyl = öppet kylskåp med mjölk, ost, ägg och grönsaker; Frys = frysskåp med lådor, glass, ärtor och frost; Skafferi = skåp med öppna dörrar, hyllor, burkar, pasta och mjöl; Kryddhylla = vägghylla med kryddburkar och pepparkvarn; Fruktskål = skål med banan, äpple, apelsin, päron och vindruvor.
- Illustrationen sticker ut ur kortets kant (till höger) och beskärs av kortet – det ger "affisch"-känslan.
- Text läggs aldrig ovanpå en illustration. En illustration per kort; listor och rader använder ikoner.
- Källa: `components/bundle.js` (`Skafferi.illustrations`). I HTML: `<span class="sk-ill" data-ill="fridge"></span>`. Som filer: `assets/illustrations/*.svg`.
