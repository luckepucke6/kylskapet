-- Produktcache per hushåll: streckkod -> produkt (från Open Food Facts, AI-foto eller manuell inmatning).
-- Additiv och idempotent. Körs inte automatiskt.

do $$
begin
  if not exists (select 1 from pg_type where typname = 'product_source') then
    create type public.product_source as enum ('off','ai','manual');
  end if;
  if not exists (select 1 from pg_type where typname = 'nutrition_status') then
    create type public.nutrition_status as enum ('ok','incomplete','suspect');
  end if;
end $$;

create table if not exists public.products (
  household_id uuid not null references public.households(id) on delete cascade,
  barcode text not null check (barcode ~ '^\d{8,14}$'),
  name text not null check (char_length(name) between 1 and 100),
  brand text check (char_length(brand) <= 80),
  -- {kcal,protein,carbs,fat,sugar,salt,fiber} per 100 g
  base_nutrition jsonb not null default '{}'::jsonb
    check (jsonb_typeof(base_nutrition) = 'object' and pg_column_size(base_nutrition) < 2048),
  nutriscore text check (nutriscore in ('a','b','c','d','e')),
  nova smallint check (nova between 1 and 4),
  package_weight_g numeric check (package_weight_g > 0 and package_weight_g < 100000),
  default_location public.place_kind,
  category public.item_cat,
  image_url text check (image_url is null or char_length(image_url) <= 2000),
  allergens text[] not null default '{}' check (cardinality(allergens) <= 50),
  traces text[] not null default '{}' check (cardinality(traces) <= 50),
  search_terms text[] not null default '{}' check (cardinality(search_terms) <= 20),
  ingredients_text text check (ingredients_text is null or char_length(ingredients_text) <= 5000),
  ingredients_known boolean not null default false,
  source public.product_source not null,
  nutrition_status public.nutrition_status not null,
  updated_at timestamptz not null default now(),
  primary key (household_id, barcode),
  -- Varor från AI eller inmatning har aldrig kända ingredienser (allergidata får inte intalas)
  constraint products_ingredients_known_source check (source = 'off' or ingredients_known = false)
);

alter table public.products enable row level security;

revoke all on public.products from anon;
grant select, insert, update, delete on public.products to authenticated;

drop policy if exists products_all on public.products;
create policy products_all on public.products
  for all to authenticated
  using (is_member(household_id))
  with check (is_member(household_id));

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function set_updated_at();
