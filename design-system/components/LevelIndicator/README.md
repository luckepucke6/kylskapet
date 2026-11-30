# LevelIndicator

Visar hur mycket som finns kvar av en vara på skalan Full, ¾, ½, ¼, Slut – tre varianter finns att välja mellan.

**Status:** Inte vald än. Lucas väljer en av A, B eller C; de andra tas bort.

- **A · Stapel** – liten liggande stapel i `ink` på spår i `surface-muted`. Lättläst i listor, men kräver ett eget reglage för att ändras.
- **B · Fyra segment** – fyra små staplar, fyllda i `ink`. Samma element går att trycka på för att ändra nivå direkt i listan. Stor variant (`sk-seg--large`) för butiksläget och bekräfta-skärmen.
- **C · Bara färgstyrka** – ingen extra symbol; kategoriikonens cirkel bleknar via `level-*`-tokens. Lugnast, men svårast att läsa exakt.

Regler:
- Skriv alltid ut nivån i text någonstans i närheten ("½ kvar") – färg eller form ensam räcker inte.
- Vid Slut: ikoncirkeln blir `cat-other` med `level-out`, och varunamnet går i `ink-muted` med genomstrykning.
- Konsumenten ger: nivå 0–4 och en callback när nivån ändras.
