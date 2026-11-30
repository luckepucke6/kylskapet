-- Näringsdata från Open Food Facts sparas per vara (per 100 g/ml, Nutri-Score, NOVA).
alter table items add column if not exists nutrition jsonb;
alter table items add constraint items_nutrition_object
  check (nutrition is null or (jsonb_typeof(nutrition) = 'object' and pg_column_size(nutrition) < 4096));
