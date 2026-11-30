# PlaceCard

Ett kort per plats på startsidan: platsens färg som bakgrund, en stor siffra för antal varor och en kort status.

- Bakgrund `place-*` (full styrka), `radius-xl`, ingen skugga. Text och ikoner alltid i `ink` – alla platsfärger klarar minst 9:1 mot ink.
- Topp: vit ikoncirkel (`sk-icon--white`) med platsikonen, och en svart pil-cirkel som visar att kortet går att trycka på.
- Botten: antal varor i `display`, platsens namn, och status ("3 går ut snart", "Allt ok").
- Rutnät: två kolumner med `space-3` gap. Kyl kan vara högre (två rader) om den har flest varor.
- Platsikoner: Kyl `ph-thermometer-cold`, Frys `ph-snowflake`, Skafferi `ph-package`, Kryddhylla `ph-pepper`, Fruktskål `ph-orange-slice`, egna platser `ph-cube`.
- Konsumenten ger: plats, antal varor, antal som går ut snart.
