# Guide

En rundtur i flera steg som visar runt i appen: allt utom en sak mörknar, den saken får en ljus ring som pulserar, och ett kort förklarar vad den gör.

- **Start:** automatiskt första gången appen öppnas, från frågetecknet uppe till höger på startsidan, och från Inställningar → Visa guiden.
- **Steg:** Välkommen (illustration `guide`) → Lägg till snabbt → Skanna → Ät snart → Dina platser → Vad kan jag laga? → Plusknappen → Inköpslistan → Klart (illustration `success`).
- **Spotlight:** mörkt lager (62 % `ink`) med ett hål runt elementet, 8 px luft och samma hörnradie som elementet. Hålet glider till nästa element på 400 ms `ease-out`. Ligger elementet utanför skärmen scrollas sidan dit först.
- **Kort:** placeras under elementet om det sitter i övre halvan, annars ovanför. Ikoncirkel, "Steg 3 av 7", prickar för var man är, rubrik, en–två meningar. Knappar: Hoppa över, Tillbaka, Nästa/Klar.
- **Tangenter:** pil höger/vänster och Esc. Fokus hamnar på Nästa.
- Spara att guiden är visad (t.ex. i användarens profil) så den inte startar igen automatiskt.
- Samma komponent kan användas för korta tips när en ny funktion släpps (1–2 steg).
- I koden: `Skafferi.tour(root, steps, { onEnd })` i `bundle.js` visar hela logiken. I React: bygg en `<Tour steps>` med samma beteende, eller använd ett färdigt bibliotek och styla det enligt detta.
