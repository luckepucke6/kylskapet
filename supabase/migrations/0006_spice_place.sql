-- Kryddor som egen standardplats: backfill för befintliga hushåll och nya hushåll.
insert into places (household_id, name, kind, sort_order)
select h.id, 'Kryddor', 'spice', 3
from households h
where not exists (
  select 1 from places p where p.household_id = h.id and p.kind = 'spice'
);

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
    (hid, 'Skafferi', 'pantry',  2),
    (hid, 'Kryddor',  'spice',   3);
  return hid;
end $$;

