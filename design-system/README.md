# Skafferiappen

Designsystemet för Skafferiappen – en app för att hålla koll på vad som finns hemma i kyl, frys och skafferi, och se det när man handlar.

**Version 2.** Ljust och krämigt, med egna ikoner, platta illustrationer och val med brickor och chips i stället för formulärfält. Inspirerat av känslan i Headspace (illustrerade kort, mjuka fyllda ikoner, stora tryckbara val), men med helt egna former och utan figurer med ansikten.

## Känsla

- **Som en produkt, inte ett formulär.** Varje skärm har något att titta på: en illustration, en färgad bricka, en stor siffra. Inga rullgardinsmenyer och få textfält.
- **Lugn grund, färgglada detaljer.** Krämig bakgrund (`bg`) och vita kort. Pastell (`place-*`) på platser och valda brickor. Mättade färger (`il-*`) bara i illustrationer.
- **Rena former.** Platta illustrationer utan konturer, gradienter eller ansikten. Ikonerna är fyllda och tvåtonade.
- **Svart som ankare.** Menyn, primärknappar, valda chips och stora siffror i `ink`.

## Färg

Färgerna har fyra jobb, och de blandas aldrig ihop:

| Färg | Betyder | Var |
|---|---|---|
| `place-*` | **Plats** – kyl, frys, skafferi, kryddhylla, fruktskål, egna | Platskort, ikoncirklar på platsbrickor. `*-soft` för valda brickor och ljusa kort. |
| `cat-*` | **Varukategori** | Bara i ikoncirkeln framför en vara och i kategorichips. |
| `level-*` (opacitet) | **Mängd** | Ikoncirkeln bleknar när varan tar slut. |
| `il-*` | **Illustration** | Bara inuti illustrationer. Aldrig text, knappar eller bakgrunder. |

Platser: Kyl `place-fridge` (mint), Frys `place-freezer` (lavendel), Skafferi `place-pantry` (gul), Kryddhylla `place-spice` (orange), Fruktskål `place-fruit` (korall), egna platser `place-custom-1` (blå) och `place-custom-2` (rosa).

Status: `status-soon` (går ut inom 3 dagar), `status-expired` (idag eller passerat), `status-ok` (bekräftelser). Alltid i ord – "Imorgon", "Idag" – aldrig bara färg. AI-förslag markeras med lavendelpillret `sk-pill--ai` och en gnistikon.

Regler:
- Text och ikoner på pastell är alltid `ink` (minst 9:1).
- Inga pastellfärgade knappar. Knappar är svarta, vita eller `surface-muted`. Undantag: plusknappen i menyn (`il-yellow`).
- Skugga bara på vita kort och menyn. Pastellkort har ingen skugga.

## Typografi

Ett typsnitt: **Nunito Sans** (Google Fonts) – runt och vänligt men professionellt. Rubriker i extrafet (800–900).

- `display` 44 – stora siffror. `title-1` 30 – sidrubrik. `title-2` 20 – kortrubrik. `title-3` 17 – varunamn.
- `body` 16. `small` 14 halvfet i `ink-muted` – metadata. `label` 12 versaler – piller.
- Fältrubriker (`sk-field-label`) är frågor: "Var ska den ligga?", "Hur mycket finns?", "Vilken måltid?".

## Ikoner

Egen uppsättning med 59 ikoner – se komponenten **Icons**. Fyllda, rundade, två toner (huvudform + 38 % opacitet), ritade på 24×24.

- Källa: `components/bundle.js` → `Skafferi.icons`. HTML: `<i class="sk-i" data-icon="egg"></i>`.
- **Varor får egen ikon** via `Skafferi.iconFor(namn, kategori)`: namnet matchas först (ägg → `egg`, krossade tomater → `can`), annars kategorins ikon.
- Ikoner i en färgad cirkel (`sk-icon`) framför varor och på brickor; fristående i knappar och menyn.
- Inga andra ikonbibliotek, inga emojis.

## Illustrationer

Se komponenten **Illustrations**. En per plats (kyl, frys, skafferi, kryddhylla, fruktskål), plus recept, kvitto, butiksläge, tom lista, tomt lager och toppbilden.

- Illustrationen sticker ut ur kortets högra kant och beskärs av kortet – det ger "affisch"-känslan.
- En illustration per kort. Text står aldrig ovanpå illustrationen.
- Källa: `Skafferi.illustrations`. HTML: `<span class="sk-ill" data-ill="fridge"></span>`.

## Val i stället för formulär

| Behov | Komponent |
|---|---|
| Plats, måltid (2–8 val) | **ChoiceTiles** – stora brickor med ikon |
| Kategori, filter, snabbval | **Chips** – runda med ikon, svepbar rad vid många |
| 2–4 alternativ på en rad | **SegmentedControl** |
| Antal, portioner | **Stepper** – plus/minus |
| Mängd | **LevelIndicator** – nivåväljare med fem steg |
| Bäst före | **ExpiryPicker** – snabbval + AI-förslag |
| Av/på | `sk-switch` |

Textfält används bara för varunamn och snabbinmatning.

## Form och luft

- Hörn: `radius-lg` (24) på kort, brickor och rader; `radius-xl` (32) på platskort och menyn; `radius-pill` på knappar, chips och cirklar.
- Sidomarginal `space-5`, mellan sektioner `space-6`, i rutnät `space-3`. Tryckytor minst 44 px.

## Komponenter

| Grupp | Komponenter |
|---|---|
| Grund | Icons, Illustrations, Button |
| Val | ChoiceTiles, Chips, SegmentedControl, Stepper, ExpiryPicker |
| Lager | ItemCard, LevelIndicator |
| Startsida | PlaceCard, FeatureCard, EatSoonCard |
| Inmatning | QuickAdd |
| Inköpslista | ShoppingListRow |
| Navigering | BottomNav |
| Skärmar | HomeScreen, AddItemScreen, RecipeScreen, ShoppingScreen |

## För Claude Code

- Läs denna fil först. Värden finns i `tokens.json` – använd dem som CSS-variabler eller Tailwind-tema, skriv aldrig hex-koder direkt.
- `components/bundle.css` visar hur allt är byggt (klasser `sk-*`). Bygg om dem som React-komponenter med samma utseende.
- `components/bundle.js` innehåller alla ikoner och illustrationer som SVG. Flytta dem till `src/icons/` och `src/illustrations/` och gör `<Icon name>` och `<Illustration name>`. Behåll `iconFor`-logiken.
- Ersätt alla `<select>` och datumfält enligt tabellen "Val i stället för formulär".
- Skärmarna (HomeScreen, AddItemScreen, RecipeScreen, ShoppingScreen) visar målbilden för respektive vy.

## Öppet

- Mörkt läge – senare.
- Appikon/logga – senare, i samma stil.
- Fler varuikoner när de behövs – rita i samma stil.
