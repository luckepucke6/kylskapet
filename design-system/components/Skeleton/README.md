# Skeleton

Platshållare i innehållets exakta form som visas de få gånger data inte redan finns i cache. Ersätter all laddtext ("Hämtar…", "Laddar…").

- Gråa former i `surface-muted` med ett mjukt skimmer (`sk-skel`, `--circle`, `--line`): samma storlek och avstånd som det riktiga innehållet, så inget hoppar.
- Rubriken ("Kyl") visas direkt – skicka med platsnamnet när man navigerar.
- När datan kommer: skeleton tonar ut (150 ms) och riktiga rader glider in (ListEntrance).
- Visa skeleton först efter ~150 ms – går laddningen snabbare än så ska man aldrig se den.
- Med cache (TanStack Query) ska skeletons bara synas första gången en sida öppnas.
