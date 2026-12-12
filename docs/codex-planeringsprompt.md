# Prompt till Codex: planera förbättringar av Skafferiappen

Kopiera allt under linjen till Codex (`codex` i terminalen, startad i projektmappen `/Users/lucaslindh/kylskåpet`, så att den kan läsa filerna). Fyll i avsnitt 7 med dina önskemål först.

---

Du är en erfaren produktutvecklare och arkitekt. Hjälp mig planera förbättringar av min app. Du ska INTE skriva kod nu, bara planera. Planen ska sedan lämnas över till Claude Code, som bygger den. Du får läsa filer men ska inte ändra något utom att spara planfilen. Skriv på svenska.

## 1. Appen

Skafferiappen (visas som "iSkafferi") är en privat hushållsapp för att hålla koll på matlagret hemma. Den används av mig och mitt hushåll, främst på iPad och mobil, som en PWA installerad från GitHub Pages.

Funktioner idag:
- Lager: varor på platser (kyl, frys, skafferi m.fl.). Varje vara har kategori, mängd som antal, nivå (0 till 4, "tom" till "full") eller vikt/volym (g/ml), samt valfritt bäst före-datum.
- Skanna flera (`/skanna`): streckkodsskanner som lägger varor i en kö. Okända streckkoder kan räddas manuellt. Bäst före och mängd kan fyllas i direkt på varje rad. "Lägg till alla" sparar hela kön i ett anrop.
- Inköpslista (`/lista`), skanna för att bocka av, godkänn inläggning i skafferiet.
- Recept (`/recept`, `/recept/sparade`): förslag via Edge Function utifrån vad som finns hemma, import från länk, "Har hemma / Saknas", avdrag vid tillagning.
- Matsedel (`/matsedel`), Alltid hemma / grundvaror (`/grundvaror`), hushåll och inbjudan (`/hushall`), inställningar med allergier och kost (`/installningar`), utskrift/JSON-export (`/lager/utskrift`).
- Nollställ lagret (migration 0027), versionsetikett "v.N" uppe till höger (antal commits).

## 2. Teknik

- React + TypeScript, Vite, TanStack Query, react-router, vitest, Tailwind plus egna CSS-klasser (`sk-*`) och designtokens.
- Backend: Supabase (Postgres, RLS, RPC-funktioner, Edge Functions i Deno). Migrationer i `supabase/migrations/` (senast 0028).
- Skanningskön ligger i localStorage per hushåll (`src/features/scan/batchQueue.ts`).
- Hosting: GitHub Pages via `.github/workflows/pages.yml` (kör `npm test` och `npm run build` vid push till main). Produktionsdatabasen är samma som den jag använder dagligen.

## 3. Läs först (om du har filåtkomst)

- `PROGRESS.md` (läge, beslut, loggen)
- `design-system/` (tokens, regler) och `docs/plans/`, `docs/research/`, `docs/skanner/`
- `src/App.tsx` (alla rutter), `src/features/*` (en mapp per område), `src/components/*` (delade komponenter)
- `supabase/migrations/` (datamodellen, särskilt RPC:erna `add_scanned_items_v2` och lagerfunktionerna)
Har du inte filåtkomst: fråga mig efter exakt de filer du behöver i stället för att gissa.

## 4. Regler planen måste följa

- Svenskt gränssnitt. Inga utropstecken i texter. Inga emoji som ikoner (egna linjeikoner finns).
- Använd designsystemets tokens och befintliga komponenter. Hitta inte på nya färger, typsnitt eller avstånd. Tryckytor minst 48 x 56 px.
- Databasändringar bara som nya, additiva migrationer. Aldrig `supabase db push` (remote-historiken använder tidsstämplar, lokala filer är numrerade). Migrationer körs som en enskild fil med `supabase db query` och bara efter mitt OK. Markera varje migrationssteg tydligt.
- Säkerhet: RLS och hushållsisolering får inte försvagas. Validering ska göras både i klienten och i databasen.
- Inget får committas, pushas eller migreras utan mitt OK.
- Varje steg ska ha tester. Den som skriver koden skriver inte testerna.
- Små, självständiga steg som var för sig kan levereras och verifieras. Inga stora omskrivningar.

## 5. Hur du ska arbeta

1. Ställ först högst 5 följdfrågor om något i mina önskemål (avsnitt 7) är otydligt. Vänta på svar.
2. Ge sedan en plan, inte kod.
3. Om en del är en designfråga (UI, flöde), föreslå 2 alternativ med en rekommendation. Håll dig inom designsystemet.
4. Flagga risker: datamodell, migrering, att något går sönder för befintlig data, offline/kö, säkerhet.

## 6. Önskat format på planen

Börja med TL;DR (högst 3 meningar), ett enkelt textdiagram över hur delarna hänger ihop, och sedan en tabell:

| # | Vad | Filer | Storlek (liten/mellan/stor) | Beroende av | Migration? | Tester |

Därunder, per steg: mål, vad som ändras, acceptanskriterier ("klart när ..."), vad som ska testas och hur jag själv ser att det fungerar på iPad. Ordna stegen så att varje steg kan mergas för sig. Märk steg som kräver databasmigrering, rör säkerhet eller datamodell med "KRITISK". Avsluta med risker/öppna frågor (högst 5) och en föreslagen ordning.

Spara slutresultatet som en markdown-fil i `docs/plans/` (t.ex. `docs/plans/2026-12-XX-forbattringar.md`) om du kan skriva filer, annars skriv ut den så att jag kan kopiera den.

## 7. Mina önskemål (fyll i)

- (Lista här allt du vill fixa. Skriv gärna vad du ser eller stör dig på, per skärm, och hur du helst vill ha det. Prioritera med 1 = viktigast.)
- 1.
- 2.
- 3.
