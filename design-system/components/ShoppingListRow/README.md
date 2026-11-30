# ShoppingListRow

En rad i inköpslistan: avbockningscirkel, varunamn och vad som redan finns hemma.

- Vanlig rad: vitt kort, `radius-md`, cirkel 28 px med `ink`-kant.
- Raden visar alltid "Hemma: …" i `small` – det är hela poängen med butiksläget.
- Avbockad: cirkeln fylls i `ink` med bock, raden blir `surface-muted` och namnet stryks över; texten säger vart varan läggs in ("Läggs in i Kyl"), och ett `sk-pill--ok` "Tillagd" kan visas kort.
- Butiksläge (`sl--store`): större rad, cirkel 40 px, namn i 20 px – ska gå att träffa med tummen med en hand på kundvagnen.
- Sorteras efter varukategori; avbockade rader flyttas längst ner.
- Konsumenten ger: varunamn, mängd (valfritt), vad som finns hemma, målplats, avbockad ja/nej.
