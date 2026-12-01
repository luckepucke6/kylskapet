# ShoppingScreen

Inköpslistan: fält för att lägga till och skanna, butikslägeskort med strömbrytare, val för när avbockade varor läggs in, och rader grupperade per kategori.

- Butiksläge är ett FeatureCard med strömbrytare (`sk-switch`) i stället för en grå knapp.
- "Avbockade varor läggs in": SegmentedControl Direkt / När jag är klar.
- Skanna-knappen i fältet bockar av varor via streckkod.
- Rader: ShoppingListRow, grupperade under `sk-caption`-rubriker.
