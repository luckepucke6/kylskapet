# Skafferiappen

**Version 6 · Platsflikar**

## Färg och form

- Använd vit bakgrund (`bg`) och svart text (`text`). Sätt sekundär text i `ink-muted`.
- Håll hörnen raka med 0–4 px radie. Använd luft och tunna linjer för att skilja ytor åt. Alla ytor är skuggfria.
- Färg betyder bara plats. Använd `place-*` för platsens färg, `place-*-on` för text och ikoner på färgen och `place-*-soft` för ljusa platsytor. Alla varukategorier har samma ljusgrå bakgrund.
- Reservera rött (`#C9152B`) för datumvarningar. Skriv alltid status i ord, till exempel ”Går ut snart”, ”Utgånget” eller ”Tillagd”.

## Typografi

Använd **Archivo** från Google Fonts. Storlek och radhöjd anges i px.

| Stil | Användning | Storlek | Radhöjd | Vikt |
|---|---|---:|---:|---:|
| `display` | Stora siffror | 44 | 46 | 800 |
| `title-1` | Sidrubrik | 22 | 28 | 800 |
| `title-2` | Sektionsrubrik | 18 | 24 | 800 |
| `title-3` | Varunamn | 16 | 22 | 650 |
| `body` | Brödtext | 16 | 24 | 400 |
| `body-strong` | Knappar och betonad text | 14 | 20 | 700 |
| `small` | Metadata | 13 | 18 | 400 |
| `label` | Etiketter | 12 | 16 | 600 |

## Mått och navigering

- Ge varje tryckyta minst 44 × 44 px. Sidhuvudet är 52 px högt.
- Använd `space-5` för sidomarginaler, `space-6` mellan sektioner och `space-3` mellan kolumner i rutnät.
- Visa underflikar som text. Markera den aktiva fliken med en svart understrykning på 2–3 px.
- Menyn är 72 px hög och vit med en tunn linje i överkant. Markera aktiv post med fylld ikon och fet text. Plusknappen är en svart fyrkant på 48 × 48 px med ett vitt plustecken.

## Knappar och val

- **Primärknapp** har svart fyllning och vit text.
- **Sekundärknapp** har vit fyllning, svart kontur och svart text.
- **Segmentkontroll** är 44 px hög med svart kontur. Det valda segmentet har svart fyllning och vit text.
- **Val i rutnät** visas som textlänkar i tre kolumner. Markera valt alternativ med fet text och en bock.

## Designtokens

Ändra värden i `tokens.json` och kör `node scripts/build-tokens.mjs` från projektets rot. Använd CSS-variablerna i den genererade filen `src/styles/tokens.css`. Skriptet skriver över filen vid varje körning.
