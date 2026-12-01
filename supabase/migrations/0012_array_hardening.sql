-- Skydd mot null-element och för stora arrayer (additiva constraints med nya namn, ingen data ändras).
alter table public.items add constraint items_search_terms_no_null
  check (search_terms is null or array_position(search_terms, null) is null) not valid;
alter table public.items add constraint items_search_terms_bytes
  check (search_terms is null or pg_column_size(search_terms) <= 4096) not valid;
alter table public.saved_recipes add constraint saved_recipes_ingredients_parsed_bytes
  check (ingredients_parsed is null or pg_column_size(ingredients_parsed) <= 65536) not valid;
