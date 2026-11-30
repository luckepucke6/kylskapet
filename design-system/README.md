# Skafferiappen

Designsystemet för Skafferiappen – en app för att hålla koll på vad som finns hemma i kyl, frys och skafferi, och se det när man handlar.

**Version:** 1 (utkast). Bara ljust läge. Byggt utifrån en inspirationsbild (pastellblock, stora runda kort, svart meny) och Lucas svar i designintervjun.

## Känsla

- **Lugn pastell, inte lekfullt kaos.** Inspirationen är färgstark; Skafferiappen är lite lugnare. De flesta kort är vita på en krämig bakgrund. Pastell används där färgen *betyder* något: på platser och kategorier.
- **Professionellt men vänligt.** Runt typsnitt, stora hörn och mycket luft – men stram ordning, få element per skärm och tydlig text.
- **Svart som ankare.** Menyn, primärknappar och stora siffror i `ink` ger kontrast och gör att pastellen inte flyter ut.
- **Balanserad täthet.** Kort i rutnät (bento) med `space-3` gap, inte trångt och inte glest.

## Färg

Färgerna har tre jobb, och de får aldrig blandas ihop:

| Färg | Betyder | Var |
|---|---|---|
| `place-*` | **Plats** – kyl, frys, skafferi, kryddhylla, fruktskål, egna platser | Bakgrund på platskort, flikar, chips. `*-soft` för ljusa ytor i platsens vy. |
| `cat-*` | **Varukategori** – mejeri, kött & fisk, frukt & grönt … | Bara i ikoncirkeln framför en vara. |
| `level-*` (opacitet) | **Mängd** – hur mycket som finns kvar | Kategoricirkeln bleknar: Full = stark, ¼ = blek, Slut = grå (`cat-other`). |

Platsfärger:

| Plats | Token |
|---|---|
| Kyl | `place-fridge` (mint) |
| Frys | `place-freezer` (lavendel) |
| Skafferi | `place-pantry` (gul) |
| Kryddhylla | `place-spice` (orange) |
| Fruktskål/bänk | `place-fruit` (korall) |
| Egna platser | `place-custom-1` (blå), `place-custom-2` (rosa) |

Status:
- `status-soon` – går ut inom 3 dagar. Orange, i ett piller med `status-soon-bg`.
- `status-expired` – har gått ut. Mörkare rött, så det skiljs från orange även i gråskala.
- `status-ok` – bekräftelser ("Tillagd").
- Status skrivs **alltid ut i ord** ("Om 2 dagar", "Gick ut igår"). Färg ensam betyder aldrig något.

Regler:
- Text och ikoner på pastell är alltid `ink` (minst 9:1).
- Inga pastellfärgade knappar – pastell betyder plats eller kategori. Knappar är svarta, vita eller `surface-muted`. Enda undantaget är plusknappen i menyn (`place-pantry`).
- Inga gradienter. Skugga bara på vita kort (`shadow-card`) och menyn (`shadow-nav`).

## Typografi

Ett typsnitt: **Nunito Sans** (Google Fonts), runt och vänligt men professionellt.

- `display` 44/46 extrafet – bara stora siffror ("18" varor i kylen).
- `title-1` 28 – sidrubrik. `title-2` 20 – kortrubrik. `title-3` 17 – varunamn.
- `body` 16, `body-strong` 16 fet – knappar.
- `small` 14 halvfet i `ink-muted` – metadata ("Kyl · ½ kvar").
- `label` 12 versaler – piller och badges.

## Ikoner och bilder

- **Ikonbibliotek: Phosphor Icons**, vikt `bold` (aktiv menyflik: `fill`). Inga andra ikonbibliotek och inga vanliga emojis.
- Kategoriikoner ligger i en rund cirkel (`sk-icon`, 44 px, 36 px liten) med kategorins `cat-*`-färg och ikonen i `ink`.
- Platsikoner ligger i en **vit** cirkel på platskortet.
- **Varubild:** produktbild från streckkoden (Open Food Facts) när den finns, i samma runda cirkel. Annars kategoriikonen.

| Kategori | Ikon | Färg |
|---|---|---|
| Mejeri | `ph-cheese` | `cat-dairy` |
| Kött & fisk | `ph-fish` | `cat-meat` |
| Frukt & grönt | `ph-carrot` / `ph-leaf` | `cat-produce` |
| Torrvaror | `ph-grains` | `cat-dry` |
| Kryddor & såser | `ph-pepper` | `cat-spice` |
| Fryst | `ph-snowflake` | `cat-frozen` |
| Bröd & bakat | `ph-bread` | `cat-bread` |
| Dryck | `ph-coffee` | `cat-drink` |
| Övrigt | `ph-dots-three-circle` | `cat-other` |

## Form och luft

- Hörn: `radius-lg` (24) på kort, `radius-xl` (32) på platskort och menyn, `radius-md` (16) på rader och fält, `radius-pill` på knappar, piller och cirklar.
- Sidomarginal `space-5`, mellan sektioner `space-5`–`space-6`, i rutnät `space-3`.
- Tryckytor minst 44 px; i butiksläget 56–60 px.

## Komponenter

| Komponent | Vad |
|---|---|
| Button | Primär, sekundär, mjuk, ikon, stor |
| LevelIndicator | Nivå Full–Slut – **tre varianter, en ska väljas** |
| ItemCard | En vara i lagerlistan |
| PlaceCard | Platskort på startsidan |
| EatSoonCard | "Ät snart" |
| QuickAdd | Snabbinmatning: text, streckkod, kvitto |
| ShoppingListRow | Rad i inköpslistan + butiksläge |
| BottomNav | Svart meny med plusknapp |
| HomeScreen | Startsidan med allt ihop |

## För Claude Code

- Färg-, typ-, avstånds- och radievärden finns i `tokens.json` – använd dem som CSS-variabler eller i Tailwind-konfigurationen, skriv aldrig in hex-koder direkt i komponenter.
- `components/bundle.css` visar hur komponenterna är byggda (klasser med prefix `sk-`); bygg om dem som React-komponenter med samma utseende.
- Följ "Färg"-tabellen strikt: plats = kortfärg, kategori = ikonfärg, mängd = färgstyrka.
- Version 1 innehåller inte recept eller kvittofoto: dölj de knapparna.

## Öppet

- Välj nivåvisning (LevelIndicator A, B eller C).
- Mörkt läge – senare.
- Appikon/logga – senare, i samma pastell-och-svart-stil.
