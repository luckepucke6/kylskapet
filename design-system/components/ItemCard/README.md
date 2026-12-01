# ItemCard

En vara i lagerlistan: egen ikon, namn, mängd och eventuell datumvarning, med mängden till höger.

- Vitt kort, `radius-lg`, `shadow-card`. Ikoncirkel 44 px i kategorins färg; ikonen väljs med `Skafferi.iconFor(namn, kategori)` så ägg får ägg, tomatburk får burk.
- Produktbild från streckkoden ersätter ikonen när den finns (samma cirkel, `object-fit: cover`).
- Metadata: mängden i text ("½ kvar", "6 st", "500 g"); platsen visas inte här eftersom listan redan är grupperad per plats.
- Höger: nivåvaror visar små segment; antal och vikt står bara i metadataraden.
- Datum: `sk-pill--soon` (inom 3 dagar), `sk-pill--expired` (idag eller passerat). Alltid i ord.
- Slut: grå ikon och "Till listan"-knapp.
