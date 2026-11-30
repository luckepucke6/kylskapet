# QuickAdd

Fältet för att snabbt lägga till varor: skriv fritt, scanna streckkod eller fota kvitto, plus knappar för vanliga varor.

- Rundat fält (`radius-pill`, 56 px högt, `shadow-card`) överst på startsidan.
- Texten tolkas till rader: "mjölk, 6 ägg, pasta" blir tre varor.
- Höger: streckkod (`sk-btn--soft`) och kvitto (`sk-btn--primary`). Kvittoknappen hör till version 1.1 – dölj den i version 1.
- Under fältet: chips med de varor som läggs till oftast, ett tryck lägger till direkt.
- Efter tillägg: kort bekräftelse med `sk-pill--ok` ("3 varor tillagda").
- Konsumenten ger: callback för text, för streckkod, för kvitto, och listan med vanliga varor.
