# Receptkällor med fri licens för iSkafferi

Research: 2026-12-08. Licenser och villkor är kontrollerade mot källor men ska verifieras på källsidan innan produktion. Punkter markerade "behöver kollas" är osäkra.

## TL;DR

- **Rekommendation:** Bygg `library_recipes` på **Wikibooks (sv + en, CC BY-SA 4.0)** och **Projekt Runeberg** (gamla kokböcker, public domain, efter kontroll av dödsår). Lägg till **Wikidata (CC0)** för ingrediensgrafen och **Livsmedelsverket (CC BY 4.0)** samt **Open Food Facts (ODbL)** för näringsdata.
- **Undvik i kommersiell app:** RecipeNLG, Recipe1M/+ (NC), Food.com/Kaggle (© Original Authors), Open Recipes (skrapat, saknar steg), TheMealDB gratisnivå (förbjuder appbutiker).
- **Inget färdigt svenskt CC0/CC BY-dataset med mängd+enhet+steg finns.** Strukturering kräver ett engångssteg (parsning, LLM-stöd eller eget innehåll).
- **Share-alike-risk:** Wikibooks-recept som bearbetas måste ligga under CC BY-SA 4.0. Hanteras som separat innehållsdata, men behöver juridisk bedömning före kommersialisering.
- **Eget innehåll** (egna basrecept) är den enda källa som ger full kontroll över licensen.

## Tabell

| Källa | Licens | Kommersiellt OK? | Språk | Antal | Strukturerade ingredienser | Kommentar |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [Wikibooks Kokboken](https://sv.wikibooks.org/wiki/Kokboken) | CC BY-SA 4.0 (äldre text även GFDL) | **Ja** (BY + SA) | Svenska | ~390 sidor (färre kompletta recept) | Nej (wikitext-punktlistor, svenska mått dl/msk/tsk/g) | Bilder har egna licenser per fil, behöver kollas. Bra för svensk husmanskost, litet utbud. |
| [Wikibooks Cookbook](https://en.wikibooks.org/wiki/Cookbook) | CC BY-SA 4.0 | **Ja** (BY + SA) | Engelska | ~3 800 sidor | Nej (blandade mått: cups, oz, metriskt) | Ojämn community-kvalitet, god grund för basrätter. |
| [Projekt Runeberg](https://runeberg.org/) (t.ex. [Iduns kokbok 1911](https://runeberg.org/idunskok/)) | Public domain (>70 år efter upphovsmannens död) | **Ja, per bok** (kontrollera dödsår) | Svenska (äldre) | Flera tusen totalt, ~1 200 i Iduns kokbok | Nej (OCR-löptext, dl/msk/tsk/gr/kkp i Iduns) | Bäst fria svenska källa för husmanskost. Kräver OCR-rensning och modernisering. Östman d. 1933 (fri 2004), Hagdahl d. 1897 (fri). |
| [Project Gutenberg](https://www.gutenberg.org/) (kategori Cookbooks) | US public domain + PG-licens | **Villkorat**: måste även vara fri i EU (70 år) och varumärket "Project Gutenberg" tas bort | Mest engelska, få svenska | Hundratals böcker, få svenska | Nej (fritext) | Gutenbergs fri-status följer amerikansk lag. Ex. Zeniths Kokbok (1915, Anna Borgh): dödsår behöver kollas. |
| [Wikidata](https://www.wikidata.org/wiki/Q746549) (maträtter, ingredienser) | CC0 1.0 | **Ja** (inga krav) | Flerspråkig, inkl. svenska etiketter | ~10–15k rätter, inga steg | Nej (endast ingrediens-Q-ID, inga mängder) | Bra för synonymer, kategorier, substitut (svenska namn). Kan inte ersätta recepttexter. |
| [Livsmedelsverket Livsmedelsdatabasen](https://www.livsmedelsverket.se/om-oss/oppna-data/livsmedelsdata) | CC BY 4.0 | **Ja** (källangivelse + licenslänk + markera ändringar) | Svenska och engelska | ~2 500 livsmedel/rätter | Delvis: gram per 100 g ätlig del, inga dl/msk/stycken | Ingen receptdatabas. Användbar för näringsberäkning efter mappning till gram. Se avsnittet nedan. |
| [Open Food Facts](https://world.openfoodfacts.org/data) | ODbL 1.0 (data), DbCL 1.0 (poster), CC BY-SA 3.0 (bilder) | **Ja** (attribution; share-alike på publicerad databas) | Flerspråkig, inkl. svenska | 0 recept, ~3 M+ produkter | Ja för förpackade varor (streckkod, nutriments per 100 g, ingredienser) | Guldstandard för EAN/näring/allergener. Produktbilder har separat licens. Redan integrerat i appen. |
| [Recipe1M / Recipe1M+](http://pic2recipe.csail.mit.edu/) | CC BY-NC-SA 4.0 | **Nej** (NC) | Engelska | ~1,03 miljoner | Nej (råa textrader) | Forskningsdata, kommersiell licens kräver separat avtal. |
| [RecipeNLG](https://recipenlg.cs.put.poznan.pl/) | Forskningslicens (NC, "non-commercial research and educational purposes") | **Nej** | Engelska | ~2,2 miljoner | Delvis (NER-namn utan mängd; råtexter med amerikanska mått) | Ärver Recipe1M+-begränsningar. Ej för kommersiell app. |
| [Food.com (Kaggle)](https://www.kaggle.com/datasets/shuyangli94/food-com-recipes-and-user-interactions) | "Data files © Original Authors" | **Nej / oklar** | Engelska | ~231 600 (RAW) | Nej (RAW saknar mängder och enheter) | Skrapad data utan öppen licens. Undvik. |
| [Open Recipes](https://github.com/fictivekin/openrecipes) | CC BY 3.0 (deklarerad 2013, ifrågasatt) | **Oklar, hög risk** | Engelska | ~173 000 poster | Nej (Schema.org-strängar) | Skrapat från kommersiella sajter. Saknar tillagningssteg helt. Avråds. |
| [TheMealDB](https://www.themealdb.com/api.php) | Proprietära villkor (TheDataDB Ltd.) | **Nej** på gratisnivå (nyckel 1 förbjuder appbutiker). Betald nivå: behöver kollas | Engelska | ~300–400 | Halvt (strMeasure1–20 som fritext) | Villkoren för lagring av cachad data efter avslutad betalning behöver kollas med leverantören. |
| [Svenska Wikisource, kokböcker](https://sv.wikisource.org/wiki/Kategori:Kokb%C3%B6cker) | Verk: public domain; utgåva: CC BY-SA 4.0 | **Ja** (BY-SA för utgåvan) | Svenska (1700–1800-tal) | Några hundra, behöver kollas | Nej | Gammal svenska, mått (lod, skålpund). Svårare att moderniseras. |
| [Mat.se](https://www.mat.se/) (Mathem/Axfood) | Upphovsrätt och katalogskydd | **Nej** | Svenska | Tusentals (ej tillgängligt) | Ej tillämpligt | Ej öppen källa, ej kopierbar. Behöver kollas om sajten fortfarande är aktiv. |
| MatLust (Södertälje) | Ingen öppen licens publicerad (behöver kollas) | **Nej/behöver kollas** | Svenska | Tiotal–hundratal i PDF | Nej | Utgivare behöver tillfrågas om tillstånd. |
| Kommunala skolkokböcker (t.ex. Uppsala) | Ingen öppen licens (behöver kollas) | **Nej/behöver kollas** | Svenska | Tiotal–hundratal per kommun | Nej (HTML/PDF) | Kommunala matdata på dataportal.se (NSÖD/Open Meal) innehåller menyer, inte recept. |
| Konsumentverket, 30-dagarsmatsedel | Myndighetens villkor (ej CC) | **Nej/behöver kollas** | Svenska | ~30–60 | Nej (PDF) | Får inte säljas vidare utan tillstånd. |
| RISE Öppna listan (klimat) | RISE egna villkor | Ja (med källangivelse) | Svenska | 0 recept (~40 varor) | Ja, kg CO2e per kg | Endast Öppna listan är fri, inte hela klimatdatabasen. Inte recept. |

## Livsmedelsverket

**Vad som erbjuds öppet**
- **Livsmedelsdatabasen:** ca 2 500 generiska livsmedel och rätter, över 50 näringsämnen per 100 g ätlig del. Licens: **CC BY 4.0**.
- **REST-API** (JSON, ingen API-nyckel): stöd för `offset`, `limit`, `sprak` (1 = svenska, 2 = engelska). Endpoints:
  - `GET /api/v1/api-info`
  - `GET /api/v1/livsmedel` (lista)
  - `GET /api/v1/livsmedel/{nummer}`
  - `GET /api/v1/livsmedel/{nummer}/naringsvarden`
  - `GET /api/v1/livsmedel/{nummer}/ingredienser` och `/ravaror` (sammansatta rätter: råvaror, viktförändring, retention)
  - `GET /api/v1/livsmedel/{nummer}/klassificeringar` (FoodEx2, LanguaL)
- **Excel-export** av hela databasen via "Sök näringsinnehåll". Exakt kolumnlista behöver kollas.
- Riskklassning/kodverk har ett eget API. Äldre matvaneundersökningar (Riksmaten) finns i dataportalen men utan aktivt API.

**Användbart för näringsberäkning per recept?** Ja, med villkor:
1. Recepten behöver mappas till livsmedelsnummer och nettovikt i gram.
2. Volymmått (dl, msk, tsk) och styckevikter (1 lök) saknas. Appen behöver egna omräkningstabeller.
3. Värdena gäller ätlig del. Avfall (skal, ben) och tillagningsförluster måste hanteras.
4. Fritextnamn ("grädde", "olja") måste matchas mot generiska poster.
5. Det finns ingen fritextsökning i API:et och ingen EAN. Synka hela tabellen lokalt i stället för att anropa från klienten.

**Recept:** Livsmedelsverket har inget receptbibliotek. "Maträtterna" är schablonberäknade rätter för kostundersökningar.

**Portionsguiden:** Bildserier och portionsnyckel omfattas av upphovsrättslagen (1960:729). Kopiering eller spridning i app kräver tillstånd. Licensen för PDF:erna om volymvikter behöver kollas.

**Attribution (CC BY 4.0):** ange Livsmedelsverket som källa, länka till licensen, markera egna bearbetningar, och antyd inte att Livsmedelsverket stödjer appen.

## Källänkar

- Livsmedelsverket öppna data: https://www.livsmedelsverket.se/om-oss/oppna-data
- Livsmedelsdata: https://www.livsmedelsverket.se/om-oss/oppna-data/livsmedelsdata
- Swagger UI: https://dataportal.livsmedelsverket.se/livsmedel/swagger/index.html
- OpenAPI JSON: https://dataportal.livsmedelsverket.se/livsmedel/swagger/v1/swagger.json
- Sök näringsinnehåll (Excel): https://soknaringsinnehall.livsmedelsverket.se/
- Om Livsmedelsdatabasen: https://www.livsmedelsverket.se/livsmedel-och-innehall/naringsamnen/livsmedelsdatabasen
- Riskklassning/kodverk OpenAPI: https://dataportal.livsmedelsverket.se/riskklassningkodverk/swagger/v1/swagger.json
- Sveriges dataportal: https://www.dataportal.se/
- Wikibooks Kokboken: https://sv.wikibooks.org/wiki/Kokboken
- Wikibooks Cookbook: https://en.wikibooks.org/wiki/Cookbook
- Wikimedia-dumpar: https://dumps.wikimedia.org/svwikibooks/ och https://dumps.wikimedia.org/enwikibooks/
- CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/
- Projekt Runeberg: https://runeberg.org/ , Iduns kokbok: https://runeberg.org/idunskok/ , kokböcker-tema: https://runeberg.org/tema/cooking.html
- Project Gutenberg, kokböcker: https://www.gutenberg.org/ , licens: https://www.gutenberg.org/policy/license.html
- Wikidata, dish (Q746549): https://www.wikidata.org/wiki/Q746549 , SPARQL: https://query.wikidata.org/
- Open Food Facts data: https://world.openfoodfacts.org/data , legal: https://world.openfoodfacts.org/legal
- Recipe1M: http://pic2recipe.csail.mit.edu/
- RecipeNLG: https://recipenlg.cs.put.poznan.pl/ , HF: https://huggingface.co/datasets/mbien/recipe_nlg
- Food.com (Kaggle): https://www.kaggle.com/datasets/shuyangli94/food-com-recipes-and-user-interactions
- Open Recipes: https://github.com/fictivekin/openrecipes
- TheMealDB: https://www.themealdb.com/api.php
- Svenska Wikisource kokböcker: https://sv.wikisource.org/wiki/Kategori:Kokb%C3%B6cker
- Konsumentverket: https://www.konsumentverket.se
- RISE Öppna listan: https://www.ri.se
