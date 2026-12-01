# HeroScene

Toppbilden på startsidan ändras efter tid på dygnet och årstid – 16 lägen totalt – och hälsningen följer med.

- **Tid:** Morgon 05–10 (persikohimmel, låg sol, ett moln), Dag 10–17 (ljusblå himmel, hög sol, moln), Kväll 17–21 (korallhimmel, stor orange sol), Natt 21–05 (mörkblå himmel, måne, stjärnor, mörkare kullar).
- **Årstid:** Vinter dec–feb (vita kullar, snöflingor, gran på hyllan), Vår mar–maj (ljusgröna kullar, blommor, tulpan), Sommar jun–aug (gröna kullar, växt), Höst sep–nov (orange kullar, fallande löv, pumpor).
- **Hälsning:** God morgon / Hej / God kväll / God natt. På natten blir texten ljus (`sk-hero--dark`, `on-ink`).
- Hyllan med burkar finns alltid – den är appens kännetecken.
- I koden: `Skafferi.heroInfo(date)` ger tid, årstid, hälsning och om det är mörkt; `Skafferi.hero({time, season})` ger SVG:n. Uppdatera när appen öppnas och varje kvart; byt läge med en övertoning på 400 ms.
- Färger: `il-sky-*`, `il-hill-*`, `il-moon`, `il-night-dim`.
