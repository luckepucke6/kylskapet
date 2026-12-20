# Enklare skanning, datumhjul och receptstandard (2026-12-20)

Beslutad i grill-me med Lucas 2026-12-20. Bygg på Sonnet.

## TL;DR
Snabbkollen efter en skanning blir ett enkelt kort med två stora knappar, Lägg in och Ta bort, och rader som visar var varan redan finns. Bäst före väljs med iPhones datumhjul som startar på dagens datum, i hela appen. Receptsidan använder "Allt jag har hemma" som standard.

## Översikt
```
Skanna ──► Snabbkoll-kort
            ├─ namn + plats-chips (varuminnet förvalt)
            ├─ [Bäst före] ──► <input type="date"> (iOS-hjul, idag förvalt)
            ├─ "1 i kylen · bäst före 22 dec"  ──tryck──► ta bort just den
            ├─ [Lägg in]   ──► 1 st, inga mängdfält
            └─ [Ta bort]   ──► 1 exemplar: bort │ fler: välj rad
                               └─ kvitto: Ångra · Lägg på listan (sista exemplaret)
Receptsidan: pantryMode 'all' som standard (AI-förslag + Kopiera prompt)
```

## Steg
> **Storlek:** 🟢 liten · 🟡 mellan · 🔴 stor — **Vem:** 🟦 Claude (Sonnet) · 🟪 Codex · 🟨 Copilot · 🟩 Gemini · **Lucas** = du gör det själv

| # | Vad | Fil(er) | Storlek | Vem |
|---|-----|---------|---------|-----|
| 1 | Datumhjul: knappen Bäst före öppnar `<input type="date">` med dagens datum förvalt, plus Rensa. Snabbval och tre rullistor tas bort. Gäller alla användare av ExpiryPicker. | `src/components/Choice/ExpiryPicker.tsx` | 🟡 mellan | 🟦 Claude (Sonnet) |
| 2 | Snabbkoll-kortet: bort med NutritionPanel, PreferenceFeedback, mängd och kategori. Visa namn, plats-chips, Bäst före, lagerrader och knapparna Lägg in / Ta bort. Ta bort med fler exemplar ber dig välja rad. | `src/features/scan/QuickCheckSheet.tsx` | 🔴 stor | 🟦 Claude (Sonnet) |
| 3 | Ta bort dubbelskanning = Ta bort (steg 24) | `src/features/scan/QuickCheckSheet.tsx` | 🟢 liten | 🟦 Claude (Sonnet) |
| 4 | Inköpslistefrågan efter sista exemplaret blir knappen "Lägg på listan" i kvittot, bredvid Ångra (i skanningsflödet) | `QuickCheckSheet.tsx`, ev. `src/features/shopping/RestockPrompt.tsx` | 🟡 mellan | 🟦 Claude (Sonnet) |
| 5 | Receptsidan: `pantryMode: 'all'` som standard | `src/features/recipes/RecipesPage.tsx:462` | 🟢 liten | 🟦 Claude (Sonnet) |
| 6 | Tester för 1–5 (inte samma agent som skrev koden) | `*.test.tsx` intill filerna | 🟡 mellan | 🟩 Gemini (fallback: ny 🟦 Sonnet-implementer) |
| 7 | Validera: `npx tsc --noEmit`, `npx vitest run`, kolla kortet i webbläsaren (mobilvy) | – | 🟢 liten | 🟩 Gemini (validator) |

**Nivå:** Stor (5+ filer, ingen säkerhet, inga migrationer) → validator, fixa KRITISK/VIKTIG.

Senare, egen omgång: batchskanningen blir "direkt in + Ångra" (ScanBatchPage, 772 rader).

## Risker & frågor
- ⚠️ `<input type="date">` ser olika ut på dator och iPhone. På dator visas webbläsarens kalender. Det räcker eftersom appen främst körs på iPhone.
- ⚠️ ExpiryPicker används även av ItemFormPage, Inventory, AddSheet och SavedRecipesPage. Kör deras tester efter steg 1.
- ⚠️ Inga envägsdörrar: ingen migration, ingen deploy.

## Detaljer
- Mängd vid Lägg in: 1 st (`qtyType: 'count'`, `count: 1`). Mängd går fortfarande att ändra på varukortet.
- Plats: platsen från varuminnet är förvald, annars första platsen. Byt plats med chips, ett tryck.
- Lagerrad: "{antal} i {plats} · bäst före {datum}". Tryck tar bort just det exemplaret, med Ångra.
- Okänd streckkod: Försök igen och Fyll i själv som idag. Efter Fyll i själv visas samma kort.
- Fel vid sparning: inget ändras, felraden visas i kortet som idag.
