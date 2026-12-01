-- Strukturerade ingredienser (namn, mängd, enhet) för sparade recept. Valfri, additiv kolumn.
alter table public.saved_recipes add column if not exists ingredients_parsed jsonb;
alter table public.saved_recipes drop constraint if exists saved_recipes_ingredients_parsed_check;
alter table public.saved_recipes add constraint saved_recipes_ingredients_parsed_check
  check (ingredients_parsed is null or (jsonb_typeof(ingredients_parsed) = 'array' and jsonb_array_length(ingredients_parsed) <= 100));
