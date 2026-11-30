# ItemCard

En vara i lagerlistan: kategoriikon, namn, plats och nivå, eventuellt datumvarning, och nivåvisning till höger.

- Vitt kort (`surface`, `radius-md`, `shadow-card`), `space-3`/`space-4` padding, `space-2` mellan rader.
- Vänster: `sk-icon` med kategorins färg (`cat-*`). Cirkeln bleknar med nivån via `level-*`.
- Mitten: varunamn i `title-3`; under det metadata i `small`/`ink-muted` ("Kyl · ½ kvar") och vid behov ett piller: `sk-pill--soon` (inom 3 dagar) eller `sk-pill--expired`.
- Höger: vald LevelIndicator. När varan är Slut byts den mot en "Lista"-knapp som lägger varan på inköpslistan.
- Har varan en produktbild från streckkoden visas den i stället för ikonen, i samma 44 px-cirkel.
- Konsumenten ger: namn, kategori, plats, nivå, utgångsdatum (valfritt), bild-URL (valfritt).
