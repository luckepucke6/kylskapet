# EatSoonCard

Kortet "Ät snart" överst på startsidan: de varor som går ut inom 3 dagar, sorterade efter datum.

- Vitt kort (`sk-card`). Rubrik i `title-2` med en svart räknare bredvid.
- Max 3 rader; "Visa alla" leder till hela listan.
- Varje rad: liten kategoriikon, varunamn, och `sk-pill--soon` med tiden kvar i ord ("Imorgon", "Om 2 dagar"). Utgångna varor får `sk-pill--expired`.
- Knappen "Recept med dessa" (primär, `ink`) hör till version 2 med recept – dölj den i version 1.
- Finns inga varor som går ut snart: visa en lugn rad, t.ex. "Inget går ut de närmaste dagarna", i `ink-muted`.
- Konsumenten ger: lista med varor (namn, kategori, dagar kvar).
