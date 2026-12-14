-- Körd av Lucas i Supabase SQL-editorn 2026-12-14.

create table if not exists public.item_memory (
  household_id uuid not null references public.households(id) on delete cascade,
  name_norm text not null check (char_length(name_norm) between 1 and 200),
  category public.item_cat,
  place_id uuid references public.places(id) on delete set null,
  qty_type public.qty_type,
  updated_at timestamptz not null default now(),
  primary key (household_id, name_norm)
);

alter table public.item_memory enable row level security;
revoke all on public.item_memory from public, anon, authenticated;
grant select on public.item_memory to authenticated;

drop policy if exists item_memory_select on public.item_memory;
create policy item_memory_select on public.item_memory
  for select to authenticated using (public.is_member(household_id));

create or replace function public.item_memory_norm(name text) returns text
language sql immutable set search_path = '' as $$
  -- Som klientens normalizeItemName. Ersätt även yttre tabbar före trimning.
  select lower(normalize(btrim(regexp_replace(name, '\s+', ' ', 'g')), NFC));
$$;

create or replace function public.items_write_item_memory() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name_norm text := public.item_memory_norm(new.name);
begin
  if v_name_norm = '' then
    return new;
  end if;

  -- En ospecificerad kategori ska inte ersätta ett mer specifikt minne.
  insert into public.item_memory (household_id, name_norm, category, place_id, qty_type, updated_at)
    values (new.household_id, v_name_norm, new.category, new.place_id, new.qty_type, now())
    on conflict (household_id, name_norm) do update
      set category = excluded.category,
          place_id = excluded.place_id,
          qty_type = excluded.qty_type,
          updated_at = excluded.updated_at
      where case
        when excluded.category = 'other' and item_memory.category <> 'other' then false
        else true
      end;
  return new;
end $$;
revoke execute on function public.items_write_item_memory() from public, anon, authenticated;

-- Minnet finns kvar när varan tas bort ur lagret.
drop trigger if exists items_write_item_memory on public.items;
create trigger items_write_item_memory
  after insert on public.items
  for each row execute function public.items_write_item_memory();

-- Spara minnet bara när något av fälten som minnet använder har ändrats.
drop trigger if exists items_write_item_memory_update on public.items;
create trigger items_write_item_memory_update
  after update of name, category, place_id, qty_type on public.items
  for each row
  when ((old.name, old.category, old.place_id, old.qty_type)
        is distinct from (new.name, new.category, new.place_id, new.qty_type))
  execute function public.items_write_item_memory();

-- Utgå från den senaste varuraden och bevara minnen som redan har sparats.
insert into public.item_memory (household_id, name_norm, category, place_id, qty_type, updated_at)
  select distinct on (i.household_id, n.name_norm)
    i.household_id, n.name_norm, i.category, i.place_id, i.qty_type, i.updated_at
  from public.items i
  cross join lateral (select public.item_memory_norm(i.name) as name_norm) n
  where n.name_norm <> ''
  order by i.household_id, n.name_norm, i.updated_at desc, i.created_at desc, i.id desc
  on conflict (household_id, name_norm) do nothing;
