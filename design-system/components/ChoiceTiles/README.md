# ChoiceTiles

Stora valbrickor i två kolumner för val med få alternativ – plats, måltid, kategori – i stället för rullgardinsmenyer.

- Vit bricka (`surface`, `radius-lg`, `shadow-card`), minst 64 px hög. Vänster: ikoncirkel i platsens/kategorins färg. Text i 16 px extrafet.
- Vald: bakgrund i den mjuka färgen (`--tile-soft`, t.ex. `place-fridge-soft`), 2.5 px `ink`-ram och en svart bock i hörnet.
- `sk-tile--stack`: ikon ovanför text, för tre kolumner (måltider i receptvyn).
- Används när alternativen är 2–8. Fler än 8: använd Chips.
- Konsumenten ger: alternativ (id, namn, ikon, färg), valt id, callback.
