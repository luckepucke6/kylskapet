-- 0004: härdning efter granskning.

-- 1. Ordningskolumn på medlemmar + ett hushåll per användare (v1).
alter table household_members add column created_at timestamptz not null default now();
-- v1 = ett hushåll per användare. Indexet tas bort när delning av hushåll byggs.
create unique index household_members_user_uq on household_members (user_id);

-- Idempotent create_household: samma användare får alltid tillbaka sitt äldsta hushåll.
create or replace function create_household(name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  hid uuid;
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if name is null or btrim(name) = '' then
    raise exception 'name required' using errcode = '22023';
  end if;
  if char_length(btrim(name)) > 100 then
    raise exception 'name too long' using errcode = '22023';
  end if;

  -- serialisera parallella anrop för samma användare
  perform pg_advisory_xact_lock(hashtext(uid::text));

  -- redan medlem: returnera äldsta hushållet
  select m.household_id into hid
    from public.household_members m
    where m.user_id = uid
    order by m.created_at, m.household_id
    limit 1;
  if hid is not null then
    return hid;
  end if;

  insert into public.households (name) values (btrim(name)) returning id into hid;
  insert into public.household_members (household_id, user_id, role) values (hid, uid, 'owner');
  insert into public.places (household_id, name, kind, sort_order) values
    (hid, 'Kyl',      'fridge',  0),
    (hid, 'Frys',     'freezer', 1),
    (hid, 'Skafferi', 'pantry',  2);
  return hid;
end $$;

-- 2. Inga NaN/Infinity i mängder.
alter table items add constraint items_count_finite
  check (count is null or (count <> 'NaN' and count <> 'Infinity'));
alter table items add constraint items_amount_finite
  check (amount is null or (amount <> 'NaN' and amount <> 'Infinity'));

-- apply_usage: validerar indata (ändliga, icke-negativa värden).
create or replace function apply_usage(usage jsonb) returns setof items
language plpgsql security invoker set search_path = '' as $$
declare
  u jsonb;
  it public.items;
  ids uuid[] := '{}';
  v_steps int;
  v_count numeric;
  v_amount numeric;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if usage is null or jsonb_typeof(usage) <> 'array' then
    raise exception 'usage must be a jsonb array' using errcode = '22023';
  end if;

  for u in select * from jsonb_array_elements(usage) loop
    -- tolka och validera värden
    v_steps  := coalesce((u->>'steps')::int, 1);
    v_count  := coalesce((u->>'count')::numeric, 1);
    v_amount := coalesce((u->>'amount')::numeric, 0);
    if v_steps < 0 or v_count < 0 or v_amount < 0
       or v_count in ('NaN','Infinity') or v_amount in ('NaN','Infinity') then
      raise exception 'invalid usage values' using errcode = '22023';
    end if;

    -- lås raden; RLS döljer andra hushålls varor
    select * into it from public.items where id = (u->>'item_id')::uuid for update;
    if not found or not public.is_member(it.household_id) then
      raise exception 'item not found or access denied: %', u->>'item_id' using errcode = '42501';
    end if;

    if it.qty_type = 'level' then
      update public.items set level = greatest(0, level - v_steps) where id = it.id;
    elsif it.qty_type = 'count' then
      update public.items set count = greatest(0, count - v_count) where id = it.id;
    else
      update public.items set amount = greatest(0, amount - v_amount) where id = it.id;
    end if;
    ids := ids || it.id;
  end loop;

  return query select * from public.items where id = any(ids);
end $$;

-- 3. Namnlängd.
alter table items          add constraint items_name_len          check (char_length(name) <= 100);
alter table staples        add constraint staples_name_len        check (char_length(name) <= 100);
alter table shopping_items add constraint shopping_items_name_len check (char_length(name) <= 100);

-- 4. Beständig dygnskvot för recept. Ingen policy => ingen direkt åtkomst.
create table recipe_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  calls int not null default 0,
  primary key (user_id, day)
);
alter table recipe_usage enable row level security;
revoke all on recipe_usage from anon, authenticated;

-- Ökar dagens räknare atomärt; true om anropet ryms inom kvoten.
create function consume_recipe_quota(max_per_day int default 20) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  n int;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.recipe_usage as r (user_id, day, calls)
    values (uid, (now() at time zone 'utc')::date, 1)
    on conflict (user_id, day) do update set calls = r.calls + 1
      where r.calls < max_per_day
    returning r.calls into n;
  -- n är null när villkoret stoppade uppdateringen (kvoten full)
  -- (första anropet med max_per_day < 1 släpps inte igenom)
  return n is not null and n <= max_per_day;
end $$;
revoke execute on function consume_recipe_quota(int) from public, anon;
grant execute on function consume_recipe_quota(int) to authenticated;
