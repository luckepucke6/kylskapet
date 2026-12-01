# PlaceTransition

Övergången från ett platskort till platsens sida: kortet växer ut och blir sidan, och raderna glider in efteråt.

- 400 ms `ease-out`. Startsidan bakom krymper till 96 % och tonar ner lite, så man ser att man gått "in".
- Sidans bakgrund är platsens mjuka färg (`place-*-soft`), med platsens illustration uppe till höger och rubriken på en gång – aldrig "Plats" eller "Hämtar…".
- Raderna kommer med ListEntrance efter att kortet vuxit klart.
- Tillbaka: samma sak baklänges på 320 ms `ease-in`. Svep från vänsterkanten ska fungera likadant.
- I React: motion med `layoutId={"place-" + id}` på kortet och sidans bakgrund, eller View Transitions API.
- Flikbyten i menyn använder inte detta – där räcker en övertoning på 150 ms.
