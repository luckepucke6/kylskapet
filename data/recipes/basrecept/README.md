# Basrecept för iSkafferi

400 svenska vardagsrecept (husman, vardagsmiddagar, luncher, matlåda, frukost, mellanmål och enkla efterrätter) som JSON-arrayer enligt schemat i `scripts/basrecept/validate.ts`.
Alla texter är egenskrivna för iSkafferi. Inget är kopierat eller parafraserat från ICA, Arla, Köket, Coop, Tasteline, bloggar eller kokböcker, och inga källänkar finns med.

- `basrecept-01.json`: 67 recept, `basrecept-02.json`: 67, `basrecept-03.json`: 67, `basrecept-04.json`: 67, `basrecept-05.json`: 66, `basrecept-06.json`: 66
- Kategorier: dinner 180, lunch 60, lunchbox 60, breakfast 40, snack 32, dessert 28
- Vegetariska (vegetarian eller vegan): 240

Importeras till tabellen `library_recipes` med `npm run import:basrecept`, som skapar migrationerna 0017–0022.
