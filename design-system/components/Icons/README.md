# Icons

Skafferiappens egna ikonuppsättning: 96 fyllda, tvåtonade ikoner för navigering, platser, kategorier, vanliga varor och måltider.

- Ritade på 24×24, rundade former, inga konturer. Huvudformen i `currentColor`, andra tonen (klass `s`) i samma färg med 38 % opacitet – så ikonen följer textfärgen.
- Källan finns i `components/bundle.js` (`Skafferi.icons`). I HTML: `<i class="sk-i" data-icon="egg"></i>`. Storlek styrs med `font-size`.
- I React: gör en `<Icon name="egg" />`-komponent som renderar samma SVG-innehåll, och exportera alla som filer i `src/icons/`.
- **Varuikon:** använd `Skafferi.iconFor(varunamn, kategori)` – den matchar varunamnet först ("Ägg" → `egg`, "Krossade tomater" → `can`) och faller tillbaka på kategorins ikon. Så får ägg inte längre ost-ikonen.
- Inga andra ikonbibliotek och inga emojis.
- Saknas en ikon: rita den i samma stil (fylld, rundad, två toner), lägg till den i `bundle.js` och i listan i denna förhandsvisning.
