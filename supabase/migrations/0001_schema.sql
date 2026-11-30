-- Enums
create type qty_type    as enum ('level','count','weight');
create type item_cat    as enum ('dairy','meat','produce','dry','spice','frozen','bread','drink','other');
create type place_kind  as enum ('fridge','freezer','pantry','spice','fruit','custom');
create type scan_mode   as enum ('in','out');
create type scan_status as enum ('matched','unknown');

-- Hushåll och medlemmar
create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table household_members (
  household_id uuid not null references households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  primary key (household_id, user_id)
);
create index on household_members (user_id);

-- Platser (unique (id, household_id) tillåter sammansatta FK så att rader inte kan peka över hushållsgränser)
create table places (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  kind place_kind not null default 'custom',
  sort_order int not null default 0,
  unique (id, household_id)
);
create index on places (household_id);

-- Varor
create table items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  place_id uuid not null,
  name text not null,
  category item_cat not null default 'other',
  qty_type qty_type not null,
  level smallint check (level between 0 and 4),  -- 4=Full ... 0=Slut
  count numeric check (count >= 0),
  amount numeric check (amount >= 0),
  unit text,
  expires_on date,
  barcode text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, household_id),
  foreign key (place_id, household_id) references places (id, household_id) on delete restrict,
  -- rätt kvantitetsfält per typ
  check (
    (qty_type = 'level'  and level  is not null) or
    (qty_type = 'count'  and count  is not null) or
    (qty_type = 'weight' and amount is not null and unit in ('g','ml'))
  )
);
create index on items (household_id, place_id);
create index on items (household_id, expires_on);
create index on items (household_id, barcode);

-- Alltid hemma
create table staples (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null
);
create unique index staples_household_name_uq on staples (household_id, lower(name));

-- Inköpslista
create table shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  item_id uuid,
  source_recipe text,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (item_id, household_id) references items (id, household_id) on delete set null (item_id)
);
create index on shopping_items (household_id);

-- Skanningshändelser (framtida Pi-läsare)
create table scan_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  barcode text not null,
  mode scan_mode not null,
  scanned_at timestamptz not null default now(),
  status scan_status not null,
  item_id uuid,
  device text,
  foreign key (item_id, household_id) references items (id, household_id) on delete set null (item_id)
);
create index on scan_events (household_id, scanned_at desc);

-- updated_at hålls aktuell på items
create function set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger items_set_updated_at
before update on items
for each row execute function set_updated_at();
