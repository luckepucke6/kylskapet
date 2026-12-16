-- Körs manuellt av Lucas i Supabase SQL-editorn efter backup.
begin;

set local row_security = off;

-- Vänta ut hushållsskapanden som redan har börjat skriva innan platserna låses.
lock table public.households in share row exclusive mode;

-- Håll underlaget och varuantalet stabila tills ändringarna är klara.
lock table public.items, public.products, public.inventory_resets
  in share row exclusive mode;
lock table public.places in access exclusive mode;
lock table public.item_memory in share row exclusive mode;

-- Välj befintligt skafferi först, annars den första kryddplatsen.
-- Vid dubbletter avgör sorteringsordningen och sedan platsens id.
create temp table spice_place_moves on commit drop as
with destinations as (
  select distinct on (household_id) household_id, id
  from public.places
  where kind in ('pantry', 'spice')
  order by household_id, (kind = 'pantry') desc, sort_order, id
)
select p.household_id, p.id as spice_id, d.id as pantry_id
from public.places p
join destinations d on d.household_id = p.household_id
where p.kind = 'spice';

do $$
declare
  v_count_before bigint := (select count(*) from public.items);
  v_count_after bigint;
begin
  update public.places p
    set kind = 'pantry', name = 'Skafferi'
  from pg_temp.spice_place_moves m
  where p.id = m.spice_id and m.spice_id = m.pantry_id;

  if exists (select 1 from pg_temp.spice_place_moves where spice_id <> pantry_id) then
    -- Bevara sparade varuval och updated_at som styr ordningen i Snart slut.
    alter table public.items disable trigger items_write_item_memory_update;
    alter table public.items disable trigger items_set_updated_at;
    update public.items i set place_id = m.pantry_id
    from pg_temp.spice_place_moves m
    where i.place_id = m.spice_id and m.spice_id <> m.pantry_id;
    alter table public.items enable trigger items_set_updated_at;
    alter table public.items enable trigger items_write_item_memory_update;
  end if;

  update public.item_memory im set place_id = m.pantry_id
  from pg_temp.spice_place_moves m
  where im.place_id = m.spice_id and m.spice_id <> m.pantry_id;

  update public.products p
    set default_place_id = m.pantry_id,
        default_location = case when p.default_location = 'spice' then 'pantry' else p.default_location end
  from pg_temp.spice_place_moves m
  where p.default_place_id = m.spice_id and m.spice_id <> m.pantry_id;

  -- Även produkter utan en specifik kryddplats kan ha kvar den gamla platstypen.
  update public.products
    set default_location = 'pantry'
  where default_location = 'spice';

  -- Återställning av lagret ska även hitta varor som låg på en borttagen kryddplats.
  with remapped_resets as (
    select r.household_id,
      jsonb_agg(
        case when m.spice_id is null then i.item
             else jsonb_set(i.item, '{place_id}', to_jsonb(m.pantry_id))
        end order by i.position
      ) as items
    from public.inventory_resets r
    cross join lateral jsonb_array_elements(r.items) with ordinality as i(item, position)
    left join pg_temp.spice_place_moves m
      on m.household_id = r.household_id
      and i.item->>'place_id' = m.spice_id::text and m.spice_id <> m.pantry_id
    group by r.household_id
    having count(m.spice_id) > 0
  )
  update public.inventory_resets r set items = m.items
  from remapped_resets m
  where r.household_id = m.household_id;

  delete from public.places p
  using pg_temp.spice_place_moves m
  where p.id = m.spice_id and m.spice_id <> m.pantry_id;

  select count(*) into v_count_after from public.items;
  if v_count_before <> v_count_after then
    raise exception 'Antalet varor ändrades från % till % vid flytten till Skafferi.', v_count_before, v_count_after;
  end if;

  -- Ett anrop som väntar på hushållslåset kan redan ha läst den gamla funktionen.
  -- Begränsningen stoppar dess gamla Kryddor-rad även när anropet fortsätter efter commit.
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.places'::regclass and conname = 'places_no_spice'
  ) then
    alter table public.places add constraint places_no_spice check (kind <> 'spice');
  end if;
end $$;

-- Skapa de tre standardplatserna för nya hushåll.
create or replace function public.create_household(name text) returns uuid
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

  -- Serialisera parallella anrop för samma användare.
  perform pg_advisory_xact_lock(hashtext(uid::text));

  -- Returnera det äldsta hushållet om användaren redan är medlem.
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

revoke all on function public.create_household(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;

commit;
