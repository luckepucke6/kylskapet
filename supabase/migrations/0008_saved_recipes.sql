-- Egna och sparade recept (manuella, från länk/foto eller favoritmarkerade AI-förslag).
create table saved_recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  category text not null default 'dinner'
    check (category in ('breakfast','lunch','dinner','snack','lunchbox')),
  portions int not null default 2 check (portions between 1 and 50),
  minutes int not null default 0 check (minutes between 0 and 1000),
  ingredients text[] not null default '{}' check (cardinality(ingredients) <= 60),
  steps text[] not null default '{}' check (cardinality(steps) <= 40),
  source text not null default 'manual' check (source in ('manual','link','photo','ai')),
  source_url text check (source_url is null or char_length(source_url) <= 2000),
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index saved_recipes_household_idx on saved_recipes (household_id, favorite desc, title);
alter table saved_recipes enable row level security;
create policy saved_recipes_all on saved_recipes
  for all to authenticated using (is_member(household_id)) with check (is_member(household_id));
create trigger saved_recipes_set_updated_at
  before update on saved_recipes
  for each row execute function set_updated_at();
