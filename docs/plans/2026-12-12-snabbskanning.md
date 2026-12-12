# Plan: snabb nivå och bäst före vid skanning + nollställ lagret

## Context
Lucas ska skanna in hela köket med Bluetooth-skannern (iPad i första hand, även iPhone). Mycket är öppnat och halvfullt, så det måste gå snabbt att ange hur mycket som är kvar och bäst före utan att öppna arket "Fyll i". Han vill också kunna börja om från ett tomt lager utan att förlora produktcachen (namn, bild, kategori, plats per streckkod).

## TL;DR
Varje skannad fysisk vara blir en egen rad i "Skanna flera" (oöppnade av samma sort räknas ihop) och får en snabbpanel längst ner på skärmen. Där väljer man först nivån (Oöppnad, Full, ¾, ½ eller ¼) med ett tryck eller ett tumdrag och sedan bäst före ("Finns" eller "Finns inte"). Panelen är inte en dialog, så skannern fortsätter ta emot koder medan man fyller i. I Inställningar läggs "Nollställ lagret" till: varorna kopieras till en säkerhetskopia (den senaste sparas i 30 dagar, med "Ångra") och tas sedan bort. Produkterna, platserna och allt annat ligger kvar.

## Översikt
```
BT-skanner ─► useBarcodeInput ─► ScanBatchPage ─► batchQueue
                (pausas bara av modal/fält)          ├─ rows[]  (id, barcode, quick: level → expiry → done)
                                                     └─ lookups{barcode} (ett uppslag per kod, max 3 samtidigt)
                                                   │
                                                   ▼
                                     QuickEntryPanel (fast längst ner, ej modal)
                                     1) Nivå: Oöppnad | Full | ¾ | ½ | ¼   (tryck/drag)
                                     2) Bäst före: Finns → snabbval | Finns inte
                                                   │
                                     "Lägg till alla" ─► add_scanned_items_v2 (oförändrad)

Inställningar ─► ResetInventoryDialog (antal + skriv NOLLSTÄLL) ─► JSON-nedladdning
              ─► rpc reset_inventory(hh, väntat antal, 'NOLLSTÄLL')
                   ├─ fyller på products från items med streckkod (on conflict do nothing)
                   ├─ kopierar items → inventory_resets (senaste, 30 dagar)
                   └─ delete items (RLS, eget hushåll)
              ─► rpc restore_inventory_reset(hh)  ("Ångra senaste nollställning")
```

## Steg
| # | Vad | Fil(er) | Storlek | Vem |
|---|-----|---------|---------|-----|
| 0 | Branch `feat/snabbskanning` från main | – | 🟢 | 🟦 Claude |
| 1 | Migration 0027: tabell `inventory_resets` + RLS, RPC `reset_inventory` och `restore_inventory_reset`, påfyllning av products. **Skrivs, körs inte.** | `supabase/migrations/0027_inventory_reset.sql` | 🟡 | 🟦 Claude |
| 2 | Kön per exemplar: rader med eget `id`, uppslag delat per streckkod, uppräkning bara av senaste Oöppnad-rad, `quick` per rad, åtgärder via id, migrering av gammal sparad kö | `src/features/scan/batchQueue.ts`, `scanDetails.ts` | 🔴 | 🟨 Copilot (reserv 🟪 Codex) |
| 3 | `QuickEntryPanel` (nivå med tryck och drag, sedan bäst före) i fasta bottenfältet, "Hittade" grupperat per produkt med en underrad per exemplar (egen "Fyll i" och ta bort), uppslag per unik kod, "Lägg till alla" en post per rad | `src/features/scan/QuickEntryPanel.tsx`, `ScanBatchPage.tsx`, `ScanEntrySheet.tsx`, `src/styles/components.css` | 🔴 | 🟨 Copilot |
| 4 | Nollställ i Inställningar: avsnitt, dialog (antal + NOLLSTÄLL), JSON-nedladdning före, "Ångra senaste nollställning", API-funktioner | `src/features/settings/SettingsPage.tsx`, `src/features/settings/ResetInventoryDialog.tsx`, `src/features/inventory/resetApi.ts` | 🟡 | 🟨 Copilot |
| 5 | Tester (oberoende): kön (se listan under Detaljer → Kön), panelen (tryck, drag, Finns/Finns inte, skanning under ifyllnad), grupperingen, dialogen, API:t | `*.test.ts(x)` bredvid filerna | 🟡 | 🟩 Gemini (reserv 🟪 Codex) |
| 6 | Validering och Kritisk granskning: validator, agy-reviewer och codex-reviewer, en gång var. Fixa KRITISK och VIKTIG. | – | 🟡 | 🟩 + 🟪 |
| 7 | Kör 0027 efter ditt OK (en fil, aldrig `db push`) och verifiera funktionerna och rättigheterna | – | 🟢 | 🟦 Claude |
| 8 | Webbläsartest i 1024 och 390 + nollställningen från början till slut, unslop-audit, PROGRESS.md | – | 🟡 | 🟦 Claude |

**Nivå: Kritisk** (raderar data, RPC och RLS, ny tabell).

## Risker & frågor
- ⚠️ Skannar du samma kod två gånger innan du hunnit välja nivå på den första blir det två rader som båda ska besvaras. Det är avsiktligt (det kan vara två olika exemplar), men 10 oöppnade burkar i snabb följd blir 10 rader tills du valt Oöppnad på den första. Från den andra skanningen efter valet räknas de ihop.
- ⚠️ Nollställningen gäller hela hushållet, alltså även varor som en annan medlem har lagt in. Länkarna från inköpslistan och skanningshistoriken (`shopping_items.item_id`, `scan_events.item_id`) blir null, och "Ångra" återställer inte länkarna (raderna i listan och historiken ligger kvar).
- ⚠️ "Välj datum" i ExpiryPicker använder rullistor. Medan en rullista har fokus pausar skannern, så panelen tar bort fokus när ett datum är valt.

## Detaljer

### Flaggor du bad om
- **Tryckytor på iPad:** knapparna i panelen ska vara minst 56 px höga och minst 48 px breda, med en modifierare `.sk-lvlpick--quick` som bara använder befintliga tokens (`--radius-*`, `--color-*`, befintliga avstånd 8/12 px). Inga nya färger.
- **En hand:** panelen ligger i det fasta bottenfältet ovanför "Lägg till alla", inom räckhåll för tummen på både iPad (i båda orienteringarna) och iPhone. Bäst före-steget visar bara två stora knappar. Väljer man "Finns" byts de mot snabbvalen (3 dagar, 1 vecka, 2 veckor, 1 månad, Välj datum).
- **Nästa skanning medan en rad fylls i:** panelen är inte en modal och har inga textfält, så `isBlocked()` i `useBarcodeInput.ts` släpper igenom skanningen. En ny träff hamnar sist i turordningen, och panelen visar "N till väntar". Panelen följer alltid den äldsta raden som inte är klar, så den byter inte rad mitt i ett tryck. Rader som inte är klara läggs in med standardvärden (Oöppnad = 1 st, inget datum) om man trycker "Lägg till alla". Arket "Fyll i" pausar fortfarande skanningen som i dag.

### Nivåvalet (ditt val: Oöppnad + 4 nivåer)
| Knapp | Sparas som |
|---|---|
| Oöppnad | `qtyType 'count'`, antal = antal skanningar (slås ihop med samma vara, plats och datum, som i dag) |
| Full | `qtyType 'level'`, level 4 |
| ¾ | level 3 |
| ½ | level 2 |
| ¼ (nästan slut) | level 1 |

Slut (0) går inte att välja vid inskanning. Dra: `pointerdown` på gruppen, `pointermove` markerar knappen under fingret (`document.elementFromPoint`) och `pointerup` sparar. Ett tryck är samma sak som ett drag utan rörelse. `touch-action: none` på gruppen gör att sidan inte scrollar under draget. Pilar och Enter fungerar via den befintliga `handleRadioGroupKeyDown`, men inga sifferkortkommandon läggs till.

### Kön (`batchQueue.ts`): en rad per fysisk vara
**Tillstånd**
```ts
type BatchRow = { id: string; barcode: string; count: number; quick: 'level'|'expiry'|'done'; details?: BatchEntryDetails }
type BatchLookup = { status: 'pending'|'loading'|'found'|'unknown'|'error'; product?: ...; error?: string }
type BatchQueueState = { rows: BatchRow[]; lookups: Record<string, BatchLookup>; requestId?: string }
```
- Varje rad har ett eget `id` (`crypto.randomUUID()`). Alla åtgärder som gäller en rad (`quickLevel`, `quickExpiry`, `quickSkipExpiry`, `setDetails`, `remove`, `removeMany`) tar `id`.
- Produktuppslaget ligger i `lookups`, ett per streckkod. Åtgärderna `start`, `resolve`, `fail` och `rescue` tar `barcode` och gäller därför alla rader med koden. Ett nytt uppslag startas bara när koden saknas i `lookups`. De 3 parallella uppslagen räknas på unika koder, så inga extra anrop görs mot Open Food Facts. När den sista raden med en kod tas bort tas också dess uppslag bort.

**Skanning (`scan`)**
1. Hitta den SENASTE raden med samma streckkod.
2. Om den har `details.qtyType === 'count'` (Oöppnad) och `quick` är `'expiry'` eller `'done'`: räkna upp `count` och `details.count` med 1. Ingen ny rad.
3. Annars (ingen rad, raden väntar på nivå, eller nivå Full/¾/½/¼, eller vikt via "Fyll i"): skapa en ny rad med `count: 1` och `quick: 'level'`.

**Snabbstegen**
- `quickLevel(id, choice)` sätter `details` (utgår från `defaultDetails`): Oöppnad ger `qtyType 'count'` och `count = row.count`, medan en nivå ger `qtyType 'level'` och `count 1`. Raden går vidare till `'expiry'`. `quickExpiry(id, date)` och `quickSkipExpiry(id)` går till `'done'`. `setDetails` från "Fyll i" sätter också `'done'`.
- Alla åtgärder som ändrar rader ignoreras när `requestId` är satt (sparning pågår), precis som `setDetails` i dag.
- Aktiv rad i panelen = äldsta raden vars uppslag är `found` och som inte är `'done'`. "N till väntar" räknar sådana rader (exklusive den aktiva).

**Lista och "Lägg till alla"**
- "Hittade": rader grupperas på streckkod under produktens namn och bild (i den ordning koden först skannades). Varje exemplar är en underrad med sammanfattning (`½`, `Oöppnad · 2 st`, `Full · bäst före 19 dec.`) och egna knappar "Fyll i" och ta bort. Okända grupperas på samma sätt, och "rädda" gäller koden.
- "Lägg till alla" skickar en post per rad till `add_scanned_items_v2`, med `scans = row.count`. RPC:n går igenom posterna i tur och ordning, så count-rader med samma kod, plats och datum slås ihop även inom samma anrop, och level-rader blir var sin vara (kontrollerat i 0026). Ingen migration behövs.

**sessionStorage**
- Ny form: `{ version: 2, rows, lookups }`. Vid restore av en gammal kö (en array av poster med `barcode` som nyckel och utan `id`) får varje post ett nytt `id`, `quick: 'done'`, och `count`/`details` behålls. Uppslaget läggs i `lookups` (`loading` blir `pending` så att det körs om). Inget går förlorat.
- `isBatchEntryDetails`/`restoreEntry` utökas med `id` och `quick`.

**Tester i kön (steg 5)**
- Två skanningar av samma kod (utan val) → två rader.
- Oöppnad på första raden + ny skanning → en rad med `count 2` och `details.count 2`.
- ½ på första raden + ny skanning → ny rad med `quick 'level'`.
- Bara den SENASTE raden räknas upp (Oöppnad, ½, ny skanning → ny rad, inte uppräkning av den första).
- Ett enda uppslag per kod: tre skanningar av samma kod ger ett `start`, och `resolve` sätter produkten för alla raderna.
- `remove(id)` tar bort en rad och lämnar de andra med samma kod. Den sista raden tar också bort uppslaget.
- Restore av gammal kö (barcode-nyckel, inget `id`) → rader med id, `quick 'done'`, antal och detaljer kvar.
- "Lägg till alla" bygger en post per rad.

### Migration 0027 (security invoker, RLS gäller)
```sql
create table public.inventory_resets (
  household_id uuid primary key references households(id) on delete cascade,  -- bara senaste
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  item_count int not null,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
-- RLS: select/insert/update/delete för is_member(household_id); revoke från anon.

reset_inventory(p_household_id uuid, p_expected_count int, p_confirm text) returns int
  -- 1) p_confirm = 'NOLLSTÄLL' och is_member, annars fel
  -- 2) lås hushållets items (for update); count <> p_expected_count → fel "Lagret ändrades, försök igen"
  -- 3) insert into products (...) select ... from items där barcode ~ '^\d{8,14}$'
  --    (source 'manual', nutrition_status 'incomplete', default_place_id = place_id,
  --     default_location = places.kind om inte 'custom') on conflict do nothing;
  --    befintliga produkter med default_place_id null får platsen från varan
  -- 4) upsert inventory_resets med jsonb_agg(to_jsonb(items)) (ersätter förra kopian)
  -- 5) delete from items where household_id = p_household_id; return antal

restore_inventory_reset(p_household_id uuid) returns jsonb {restored, skipped}
  -- kopia äldre än 30 dagar → fel; insert med samma id, hoppa över rader vars plats
  -- inte finns kvar eller vars id redan finns; ta sedan bort kopian
```
Grants: execute bara för authenticated. Rensningen efter 30 dagar sker när någon av funktionerna anropas (ingen cron). Påfyllningen i steg 3 betyder att även varor du lade in för hand med streckkod (utan products-rad) känns igen efter nollställningen.

### Vad nollställningen påverkar
- **Raderas:** `items` för hushållet.
- **Blir null (raden ligger kvar):** `shopping_items.item_id`, `scan_events.item_id` (FK `on delete set null`).
- **Rörs inte:** `products` (fylls bara på), `places`, `staples`, `shopping_items`, `saved_recipes`, `library_recipes`, `meal_plan_entries`, `household_settings`, kvoterna, `scan_batches`. Inget annat i migrationerna pekar på `items` (kontrollerat med grep). Recepten matchas mot varor på namn, så "Har hemma" visar bara "Saknas" tills du har skannat in igen.

### Inställningar
Nytt kort sist på sidan, med den feta rubriken "Börja om med lagret" och texten "Tar bort alla N varor i lagret. Produkter, platser, recept, matsedel och inköpslista ligger kvar." Knappen "Nollställ lagret…" öppnar `ResetInventoryDialog` (BottomSheet). Där står antalet varor, och ett fält ska innehålla `NOLLSTÄLL` (trimmat, stora bokstäver krävs) innan den röda knappen aktiveras. När man trycker laddas först en JSON-fil ner (`skafferi-lager-YYYY-MM-DD.json`, via befintliga `exportInventory.ts`), sedan anropas RPC:n och items-frågorna ogiltigförklaras. Om det finns en kopia visar kortet "Ångra senaste nollställning (N varor, datum)".

### Verifiering
- `npx vitest run src/features/scan src/features/settings src/features/inventory`, `npx tsc -b`, och `npm run build` sist.
- Efter OK: `npx supabase@latest db query --remote --yes -f supabase/migrations/0027_inventory_reset.sql --agent no`. Kontrollera sedan funktionerna och att authenticated har execute men inte anon.
- Webbläsaren i 1024×768 och 390×844 (simulatorn för skannern): skanna 3 koder i följd medan panelen är öppen, skanna samma kod två gånger och ge dem ½ och Oöppnad (två underrader under samma produkt), skanna den igen (Oöppnad blir 2 st), tryck på en nivå, dra en nivå, välj Finns → 1 vecka och Finns inte, mät tryckytorna med JS och kör "Lägg till alla".
- Nollställningen: skanna en vara (sätt plats och kategori), nollställ, kontrollera att lagret är tomt och att JSON-filen laddades ner, skanna samma kod och se att den känns igen med samma plats och kategori, testa Ångra. Gör samma sak med en vara som är inlagd för hand med streckkod och inte har någon products-rad.
- PROGRESS.md uppdateras efter varje steg. Ingen commit, push eller migration utan ditt OK.

Planen är ganska stor – vill du att jag kör /visuell-plan så du får en visuell översikt?
