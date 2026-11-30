# BottomNav

Den flytande svarta menyn längst ner, med fyra flikar och en stor plusknapp i mitten.

- Bakgrund `ink`, `radius-xl`, 68 px hög, `shadow-nav`. Svävar `space-4` ovanför skärmens nederkant med `space-4` sidomarginal.
- Flikar: Hem, Lager, Lista, Recept. Aktiv flik i `on-ink` med fylld ikon (`ph-fill`), övriga i `on-ink-muted` med `ph-bold`.
- Plusknappen: 60 px cirkel i `place-pantry`, ikon i `ink`, kant i `bg` så den ser utskuren ut. Öppnar snabbinmatningen (QuickAdd) som ett ark nerifrån.
- Recept-fliken hör till version 2; i version 1 kan den ersättas av Butik (`ph-storefront`) eller döljas.
- På dator (bredd över 900 px) blir menyn en vänsterspalt med samma ikoner och ordning.
