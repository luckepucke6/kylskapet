-- Skapar hushåll, gör anroparen till ägare och seedar standardplatser.
create function create_household(name text) returns uuid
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

  insert into public.households (name) values (btrim(name)) returning id into hid;
  insert into public.household_members (household_id, user_id, role) values (hid, uid, 'owner');
  insert into public.places (household_id, name, kind, sort_order) values
    (hid, 'Kyl',      'fridge',  0),
    (hid, 'Frys',     'freezer', 1),
    (hid, 'Skafferi', 'pantry',  2);
  return hid;
end $$;

-- Sänker förbrukning på varor. usage = [{item_id, steps?, count?, amount?}].
-- security invoker: RLS gäller på items; explicit is_member-kontroll ger tydligt fel.
create function apply_usage(usage jsonb) returns setof items
language plpgsql security invoker set search_path = '' as $$
declare
  u jsonb;
  it public.items;
  ids uuid[] := '{}';
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if usage is null or jsonb_typeof(usage) <> 'array' then
    raise exception 'usage must be a jsonb array' using errcode = '22023';
  end if;

  for u in select * from jsonb_array_elements(usage) loop
    -- lås raden; RLS döljer andra hushålls varor
    select * into it from public.items where id = (u->>'item_id')::uuid for update;
    if not found or not public.is_member(it.household_id) then
      raise exception 'item not found or access denied: %', u->>'item_id' using errcode = '42501';
    end if;

    if it.qty_type = 'level' then
      update public.items
        set level = greatest(0, level - greatest(0, coalesce((u->>'steps')::int, 1)))
        where id = it.id;
    elsif it.qty_type = 'count' then
      update public.items
        set count = greatest(0, count - greatest(0, coalesce((u->>'count')::numeric, 1)))
        where id = it.id;
    else
      update public.items
        set amount = greatest(0, amount - greatest(0, coalesce((u->>'amount')::numeric, 0)))
        where id = it.id;
    end if;
    ids := ids || it.id;
  end loop;

  return query select * from public.items where id = any(ids);
end $$;

revoke execute on function create_household(text) from public, anon;
revoke execute on function apply_usage(jsonb) from public, anon;
grant execute on function create_household(text) to authenticated;
grant execute on function apply_usage(jsonb) to authenticated;
