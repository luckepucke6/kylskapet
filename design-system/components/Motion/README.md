# Motion

Grunden för all rörelse i appen: fyra tider, en förskjutning och fyra kurvor, som tokens (`duration-*`, `stagger`, `ease-*`).

- **Kommer in** (`ease-out`): intåg, ark, sidövergångar. **Flyttar sig** (`ease-in-out`): rader som byter plats. **Försvinner** (`ease-in`): stängning. **Studs** (`ease-spring`): bara små saker som en bock.
- Tider: tryck 100 ms, val och flikbyten 150 ms, intåg 250 ms, ark och sidövergångar 400 ms, uppräkning 600 ms.
- Regler: inget får ta över 400 ms, ingenting animeras bara för att det kan, och allt respekterar `prefers-reduced-motion` (då bara övertoningar).
- I koden: lägg samma värden i `src/motion.ts`. `Skafferi.motion` i `bundle.js` visar hur man läser dem från CSS-variablerna.
