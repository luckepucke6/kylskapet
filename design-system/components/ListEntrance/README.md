# ListEntrance

Intåg för kort och rader: varje element tonar in och glider upp 8 px, med en liten förskjutning mellan dem.

- Klassen `sk-enter` med `--i: 0, 1, 2 …` per element. 250 ms `ease-out`, 35 ms mellan varje, max 8 steg (resten kommer samtidigt).
- Används när en sida visas första gången och när ny data ersätter en skeleton. Inte vid varje omrendering och inte när man scrollar.
- I React med motion: `initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay: i*0.035}}`.
