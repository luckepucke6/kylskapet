-- Sökbara nyckelord per vara (från Open Food Facts-kategorier). Additiv, valfri kolumn.
alter table public.items add column if not exists search_terms text[];
alter table public.items add constraint items_search_terms_size
  check (search_terms is null or cardinality(search_terms) <= 30);
