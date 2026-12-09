-- Gemensamma basrecept (bibliotek). Läsbara för alla inloggade, skrivs bara av migration/service role.
create table if not exists public.library_recipes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  title text not null check (char_length(title) between 1 and 200),
  -- Samma kategorier som saved_recipes (inkl. dessert, se 0009)
  category text not null default 'dinner'
    check (category in ('breakfast','lunch','dinner','snack','lunchbox','dessert')),
  portions int not null default 2 check (portions between 1 and 50),
  minutes int not null default 0 check (minutes between 0 and 1000),
  -- Nyttighet: samma värden som recipes-funktionen använder (healthy/balanced/indulgent), null = ej angiven
  health text check (health is null or health in ('healthy','balanced','indulgent')),
  tags text[] not null default '{}'
    check (cardinality(tags) <= 30 and array_position(tags, null) is null and pg_column_size(tags) <= 4096),
  diets text[] not null default '{}'
    check (cardinality(diets) <= 30 and array_position(diets, null) is null and pg_column_size(diets) <= 4096),
  -- Råtext för ingredienser och strukturerad form (som saved_recipes)
  ingredients text[] not null default '{}'
    check (cardinality(ingredients) <= 60 and array_position(ingredients, null) is null and pg_column_size(ingredients) <= 16384),
  ingredients_parsed jsonb
    check (ingredients_parsed is null or (jsonb_typeof(ingredients_parsed) = 'array'
      and jsonb_array_length(ingredients_parsed) <= 100
      and pg_column_size(ingredients_parsed) <= 65536)),
  steps text[] not null default '{}'
    check (cardinality(steps) <= 40 and array_position(steps, null) is null and pg_column_size(steps) <= 32768),
  source text not null default 'basrecept' check (char_length(source) between 1 and 100),
  source_url text check (source_url is null or char_length(source_url) <= 2000),
  license text check (license is null or char_length(license) <= 200),
  created_at timestamptz not null default now()
);

create index if not exists library_recipes_category_idx on public.library_recipes (category);
create index if not exists library_recipes_tags_idx on public.library_recipes using gin (tags);

-- RLS: bara läsning för inloggade. Inga skrivpolicyer.
alter table public.library_recipes enable row level security;
drop policy if exists library_recipes_select on public.library_recipes;
create policy library_recipes_select on public.library_recipes
  for select to authenticated using (true);
revoke all on public.library_recipes from anon, authenticated;
grant select on public.library_recipes to authenticated;
